import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { jsonResponse, requireAuth } from '../lib/auth.mjs';

const MAX_FILE_SIZE = 48 * 1024 * 1024; // 48 MB (batas aman di bawah 50 MB Supabase Free Tier)
const ALLOWED_EXTENSIONS = new Set(['m4a', 'mp3', 'wav', 'webm', 'ogg', 'aac', 'mp4']);
const BUCKET_NAME = 'audio-transit';

function sanitizeExt(rawExt, mimeType) {
  const cleaned = String(rawExt || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  if (ALLOWED_EXTENSIONS.has(cleaned)) {
    return cleaned;
  }
  const mt = String(mimeType || '').toLowerCase();
  if (mt.includes('webm')) return 'webm';
  if (mt.includes('mp4') || mt.includes('m4a')) return 'm4a';
  if (mt.includes('mpeg') || mt.includes('mp3')) return 'mp3';
  if (mt.includes('wav')) return 'wav';
  if (mt.includes('ogg')) return 'ogg';
  if (mt.includes('aac')) return 'aac';
  return 'webm';
}

export async function POST(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
      return jsonResponse(
        { error: 'Koneksi Supabase belum diatur di Environment Variables Vercel.' },
        500
      );
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Format permintaan tidak valid.' }, 400);
    }

    const fileSize = Number(body?.fileSize);
    const mimeType = typeof body?.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';

    if (!Number.isFinite(fileSize) || fileSize <= 0) {
      return jsonResponse({ error: 'File audio kosong atau ukurannya tidak valid.' }, 400);
    }

    if (fileSize > MAX_FILE_SIZE) {
      return jsonResponse(
        { error: 'Ukuran file melebihi batas maksimal 48 MB. Gunakan audio terkompresi.' },
        400
      );
    }

    const isAllowedMime = mimeType.startsWith('audio/') || mimeType.startsWith('video/webm');
    if (!isAllowedMime) {
      return jsonResponse(
        { error: 'Format file tidak didukung. Harap pilih file audio (m4a, mp3, wav, webm, ogg, aac).' },
        400
      );
    }

    const safeExt = sanitizeExt(body?.ext, mimeType);
    const path = `uploads/${crypto.randomUUID()}.${safeExt}`;

    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_KEY,
      { auth: { persistSession: false } }
    );

    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .createSignedUploadUrl(path);

    if (error || !data?.signedUrl) {
      console.error('Supabase createSignedUploadUrl error:', error);
      return jsonResponse(
        { error: 'Gagal menyiapkan jalur unggah audio. Pastikan bucket privat "audio-transit" sudah dibuat di Supabase.' },
        500
      );
    }

    return jsonResponse({
      signedUrl: data.signedUrl,
      token: data.token,
      path: data.path || path
    });
  } catch (err) {
    console.error('Upload URL error:', err);
    return jsonResponse({ error: 'Terjadi gangguan saat menyiapkan unggahan audio.' }, 500);
  }
}
