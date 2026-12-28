import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const token = process.env.GITHUB_TOKEN;
    const repo = process.env.GITHUB_REPO || 'sakeena-admin/sakeena-video';

    if (!token) {
      return NextResponse.json(
        { ok: false, error: 'GITHUB_TOKEN belum dikonfigurasi' },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const productId = String(formData.get('product_id') || 'audio').trim();

    if (!file) {
      return NextResponse.json(
        { ok: false, error: 'File audio tidak ditemukan' },
        { status: 400 }
      );
    }

    const ext = (file.name.split('.').pop() || 'wav').toLowerCase();
    const safeName = `${productId}_${Date.now()}.${ext}`;
    const repoPath = `public/audio/${safeName}`;

    const arrayBuffer = await file.arrayBuffer();
    const base64Content = Buffer.from(arrayBuffer).toString('base64');

    const ghRes = await fetch(
      `https://api.github.com/repos/${repo}/contents/${repoPath}`,
      {
        method: 'PUT',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: `chore: upload affiliate audio ${safeName}`,
          content: base64Content,
          branch: 'main',
        }),
      }
    );

    if (!ghRes.ok) {
      const errText = await ghRes.text();
      return NextResponse.json(
        { ok: false, error: `GitHub upload error: ${errText}` },
        { status: 500 }
      );
    }

    const rawUrl = `https://raw.githubusercontent.com/${repo}/main/${repoPath}`;
    return NextResponse.json({
      ok: true,
      url: rawUrl,
      provider: 'github',
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Gagal upload audio' },
      { status: 500 }
    );
  }
}