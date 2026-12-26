# prometheus-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for generic Prometheus Exporter YAML configuration headers.

## Allowlisted Top-Level Keys (11)
- `web.listen-address`
- `web.telemetry-path`
- `web.config.file`
- `log.level`
- `log.format`
- `tls_config`
- `labels`
- `scrape_interval`
- `scrape_timeout`
- `metrics_path`
- `timeout`

Supports `#` comments, `LF`/`CRLF` line endings, duplicate top-level key rejection, and tab/control-byte rejection.

## Build & Verify
```sh
gs_driver_p3.elf --det-compile prometheus_exporter_yaml_cfg_hdr_pure_gs_gate.gs prometheus_exporter_yaml_cfg_hdr_pure_gs_gate.elf --geo 1024,0,0,0,0,0,0,0 --region-result
```

46/46 deterministic self-tests pass with 2-run `env -i PATH=""` parity.
