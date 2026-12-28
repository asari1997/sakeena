import { NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      action = 'script',
      id,
      title,
      price,
      description,
      category,
      shopee_url,
      audio_url,
      script_data,
    } = body;

    // -----------------------------------------
    // 1. GENERATE SKRIP ANTI-AI SLOP (GEMINI)
    // -----------------------------------------
    if (action === 'script') {
      if (!process.env.GEMINI_API_KEY) {
        return NextResponse.json(
          { ok: false, error: 'GEMINI_API_KEY belum dikonfigurasi' },
          { status: 500 }
        );
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: `Buatkan konsep video pendek vertikal (9:16) durasi 30-40 detik untuk produk affiliate berikut:
Nama Produk: ${title}
Kategori: ${category}
Harga: ${price}
Deskripsi: ${description}`,
        config: {
          systemInstruction: `Kamu adalah creative director untuk Sakeena (brand keluarga muslim yang tenang, hangat, dan estetis).
ATURAN ANTI-AI SLOP (WAJIB DIPATUHI):
- DILARANG memakai kata/frasa klise: "Wajib punya", "Tahukah kamu", "Game changer", "Solusi terbaik", "Bikin melongo", "Buruan check out".
- Gunakan gaya bercerita santai seperti pengalaman asli di rumah tangga, bukan sales.
- Fokus pada 1 masalah harian spesifik yang diselesaikan produk ini.
- Sisipkan jeda/ekspresi natural secukupnya seperti <chuckle> atau <sigh> hanya jika terasa pas.
- Total durasi semua scene harus antara 30 sampai 42 detik.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              angle: { type: Type.STRING, description: 'Sudut pandang masalah harian' },
              hook: { type: Type.STRING, description: 'Kalimat pembuka 3 detik pertama' },
              voiceover_script: {
                type: Type.STRING,
                description: 'Naskah penuh siap dibaca Google AI Studio TTS',
              },
              voice_delivery: {
                type: Type.STRING,
                description: 'Instruksi nada bicara untuk Google AI Studio TTS',
              },
              cta: { type: Type.STRING, description: 'Ajakan halus mengarah ke link di bio' },
              scenes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    duration_sec: { type: Type.NUMBER },
                    caption: { type: Type.STRING },
                    visual_prompt: {
                      type: Type.STRING,
                      description: 'Prompt visual aesthetic hangat tanpa teks berlebihan',
                    },
                  },
                  required: ['duration_sec', 'caption', 'visual_prompt'],
                },
              },
            },
            required: [
              'angle',
              'hook',
              'voiceover_script',
              'voice_delivery',
              'cta',
              'scenes',
            ],
          },
        },
      });

      const data = JSON.parse(response.text || '{}');
      return NextResponse.json({ ok: true, data });
    }

    // -----------------------------------------
    // 2. PICU RENDER DI GITHUB ACTIONS
    // -----------------------------------------
    if (action === 'dispatch') {
      const token = process.env.GITHUB_TOKEN;
      const repo = process.env.GITHUB_REPO || 'sakeena-admin/sakeena-video';

      if (!token) {
        return NextResponse.json(
          { ok: false, error: 'GITHUB_TOKEN belum dikonfigurasi' },
          { status: 500 }
        );
      }

      const ghRes = await fetch(
        `https://api.github.com/repos/${repo}/actions/workflows/render-affiliate.yml/dispatches`,
        {
          method: 'POST',
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ref: 'main',
            inputs: {
              product_id: String(id || ''),
              product_title: String(title || ''),
              product_price: String(price || ''),
              shopee_url: String(shopee_url || ''),
              audio_url: String(audio_url || ''),
              script_json: JSON.stringify(script_data || {}),
            },
          }),
        }
      );

      if (!ghRes.ok) {
        const errText = await ghRes.text();
        return NextResponse.json(
          { ok: false, error: `GitHub API error: ${errText}` },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        message: 'Render video berhasil dikirim ke antrean GitHub Actions',
      });
    }

    return NextResponse.json(
      { ok: false, error: 'Action tidak dikenal' },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}