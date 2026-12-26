# vale-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Vale prose linter JSON configuration (`.vale.json`).

## Validation Rules
- Strict RFC 8259 JSON root object with `LF`/`CRLF`/space/tab whitespace handling.
- 12 allowlisted top-level keys: `$schema`, `StylesPath`, `MinAlertLevel`, `Packages`, `Vocab`, `IgnoredScopes`, `SkippedScopes`, `IgnoredClasses`, `Formats`, `TokenIgnores`, `BlockIgnores`, `BasedOnStyles`.
- Duplicate top-level key rejection via 12-bit seen mask (staged pending slot `572 -> 560`).
- Trailing-comma rejection (objects and arrays), unquoted-key rejection, and control-byte rejection.

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile vale_json_cfg_hdr_pure_gs_gate.gs vale_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `vale_json_cfg_hdr_pure_gs_gate.elf` (63642 B, SHA-256 `11e5a5b9fde65b7cb77933a059fcd3245d35dfe2fac0ad09dac1c20af0128a87`, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-test: `44/44 PASS` (22 valid + 22 invalid), magic `0x56414C45` (`VALE`), version `1`.
- 2-run `env -i PATH=""` stdout parity SHA-256: `3e783d020c03936202e2c6c04378ef89111a98e64b6fc60133a0c7cf9425cc91`.
