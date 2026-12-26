# commitlint-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 commitlint `.commitlintrc.json` configuration validator.

## Coverage
- Root JSON object validation (`>= 1` key, balanced `{}` / `[]`, depth `<= 16`, trailing-comma rejection, control-byte rejection).
- Allowed top-level keys (with duplicate-key rejection):
  - `"extends"` — non-empty string or array of non-empty strings
  - `"parserPreset"` — non-empty string
  - `"formatter"` — non-empty string
  - `"rules"` — object mapping rule names to `[level, applicability(, value)]` tuples (`level` in `{0, 1, 2}`, `applicability` in `{"always", "never"}`)
  - `"ignores"` — array of non-empty strings
  - `"defaultIgnores"` — boolean
- Rejects malformed JSON, empty root object, root array, unknown/duplicate top-level keys, invalid rule tuple shape/level/applicability, wrong value types, empty strings, nesting depth `> 16`, and control bytes.

## Artifacts
- `commitlint_json_cfg_hdr_pure_gs_gate.gs` — pure-GS S1 source (strict linear `s:ints`, flat `iterate`, no bit-31 shifts)
- `commitlint_json_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS` — checksums for `.gs`, `.elf`, and `README.md`

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/commitlint-json-cfg-hdr-pure-gs/commitlint_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/commitlint-json-cfg-hdr-pure-gs/commitlint_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
44/44 embedded self-test vectors (14 valid, 30 invalid), summary tag `"CMLT"` (`0x434D4C54`).
