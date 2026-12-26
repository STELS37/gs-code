# renovate-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Renovate Bot `renovate.json` configuration validator.

## Coverage
- Root JSON object validation (`>= 1` key, balanced `{}` / `[]`, depth `<= 16`, trailing-comma rejection, control-byte rejection).
- Allowed top-level keys (with duplicate-key rejection):
  - `"$schema"` — string starting with `"https://"` (non-empty host/path)
  - `"extends"` — array of non-empty strings
  - `"automerge"` — boolean
  - `"prHourlyLimit"` — integer `0..100`
  - `"prConcurrentLimit"` — integer `0..100`
  - `"labels"` — array of non-empty strings
  - `"assignees"` — array of non-empty strings
  - `"packageRules"` — array of objects (nested JSON allowed up to depth `16`)
- Rejects malformed JSON, empty root object, root array, unknown top-level keys, non-HTTPS `"$schema"`, negative/float/out-of-range limits, non-string/empty elements in string arrays, non-object elements in `"packageRules"`, duplicate top-level keys, and control bytes.

## Artifacts
- `renovate_json_cfg_hdr_pure_gs_gate.gs` — pure-GS S1 source (strict linear `s:ints`, single flat `iterate`, no bit-31 shifts)
- `renovate_json_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS` — checksums for `.gs`, `.elf`, and `README.md`

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/renovate-json-cfg-hdr-pure-gs/renovate_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/renovate-json-cfg-hdr-pure-gs/renovate_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
44/44 embedded self-test vectors (14 valid, 30 invalid), summary tag `"RNVT"` (`0x524E5654`).
