# Customer Requirement Elicitation Document
## Project: Cinematic Wedding & Editorial Slideshow Engine

| Field | Value |
| :--- | :--- |
| **Document ID** | `CRE-CWSE-002` |
| **Version** | `1.0` |
| **Aligned BRD** | [BRD-CWSE-001](01-BRD-Business-Requirements-Document.md) |
| **Original Inspiration Credit** | [@duy0104 on Threads](https://www.threads.com/@duy0104/post/DdUUnV3EwM0) |

---

## 1. Elicitation Methodology

Requirements were gathered through iterative **prototype feedback**, **local playback testing**, and **venue hardware validation** across the project's development history:

1. **Multi-Source Album & Audio Audit:** Inspected local photo folders (studio photobook spreads, pre-wedding, family, ceremony, documentary candids) and chapter-mapped music tracks.
2. **Interactive Prototype Walkthroughs:** Tested live preview playback (`http://127.0.0.1:1865/index.html`) directly with the couple to evaluate pacing (`8s` -> `4s–5s`), audio preview behavior, chapter sequencing, and manual per-chapter shuffling.
3. **Technical Venue Validation (Banquet AV / LED Screen Test):** Validated exported video files against banquet-hall hardware limitations (4K rejection on older LED processors, slow zoom-in blurring at low 720p bitrates, and separate `WAV` audio stems for PA consoles).

---

## 2. User Personas

### Persona A: The Couple (Primary Decision Makers / Curators)
- **Profile:** Non-NLE-specialist couple preparing a 90–120 minute welcome slideshow for their wedding reception.
- **Goals:**
  - Present their story cleanly across emotional chapters (Opening Album -> Happiness Beginning -> Family -> Wedding Ceremony -> Together -> Finale).
  - Keep every portrait recognizable (no cropped heads, no black bars, no distorted photobook spreads).
  - Customize slide pacing (`4s–5s` vs `8s`), remove specific unwanted songs, and manually reshuffle a single chapter without disrupting other chapters.
  - Reload the browser across multiple curation sessions without losing settings, music order, or shuffled image sequences.
- **Frustrations:** Losing work on reload; QuickTime failing to export large 2-hour files; hearing harsh audio gaps or losing audio preview while inspecting slides.

### Persona B: Banquet Hall AV & LED Technician (Technical Gatekeeper)
- **Profile:** On-site audio-visual operator running a legacy banquet LED processor and separate sound mixing console.
- **Goals:**
  - Test both **720p (`1280×720`)** and **1080p (`1920×1080`)** H.264 `.mp4` versions ahead of the event to pick the smoothest playback for the hall's LED wall.
  - Play crisp imagery without motion blur or macroblocking during slow Ken Burns zoom-ins.
  - Optionally load an uncompressed **16-bit PCM `.wav`** audio track independently into the hall's PA system.
- **Frustrations:** 4K videos stuttering or failing to decode on older LED controllers; missing `.mp4` file extensions preventing player recognition; blurry 720p downscales during slow zooms.

### Persona C: Wedding Guests & Family (End Audience)
- **Profile:** Reception attendees viewing the 90–120 minute welcome slideshow.
- **Goals:**
  - Enjoy warm, cohesive film-like visuals across all photos regardless of original camera or lighting.
  - Spot family and friends easily in balanced multi-photo grids without seeing the same photo repeated side-by-side.

---

## 3. As-Is vs. To-Be Pain Point Analysis

| Pain Point (As-Is) | Root Cause Discovered | Target Solution (To-Be) |
| :--- | :--- | :--- |
| **QuickTime fails on 2-hour video/audio export** | Large multi-GB MP4 container overhead & GUI memory limits. | Browser-native fragmented WebCodecs MP4 streaming + CLI `afconvert` / `ffmpeg` WAV extraction. |
| **Mixed cameras look inconsistent (blown-out dresses / dark indoor candids)** | Different photographers, flash exposure spikes (`p95 > 230`), and dark venues (`p05 < 45`). | Automated 48px telemetry (`luminance`, `p05`, `p95`, `isMonochrome`) driving 5-stage non-destructive grading. |
| **Black-and-white photos turn sepia/orange** | Global warm color shift applied blindly to grayscale frames. | `isMonochrome` detection (`colorSpread` threshold) automatically bypasses Stage 4 Orange/Teal separation. |
| **Pre-designed album spreads get cropped or forced into collages** | Naive aspect-ratio grid packing ignores photobook semantics. | Enforce Chapter 1 strictly `1-Up` with optical blurred backdrop (`"Giữ nguyên ảnh, nền mờ"`). |
| **Repetitive or unbalanced 3-Up / 4-Up collages** | Padding leftover images by repeating earlier photos; mismatched portrait/landscape cells. | Mathematical compliance checks (`<20%` blank area, `>=50%` cell size parity), leftover fallback to `1-Up`, and adjacent/boundary duplicate guards. |
| **Reloading loses curated settings, music order, and shuffles** | Ephemeral in-memory JS state; async manifest load resets `chapterCursorOverride`. | Persistent `localStorage` cache (`wedding_app_cache_v1`) + per-chapter `chapterSeeds` + reload-safe manifest hydration. |
| **4K export rejected by legacy LED; fast 720p transcode blurs on slow zoom-in** | Single-pass low-bitrate scaling smears fractional sub-pixel Ken Burns motion. | Dual delivery (`720p` & `1080p`) from 4K source using FFmpeg Lanczos + `unsharp` + `libx264` CRF 16 `-tune film` + 1s GOP (`-g 30`). |

---

## 4. Elicited Requirements & MoSCoW Prioritization

| Req ID | Stakeholder | Elicited Requirement Statement | Priority (MoSCoW) | Traceable FRS |
| :--- | :--- | :--- | :---: | :--- |
| **CR-01** | Couple | Group photos automatically into storyline chapters and index by full path so duplicate filenames across chapters never collide. | **Must Have** | `FR-01` |
| **CR-02** | Couple / Guests | Auto-balance exposure and apply warm cinematic grading without blowing out white wedding dresses or tinting B&W photos. | **Must Have** | `FR-02` |
| **CR-03** | Couple / Guests | Render multi-photo grids cleanly with minimal blank space (`<20%`), balanced cell sizes (`>=50%`), no cropped faces, and zero awkward duplicates. | **Must Have** | `FR-03` |
| **CR-04** | Couple | Render Chapter 1 pre-designed album spreads and leftover singletons uncropped (`1-Up`) over an optical blurred backdrop. | **Must Have** | `FR-03`, `FR-04` |
| **CR-05** | Couple | Apply smooth cinematic framing (2.35:1 letterbox, `Pinyon Script` titles, subtle slow zoom-in) with configurable slide duration (`4s–8s`). | **Must Have** | `FR-04`, `FR-05` |
| **CR-06** | Couple | Preview audio seamlessly while browsing slides, exclude specific tracks, and support procedural royalty-free transition SFX. | **Should Have** | `FR-06` |
| **CR-07** | Couple | Persist all UI choices, music order, and per-chapter shuffled photo sequences across page reloads, and allow manual per-chapter shuffling. | **Must Have** | `FR-07` |
| **CR-08** | Couple / Engineer | Export 90–120 minute MP4 directly in browser without RAM crashes or zero-byte files, plus unattended CLI automation. | **Must Have** | `FR-08` |
| **CR-09** | AV / LED Tech | Deliver venue-ready `720p` (crisp during slow zoom-in) and `1080p` H.264 `.mp4` files plus optional standalone `WAV` audio stem. | **Must Have** | `FR-09` |
| **CR-10** | Engineer | Publish only core engineering value and BA documentation to GitHub while guaranteeing zero personal media leakage and crediting [@duy0104](https://www.threads.com/@duy0104/post/DdUUnV3EwM0). | **Should Have** | `NFR-05` |

---

## 5. Requirement Traceability Matrix (Summary)

| Business Objective | Customer Requirements | Functional Specifications | Verification Artifact |
| :--- | :--- | :--- | :--- |
| **BO-01** (Eliminate manual NLE editing) | `CR-01`, `CR-05`, `CR-08` | `FR-01`, `FR-05`, `FR-08` | `generate_local_data.py`, `auto_export_to_drive.js` |
| **BO-02** (Editorial visual consistency) | `CR-02`, `CR-03`, `CR-04` | `FR-02`, `FR-03`, `FR-04` | `cinematic-slideshow-runbook.md`, `rules/slideshow-layout-export-invariants.md` |
| **BO-03** (Local privacy & `$0` cloud cost) | `CR-08`, `CR-10` | `FR-08`, `NFR-05` | `local_server.py`, `publish_to_github.sh` |
| **BO-04** (Crash-free 2-hour export) | `CR-08` | `FR-08`, `NFR-01` | `writeChain` + `fastStart: 'fragmented'` verification |
| **BO-05** (Venue LED/AV compatibility) | `CR-09` | `FR-09`, `NFR-04` | `ffprobe` / `mdls` checks on `720p`, `1080p`, `WAV` outputs |
| **BO-06** (Iterative curation persistence) | `CR-06`, `CR-07` | `FR-06`, `FR-07` | Headless Chrome CDP reload persistence check |
