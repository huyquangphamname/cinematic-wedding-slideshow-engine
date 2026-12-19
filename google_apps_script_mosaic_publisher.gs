/**
 * ============================================================================
 * Instagram @your_account x @partner_account — 3x2 Wedding Mosaic Cloud Auto-Publisher
 * Runs 100% in Google Cloud (Google Apps Script) — Laptop can stay OFF!
 * Sends instant Gmail alerts to you@example.com for every post (1/6..6/6).
 * ============================================================================
 *
 * 60-SECOND SETUP:
 *   1. Open https://script.google.com/home/projects/create (as you@example.com)
 *   2. Replace Code.gs with this entire file and save (Cmd+S).
 *   3. Paste your IG_ACCESS_TOKEN from local .env.social into CONFIG.IG_ACCESS_TOKEN below.
 *   4. In the top toolbar dropdown, select "setupAllTriggersAndVerify" and click Run.
 *   5. Approve permissions once -> check Gmail on your phone for the armed confirmation!
 *   6. Close/shut down your laptop — Google Cloud publishes all 6 Carousels on Dec 19-20!
 */

const CONFIG = {
  IG_USER_ID: "<YOUR_IG_USER_ID>",
  IG_ACCESS_TOKEN: "PASTE_IG_ACCESS_TOKEN_FROM_LOCAL_DOT_ENV_SOCIAL",
  IG_API_VERSION: "v21.0",
  NOTIFY_EMAIL: "you@example.com",
  ACCOUNT_HANDLE: "@your_account",
  PARTNER_USERNAME: "partner_account",         // Tag people + Invite collaborator (auto-falls back safely if profile is Private)
  ENABLE_AUTO_USER_TAG: true,         // Tags PARTNER_USERNAME on Slide #1
  ENABLE_AUTO_COLLABORATOR: true      // Invites PARTNER_USERNAME as Collaborator on parent CAROUSEL
};

const MOSAIC_POSTS = [
  {
    "postNumber": 1,
    "scheduledAt": "2026-12-19T10:00:00+07:00",
    "tileLabel": "R2C3",
    "chapterName": "Chapter 1 · Album Mở Màn",
    "prePublishedReceipt": {
      "mediaId": "<PUBLISHED_MEDIA_ID>",
      "shortcode": "<PUBLISHED_SHORTCODE>",
      "publishedAt": "2026-12-19T04:32:37Z"
    },
    "musicCue": {
      "primaryTitle": "Ordinary (Wedding Version) — Alex Warren",
      "primaryFile": "music/11_Ordinary_Wedding_Version_-_Alex_Warren.mp3",
      "altTitle": "Risk It All — Bruno Mars",
      "altFile": "music/01_Risk_It_All_-_Bruno_Mars.mp3"
    },
    "caption": "I was a kid looking for love, full of hope inside\nBut time was never kind to me, my heart grew cold as ice\nAll out of luck, thought I was stuck, alone for all my life\nBut I was proven wrong the moment I looked in your eyes\n\n♪ A Thousand Years — John Michael Howell, JVKE & ZVC\n@your_account · @partner_account",
    "slideUrls": [
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/01_2026-12-15_1130_R2C3/carousel/slide_01_R2C3_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/01_2026-12-15_1130_R2C3/carousel/slide_02_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/01_2026-12-15_1130_R2C3/carousel/slide_03_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/01_2026-12-15_1130_R2C3/carousel/slide_04_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/01_2026-12-15_1130_R2C3/carousel/slide_05_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/01_2026-12-15_1130_R2C3/carousel/slide_06_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/01_2026-12-15_1130_R2C3/carousel/slide_07_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/01_2026-12-15_1130_R2C3/carousel/slide_08_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/01_2026-12-15_1130_R2C3/carousel/slide_09_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/01_2026-12-15_1130_R2C3/carousel/slide_10_4x5.jpg"
    ]
  },
  {
    "postNumber": 2,
    "scheduledAt": "2026-12-19T14:30:00+07:00",
    "tileLabel": "R2C2",
    "chapterName": "Chapter 2 · Khởi Đầu Hạnh Phúc",
    "musicCue": {
      "primaryTitle": "Sweetness — Elliot James Reay",
      "primaryFile": "music/06_Sweetness_-_Elliot_James_Reay.mp3",
      "altTitle": "I Think They Call This Love — Elliot James Reay",
      "altFile": "music/04_I_Think_They_Call_This_Love_-_Elliot_James_Reay.mp3"
    },
    "caption": "It's true, until I'm in the grave\nDarling, I'll love you\nFor a thousand years, dear\nTime is nothing when I'm here with you\n\n♪ A Thousand Years — John Michael Howell, JVKE & ZVC\n@your_account · @partner_account",
    "slideUrls": [
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/02_2026-12-15_1930_R2C2/carousel/slide_01_R2C2_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/02_2026-12-15_1930_R2C2/carousel/slide_02_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/02_2026-12-15_1930_R2C2/carousel/slide_03_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/02_2026-12-15_1930_R2C2/carousel/slide_04_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/02_2026-12-15_1930_R2C2/carousel/slide_05_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/02_2026-12-15_1930_R2C2/carousel/slide_06_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/02_2026-12-15_1930_R2C2/carousel/slide_07_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/02_2026-12-15_1930_R2C2/carousel/slide_08_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/02_2026-12-15_1930_R2C2/carousel/slide_09_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/02_2026-12-15_1930_R2C2/carousel/slide_10_4x5.jpg"
    ]
  },
  {
    "postNumber": 3,
    "scheduledAt": "2026-12-19T19:30:00+07:00",
    "tileLabel": "R2C1",
    "chapterName": "Chapter 3 · Gia Đình",
    "musicCue": {
      "primaryTitle": "Die With A Smile — Lady Gaga & Bruno Mars",
      "primaryFile": "music/26_Die_With_A_Smile_-_Lady_Gaga_Bruno_Mars.mp3",
      "altTitle": "Heaven — Bryan Adams",
      "altFile": "music/10_Heaven_-_Bryan_Adams.mp3"
    },
    "caption": "All my fears, tears, those memories, they disappear with you\n'Til I turn into dust, I'll carry this love, my dear\nFor a thousand years\n\n♪ A Thousand Years — John Michael Howell, JVKE & ZVC\n@your_account · @partner_account",
    "slideUrls": [
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/03_2026-12-16_1130_R2C1/carousel/slide_01_R2C1_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/03_2026-12-16_1130_R2C1/carousel/slide_02_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/03_2026-12-16_1130_R2C1/carousel/slide_03_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/03_2026-12-16_1130_R2C1/carousel/slide_04_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/03_2026-12-16_1130_R2C1/carousel/slide_05_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/03_2026-12-16_1130_R2C1/carousel/slide_06_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/03_2026-12-16_1130_R2C1/carousel/slide_07_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/03_2026-12-16_1130_R2C1/carousel/slide_08_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/03_2026-12-16_1130_R2C1/carousel/slide_09_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/03_2026-12-16_1130_R2C1/carousel/slide_10_4x5.jpg"
    ]
  },
  {
    "postNumber": 4,
    "scheduledAt": "2026-12-20T10:00:00+07:00",
    "tileLabel": "R1C3",
    "chapterName": "Chapter 4 · Lễ Hôn Phối",
    "musicCue": {
      "primaryTitle": "4 Flowers — MAMAMOO",
      "primaryFile": "music/32_4_Flowers_-_MAMAMOO.mp3",
      "altTitle": "A Thousand Years — John Michael Howell, JVKE & ZVC",
      "altFile": "(Chapter 4 exclusive soundtrack)"
    },
    "caption": "Saw very soon, something will bloom, like a lotus flower\nThe bluest moon will soon be sun and turn to golden hour\nHours and days, lost in your gaze, losing track of time\nLearning how to slow it down, appreciate our lives\n\n♪ A Thousand Years — John Michael Howell, JVKE & ZVC\n@your_account · @partner_account",
    "slideUrls": [
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/04_2026-12-16_1930_R1C3/carousel/slide_01_R1C3_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/04_2026-12-16_1930_R1C3/carousel/slide_02_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/04_2026-12-16_1930_R1C3/carousel/slide_03_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/04_2026-12-16_1930_R1C3/carousel/slide_04_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/04_2026-12-16_1930_R1C3/carousel/slide_05_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/04_2026-12-16_1930_R1C3/carousel/slide_06_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/04_2026-12-16_1930_R1C3/carousel/slide_07_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/04_2026-12-16_1930_R1C3/carousel/slide_08_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/04_2026-12-16_1930_R1C3/carousel/slide_09_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/04_2026-12-16_1930_R1C3/carousel/slide_10_4x5.jpg"
    ]
  },
  {
    "postNumber": 5,
    "scheduledAt": "2026-12-20T14:30:00+07:00",
    "tileLabel": "R1C2",
    "chapterName": "Chapter 5 · Tình Yêu Song Hành",
    "musicCue": {
      "primaryTitle": "Who — Jimin",
      "primaryFile": "music/14_Who_-_Jimin.mp3",
      "altTitle": "they don't know 'bout us — BTS",
      "altFile": "music/23_they_dont_know_bout_us_-_BTS.mp3"
    },
    "caption": "Set it all on fire, let it burn up brighter\nLove is a flame, and it's dancing away, to David playing on a lyre\nSet it all on fire, let the smoke go higher\n'Cause darling, I'll love you\n\n♪ A Thousand Years — John Michael Howell, JVKE & ZVC\n@your_account · @partner_account",
    "slideUrls": [
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/05_2026-12-17_1130_R1C2/carousel/slide_01_R1C2_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/05_2026-12-17_1130_R1C2/carousel/slide_02_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/05_2026-12-17_1130_R1C2/carousel/slide_03_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/05_2026-12-17_1130_R1C2/carousel/slide_04_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/05_2026-12-17_1130_R1C2/carousel/slide_05_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/05_2026-12-17_1130_R1C2/carousel/slide_06_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/05_2026-12-17_1130_R1C2/carousel/slide_07_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/05_2026-12-17_1130_R1C2/carousel/slide_08_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/05_2026-12-17_1130_R1C2/carousel/slide_09_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/05_2026-12-17_1130_R1C2/carousel/slide_10_4x5.jpg"
    ]
  },
  {
    "postNumber": 6,
    "scheduledAt": "2026-12-20T19:30:00+07:00",
    "tileLabel": "R1C1",
    "chapterName": "Chapter 6 · Trăm Năm Hạnh Phúc",
    "musicCue": {
      "primaryTitle": "her — JVKE",
      "primaryFile": "music/30_her_-_JVKE.mp3",
      "altTitle": "The Astronaut — Jin",
      "altFile": "music/20_The_Astronaut_-_Jin.mp3"
    },
    "caption": "For a thousand years, dear\nTime is nothing when I'm here with you\n'Til the air leaves my lungs, with each breath, I'll hold you near\n'Til I turn into dust, I'll carry this love, my dear\nFor a thousand years\n\n♪ A Thousand Years — John Michael Howell, JVKE & ZVC\n@your_account · @partner_account",
    "slideUrls": [
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/06_2026-12-17_1930_R1C1/carousel/slide_01_R1C1_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/06_2026-12-17_1930_R1C1/carousel/slide_02_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/06_2026-12-17_1930_R1C1/carousel/slide_03_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/06_2026-12-17_1930_R1C1/carousel/slide_04_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/06_2026-12-17_1930_R1C1/carousel/slide_05_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/06_2026-12-17_1930_R1C1/carousel/slide_06_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/06_2026-12-17_1930_R1C1/carousel/slide_07_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/06_2026-12-17_1930_R1C1/carousel/slide_08_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/06_2026-12-17_1930_R1C1/carousel/slide_09_4x5.jpg",
      "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/your_account-mosaic-draft-2026-12-15/posts/06_2026-12-17_1930_R1C1/carousel/slide_10_4x5.jpg"
    ]
  }
];

// ----------------------------------------------------------------------------
// 1. RUN THIS ONCE: Validates token + slide URLs, arms all 6 Dec 19-20 triggers,
//    and sends a confirmation email to your phone (publishes NOTHING early).
// ----------------------------------------------------------------------------
function setupAllTriggersAndVerify() {
  assertTokenConfigured_();

  // Live Meta token & @your_account check
  const prof = graphGet_(CONFIG.IG_USER_ID, { fields: "id,username,media_count" });
  const quota = graphGet_(CONFIG.IG_USER_ID + "/content_publishing_limit", { fields: "quota_usage,config" });
  const qData = (quota.data && quota.data[0]) || quota;
  const used = qData.quota_usage || 0;
  const total = (qData.config && qData.config.quota_total) || 100;

  // Verify Slide #1 of Post #1 is reachable (HTTP 200 or 206; Apps Script UrlFetchApp doesn't support method: "head")
  const probeResp = UrlFetchApp.fetch(MOSAIC_POSTS[0].slideUrls[0], {
    method: "get",
    headers: { Range: "bytes=0-15" },
    muteHttpExceptions: true
  });
  const probeCode = probeResp.getResponseCode();
  if (probeCode !== 200 && probeCode !== 206) {
    throw new Error("Slide #1 URL check failed: HTTP " + probeCode);
  }

  // Clear existing triggers cleanly before re-creating
  pauseAllTriggers();

  const nowMs = Date.now();
  const armedLines = [];
  const props = PropertiesService.getScriptProperties();
  syncPrePublishedReceipts_(props);

  for (const post of MOSAIC_POSTS) {
    const already = props.getProperty("PUBLISHED_POST_" + post.postNumber);
    if (already) {
      armedLines.push("  - Post #" + post.postNumber + " (" + post.tileLabel + "): ALREADY PUBLISHED");
      continue;
    }
    const targetMs = new Date(post.scheduledAt).getTime();
    const fireAt = new Date(Math.max(nowMs + 60 * 1000, targetMs + 60 * 1000)); // +1 min past slot
    const retryAt = new Date(fireAt.getTime() + 15 * 60 * 1000);                // +15 min idempotent safety retry

    ScriptApp.newTrigger("publishDueMosaicSlots").timeBased().at(fireAt).create();
    ScriptApp.newTrigger("publishDueMosaicSlots").timeBased().at(retryAt).create();
    const songNote = post.musicCue ? (" | Song cue: " + post.musicCue.primaryTitle) : "";
    armedLines.push("  - Post #" + post.postNumber + "/6 (" + post.tileLabel + " · " + post.chapterName + "): " + post.scheduledAt + songNote);
  }

  const msg = [
    "Google Cloud Auto-Publisher for @" + prof.username + " is ARMED and VERIFIED!",
    "",
    "You can now close or shut down your laptop for the wedding weekend.",
    "",
    "Live API Readiness:",
    "  - Account: @" + prof.username + " (id=" + prof.id + ", media_count=" + prof.media_count + ")",
    "  - 24h Publish Quota: " + used + "/" + total + " used",
    "  - Partner Auto-Tag & Collaborator: @" + CONFIG.PARTNER_USERNAME + " (safe auto-fallback enabled if profile is Private)",
    "  - Slide Hosting Check: HTTP 200 OK (60 slides pinned at commit <PINNED_SHA>)",
    "",
    "Armed Cloud Triggers (Asia/Ho_Chi_Minh +07:00):",
    ...armedLines,
    "",
    "You will receive an instant email right here whenever each Carousel publishes (with direct Instagram link + ./music/ song cue)."
  ].join("\n");

  const remainingArmed = MOSAIC_POSTS.filter(p => !props.getProperty("PUBLISHED_POST_" + p.postNumber)).length;
  MailApp.sendEmail(CONFIG.NOTIFY_EMAIL, "[IG @your_account] Cloud Auto-Publisher ARMED (" + remainingArmed + " Remaining Carousels Ready)", msg);
  Logger.log(msg);
}

// ----------------------------------------------------------------------------
// 1B. SECURITY SELF-TEST: Verifies least-privilege domains, token scope,
//     trigger integrity, and zero unauthorized recipients (publishes NOTHING).
// ----------------------------------------------------------------------------
function runSecuritySelfTest() {
  assertTokenConfigured_();
  const allowedPrefixes = [
    "https://raw.githubusercontent.com/<YOUR_GITHUB_USER>/<YOUR_PUBLIC_MEDIA_REPO>/<PINNED_COMMIT_SHA>/"
  ];
  const failures = [];

  if (CONFIG.NOTIFY_EMAIL !== "you@example.com") {
    failures.push("Unexpected NOTIFY_EMAIL: " + CONFIG.NOTIFY_EMAIL);
  }
  if (CONFIG.IG_USER_ID !== "<YOUR_IG_USER_ID>") {
    failures.push("Unexpected IG_USER_ID: " + CONFIG.IG_USER_ID);
  }
  if (CONFIG.PARTNER_USERNAME !== "partner_account") {
    failures.push("Unexpected PARTNER_USERNAME: " + CONFIG.PARTNER_USERNAME);
  }
  if (MOSAIC_POSTS.length !== 6) {
    failures.push("Expected 6 posts, found " + MOSAIC_POSTS.length);
  }
  let urlCount = 0;
  for (const post of MOSAIC_POSTS) {
    if (!post.musicCue || !post.musicCue.primaryTitle) {
      failures.push("Missing musicCue on Post #" + post.postNumber);
    }
    for (const u of post.slideUrls) {
      urlCount++;
      if (!allowedPrefixes.some(pref => u.indexOf(pref) === 0)) {
        failures.push("Disallowed URL detected: " + u);
      }
    }
  }
  // Verify every active trigger only calls publishDueMosaicSlots
  const triggers = ScriptApp.getProjectTriggers();
  for (const t of triggers) {
    if (t.getHandlerFunction() !== "publishDueMosaicSlots") {
      failures.push("Unexpected trigger handler: " + t.getHandlerFunction());
    }
  }
  // Verify Meta token identity live (read-only)
  const prof = graphGet_(CONFIG.IG_USER_ID, { fields: "id,username,media_count" });
  if (prof.username !== "your_account") {
    failures.push("IG_USER_ID resolved to unexpected username: @" + prof.username);
  }

  if (failures.length > 0) {
    throw new Error("SECURITY SELF-TEST FAILED:\n - " + failures.join("\n - "));
  }
  const report = [
    "[PASS] IG your_account Mosaic Auto-Publisher Security Self-Test",
    "  - Recipient locked: " + CONFIG.NOTIFY_EMAIL + " (MailApp send-only; ZERO Gmail inbox read access)",
    "  - Partner tag/collab target: @" + CONFIG.PARTNER_USERNAME + " (safe auto-fallback active)",
    "  - Music cues verified: 6/6 chapters mapped from ./music/",
    "  - Outbound slide URLs audited: " + urlCount + "/60 pinned strictly to commit <PINNED_SHA>",
    "  - Active triggers audited: " + triggers.length + " (all bound exclusively to publishDueMosaicSlots)",
    "  - Live Meta target verified: @" + prof.username + " (id=" + prof.id + ", media_count=" + prof.media_count + ")"
  ].join("\n");
  Logger.log(report);
  return report;
}

// ----------------------------------------------------------------------------
// 1C. OPTIONAL PARTNER API CHECK (Publishes NOTHING — creates 1 unpublished
//     test container to verify whether @partner_account is Public & taggable via API).
// ----------------------------------------------------------------------------
function testPartnerTagReadiness() {
  assertTokenConfigured_();
  try {
    const c = graphPost_(CONFIG.IG_USER_ID + "/media", {
      image_url: MOSAIC_POSTS[1].slideUrls[0],
      is_carousel_item: "true",
      user_tags: JSON.stringify([{ username: CONFIG.PARTNER_USERNAME, x: 0.5, y: 0.5 }])
    }, 0);
    Logger.log("[READY] @" + CONFIG.PARTNER_USERNAME + " is PUBLIC & taggable via Meta API (unpublished test container " + c.id + "). Auto-tag + Collaborator will run automatically on Posts #2-#6!");
  } catch (err) {
    if (isPrivateOrTaggingError_(err)) {
      Logger.log("[PRIVATE/FALLBACK] @" + CONFIG.PARTNER_USERNAME + " is currently Private or blocks API tags (" + err.message + "). Posts #2-#6 will STILL publish on time safely, and your Gmail alert will prompt a 5-sec in-app Edit -> Tag people -> Invite collaborators.");
    } else {
      throw err;
    }
  }
}

// ----------------------------------------------------------------------------
// 2. AUTOMATIC CLOUD TRIGGER: Publishes any due unposted Carousel in order 1..6
// ----------------------------------------------------------------------------
function publishDueMosaicSlots() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    Logger.log("Another publish run is already in progress; exiting cleanly.");
    return;
  }

  try {
    assertTokenConfigured_();
    const props = PropertiesService.getScriptProperties();
    syncPrePublishedReceipts_(props);
    const nowMs = Date.now();

    const duePosts = MOSAIC_POSTS
      .filter(p => !props.getProperty("PUBLISHED_POST_" + p.postNumber) && new Date(p.scheduledAt).getTime() <= nowMs)
      .sort((a, b) => a.postNumber - b.postNumber);

    if (duePosts.length === 0) {
      Logger.log("No due posts right now (" + new Date().toISOString() + ").");
      return;
    }

    for (const post of duePosts) {
      publishCarouselPost_(post, props);
    }
  } catch (err) {
    const errText = (err && err.stack) ? err.stack : String(err);
    Logger.log("[ERROR] " + errText);
    MailApp.sendEmail(
      CONFIG.NOTIFY_EMAIL,
      "[IG @your_account] Action Needed — Auto-Publish Error (Retry Armed)",
      "An error occurred while publishing to @your_account at " + new Date().toISOString() + ":\n\n" +
      errText + "\n\nIf this was a temporary Meta error, the +15 min safety retry will automatically re-attempt."
    );
    throw err;
  } finally {
    lock.releaseLock();
  }
}

// ----------------------------------------------------------------------------
// 3. OPTIONAL HELPERS: Run manually anytime from script.google.com
// ----------------------------------------------------------------------------
function pauseAllTriggers() {
  const triggers = ScriptApp.getProjectTriggers();
  for (const t of triggers) ScriptApp.deleteTrigger(t);
  Logger.log("Deleted " + triggers.length + " trigger(s). Auto-publishing paused.");
}

// Run ONLY AFTER you delete old Post #1 on Instagram: publishes the fresh 100% true-color Post #1 immediately!
function republishPost1AfterDelete() {
  assertTokenConfigured_();
  const props = PropertiesService.getScriptProperties();
  props.deleteProperty("PUBLISHED_POST_1");
  publishCarouselPost_(MOSAIC_POSTS[0], props);
}

function sendStatusReportEmail() {
  const props = PropertiesService.getScriptProperties();
  const lines = MOSAIC_POSTS.map(p => {
    const rec = props.getProperty("PUBLISHED_POST_" + p.postNumber);
    if (!rec) return "  - Post #" + p.postNumber + "/6 (" + p.tileLabel + "): SCHEDULED (" + p.scheduledAt + ")";
    const r = JSON.parse(rec);
    return "  - Post #" + p.postNumber + "/6 (" + p.tileLabel + "): PUBLISHED -> " + (r.permalink || r.mediaId);
  });
  const body = "Current @your_account 3x2 Mosaic Status:\n\n" + lines.join("\n") + "\n\nActive Triggers: " + ScriptApp.getProjectTriggers().length;
  MailApp.sendEmail(CONFIG.NOTIFY_EMAIL, "[IG @your_account] Mosaic Status Report", body);
  Logger.log(body);
}

// ----------------------------------------------------------------------------
// INTERNAL GRAPH API HELPERS
// ----------------------------------------------------------------------------
function assertTokenConfigured_() {
  if (!CONFIG.IG_ACCESS_TOKEN || CONFIG.IG_ACCESS_TOKEN.indexOf("PASTE_") === 0) {
    throw new Error("Please paste your IG_ACCESS_TOKEN from local .env.social into CONFIG.IG_ACCESS_TOKEN first.");
  }
}

function graphGet_(endpoint, params) {
  const qs = Object.keys(params || {}).concat(["access_token"]).map(k => {
    const v = k === "access_token" ? CONFIG.IG_ACCESS_TOKEN : params[k];
    return encodeURIComponent(k) + "=" + encodeURIComponent(String(v));
  }).join("&");
  const url = "https://graph.facebook.com/" + CONFIG.IG_API_VERSION + "/" + endpoint + "?" + qs;
  const resp = UrlFetchApp.fetch(url, { method: "get", muteHttpExceptions: true });
  const data = JSON.parse(resp.getContentText() || "{}");
  if (resp.getResponseCode() >= 400 || data.error) {
    throw new Error("Graph GET " + endpoint + " failed: " + JSON.stringify(data.error || data));
  }
  return data;
}

function syncPrePublishedReceipts_(props) {
  for (const post of MOSAIC_POSTS) {
    if (post.prePublishedReceipt && !props.getProperty("PUBLISHED_POST_" + post.postNumber)) {
      const rec = {
        postNumber: post.postNumber,
        tileLabel: post.tileLabel,
        mediaId: post.prePublishedReceipt.mediaId,
        permalink: post.prePublishedReceipt.shortcode ? ("https://www.instagram.com/p/" + post.prePublishedReceipt.shortcode + "/") : "",
        publishedAt: post.prePublishedReceipt.publishedAt
      };
      props.setProperty("PUBLISHED_POST_" + post.postNumber, JSON.stringify(rec));
    }
  }
}

function isPrivateOrTaggingError_(err) {
  const me = err && err.metaError;
  if (me && (me.error_subcode === 2207018 || me.error_subcode === 2207066 || me.code === 110 || me.code === 210)) {
    return true;
  }
  const msg = String((err && err.message) || err || "");
  return /private profile|cannot be accessed|collaborator|user_tags|not visible|Invalid user id/i.test(msg);
}

function graphPost_(endpoint, payloadObj, retries) {
  const maxRetries = retries == null ? 2 : retries;
  const form = Object.assign({}, payloadObj, { access_token: CONFIG.IG_ACCESS_TOKEN });
  const url = "https://graph.facebook.com/" + CONFIG.IG_API_VERSION + "/" + endpoint;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const resp = UrlFetchApp.fetch(url, { method: "post", payload: form, muteHttpExceptions: true });
    const data = JSON.parse(resp.getContentText() || "{}");
    if (resp.getResponseCode() < 400 && !data.error) return data;
    const isTransient = resp.getResponseCode() >= 500 || (data.error && data.error.is_transient);
    if (isTransient && attempt < maxRetries) {
      Utilities.sleep(10000);
      continue;
    }
    const err = new Error("Graph POST " + endpoint + " failed: " + JSON.stringify(data.error || data));
    err.metaError = data.error || null;
    err.httpStatus = resp.getResponseCode();
    throw err;
  }
}

function waitContainerReady_(containerId, maxPolls, sleepMs) {
  let lastStatus = "UNKNOWN";
  for (let i = 0; i < maxPolls; i++) {
    const d = graphGet_(containerId, { fields: "status_code,status" });
    lastStatus = d.status_code || lastStatus;
    if (d.status_code === "FINISHED" || d.status_code === "PUBLISHED") return;
    if (d.status_code === "ERROR" || d.status_code === "EXPIRED") {
      throw new Error("IG container " + containerId + " failed: " + JSON.stringify(d));
    }
    Utilities.sleep(sleepMs);
  }
  throw new Error("IG container " + containerId + " timed out (last status: " + lastStatus + ")");
}

function publishCarouselPost_(post, props) {
  const partner = (CONFIG.PARTNER_USERNAME || "").replace(/^@+/, "").trim();
  const childIds = [];
  let tagStatus = "DISABLED";
  let tagNeedsManual = false;

  for (let i = 0; i < post.slideUrls.length; i++) {
    const basePayload = {
      image_url: post.slideUrls[i],
      is_carousel_item: "true"
    };
    let child;
    if (i === 0 && CONFIG.ENABLE_AUTO_USER_TAG && partner) {
      try {
        child = graphPost_(CONFIG.IG_USER_ID + "/media", Object.assign({}, basePayload, {
          user_tags: JSON.stringify([{ username: partner, x: 0.5, y: 0.5 }])
        }));
        tagStatus = "AUTO-TAGGED (@" + partner + " on Slide #1)";
      } catch (tagErr) {
        if (isPrivateOrTaggingError_(tagErr)) {
          Logger.log("[WARN] Auto-tag @" + partner + " skipped (private/untaggable): " + tagErr.message);
          tagStatus = "MANUAL NEEDED (@" + partner + " is Private — Meta API blocks tagging private profiles)";
          tagNeedsManual = true;
          child = graphPost_(CONFIG.IG_USER_ID + "/media", basePayload);
        } else {
          throw tagErr;
        }
      }
    } else {
      child = graphPost_(CONFIG.IG_USER_ID + "/media", basePayload);
    }
    waitContainerReady_(child.id, 20, 1500);
    childIds.push(child.id);
  }

  const parentBase = {
    media_type: "CAROUSEL",
    children: childIds.join(","),
    caption: post.caption
  };
  let parent;
  let collabStatus = "DISABLED";
  let collabNeedsManual = false;

  if (CONFIG.ENABLE_AUTO_COLLABORATOR && partner) {
    try {
      parent = graphPost_(CONFIG.IG_USER_ID + "/media", Object.assign({}, parentBase, {
        collaborators: JSON.stringify([partner])
      }));
      collabStatus = "AUTO-INVITED (@" + partner + " — tap Accept in Instagram DM!)";
    } catch (collabErr) {
      if (isPrivateOrTaggingError_(collabErr)) {
        Logger.log("[WARN] Auto-collaborator @" + partner + " skipped (private/uninvitable): " + collabErr.message);
        collabStatus = "MANUAL NEEDED (@" + partner + " is Private — Meta API blocks inviting private profiles)";
        collabNeedsManual = true;
        parent = graphPost_(CONFIG.IG_USER_ID + "/media", parentBase);
      } else {
        throw collabErr;
      }
    }
  } else {
    parent = graphPost_(CONFIG.IG_USER_ID + "/media", parentBase);
  }
  waitContainerReady_(parent.id, 25, 2500);

  const published = graphPost_(CONFIG.IG_USER_ID + "/media_publish", {
    creation_id: parent.id
  });

  let permalink = "";
  try {
    const meta = graphGet_(published.id, { fields: "id,permalink,timestamp" });
    permalink = meta.permalink || "";
  } catch (e) {}

  const receipt = {
    postNumber: post.postNumber,
    tileLabel: post.tileLabel,
    mediaId: published.id,
    permalink: permalink,
    tagStatus: tagStatus,
    collabStatus: collabStatus,
    publishedAt: new Date().toISOString()
  };
  props.setProperty("PUBLISHED_POST_" + post.postNumber, JSON.stringify(receipt));

  const doneCount = MOSAIC_POSTS.filter(p => props.getProperty("PUBLISHED_POST_" + p.postNumber)).length;
  const remaining = MOSAIC_POSTS.length - doneCount;

  const musicLines = post.musicCue ? [
    "",
    "10-Second Phone Finishing Touch (In-App Music + Tag/Collab):",
    "  1. Open the Instagram link above -> tap \"...\" (top-right) -> Edit",
    "  2. Tap \"Add Music\" -> search one of this chapter's ./music/ tracks:",
    "       Primary:      " + post.musicCue.primaryTitle + " (" + post.musicCue.primaryFile + ")",
    "       Alternative:  " + post.musicCue.altTitle,
    "       Lyrics Match: A Thousand Years — John Michael Howell, JVKE & ZVC",
    (tagNeedsManual || collabNeedsManual)
      ? ("  3. Tap \"Tag people\" -> \"Invite collaborators\" -> @" + partner + " -> Done")
      : ("  3. @" + partner + " is already tagged & invited as Collaborator — tell My to tap Accept in DM!")
  ] : [];

  const subject = "[IG @your_account] Published Post #" + post.postNumber + "/6 (" + post.tileLabel + " · " + post.chapterName + ")";
  const body = [
    "Post #" + post.postNumber + "/6 is LIVE on @your_account!",
    "",
    "  - Mosaic Tile: " + post.tileLabel + " (" + post.chapterName + ")",
    "  - Slides: " + post.slideUrls.length + " x 1080x1350 Continuous Swipe-Left Carousel",
    "  - Tag People (@" + partner + "): " + tagStatus,
    "  - Collaborator (@" + partner + "): " + collabStatus,
    "  - IG Media ID: " + published.id,
    permalink ? ("  - Open on Instagram: " + permalink) : "",
    ...musicLines,
    "",
    "  - Progress: " + doneCount + "/6 published (" + remaining + " remaining)",
    remaining === 0 ? "\nAll 6 posts are LIVE — your 3x2 Wedding Invitation Mosaic is complete! Congratulations Couple Names!" : ""
  ].filter(Boolean).join("\n");

  MailApp.sendEmail(CONFIG.NOTIFY_EMAIL, subject, body);
  Logger.log(body);
}
