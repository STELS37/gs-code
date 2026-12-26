# databricks-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Databricks SQL / Lakehouse cloud OLAP JSON configuration validator.

- Magic: `0x4442524B` (`DBRK`)
- Binary: `databricks_json_cfg_hdr_pure_gs_gate.elf` (57322 bytes, static zero-libc, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (header version `1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `4756cf6376fb93894c3c52c4ca280c23179b718c736c3f95f7110f5bd6b8a68d`
- Build: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile databricks_json_cfg_hdr_pure_gs_gate.gs databricks_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`

## Allowlisted Top-Level Keys (12)

`server_hostname`, `http_path`, `access_token`, `catalog`, `schema`, `warehouse_id`, `auth_type`, `timeout_ms`, `max_retries`, `ssl_verify`, `region`, `cluster_name`

## Validation Rules

- Strict RFC 8259 JSON object syntax (root must be object, proper colon/comma/string/value structure, no trailing garbage)
- Duplicate top-level key rejection via staged pending bit slot (`582`) flushed into committed seen mask (`580`)
- Trailing-comma rejection
- Control-byte and bare-CR rejection
- 30-byte key buffer (`540..569`), key length slot (`530`), input length slot (`512`)
