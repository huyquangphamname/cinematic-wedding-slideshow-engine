# Business Requirements Document (BRD)
## Project: Cinematic Wedding & Editorial Slideshow Engine

| Field | Value |
| :--- | :--- |
| **Document ID** | `BRD-CWSE-001` |
| **Version** | `1.0` |
| **Status** | Approved / Production Implemented |
| **Project Type** | Personal Product Engineering & Multimedia Automation Case Study |
| **Original Concept Credit** | [@duy0104 on Threads](https://www.threads.com/@duy0104/post/DdUUnV3EwM0) |

---

## 1. Executive Summary

Planning a wedding reception involves curating hundreds to thousands of heterogeneous photos—spanning studio pre-wedding photobooks, family portraits, engagement ceremonies, and candid documentary shots—into a cohesive **90-to-120-minute welcome slideshow** played on banquet-hall LED walls.

Conventional consumer slideshow tools and SaaS video editors fail this use case in four critical ways:
1. **Privacy & Bandwidth Friction:** Uploading gigabytes of private family photography to third-party cloud render farms is slow, costly, and exposes personal data.
2. **Visual Inconsistency:** Mixing photos from different photographers, lighting conditions, aspect ratios, and color profiles produces jarring brightness jumps, sliced-off heads, ugly black pillarboxes, and duplicated photos in collages.
3. **Memory Crashes on Long Exports:** Browser-based video tools buffer encoded frames in RAM and crash when exporting 90–120 minute 1080p/4K videos.
4. **Venue AV/LED Incompatibility:** Banquet halls often run legacy LED controllers requiring strict H.264 profiles (`720p` or `1080p`), standalone `WAV` audio stems for PA mixers, and crisp motion encoding without slow zoom-in blur.

The **Cinematic Wedding & Editorial Slideshow Engine** solves these challenges via a **local-first, browser-native rendering architecture** combining automated 48px computational photography telemetry, deterministic editorial layout invariants, procedural WebAudio sound design, persistent session caching, and fragmented MP4 disk streaming via WebCodecs.

---

## 2. Business Objectives & Value Proposition

| ID | Business Objective | Measurable Success Metric (KPI) |
| :--- | :--- | :--- |
| **BO-01** | **Eliminate manual NLE timeline editing** for 90–120 minute wedding reception loops. | Automate chapter-based photo grouping, grading, layout, and unattended MP4 export from local folders. |
| **BO-02** | **Guarantee editorial-grade visual consistency** across mixed cameras and aspect ratios. | `0%` clipped heads in smart cover crops; `0%` black pillarboxes; `< 20%` blank canvas area in multi-photo grids; `0` consecutive duplicate photos across slide boundaries. |
| **BO-03** | **Ensure 100% local privacy & zero cloud rendering cost.** | `$0` recurring SaaS/cloud GPU cost; `0` personal photos transmitted outside the local machine. |
| **BO-04** | **Deliver crash-free 2-hour MP4 exports** directly from the browser. | Flat RAM footprint during 216,000-frame renders (`1080p/4K @ 30fps`) with `0` zero-byte/corrupted MP4 outputs. |
| **BO-05** | **Guarantee banquet-hall AV & legacy LED playback reliability.** | Verified playback specs for `720p` (`1280×720`) and `1080p` (`1920×1080`) H.264 High@L4.1 + `faststart` + optional `16-bit PCM WAV` audio export. |
| **BO-06** | **Preserve iterative creative curation across sessions.** | `100%` retention of UI choices, chapter music queue order, and per-chapter manual image shuffles across page reloads. |

---

## 3. Stakeholders

| Stakeholder | Role / Interest | Primary Need |
| :--- | :--- | :--- |
| **Bride & Groom (Primary Customers)** | Creative directors & event owners | Tell their love story cleanly in chapters (Opening Album -> Pre-Wedding -> Family -> Ceremony -> Couple Moments -> Finale), review/adjust pacing (e.g., 8s -> 4–5s per slide), exclude specific songs, and preserve curated shuffles. |
| **Banquet Hall AV / LED Technician** | Technical operator at venue | Receive reliable, pre-tested `720p` / `1080p` H.264 MP4 files (and separate `WAV` audio stem when needed) that will not stutter, blur on slow zoom-in, or fail to decode on older LED processors. |
| **Wedding Guests & Family** | End viewers during 90–120 min welcome reception | Enjoy smooth, romantic pacing, recognizable uncropped portraits, non-repetitive photo spreads, and tasteful background music without jarring transitions. |
| **Project Author / Engineer** | Architect & developer | Maintain deterministic code invariants, clean separation between core engine and private media assets, and reusable portfolio documentation. |

---

## 4. Scope Definition

### 4.1 In Scope
- Local media ingestion pipeline (`generate_local_data.py`, `enrich_storyline_albums.py`) with 48px exposure telemetry, monochrome detection, and face/person classification.
- Local multi-threaded HTTP/1.1 Range server (`local_server.py`) enabling instantaneous audio/video seeking during preview.
- Self-contained browser application (`index.html`) supporting:
  - 5-stage non-destructive color grading + `.CUBE` 3D LUT parsing.
  - Deterministic 1-Up, 2-Up, 3-Up, and 4-Up grid synthesis with strict layout & anti-repetition invariants.
  - Editorial typography envelopes (`Pinyon Script` + serif subtitles) with 2.35:1 cinematic letterbox framing.
  - Cubic smoothstep Ken Burns kinetics and beat-aware transitions.
  - Procedural WebAudio SFX (`OfflineAudioContext`) and chapter-aware music queue management.
  - Persistent `localStorage` caching (`wedding_app_cache_v1`) and manual per-chapter image shuffling.
  - Fragmented WebCodecs MP4 streaming export (interactive File System Access API and headless CDP automation via `auto_export_to_drive.js`).
- Venue delivery post-processing workflows (`avconvert` / `ffmpeg` Lanczos + `unsharp` + `libx264` CRF 16 for legacy 720p/1080p LED walls; `afconvert` 16-bit PCM WAV audio extraction).

### 4.2 Out of Scope
- Multi-user cloud hosting, SaaS user accounts, or server-side GPU rendering.
- Distribution of copyrighted commercial music or personal wedding photography inside the Git repository.
- Live real-time NLE keyframe animation or multi-track timeline scrubbing beyond chapter-level editorial curation.

---

## 5. Business Rules & Non-Negotiable Constraints

1. **Layout & Anti-Repetition Invariants:**
   - Multi-photo grids must keep blank area `< 20%` and every cell's width/height `>= 50%` of any other cell.
   - Leftover photos must never pad Grids 2/3/4 by repeating prior photos; they fall back to `1-Up` with optical blurred backdrop (`"Giữ nguyên ảnh, nền mờ"`).
   - Pre-designed album spreads (Chapter 1) must always render `1-Up`.
   - Adjacent duplicate photos in Grid 3 and across consecutive slide boundaries are strictly prohibited.
2. **Manifest Integrity:** Photos must be indexed by full normalized path first so identical filenames in different chapters never overwrite `chapterIdx`.
3. **Zero-Byte-Free Streaming Export:** Disk writes must be serialized via a Promise `writeChain` with `fastStart: 'fragmented'`, awaiting all pending writes before closing the file handle.
4. **Privacy Boundary:** Personal wedding photos, audio tracks, and private Google Drive folder IDs must be stripped/excluded from public Git repositories.

---

## 6. Risks & Mitigations

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| Browser OOM crash during 2-hour 1080p/4K render | High | Stream fragmented MP4 chunks sequentially to disk (`writeChain`) and throttle encoder via `encodeQueueSize` backpressure. |
| Legacy banquet LED wall cannot decode 4K or blurs slow zoom-in | High | Deliver dual venue test pack (`720p` + `1080p` H.264 High@L4.1) encoded with Lanczos downscale, mild `unsharp`, `libx264` CRF 16, `-tune film`, and 1s keyframes (`-g 30`). |
| Accidental reload loses carefully curated chapter shuffles & settings | Medium | Persist UI controls, `musicSeed`, `chapterCursorOverride`, and per-chapter `chapterSeeds` in `localStorage` (`wedding_app_cache_v1`). |
| Accidental exposure of personal wedding photos on GitHub | High | Automated `publish_to_github.sh` staging script with `.gitignore`, Drive ID sanitization, and pre-push media file verification. |

---

## 7. Attribution & Credit

- **Original Inspiration & Concept Credit:** [@duy0104 — Threads](https://www.threads.com/@duy0104/post/DdUUnV3EwM0).
- All architectural extensions, business analysis artifacts, deterministic invariants, WebCodecs streaming pipeline, and venue delivery workflows in this repository build upon that original inspiration as a personal engineering project.
