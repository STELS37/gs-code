# neon-json-cfg-hdr-pure-gs

Pure-GS zero-libc static ELF64 JSON configuration validator for **Neon** serverless Postgres.

## Allowlisted Top-Level Keys (12-bit power-of-2 mask)
`project_id`, `branch_id`, `endpoint_id`, `database`, `role`, `region`, `host`, `port`, `ssl_mode`, `pooler_enabled`, `connect_timeout`, `cluster_name`

## Validation Rules
- Strict RFC 8259 JSON root object syntax
- Duplicate top-level key rejection via staged pending slot (`582` -> `580`, 30-byte key buffer `540..569`, key length slot `530`)
- Trailing-comma rejection (`rc=6`)
- Control-byte and bare-CR rejection (`rc=7`)
- Unexpected token rejection (double comma, unquoted key, `rc=8`)
- Return codes: `0` valid, `1` empty, `2` non-object root, `3` syntax/truncation/trailing garbage, `4` unknown key, `5` duplicate key, `6` trailing comma, `7` control byte / bare CR, `8` unexpected token

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `neon_json_cfg_hdr_pure_gs_gate.elf` (`53002` bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Header magic: `0x4E454F4E` (`NEON`), `44/44 PASS` (`VER=1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `415da7c117a0fa8607bbe2210fc2f95248518feedb89124a21ede091633287b7`
