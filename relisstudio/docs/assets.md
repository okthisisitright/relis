# Replace the temporary kit

`assets/temporary-kit.js` is the only file containing the original temporary frame, emblems and sample art. It exports the editable manifest as `globalThis.RelisTemplate`. To preserve a working backup, create `assets/production-kit.js` with your own `globalThis.RelisTemplate = { … }`, and change the corresponding script tag in `index.html` to load it before `studio.js`. No renderer changes or build tools are needed.

## Embed your files for `file://`

Export the frame as a true transparent PNG at native output size. Its art window and any open corners should have alpha, not a drawn checkerboard. Export emblems separately with alpha (PNG or WebP). Assets must be embedded data URLs; drawing sibling `file://` image URLs onto Canvas is not origin-clean in common browsers. There are no fetches at runtime.

To turn an asset into a data URL once during integration, use `node tools/asset-url.cjs path/to/frame.png` and paste the printed value into the manifest. Optional WebP, JPEG, self-contained SVG, and WOFF/WOFF2/TTF/OTF fonts work the same way. SVGs must have explicit size and should not reference other files. The command is a developer convenience, not required to run Studio.

## Manifest fields

All renderer coordinates are native pixels measured from the top-left. A frame and optional raster mask must match the declared native dimensions (maximum 4,096 per axis).

| Setting | Meaning |
| --- | --- |
| `version`, `label`, `kitLabel` | Stable template revision ID, frame label and optional kit label. Use a new `version` if geometry, resolution or referenced IDs change; retain the old kit alongside old projects. |
| `width`, `height`, `frame` | Output dimensions and embedded frame image. Every rarity uses this single frame. |
| `artwork.bounds` | `{x, y, width, height}`. Defines the center and default aspect-preserving cover crop. |
| `artwork.path` | Optional SVG path string (`M … Z`) in native coordinates; defaults to the artwork bounds rectangle. `fillRule` may be `nonzero` or `evenodd`. |
| `artwork.alphaMask` | Optional embedded full-size PNG/WebP mask. Alpha limits the artwork, not the frame or emblem. Opaque black and opaque white both reveal artwork; zero alpha hides it. If supplied, path and alpha mask intersect. |
| `text.name`, `text.description` | Each defines `box`, `family` (CSS font list), `size`, `minSize`, `weight`, `align`, `lines`, `color` and optional `padding` and `lineHeight`. Use distinct safe boxes for name/subtitle and leave space for the emblem. The renderer wraps, shrinks, and only then applies an ellipsis if a visual line cannot fit. PNG metadata still contains the full text. |
| `text.mark` | Optional fixed imprint, e.g. a brand or template label; same type settings plus `value`. |
| `fonts` | Optional array of `{family, source, weight, style}` FontFace definitions (embedded font data URLs). Bundle appropriate font coverage for your target writing systems if consistent glyphs are required across OSes. |
| `emblem` | Native pixel box `{x,y,width,height}`. Each emblem is fitted inside it without distortion. |
| `rarities` | Array of `{id,name,order,emblem,defaultFinish}`. `order` sorts the picker; each `defaultFinish` must exist in `finishes`. Changing rarity follows the new default if the current finish is the old default; other finish choices are retained. |
| `finishes` | Array of `{id,name,description,palette}`. `palette` contains CSS colors for the optional pointer-driven proofing overlay, or `[]` for no overlay. The PNG contains only the finish ID, not the overlay. |
| `sample` | Optional embedded image and starting fields. Remove it in a production kit to start on a blank card. |

All identifiers use lowercase ASCII letters, digits, and internal `.`, `_`, `-`, up to 96 characters, starting with a letter or digit. Use existing rarity/finish IDs for the same semantic values. Names and ordering can change without affecting how the mobile app imports older cards.

## Replacement checklist

Open `index.html` with networking disabled. In the preview, move a contrasting artwork across every edge and inspect the fully transparent corners. Export every emblem against the same frame. Test an image with transparent pixels and a long, non-Latin name. Use **Verify PNG** to confirm the new template version and dimensions. Save a `.relis` project, close the browser, reopen the same kit and open the project file.
