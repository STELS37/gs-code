# stylelint-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Stylelint `.stylelintrc.json` configuration validator.

## Coverage
- Root JSON object validation (`>= 1` key, balanced `{}` / `[]`, depth `<= 16`, trailing-comma rejection, control-byte rejection).
- Allowed top-level keys (with duplicate-key rejection):
  - `"extends"` — non-empty string or array of non-empty strings
  - `"plugins"` — array of non-empty strings
  - `"rules"` — JSON object mapping rule names to balanced rule configurations
  - `"ignoreFiles"` — non-empty string or array of non-empty strings
  - `"customSyntax"` — non-empty string
- Rejects malformed JSON, empty root object, root array, unknown/duplicate top-level keys, wrong value types, empty strings, nesting depth `> 16`, and control bytes.

## Artifacts
- `stylelint_json_cfg_hdr_pure_gs_gate.gs` — pure-GS S1 source (strict linear `s:ints`, flat `iterate`, no bit-31 shifts)
- `stylelint_json_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS` — checksums for `.gs`, `.elf`, and `README.md`

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/stylelint-json-cfg-hdr-pure-gs/stylelint_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/stylelint-json-cfg-hdr-pure-gs/stylelint_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
44/44 embedded self-test vectors (14 valid, 30 invalid), summary tag `"STYL"` (`0x5354594C`).
