# Future Research & Blueprint — Multi-Platform Agent Swarm for Scripted Campaign Automation & Ad Cost Optimization

> **Flagship Case Study:** **IELTS With Danielle** (EMS / LMS Education Product)  
> **Primary Channels:** **Threads** (`graph.threads.net/v1.0`) & **Facebook** (`graph.facebook.com/v27.0` Pages, Reels, Marketing API & Conversions API), with optional Instagram syndication.  
> **Evolution From:** The battle-tested Wedding Mosaic & Continuous Carousel Cloud Publisher (`build_chapter_carousels.js` + `publish_mosaic_slot.js` + `appsscript.json` + `security_audit_mosaic.js`).

---

## 1. Executive Vision: From Single-Event Script to Multi-Market Swarm OS

The wedding mosaic project proved that **scripted, manifest-driven visual rendering + immutable CDN hosting + idempotent cloud triggers + automated security audits** can run unattended across multiple slots with zero manual rendering overhead.

To generalize that engine for **recurring commercial growth**—specifically scaling the **IELTS With Danielle (EMS / LMS)** brand across **multiple accounts, markets, post formats, and paid ad funnels**—we evolve the single-event script into a **6-Role Agent Swarm Campaign OS** controlled by an Admin / Page Owner with strict **Human-in-the-Loop (HITL) financial & brand guardrails**.

### Core Problems Solved
1. **Repeatable Multi-Campaign Scripting:** One declarative `campaign_manifest.json` defines target market, brand persona, funnel objective, multi-account routing, format variants, UTM parameters, and staggered schedules.
2. **100% Automated Audio-on-Air (Closing the Wedding Photo-Carousel Gap):** While Instagram Photo Carousels block API background audio (`subcode 2207065`), commercial Reels/Video posts on **Facebook Reels** and **Threads Video** support **100% automated native audio** when rendered as H.264/AAC MP4s with licensed royalty-free beds, bilingual voiceovers (e.g., VieNeu-TTS / Danielle voice clips), and burned-in captions via `ffmpeg`.
3. **Full-Journey Ad Cost Optimization:** Connects organic Threads/Facebook signals and paid Meta Marketing API spend directly to real **EMS / LMS database conversion events** (`Lead`, `DiagnosticCompleted`, `CohortEnrolled`) via **Meta Conversions API (CAPI)** so agents optimize for true **Cost per Qualified LMS Student (CAC)** rather than vanity clicks.

---

## 2. System Architecture: 6-Role Campaign Agent Swarm

```mermaid
flowchart TD
    OWNER["Admin / Page Owner\n(Approves Vision, Budget Caps & High-Impact Shifts)"]

    subgraph KB["Canonical Knowledge & Product Grounding"]
        SB["Curriculum & Brand Second Brain\n(IELTS Band Rubrics, Case Studies, Offers)"]
        LMS["EMS / LMS PostgreSQL Backend\n(Signups, Band Diagnostics, Paid Cohorts)"]
    end

    subgraph SWARM["Campaign Agent Swarm (Orchestrated Workflow)"]
        A1["1. Strategy & Vision Agent\nCampaign Type, Funnel Split, Personas, KPIs"]
        A2["2. Multi-Format Variant Factory\nThreads Chains, FB Reels w/ Audio, Carousels, 3x2x2 Ad Matrix"]
        A3["3. Visual, Color & Policy QA Agent\nsRGB Check, Zero Crop, Meta Ad Policy, UTM & Secret Audit"]
        A4["4. Multi-Account Publisher Agent\nThreads API + FB Pages/Reels API + First-Comment CTA"]
        A5["5. Media Buyer & Cost Optimizer Agent\nMeta Marketing API + CAPI Attribution + Fatigue Rotation"]
        A6["6. Community & Lead Triage Agent\nReply Moderation, FAQ Grounding, LMS Diagnostic Routing"]
    end

    subgraph PLATFORMS["Meta Multi-Platform Execution Layer"]
        TH["Threads API\ngraph.threads.net/v1.0"]
        FB["Facebook Pages & Reels API\ngraph.facebook.com/v27.0"]
        ADS["Meta Marketing API + CAPI\nMulti-Ad-Account System User"]
    end

    OWNER --> A1
    SB --> A1
    SB --> A2
    SB --> A6
    A1 --> A2 --> A3 --> A4
    A3 --> A5
    A4 --> TH
    A4 --> FB
    A5 --> ADS
    TH --> A6
    FB --> A6
    LMS -->|"Server-Side CAPI\n(SHA-256 + event_id dedup)"| ADS
    LMS -->|"True CAC / Cohort ROAS"| A5
    A5 -->|"Daily Decision Card\n& Stop-Loss Alerts"| OWNER
    A6 -->|"Warm Lead Handoff"| LMS
```

---

## 3. Platform Concentration Matrix: Threads & Facebook (2026 API Specs)

### 3.1 Threads (`graph.threads.net/v1.0`) — Organic Authority & Viral Discovery Engine
Threads is the highest-leverage organic discovery engine for Vietnamese Gen-Z & young-professional IELTS learners.

| Capability | Official Threads API Spec | IELTS With Danielle EMS/LMS Playbook |
| :--- | :--- | :--- |
| **Post Variants** | `TEXT` (≤ 500 UTF-8 chars), `IMAGE`, `VIDEO` (with native baked-in audio), `CAROUSEL` (**2–20 items** mixed image/video) | Micro-lessons, Band 6.0 vs. 8.0 Writing rewrites, 6-slide swipeable Grammar/Lexical Resource cheat sheets, 30s spoken pronunciation clips. |
| **Multi-Post Reply Chains** | `reply_to_id={parent_media_id}` chained sequentially after container `FINISHED` + `threads_publish` | **5-Part Diagnostic Thread:** Post 1 = contrarian hook → Posts 2–4 = breakdown of real essay error → Post 5 = clean link to free LMS Band Diagnostic. |
| **Engagement Controls** | `reply_control` + `threads_manage_replies` | Prompt readers to comment their Band target (`"Comment 7.0"`), triggering grounded helpful replies with the diagnostic link. |
| **Quotas & Scopes** | Rolling 24h per profile: **250 posts** (carousels count as 1), **1,000 replies**, **100 deletes**. Audit via `/{id}/threads_publishing_limit`. Scopes: `threads_basic`, `threads_content_publish`, `threads_manage_replies`. | Run staggered schedules across **Founder Personal Brand** (`@danielle...`), **Brand Official**, and **Student Community** accounts without hitting quota ceilings. |
| **Auth Lifecycle** | Threads OAuth (`threads.net/oauth/authorize`) → 60-day long-lived tokens | Centralized Token Vault with automated 45-day refresh job + health-check alerts before expiry. |

### 3.2 Facebook Pages & Reels (`graph.facebook.com/v27.0`) — Trust, Long-Form & Paid Conversion Hub
Unlike Instagram, Facebook's Graph API offers **native server-side scheduling** and **native video Reels with full audio**, making it ideal for structured campaigns.

| Capability | Official Facebook Graph API Spec | IELTS With Danielle EMS/LMS Playbook |
| :--- | :--- | :--- |
| **Native Scheduled Feed Posts** | `POST /{page-id}/feed` or `/photos` with `published=false` + `scheduled_publish_time` (10 min – 29/30 days) | Batch-schedule entire 14-day Vietnamese/English bilingual cohort launch calendars natively on Meta's servers (zero client uptime required!). |
| **Native Facebook Reels (Automated Audio!)** | 3-step `POST /{page-id}/video_reels` (`upload_phase=start` → `rupload.facebook.com` binary upload → `upload_phase=finish`, `video_state=SCHEDULED`, `scheduled_publish_time`) | **100% Automated Audio-on-Air:** Headless Chromium + `ffmpeg` renders 1080×1920 (`9:16`) micro-lesson Reels with baked-in voiceover, royalty-free lo-fi bed, and burned-in bilingual subtitles. |
| **First-Comment CTA Automation** | Facebook API rejects inline `first_comment`; run a post-publish hook `POST /{object-id}/comments` once live (`pages_manage_engagement`) | Keep main caption clean (avoiding outbound-link reach throttling) and drop the UTM-tagged EMS/LMS free trial URL in **Comment #1** within 15 seconds of publication. |
| **Multi-Photo Editorial Posts** | Upload unpublished photo IDs (`published=false`), attach via `attached_media` array on `/{page-id}/feed` | High-save 4-photo study checklists, student Band-jump proof cards, and EMS dashboard UI walkthroughs. |
| **Auth Architecture** | Business Portfolio **System User** + non-expiring **Page Access Tokens** (`pages_manage_posts`, `pages_manage_engagement`, `publish_video`) | Manage multiple brand/regional Pages from one auditable System User with zero personal Facebook login dependency. |

---

## 4. Multi-Account Ad Management & Cost Optimization (Meta Marketing API + CAPI)

### 4.1 Multi-Account Business Portfolio Architecture
- **One System User per Organization Unit:** Assign Admin/Advertiser asset permissions explicitly across Ad Accounts, Pages, Instagram accounts, and Pixels/Datasets. Keep under ~25 active Ad Accounts per Business Portfolio for clean auditability.
- **Account Segmentation by Market / Objective:**
  - `AdAccount_VN_Acquisition`: Vietnamese-language IELTS Writing/Speaking leads & diagnostic signups.
  - `AdAccount_Global_Retargeting`: English-medium international learners & warm LMS trial-to-paid conversion.
  - `AdAccount_Creative_Sandbox`: Low-budget rapid hook testing (`$10–$20/day` hard cap) before graduating winning creatives to Advantage+ scaling campaigns.

### 4.2 Server-Side Conversions API (CAPI) Grounded in EMS/LMS
Browser pixels miss 25–40% of iOS/ad-blocker learners. Connect the **IELTS With Danielle EMS/LMS PostgreSQL event pipeline** directly to Meta CAPI:
1. **Funnel Events Mapped to Real LMS States:**
   - `ViewContent` → Syllabus / Band Calculator page
   - `Lead` → Free Writing/Speaking Band Diagnostic submitted
   - `CompleteRegistration` → LMS student account activated
   - `StartTrial` → First AI-graded Writing Task 2 essay submitted
   - `Purchase` → Paid EMS/LMS cohort enrollment (with real `value` + `currency: "VND"`)
2. **High Event Match Quality (Target EMQ > 85%):** SHA-256 hash normalized `em` (email), `ph` (phone), `fn`/`ln`, plus pass `fbc`, `fbp`, `client_ip_address`, `client_user_agent`, and identical `event_id` on both Pixel and CAPI for clean deduplication.
3. **Strict Batch Validation:** Validate every CAPI payload before batching (≤ 1,000 events/batch; a single malformed record can reject the entire batch).

### 4.3 Campaign Vision & Automated Cost Optimization Rules

| Campaign Type | Primary Vision / Purpose | Creative Variants Tested | Optimization KPI & Hard Guardrails |
| :--- | :--- | :--- | :--- |
| **1. Organic → Paid Seeding (Threads + FB Reels)** | Validate hooks organically at `$0` ad spend before paying to boost. | 10 Threads hooks + 4 FB Reels / week | Promote top 10% organic winners (`Save Rate > 3%` or `Reply Rate > 1.5%`) into Paid Acquisition Ad Sets. |
| **2. Lead Gen (Advantage+ Leads)** | Drive qualified IELTS learners into Free Band Diagnostic inside LMS. | 3 Hooks × 2 Visuals (LMS UI demo vs. Danielle talking-head/carousel) × 2 CTAs | **Auto-Pause Rule:** Spend > `2.0 × target CPL` with `0` Leads → Pause ad immediately. **Fatigue Rule:** `Frequency > 3.0` AND 7-day `CTR drop > 25%` → Queue Variant Factory refresh. |
| **3. Cohort Enrollment (Advantage+ Sales / CAPI)** | Convert warm trial users & high-intent leads into paid cohorts. | Student Band-jump proof, EMS live progress screenshots, deadline reminders | **Budget Scaling Gate:** Only increase winning Ad Set daily budget by **≤ 20% every 48h** (preserves Meta Learning Phase) after Admin 1-click approval. |
| **4. Spend Protection Circuit Breaker** | Prevent runaway ad spend from API bugs or tracking outages. | All active campaigns | **Polling Cadence:** Hourly hard-cap check + 6-hour granular `Insights` sync (never < 5 min to avoid Meta rate limits). Auto-pause if daily spend > account cap OR CAPI EMQ drops below `65%`. |

---

## 5. Generalized Scripted Campaign Manifest Schema (`campaign_manifest.json`)

To make every campaign repeatable across accounts, platforms, markets, and variants, replace hardcoded scripts with a declarative manifest:

```json
{
  "campaignId": "ielts-danielle-q1-writing-diagnostic",
  "brand": "IELTS With Danielle (EMS/LMS)",
  "vision": "Position Danielle's AI-assisted EMS/LMS as the fastest structured path from Band 6.0 to 7.5+ Writing",
  "campaignType": "lead_generation",
  "targetMarket": { "country": "VN", "languages": ["vi", "en"], "persona": "University & Young Professionals targeting 7.0+" },
  "guardrails": {
    "dailyBudgetCapVnd": 1500000,
    "maxCplVnd": 65000,
    "maxFrequency": 3.0,
    "requireAdminApprovalForBudgetChangePct": 20,
    "bannedClaims": ["guaranteed band 8", "100% pass", "cam ket dau 100%"]
  },
  "accounts": [
    { "alias": "th_danielle", "platform": "threads", "profileIdEnv": "TH_DANIELLE_ID", "tokenEnv": "TH_DANIELLE_TOKEN" },
    { "alias": "fb_ielts_lms", "platform": "facebook_page", "pageIdEnv": "FB_LMS_PAGE_ID", "tokenEnv": "FB_LMS_PAGE_TOKEN" },
    { "alias": "ads_vn_acq", "platform": "meta_ads", "adAccountIdEnv": "META_AD_ACCT_VN", "systemUserTokenEnv": "META_SYS_USER_TOKEN" }
  ],
  "slots": [
    {
      "slotId": "TH-01",
      "accountAlias": "th_danielle",
      "variant": "THREADS_REPLY_CHAIN",
      "scheduledAt": "2027-01-10T19:30:00+07:00",
      "parts": [
        { "mediaType": "TEXT", "text": "Why 80% of Band 6.0 IELTS essays get stuck on Task Response (and the 3-line EMS rubric fix) 🧵👇" },
        { "mediaType": "IMAGE", "assetPath": "rendered/th01_before_after_srgb.jpg", "text": "Look at how changing Topic Sentence framing lifts Cohesion immediately:" },
        { "mediaType": "TEXT", "text": "Try Danielle's free 5-min AI Writing Band Diagnostic inside our LMS: https://ieltswithdanielle.edu.vn/diagnostic?utm_source=threads&utm_campaign=q1_writing" }
      ]
    },
    {
      "slotId": "FB-01",
      "accountAlias": "fb_ielts_lms",
      "variant": "FB_REELS_NATIVE_AUDIO",
      "scheduledAt": "2027-01-11T11:30:00+07:00",
      "videoRenderSpec": {
        "ratio": "9:16",
        "colorSpace": "sRGB_unmodified",
        "voiceoverTts": "vieneu_tts_vi_en",
        "musicBed": "royalty_free_lofi_01.wav",
        "burnSubtitles": true
      },
      "caption": "3 lỗi khiến bài IELTS Writing Task 2 mãi dừng ở 6.0 — và cách hệ thống EMS/LMS chấm chữa chi tiết từng tiêu chí.",
      "firstCommentCta": "👉 Làm bài test chấm Band Writing miễn phí tại IELTS With Danielle LMS: https://ieltswithdanielle.edu.vn/diagnostic?utm_source=fb_reels&utm_campaign=q1_writing"
    }
  ]
}
```

---

## 6. Phased Engineering Roadmap (Turning This Repo Into the Swarm OS)

| Phase | Milestone | Concrete Deliverables |
| :--- | :--- | :--- |
| **Phase 1 (Weeks 1–2): Reusable Multi-Platform Publisher Core** | Generalize `publish_mosaic_slot.js` into platform adapters | `adapters/threads.js` (Text, Carousel, Reply Chain), `adapters/facebook_page.js` (Scheduled Feed, `video_reels`, Post-Publish First Comment), `adapters/instagram.js`, plus unified `security_audit.js`. |
| **Phase 2 (Weeks 3–4): Automated Audio-on-Air Video Factory** | Eliminate manual in-app music steps for commercial campaigns | Headless Chromium + `ffmpeg` `9:16` / `4:5` template renderer combining `sRGB` true-color slides, royalty-free audio beds, VieNeu-TTS / Danielle voice clips, and burned-in captions. |
| **Phase 3 (Weeks 5–6): LMS PostgreSQL + Meta CAPI Bridge** | Connect real EMS/LMS student events to Meta Ads optimization | CAPI dispatcher reading LMS funnel events (`Lead`, `StartTrial`, `Purchase`) with SHA-256 hashing & `event_id` deduplication; verify EMQ > 85% in Meta Events Manager. |
| **Phase 4 (Weeks 7–8): 6-Role Agent Swarm & Admin Decision Loop** | Full-journey campaign planning, publishing & cost optimization | Orchestrated swarm (via Antigravity `/teamwork` / `run_workflow` or self-hosted Open WebUI + LiteLLM + PostgreSQL 17 cron) with automated 6h Insights audits, Meta Ad Policy QA checks, stop-loss circuit breakers, and mobile Telegram/Gmail HITL approval cards for the Admin. |
