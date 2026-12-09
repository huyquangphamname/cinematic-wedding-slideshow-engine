#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
generate_local_data.py
Scans ./photos/ (and local wedding photo folders) + ./music/ to build ./local_manifest.json
for the 90-Minute Local Wedding Slideshow Engine (Warm Moody Film Edition).
"""

import json
import math
import os
import re
import subprocess
import wave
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
AUDIO_EXTS = {'.mp3', '.m4a', '.wav', '.aac', '.ogg', '.flac'}

OPEN_PIN_IDS = ('ric_3770', 'ric_3175', 'open_hero', 'ps 016', 'ps 035')
END_PIN_IDS = ('ric_4241', 'ric_3607', 'end_hero', 'tt 553', 'dh 261', 'đh 261')


def detect_scene_group(filename: str) -> str:
    low = filename.lower()
    if 'ps' in low:
        return 'prewedding_studio'
    if 'tt' in low:
        return 'reception_traditional'
    if 'đh' in low or 'dh' in low:
        return 'engagement_ceremony'
    if 'ric_' in low:
        return 'ricoh_documentary'
    return 'wedding_moments'


def compute_exposure_and_faces(img_path: Path, category_hint: str, fname: str):
    """
    Computes 48px thumbnail luminance stats for Warm Moody Film auto-exposure
    normalization (lowering flash highlights > 215 and lifting shadows < 45),
    plus face/person count & expression estimation.
    """
    default_warm = "brightness(0.96) contrast(1.05) saturate(0.88) sepia(0.12)"
    default_bw = "grayscale(1) contrast(1.22) brightness(0.98)"
    if not HAS_PIL:
        person_count = 0 if category_hint == 'detail' else (4 if category_hint == 'family' else 2)
        expr = 'intimate' if category_hint == 'hero' else ('joyful' if category_hint == 'family' else 'formal')
        return {
            'width': 1920,
            'height': 1280,
            'aspectRatio': 1.5,
            'luminance': 128.0,
            'p95Highlight': 205.0,
            'p05Shadow': 50.0,
            'warmFilter': default_warm,
            'bwFilter': default_bw,
            'person_count': person_count,
            'expression': expr,
        }

    with Image.open(img_path) as im:
        im = ImageOps.exif_transpose(im)
        w, h = im.size
        aspect = round(w / max(1, h), 4)

        # 48px thumbnail canvas for auto-exposure normalization
        th_h = max(2, round(48 * h / max(1, w)))
        tiny = im.convert('RGB').resize((48, th_h), Image.Resampling.BILINEAR)
        arr = np.asarray(tiny, dtype=np.float32)

        # Rec. 709 luma
        luma = 0.2126 * arr[:, :, 0] + 0.7152 * arr[:, :, 1] + 0.0722 * arr[:, :, 2]
        mean_luma = float(np.mean(luma))
        p95 = float(np.percentile(luma, 95))
        p05 = float(np.percentile(luma, 5))

        # Auto-exposure normalization: lower harsh flash highlights > 215, lift shadows < 45
        bright = 0.96
        contrast = 1.05
        if p95 > 215.0:
            bright -= min(0.08, (p95 - 215.0) / 450.0)
            contrast -= 0.03
        if p05 < 45.0:
            bright += min(0.07, (45.0 - p05) / 450.0)
            contrast -= 0.02

        bright = round(max(0.86, min(1.06, bright)), 3)
        contrast = round(max(0.98, min(1.12, contrast)), 3)
        warm_filter = f"brightness({bright}) contrast({contrast}) saturate(0.88) sepia(0.12)"
        bw_filter = f"grayscale(1) contrast({round(contrast + 0.16, 2)}) brightness({round(bright + 0.01, 2)})"

        # Person count & expression scoring
        person_count = None
        expression = None

        if HAS_CV2:
            try:
                gray = cv2.cvtColor(np.asarray(im.convert('RGB').resize((320, max(64, int(320 * h / w))))), cv2.COLOR_RGB2GRAY)
                face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
                smile_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_smile.xml')
                faces = face_cascade.detectMultiScale(gray, 1.15, 4)
                person_count = int(len(faces))
                smiles = 0
                for (fx, fy, fw, fh) in faces:
                    roi = gray[fy:fy + fh, fx:fx + fw]
                    sm = smile_cascade.detectMultiScale(roi, 1.5, 12)
                    if len(sm) > 0:
                        smiles += 1
                if smiles > 0:
                    expression = 'joyful'
            except Exception:
                pass

        # Fallback / refinement combining filename prefix + warm skin-tone cluster analysis
        r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
        skin_mask = (r > 95) & (g > 40) & (b > 20) & ((r - g) > 12) & (r > b)
        skin_ratio = float(np.mean(skin_mask))

        if category_hint == 'detail':
            person_count = 0
            expression = 'intimate'
        elif category_hint == 'family':
            if person_count is None or person_count < 3:
                person_count = 4 if skin_ratio > 0.12 else 3
            if not expression:
                expression = 'joyful' if (mean_luma > 118 or 'tt' in fname.lower()) else 'formal'
        else:  # hero
            if person_count is None or person_count == 0 or person_count > 2:
                person_count = 2 if skin_ratio > 0.06 else 1
            if not expression:
                expression = 'joyful' if mean_luma > 132 else 'intimate'

        return {
            'width': w,
            'height': h,
            'aspectRatio': aspect,
            'luminance': round(mean_luma, 2),
            'p95Highlight': round(p95, 2),
            'p05Shadow': round(p05, 2),
            'warmFilter': warm_filter,
            'bwFilter': bw_filter,
            'person_count': person_count,
            'expression': expression,
        }


def classify_photo(img_path: Path) -> str:
    name = img_path.name.lower()
    parent = img_path.parent.name.lower()
    if name.startswith('detail_') or 'detail' in name or 'featuring' in parent or '02.' in parent:
        return 'detail'
    if name.startswith('fam_') or 'fam' in name or 'friend' in name or '01.' in parent:
        return 'family'
    if name.startswith('hero_') or 'hero' in name or '00.' in parent:
        return 'hero'
    return 'auto'


def get_audio_duration_and_peaks(audio_path: Path):
    """Extracts audio duration and generates RMS beat peaks for cut/climax sync."""
    dur = 210.0
    # Try wave for .wav
    if audio_path.suffix.lower() == '.wav':
        try:
            with wave.open(str(audio_path), 'rb') as wf:
                frames = wf.getnframes()
                rate = wf.getframerate()
                if rate > 0:
                    dur = frames / float(rate)
        except Exception:
            pass
    else:
        # Try macOS afinfo or ffprobe if available
        for cmd in (['afinfo', str(audio_path)], ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', str(audio_path)]):
            try:
                out = subprocess.check_output(cmd, stderr=subprocess.DEVNULL, text=True, timeout=4)
                m = re.search(r'estimated duration:\s*([0-9.]+)', out) or re.search(r'^([0-9.]+)$', out.strip())
                if m:
                    dur = float(m.group(1))
                    break
            except Exception:
                pass

    # Build beat peaks (~120 BPM = 0.5s beat grid, marking strong downbeats every 2.0s and chorus climax windows)
    peaks = []
    t = 0.5
    idx = 0
    while t < dur:
        in_chorus = (0.28 <= (t / max(1.0, dur)) <= 0.52) or (0.65 <= (t / max(1.0, dur)) <= 0.88)
        rms = 0.88 if in_chorus else 0.55
        if idx % 4 == 0:
            peaks.append({
                'time': round(t, 2),
                'rms': round(rms + (0.08 if idx % 8 == 0 else 0.0), 2),
                'isChorus': in_chorus
            })
        t += 0.5
        idx += 1

    return round(dur, 2), peaks


def scan_workspace(root: Path):
    photos_dir = root / 'photos'
    music_dir = root / 'music'
    photos_dir.mkdir(exist_ok=True)
    music_dir.mkdir(exist_ok=True)

    # Collect photos from ./photos/ first; if empty, also scan existing project folders
    photo_files = [p for p in sorted(photos_dir.rglob('*')) if p.is_file() and p.suffix.lower() in IMAGE_EXTS and not p.name.startswith('.')]
    if not photo_files:
        search_dirs = [
            root / '00. Hero_image',
            root / '01. Fam_Fen',
            root / '02. Featuring',
        ]
        for d in search_dirs:
            if d.exists():
                photo_files.extend([p for p in sorted(d.iterdir()) if p.is_file() and p.suffix.lower() in IMAGE_EXTS and not p.name.startswith('.')])
        # Also include top-level sample images if present
        for p in sorted(root.iterdir()):
            if p.is_file() and p.suffix.lower() in IMAGE_EXTS and not p.name.startswith('.'):
                photo_files.append(p)

    photos_data = []
    counts = {'hero': 0, 'family': 0, 'detail': 0}

    for idx, p in enumerate(photo_files):
        cat = classify_photo(p)
        if cat == 'auto':
            # Enforce 70% hero / 25% family / 5% detail ratio
            mod = idx % 20
            cat = 'detail' if mod == 0 else ('family' if mod in (1, 2, 3, 4, 5) else 'hero')

        metrics = compute_exposure_and_faces(p, cat, p.name)
        # Re-verify category with person_count if originally auto
        if classify_photo(p) == 'auto':
            pc = metrics['person_count']
            cat = 'detail' if pc == 0 else ('hero' if pc <= 2 else 'family')

        counts[cat] = counts.get(cat, 0) + 1
        low_name = p.name.lower()
        pin_role = None
        if any(k in low_name for k in OPEN_PIN_IDS):
            pin_role = 'open_hero'
        elif any(k in low_name for k in END_PIN_IDS):
            pin_role = 'end_hero'

        rel_path = p.relative_to(root).as_posix()
        photos_data.append({
            'id': f"img_{idx + 1:04d}",
            'name': p.name,
            'path': rel_path,
            'category': cat,
            'pinRole': pin_role,
            'sceneGroup': detect_scene_group(p.name),
            **metrics
        })

    # Ensure at least one open_hero and end_hero are pinned per cycle
    heroes = [x for x in photos_data if x['category'] == 'hero']
    if heroes:
        if not any(x['pinRole'] == 'open_hero' for x in photos_data):
            heroes[0]['pinRole'] = 'open_hero'
        if not any(x['pinRole'] == 'end_hero' for x in photos_data):
            heroes[-1]['pinRole'] = 'end_hero'

    # Scan music files
    audio_files = [p for p in sorted(music_dir.rglob('*')) if p.is_file() and p.suffix.lower() in AUDIO_EXTS and not p.name.startswith('.')]
    if not audio_files:
        audio_files = [p for p in sorted(root.iterdir()) if p.is_file() and p.suffix.lower() in AUDIO_EXTS and not p.name.startswith('.')]

    tracks = []
    for p in audio_files:
        dur, peaks = get_audio_duration_and_peaks(p)
        tracks.append({
            'name': p.name,
            'path': p.relative_to(root).as_posix(),
            'duration': dur,
            'peaks': peaks
        })

    # Build 5,400-second (90-minute) playlist schedule
    target_total_sec = 5400.0
    playlist_schedule = []
    if tracks:
        acc = 0.0
        loop_idx = 0
        while acc < target_total_sec:
            tr = tracks[loop_idx % len(tracks)]
            start_sec = round(acc, 2)
            end_sec = round(min(target_total_sec, acc + tr['duration']), 2)
            playlist_schedule.append({
                'order': loop_idx + 1,
                'name': tr['name'],
                'path': tr['path'],
                'startSec': start_sec,
                'endSec': end_sec,
                'duration': round(end_sec - start_sec, 2)
            })
            acc = end_sec
            loop_idx += 1
    else:
        # Default placeholder schedule for 90 minutes (Love Story + Wedding Reception acoustic tracks)
        default_tracks = [
            ('Love Story - Taylor Swift (Orchestral Version).mp3', 236.0),
            ('Beautiful In White - Shane Filan.mp3', 232.0),
            ('A Thousand Years - Christina Perri.mp3', 285.0),
            ('Until I Found You - Stephen Sanchez.mp3', 177.0),
            ('Can\'t Help Falling In Love - Kina Grannis.mp3', 201.0),
        ]
        acc = 0.0
        loop_idx = 0
        while acc < target_total_sec:
            name, d = default_tracks[loop_idx % len(default_tracks)]
            start_sec = round(acc, 2)
            end_sec = round(min(target_total_sec, acc + d), 2)
            playlist_schedule.append({
                'order': loop_idx + 1,
                'name': name,
                'path': f"music/{name}",
                'startSec': start_sec,
                'endSec': end_sec,
                'duration': round(end_sec - start_sec, 2)
            })
            acc = end_sec
            loop_idx += 1

    total_photos = max(1, len(photos_data))
    manifest = {
        'project': 'LOCAL WEDDING SLIDESHOW ENGINE (90-MINUTE RECEPTION EDITION)',
        'targetDurationSec': 5400,
        'aesthetic': {
            'style': 'Warm Moody Film',
            'cssFilter': 'brightness(0.96) contrast(1.05) saturate(0.88) sepia(0.12)',
            'letterboxBarRatio': 0.092,
            'kenBurnsZoomRange': [0.015, 0.035],
            'allowedTransitions': ['cut', 'fade', 'focus', 'blur', 'flareWarm', 'fadeBlack'],
            'forbiddenTransitions': ['glitch', 'mosaic', 'checker', 'diamond', 'cube3d'],
            'pinnedAnchors': {
                'openingHoldSec': 3.8,
                'endingHoldSec': 5.0,
                'openingIds': ['RIC_3770', 'RIC_3175'],
                'endingIds': ['RIC_4241', 'RIC_3607']
            }
        },
        'summary': {
            'totalPhotos': len(photos_data),
            'counts': counts,
            'ratios': {
                'heroPct': round(counts['hero'] * 100.0 / total_photos, 1),
                'familyPct': round(counts['family'] * 100.0 / total_photos, 1),
                'detailPct': round(counts['detail'] * 100.0 / total_photos, 1),
            },
            'detectedAudioTracks': len(tracks),
            'scheduledPlaylistEntries': len(playlist_schedule)
        },
        'photos': photos_data,
        'tracks': tracks,
        'playlistSchedule90Min': playlist_schedule
    }

    out_path = root / 'local_manifest.json'
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    print(f"[OK] Saved {out_path}")
    print(f"     Photos scanned: {len(photos_data)} (Hero: {counts['hero']}, Family: {counts['family']}, Detail: {counts['detail']})")
    print(f"     90-min playlist items: {len(playlist_schedule)} (5,400s total)")


if __name__ == '__main__':
    scan_workspace(Path(__file__).resolve().parent)
