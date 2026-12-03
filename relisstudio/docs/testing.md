# Verification

```sh
node --test tests/png.test.cjs
node tests/offline.cjs
```

Use Node 22 or newer. The browser test requires a developer install of Playwright and Chromium. Optionally set `PLAYWRIGHT_MODULE`, `CHROMIUM_BIN`, and `RELIS_EVIDENCE_DIR`. The user-facing editor requires none of these tools.

The Chromium test opens the editor through `file://` with networking disabled and checks that no HTTP(S)/WebSocket request or console error occurs. It covers both themes, all eight frame choices, intact native corner details, blank-nameplate placeholder removal, Unicode rendering confined to the nameplate, per-frame PNG resolution and metadata, PNG/JPEG/WebP artwork, drag and drop, transparency, category selection without discarding transforms, undo/redo, editable round trip and distinct card IDs. The 390 px layout is checked for page overflow. PNG unit tests compare chunk lengths and CRC against an independent implementation.
