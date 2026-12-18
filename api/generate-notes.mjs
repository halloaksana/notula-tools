import { GoogleGenAI } from '@google/genai';
import { jsonResponse, requireAuth } from '../lib/auth.mjs';

function buildSystemInstruction(mode) {
  let structureGuide = '';

  if (mode === 'klien') {
    structureGuide = `Gunakan struktur heading dan tabel PERSIS seperti berikut:
## Ringkasan Pertemuan
(Paragraf singkat 2–4 kalimat tentang konteks, tujuan, dan hasil utama pertemuan dengan klien.)

## Kebutuhan & Masukan Klien
(Poin-poin spesifik kebutuhan, ekspektasi, kendala, atau revisi dari pihak klien.)

## Kesepakatan & Komitmen
(Poin-poin hal yang telah disetujui kedua belah pihak, termasuk angka, jadwal, atau batasan ruang lingkup.)

## Tindak Lanjut
(Gunakan tabel Markdown standar dengan header kolom persis: \`| Tugas | Pihak Terkait | Tenggat |\`)`;
  } else if (mode === 'brainstorming') {
    structureGuide = `Gunakan struktur heading PERSIS seperti berikut:
## Tujuan Sesi
(Paragraf singkat 1–3 kalimat menjelaskan masalah atau peluang yang dibahas.)

## Pemetaan Ide per Topik
(Kelompokkan ide menggunakan sub-poin yang jelas dan ringkas beserta pencetusnya jika terdengar dan cocok dengan Daftar Peserta.)

## Ide Terpilih & Alasan
(Poin-poin ide prioritas yang mendapat dukungan/sepakat diangkat beserta alasan utamanya.)

## Rencana Uji Coba Selanjutnya
(Langkah eksperimen konkret, penanggung jawab, dan target waktu jika disebutkan.)`;
  } else {
    structureGuide = `Gunakan struktur heading dan tabel PERSIS seperti berikut:
## Ringkasan Eksekutif
(Paragraf singkat 2–4 kalimat yang langsung merangkum inti rapat dan hasil utama.)

## Poin Pembahasan Utama
(Poin-poin substansi pembahasan lengkap dengan angka, fakta, dan alasan penting.)

## Keputusan Final
(Poin-poin tegas berisi keputusan yang telah disepakati. Jika belum ada keputusan final, tulis "Belum ada keputusan final pada sesi ini.")

## Action Items
(Gunakan tabel Markdown standar dengan header kolom persis: \`| Tugas | PIC | Tenggat |\`)

## Isu Terbuka
(Pertanyaan yang belum terjawab, hambatan, atau topik yang ditunda ke rapat berikutnya.)`;
  }

  return `Anda adalah asisten notulis rapat profesional berbahasa Indonesia yang teliti, objektif, dan ringkas.

Aturan wajib:
1. Pahami bahasa rapat Indonesia sehari-hari yang sering bercampur bahasa Inggris dan istilah bisnis/operasional.
2. Abaikan basa-basi, pengulangan, jeda kosong, tawa, dan suara latar; fokus sepenuhnya pada substansi, keputusan, angka, dan penanggung jawab.
3. Cocokkan pembicara dan PIC dengan Daftar Peserta yang diberikan pengguna. Jika pembicara, PIC, atau tenggat tidak jelas/tidak disebutkan, tulis "Belum ditentukan" — DILARANG keras mengarang nama, angka, atau tanggal.
4. Gunakan Markdown bersih: heading \`##\`, daftar poin \`-\`, penebalan \`**...**\`, dan tabel Markdown standar (\`| ... |\`) agar kompatibel 100% saat ditempel atau diekspor ke Google Docs.
5. Jangan sertakan kalimat pembuka basa-basi seperti "Berikut adalah notulensi..." — langsung mulai dari heading pertama.

${structureGuide}`;
}

export async function POST(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  let body = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Format permintaan tidak valid.' }, 400);
  }

  const fileName = typeof body?.fileName === 'string' ? body.fileName.trim() : '';
  const fileUri = typeof body?.fileUri === 'string' ? body.fileUri.trim() : '';
  const mimeType = typeof body?.mimeType === 'string' ? body.mimeType.trim() : 'audio/webm';
  const title = typeof body?.title === 'string' && body.title.trim() ? body.title.trim() : 'Rapat Tim';
  const date = typeof body?.date === 'string' && body.date.trim() ? body.date.trim() : 'Tidak disebutkan';
  const participants = typeof body?.participants === 'string' && body.participants.trim()
    ? body.participants.trim()
    : 'Tidak disebutkan';
  const mode = ['internal', 'klien', 'brainstorming'].includes(body?.mode) ? body.mode : 'internal';
  const notes = typeof body?.notes === 'string' && body.notes.trim() ? body.notes.trim() : 'Tidak ada catatan khusus';

  if (!fileName.startsWith('files/') || !fileUri) {
    return jsonResponse({ error: 'Referensi audio AI tidak valid.' }, 400);
  }

  if (!process.env.GEMINI_API_KEY) {
    return jsonResponse(
      { error: 'GEMINI_API_KEY belum diatur di Environment Variables Vercel.' },
      500
    );
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  let deleted = false;
  const deleteGeminiFile = async () => {
    if (deleted) return;
    deleted = true;
    await ai.files.delete({ name: fileName }).catch(() => {});
  };

  const userPrompt = `Tolong dengarkan rekaman audio rapat ini dan susun notulensi terstruktur berdasarkan konteks berikut:
- Judul Rapat: ${title}
- Tanggal: ${date}
- Daftar Peserta: ${participants}
- Catatan / Istilah Khusus: ${notes}`;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const responseStream = await ai.models.generateContentStream({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  fileData: {
                    fileUri,
                    mimeType
                  }
                },
                { text: userPrompt }
              ]
            }
          ],
          config: {
            systemInstruction: buildSystemInstruction(mode)
          }
        });

        for await (const chunk of responseStream) {
          const text = chunk?.text;
          if (text) {
            controller.enqueue(encoder.encode(text));
          }
        }
        controller.close();
      } catch (err) {
        console.error('Generate notes stream error:', err);
        const msg = '\n\n[ERROR: Gagal menyusun notulensi dari audio. Silakan coba lagi.]';
        try {
          controller.enqueue(encoder.encode(msg));
          controller.close();
        } catch {
          // Stream sudah ditutup klien
        }
      } finally {
        // PRIVASI NOL AUDIO: selalu hapus file audio dari Gemini setelah stream selesai/error
        await deleteGeminiFile();
      }
    },
    async cancel() {
      // Pastikan file audio tetap terhapus jika pengguna membatalkan koneksi di tengah jalan
      await deleteGeminiFile();
    }
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no'
    }
  });
}
