# Phase 2 Architecture — Scripted 3×2 Social Mosaic & Zero-Laptop Cloud Auto-Publisher

> **Status:** Production-verified (Dec 2026)  
> **Scope:** Extends the local-first Cinematic Wedding Slideshow Engine into a deterministic, scripted, zero-laptop social publishing pipeline for seamless 3×2 Instagram Profile Mosaics + 10-slide Continuous Swipe-Left Carousels.

---

## 1. End-to-End Architecture

```mermaid
flowchart LR
    A["local_manifest.json\n(Categorized Chapters + Music Map)"] --> B["build_chapter_carousels.js\n(Headless Chromium Canvas Engine)"]
    C["Master 3x2 Mosaic Cover\n(3104x2700 w/ 34px L/R bleed)"] --> B
    B --> D["60 Crisp 4:5 (1080x1350) JPEGs\nSlide #1 Mosaic + Slides #2-#10 Panorama\n(100% Uncropped, True sRGB filter:none)"]
    D --> E["Immutable Static CDN Repo\n(Commit-SHA Pinned, 0 Secrets, 0 MP4/ENV)"]
    E --> F["Google Apps Script Cloud Publisher\n(Time-Based Triggers + 15m Retry)"]
    F --> G["Meta Graph API\n(System User Token -> CAROUSEL Publish)"]
    F --> H["Send-Only MailApp Alerts\n(Permalink + ./music/ Song Cue + Status)"]
```

---

## 2. Mathematical & Visual Invariants

### 2.1 Seamless 3×2 Profile Grid Geometry (`4:5` API → `3:4` Profile Grid)
- Instagram Graph API caps portrait Carousel aspect ratio at **`4:5` (`1080×1350`)**, while the Instagram profile grid crops each tile centrally to **`3:4` (`1012×1350`)**, trimming **`34px` off the left and right edges** of Slide #1.
- Therefore, the master mosaic canvas is computed at **`3104×2700`**:
  - Visible 3×2 profile grid area: `3 × 1012 = 3036px` wide × `2 × 1350 = 2700px` tall.
  - Outer bleed margins: `+34px` left and `+34px` right (`3036 + 68 = 3104px`).
  - Each tile `(row, col)` slices `x = col × 1012`, `w = 1080`, `h = 1350`, so adjacent tiles share exact overlap geometry and assemble seamlessly when Instagram applies its central `3:4` grid crop.
- Reverse publishing order (`R2C3 → R2C2 → R2C1 → R1C3 → R1C2 → R1C1`) ensures the final post completes the top-left corner in chronological order.

### 2.2 Unbroken `9720×1350` Continuous Swipe-Left Panorama (Slides `#2–#10`)
- All 9 interior slides are rendered onto **one unbroken `9720×1350` editorial wall** and sliced cleanly at `1080px` boundaries:
  - **100% Uncropped Natural Framing:** Every photo is drawn at its true aspect ratio (`0` pixels cropped from heads, veils, hands, or pre-designed album spreads).
  - **Face-Safe Seam Nudging:** Portraits whose `focalX` lands within `115px` of a `1080px` slice boundary are shifted horizontally inside available inter-card gaps so swipe seams never bisect faces.
  - **100% True-Color sRGB Fidelity (`ctx.filter = 'none'`):** Studio-graded `sRGB IEC61966-2.1` photos must **never** receive artificial `sepia`/`saturate`/`brightness` CSS washes; raw legacy filters muddy pure white wedding garments and album spreads.
  - **Crisp Warm Gallery White (`#FAF8F5`) Archival Backdrop:** Replaces dark smeared photo-blur backdrops (which create grey/olive smudges behind white pages) with a subtle archival vertical gradient (`#FCFBF9 → #FAF8F5 → #F4F0E8`), soft museum elevation shadow, and a continuous `9720px` champagne-taupe horizon ribbon.

---

## 3. Production Meta Graph API Lessons Learned

| Area | Empirical Production Finding | Implemented Pattern / Fix |
| :--- | :--- | :--- |
| **Carousel `user_tags` & `collaborators`** | Meta Graph API (`v21.0`–`v27.0`) supports `user_tags` on child `IMAGE` items and `collaborators` on the parent `CAROUSEL` container **only for Public profiles**. Private accounts return `HTTP 400 / code 110 / subcode 2207018`. | **Safe Auto-Fallback:** Attempt Slide #1 `user_tags` and parent `collaborators`; on `2207018` / `2207066` / `110` / `210`, catch, retry cleanly without the rejected field so scheduled slots never fail, and notify the admin via email to apply in-app `Edit → Tag people / Invite collaborators`. |
| **Audio on Static Photo Carousels** | Meta Graph API rejects `audio_configuration` on `CAROUSEL` (`Error 100 / subcode 2207065`). Mixed Video+Photo carousels stop audio on swipe and risk commercial Rights Manager muting on local MP3s. | For **Photo Carousels with commercial songs**, attach exact per-chapter `./music/` song cues in the instant publish alert for 10-second in-app `Edit → Add Music` (continuous audio across all 10 slides, zero copyright muting). For **100% automated audio on-air**, render native `MP4` **Reels/Video** with royalty-free / TTS voiceover audio baked in via `ffmpeg` (detailed in Doc `06`). |
| **Public Media Hosting** | Ephemeral tunnels (`trycloudflare.com` DNS regressions, free SSH body stalls) are fragile for multi-day unattended publishing. | Pin static assets to an **immutable commit SHA** on a zero-secret static host / CDN / object storage, verified `60/60 HTTP 200 image/jpeg` before arming triggers. |
| **Cloud Scheduling & Least Privilege** | `GmailApp.sendEmail` requests full Gmail read/modify/delete (`mail.google.com`) and triggers Google Security Checkup warnings; `UrlFetchApp` rejects `method: "head"`. | Switch exclusively to send-only `MailApp.sendEmail` (`script.send_mail`), pin `urlFetchWhitelist` in `appsscript.json`, use `method: "get"` with `Range: bytes=0-15`, add idempotent `ScriptProperties` receipts + `+15m` safety retries, and enforce automated auditing via `security_audit_mosaic.js`. |

---

## 4. Security & Verification Controls (`security_audit_mosaic.js`)

Before arming any production campaign, the 13-check audit verifies:
1. Local `.env.social` owner-only permissions (`0600`) and zero hardcoded `EAA...`/`IG...` tokens across all tracked scripts.
2. Valid Apps Script syntax, valid `UrlFetchApp` HTTP verbs, and zero sensitive Google Workspace read APIs (`GmailApp`, `DriveApp`, `ContactsApp`, `CalendarApp`, `SpreadsheetApp`).
3. Explicit least-privilege `appsscript.json` (`oauthScopes` omitting full Gmail; strict `urlFetchWhitelist`).
4. Zero stray secrets, `.env`, or `.mp4` artifacts in static public media hosting repos.
5. Live read-only Meta Graph API target integrity check (`id`, `username`, `media_count`, 24h publish quota) plus in-cloud `runSecuritySelfTest()`.
