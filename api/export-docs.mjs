import { jsonResponse, requireAuth } from '../lib/auth.mjs';

export async function POST(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  const webhookUrl = process.env.DOCS_WEBHOOK_URL;
  if (!webhookUrl) {
    return jsonResponse(
      {
        success: false,
        error: "Ekspor otomatis Google Docs belum diaktifkan. Gunakan tombol 'Salin Rapi ke Docs' lalu tempel di Google Docs."
      },
      400
    );
  }

  try {
    let body = {};
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ success: false, error: 'Format data notulensi tidak valid.' }, 400);
    }

    const payload = {
      secret: process.env.DOCS_SECRET || '',
      title: typeof body?.title === 'string' && body.title.trim() ? body.title.trim() : 'Rapat Tim',
      date: typeof body?.date === 'string' ? body.date.trim() : '',
      participants: typeof body?.participants === 'string' ? body.participants.trim() : '',
      mode: typeof body?.mode === 'string' ? body.mode.trim() : 'internal',
      markdown: typeof body?.markdown === 'string' ? body.markdown : ''
    };

    const res = await fetch(webhookUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify(payload)
    });

    const rawText = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      console.error('Export Docs non-JSON response:', rawText.slice(0, 300));
      return jsonResponse(
        {
          success: false,
          error: 'Balasan dari Google Apps Script bukan JSON valid. Periksa izin deployment Web App Anda.'
        },
        502
      );
    }

    return jsonResponse(
      {
        success: Boolean(parsed?.success),
        docUrl: parsed?.docUrl || '',
        fileName: parsed?.fileName || '',
        error: parsed?.error || (parsed?.success ? '' : 'Gagal menyimpan dokumen ke Google Docs.')
      },
      parsed?.success ? 200 : 502
    );
  } catch (err) {
    console.error('Export Docs error:', err);
    return jsonResponse(
      {
        success: false,
        error: 'Tidak dapat menghubungi layanan ekspor Google Docs saat ini.'
      },
      500
    );
  }
}
