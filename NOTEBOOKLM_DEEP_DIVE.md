# Cinematic Wedding & Editorial Slideshow Engine: Deep-Dive Technical Guide for NotebookLM

> **Purpose**: This document is a self-contained technical deep dive designed for **NotebookLM** (Audio Overview, Study Guide, and Q&A). It synthesizes the architecture, math, color science, layout invariants, streaming render core, and **royalty-free / editable Sound-Effect (SFX) storyline automation** built in this project.

---

## Module 1: Image Optimization, 48px Telemetry & 5-Stage Color Grading (Tone-Up / Touching)

### 1.1 Fast 48px Pre-Analysis Telemetry
Before rendering full-resolution images (`1920×1080` to `15000×10500` px), each photo is downsampled to a `48px`-wide analysis canvas (`analyzeExposure48px` in JS / `compute_exposure_and_faces` in Python):
- **Dynamic Range & Luma**: Computes `luminance` (mean), `p05Shadow` (5th percentile shadow floor), and `p95Highlight` (95th percentile highlight ceiling).
- **Monochrome Detection**: Evaluates `colorSpread` (`max(|R-G|, |G-B|, |R-B|)`). True B&W photos are flagged `isMonochrome = true` so warm color-separation passes never tint grayscale shots.
- **Focal-Point Anti-Crop (`focalX`, `focalY`)**: Skin-tone / face-centered heuristic (`targetScreenY ≈ 0.34` for portraits, `0.50` for detail shots) ensures Smart Cover framing never slices off heads, crowns, or bouquets.

### 1.2 Non-Destructive 5-Stage Touch-Up Pipeline
Implemented in `computeTouchUpFilter` and `applyTouchUpGradingPasses`. When all presets and sliders are off, rendering remains 100% unmodified (`filter: 'none'`). When enabled, stages stack cleanly:

1. **Stage 1 — Normalize First (`normalize_rec709`)**:
   - Computes `darkNeed = clamp((132 - luma) / 80, 0, 1.0)` and `highlightProtect = clamp((p95 - 230) / 25, 0, 1)`.
   - Gently lifts flat/underexposed shots without clipping white wedding dress highlights (`bright += darkNeed * (isGate ? 0.08 : 0.05) * (1 - highlightProtect * 0.65)`).
2. **Stage 2 — Expose & Balance (`expose_balance`)**:
   - Applies slope-attenuated brightness (`toneBright`) plus targeted lift (`gateFolderBoost`) for darker documentary/gate folders (`isGateOrRicohFolder`).
3. **Stage 3 — S-Curve Contrast (`scurve_contrast`)**:
   - Balances deep-shadow lift (`shadowLiftAlpha`) against highlight rolloff (`highlightRolloffAlpha`) so contrast feels filmic rather than harsh digital clipping.
4. **Stage 4 — Color Separation (`orange_teal`)**:
   - Warm orange/gold push in highlights & skin midtones (`warmHighlightAlpha`) paired with subtle cool cyan/teal in shadows (`tealShadowAlpha`) — skipped automatically on monochrome photos.
5. **Stage 5 — Analog Texture (`analog_texture`) & `.CUBE` 3D LUTs (`parseCubeLut`)**:
   - Adds soft Pro-Mist highlight bloom (`bloomAlpha`) and fine 35mm film grain (`grainAlpha`).
   - `.CUBE` 1D/3D LUTs are parsed directly in-browser into luminance-band shifts (`midLumaShift`, `contrastShift`, `warmShift`, `tealShift`, `satShift`).

### 1.3 Resolution Scaling & Anti-Crop Blurred Backdrop (`Giữ nguyên ảnh, nền mờ`)
- **Sharpness Multiplier (`#sharp`)**: Scales source bitmaps up to `1.6×`–`2.0×` canvas resolution (`neededSize`) so Ken Burns zooms stay crisp on Retina/4K displays.
- **Multi-Pass Optical Bokeh Backdrop (`blurredBg`)**: Instead of stretching a blocky `48px` thumbnail, the full loaded image is cover-drawn onto a downscaled offscreen buffer (`W/18 × H/18`), upscaled smoothly with `imageSmoothingQuality = 'high'`, and dimmed with `rgba(14,12,10,0.38)`. The uncropped main photo sits centered on top with a hairline warm-white frame.

---

## Module 2: Text Editing, Captions & Storyline Build

### 2.1 Multi-Chapter Storyline Architecture
- **Chapter Structure**: Organizes photos into a chronological emotional arc (e.g., *Opening Album* -> *Pre-Wedding* -> *Family* -> *Ceremony / Vows* -> *Friends & Journey* -> *Finale*).
- **Typography & Safe Zones**:
  - Opening & chapter title cards use `Pinyon Script` for main titles (`clamp`ed to `86%` of frame width) paired with `Georgia` serif subtitles.
  - Smooth alpha envelope (`0 -> 1` over first `12%`, hold, `1 -> 0` over final `15%`) over a subtle vertical gradient scrim (`rgba(0,0,0,0.22)` to `0.62`) ensures legibility over bright dresses or skies.
  - **2.35:1 Cinematic Letterbox (`barH = 9.2%`)** is reserved *before* computing grid and focal-point geometry so black bars never cover faces or captions.

### 2.2 Balanced Same-Dimension Grid & Anti-Repetition Rules
- **Same-Dimension Bucketing**: Photos are grouped by orientation (`portrait`, `square`, `landscape`) and aspect ratio proximity (`GRID_MAX_AR_RATIO = 1.18`, `GRID_MAX_CELL_MISMATCH = 1.24`).
- **Strict Geometry Invariants (`areGridImagesCompliant`)**:
  - Blank area inside any grid must stay **strictly `< 20%`**.
  - Every image's rendered width and height must be **`>= 50%`** of every other image in the same grid.
- **Anti-Repetition & Leftover Rules**:
  - Pre-designed photobook spreads (Chapter 1) always render **1-Up** with `preferBlurBackdrop: true` so existing studio typography is never squished into multi-photo grids.
  - Grids 2, 3, and 4 **never** pad blank slots by repeating earlier photos; leftovers fall back cleanly to **1-Up (`Giữ nguyên ảnh, nền mờ`)**.
  - **Sole Repetition Exception**: 2 distinct compatible photos `[A, B]` may form 2 matching pairs in Grid 4 (`[A, B, A, B]` in `4×1`, or checkerboard `[A, B, B, A]` in `2×2`).
  - **Grid 3 Left-to-Right Guard (`hasGridAdjacentDuplicate`)**: Visual duplicate detection (`isSamePhotoVisual` checking `id`, normalized filename stem without `(1)`/`copy`, and thumbnail dataURL) forbids 2 repeated photos appearing continuously left-to-right in Grid 3 (and across consecutive slide boundaries via `slidesShareBoundaryPhoto`).

---

## Module 3: Render Core Tech & Transition Automation

### 3.1 Automated Motion & Beat-Aware Transitions
- **Allowed Cinematic Transitions Only**: `cut`, `fade`, `focus` (blur-pull), `blur` (dissolve), `flareWarm` (amber light leak), and `fadeBlack` (chapter/finale anchor). Harsh digital effects (`glitch`, `mosaic`, `checker`, `diamond`, `cube3d`) are strictly excluded.
- **Smart Selection (`trFor`)**: Automatically assigns `fadeBlack` at chapter endings, `focus`/`blur` for detail shots, `cut`/`flareWarm` for 3–4+ photo grids, and subtle Ken Burns zoom (`1.5%–3.5%` max).

### 3.2 Zero-Byte-Free WebCodecs MP4 Streaming Export
- **Pipeline**: Offscreen `<canvas>` frames -> `VideoFrame` -> `VideoEncoder` (H.264 `avc1.64002A` / `4D` / `42`) + `AudioEncoder` (AAC `mp4a.40.2` 48kHz stereo) -> `Mp4Muxer`.
- **Why 0-Byte Files Happen & How to Prevent Them**:
  1. `showSaveFilePicker().createWritable()` creates a `0`-byte placeholder on disk while Chrome writes to a `.crswap` temp file until `close()` succeeds.
  2. Calling `FileSystemWritableFileStream.write()` synchronously inside `Mp4Muxer`'s `onData` callback triggers concurrent write collisions (`stream is locked`), causing `close()` to abort and leave `0` bytes.
  3. **Solution**: Wrap `onData` in a sequential Promise `writeChain`, use `fastStart: 'fragmented'` (constant ~50MB RAM even for 2-hour exports, zero backward seeks), and `await target._waitForWrites()` before `await writableStream.close()`.

---

## Module 4: Up-Mood Storyline via Free & Editable Sound Effects (SFX) Instead of Copyrighted Music

### 4.1 Why Build Emotional Pacing with SFX?
- **Zero Copyright / Content-ID Risk**: Commercial songs trigger muting or takedowns on YouTube, Instagram, Google Drive shares, and client previews.
- **100% Free to Edit & Remix**: Procedural WebAudio SFX and CC0 samples can be trimmed, pitch-shifted, layered, and synced frame-accurately to every visual cut.
- **Dynamic Mood Architecture**: Instead of flat background music, SFX creates **anticipation (risers)**, **impact (soft hits/whooshes)**, **intimacy (room tone / subtle textures)**, and **elevation (harmonic chimes)** aligned to the storyline.

### 4.2 Mapping SFX Categories to Storyline Transitions & Mood

| Storyline Moment / Transition | Visual Cue | Recommended Free / Editable SFX | Emotional Effect (Up-Mood) |
| :--- | :--- | :--- | :--- |
| **Chapter Title Card** (`fadeBlack`) | `Pinyon Script` title reveal | **Warm Harmonic Bell / Shimmer Chime + Sub-Bass Swell** | Elevates mood; signals a meaningful new chapter. |
| **Amber Light Leak** (`flareWarm`) | Warm golden crossfade | **Silky Air Whoosh / Tape Swell** (filtered noise sweep) | Organic warmth, nostalgic cinema feel. |
| **Grid 3 / Grid 4 Cut** (`cut`) | Crisp multi-photo spread | **Soft Mechanical Film Shutter / Gentle Page Turn** | Tactile rhythm; matches 3–4 photo visual cadence. |
| **Focus / Blur Pull** (`focus`, `blur`) | Dreamy depth-of-field transition | **Reverse Cymbal / Soft Breath Pad** | Smoothly bridges intimate portraits without jarring silence. |
| **Continuous Scene Glue** | Across 1-Up & Grid slides | **Warm Room Tone / Subtle Vinyl Warmth (`-38 dBFS`)** | Eliminates "dead air" between SFX cues. |

### 4.3 Editable Procedural WebAudio SFX Recipes (Zero External Files, 100% Free)
These functions generate buffers directly inside `OfflineAudioContext` (48 kHz stereo) so they can be mixed into the exact `AudioEncoder` stream alongside (or instead of) music:

1. **Warm Film Whoosh (for `flareWarm` / `blur` transitions, ~0.9s)**:
   - Create a 0.9s white/pink noise buffer -> route through a `BiquadFilterNode` (`type = 'bandpass'`, `Q = 1.4`).
   - Automate `frequency`: exponential ramp `240 Hz -> 1600 Hz` at `t = 0.45s`, then `1600 Hz -> 280 Hz` at `t = 0.9s`.
   - Gain envelope: smooth sine bell `0 -> 0.18 -> 0`.

2. **Soft Camera Shutter / Photobook Page Cue (for `cut` transitions, ~0.08s)**:
   - Layer two tiny transients: a `120 Hz -> 45 Hz` sine thump (`35 ms`) + a `2800 Hz` high-passed noise burst (`20 ms`) at `-18 dBFS`.

3. **Up-Mood Harmonic Chime Swell (for Chapter Titles & Finale, ~2.4s)**:
   - Stack 3 `OscillatorNode`s (`sine` + soft `triangle`) tuned to an open major9 / fifth chord (e.g., `C5 = 523.25 Hz`, `G5 = 783.99 Hz`, `D6 = 1174.66 Hz`).
   - Slow attack (`0.25s`) + long exponential release (`2.1s`) + subtle stereo panning (`StereoPannerNode` at `-0.25`, `0`, `+0.25`).

### 4.4 Trusted Free & Editable SFX Libraries (CC0 / Royalty-Free)
When layering real recorded Foley on top of procedural WebAudio cues:
- **Freesound.org** (filter strictly by **Creative Commons 0 / CC0** license for commercial-safe free editing).
- **Pixabay Sound Effects** & **Mixkit Free SFX** (royalty-free whooshes, camera shutters, chimes, ambient applause).
- **BBC Sound Effects** (free for personal/educational/research use; check license for commercial distribution).
- **FFmpeg Mixing Tip**: Normalize all SFX stems to consistent peaks and mix at `-14 LUFS` to `-18 LUFS` (or duck `-6 dB` during ambient beds) so transitions feel crisp and uplifting without startling viewers.
