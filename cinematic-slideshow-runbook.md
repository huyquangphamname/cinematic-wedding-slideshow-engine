# Cinematic Wedding & Editorial Slideshow Production Runbook

This runbook governs the end-to-end execution and verification of the Cinematic Wedding & Editorial Slideshow Engine. Because visual framing, color science, layout geometry, streaming file I/O, and audio synthesis depend on strict execution order, each module below establishes preconditions that downstream stages rely on—from 48px pre-analysis telemetry and non-destructive grading through layout invariants, fragmented MP4 streaming, and copyright-safe `OfflineAudioContext` sound design.

---

## 1. Color & Image Optimization Pipeline

High-resolution wedding photography (ranging from `1920×1080` to `15000×10500` px) cannot be graded or framed blindly at render time without risking clipped wedding-dress highlights, tinted black-and-white frames, or cropped subjects. The engine therefore separates lightweight pre-analysis from multi-pass rendering.

### 1.1 Fast 48px Pre-Analysis Telemetry

Before full-resolution bitmaps enter the render loop, `analyzeExposure48px` (JavaScript) or `compute_exposure_and_faces` (Python) downsamples each image to a 48px-wide analysis canvas to extract exposure, color-channel, and framing metadata.

1. **Dynamic Range & Luma Extraction**: Measure mean `luminance`, the 5th-percentile shadow floor (`p05Shadow`), and the 95th-percentile highlight ceiling (`p95Highlight`) to quantify underexposure and highlight headroom before any gain is applied.
2. **Monochrome Detection**: Evaluate `colorSpread` ($\max(|R-G|, |G-B|, |R-B|)$) to flag true black-and-white images with `isMonochrome = true`, preventing downstream warm/cool color separation from tinting grayscale frames.
3. **Focal-Point Anti-Crop (`focalX`, `focalY`)**: Run the skin-tone and face-centered heuristic targeting `targetScreenY` $\approx 0.34$ for portraits and `0.50` for detail shots so Smart Cover framing never slices off heads, crowns, or bouquets.

### 1.2 Non-Destructive 5-Stage Grading & `.CUBE` LUT Integration

Color grading is executed via `computeTouchUpFilter` and `applyTouchUpGradingPasses`. When all presets and sliders are off, the pipeline bypasses grading entirely (`filter: 'none'`).

| Stage | Module Identifier | Primary Parameters & Formula | Operational Guardrail |
| :--- | :--- | :--- | :--- |
| **Stage 1: Normalize First** | `normalize_rec709` | `darkNeed = clamp((132 - luma) / 80, 0, 1.0)`; `highlightProtect = clamp((p95 - 230) / 25, 0, 1)`; `bright += darkNeed * (isGate ? 0.08 : 0.05) * (1 - highlightProtect * 0.65)` | Lifts flat or underexposed frames while protecting white wedding dresses from clipping |
| **Stage 2: Expose & Balance** | `expose_balance` | `toneBright` (slope-attenuated brightness) and `gateFolderBoost` | Applies targeted lift only to darker documentary or gate folders (`isGateOrRicohFolder`) |
| **Stage 3: S-Curve Contrast** | `scurve_contrast` | `shadowLiftAlpha` and `highlightRolloffAlpha` | Balances deep-shadow lift against highlight rolloff to avoid harsh digital clipping |
| **Stage 4: Color Separation** | `orange_teal` | `warmHighlightAlpha` (highlights/skin midtones) and `tealShadowAlpha` (shadows) | Automatically skipped whenever `isMonochrome = true` |
| **Stage 5: Analog Texture & LUT** | `analog_texture` + `parseCubeLut` | `bloomAlpha` (Pro-Mist), `grainAlpha` (35mm grain), and LUT shifts (`midLumaShift`, `contrastShift`, `warmShift`, `tealShift`, `satShift`) | Parses 1D/3D `.CUBE` LUTs in-browser into luminance-band shifts |

### 1.3 Resolution Scaling & Optical Blurred Backdrop (`"Giữ nguyên ảnh, nền mờ"`)

To keep Ken Burns zooms crisp on Retina and 4K displays, the sharpness multiplier (`#sharp`) scales source bitmaps up to `1.6×–2.0×` canvas resolution (`neededSize`). For uncropped 1-Up layouts—including Chapter 1 pre-designed photobook spreads (`preferBlurBackdrop: true`) and leftover singletons from multi-photo grids—the engine applies the `"Giữ nguyên ảnh, nền mờ"` optical backdrop treatment:

1. **Downscaled Offscreen Cover-Draw**: Cover-draw the full loaded image onto a `W/18 × H/18` offscreen buffer.
2. **High-Quality Upscale & Dimming**: Upscale with `imageSmoothingQuality = 'high'` inside `blurredBg`, then apply a `rgba(14,12,10,0.38)` dimming layer.
3. **Foreground Framing**: Composite the centered, uncropped primary photo over the dimmed backdrop with a hairline warm-white frame.

---

## 2. Storyline, Letterbox & Grid Geometry Invariants

### 2.1 Letterbox Reservation & Title Safe Zones
1. **Reserve 2.35:1 Letterbox First**: Allocate the `barH = 9.2%` top and bottom cinematic letterbox bars *before* computing grid cell bounds or focal-point geometry.
2. **Enforce Title Typography & Scrim Envelopes**: Render opening and chapter title cards using `Pinyon Script` (clamped to `86%` width) paired with `Georgia` serif subtitles over a vertical gradient scrim (`rgba(0,0,0,0.22)` to `0.62`) and alpha envelope (`0 -> 1` over first `12%`, hold, `1 -> 0` over final `15%`).

### 2.2 Same-Dimension Bucketing & `areGridImagesCompliant`
Bucket photos by orientation (`portrait`, `square`, `landscape`) and aspect ratio proximity (`GRID_MAX_AR_RATIO = 1.18`, `GRID_MAX_CELL_MISMATCH = 1.24`):
- **Blank Area Ceiling**: Strictly `< 20%`.
- **Cell Size Parity**: Every cell width/height `>= 50%` of every other cell in the grid.

### 2.3 Anti-Repetition & Boundary Duplicate Guards
1. **Chapter 1 Photobook Preservation**: Render strictly 1-Up with `preferBlurBackdrop: true`.
2. **No Leftover Padding in Grids 2/3/4**: Route leftovers to 1-Up (`"Giữ nguyên ảnh, nền mờ"`).
3. **Sole Grid 4 Pair Exception**: Allow 2 distinct compatible photos `[A, B]` only in Grid 4 (`[A, B, A, B]` in `4×1` or `[A, B, B, A]` in `2×2`).
4. **Grid 3 Left-to-Right & Boundary Guards**: Run `hasGridAdjacentDuplicate` and `slidesShareBoundaryPhoto` backed by `isSamePhotoVisual` (`id`, normalized stem, thumbnail `dataURL`).

---

## 3. Transition Automation & Zero-Byte-Free MP4 Streaming

### 3.1 Beat-Aware Cinematic Transitions (`trFor`)
Restrict motion to `cut`, `fade`, `focus`, `blur`, `flareWarm`, and `fadeBlack` (excluding `glitch`, `mosaic`, `checker`, `diamond`, `cube3d`). Cap Ken Burns zoom at `1.5%–3.5%`.

### 3.2 Zero-Byte-Free WebCodecs MP4 Streaming Protocol
1. **Enable Fragmented Streaming**: `Mp4Muxer` with `fastStart: 'fragmented'`.
2. **Serialize Disk Writes (`writeChain`)**: Wrap `onData` in a sequential Promise `writeChain`.
3. **Drain Writes Before Closing**: `await target._waitForWrites()` prior to `await writableStream.close()`.

---

## 4. Royalty-Free SFX Synthesis & Audio Mixing

### 4.1 Transition-to-SFX Storyline Mapping

| Storyline Moment / Transition | Visual Cue | Recommended Free / Editable SFX | Emotional Effect |
| :--- | :--- | :--- | :--- |
| **Chapter Title Card (`fadeBlack`)** | Pinyon Script title reveal | Warm Harmonic Bell / Shimmer Chime + Sub-Bass Swell (~2.4s) | Elevates mood; signals a new chapter |
| **Amber Light Leak (`flareWarm`)** | Warm golden crossfade | Silky Air Whoosh / Tape Swell (~0.9s filtered noise sweep) | Organic warmth and nostalgic cinema feel |
| **Grid 3 / Grid 4 Cut (`cut`)** | Crisp multi-photo spread | Soft Mechanical Film Shutter / Page Turn (~0.08s) | Tactile rhythm matching 3–4 photo cadence |
| **Focus / Blur Pull (`focus`, `blur`)** | Dreamy depth-of-field transition | Reverse Cymbal / Soft Breath Pad | Bridges intimate portraits smoothly |
| **Continuous Scene Glue** | Across 1-Up & Grid slides | Warm Room Tone / Subtle Vinyl Warmth (`-38 dBFS`) | Eliminates dead air between SFX cues |

### 4.2 Procedural WebAudio Recipes in `OfflineAudioContext` (48 kHz Stereo)
1. **Warm Film Whoosh (`flareWarm` / `blur`, ~0.9s)**: White/pink noise -> `BiquadFilterNode` (`bandpass`, `Q = 1.4`), frequency ramp `240 Hz -> 1600 Hz -> 280 Hz`, sine bell gain `0 -> 0.18 -> 0`.
2. **Soft Camera Shutter (`cut`, ~0.08s)**: `120 Hz -> 45 Hz` sine thump (`35 ms`) + `2800 Hz` high-pass noise burst (`20 ms`) at `-18 dBFS`.
3. **Up-Mood Harmonic Chime Swell (Chapter Titles & Finale, ~2.4s)**: 3 oscillators (`C5 = 523.25 Hz`, `G5 = 783.99 Hz`, `D6 = 1174.66 Hz`), `0.25s` attack, `2.1s` exponential release, stereo pan `-0.25 / 0 / +0.25`.

### 4.3 External CC0 Foley Layering & Loudness Targets
Source stems from **Freesound.org** (CC0), **Pixabay Sound Effects**, or **Mixkit Free SFX** (**BBC Sound Effects** is personal/educational/research unless separately licensed). Normalize with FFmpeg and mix at **`-14 LUFS` to `-18 LUFS`**, ducking **`-6 dB`** during ambient beds.

---

## 5. End-to-End Pre-Export Verification Checklist
1. **48px Telemetry Complete** (`luminance`, `p05Shadow`, `p95Highlight`, `focalX`, `focalY`, `isMonochrome`).
2. **5-Stage Grading & Bypass Verified** (`filter: 'none'` when off; `orange_teal` skipped when `isMonochrome = true`).
3. **Blurred Backdrop Active** (`blurredBg` `W/18 × H/18`, `imageSmoothingQuality = 'high'`, `rgba(14,12,10,0.38)` dim).
4. **Letterbox & Grid Compliance** (`barH = 9.2%` reserved first; `< 20%` blank; `>= 50%` cell ratio).
5. **Anti-Repetition Verified** (no leftover padding in Grids 2/3/4; Grid 4 pair exception only; `hasGridAdjacentDuplicate` & `slidesShareBoundaryPhoto` pass).
6. **MP4 Streaming Safe** (`fastStart: 'fragmented'`, `writeChain`, `await target._waitForWrites()` before `close()`).
7. **SFX & Mix Verified** (`OfflineAudioContext` 48 kHz stereo cues + `-38 dBFS` room tone; external CC0 Foley `-14` to `-18 LUFS`).
