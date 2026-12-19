#!/usr/bin/env python3
"""
Batch-generate offline toddler-friendly English + Chinese MP3 audio files
for the 7-in-1 Wonder Park PWA using Microsoft Edge TTS (edge-tts).

Voices:
  - English: en-US-AnaNeural (warm child-friendly voice, rate -12%)
  - Chinese: zh-CN-XiaoyiNeural (natural gentle voice, rate -10%)
  - Melodic ABC Song: en-US-AnaNeural with per-note musical pitch offsets (C4..A4)

Edge TTS natively outputs lightweight 24kHz 48kbps mono MP3s (~8-14 KB per short clip),
keeping total PWA bundle fast on mobile networks.

Usage:
    python scripts/generate_audio.py
    python scripts/generate_audio.py --only-modules
    python scripts/generate_audio.py --only-sing --force
    python scripts/generate_audio.py --only-praise --name Michael --force
"""

import argparse
import asyncio
import json
from dataclasses import dataclass
from pathlib import Path
from typing import List, Tuple

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
LETTERS_JSON = ROOT / "src" / "data" / "letters.json"
AUDIO_DIR = ROOT / "public" / "audio"


@dataclass
class AudioJob:
    out_path: Path
    text: str
    voice: str
    rate: str
    pitch: str = "+0Hz"


# Musical pitch offsets matching the C-major ABC Song (Twinkle Twinkle melody)
ABC_SONG_PITCH_TABLE = {
    # C4
    "a": ("-28Hz", "+8%"),
    "b": ("-28Hz", "+8%"),
    "p": ("-28Hz", "+4%"),
    "z": ("-28Hz", "+2%"),
    # D4 (L-M-N-O are slightly snappier to match the classic rhythm)
    "l": ("-8Hz", "+26%"),
    "m": ("-8Hz", "+26%"),
    "n": ("-8Hz", "+26%"),
    "o": ("-8Hz", "+26%"),
    "v": ("-8Hz", "+6%"),
    # E4
    "j": ("+16Hz", "+8%"),
    "k": ("+16Hz", "+8%"),
    "t": ("+16Hz", "+8%"),
    "u": ("+16Hz", "+8%"),
    "y": ("+16Hz", "+6%"),
    # F4
    "h": ("+32Hz", "+8%"),
    "i": ("+32Hz", "+8%"),
    "s": ("+32Hz", "+6%"),
    "x": ("+32Hz", "+6%"),
    # G4
    "c": ("+54Hz", "+8%"),
    "d": ("+54Hz", "+8%"),
    "g": ("+54Hz", "+4%"),
    "q": ("+54Hz", "+8%"),
    "r": ("+54Hz", "+8%"),
    "w": ("+54Hz", "+10%"),
    # A4
    "e": ("+76Hz", "+8%"),
    "f": ("+76Hz", "+8%"),
}


def build_praise_jobs(baby_name: str, en_voice: str, en_rate: str) -> List[AudioJob]:
    jobs: List[AudioJob] = []

    praise_lines = [
        f"Yay! Good job, {baby_name}!",
        f"Woohoo! You did it, {baby_name}!",
        f"Amazing, {baby_name}!",
        f"You are so smart, {baby_name}!",
        f"High five, {baby_name}! Yay!",
    ]
    for idx, text in enumerate(praise_lines, start=1):
        jobs.append(AudioJob(AUDIO_DIR / "praise" / f"praise_{idx}.mp3", text, en_voice, en_rate))

    generic_praise = [
        "Yay! Good job!",
        "Woohoo! You did it!",
        "Amazing! High five!",
    ]
    for idx, text in enumerate(generic_praise, start=1):
        jobs.append(AudioJob(AUDIO_DIR / "praise" / f"praise_generic_{idx}.mp3", text, en_voice, en_rate))

    return jobs


def build_abc_jobs(en_voice: str, en_rate: str) -> List[AudioJob]:
    jobs: List[AudioJob] = []
    letters = json.loads(LETTERS_JSON.read_text(encoding="utf-8"))
    for item in letters:
        low = item["lower"]
        upper = item["upper"]
        tts_phonics = item["ttsPhonics"]

        jobs.append(AudioJob(AUDIO_DIR / "letters" / f"{low}_name.mp3", f"{upper}!", en_voice, en_rate))
        jobs.append(AudioJob(AUDIO_DIR / "letters" / f"{low}_phonics.mp3", tts_phonics, en_voice, en_rate))
        jobs.append(AudioJob(AUDIO_DIR / "prompts" / f"where_is_{low}.mp3", f"Where is {upper}?", en_voice, en_rate))
        jobs.append(AudioJob(AUDIO_DIR / "prompts" / f"thats_{low}.mp3", f"That's {upper}!", en_voice, en_rate))
        jobs.append(AudioJob(AUDIO_DIR / "prompts" / f"lets_find_{low}.mp3", f"Let's find {upper}!", en_voice, en_rate))

    system_lines = {
        "peekaboo.mp3": "Peek-a-boo!",
        "sleepy_time.mp3": "Sleepy time! Bye-bye ABC, see you tomorrow!",
        "snore_hint.mp3": "Shhh... ABC is sleeping. Night night!",
        "yummy.mp3": "Yummy! Nom nom nom!",
    }
    for filename, text in system_lines.items():
        jobs.append(AudioJob(AUDIO_DIR / "system" / filename, text, en_voice, en_rate))

    return jobs


def build_sing_jobs(en_voice: str) -> List[AudioJob]:
    """Melodic pitch-tuned letter clips for the ABC Song (public/audio/sing/{a..z}.mp3)."""
    jobs: List[AudioJob] = []
    for ch in "abcdefghijklmnopqrstuvwxyz":
        pitch, rate = ABC_SONG_PITCH_TABLE[ch]
        jobs.append(
            AudioJob(
                AUDIO_DIR / "sing" / f"{ch}.mp3",
                f"{ch.upper()}!",
                en_voice,
                rate,
                pitch=pitch,
            )
        )
    return jobs


def build_module_jobs(
    en_voice: str,
    en_rate: str,
    zh_voice: str,
    zh_rate: str,
) -> List[AudioJob]:
    jobs: List[AudioJob] = []
    mod = AUDIO_DIR / "modules"

    def add_bi(rel_base: str, en_text: str, zh_text: str) -> None:
        jobs.append(AudioJob(mod / f"{rel_base}_en.mp3", en_text, en_voice, en_rate))
        jobs.append(AudioJob(mod / f"{rel_base}_zh.mp3", zh_text, zh_voice, zh_rate))

    # ------------------------------------------------------------------
    # Chinese Praise & System lines
    # ------------------------------------------------------------------
    zh_praises = [
        ("praise_zh/praise_zh_1.mp3", "太棒啦！宝宝真聪明！"),
        ("praise_zh/praise_zh_2.mp3", "耶！答对啦！"),
        ("praise_zh/praise_zh_3.mp3", "好厉害呀，给你击掌！"),
        ("system_zh/peekaboo_zh.mp3", "躲猫猫！"),
        ("system_zh/sleepy_time_zh.mp3", "睡觉时间到啦，拜拜，明天再一起玩哦！"),
        ("system_zh/snore_hint_zh.mp3", "嘘，小伙伴睡着啦，晚安！"),
        ("system_zh/yummy_zh.mp3", "啊呜，真好吃！"),
    ]
    for rel, text in zh_praises:
        jobs.append(AudioJob(mod / rel, text, zh_voice, zh_rate))

    # ------------------------------------------------------------------
    # Module 1: Colors, Shapes & Sizes
    # ------------------------------------------------------------------
    colors = [
        ("red", "Red!", "红色！", "Feed the red one!", "喂给红色的小怪兽！"),
        ("yellow", "Yellow!", "黄色！", "Feed the yellow one!", "喂给黄色的小怪兽！"),
        ("blue", "Blue!", "蓝色！", "Feed the blue one!", "喂给蓝色的小怪兽！"),
        ("green", "Green!", "绿色！", "Feed the green one!", "喂给绿色的小怪兽！"),
        ("orange", "Orange!", "橙色！", "Feed the orange one!", "喂给橙色的小怪兽！"),
        ("purple", "Purple!", "紫色！", "Feed the purple one!", "喂给紫色的小怪兽！"),
    ]
    for cid, en_n, zh_n, en_p, zh_p in colors:
        add_bi(f"colors/{cid}", en_n, zh_n)
        add_bi(f"colors/feed_{cid}", en_p, zh_p)

    shapes = [
        ("circle", "Circle!", "圆形！", "Find the circle!", "找找圆形在哪里！"),
        ("square", "Square!", "正方形！", "Find the square!", "找找正方形在哪里！"),
        ("triangle", "Triangle!", "三角形！", "Find the triangle!", "找找三角形在哪里！"),
        ("star", "Star!", "星星！", "Find the star!", "找找星星在哪里！"),
        ("heart", "Heart!", "爱心！", "Find the heart!", "找找爱心在哪里！"),
    ]
    for sid, en_n, zh_n, en_p, zh_p in shapes:
        add_bi(f"shapes/{sid}", en_n, zh_n)
        add_bi(f"shapes/find_{sid}", en_p, zh_p)

    add_bi("sizes/ask_big", "Which one is big?", "哪一个是大大的？")
    add_bi("sizes/ask_small", "Which one is small?", "哪一个是小小的？")
    add_bi("sizes/big", "Big!", "大大的！")
    add_bi("sizes/small", "Small!", "小小的！")

    # ------------------------------------------------------------------
    # Module 2: 1-5 Counting
    # ------------------------------------------------------------------
    numbers = [
        (1, "One!", "一！"),
        (2, "Two!", "二！"),
        (3, "Three!", "三！"),
        (4, "Four!", "四！"),
        (5, "Five!", "五！"),
    ]
    for n, en_n, zh_n in numbers:
        add_bi(f"counting/num_{n}", en_n, zh_n)

    counting_items = [
        ("apple", "Baby Shark", "小鲨鱼", "apple", "apples", "个苹果"),
        ("strawberry", "Baby Dino", "小恐龙", "strawberry", "strawberries", "颗草莓"),
        ("dino", "Baby Shark", "小鲨鱼", "little dinosaur", "little dinosaurs", "只小恐龙"),
        ("star", "Baby Dino", "小恐龙", "star", "stars", "颗星星"),
    ]
    for item_id, buddy_en, buddy_zh, sg_en, pl_en, zh_unit in counting_items:
        for n in range(1, 6):
            noun_en = sg_en if n == 1 else pl_en
            zh_num = "两" if n == 2 else str(n)
            add_bi(
                f"counting/ask_{n}_{item_id}",
                f"Give {buddy_en} {n} {noun_en}!",
                f"给{buddy_zh}{zh_num}{zh_unit}吧！",
            )

    # ------------------------------------------------------------------
    # Module 3: Daily Habits
    # ------------------------------------------------------------------
    add_bi("habits/brush_start", "Let's brush little bear's teeth!", "来帮小熊刷刷牙吧！")
    add_bi("habits/brush_done", "Sparkly clean teeth! Yay!", "牙齿刷得白白亮亮的，真棒！")
    add_bi("habits/wash_start", "Tap the little germs to make bubbles!", "点一点小细菌，变成香皂泡泡吧！")
    add_bi("habits/wash_rinse", "Tap the faucet to rinse with water!", "点一点水龙头，把泡泡冲干净吧！")
    add_bi("habits/wash_done", "Clean and fresh hands!", "小手洗得香香的，真干净！")
    add_bi("habits/tidy_start", "Let's put the toys into the box!", "把玩具收进收纳箱吧！")
    add_bi("habits/tidy_done", "Tidy room! What a good helper!", "房间收得真整齐，小帮手真棒！")

    # ------------------------------------------------------------------
    # Module 4: Emotions & Body Parts
    # ------------------------------------------------------------------
    emotions = [
        ("happy", "Happy! Haha!", "开心！哈哈！"),
        ("sad", "Sad. It's okay!", "难过，没关系哦！"),
        ("angry", "Angry! Let's take a deep breath!", "生气啦，深呼吸一下吧！"),
        ("sleepy", "Sleepy! Time to rest!", "困啦，打个哈欠！"),
        ("surprised", "Surprised! Oh wow!", "惊讶！哇哦！"),
    ]
    for eid, en_t, zh_t in emotions:
        add_bi(f"emotions/{eid}", en_t, zh_t)

    add_bi("emotions/calm_breath", "Deep breath! Blow rainbow bubbles! All happy now!", "呼，吹出彩虹泡泡，心情变好啦！")
    add_bi("emotions/calm_hug", "Big warm hug! Feeling happy again!", "大大的抱抱，又开心起来啦！")

    body_parts = [
        ("eyes", "Eyes!", "眼睛！", "Where are the eyes?", "眼睛在哪里呀？"),
        ("nose", "Nose!", "鼻子！", "Where is the nose?", "鼻子在哪里呀？"),
        ("mouth", "Mouth!", "嘴巴！", "Where is the mouth?", "嘴巴在哪里呀？"),
        ("ears", "Ears!", "耳朵！", "Where are the ears?", "耳朵在哪里呀？"),
        ("hands", "Hands!", "小手！", "Where are the hands?", "小手在哪里呀？"),
        ("feet", "Feet!", "小脚！", "Where are the feet?", "小脚在哪里呀？"),
    ]
    for bid, en_n, zh_n, en_q, zh_q in body_parts:
        add_bi(f"body/{bid}", en_n, zh_n)
        add_bi(f"body/where_{bid}", en_q, zh_q)

    # ------------------------------------------------------------------
    # Module 5: Animals & Vehicles
    # ------------------------------------------------------------------
    animals = [
        ("dog", "Dog! Woof woof!", "小狗！汪汪汪！", "Who goes woof woof?", "谁在汪汪汪叫呀？"),
        ("cat", "Cat! Meow meow!", "小猫！喵喵喵！", "Who goes meow meow?", "谁在喵喵喵叫呀？"),
        ("duck", "Duck! Quack quack!", "小鸭！嘎嘎嘎！", "Who goes quack quack?", "谁在嘎嘎嘎叫呀？"),
        ("cow", "Cow! Moo moo!", "小牛！哞哞哞！", "Who goes moo moo?", "谁在哞哞哞叫呀？"),
        ("sheep", "Sheep! Baa baa!", "小羊！咩咩咩！", "Who goes baa baa?", "谁在咩咩咩叫呀？"),
        ("pig", "Pig! Oink oink!", "小猪！哼哼哼！", "Who goes oink oink?", "谁在哼哼哼叫呀？"),
        ("frog", "Frog! Ribbit ribbit!", "青蛙！呱呱呱！", "Who goes ribbit ribbit?", "谁在呱呱呱叫呀？"),
        ("elephant", "Elephant! Toot toot!", "大象！嘟嘟嘟！", "Who has a long nose and goes toot toot?", "谁有长长的鼻子呀？"),
    ]
    for aid, en_n, zh_n, en_q, zh_q in animals:
        add_bi(f"animals/{aid}", en_n, zh_n)
        add_bi(f"animals/ask_{aid}", en_q, zh_q)

    vehicles = [
        ("fire_truck", "Fire truck!", "消防车！", "Which one is the fire truck?", "哪一个是消防车呀？"),
        ("excavator", "Excavator!", "挖掘机！", "Which one is the excavator?", "哪一个是挖掘机呀？"),
        ("bus", "School bus!", "公交车！", "Which one is the bus?", "哪一个是公交车呀？"),
        ("police_car", "Police car!", "警车！", "Which one is the police car?", "哪一个是警车呀？"),
        ("train", "Train! Choo choo!", "小火车！呜呜呜！", "Which one is the train?", "哪一个是小火车呀？"),
        ("ambulance", "Ambulance!", "救护车！", "Which one is the ambulance?", "哪一个是救护车呀？"),
        ("airplane", "Airplane!", "飞机！", "Which one is the airplane?", "哪一个是飞机呀？"),
        ("car", "Little car! Beep beep!", "小汽车！滴滴滴！", "Which one is the little car?", "哪一个是小汽车呀？"),
    ]
    for vid, en_n, zh_n, en_q, zh_q in vehicles:
        add_bi(f"vehicles/{vid}", en_n, zh_n)
        add_bi(f"vehicles/ask_{vid}", en_q, zh_q)

    return jobs


async def synthesize_one(
    semaphore: asyncio.Semaphore,
    job: AudioJob,
    force: bool,
) -> Tuple[str, bool, str]:
    if not force and job.out_path.exists() and job.out_path.stat().st_size > 800:
        return (str(job.out_path.relative_to(ROOT)), False, "skipped")

    job.out_path.parent.mkdir(parents=True, exist_ok=True)
    async with semaphore:
        last_err = ""
        for attempt in range(3):
            try:
                communicate = edge_tts.Communicate(
                    text=job.text,
                    voice=job.voice,
                    rate=job.rate,
                    pitch=job.pitch,
                )
                await communicate.save(str(job.out_path))
                if job.out_path.exists() and job.out_path.stat().st_size > 400:
                    return (str(job.out_path.relative_to(ROOT)), True, "ok")
            except Exception as exc:  # noqa: BLE001
                last_err = str(exc)
                await asyncio.sleep(1.0 * (attempt + 1))
        return (str(job.out_path.relative_to(ROOT)), False, f"failed: {last_err}")


async def main() -> None:
    parser = argparse.ArgumentParser(description="Generate offline bilingual MP3 audio for Wonder Park PWA")
    parser.add_argument("--voice", default="en-US-AnaNeural", help="English Edge TTS voice name")
    parser.add_argument("--rate", default="-12%", help="English speaking rate adjustment")
    parser.add_argument("--zh-voice", default="zh-CN-XiaoyiNeural", help="Chinese Edge TTS voice name")
    parser.add_argument("--zh-rate", default="-10%", help="Chinese speaking rate adjustment")
    parser.add_argument("--name", default="Michael", help="Baby's English name for praise clips")
    parser.add_argument("--concurrency", type=int, default=6, help="Concurrent TTS requests")
    parser.add_argument("--force", action="store_true", help="Overwrite existing MP3 files")
    parser.add_argument("--only-praise", action="store_true", help="Only regenerate English praise clips")
    parser.add_argument("--only-sing", action="store_true", help="Only generate melodic ABC sing clips")
    parser.add_argument("--only-modules", action="store_true", help="Only generate new modules + sing clips")
    args = parser.parse_args()

    jobs: List[AudioJob] = []
    if args.only_praise:
        jobs = build_praise_jobs(args.name, args.voice, args.rate)
    elif args.only_sing:
        jobs = build_sing_jobs(args.voice)
    elif args.only_modules:
        jobs = build_sing_jobs(args.voice) + build_module_jobs(
            args.voice, args.rate, args.zh_voice, args.zh_rate
        )
    else:
        jobs = (
            build_praise_jobs(args.name, args.voice, args.rate)
            + build_abc_jobs(args.voice, args.rate)
            + build_sing_jobs(args.voice)
            + build_module_jobs(args.voice, args.rate, args.zh_voice, args.zh_rate)
        )

    print(
        f"Generating {len(jobs)} audio files (EN={args.voice} {args.rate}, ZH={args.zh_voice} {args.zh_rate})..."
    )

    sem = asyncio.Semaphore(max(1, args.concurrency))
    tasks = [synthesize_one(sem, job, args.force) for job in jobs]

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
