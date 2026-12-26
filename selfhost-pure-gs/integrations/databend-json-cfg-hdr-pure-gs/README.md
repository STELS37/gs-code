# databend-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Databend cloud OLAP data warehouse JSON configuration validator.

- Magic: `0x44424E44` (`DBND`)
- Binary: `databend_json_cfg_hdr_pure_gs_gate.elf` (53050 bytes, static zero-libc, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (header version `1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `82e825549241294f88ca92fe238df291f2313e57de907539aedb4de4981aa3be`
- Build: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile databend_json_cfg_hdr_pure_gs_gate.gs databend_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`

## Allowlisted Top-Level Keys (12)

`host`, `port`, `database`, `user`, `password`, `ssl_mode`, `warehouse`, `query_timeout_ms`, `max_connections`, `compression`, `region`, `cluster_name`

## Validation Rules

- Strict RFC 8259 JSON object syntax (root must be object, proper colon/comma/string/value structure, no trailing garbage)
- Duplicate top-level key rejection via staged pending bit slot (`582`) flushed into committed seen mask (`580`)
- Trailing-comma rejection
- Control-byte and bare-CR rejection
- 30-byte key buffer (`540..569`), key length slot (`530`), input length slot (`512`)
