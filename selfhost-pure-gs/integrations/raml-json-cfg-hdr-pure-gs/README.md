# raml-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for RAML API specification JSON root objects.

## Validation Rules
- Strict RFC 8259 JSON root object with `LF`/`CRLF`/space/tab whitespace handling.
- 12 allowlisted top-level keys: `title`, `version`, `baseUri`, `baseUriParameters`, `protocols`, `mediaType`, `schemas`, `types`, `traits`, `resourceTypes`, `securitySchemes`, `documentation`.
- Duplicate top-level key rejection via 12-bit seen mask (staged pending slot `572 -> 560`).
- Trailing-comma rejection (objects and arrays), unquoted-key rejection, and control-byte rejection.

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile raml_json_cfg_hdr_pure_gs_gate.gs raml_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `raml_json_cfg_hdr_pure_gs_gate.elf` (60586 B, SHA-256 `6bf4a99bb86d557922c65be454320b34d40b63b3d23d3dc5dbb02a2da3fc5a00`, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-test: `44/44 PASS` (22 valid + 22 invalid), magic `0x52414D4C` (`RAML`), version `1`.
- 2-run `env -i PATH=""` stdout parity SHA-256: `2a494fdc1661f74f69836e9f913b779bcd5fb6c96482f3ce96d3925a8f8c4112`.
