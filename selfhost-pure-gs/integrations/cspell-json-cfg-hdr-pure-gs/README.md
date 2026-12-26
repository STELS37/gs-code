# cspell-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 CSpell `cspell.json` spell-checker configuration validator.

## Coverage
- Root JSON object validation (`>= 1` key, balanced `{}` / `[]`, depth `<= 16`, trailing-comma rejection, control-byte rejection).
- Allowed top-level keys (with duplicate-key rejection):
  - `"version"` — exact string `"0.2"`
  - `"language"` — non-empty string
  - `"words"` — array of non-empty strings
  - `"ignoreWords"` — array of non-empty strings
  - `"ignorePaths"` — array of non-empty strings
  - `"dictionaries"` — array of non-empty strings
  - `"enabled"` — boolean
  - `"allowCompoundWords"` — boolean
  - `"caseSensitive"` — boolean
- Rejects malformed JSON, empty root object, root array, unknown/duplicate top-level keys, wrong `"version"`, wrong value types, empty strings, nested containers inside string arrays, and control bytes.

## Artifacts
- `cspell_json_cfg_hdr_pure_gs_gate.gs` — pure-GS S1 source (strict linear `s:ints`, flat `iterate`, no bit-31 shifts)
- `cspell_json_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS` — checksums for `.gs`, `.elf`, and `README.md`

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cspell-json-cfg-hdr-pure-gs/cspell_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cspell-json-cfg-hdr-pure-gs/cspell_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
44/44 embedded self-test vectors (14 valid, 30 invalid), summary tag `"CSPL"` (`0x4353504C`).
