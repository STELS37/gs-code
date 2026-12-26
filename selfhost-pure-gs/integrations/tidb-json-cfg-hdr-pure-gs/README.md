# tidb-json-cfg-hdr-pure-gs

Pure-GS zero-libc static ELF64 JSON configuration validator for **TiDB** distributed SQL database.

## Allowlisted Top-Level Keys (12-bit power-of-2 mask)
`host`, `port`, `status_port`, `store`, `path`, `advertise_address`, `lease`, `log_level`, `oom_action`, `token_limit`, `enable_telemetry`, `cluster_name`

## Validation Rules
- Strict RFC 8259 JSON root object syntax
- Duplicate top-level key rejection via staged pending slot (`582` -> `580`, 30-byte key buffer `540..569`, key length slot `530`)
- Trailing-comma rejection (`rc=6`)
- Control-byte and bare-CR rejection (`rc=7`)
- Unexpected token rejection (double comma, unquoted key, `rc=8`)
- Return codes: `0` valid, `1` empty, `2` non-object root, `3` syntax/truncation/trailing garbage, `4` unknown key, `5` duplicate key, `6` trailing comma, `7` control byte / bare CR, `8` unexpected token

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `tidb_json_cfg_hdr_pure_gs_gate.elf` (`50138` bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Header magic: `0x54494442` (`TIDB`), `44/44 PASS` (`VER=1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `25c19e3132cf82c82ca582f03b41c1e1f7a2ec377895e6dfa930d28bc438c69a`
