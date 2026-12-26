# exasol-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Exasol cloud OLAP JSON configuration validator.

- Magic: `0x4558534C` (`EXSL`)
- Binary: `exasol_json_cfg_hdr_pure_gs_gate.elf` (55386 bytes, static zero-libc, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (header version `1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `d8bf913bf3d85bf5565d895dfb274f887f511121c2f97bb45303ac8ec6a7623d`
- Build: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile exasol_json_cfg_hdr_pure_gs_gate.gs exasol_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`

## Allowlisted Top-Level Keys (12)

`dsn`, `user`, `password`, `schema`, `encryption`, `certificate_fingerprint`, `compression`, `fetch_dict`, `connection_timeout`, `socket_timeout`, `region`, `cluster_name`

## Validation Rules

- Strict RFC 8259 JSON object syntax (root must be object, proper colon/comma/string/value structure, no trailing garbage)
- Duplicate top-level key rejection via staged pending bit slot (`582`) flushed into committed seen mask (`580`)
- Trailing-comma rejection
- Control-byte and bare-CR rejection
- 30-byte key buffer (`540..569`), key length slot (`530`), input length slot (`512`)
