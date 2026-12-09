---
trigger: always_on
---

# Slideshow Layout, Manifest & Export Invariants

1. **Grid & Anti-Repetition**:
   - Grids must keep blank area `< 20%` and every cell's width/height `>= 50%` of any other cell (`areGridImagesCompliant`).
   - Do not pad Grids 2, 3, or 4 by repeating earlier photos; leftovers fall back to `1-Up` with `"Giữ nguyên ảnh, nền mờ"` (`preferBlurBackdrop: true`).
   - Only repetition exception: 2 distinct compatible photos forming 2 matching pairs in Grid 4 (`[A, B, A, B]` or `[A, B, B, A]`).
   - Never allow 2 repeated photos continuously left-to-right in Grid 3 (`hasGridAdjacentDuplicate`), nor across consecutive slide boundaries (`slidesShareBoundaryPhoto`).
   - Pre-designed album spreads (Chapter 1) must always render `1-Up`.
2. **Manifest & File Sync**:
   - Index `manifestMap` by full normalized `path` first; never let same-named files from another chapter overwrite `chapterIdx`.
   - Keep `index.html` and `wedding_slideshow_Master-v2.html` identical after edits.
3. **MP4 Streaming Export**:
   - Serialize `FileSystemWritableFileStream.write()` calls via a Promise `writeChain`, use `fastStart: 'fragmented'`, and `await target._waitForWrites()` before `writableStream.close()`.
