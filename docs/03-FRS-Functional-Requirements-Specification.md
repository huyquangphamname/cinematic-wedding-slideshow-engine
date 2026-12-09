# Functional Requirements Specification (FRS)
## Project: Cinematic Wedding & Editorial Slideshow Engine

| Field | Value |
| :--- | :--- |
| **Document ID** | `FRS-CWSE-003` |
| **Version** | `1.0` |
| **Parent Documents** | [BRD-CWSE-001](01-BRD-Business-Requirements-Document.md), [CRE-CWSE-002](02-Customer-Requirement-Elicitation.md) |
| **Original Inspiration Credit** | [@duy0104 on Threads](https://www.threads.com/@duy0104/post/DdUUnV3EwM0) |

---

## 1. System Overview

The system is a modular, local-first multimedia pipeline composed of:
1. **Python Media Ingestion & Telemetry Layer** (`generate_local_data.py`, `enrich_storyline_albums.py`)
2. **Local HTTP/1.1 Range Delivery Layer** (`local_server.py`)
3. **Browser-Native Composition, Grading & Render Core** (`index.html`)
4. **Unattended Headless Export & Venue Delivery Layer** (`auto_export_to_drive.js`, `ffmpeg`, `afconvert`)

---

## 2. Functional Requirements

### FR-01: Multi-Chapter Ingestion & Collision-Free Manifest Indexing
- **Description:** The system shall scan local photo directories and audio tracks to generate `local_manifest.json` / `local_manifest.js` containing photo dimensions, aspect ratios, chapter assignments, exposure telemetry, and audio metadata.
- **Rules & Behavior:**
  - `manifestMap` in the browser engine **must** be indexed by full normalized `path` (NFC-lowercased) first, falling back to basename only if no entry exists, so identical filenames across different chapters never overwrite `chapterIdx`.
  - Support pinning designated opening (`open_hero`) and closing (`end_hero`) anchor photos.
  - Serve media via a multi-threaded HTTP/1.1 server supporting `Accept-Ranges: bytes` and HTTP `206 Partial Content` (`local_server.py`) so audio scrubbing and video preview work instantaneously.

### FR-02: 48px Color Telemetry & Non-Destructive 5-Stage Color Grading
- **Description:** Before rendering full-resolution images, the engine shall analyze a downsampled `48px` bitmap (`analyzeExposure48px` / `compute_exposure_and_faces`) and execute a 5-stage non-destructive grading pipeline (`computeTouchUpFilter` + `applyTouchUpGradingPasses`).
- **Telemetry Metrics Extracted:**
  - ITU-R BT.709 luminance: $Y = 0.2126R + 0.7152G + 0.0722B$
  - Shadow floor ($p_{05}$) and highlight ceiling ($p_{95}$)
  - Focal centroid (`focalX`, `focalY`) via skin-tone / gradient heuristics targeting `targetScreenY` $\approx 0.34$ for portraits and `0.50` for detail shots
  - Monochrome detection flag (`isMonochrome`) via channel spread threshold
- **5-Stage Grading Pipeline:**
  1. **Stage 1 (`normalize_rec709`):** Lift underexposed frames (`darkNeed`) while attenuating gain when `p95 > 230` (`highlightProtect`) to preserve wedding dress detail.
  2. **Stage 2 (`expose_balance`):** Slope-attenuated brightness balancing and targeted folder boost for darker documentary chapters.
  3. **Stage 3 (`scurve_contrast`):** Shadow lift (`shadowLiftAlpha`) paired with highlight rolloff (`highlightRolloffAlpha`).
  4. **Stage 4 (`orange_teal`):** Warm highlight/skin shift paired with cool shadow separation; **automatically bypassed** when `isMonochrome === true`.
  5. **Stage 5 (`analog_texture` + `parseCubeLut`):** Pro-Mist optical bloom (`bloomAlpha`), subtle 35mm film grain (`grainAlpha`), and optional in-browser `.CUBE` 1D/3D LUT parsing via trilinear interpolation.
- **Bypass Rule:** When all grading presets and sliders are off, return `filter: 'none'`.

### FR-03: Smart Spatial Grid Synthesizer & Anti-Repetition Invariants
- **Description:** The layout synthesizer (`groupSmartLayouts`) shall pack chapter photos into `1-Up`, `2-Up`, `3-Up`, and `4-Up` editorial spreads subject to strict geometric and deduplication invariants.
- **Geometric Compliance (`areGridImagesCompliant`):**
  - Photos are bucketed by orientation (`portrait`, `square`, `landscape`) and aspect-ratio proximity (`GRID_MAX_AR_RATIO = 1.18`, `GRID_MAX_CELL_MISMATCH = 1.24`).
  - Blank canvas area ratio must satisfy: $\frac{A_{\text{blank}}}{A_{\text{canvas}}} < 0.20$.
  - Every grid cell's width and height must be `>= 50%` of every other cell in the same grid.
- **Anti-Repetition Rules:**
  - **Chapter 1 Photobook Rule:** Pre-designed album spreads in Chapter 1 must **always** render `1-Up` with `preferBlurBackdrop: true`.
  - **No Leftover Padding:** Leftover images must **never** pad Grids 2, 3, or 4 by repeating earlier photos; they must fall back to `1-Up` with `"Giữ nguyên ảnh, nền mờ"`.
  - **Sole Grid 4 Pair Exception:** Exactly 2 distinct compatible photos `[A, B]` may form symmetric pairs in Grid 4 (`[A, B, A, B]` in `4×1` or `[A, B, B, A]` in `2×2`).
  - **Grid 3 Adjacent Guard (`hasGridAdjacentDuplicate`):** Never place identical photos adjacently left-to-right.
  - **Cross-Slide Boundary Guard (`slidesShareBoundaryPhoto`):** Never repeat the same visual photo (`isSamePhotoVisual`) across consecutive slide boundaries.

### FR-04: Optical Blurred Backdrop & Editorial Typography Envelopes
- **Description:** When rendering uncropped `1-Up` photos or mismatched aspect ratios (`fit = 'blur'` / `"Giữ nguyên ảnh, nền mờ"`), the engine shall eliminate black pillarboxes using a dual-layer optical backdrop (`blurredBg`).
- **Backdrop Pipeline:**
  1. Cover-draw source photo onto a `W/18 × H/18` offscreen buffer.
  2. Upscale with `imageSmoothingQuality = 'high'` and overlay `rgba(14, 12, 10, 0.38)` dimming veil.
  3. Composite centered, uncropped primary photo with a subtle warm-white hairline border.
- **Cinematic Framing & Typography:**
  - Reserve `barH = 9.2%` top and bottom 2.35:1 cinematic letterbox bars **before** calculating cell geometry or focal framing.
  - Render chapter title cards using `Pinyon Script` (clamped to `86%` canvas width) paired with serif subtitles over a vertical gradient scrim (`rgba(0,0,0,0.22)` to `0.62`) with smooth alpha fade-in (`12%`) and fade-out (`15%`).

### FR-05: Kinematic Transitions & Configurable Slide Pacing
- **Description:** The render loop shall animate each slide with non-linear camera motion and curated transitions.
- **Behavior:**
  - Support user-configurable slide duration (`#dur`, e.g., `4s`, `5s`, `8s`) updating total timeline pacing immediately.
  - Apply cubic Hermite smoothstep easing $S(t) = 3t^2 - 2t^3$ to Ken Burns pan/zoom capped at `1.5%–3.5%` to avoid motion fatigue.
  - Restrict transitions (`trFor`) to editorial cinema styles: `cut`, `fade`, `focus`, `blur`, `flareWarm`, `fadeBlack` (forbidding `glitch`, `mosaic`, `checker`, `diamond`, `cube3d`).

### FR-06: Chapter Music Queue & Procedural WebAudio SFX Engine
- **Description:** The audio engine shall manage chapter-mapped background music playback and synthesize copyright-free sound effects inside a 48 kHz stereo `OfflineAudioContext` (and live preview `AudioContext`).
- **Music Playback:**
  - Maintain a deterministic `chapterSongQueue` aligned with chapter transitions, supporting track exclusion, live preview toggle while inspecting slides, and seamless seeking via Range requests.
- **Procedural SFX Synthesis (Zero External Audio Dependencies):**
  - **Warm Film Whoosh (`flareWarm` / `blur`, ~0.9s):** Filtered noise through `BiquadFilterNode` (`bandpass`, `Q = 1.4`, `240 Hz -> 1600 Hz -> 280 Hz`).
  - **Soft Mechanical Camera Shutter (`cut`, ~0.08s):** Dual-decay transient (`120 Hz -> 45 Hz` sine thump + `2800 Hz` high-pass noise burst).
  - **Harmonic Accent Chimes (Chapter Titles / Finale, ~2.4s):** Additive oscillators (`C5`, `G5`, `D6`) with stereo panning (`-0.25 / 0 / +0.25`).
  - **Synthetic Room Tone Baseline (`-38 dBFS`):** Low-level filtered ambient bed preventing dead air between cues.

### FR-07: Persistent Multi-Reload Session Cache & Manual Per-Chapter Shuffle
- **Description:** All editorial curation decisions must survive browser reloads, and users must be able to reshuffle individual chapters independently.
- **Cache Schema (`localStorage` key `wedding_app_cache_v1`):**
  - `choices`: Snapshot of UI form controls (`#sfxMode`, `#dur`, layout, color, letterbox, and export controls).
  - `seed`: Global layout seed.
  - `chapterSeeds`: Map of `{ [chapterIdx]: seedInt }` isolating each chapter's image sequence.
  - `musicSeed` & `chapterCursorOverride`: Exact music queue seed and per-chapter track cursors.
- **Hydration Invariant:** Asynchronous `applyManifestData()` calls must **not** reset `state.chapterCursorOverride` once `state._appCacheRestored` is true.
- **Manual Shuffle Control:** Each chapter row in `#storyList` renders a `🎲 Xáo ảnh` (`data-shuffle-ch`) button that generates a new `state.chapterSeeds[chIdx]`, re-synthesizes slides deterministically so **only** the targeted chapter changes order, and persists immediately via `saveAppCache()`.

### FR-08: Zero-Byte-Free WebCodecs Fragmented MP4 Streaming Export
- **Description:** Export long-form (90–120 min) `1080p`/`4K` H.264 + AAC `.mp4` videos directly from Chrome with flat memory consumption.
- **Streaming Protocol:**
  1. Configure `mp4-muxer` with `fastStart: 'fragmented'`.
  2. Stream encoded chunks via `FileSystemWritableFileStreamTarget` (interactive) or local HTTP binary chunk receiver (`auto_export_to_drive.js` headless CDP mode).
  3. Serialize every disk write through a Promise `writeChain` to prevent out-of-order writes or stream lock errors.
  4. Monitor `videoEncoder.encodeQueueSize` backpressure to pause frame generation when queue depth exceeds threshold.
  5. Teardown order: flush `VideoEncoder` & `AudioEncoder` -> `muxer.finalize()` -> `await target._waitForWrites()` -> `await writableStream.close()`.

### FR-09: Venue AV & Legacy LED Post-Processing Pipeline
- **Description:** Support producing hardware-verified venue deliverables from master exports:
  - **Crisp Legacy LED 720p (`1280×720`):** FFmpeg Lanczos downscale + mild luma sharpening (`unsharp=3:3:0.35:3:3:0.0`) + `libx264` (`-crf 16 -tune film -profile:v high -level 4.1 -g 30 -maxrate 16M -bufsize 32M -movflags +faststart`) with lossless audio copy (`-c:a copy`) to prevent slow zoom-in detail blur.
  - **Venue 1080p (`1920×1080`):** H.264 + AAC `.mp4` with fast-start enabled.
  - **PA Console Audio Stem (`.wav`):** 16-bit PCM `LEI16` WAVE extraction via macOS `afconvert` or `ffmpeg`.

---

## 3. Non-Functional Requirements (NFRs)

| ID | Category | Requirement |
| :--- | :--- | :--- |
| **NFR-01** | **Memory Efficiency** | Exporting a 120-minute (`216,000`-frame) MP4 must maintain flat memory usage via fragmented streaming and `encodeQueueSize` throttling without browser tab crashes. |
| **NFR-02** | **Performance** | 48px color telemetry must execute in `< 5 ms` per photo in JS; threaded Range server must serve concurrent preview requests without blocking. |
| **NFR-03** | **Determinism** | Given identical manifest, `seed`, `chapterSeeds`, and `musicSeed`, the layout synthesizer and music queue must produce bit-for-bit identical slide and track sequences across reloads. |
| **NFR-04** | **Hardware Compatibility** | Delivered `.mp4` files must use `yuv420p`, `bt709`, H.264 High Profile (`L4.0`/`L4.1`), `AAC-LC 48kHz`, explicit `.mp4` extension, and `faststart` moov placement. |
| **NFR-05** | **Privacy & Security** | Zero personal photos/audio uploaded to external render servers; automated GitHub publishing script must strip private Google Drive folder IDs and block any media files from being committed. |
| **NFR-06** | **Maintainability** | Single-file browser engine (`index.html`) synchronized identically with `wedding_slideshow_Master-v2.html`, governed by automated invariant checklists. |
