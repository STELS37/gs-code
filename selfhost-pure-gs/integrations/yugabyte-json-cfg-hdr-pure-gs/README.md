# yugabyte-json-cfg-hdr-pure-gs

Pure-GS zero-libc static ELF64 JSON configuration validator for **YugabyteDB** distributed SQL database.

## Allowlisted Top-Level Keys (12-bit power-of-2 mask)
`rpc_bind_addresses`, `server_broadcast_addresses`, `tserver_master_addrs`, `fs_data_dirs`, `pgsql_proxy_bind_address`, `cql_proxy_bind_address`, `placement_cloud`, `placement_region`, `placement_zone`, `replication_factor`, `enable_ysql`, `cluster_name`

## Validation Rules
- Strict RFC 8259 JSON root object syntax
- Duplicate top-level key rejection via staged pending slot (`582` -> `580`, 30-byte key buffer `540..569`, key length slot `530`)
- Trailing-comma rejection (`rc=6`)
- Control-byte and bare-CR rejection (`rc=7`)
- Unexpected token rejection (double comma, unquoted key, `rc=8`)
- Return codes: `0` valid, `1` empty, `2` non-object root, `3` syntax/truncation/trailing garbage, `4` unknown key, `5` duplicate key, `6` trailing comma, `7` control byte / bare CR, `8` unexpected token

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `yugabyte_json_cfg_hdr_pure_gs_gate.elf` (`66234` bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Header magic: `0x59424442` (`YBDB`), `44/44 PASS` (`VER=1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `5c4f57e3d1be3e9d041899e187da6899d1c6eec36178a1bc0f44f50c25fe3483`
