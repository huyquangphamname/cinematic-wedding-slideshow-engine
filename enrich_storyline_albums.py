#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
enrich_storyline_albums.py
Pulls, classifies (hero_*, fam_*, detail_*), and tags wedding photos across the
5 Storyline Chapters from local folders or Google Drive album shortcuts into
./photos/ (or ./03. All_images/) for the 90-Minute Wedding Slideshow Engine.
"""

import argparse
import os
import shutil
import unicodedata
from pathlib import Path

try:
    from PIL import Image, ImageOps
    import numpy as np
    HAS_PIL = True
except ImportError:
    HAS_PIL = False

try:
    import cv2
    HAS_CV2 = True
except ImportError:
    HAS_CV2 = False


IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.webp', '.heic'}

STORYLINE_CHAPTERS = [
    {
        'chapterIdx': 0,
        'key': 'ch1',
        'title': 'Phạm Quang Huy & Võ Thị Thiện Mỹ',
        'subtitle': '12.12.2026',
        'driveFolderUrl': 'https://drive.google.com/drive/folders/<YOUR_GOOGLE_DRIVE_FOLDER_ID>',
        'driveFolderId': '<YOUR_GOOGLE_DRIVE_FOLDER_ID>',
        'localNames': ['Album', '00. Hero_image'],
        'description': 'Cố định từ thư mục Album (Mở màn 12.12.2026).',
    },
    {
        'chapterIdx': 1,
        'key': 'ch2',
        'title': 'Khởi Đầu Hạnh Phúc',
        'subtitle': 'Từng khoảnh khắc dịu dàng bên nhau',
        'driveFolderUrl': 'https://drive.google.com/drive/folders/<YOUR_GOOGLE_DRIVE_FOLDER_ID>',
        'driveFolderId': '<YOUR_GOOGLE_DRIVE_FOLDER_ID>',
        'localNames': ['04. Pre-wedding đã chỉnh sửa', 'ẢNH SLIDE + CỔNG 1'],
        'description': 'Cố định từ thư mục 04. Pre-wedding đã chỉnh sửa.',
    },
    {
        'chapterIdx': 2,
        'key': 'ch3',
        'title': 'Gia Đình',
        'subtitle': '',
        'driveFolderUrl': 'https://drive.google.com/drive/folders/<YOUR_GOOGLE_DRIVE_FOLDER_ID>',
        'driveFolderId': '<YOUR_GOOGLE_DRIVE_FOLDER_ID>',
        'localNames': ['03. All_images', '01. Fam_Fen'],
        'description': 'Cố định từ thư mục 03. All_images.',
    },
    {
        'chapterIdx': 3,
        'key': 'ch4',
        'title': 'Lễ Hôn Phối',
        'subtitle': '',
        'driveFolderUrl': 'https://drive.google.com/drive/folders/<YOUR_GOOGLE_DRIVE_FOLDER_ID>',
        'driveFolderId': '<YOUR_GOOGLE_DRIVE_FOLDER_ID>',
        'localNames': ['slide - Tiệc Huy & Mỹ Hôn Phối'],
        'description': 'Cố định từ thư mục slide - Tiệc Huy & Mỹ Hôn Phối (Lễ Hôn Phối).',
    },
    {
        'chapterIdx': 4,
        'key': 'ch5',
        'title': 'Tình Yêu Song Hành',
        'subtitle': '',
        'driveFolderUrl': 'https://drive.google.com/drive/folders/<YOUR_GOOGLE_DRIVE_FOLDER_ID>',
        'driveFolderId': '<YOUR_GOOGLE_DRIVE_FOLDER_ID>',
        'localNames': ['01. SG CP 8-6-2026', '01. Fam_Fen'],
        'description': 'Cố định từ thư mục 01. SG CP 8-6-2026.',
    },
    {
        'chapterIdx': 5,
        'key': 'ch6',
        'title': 'Trăm Năm Hạnh Phúc',
        'subtitle': 'Today is that one day',
        'driveFolderUrl': 'https://drive.google.com/drive/folders/<YOUR_GOOGLE_DRIVE_FOLDER_ID>',
        'driveFolderId': '<YOUR_GOOGLE_DRIVE_FOLDER_ID>',
        'localNames': ['04. Pre-wedding đã chỉnh sửa'],
        'description': 'Dùng lại ảnh đã chỉnh sửa từ thư mục 04. Pre-wedding đã chỉnh sửa (khép lại câu chuyện & Today is that one day).',
    },
]

PINNED_GATE_MAP = {
    'RIC_3770': 'open_hero_01_ch1_RIC_3770',
    'RIC_3175': 'open_hero_02_ch1_RIC_3175',
    'RIC_3607': 'end_hero_01_ch6_RIC_3607',
    'RIC_4241': 'end_hero_02_ch6_RIC_4241',
}


def detect_category_from_image(img_path: Path, chapter_key: str) -> str:
    """
    Classifies an image into 'hero', 'family', or 'detail' using existing filename
    prefixes first, then OpenCV face count or 48px warm skin-tone heuristic.
    """
    low = img_path.name.lower()
    if low.startswith('detail_') or any(k in low for k in ('detail', 'ring', 'nhan', 'hoa', 'bouquet', 'decor', 'featuring')):
        return 'detail'
    if low.startswith('fam_') or any(k in low for k in ('fam', 'friend', 'giadinh', 'banbe')):
        return 'family'
    if low.startswith('hero_') or low.startswith('open_hero') or low.startswith('end_hero'):
        return 'hero'

    if chapter_key == 'ch3':
        return 'family'

    if HAS_CV2 and HAS_PIL:
        try:
            with Image.open(img_path) as im:
                im = ImageOps.exif_transpose(im).convert('RGB')
                w, h = im.size
                resized = im.resize((360, max(64, int(360 * h / max(1, w)))))
                gray = cv2.cvtColor(np.asarray(resized), cv2.COLOR_RGB2GRAY)
                cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
                faces = cascade.detectMultiScale(gray, 1.15, 4)
                n_faces = len(faces)
                if n_faces == 0:
                    return 'detail'
                if n_faces >= 3:
                    return 'family'
                return 'hero'
        except Exception:
            pass

    if HAS_PIL:
        try:
            with Image.open(img_path) as im:
                im = ImageOps.exif_transpose(im).convert('RGB')
                arr = np.asarray(im.resize((48, 48)), dtype=np.float32)
                r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
                skin_ratio = float(np.mean((r > 95) & (g > 40) & (b > 20) & ((r - g) > 12) & (r > b)))
                if skin_ratio < 0.02:
                    return 'detail'
                if skin_ratio > 0.14 or chapter_key == 'ch4':
                    return 'family'
        except Exception:
            pass

    return 'hero'


def strip_existing_prefix(name: str) -> str:
    for p in ('open_hero_01_', 'open_hero_02_', 'end_hero_01_', 'end_hero_02_', 'hero_', 'fam_', 'detail_'):
        if name.lower().startswith(p):
            return name[len(p):]
    return name


def build_target_filename(orig_name: str, category: str, chapter_key: str) -> str:
    stem_upper = Path(orig_name).stem.upper()
    ext = Path(orig_name).suffix
    for key, pinned_prefix in PINNED_GATE_MAP.items():
        if key in stem_upper:
            return f"{pinned_prefix}{ext}"
    clean_orig = strip_existing_prefix(orig_name)
    prefix = {'hero': 'hero', 'family': 'fam', 'detail': 'detail'}.get(category, 'hero')
    if clean_orig.lower().startswith(f"{chapter_key}_"):
        return f"{prefix}_{clean_orig}"
    return f"{prefix}_{chapter_key}_{clean_orig}"


def list_accessible_images(src_dir: Path) -> list[Path]:
    """Recursively collects readable image files, following Google Drive symlinks safely."""
    results = []
    for dirpath, _, filenames in os.walk(src_dir, followlinks=True):
        for fn in filenames:
            if not fn.startswith('.') and Path(fn).suffix.lower() in IMAGE_EXTS:
                results.append(Path(dirpath) / fn)
    return sorted(results)


def _nfc(s: str) -> str:
    return unicodedata.normalize('NFC', s or '')


def resolve_source_dir(root: Path, local_names: list[str], colab_drive_root: Path | None) -> tuple[Path | None, list[Path]]:
    """Finds the first readable local or Colab Drive source directory containing images (NFC/NFD safe)."""
    candidates = []
    root_entries = []
    try:
        root_entries = list(root.iterdir())
    except (PermissionError, OSError):
        pass
    for name in local_names:
        target_nfc = _nfc(name).lower()
        matched = next((e for e in root_entries if _nfc(e.name).lower() == target_nfc), None)
        candidates.append(matched if matched else (root / name))
        if colab_drive_root:
            candidates.append(colab_drive_root / name)
    for cand in candidates:
        try:
            if cand.exists():
                imgs = list_accessible_images(cand)
                if imgs:
                    return cand, imgs
        except (PermissionError, OSError):
            continue
    return None, []


def enrich_albums(root: Path, dest_dir: Path, dry_run: bool = False, limit_per_chapter: int = 0):
    """Scans each storyline chapter source and copies/prefixes photos into dest_dir."""
    colab_root = Path('/content/drive/MyDrive') if Path('/content/drive/MyDrive').exists() else None
    if not dry_run:
        dest_dir.mkdir(parents=True, exist_ok=True)

    summary = {}
    for ch in STORYLINE_CHAPTERS:
        ch_key = ch['key']
        src_dir, files = resolve_source_dir(root, ch['localNames'], colab_root)
        if not src_dir:
            print(f"[SKIP] {ch_key} ({ch['title']}): Source folder not accessible locally ({ch['localNames']}).")
            print(f"       Drive Link: {ch['driveFolderUrl']}")
            summary[ch_key] = {'status': 'unavailable_in_sandbox_or_missing', 'copied': 0}
            continue

        if limit_per_chapter > 0:
            files = files[:limit_per_chapter]

        copied = 0
        for p in files:
            cat = detect_category_from_image(p, ch_key)
            # In Chapter 3 ("Điểm Tựa Gia Đình"), keep strictly fam_* unless detail/pinned
            if ch_key == 'ch3' and cat == 'hero' and 'fam' not in p.name.lower():
                continue
            target_name = build_target_filename(p.name, cat, ch_key)
            dst_path = dest_dir / target_name
            if not dry_run and not dst_path.exists():
                shutil.copy2(p, dst_path)
            copied += 1

        print(f"[OK] {ch_key} ({ch['title']}): {copied} photos mapped from {src_dir.name} -> {dest_dir.name}/")
        summary[ch_key] = {'status': 'ok', 'copied': copied, 'source': str(src_dir)}
    return summary


def main():
    parser = argparse.ArgumentParser(description='Enrich 5-chapter wedding storyline photos from Google Drive albums.')
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parent, help='Project root folder')
    parser.add_argument('--dest', type=Path, default=None, help='Destination folder (defaults to <root>/photos)')
    parser.add_argument('--limit', type=int, default=0, help='Optional max photos per chapter (0 = all)')
    parser.add_argument('--dry-run', action='store_true', help='Preview mapping without copying files')
    args = parser.parse_args()

    dest_dir = args.dest if args.dest else (args.root / 'photos')
    enrich_albums(args.root, dest_dir, dry_run=args.dry_run, limit_per_chapter=args.limit)


if __name__ == '__main__':
    main()
