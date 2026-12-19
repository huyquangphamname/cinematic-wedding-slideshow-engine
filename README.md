# Cinematic Wedding & Editorial Slideshow Engine

A **100% browser-native, local-first multimedia composition and video rendering engine** that transforms heterogeneous wedding photography and chapter-based soundtracks into cinema-grade, 90–120 minute reception slideshows—complete with automated 48px color telemetry, 5-stage non-destructive grading, mathematical spatial grid invariants, procedural WebAudio SFX synthesis, persistent session caching, and zero-RAM-exhaustion fragmented MP4 streaming via WebCodecs.

> **Attribution & Inspiration Credit**
> Core concept and original inspiration credited to **[@duy0104 on Threads](https://www.threads.com/@duy0104/post/DdUUnV3EwM0)**.
> This repository extends that spark into a full end-to-end product engineering & business analysis portfolio case study—including Business Requirements (BRD), Customer Requirement Elicitation, Functional Requirements (FRS), UML Activity Diagrams, and a production browser-native rendering pipeline.

---

## Core Engineering Value

| Pillar | What It Solves | Implementation |
| :--- | :--- | :--- |
| **48px Color Telemetry & 5-Stage Grading** | Prevents blown-out wedding dresses, underexposed indoor shots, and accidental tinting of B&W photos across mixed cameras. | `analyzeExposure48px`, `computeTouchUpFilter`, `applyTouchUpGradingPasses`, `.CUBE` 3D LUT trilinear interpolation (`parseCubeLut`). |
| **Deterministic Spatial Grid Invariants** | Eliminates ugly blank gaps, disproportionate collages, cropped heads, and repetitive photos in 1-Up to 4-Up spreads. | `areGridImagesCompliant` (`<20%` blank area, `>=50%` cell parity), `hasGridAdjacentDuplicate`, `slidesShareBoundaryPhoto`, optical blurred backdrop (`blurredBg`). |
| **Zero-RAM Fragmented MP4 Streaming** | Renders 2-hour 1080p/4K videos directly in Chrome without crashing RAM or uploading private photos to cloud servers. | WebCodecs (`VideoEncoder`/`AudioEncoder`), `mp4-muxer` (`fastStart: 'fragmented'`), serialized `writeChain` via File System Access API or local chunk receiver (`auto_export_to_drive.js`). |
| **Procedural WebAudio SFX & Chapter Music** | Eliminates dead air and royalty headaches while synchronizing audio cues to transitions and storyline chapters. | 48 kHz stereo `OfflineAudioContext` procedural SFX (Whoosh, Camera Shutter, Harmonic Chimes, Room Tone) + deterministic `chapterSongQueue`. |
| **Multi-Reload Session Cache & Per-Chapter Shuffle** | Preserves editorial curation choices, music sequence, and chapter-level photo shuffles across reloads. | `localStorage` cache (`wedding_app_cache_v1`) persisting UI controls, `musicSeed`, `chapterCursorOverride`, and per-chapter `chapterSeeds`. |
| **LED Venue Hardware Compatibility** | Supports legacy banquet-hall LED walls (`720p` / `1080p` H.264 High@L4.1) without slow zoom-in macroblocking blur. | Cubic Hermite smoothstep Ken Burns (`1.5%–3.5%`), Lanczos + `unsharp` + `libx264` CRF 16 `-g 30` post-pipeline. |
| **3×2 Social Mosaic & Continuous Carousels** | Turns chapter photography into pixel-exact 3×2 Instagram profile mosaics + 10-slide `9720×1350` unbroken swipe-left galleries with 100% uncropped true `sRGB` colors (`ctx.filter = 'none'`). | `build_chapter_carousels.js`, `instagram_mosaic_scheduler.js`, `publish_mosaic_slot.js`, `verify_ig_token.js`. |
| **Zero-Laptop Cloud Auto-Publisher & Security Audit** | Schedules multi-slot Meta Graph API publishing from Google Cloud with least-privilege OAuth (`MailApp` send-only + `urlFetchWhitelist`), Private-profile safe fallback, and a 13-check audit suite. | `google_apps_script_mosaic_publisher.gs`, `appsscript.json`, `security_audit_mosaic.js`. |

---

## Product & Business Analysis Documentation

This project is documented end-to-end as a real-world personal product engineering case study:

1. **[Business Requirements Document (BRD)](docs/01-BRD-Business-Requirements-Document.md)** — Executive summary, business objectives, stakeholder map, in/out scope, KPIs, constraints, risks, and attribution.
2. **[Customer Requirement Elicitation](docs/02-Customer-Requirement-Elicitation.md)** — Personas (Couple, Banquet AV/LED Technician, Family Guests), discovery elicitation log, As-Is vs. To-Be pain-point analysis, MoSCoW prioritization, and traceability matrix.
3. **[Functional Requirements Specification (FRS)](docs/03-FRS-Functional-Requirements-Specification.md)** — Detailed functional requirements (`FR-01`–`FR-09`), mathematical formulas, data schema, and non-functional requirements (`NFR-01`–`NFR-06`).
4. **[Activity Diagrams (UML / Mermaid)](docs/04-Activity-Diagrams.md)** — End-to-end workflow diagrams for ingestion, smart layout synthesis, 5-stage grading, WebCodecs fragmented streaming export, and session caching / manual chapter shuffle.
5. **[Production Verification Runbook](cinematic-slideshow-runbook.md)** — Actionable pre-export verification checklist.
6. **[Technical Architecture Deep Dive](NOTEBOOKLM_DEEP_DIVE.md)** — Detailed mathematical and systems breakdown.
7. **[Social Mosaic & Cloud Auto-Publishing Architecture](docs/05-Social-Mosaic-Cloud-Publishing-Architecture.md)** — Phase 2 Instagram 3×2 mosaic math, true-color `sRGB` continuous panoramas, Meta API lessons learned, and least-privilege Apps Script security hardening.
8. **[Future Research: Multi-Platform Agent Swarm Campaign Blueprint](docs/06-Multi-Platform-Agent-Swarm-Campaign-Blueprint.md)** — Generalized multi-account, multi-platform (**Threads + Facebook Pages/Reels + Meta Marketing API & CAPI**) scripted campaign & cost-optimization agent swarm architecture (flagship EdTech case study: **IELTS With Danielle EMS/LMS**).

---

## Repository Structure

```text
.
├── README.md
├── index.html                                    # Self-contained browser-native slideshow & WebCodecs render engine
├── local_server.py                               # Threaded HTTP/1.1 server with RFC 7233 Range (206) support
├── generate_local_data.py                        # 48px luminance telemetry, OpenCV face/smile tagging & manifest builder
├── enrich_storyline_albums.py                    # Multi-chapter photo ingestion & classification pipeline
├── auto_export_to_drive.js                       # Headless Chrome CDP + local binary chunk receiver for unattended MP4 export
├── build_chapter_carousels.js                    # 3x2 Mosaic Cover + 9720x1350 Continuous Swipe-Left true-color carousel builder
├── instagram_mosaic_scheduler.js                 # Multi-slot reverse-grid campaign planner & .ics calendar generator
├── publish_mosaic_slot.js                        # Meta Graph API CAROUSEL/REELS publisher with Private-profile safe fallback
├── verify_ig_token.js                            # Token, scope, quota, profile grid & 60/60 remote media readiness audit
├── google_apps_script_mosaic_publisher.gs        # Zero-laptop Google Cloud trigger runner (send-only MailApp + safety retries)
├── appsscript.json                               # Least-privilege Apps Script manifest (script.send_mail + urlFetchWhitelist)
├── security_audit_mosaic.js                      # 13-check secret, OAuth scope, domain allowlist & live Meta integrity audit
├── social_pipeline.js                            # Multi-channel social export orchestrator
├── social_publishers.js                          # Modular social API client helpers
├── .env.social.example                           # Credential template (never commit real .env.social)
├── cinematic-slideshow-runbook.md                # Pre-export production runbook
├── NOTEBOOKLM_DEEP_DIVE.md                       # Architecture reference
├── rules/
│   └── slideshow-layout-export-invariants.md     # Non-negotiable layout, manifest & streaming invariants
└── docs/
    ├── 01-BRD-Business-Requirements-Document.md
    ├── 02-Customer-Requirement-Elicitation.md
    ├── 03-FRS-Functional-Requirements-Specification.md
    ├── 04-Activity-Diagrams.md
    ├── 05-Social-Mosaic-Cloud-Publishing-Architecture.md
    └── 06-Multi-Platform-Agent-Swarm-Campaign-Blueprint.md
```

---

## Quick Start

> **Privacy Note:** Personal wedding photos, licensed audio tracks, rendered `.mp4`/`.wav` exports, and generated `local_manifest.*` files are intentionally excluded via `.gitignore`. Supply your own local media folders to run the engine.

1. **Prepare local media folders:**
   ```bash
   mkdir -p photos music results
   # Copy your photos into ./photos/ and audio tracks into ./music/
   ```
2. **Generate the local manifest & 48px color telemetry:**
   ```bash
   python3 generate_local_data.py
   ```
3. **Start the threaded HTTP/1.1 Range server:**
   ```bash
   python3 local_server.py 1865
   ```
4. **Open in Google Chrome (recommended for WebCodecs):**
   ```text
   http://127.0.0.1:1865/index.html
   ```
5. **Optional — Unattended Headless MP4 Streaming Export:**
   ```bash
   node --experimental-websocket auto_export_to_drive.js full ./results/slideshow-1080p.mp4
   ```

---

## Credits & Acknowledgments

- **Original Inspiration & Credit:** [@duy0104 — Threads Post](https://www.threads.com/@duy0104/post/DdUUnV3EwM0)
- **Key Open Standards & Libraries:** WebCodecs API, WebAudio API (`OfflineAudioContext`), File System Access API, `mp4-muxer`, Pinyon Script (SIL OFL 1.1), Python `Pillow` / `OpenCV`, FFmpeg (`libx264`).
