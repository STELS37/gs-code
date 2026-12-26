# svgo-config-json-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for SVGO JSON configuration files (`svgo.config.json` / strict RFC 8259 JSON object).

## Rules Verified

- Strict RFC 8259 root JSON object with trailing-garbage rejection and control-byte rejection (`< 0x20`).
- Allowlisted top-level keys only (5-bit duplicate-key mask):
  - `multipass`: boolean (`true` / `false`)
  - `floatPrecision`: number in `[0, 10]` (optional fractional digits, no leading zero, no negative)
  - `datauri`: enum string (`"base64"`, `"enc"`, `"unenc"`)
  - `js2svg`: nested JSON object (`{...}`)
  - `plugins`: nested JSON array (`[...]`)
- No trailing commas in top-level or nested objects/arrays.
- Strict JSON string escape sequences (`\"`, `\\`, `\/`, `\b`, `\f`, `\n`, `\r`, `\t`, `\uXXXX`).
- Unclosed braces, brackets, and strings rejected; empty, whitespace-only, and oversized (`> 256` bytes) inputs rejected.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/svgo-config-json-hdr-pure-gs/svgo_config_json_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/svgo-config-json-hdr-pure-gs/svgo_config_json_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `0x5356474F` (`"SVGO"`)
- Output slots: `s[0]=MAGIC`, `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL`, `s[4]=ALL_OK`, `s[100+i]=vec_ok`
- Self-test: `48/48 PASS` (`18` valid, `30` invalid)
- Binary: `278,986` bytes, `DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- 2-run SHA-256 parity under `env -i PATH=""`: `c6b8aadbf6b8f5dd04988a0b2d5d1062c860f2f986897b86891407aa66655e5f`
