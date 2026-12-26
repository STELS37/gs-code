# asyncapi-v3-spec-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for AsyncAPI 3.0 JSON specification
framing and required header objects.

## Validated Rules

- Balanced `{}`/`[]` JSON container framing (depth `<= 16`), quoted strings with valid escapes, no trailing commas or trailing tokens.
- Rejects control bytes `< 0x20` outside JSON whitespace (`\t`, `\n`, `\r`, space).
- Required top-level `"asyncapi"`: singleton string matching `"3.0.x"` (ASCII digit `x`).
- Required top-level `"info"`: singleton object containing required non-empty `"title"` and `"version"` strings.
- Optional top-level singletons: `"defaultContentType"` (string), `"channels"` (object), `"operations"` (object).

## Build & Verification

- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `asyncapi_v3_spec_hdr_pure_gs_gate.elf` (`` bytes, `sha256=`)
- Zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Self-tests: `44/44 PASS`, `magic=0x41415033` (`"AAP3"`)
- Runtime 2-run SHA-256 parity (`env -i PATH=""`): ``

## Region Output (`s[7936..7943]`)

| Slot | Field | Value |
|---|---|---|
| 7936 | `all_ok` | `1` |
| 7937 | `passed` | `44` |
| 7938 | `total` | `44` |
| 7939 | `failed` | `0` |
| 7940 | `first_fail` | `0` |
| 7941 | `ver` | `1` |
| 7942 | `det` | `1` |
| 7943 | `magic` | `0x41415033` |
