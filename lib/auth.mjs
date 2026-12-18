import crypto from 'node:crypto';

/**
 * Menghasilkan objek Response JSON standar Web API.
 */
export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

/**
 * Membandingkan PIN secara konstan-waktu (constant-time) menggunakan SHA-256 + timingSafeEqual
 * agar kebal terhadap serangan timing attack maupun perbedaan panjang string.
 */
export function verifyPin(inputPin) {
  const expected = process.env.APP_PIN;
  if (typeof expected !== 'string' || expected.length === 0) {
    return false;
  }
  if (typeof inputPin !== 'string' || inputPin.length === 0) {
    return false;
  }
  const inputHash = crypto.createHash('sha256').update(inputPin, 'utf8').digest();
  const expectedHash = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

/**
 * Memvalidasi header `x-app-pin` pada request masuk.
 * Mengembalikan Response HTTP 401 jika tidak sah, atau null jika lolos verifikasi.
 */
export function requireAuth(request) {
  const pin = request.headers.get('x-app-pin') || '';
  if (!verifyPin(pin)) {
    return jsonResponse({ error: 'PIN tidak sah atau sesi terkunci.' }, 401);
  }
  return null;
}
