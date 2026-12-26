"""Download and prepare every asset Center Stage needs.

People and animations: Microsoft Rocketbox (MIT licence).
Materials and lighting: Poly Haven (CC0).

Run from the center-stage folder:
    python tools/fetch_assets.py
Then bake the animations (needs Node.js):
    cd tools && npm install && node bake_anims.mjs
"""

import json
import os
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
CACHE = os.path.join(ROOT, "tools", ".cache")
RB_RAW = "https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets"
RB_API = "https://api.github.com/repos/microsoft/Microsoft-Rocketbox/contents/Assets"

AVATARS = [f"Female_Adult_{i:02d}" for i in range(1, 11)] + [
    f"Male_Adult_{i:02d}" for i in range(1, 11)
]

ANIMS = [
    # in a theatre seat
    "sit_chair_idle_neutral_01",
    "sit_chair_idle_neutral_02",
    "sit_chair_idle_relaxed_01",
    "sit_chair_breathe_01",
    "sit_chair_idle_look_around",
    "sit_chair_idle_yawn",
    "sit_chair_idle_scratch_head",
    "sit_chair_idle_touch_face",
    "sit_chair_idle_cough",
    "sit_chair_gestic_thoughtful",
    "sit_chair_idle_touch_hair",
    "sit_chair_idle_roll_head",
    # reactions
    "claphands_01",
    "claphands_02",
    "cell_phone_textmessage",
    "cheer_03",
    # on their feet: standing, walking, waving and chatting
    "idle_neutral_01",
    "walk_neutral_01",
    "wave_01",
    "gestic_talk_neutral_01",
]

# Clips that move the body forward are only published with the motion kept in;
# bake_anims.mjs turns them into walking on the spot.
FOLDER = {"walk_neutral_01": "all_animations_max_motextr_xy"}

PH_TEXTURES = ["velour_velvet", "rosewood_veneer1", "wood_floor", "dirty_carpet"]
PH_HDRIS = ["theater_02"]


def get(url, retries=3):
    req = urllib.request.Request(
        url, headers={"User-Agent": "center-stage-asset-fetch"}
    )
    tok = os.environ.get("GITHUB_TOKEN")
    if tok and "api.github.com" in url:
        req.add_header("Authorization", f"Bearer {tok}")
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except Exception as e:  # network hiccups
            if attempt == retries - 1:
                raise RuntimeError(f"{url}: {e}")


def save(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(data)


def fetch_to(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return path
    save(path, get(url))
    return path


# --- people ---------------------------------------------------------------
TEX_RE = re.compile(r"^(\w+?)_(body|head|opacity)_(color|normal)\.tga$", re.I)


def fetch_avatar(name):
    out = os.path.join(ASSETS, "avatars", name)
    fetch_to(
        f"{RB_RAW}/Avatars/Adults/{name}/Export/{name}.fbx",
        os.path.join(out, f"{name}.fbx"),
    )
    listing = json.loads(get(f"{RB_API}/Avatars/Adults/{name}/Textures"))
    textures = {}
    for item in listing:
        m = TEX_RE.match(item["name"])
        if not m:
            continue
        part, kind = m.group(2).lower(), m.group(3).lower()
        if part == "opacity":
            dest, size, fmt = f"{part}.png", 512, "PNG"
        elif kind == "color":
            dest, size, fmt = f"{part}_color.jpg", 1024, "JPEG"
        else:
            dest, size, fmt = f"{part}_normal.jpg", 512, "JPEG"
        textures.setdefault(part, {})["map" if kind == "color" else "normal"] = dest
        dest_path = os.path.join(out, dest)
        if os.path.exists(dest_path):
            continue
        im = Image.open(BytesIO(get(item["download_url"])))
        im = im.convert("RGBA" if fmt == "PNG" else "RGB").resize(
            (size, size), Image.LANCZOS
        )
        im.save(
            dest_path, fmt, **({"optimize": True} if fmt == "PNG" else {"quality": 86})
        )
    print("  person", name)
    return {
        "name": name,
        "gender": "f" if name.startswith("Female") else "m",
        "fbx": f"{name}.fbx",
        "textures": textures,
    }


def fetch_anim(clip):
    path = os.path.join(CACHE, "anims", clip + ".fbx")
    folder = FOLDER.get(clip[2:], "all_animations_max_motextr_static")
    fetch_to(f"{RB_RAW}/Animations/{folder}/{clip}.max.fbx", path)
    return clip


# --- materials and lighting -------------------------------------------------
def fetch_texture(asset):
    files = json.loads(get(f"https://api.polyhaven.com/files/{asset}"))
    out = os.path.join(ASSETS, "textures", asset)
    for key, dest in (
        ("Diffuse", "diff.jpg"),
        ("nor_gl", "nor.jpg"),
        ("arm", "arm.jpg"),
    ):
        if key in files:
            fetch_to(files[key]["1k"]["jpg"]["url"], os.path.join(out, dest))
    print("  material", asset)


def fetch_hdri(asset):
    files = json.loads(get(f"https://api.polyhaven.com/files/{asset}"))
    fetch_to(
        files["hdri"]["1k"]["hdr"]["url"], os.path.join(ASSETS, "hdri", f"{asset}.hdr")
    )
    print("  lighting", asset)


def main():
    os.makedirs(ASSETS, exist_ok=True)
    with ThreadPoolExecutor(8) as pool:
        print("People (Rocketbox)…")
        people = list(pool.map(fetch_avatar, AVATARS))
        with open(os.path.join(ASSETS, "avatars", "avatars.json"), "w") as f:
            json.dump(people, f, indent=1)
        print("Animations (Rocketbox)…")
        clips = [f"{g}_{a}" for g in ("f", "m") for a in ANIMS]
        list(pool.map(fetch_anim, clips))
        print("Materials and lighting (Poly Haven)…")
        list(pool.map(fetch_texture, PH_TEXTURES))
        list(pool.map(fetch_hdri, PH_HDRIS))
    with open(os.path.join(CACHE, "anim_list.json"), "w") as f:
        json.dump(clips, f)
    print(
        "Done. Now bake the animations: cd tools && npm install && node bake_anims.mjs"
    )


if __name__ == "__main__":
    sys.exit(main())
