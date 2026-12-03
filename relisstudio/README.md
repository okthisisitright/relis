# Relis Studio

Relis Studio is an offline desktop browser editor for Relis collectible cards. The temporary proofing kit has one universal frame, seven rarity emblems, four surface finishes and one editable sample card. The Android app is out of scope; the [PNG contract](docs/metadata.md) is ready for its importer.

## Open the editor

1. Download the repository ([ZIP](https://github.com/okthisisitright/relis/archive/refs/heads/main.zip)) and extract it. Keep the files in `relisstudio/` together.
2. Double-click `relisstudio/index.html`. Start with a current desktop browser such as Chrome or Edge. No server, installation, account or internet connection is needed.
3. Replace the sample artwork or choose **New card**. Pick or drop a PNG, JPEG or WebP (up to 32 MiB and 50 megapixels). Drag inside the art window to reposition it, or use the Scale, X, Y and Angle controls. With the canvas focused, the arrow keys nudge by one native pixel (Shift for ten).
4. Enter a name and optional subtitle. Choose a rarity and finish. Use **Collection** to enter custom collection and subcollection names, series, edition and comma-separated tags. **Text placement** lets you override alignment, size and offsets within the template’s safe areas.
5. Click **Export PNG**. The editor renders at native size (1,500 × 2,100 for the temporary kit) and validates the metadata and decoded image before downloading. A transparent window or artwork gaps remain transparent. Guides, editor themes and finish preview never change the exported pixels.

The **Night / Paper** button switches themes. Preview zoom is relative to Fit and does not alter output dimensions. **Reset position** returns artwork to centered cover scale with no rotation. **Reset composition** clears the draft to template defaults without changing its ID; Undo can restore it.

## Projects and repeated creation

- **Output → Save project** exports a `.relis` file with the original uploaded artwork bytes, fields, transforms and card identity. It also saves unnamed drafts. **Open project** loads it without a database. Keep the project file if you want to edit the card again; the flattened PNG cannot restore its layers.
- **New card** starts a distinct card with a fresh ID and timestamp. With **Keep collection, rarity, finish and text layout** checked, it retains filing fields (including tags), rarity, finish and text layout, while clearing artwork, name, subtitle and art transform. Turn it off for a clean draft.
- **Undo/Redo** supports up to 40 operations, including artwork changes, project opens, resets and card creation. The oldest edits can roll off sooner when working with many large images. Keyboard shortcuts: `Ctrl/⌘+Z`, `Ctrl/⌘+Shift+Z` (or `Ctrl/⌘+Y`), `Ctrl/⌘+O` to open, and `Ctrl/⌘+S` to save the project. The editor does not autosave; only the optional theme preference may use browser storage.
- **Output → Verify PNG** opens an existing PNG and checks checksums, Relis metadata and image decoding. Verification does not modify the file.

## Customize or verify

- [Replace the temporary frame and emblems](docs/assets.md)
- [Metadata schema and future Android import behavior](docs/metadata.md)
- [Machine-readable JSON schema](docs/relis.card.v1.schema.json)
- [Design system](DESIGN.md) · [Developer verification](docs/testing.md) · [Font notices](assets/FONT-NOTICES.md)
