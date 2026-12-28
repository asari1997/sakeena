import { NextResponse } from 'next/server';

function extractMeta(html: string, property: string): string {
  const regex = new RegExp(
    `<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const match = html.match(regex);
  return match ? match[1].trim() : '';
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { url?: string };
    const targetUrl = body.url?.trim();

    if (!targetUrl || !targetUrl.startsWith('http')) {
      return NextResponse.json(
        { message: 'URL tidak valid' },
        { status: 400 }
      );
    }

    const res = await fetch(targetUrl, {
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; SakeenaBot/1.0; +https://sakeena.web.id)',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(7000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { message: 'Shopee menolak akses otomatis, silakan isi judul manual.' },
        { status: 200 }
      );
    }

    const html = await res.text();
    const title = extractMeta(html, 'og:title');
    const description = extractMeta(html, 'og:description');
    const image = extractMeta(html, 'og:image');

    if (!title && !image) {
      return NextResponse.json(
        {
          message:
            'Metadata tidak ditemukan (halaman dilindungi), silakan isi manual.',
        },
        { status: 200 }
      );
    }

    return NextResponse.json({ title, description, image });
  } catch {
    return NextResponse.json(
      { message: 'Timeout atau gagal mengakses link, silakan isi manual.' },
      { status: 200 }
    );
  }
}