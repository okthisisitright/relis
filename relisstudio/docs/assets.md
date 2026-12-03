# Relis category assets

The source images are the eight supplied full-frame WebPs. The small header wordmark is resized from the supplied transparent holographic logo. The eight frame files are embedded byte-for-byte in `assets/frames/*.js`; the wrapper prevents browsers from tainting the canvas on `file://`. `assets/stormglass.webp` is a workspace-only cloud texture.

## What the compositor does

- The manifest at `assets/category-kit.js` declares each frame’s native pixels, category ID and geometry. It does not create separate corner emblems. R and Xross have 1,121 × 1,403 canvases; the other six use 1,122 × 1,402.
- The renderer derives the artwork window from the connected transparent interior, away from the outer border and below each frame’s upper ornaments. Small edge overlap lets the native translucent outline composite over the artwork. Isolated transparent decorations and outside corners are not filled.
- Each frame’s `nameplate.patch` covers only its baked placeholder. The production kit uses the original near-white plate color; HR also has a fitted underlay to restore the otherwise transparent silver plate, beneath its original ornament.
- `text.name.box` holds the centered single-line name. It automatically scales down to a minimum and then uses an ellipsis if needed. Neither the preview’s zoom nor its theme affects export.

## Replacing a frame

Use a WebP with a true alpha cutout. Match the original native dimensions or update the manifest. From `relisstudio/`, run `node tools/bundle-frames.cjs /path/to/assets` once to rebuild the local script wrappers. The source folder must contain `R.webp`, `HR.webp`, `SR.webp`, `SSR.webp`, `UR.webp`, `Pie.webp`, `Xcross.webp`, `Infinity.webp`, and `logo.webp`. No command is needed to use the finished editor.

Adjust `windowBottom`, the placeholder patch and the safe text box to match the replacement. If the new plate is already blank, configure a negligible patch in the flat plate area instead of removing meaningful pixels. Use a new template version if the identity or geometry contract changes, and keep the old release for its saved projects. Retest blank and populated names, transparent art, and export at native dimensions.
