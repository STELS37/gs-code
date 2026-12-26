# markdownlint-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 markdownlint `.markdownlint.json` configuration validator.

## Coverage
- Root JSON object validation (`>= 1` key, balanced `{}` / `[]`, depth `<= 16`, trailing-comma rejection, control-byte rejection).
- `"default"` boolean option (`true`/`false` only).
- Rule keys `MD001`..`MD056` and named rules (`line_length`, `line-length`, `indent`, `ul-indent`, `single-h1`, `first-line-h1`, `no-inline-html`) accepting boolean or rule-options object values.
- Rule-option bounds validation: `line_length` (`1..500` integer), `indent` (`1..16` integer).
- Rejects malformed JSON, empty root object, root array, unknown top-level keys, out-of-range rule IDs (`MD000`, `MD057`..`MD999`), duplicate top-level keys, invalid rule/option types, negative/out-of-range numeric options, nesting depth `> 16`, and control bytes.

## Artifacts
- `markdownlint_json_cfg_hdr_pure_gs_gate.gs` — pure-GS S1 source (strict linear `s:ints`, flat `iterate`, no bit-31 shifts)
- `markdownlint_json_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS` — checksums for `.gs`, `.elf`, and `README.md`

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/markdownlint-json-cfg-hdr-pure-gs/markdownlint_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/markdownlint-json-cfg-hdr-pure-gs/markdownlint_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
44/44 embedded self-test vectors (14 valid, 30 invalid), summary tag `"MDLT"` (`0x4D444C54`).
