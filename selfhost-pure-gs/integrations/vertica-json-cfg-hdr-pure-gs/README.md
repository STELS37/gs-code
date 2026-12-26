# vertica-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 OpenText Vertica cloud OLAP JSON configuration validator.

- Magic: `0x56525443` (`VRTC`)
- Binary: `vertica_json_cfg_hdr_pure_gs_gate.elf` (55594 bytes, static zero-libc, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (header version `1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `21bd2de883b325a0db9b07e2598d248a30819081197d9bd585f4c3f24277583c`
- Build: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile vertica_json_cfg_hdr_pure_gs_gate.gs vertica_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`

## Allowlisted Top-Level Keys (12)

`host`, `port`, `database`, `user`, `password`, `tls_mode`, `connection_load_balance`, `backup_server_node`, `connection_timeout`, `read_timeout`, `region`, `cluster_name`

## Validation Rules

- Strict RFC 8259 JSON object syntax (root must be object, proper colon/comma/string/value structure, no trailing garbage)
- Duplicate top-level key rejection via staged pending bit slot (`582`) flushed into committed seen mask (`580`)
- Trailing-comma rejection
- Control-byte and bare-CR rejection
- 30-byte key buffer (`540..569`), key length slot (`530`), input length slot (`512`)
