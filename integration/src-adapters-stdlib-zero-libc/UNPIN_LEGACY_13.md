# Unpin Plan: 13 `scripts/legacy-archive/generated/*.mjs` Files

As of `2026-12-25`, all 91 files in `scripts/legacy-archive/` are referenced across the repository (`DEAD_COUNT=0`).
Exactly **13** files in `scripts/legacy-archive/generated/` have zero `.mjs`/`.js`/`.ts`/`.sh`/`.py`/`.gs` callers and remain pinned **solely** by:
- `src/selfhost/stdlib-targets-manifest.json` (owned by sibling `src/selfhost/`)
- `integration/src-adapters-stdlib-zero-libc/stdlib_targets_gate.c` (lines 138–167)

## The 13 Pinned Files

| File | `stdlib_targets_gate.c` Line | Target Group | GS Entry |
| --- | ---: | --- | --- |
| `scripts/legacy-archive/generated/native-compression-linux.mjs` | 138 | `compression-targets` | `stdlib/compression.gs:compression_transform` |
| `scripts/legacy-archive/generated/native-png-decode.mjs` | 142 | `png-decode-targets` | `stdlib/png-decode.gs:pngd_inspect` |
| `scripts/legacy-archive/generated/native-png-inspect-linux.mjs` | 144 | `png-decode-targets` | `stdlib/png-decode.gs:pngd_inspect` |
| `scripts/legacy-archive/generated/native-png-extract-linux.mjs` | 146 | `png-decode-targets` | `stdlib/png-decode.gs:pngd_extract` |
| `scripts/legacy-archive/generated/native-png-plan-linux.mjs` | 148 | `png-decode-targets` | `stdlib/png-decode.gs:pngd_plan` |
| `scripts/legacy-archive/generated/native-png-finish-linux.mjs` | 150 | `png-decode-targets` | `stdlib/png-decode.gs:pngd_finish` |
| `scripts/legacy-archive/generated/native-image-transform-linux.mjs` | 154 | `raster-image-targets` | `stdlib/raster-image.gs:image_transform` |
| `scripts/legacy-archive/generated/native-image-resize-linux.mjs` | 156 | `raster-image-targets` | `stdlib/raster-image.gs:image_resize` |
| `scripts/legacy-archive/generated/native-image-composite-linux.mjs` | 158 | `raster-image-targets` | `stdlib/raster-image.gs:image_composite` |
| `scripts/legacy-archive/generated/native-wire-linux.mjs` | 161 | `wire-targets` | `stdlib/wire.gs:wire_transform` |
| `scripts/legacy-archive/generated/native-http-request-linux.mjs` | 163 | `wire-targets` | `stdlib/http.gs:http_request` |
| `scripts/legacy-archive/generated/native-http-feed-linux.mjs` | 165 | `wire-targets` | `stdlib/http.gs:http_feed` |
| `scripts/legacy-archive/generated/native-http-body-linux.mjs` | 167 | `wire-targets` | `stdlib/http.gs:http_body` |

Note: `native-png.mjs` (line 136), `native-png-linux.mjs` (line 140), and `native-raster-image.mjs` (line 152) are in the same table; verify code callers before retiring those 3.

## 1-Step Unpin & Retire Sequence (Once `src/selfhost/` Unpins Them)

1. Retarget `output` entries in `src/selfhost/stdlib-targets-manifest.json` (e.g. `native-png-decode.mjs` line 734) and matching table rows in `integration/src-adapters-stdlib-zero-libc/stdlib_targets_gate.c` (lines 138–167) to their pure-GS ELF64 outputs (or remove the legacy `.mjs` pin rows).
2. Rebuild and verify `stdlib_targets_gate.elf` + `./integration/src-adapters-stdlib-zero-libc/verify_gate.sh`.
3. Remove the 13 unpinned files atomically under `flock -x .git/gs-land.lock`:

```sh
git rm -- \
  scripts/legacy-archive/generated/native-compression-linux.mjs \
  scripts/legacy-archive/generated/native-png-decode.mjs \
  scripts/legacy-archive/generated/native-png-inspect-linux.mjs \
  scripts/legacy-archive/generated/native-png-extract-linux.mjs \
  scripts/legacy-archive/generated/native-png-plan-linux.mjs \
  scripts/legacy-archive/generated/native-png-finish-linux.mjs \
  scripts/legacy-archive/generated/native-image-transform-linux.mjs \
  scripts/legacy-archive/generated/native-image-resize-linux.mjs \
  scripts/legacy-archive/generated/native-image-composite-linux.mjs \
  scripts/legacy-archive/generated/native-wire-linux.mjs \
  scripts/legacy-archive/generated/native-http-request-linux.mjs \
  scripts/legacy-archive/generated/native-http-feed-linux.mjs \
  scripts/legacy-archive/generated/native-http-body-linux.mjs
```
