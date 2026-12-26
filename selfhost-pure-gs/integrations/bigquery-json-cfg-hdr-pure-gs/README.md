# bigquery-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Google BigQuery cloud OLAP database JSON configuration validator.

- Magic: `0x42515259` (`BQRY`)
- Binary: `bigquery_json_cfg_hdr_pure_gs_gate.elf` (58362 bytes, static zero-libc, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (header version `1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `f61ee336c68b6eb993ef88ca516ccf85a178f08de108648ab2a42c9cf467612f`
- Build: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile bigquery_json_cfg_hdr_pure_gs_gate.gs bigquery_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`

## Allowlisted Top-Level Keys (12)

`project_id`, `dataset`, `location`, `table`, `credentials_path`, `timeout_ms`, `max_results`, `use_legacy_sql`, `maximum_bytes_billed`, `job_timeout_ms`, `region`, `cluster_name`

## Validation Rules

- Strict RFC 8259 JSON object syntax (root must be object, proper colon/comma/string/value structure, no trailing garbage)
- Duplicate top-level key rejection via staged pending bit slot (`582`) flushed into committed seen mask (`580`)
- Trailing-comma rejection
- Control-byte and bare-CR rejection
- 30-byte key buffer (`540..569`), key length slot (`530`), input length slot (`512`)
