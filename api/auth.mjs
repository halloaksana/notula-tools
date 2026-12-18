import { jsonResponse, verifyPin } from '../lib/auth.mjs';

export async function POST(request) {
  try {
    if (!process.env.APP_PIN) {
      return jsonResponse(
        { error: 'APP_PIN belum diatur di Environment Variables Vercel.' },
        500
      );
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Format permintaan tidak valid.' }, 400);
    }

    const pin = typeof body?.pin === 'string' ? body.pin.trim() : '';
    const isValid = verifyPin(pin);

    if (!isValid) {
      // Jeda 1 detik untuk memperlambat tebakan PIN otomatis (anti brute-force)
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return jsonResponse({ error: 'PIN Tim salah. Silakan coba lagi.' }, 401);
    }

    return jsonResponse({
      ok: true,
      docsConfigured: Boolean(process.env.DOCS_WEBHOOK_URL)
    });
  } catch (err) {
    console.error('Auth error:', err);
    return jsonResponse({ error: 'Terjadi gangguan saat memverifikasi PIN.' }, 500);
  }
}
