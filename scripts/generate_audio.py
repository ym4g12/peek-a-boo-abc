#!/usr/bin/env python3
"""
Batch-generate offline toddler-friendly English MP3 audio files for Peek-a-Boo ABC
using Microsoft Edge TTS (edge-tts).

Default voice: en-US-AnaNeural (warm, friendly child-like voice)
Default rate:  -12% (slightly slower and crystal clear for 2.5-year-old toddlers)

Usage:
    python scripts/generate_audio.py
    python scripts/generate_audio.py --name Michael --voice en-US-AnaNeural --rate -12%
    python scripts/generate_audio.py --force
    python scripts/generate_audio.py --only-praise --name Michael --force
"""

import argparse
import asyncio
import json
from pathlib import Path
from typing import List, Tuple

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
LETTERS_JSON = ROOT / "src" / "data" / "letters.json"
AUDIO_DIR = ROOT / "public" / "audio"


def build_jobs(baby_name: str, only_praise: bool) -> List[Tuple[Path, str]]:
    jobs: List[Tuple[Path, str]] = []

    praise_lines = [
        f"Yay! Good job, {baby_name}!",
        f"Woohoo! You did it, {baby_name}!",
        f"Amazing, {baby_name}!",
        f"You are so smart, {baby_name}!",
        f"High five, {baby_name}! Yay!",
    ]
    for idx, text in enumerate(praise_lines, start=1):
        jobs.append((AUDIO_DIR / "praise" / f"praise_{idx}.mp3", text))

    generic_praise = [
        "Yay! Good job!",
        "Woohoo! You did it!",
        "Amazing! High five!",
    ]
    for idx, text in enumerate(generic_praise, start=1):
        jobs.append((AUDIO_DIR / "praise" / f"praise_generic_{idx}.mp3", text))

    if only_praise:
        return jobs

    letters = json.loads(LETTERS_JSON.read_text(encoding="utf-8"))
    for item in letters:
        low = item["lower"]
        upper = item["upper"]
        tts_phonics = item["ttsPhonics"]

        jobs.append((AUDIO_DIR / "letters" / f"{low}_name.mp3", f"{upper}!"))
        jobs.append((AUDIO_DIR / "letters" / f"{low}_phonics.mp3", tts_phonics))
        jobs.append((AUDIO_DIR / "prompts" / f"where_is_{low}.mp3", f"Where is {upper}?"))
        jobs.append((AUDIO_DIR / "prompts" / f"thats_{low}.mp3", f"That's {upper}!"))
        jobs.append((AUDIO_DIR / "prompts" / f"lets_find_{low}.mp3", f"Let's find {upper}!"))

    system_lines = {
        "peekaboo.mp3": "Peek-a-boo!",
        "sleepy_time.mp3": "Sleepy time! Bye-bye ABC, see you tomorrow!",
        "snore_hint.mp3": "Shhh... ABC is sleeping. Night night!",
        "yummy.mp3": "Yummy! Nom nom nom!",
    }
    for filename, text in system_lines.items():
        jobs.append((AUDIO_DIR / "system" / filename, text))

    return jobs


async def synthesize_one(
    semaphore: asyncio.Semaphore,
    out_path: Path,
    text: str,
    voice: str,
    rate: str,
    force: bool,
) -> Tuple[str, bool, str]:
    if not force and out_path.exists() and out_path.stat().st_size > 1000:
        return (str(out_path.relative_to(ROOT)), False, "skipped")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    async with semaphore:
        last_err = ""
        for attempt in range(3):
            try:
                communicate = edge_tts.Communicate(text=text, voice=voice, rate=rate)
                await communicate.save(str(out_path))
                if out_path.exists() and out_path.stat().st_size > 500:
                    return (str(out_path.relative_to(ROOT)), True, "ok")
            except Exception as exc:  # noqa: BLE001
                last_err = str(exc)
                await asyncio.sleep(1.0 * (attempt + 1))
        return (str(out_path.relative_to(ROOT)), False, f"failed: {last_err}")


async def main() -> None:
    parser = argparse.ArgumentParser(description="Generate offline MP3 audio for Peek-a-Boo ABC")
    parser.add_argument("--voice", default="en-US-AnaNeural", help="Edge TTS voice name")
    parser.add_argument("--rate", default="-12%", help="Speaking rate adjustment")
    parser.add_argument("--name", default="Michael", help="Baby's English name for praise clips")
    parser.add_argument("--concurrency", type=int, default=6, help="Concurrent TTS requests")
    parser.add_argument("--force", action="store_true", help="Overwrite existing MP3 files")
    parser.add_argument("--only-praise", action="store_true", help="Only regenerate praise clips")
    args = parser.parse_args()

    jobs = build_jobs(args.name, args.only_praise)
    print(f"Generating {len(jobs)} audio files using {args.voice} (rate={args.rate}) for {args.name}...")

    sem = asyncio.Semaphore(max(1, args.concurrency))
    tasks = [
        synthesize_one(sem, path, text, args.voice, args.rate, args.force)
        for path, text in jobs
    ]

    generated = 0
    skipped = 0
    failed = 0

    for coro in asyncio.as_completed(tasks):
        rel_path, was_gen, status = await coro
        if status == "ok" and was_gen:
            generated += 1
        elif status == "skipped":
            skipped += 1
        else:
            failed += 1
            print(f"  [ERROR] {rel_path}: {status}")

    print(f"Done! generated={generated}, skipped={skipped}, failed={failed}")
    if failed > 0:
        raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(main())
