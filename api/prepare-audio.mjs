import { createClient } from '@supabase/supabase-js';
import { GoogleGenAI } from '@google/genai';
import { jsonResponse, requireAuth } from '../lib/auth.mjs';

const SAFE_PATH_REGEX = /^uploads\/[a-zA-Z0-9-]+\.[a-z0-9]{2,5}$/;
const BUCKET_NAME = 'audio-transit';

export async function POST(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  let body = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Format permintaan tidak valid.' }, 400);
  }

  const path = typeof body?.path === 'string' ? body.path.trim() : '';
  const rawMimeType = typeof body?.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : 'audio/webm';
  // Bersihkan parameter tambahan seperti ";codecs=opus" agar konsisten dengan Gemini Files API
  const cleanMimeType = rawMimeType.split(';')[0].trim() || 'audio/webm';

  if (!SAFE_PATH_REGEX.test(path)) {
    return jsonResponse({ error: 'Alamat file audio tidak sah.' }, 400);
  }

  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
    return jsonResponse(
      { error: 'Koneksi Supabase belum diatur di Environment Variables Vercel.' },
      500
    );
  }

  if (!process.env.GEMINI_API_KEY) {
    return jsonResponse(
      { error: 'GEMINI_API_KEY belum diatur di Environment Variables Vercel.' },
      500
    );
  }

  const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY,
    { auth: { persistSession: false } }
  );

  try {
    const { data: blobData, error: downloadError } = await supabase.storage
      .from(BUCKET_NAME)
      .download(path);

    if (downloadError || !blobData) {
      console.error('Supabase download error:', downloadError);
      return jsonResponse(
        { error: 'Audio gagal diambil dari penyimpanan sementara. Silakan coba unggah ulang.' },
        500
      );
    }

    const mimeForUpload = cleanMimeType.startsWith('audio/') || cleanMimeType === 'video/webm'
      ? cleanMimeType
      : 'audio/webm';

    const audioBlob = blobData.type === mimeForUpload
      ? blobData
      : new Blob([await blobData.arrayBuffer()], { type: mimeForUpload });

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const uploaded = await ai.files.upload({
      file: audioBlob,
      config: { mimeType: mimeForUpload }
    });

    if (!uploaded?.name || !uploaded?.uri) {
      return jsonResponse(
        { error: 'Gemini gagal memproses unggahan audio. Silakan coba lagi.' },
        502
      );
    }

    return jsonResponse({
      fileName: uploaded.name,
      fileUri: uploaded.uri,
      mimeType: uploaded.mimeType || mimeForUpload
    });
  } catch (err) {
    console.error('Prepare audio error:', err);
    return jsonResponse(
      { error: 'Gagal mengirim audio ke AI. Periksa koneksi atau coba beberapa saat lagi.' },
      500
    );
  } finally {
    // WAJIB: Segera hapus file sementara dari Supabase agar pemakaian storage selalu 0 MB
    await supabase.storage
      .from(BUCKET_NAME)
      .remove([path])
      .catch((cleanupErr) => {
        console.error('Supabase cleanup error:', cleanupErr);
      });
  }
}
