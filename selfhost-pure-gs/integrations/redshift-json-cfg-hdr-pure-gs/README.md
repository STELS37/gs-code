# redshift-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Amazon Redshift cloud data warehouse JSON configuration validator.

- Magic: `0x52534654` (`RSFT`)
- Binary: `redshift_json_cfg_hdr_pure_gs_gate.elf` (54858 bytes, static zero-libc, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (header version `1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `4293db919dde58daf66be945ca8324f914e9638a0c7389691db4db97c339f885`
- Build: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile redshift_json_cfg_hdr_pure_gs_gate.gs redshift_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`

## Allowlisted Top-Level Keys (12)

`host`, `port`, `database`, `user`, `password`, `ssl_mode`, `iam_role`, `cluster_id`, `workgroup_name`, `connect_timeout`, `query_timeout`, `region`

## Validation Rules

- Strict RFC 8259 JSON object syntax (root must be object, proper colon/comma/string/value structure, no trailing garbage)
- Duplicate top-level key rejection via staged pending bit slot (`582`) flushed into committed seen mask (`580`)
- Trailing-comma rejection
- Control-byte and bare-CR rejection
- 30-byte key buffer (`540..569`), key length slot (`530`), input length slot (`512`)
