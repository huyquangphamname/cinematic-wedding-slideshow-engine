# Activity Diagrams (UML Workflow Specifications)
## Project: Cinematic Wedding & Editorial Slideshow Engine

| Field | Value |
| :--- | :--- |
| **Document ID** | `ACT-CWSE-004` |
| **Version** | `1.0` |
| **Related Docs** | [BRD](01-BRD-Business-Requirements-Document.md) · [Elicitation](02-Customer-Requirement-Elicitation.md) · [FRS](03-FRS-Functional-Requirements-Specification.md) |
| **Original Inspiration Credit** | [@duy0104 on Threads](https://www.threads.com/@duy0104/post/DdUUnV3EwM0) |

---

## 1. End-to-End Media Ingestion, Curation & Venue Delivery Activity Diagram

```mermaid
flowchart TD
    Start(["Start: Raw Wedding Photos & Audio Tracks"]) --> Ingest["Run generate_local_data.py / enrich_storyline_albums.py"]
    Ingest --> Telemetry["Extract 48px Telemetry (Luma, p05, p95, Aspect Ratio, Face/Person Count)"]
    Telemetry --> Manifest["Generate local_manifest.json & local_manifest.js (Path-Indexed)"]
    Manifest --> Server["Start local_server.py (HTTP/1.1 Threaded + 206 Range Support)"]
    Server --> OpenUI["Open http://127.0.0.1:1865/index.html in Chrome"]
    OpenUI --> RestoreCache{"Saved Cache in localStorage?"}
    RestoreCache -- "Yes" --> Hydrate["Restore UI Choices, musicSeed, chapterCursorOverride & chapterSeeds"]
    RestoreCache -- "No" --> DefaultInit["Initialize Default Chapter Order & Seeds"]
    Hydrate --> LayoutSynth["Synthesize Slides via groupSmartLayouts"]
    DefaultInit --> LayoutSynth
    LayoutSynth --> Preview["Interactive Preview (Slides, Audio, SFX, Pacing)"]
    Preview --> UserEdit{"User Adjusts Settings or Clicks Per-Chapter Shuffle?"}
    UserEdit -- "Yes" --> SaveCache["Update chapterSeeds / UI State & Persist to wedding_app_cache_v1"]
    SaveCache --> LayoutSynth
    UserEdit -- "No (Approved)" --> ExportMode{"Select Export Mode"}
    ExportMode -- "Interactive Browser" --> FSA["File System Access API (showSaveFilePicker)"]
    ExportMode -- "Unattended CLI" --> CDP["Headless Chrome CDP (auto_export_to_drive.js)"]
    FSA --> StreamMP4["WebCodecs + mp4-muxer Fragmented MP4 Streaming"]
    CDP --> StreamMP4
    StreamMP4 --> VenueCheck{"Legacy Banquet LED or PA Stem Needed?"}
    VenueCheck -- "Yes (720p LED)" --> FFmpeg720["FFmpeg Lanczos + unsharp + libx264 CRF 16 (-g 30) -> 720p MP4"]
    VenueCheck -- "Yes (PA Audio)" --> WAVExport["afconvert LEI16 -> 16-bit PCM WAV"]
    VenueCheck -- "No (1080p/4K Ready)" --> Done(["Deliver Verified Venue Pack"])
    FFmpeg720 --> Done
    WAVExport --> Done
```

---

## 2. 48px Color Telemetry & 5-Stage Non-Destructive Grading Activity Diagram

```mermaid
flowchart TD
    Start(["Input Full-Resolution Photo Bitmap"]) --> BypassCheck{"All Grading Presets & Sliders Off?"}
    BypassCheck -- "Yes" --> RawOut(["Return filter: none (Zero Overhead Bypass)"])
    BypassCheck -- "No" --> Downsample["Downsample Bitmap to 48px Analysis Canvas"]
    Downsample --> Metrics["Compute Y (BT.709), p05Shadow, p95Highlight, focalX/focalY, colorSpread"]
    Metrics --> MonoCheck{"colorSpread < Monochrome Threshold?"}
    MonoCheck -- "Yes" --> FlagMono["Set isMonochrome = true"]
    MonoCheck -- "No" --> FlagColor["Set isMonochrome = false"]
    FlagMono --> S1["Stage 1: Normalize First (Lift darkNeed, Protect Dress Highlights p95 > 230)"]
    FlagColor --> S1
    S1 --> S2["Stage 2: Expose & Balance (Slope-Attenuated Brightness + Gate Folder Boost)"]
    S2 --> S3["Stage 3: S-Curve Contrast (shadowLiftAlpha & highlightRolloffAlpha)"]
    S3 --> S4Check{"isMonochrome == true?"}
    S4Check -- "Yes" --> SkipS4["Skip Stage 4 (Protect True B&W Tones)"]
    S4Check -- "No" --> S4["Stage 4: Orange/Teal Color Separation (Warm Skin / Cool Shadows)"]
    SkipS4 --> S5Check{"3D .CUBE LUT Loaded?"}
    S4 --> S5Check
    S5Check -- "Yes" --> LutInterp["Stage 5a: parseCubeLut Trilinear Interpolation"]
    S5Check -- "No" --> Texture["Stage 5b: Pro-Mist Bloom & 35mm Film Grain"]
    LutInterp --> Texture
    Texture --> Done(["Output Non-Destructively Graded Frame"])
```

---

## 3. Smart Spatial Grid Synthesizer & Anti-Repetition Invariants Activity Diagram

```mermaid
flowchart TD
    Start(["Chapter Photo Pool + Per-Chapter Seed"]) --> ReserveLB["Reserve 2.35:1 Letterbox Bars (barH = 9.2% Top & Bottom)"]
    ReserveLB --> Ch1Check{"Is Chapter 1 (Pre-Designed Album Spreads)?"}
    Ch1Check -- "Yes" --> Force1Up["Render Strictly 1-Up with preferBlurBackdrop: true"]
    Ch1Check -- "No" --> Bucket["Bucket Photos by Orientation & Aspect Ratio (Max Ratio 1.18)"]
    Bucket --> Candidate["Propose Candidate Multi-Photo Spread (2-Up, 3-Up, or 4-Up)"]
    Candidate --> LeftoverCheck{"Enough Distinct Photos Without Padding?"}
    LeftoverCheck -- "No (2 Distinct Compatible Photos for Grid 4)" --> PairEx["Apply Sole Grid 4 Symmetric Pair Exception ([A,B,A,B] or [A,B,B,A])"]
    LeftoverCheck -- "No (Leftover Singleton)" --> Fallback1Up["Fallback to 1-Up Optical Blurred Backdrop (blurredBg W/18 x H/18)"]
    LeftoverCheck -- "Yes" --> GeomCheck{"areGridImagesCompliant: Blank < 20% AND Cell Parity >= 50%?"}
    PairEx --> GeomCheck
    GeomCheck -- "No" --> Fallback1Up
    GeomCheck -- "Yes" --> AdjCheck{"Grid 3 Adjacent Duplicate (hasGridAdjacentDuplicate)?"}
    AdjCheck -- "Yes" --> Reorder["Swap / Reorder Non-Adjacent Cells or Downgrade Layout"]
    Reorder --> BoundaryCheck
    AdjCheck -- "No" --> BoundaryCheck{"Consecutive Slide Boundary Match (slidesShareBoundaryPhoto)?"}
    BoundaryCheck -- "Yes" --> SwapSlide["Swap Non-Colliding Photo / Slide"]
    SwapSlide --> EmitSlide
    BoundaryCheck -- "No" --> EmitSlide(["Emit Validated Editorial Slide"])
    Force1Up --> EmitSlide
    Fallback1Up --> EmitSlide
```

---

## 4. Zero-Byte-Free WebCodecs Fragmented MP4 Streaming Activity Diagram

```mermaid
flowchart TD
    Start(["User Starts MP4 Export"]) --> InitMuxer["Init Mp4Muxer (fastStart: 'fragmented') + writeChain = Promise.resolve()"]
    InitMuxer --> AudioRender["Render 48kHz Stereo Audio Graph in OfflineAudioContext (Music + Procedural SFX + Room Tone)"]
    AudioRender --> EncodeAudio["Chunk PCM Frames -> WebCodecs AudioEncoder -> Muxer"]
    EncodeAudio --> FrameLoop{"More Video Frames to Render?"}
    FrameLoop -- "Yes" --> QueueCheck{"videoEncoder.encodeQueueSize > Threshold?"}
    QueueCheck -- "Yes" --> WaitDequeue["Await VideoEncoder Dequeue Backpressure Signal"]
    WaitDequeue --> RenderCanvas
    QueueCheck -- "No" --> RenderCanvas["Composite Frame (Smoothstep Ken Burns + 5-Stage Grade + Letterbox + Title)"]
    RenderCanvas --> EncodeVideo["Encode VideoFrame via WebCodecs VideoEncoder"]
    EncodeVideo --> OnChunk["Muxer onData Callback -> Append Write to Serialized writeChain"]
    OnChunk --> FrameLoop
    FrameLoop -- "No (All Frames Submitted)" --> FlushEnc["await videoEncoder.flush() & await audioEncoder.flush()"]
    FlushEnc --> Finalize["muxer.finalize()"]
    Finalize --> DrainWrites["await target._waitForWrites() (Drain Entire writeChain)"]
    DrainWrites --> CloseStream["await writableStream.close()"]
    CloseStream --> Done(["Zero-Byte-Free Fragmented MP4 Saved to Disk"])
```

---

## 5. Multi-Reload Cache Persistence & Per-Chapter Manual Shuffle Sequence

```mermaid
sequenceDiagram
    participant User
    participant UI as Browser UI (index.html)
    participant Cache as localStorage (wedding_app_cache_v1)
    participant Manifest as local_manifest.json (Async Fetch)

    User->>UI: Open http://127.0.0.1:1865/index.html
    UI->>Cache: restoreAppCacheChoices()
    Cache-->>UI: Return choices, seed, chapterSeeds, musicSeed, chapterCursorOverride
    UI->>UI: Set state._appCacheRestored = true
    Manifest-->>UI: Async applyManifestData(data) arrives
    Note over UI: Guard: if (!state._appCacheRestored) reset chapterCursorOverride
    UI->>UI: Build chapterSongQueue & groupSmartLayouts(chSeed)
    User->>UI: Click "🎲 Xáo ảnh" on Chapter N
    UI->>UI: Generate new state.chapterSeeds[N] (other chapters unchanged)
    UI->>Cache: saveAppCache()
    User->>UI: Reload Browser Page
    UI->>Cache: restoreAppCacheChoices()
    Cache-->>UI: Identical UI choices, music queue & Chapter N shuffled sequence
```
