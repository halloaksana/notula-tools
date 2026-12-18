import { GoogleGenAI } from '@google/genai';
import { jsonResponse, requireAuth } from '../lib/auth.mjs';

export async function POST(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    if (!process.env.GEMINI_API_KEY) {
      return jsonResponse(
        { error: 'GEMINI_API_KEY belum diatur di Environment Variables Vercel.' },
        500
      );
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Format permintaan tidak valid.' }, 400);
    }

    const fileName = typeof body?.fileName === 'string' ? body.fileName.trim() : '';
    const action = typeof body?.action === 'string' ? body.action.trim() : 'status';

    if (!fileName.startsWith('files/')) {
      return jsonResponse({ error: 'Identitas file audio AI tidak valid.' }, 400);
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    if (action === 'delete') {
      await ai.files.delete({ name: fileName }).catch(() => {});
      return jsonResponse({ ok: true });
    }

    const file = await ai.files.get({ name: fileName });
    return jsonResponse({ state: file?.state || 'PROCESSING' });
  } catch (err) {
    console.error('Check audio error:', err);
    return jsonResponse({ error: 'Gagal memeriksa status file audio di AI.' }, 500);
  }
}
