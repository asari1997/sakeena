import os
import re
import time
import requests
from dotenv import load_dotenv

load_dotenv(".env.local")
API_KEY = os.getenv("ELEVENLABS_API_KEY")

if not API_KEY:
    raise RuntimeError("ELEVENLABS_API_KEY tidak ditemukan di .env.local")

STORYBOOK_TS_PATH = "src/components/buku/storybookData.ts"
OUTPUT_DIR = "public/audio/storybook"
os.makedirs(OUTPUT_DIR, exist_ok=True)

# eleven_turbo_v2_5 mendukung language_code="id" secara eksplisit agar aksen Indonesia 100% sejak kata pertama
MODEL_ID = "eleven_turbo_v2_5"

# Kosongkan agar skrip otomatis mencari Voice Indonesia di akun Anda,
# atau isi manual dengan Voice ID Indonesia dari Voice Library (misal Putri / Nadia / Sari)
MANUAL_INDONESIAN_VOICE_ID = "pFZP5JQG7iQjIQuC4Bku"


def find_best_indonesian_voice() -> str:
    if MANUAL_INDONESIAN_VOICE_ID:
        return MANUAL_INDONESIAN_VOICE_ID

    resp = requests.get(
        "https://api.elevenlabs.io/v1/voices",
        headers={"xi-api-key": API_KEY},
        timeout=15,
    )
    if resp.status_code == 200:
        voices = resp.json().get("voices", [])
        # Cari suara yang berlabel Indonesian di akun Anda
        for v in voices:
            labels = str(v.get("labels", {})).lower()
            name = v.get("name", "").lower()
            if "indonesian" in labels or "indonesia" in labels or "id" in labels.split("'"):
                print(f"Menggunakan suara Indonesia: {v.get('name')} ({v.get('voice_id')})")
                return v["voice_id"]

    print(
        "Info: Belum ada suara khusus 'Indonesian' di My Voices.\n"
        "Tips: Buka ElevenLabs -> Voices -> Voice Library -> cari 'Indonesian' -> klik 'Add to My Voices' untuk hasil terbaik.\n"
        "Sementara memakai suara default dengan pengunci language_code='id'..."
    )
    return "EXAVITQu4vr4xnSDxMaL"


def format_storyteller_text(raw_text: str) -> str:
    """Menambah jeda napas alami agar kata awal jelas & intonasi dongeng terasa hidup."""
    text = raw_text.strip()
    # Beri jeda pemanasan singkat di awal agar suku kata pertama tidak terpotong/terburu-buru
    text = f"... {text}"
    # Perpanjang sedikit jeda setelah titik dan koma untuk ritme mendongeng anak
    text = re.sub(r"\.\s+", "... ", text)
    text = re.sub(r",\s+", ", ", text)
    return text


def parse_storybook_ts(file_path: str):
    with open(file_path, "r", encoding="utf-8") as f:
        content = f.read()

    book_blocks = re.split(r"(?=\bid\s*:\s*['\"])", content)
    tasks = []

    for block in book_blocks:
        id_match = re.search(r"\bid\s*:\s*['\"]([^'\"]+)['\"]", block)
        if not id_match or "pages:" not in block:
            continue

        book_id = id_match.group(1)
        page_matches = re.finditer(
            r"pageNumber\s*:\s*(\d+).*?narrationText\s*:\s*(['\"`])(.*?)\2",
            block,
            re.DOTALL,
        )

        for pm in page_matches:
            page_num = int(pm.group(1))
            narration = re.sub(r"\s+", " ", pm.group(3)).strip()

            snippet = block[max(0, pm.start() - 120) : pm.end()]
            title_match = re.search(r"title\s*:\s*(['\"])(.*?)\1", snippet)
            title = title_match.group(2).strip() if title_match else ""

            raw_full = f"{title}. {narration}" if title else narration
            storyteller_text = format_storyteller_text(raw_full)
            filename = f"{book_id}-p{page_num}.mp3"

            tasks.append(
                {
                    "book_id": book_id,
                    "page_number": page_num,
                    "filename": filename,
                    "text": storyteller_text,
                    "chars": len(storyteller_text),
                }
            )

    return tasks


def synthesize_to_mp3(text: str, voice_id: str, out_path: str) -> bool:
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
    headers = {
        "xi-api-key": API_KEY,
        "Content-Type": "application/json",
        "Accept": "audio/mpeg",
    }
    payload = {
        "text": text,
        "model_id": MODEL_ID,
        "language_code": "id",  # Mengunci pelafalan Bahasa Indonesia murni
        "voice_settings": {
            "stability": 0.35,         # Lebih rendah = intonasi lebih ekspresif & tidak datar
            "similarity_boost": 0.75,
            "style": 0.55,             # Ekspresi bercerita hangat
            "speed": 0.86,             # Tempo lebih pelan & jelas untuk anak menyimak
            "use_speaker_boost": True,
        },
    }

    resp = requests.post(url, json=payload, headers=headers, timeout=60)
    if resp.status_code == 200:
        with open(out_path, "wb") as f:
            f.write(resp.content)
        return True
    else:
        print(f"  [GAGAL {resp.status_code}] {resp.text[:200]}")
        return False


if __name__ == "__main__":
    voice_id = find_best_indonesian_voice()
    tasks = parse_storybook_ts(STORYBOOK_TS_PATH)

    if not tasks:
        print("Tidak ada halaman cerita ditemukan.")
        exit(1)

    # Uji 1 halaman pertama dulu agar tidak membuang kuota sebelum Anda puas dengan suaranya
    sample = tasks[0]
    sample_path = os.path.join(OUTPUT_DIR, sample["filename"])
    print(f"\n[UJI SAMPEL 1 HALAMAN] {sample['filename']} ({sample['chars']} karakter)")
    print(f"Teks terformat: {sample['text']}\n")

    if synthesize_to_mp3(sample["text"], voice_id, sample_path):
        print(f"Sampel berhasil disimpan ke: {sample_path}")
        print("Silakan putar file MP3 tersebut terlebih dahulu untuk mengecek intonasi & kecepatannya.")

    cont = input("\nApakah hasil sampel sudah pas dan ingin lanjut generate sisanya? (y/n): ").strip().lower()
    if cont != "y":
        print("Selesai. Anda bisa menyesuaikan speed (misal 0.82 - 0.90) atau menambah suara Indonesia di Voice Library.")
        exit(0)

    for t in tasks[1:]:
        out_path = os.path.join(OUTPUT_DIR, t["filename"])
        print(f"[GENERATE] {t['filename']} ({t['chars']} karakter)...")
        if synthesize_to_mp3(t["text"], voice_id, out_path):
            print(f"  -> Tersimpan: {out_path}")
        time.sleep(0.5)