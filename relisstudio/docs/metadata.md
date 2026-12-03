# Relis PNG interchange format, version 1

This contract is for the future offline Relis Android importer. Relis Studio does not ship an Android application.

## PNG encoding

The source must be the original PNG bytes. Every Studio export has exactly one `iTXt` chunk with case-sensitive keyword `relis.card`. Studio writes it immediately before `IEND`, but readers must inspect all chunks, not assume a position. It is ancillary metadata: an ordinary PNG viewer decodes the card without needing the JSON.

Each chunk is `[length: UInt32 BE] [type: four ASCII bytes] [data: length bytes] [CRC: UInt32 BE]`. CRC-32/ISO-HDLC covers the four type bytes and data, not the length. The `iTXt` body is `relis.card`, NUL, compression flag `0`, method `0`, an empty NUL-terminated language tag, an empty NUL-terminated translated keyword, then UTF-8 JSON without a trailing NUL. See the [PNG specification](https://www.w3.org/TR/png-3/#11iTXt). The importer should not require a particular object key order.

## JSON fields

| Field | Type and rules |
| --- | --- |
| `format` | Required constant `relis.card`. |
| `schemaVersion` | Required integer `1`. |
| `id` | Required canonical lowercase RFC 4122/RFC 9562 UUID v4; stable across editing and repeated PNG exports of the same project. Generate a new ID for each distinct card. |
| `name` | Required nonblank string, up to 160 Unicode code points. |
| `description` | Optional nonblank string, up to 240 code points. |
| `rarity` | Required category identifier. The current frames use `r`, `hr`, `sr`, `ssr`, `ur`, `pie`, `xross`, and `infinity`. It identifies the whole frame, not a separately applied emblem. |
| `collection` | Required `{ "id": "…", "name": "…" }`. No collection entered: `{ "id": "unfiled", "name": "Unfiled" }`. |
| `subcollection` | Optional same structure, scoped under `collection.id`. Its ID alone is not globally unique. |
| `series`, `edition` | Optional nonblank strings, up to 100 code points each. |
| `tags` | Required array of up to 20 nonblank strings, up to 48 code points each. Studio trims and removes exact duplicate tags. |
| `templateVersion` | Required template revision ID, currently `relis-frames-1`. |
| `finish` | Required ID retained for schema compatibility. The current name-only editor writes `matte` (no additional effect). The supplied frame’s own printed colors and finish styling are unchanged. |
| `createdAt` | Required UTC ISO 8601 timestamp with milliseconds, e.g. `2026-12-03T03:17:42.119Z`. Kept stable across edits, not an export timestamp. |

Identifiers (other than UUIDs) must match `^[a-z0-9][a-z0-9._-]{0,95}$`; group names are nonblank strings up to 100 code points. Optional fields are omitted rather than set to null. Unknown additive fields in a supported version can be ignored or retained. The [JSON Schema](relis.card.v1.schema.json) captures the structural subset; readers should also check a real calendar timestamp and reject whitespace-only text.

The name-only Studio interface creates new cards with `Unfiled` collection and no tags. Schema version 1 still accepts optional descriptions, collections, and earlier category IDs; already exported PNGs remain verifiable. For editable `proof-1` drafts, use the previous Studio revision rather than silently remapping categories or discarding fields.

Studio derives an ID for a user-specified collection or subcollection by NFKC normalizing, trimming, collapsing ECMAScript whitespace runs to a single ASCII space, and applying locale-independent lowercase before UTF-8 encoding. Run FNV-1a 64-bit over the resulting bytes (offset `0xcbf29ce484222325`, XOR each byte then multiply by `0x100000001b3` modulo 2⁶⁴). Prefix 16 lowercase hex digits with `c-`. A spelling change can intentionally produce a new group; preserve display casing and Unicode separately. **The mobile app should use the supplied IDs, not regenerate them from display names.**

## Recommended mobile import behavior

1. Read through the original file via Android’s Storage Access Framework. Validate the signature, 31-bit chunk lengths, file bounds, CRCs, the leading `IHDR` and the terminal `IEND`. Enforce resource limits before allocation and image decoding. Reject missing or duplicate `relis.card` chunks as a Relis import; don’t silently guess identity from pixels or filename.
2. Parse the uncompressed UTF-8 JSON; reject a wrong format identifier, unsupported schema version, or malformed required fields. Decode the PNG and check the dimensions. If a share app or image editor stripped metadata, request the original export.
3. Index by card `id`. On duplicate ID, skip by default or offer an explicit replace action that retains the same identity; do not generate a fallback ID or infer an update from `createdAt`. Identical names with distinct IDs represent distinct cards.
4. Organize using `collection.id`, and `(collection.id, subcollection.id)` for subcollections. Keep display names with imported cards and use the stable IDs for lookup. Keep rarity and finish IDs even if a particular app build does not recognize them; render a fallback label/emblem or surface treatment. Unknown template revisions still import: the appearance is already composited.
5. Preserve original PNG bytes when storing or re-sharing if interchange matters. The metadata is not signed and is not proof of authorship, issuance, or authenticity.

## Editable project files

`.relis` is UTF-8 JSON, not an Android interchange format. `format: "relis.project"`, `projectVersion: 1`, and `templateVersion` are separate from the PNG schema. The file stores the same `id` and `createdAt`, input `fields`, `transform` (scale in percent, x/y native px, rotation in degrees), `typography` overrides, and `artwork` as `null` or `{name,data}` with an embedded PNG/JPEG/WebP data URL containing the original uploaded bytes. Complete valid drafts also include `metadata`, which is checked against the source fields on open. Unnamed or invalid-tag drafts omit that derived copy; the fields are preserved. Reopening requires the matching template revision and known rarity/finish IDs. Keep the old kit when moving to a new frame.
