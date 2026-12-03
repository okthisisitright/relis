# Verification

The production app has no packages or build step. The test harness is optional development tooling.

## Reproduce

From the `relisstudio/` directory:

```sh
node --test tests/png.test.cjs
```

Use Node 22 or later for the independent CRC fixture. For browser checks, make Playwright available to Node and provide its Chromium executable or install a browser with Playwright. You can set `PLAYWRIGHT_MODULE` to an absolute path to the module, `CHROMIUM_BIN` to an existing Chromium executable, and `RELIS_EVIDENCE_DIR` to an output directory for screenshots.

```sh
node tests/offline.cjs
```

The browser suite uses `file://` only and sets Chromium’s network context offline before navigation. It checks unexpected HTTP(S) and WebSocket requests and records console errors. The app cannot make network connections under its bundled Content Security Policy.

## Initial verification

Executed in Chromium 131.0.6778.0 with networking disabled: desktop at 1,536 × 1,024, narrow layout at 390 × 844 with reduced motion, and an alternate-kit fixture at 1,024 × 768. The desktop Night/Paper captures were compared to the generated 1,536 × 1,024 concept for hierarchy and layout; artwork, native dimensions and some controls differ deliberately. This does not claim pixel-identical fidelity or verification on mobile devices, Safari, Firefox, or Android.

- Confirmed picker imports for PNG/JPEG/WebP, file-drop import, invalid-file recovery, pointer and keyboard artwork movement, transform controls, guides, zoom, undo/redo and canceled drag.
- Sampled native canvas pixels to check transparency, frame clipping and emblem replacement without a frame change. An alternate manifest supplied a different frame, an alpha mask, new dimensions and a different rarity without any renderer change.
- Exported native dimensions, decoded the PNG in a browser as an ordinary image, and checked that a visible surface preview never changes exported pixels. Checked very long names, Unicode round-trip and inline validation recovery.
- Opened a saved project in a fresh browser page, verified source artwork bytes, and re-exported matching metadata. Verified quick-create issues a fresh ID while retaining the selected settings. Exercised PNG verification with both Relis PNG and a PNG without metadata.
- Independent binary fixtures cover UTF-8 `iTXt`, chunk length/placement, CRC, replacing metadata, and rejection of missing, duplicate, compressed, truncated or corrupt metadata.
