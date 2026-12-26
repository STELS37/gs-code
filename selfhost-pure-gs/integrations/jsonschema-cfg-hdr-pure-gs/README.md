# jsonschema-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for JSON Schema draft root objects.

## Validation Rules
- Strict RFC 8259 JSON root object with `LF`/`CRLF`/space/tab whitespace handling (comments rejected).
- 12 allowlisted top-level keys: `$schema`, `$id`, `title`, `description`, `type`, `properties`, `required`, `additionalProperties`, `definitions`, `$defs`, `items`, `patternProperties`.
- Duplicate top-level key rejection via 12-bit seen mask (staged pending slot `572 -> 560`).
- Trailing-comma rejection (objects and arrays), unquoted-key rejection, and control-byte rejection.

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile jsonschema_cfg_hdr_pure_gs_gate.gs jsonschema_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `jsonschema_cfg_hdr_pure_gs_gate.elf` (61322 B, SHA-256 `76180c5de1c100eb169b202525345cbf09781a726e8c42e91431ef6061cb87ff`, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-test: `44/44 PASS` (22 valid + 22 invalid), magic `0x4A534348` (`JSCH`), version `1`.
- 2-run `env -i PATH=""` stdout parity SHA-256: `29fc498dad9b1f3b4273f8203db42f5c552aa397ca8321fc162936c809dedf9e`.
