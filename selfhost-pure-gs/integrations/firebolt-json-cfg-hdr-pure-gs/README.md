# firebolt-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Firebolt cloud OLAP database JSON configuration validator.

- Magic: `0x46424C54` (`FBLT`)
- Binary: `firebolt_json_cfg_hdr_pure_gs_gate.elf` (58426 bytes, static zero-libc, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (header version `1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `14125d989c238dcd3425ebda4f7470929fb9b98d2f483c8624b5a2ea6197f4fb`
- Build: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile firebolt_json_cfg_hdr_pure_gs_gate.gs firebolt_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`

## Allowlisted Top-Level Keys (12)

`account_name`, `engine_name`, `database`, `client_id`, `client_secret`, `timeout_ms`, `max_retries`, `query_timeout`, `ssl_verify`, `region`, `cluster_name`, `label`

## Validation Rules

- Strict RFC 8259 JSON object syntax (root must be object, proper colon/comma/string/value structure, no trailing garbage)
- Duplicate top-level key rejection via staged pending bit slot (`582`) flushed into committed seen mask (`580`)
- Trailing-comma rejection
- Control-byte and bare-CR rejection
- 30-byte key buffer (`540..569`), key length slot (`530`), input length slot (`512`)
