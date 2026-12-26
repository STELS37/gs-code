# remarkrc-json-cfg-hdr-pure-gs

Standalone Pure-GS zero-libc ELF64 validator for Remark `.remarkrc.json` Markdown processor configuration files.

## Validated Schema
- Strict root JSON object with `>= 1` key, balanced `{}`/`[]` (max depth 16), trailing-comma rejection, and control-byte (`< 0x20`) rejection.
- Allowlisted top-level keys (2-bit duplicate-key mask):
  - `plugins`: array of non-empty strings or `[name, bool|object]` tuples
  - `settings`: object with allowlisted keys (8-bit duplicate-key mask):
    - `bullet`: `"-"` | `"*"` | `"+"`
    - `emphasis`: `"_"` | `"*"`
    - `strong`: `"_"` | `"*"`
    - `listItemIndent`: `"one"` | `"tab"` | `"mixed"` | `"1"`
    - `rule`: `"-"` | `"*"` | `"_"`
    - `fences`, `commonmark`, `pedantic`: boolean

## Artifacts
- `remarkrc_json_cfg_hdr_pure_gs_gate.gs`: Pure-GS S1 source
- `remarkrc_json_cfg_hdr_pure_gs_gate.elf`: deterministic static zero-libc ELF64 binary (`87002` B, sha256 `bb85496197510c001bf314b2fbb117b25fb54da30f9fbf8288d6c5c9774bae04`, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS`: SHA-256 manifest for `README.md`, `remarkrc_json_cfg_hdr_pure_gs_gate.gs`, and `remarkrc_json_cfg_hdr_pure_gs_gate.elf`

## Self-Test
48 deterministic vectors (20 valid, 28 invalid) compiled via `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`.
