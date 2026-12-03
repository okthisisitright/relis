# Relis Studio design system

## Aesthetic direction

An editorial proofing table: warm carbon, fine measurement rules and copper registration marks make the artwork feel like a print under inspection. Paper uses the same geometry on an ivory proofing ground. This is an editor, not a dashboard or a landing page.

## Type, materials and layout

- **Studio Sans** (bundled Open Sans) for the interface and temporary card labels. Tight, 24–28 px headings; 12–14 px working text. **Studio Mono** (bundled Noto Mono) for dimensions, coordinates and identifiers only. Font files travel with the app.
- **Night** ground `#171614`, panel `#1d1b19`, ink `#f0e7d9`, muted `#c0b3a2`, copper `#e6935f`. **Paper** ground `#e7ded0`, panel `#f8f3eb`, ink `#322820`, muted `#625247`, copper `#973f22`. The CSS tokens are authoritative. Rarity and finish colors belong to the card content, not the UI accent system.
- The card proof takes the full left work area; the inspector has one plane and flush dividers. Use 5 px radii on controls, 2 px for registration marks/thumbnails, square layout panels, and a pill only for the switch. Use warm tinted shadow primarily to lift the card from the grid.
- Toolbar = identity, history and file actions. Inspector tabs = Design, Collection, Output. Preserve the large working preview on desktop. Stack the inspector below it on narrow widths. The checkerboard indicates transparency and is not rendered into PNGs.

## Interaction vocabulary

- Native HTML buttons, inputs, dialogs and keyboard tabs. SVG icons are consistent 24×24 line drawings, no icon fonts or remote assets. Show focus clearly. Keep primary touch controls at least 44 px where practical on narrow screens.
- One short, non-bouncy button press and switch movement. Artwork follows the pointer without lag from a scripted transition. The optional finish proof responds to the pointer; it becomes static when reduced motion is requested and is never baked into the PNG.
- Make files and state explicit: visible sample, empty art state, inline file and field failures, verification feedback, and separate actions for PNG and editable project. Surface change and view controls should not require leaving the proof.

## Visual authority

The initial generated proofing target was 1,536 × 1,024. Reuse its split, hierarchy, ruler strips, title treatment and quiet software controls, not its bitmap. Intentional differences: the actual placeholder is original vector art and a 1,500 × 2,100 frame; the real interface includes angle and text placement controls and four metadata-defined finishes. The Paper theme is a purposeful companion to Night, not an inverted title or card.

## Last updated

2026-12-03 — Initial offline editor, temporary proofing kit, Night and Paper themes.
