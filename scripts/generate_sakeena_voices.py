import asyncio
import os
import edge_tts

BASE_DIR = "public/audio"

# Daftar aset audio per kategori modul
AUDIO_MANIFEST = [
    # 1. MODUL GAME (Bahasa Indonesia Ramah Anak)
    {
        "folder": "game",
        "key": "safari-gajah",
        "text": "Coba cari Gajah bertelinga lebar, di dekat semak kiri bawah.",
        "voice": "id-ID-GadisNeural",
        "rate": "-6%",
        "pitch": "+6Hz",
    },
    {
        "folder": "game",
        "key": "safari-selesai",
        "text": "Alhamdulillah, hebat sekali! Semua benda sudah ditemukan!",
        "voice": "id-ID-GadisNeural",
        "rate": "-5%",
        "pitch": "+8Hz",
    },

    # 2. MODUL MENGAJI & HIJAIYAH (Bahasa Arab Fusha dengan Harakat Lengkap)
    # Catatan: Gunakan harakat (fathah, kasrah, dhammah, sukun) agar makhraj & harakat terbaca tepat
    {
        "folder": "mengaji",
        "key": "huruf-ba-fathah",
        "text": "بَ",
        "voice": "ar-SA-ZariyahNeural",
        "rate": "-15%",
        "pitch": "+2Hz",
    },
    {
        "folder": "mengaji",
        "key": "bismillah",
        "text": "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
        "voice": "ar-SA-HamedNeural",
        "rate": "-12%",
        "pitch": "+0Hz",
    },
    {
        "folder": "mengaji",
        "key": "instruksi-hijaiyah",
        "text": "Ayo dengarkan bunyi hurufnya, lalu pilih kartu Hijaiyah yang tepat.",
        "voice": "id-ID-GadisNeural",
        "rate": "-6%",
        "pitch": "+6Hz",
    },

    # 3. MODUL BELAJAR BAHASA INGGRIS (Anak & Pemula)
    {
        "folder": "english",
        "key": "apple",
        "text": "Apple. A red, crunchy apple.",
        "voice": "en-US-AnaNeural",
        "rate": "-10%",
        "pitch": "+2Hz",
    },
    {
        "folder": "english",
        "key": "greeting-morning",
        "text": "Good morning! How are you today?",
        "voice": "en-US-JennyNeural",
        "rate": "-10%",
        "pitch": "+4Hz",
    },

    # 4. MODUL AUDIO STORYBOOK (Dongeng / Kisah Teladan)
    {
        "folder": "storybook",
        "key": "kisah-semut-01",
        "text": "Pada suatu pagi yang cerah, di tepi taman yang hijau, seekor semut kecil berjalan mencari makanan sambil bersyukur.",
        "voice": "id-ID-GadisNeural",
        "rate": "-8%",
        "pitch": "+4Hz",
    },
]


async def generate_all():
    for item in AUDIO_MANIFEST:
        target_dir = os.path.join(BASE_DIR, item["folder"])
        os.makedirs(target_dir, exist_ok=True)
        out_path = os.path.join(target_dir, f"{item['key']}.mp3")

        communicate = edge_tts.Communicate(
            text=item["text"],
            voice=item["voice"],
            rate=item["rate"],
            pitch=item["pitch"],
        )
        await communicate.save(out_path)
        print(f"[OK] {out_path}")


if __name__ == "__main__":
    asyncio.run(generate_all())