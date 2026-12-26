# cassandra-json-cfg-hdr-pure-gs

Pure-GS zero-libc static ELF64 JSON configuration validator for **Apache Cassandra** distributed NoSQL database.

## Allowlisted Top-Level Keys (12-bit power-of-2 mask)
`cluster_name`, `num_tokens`, `listen_address`, `rpc_address`, `seed_provider`, `storage_port`, `native_transport_port`, `data_file_directories`, `commitlog_directory`, `saved_caches_directory`, `endpoint_snitch`, `authenticator`

## Validation Rules
- Strict RFC 8259 JSON root object syntax
- Duplicate top-level key rejection via staged pending slot (`582` -> `580`, 30-byte key buffer `540..569`, key length slot `530`)
- Trailing-comma rejection (`rc=6`)
- Control-byte and bare-CR rejection (`rc=7`)
- Unexpected token rejection (double comma, unquoted key, `rc=8`)
- Return codes: `0` valid, `1` empty, `2` non-object root, `3` syntax/truncation/trailing garbage, `4` unknown key, `5` duplicate key, `6` trailing comma, `7` control byte / bare CR, `8` unexpected token

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `cassandra_json_cfg_hdr_pure_gs_gate.elf` (`62490` bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Header magic: `0x43415353` (`CASS`), `44/44 PASS` (`VER=1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `ae2d41b51639aeff3d4e34dfeea58287fa0cd6aa101b41215a3db058b5995aaa`
