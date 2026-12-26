# htmlhint-json-cfg-hdr-pure-gs

Standalone Pure-GS zero-libc ELF64 validator for HTMLHint `.htmlhintrc` JSON configuration files (pivoted from existing `cspell-json-cfg-hdr-pure-gs/`, `textlintrc-json-cfg-hdr-pure-gs/`, and `depcheck-json-cfg-hdr-pure-gs/`).

## Validated Schema
- Strict root JSON object with at least 1 key, trailing-comma rejection, malformed/unclosed JSON rejection, and control-byte (`< 0x20`) rejection.
- Allowlisted top-level keys with 12-bit duplicate-key mask:
  - `tagname-lowercase`, `attr-lowercase`, `attr-value-double-quotes`, `attr-value-not-empty`, `attr-no-duplication`, `doctype-first`, `tag-pair`, `spec-char-escape`, `id-unique`, `src-not-empty`, `title-require`: boolean
  - `id-class-value`: enum string (`underline` | `dash` | `hump`)

## Artifacts
- `htmlhint_json_cfg_hdr_pure_gs_gate.gs`: Pure-GS S1 source (55,868 B)
- `htmlhint_json_cfg_hdr_pure_gs_gate.elf`: deterministic static zero-libc ELF64 binary (72,394 B, sha256 `18541589ce33a2c791edafcc66b70966755f043a6c8b531acd3d98e9896dda9b`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`)
- `SHA256SUMS`: SHA-256 manifest for `README.md`, `htmlhint_json_cfg_hdr_pure_gs_gate.gs`, and `htmlhint_json_cfg_hdr_pure_gs_gate.elf`

## Self-Test
48 deterministic vectors (20 valid, 28 invalid) compiled with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`.
