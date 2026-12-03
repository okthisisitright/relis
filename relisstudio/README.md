# Relis Studio

An offline desktop editor for making Relis collectible cards. The Studio opens in **Stormglass**, a cloud-blue workspace with a large card viewer. The header uses the supplied holographic Relis wordmark. **Paper** remains available from the theme switch.

## Make a card

1. [Download the repository ZIP](https://github.com/okthisisitright/relis/archive/refs/heads/main.zip), extract it, and double-click `relisstudio/index.html`. Keep the folder together. No installation, account, server or network is required.
2. Select **R, HR, SR, SSR, UR, Pie (π), Xross,** or **Infinity** under **Category**. This selects the entire supplied frame, including any artwork already built into its corners. There is no extra rarity emblem or finish layer.
3. Drop a PNG, JPEG or WebP into the preview, or click **Choose file**. Drag artwork inside the window or adjust Scale, X, Y and Angle. The category can be changed without discarding your artwork or name.
4. Enter **Card name**. Studio removes the template’s printed `[PLACEHOLDER]` and centers the name in that frame’s own plate. The full name is saved in metadata even if a particularly long name needs an ellipsis on the card.
5. **Export PNG** writes the selected frame’s native dimensions and embeds verified `relis.card` metadata, including the selected category. The clouds, checkerboard and guides never appear in the PNG.

**Output → Save project** writes an editable `.relis` file with the original artwork bytes, category, transform and card ID; **Open project** restores it. **Verify PNG** checks an existing image, without modifying it. **New card** creates a new identity and can carry the selected category. Only the theme preference may use browser storage; projects are not autosaved.

Artwork nudge: arrow keys with the canvas focused; Shift for ten pixels. Undo/redo: Ctrl/⌘+Z or Ctrl/⌘+Shift+Z. Open/save project: Ctrl/⌘+O or Ctrl/⌘+S. The previous [proof-kit revision](https://github.com/okthisisitright/relis/tree/2bf67904a9ac2e9e09e346cd8ba0bb5273b36c1b/relisstudio) remains available to open drafts created with that prototype.

[Frame geometry and asset replacement](docs/assets.md) · [PNG metadata contract](docs/metadata.md) · [Verification](docs/testing.md)
