# GS-CODE Legacy Convergence — Batch 4

Standalone zero-libc deterministic ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b4/`, linked against `selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s`.

## Binaries (`3` ELFs, `36,040 B`)

| Binary | Replaces | Size (B) | SHA-256 | CLI |
| --- | --- | ---: | --- | --- |
| `bin/gs_compression_targets.elf` | `src/stdlib/compression-targets.mjs` | `11,992` | `399ab7542abf70f820cff47a9da792803df844cb6bcc916eef533080b9493bb6` | `<modules\|domains\|targets\|deps <source>>` |
| `bin/gs_png_decode_targets.elf` | `src/stdlib/png-decode-targets.mjs` | `11,920` | `da6a80dc0c45e0c83798bc9fecbce09400d987e29ade0e56395b6197b05adee8` | `<modules\|domains\|targets\|record-entries>` |
| `bin/gs_raster_image_targets.elf` | `src/stdlib/raster-image-targets.mjs` | `12,128` | `7ed09a2997d39d66e6aac849cd5fa619f6125cba99825197cfc72dfc03f5130b` | `<modules\|domains\|targets\|record-entries>` |

## Verification

- Determinism: `DET=true` (double-assemble/link identical hashes)
- Static zero-libc: `INTERP=0 DYN_SEC=0 NEEDED=0` on all 3 ELFs
- Empty environment execution: `env -i PATH=""`
- Differential parity vs live Node ESM imports + fail-closed negative tests (`rc=2` bad usage/extra args, `rc=1` unknown module): `GS_LC_B4_PARITY=34/34 FAIL=0 p50=0.291ms`
- Checksums: `SHA256SUMS 3/3 OK`
- Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
- Cumulative B1–B4: `12` ELFs, `145,592 B`, `156/156` combined parity
