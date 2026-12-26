# spanner-json-cfg-hdr-pure-gs

Pure-GS zero-libc static ELF64 JSON configuration validator for **Google Cloud Spanner** database.

## Allowlisted Top-Level Keys (12-bit power-of-2 mask)
`instance`, `database`, `project`, `credentials_file`, `dialect`, `num_nodes`, `processing_units`, `edition`, `enable_query_stats`, `max_sessions`, `min_sessions`, `cluster_name`

## Validation Rules
- Strict RFC 8259 JSON root object syntax
- Duplicate top-level key rejection via staged pending slot (`582` -> `580`, 30-byte key buffer `540..569`, key length slot `530`)
- Trailing-comma rejection (`rc=6`)
- Control-byte and bare-CR rejection (`rc=7`)
- Unexpected token rejection (double comma, unquoted key, `rc=8`)
- Return codes: `0` valid, `1` empty, `2` non-object root, `3` syntax/truncation/trailing garbage, `4` unknown key, `5` duplicate key, `6` trailing comma, `7` control byte / bare CR, `8` unexpected token

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `spanner_json_cfg_hdr_pure_gs_gate.elf` (`54794` bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Header magic: `0x53504E52` (`SPNR`), `44/44 PASS` (`VER=1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `e83f070ffb9a3d65992533c0defc6cb79ed869b7dfdb328fa8e7c44274b66850`
