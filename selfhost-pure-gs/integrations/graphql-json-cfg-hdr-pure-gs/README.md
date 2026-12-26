# graphql-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for GraphQL Config (`.graphqlrc.json`).

## Validation Rules
- Strict RFC 8259 JSON root object with `LF`/`CRLF`/space/tab whitespace handling.
- 12 allowlisted top-level keys: `schema`, `documents`, `extensions`, `projects`, `include`, `exclude`, `config`, `overwrite`, `generates`, `hooks`, `plugins`, `require`.
- Duplicate top-level key rejection via 12-bit seen mask (staged pending slot `572 -> 560`).
- Trailing-comma rejection (objects and arrays), unquoted-key rejection, and control-byte rejection.

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile graphql_json_cfg_hdr_pure_gs_gate.gs graphql_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `graphql_json_cfg_hdr_pure_gs_gate.elf` (57546 B, SHA-256 `155a189e9c563fc12bcf40df6e504735b8290926a657c26fcfa78a039b3db6d8`, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-test: `44/44 PASS` (22 valid + 22 invalid), magic `0x47514C52` (`GQLR`), version `1`.
- 2-run `env -i PATH=""` stdout parity SHA-256: `acd4c977831aeb83547857d7d583aab76ab4affd3013635193e0562e68b0394b`.
