// scripts/generate-toddler-audio.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const API_KEY =
  process.env.GEMINI_API_KEY ||
  process.env.NEXT_PUBLIC_GEMINI_API_KEY ||
  process.env.GOOGLE_API_KEY;

if (!API_KEY) {
  console.error('❌ Set environment variable GEMINI_API_KEY terlebih dahulu.');
  process.exit(1);
}

const MODEL = 'gemini-3.8-flash-tts';
const VOICE_NAME = 'Kore';
const OUTPUT_DIR = path.join(process.cwd(), 'public', 'audio', 'toddler');
const CONVERT_TO_MP3 = true; // Set false jika belum ada ffmpeg di Windows
const DELAY_MS = 21000; // 21 detik -> aman untuk batas Free Tier 3 RPM

fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const ITEMS = [
  // Objects
  { id: 'obj-kucing', label: 'Kucing', spokenPrompt: 'Sentuh gambar Kucing.' },
  { id: 'obj-mobil', label: 'Mobil', spokenPrompt: 'Mana gambar Mobil?' },
  { id: 'obj-apel', label: 'Apel', spokenPrompt: 'Sentuh buah Apel.' },
  { id: 'obj-bola', label: 'Bola', spokenPrompt: 'Mana gambar Bola?' },
  { id: 'obj-ikan', label: 'Ikan', spokenPrompt: 'Sentuh gambar Ikan.' },
  { id: 'obj-bintang', label: 'Bintang', spokenPrompt: 'Mana gambar Bintang?' },
  { id: 'obj-rumah', label: 'Rumah', spokenPrompt: 'Sentuh gambar Rumah.' },
  { id: 'obj-buku', label: 'Buku', spokenPrompt: 'Mana gambar Buku?' },
  // Colors
  { id: 'col-merah', label: 'Merah', spokenPrompt: 'Sentuh yang warnanya Merah.' },
  { id: 'col-kuning', label: 'Kuning', spokenPrompt: 'Mana yang warnanya Kuning?' },
  { id: 'col-hijau', label: 'Hijau', spokenPrompt: 'Sentuh yang warnanya Hijau.' },
  { id: 'col-biru', label: 'Biru', spokenPrompt: 'Mana yang warnanya Biru?' },
  { id: 'col-oranye', label: 'Oranye', spokenPrompt: 'Sentuh yang warnanya Oranye.' },
  { id: 'col-ungu', label: 'Ungu', spokenPrompt: 'Mana yang warnanya Ungu?' },
  // Sounds
  { id: 'snd-kucing', label: 'Kucing', spokenPrompt: 'Hewan mana yang bersuara Meong, Meong?' },
  { id: 'snd-sapi', label: 'Sapi', spokenPrompt: 'Hewan mana yang bersuara Mooo, Mooo?' },
  { id: 'snd-ayam', label: 'Ayam', spokenPrompt: 'Hewan mana yang bersuara Kukuruyuk?' },
  { id: 'snd-bebek', label: 'Bebek', spokenPrompt: 'Hewan mana yang bersuara Kwek, Kwek?' },
  { id: 'snd-kambing', label: 'Kambing', spokenPrompt: 'Hewan mana yang bersuara Mbek, Mbek?' },
  { id: 'snd-singa', label: 'Singa', spokenPrompt: 'Hewan mana yang mengaum Auuuumm?' },
];

const AUDIO_TASKS = [
  ...ITEMS.map((item) => ({
    filename: `prompt-${item.id}`,
    text: item.spokenPrompt,
    style: 'Bacakan dengan nada ceria, hangat, lembut, dan jelas untuk anak balita dalam Bahasa Indonesia.',
  })),
  ...ITEMS.map((item) => ({
    filename: `correct-${item.id}`,
    text: `Pintar! Ini ${item.label}.`,
    style: 'Bacakan dengan nada memuji yang sangat ceria, penuh semangat, dan hangat untuk anak balita.',
  })),
  ...ITEMS.map((item) => ({
    filename: `this-${item.id}`,
    text: `Ini ${item.label}.`,
    style: 'Bacakan dengan nada lembut, sabar, dan ramah menjelaskan kepada anak balita.',
  })),
  ...ITEMS.map((item) => ({
    filename: `retry-${item.id}`,
    text: `Coba cari ${item.label} ya.`,
    style: 'Bacakan dengan nada menyemangati yang lembut dan sabar untuk balita.',
  })),
  {
    filename: 'win-all',
    text: 'Hebat sekali! Semua pertanyaan selesai.',
    style: 'Bacakan dengan nada merayakan keberhasilan yang sangat ceria dan penuh kasih sayang.',
  },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function synthesizeSpeech({ filename, text, style }, attempt = 1) {
  const finalExt = CONVERT_TO_MP3 ? 'mp3' : 'wav';
  const finalPath = path.join(OUTPUT_DIR, `${filename}.${finalExt}`);

  if (fs.existsSync(finalPath)) {
    console.log(`⏭️  Sudah ada: ${filename}.${finalExt}`);
    return false; // Tidak memakan kuota API
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`;

  const body = {
    systemInstruction: {
      parts: [{ text: style }],
    },
    contents: [
      {
        parts: [{ text }], // Hanya teks murni yang akan diucapkan
      },
    ],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: VOICE_NAME,
          },
        },
      },
    },
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (res.status === 429 && attempt <= 4) {
    console.warn(`⏳ Rate limit (429) pada ${filename}. Menunggu 25 detik lalu mencoba ulang (percobaan ${attempt}/4)...`);
    await sleep(25000);
    return synthesizeSpeech({ filename, text, style }, attempt + 1);
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`HTTP ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const inlineData = data?.candidates?.[0]?.content?.parts?.find((p) =>
    p.inlineData?.mimeType?.startsWith('audio/')
  )?.inlineData;

  if (!inlineData?.data) {
    throw new Error(`Tidak ada data audio pada respons untuk ${filename}`);
  }

  const wavBuffer = Buffer.from(inlineData.data, 'base64');
  const wavPath = path.join(OUTPUT_DIR, `${filename}.wav`);
  fs.writeFileSync(wavPath, wavBuffer);

  if (CONVERT_TO_MP3) {
    execSync(`ffmpeg -y -i "${wavPath}" -codec:a libmp3lame -qscale:a 4 "${finalPath}"`, {
      stdio: 'ignore',
    });
    fs.unlinkSync(wavPath);
  }

  console.log(`✅ Tersimpan: ${filename}.${finalExt}`);
  return true; // Berhasil memanggil API
}

async function main() {
  console.log(`🎙️ Memulai generate ${AUDIO_TASKS.length} audio ke ${OUTPUT_DIR}...`);
  console.log(`⏱️  Jeda antar request diatur ${DELAY_MS / 1000} detik (batas 3 RPM Free Tier).\n`);

  for (let i = 0; i < AUDIO_TASKS.length; i++) {
    const task = AUDIO_TASKS[i];
    try {
      const calledApi = await synthesizeSpeech(task);
      if (calledApi && i < AUDIO_TASKS.length - 1) {
        await sleep(DELAY_MS);
      }
    } catch (err) {
      console.error(`❌ Gagal pada ${task.filename}:`, err.message);
    }
  }
  console.log('\n🎉 Selesai!');
}

main();