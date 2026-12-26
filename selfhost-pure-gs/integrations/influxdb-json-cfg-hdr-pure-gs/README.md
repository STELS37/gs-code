# influxdb-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 InfluxDB time-series database JSON configuration validator.

- Magic: `0x494E464C` (`INFL`)
- Binary: `influxdb_json_cfg_hdr_pure_gs_gate.elf` (54538 bytes, static zero-libc, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (header version `1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `ee9d109d1500490f54e861271077670fe11f7c66773c4826d90a7fbdc4fff1e5`
- Build: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile influxdb_json_cfg_hdr_pure_gs_gate.gs influxdb_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`

## Allowlisted Top-Level Keys (12)

`url`, `org`, `bucket`, `token`, `precision`, `timeout_ms`, `batch_size`, `flush_interval_ms`, `retry_attempts`, `tls_skip_verify`, `gzip_enabled`, `cluster_name`

## Validation Rules

- Strict RFC 8259 JSON object syntax (root must be object, proper colon/comma/string/value structure, no trailing garbage)
- Duplicate top-level key rejection via staged pending bit slot (`582`) flushed into committed seen mask (`580`)
- Trailing-comma rejection
- Control-byte and bare-CR rejection
- 30-byte key buffer (`540..569`), key length slot (`530`), input length slot (`512`)
