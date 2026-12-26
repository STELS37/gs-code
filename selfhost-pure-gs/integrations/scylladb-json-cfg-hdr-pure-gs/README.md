# scylladb-json-cfg-hdr-pure-gs

Pure-GS zero-libc static ELF64 JSON configuration validator for **ScyllaDB** distributed NoSQL database.

## Allowlisted Top-Level Keys (12-bit power-of-2 mask)
`cluster_name`, `listen_address`, `rpc_address`, `seeds`, `native_transport_port`, `storage_port`, `ssl_storage_port`, `data_file_directories`, `commitlog_directory`, `saved_caches_directory`, `authenticator`, `authorizer`

## Validation Rules
- Strict RFC 8259 JSON root object syntax
- Duplicate top-level key rejection via staged pending slot (`582` -> `580`, 30-byte key buffer `540..569`, key length slot `530`)
- Trailing-comma rejection (`rc=6`)
- Control-byte and bare-CR rejection (`rc=7`)
- Unexpected token rejection (double comma, unquoted key, `rc=8`)
- Return codes: `0` valid, `1` empty, `2` non-object root, `3` syntax/truncation/trailing garbage, `4` unknown key, `5` duplicate key, `6` trailing comma, `7` control byte / bare CR, `8` unexpected token

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `scylladb_json_cfg_hdr_pure_gs_gate.elf` (`64218` bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Header magic: `0x5343594C` (`SCYL`), `44/44 PASS` (`VER=1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `1772c5e1fe58067b8853dd279f335d3674e4dead21e1f03771df990743adcee9`
