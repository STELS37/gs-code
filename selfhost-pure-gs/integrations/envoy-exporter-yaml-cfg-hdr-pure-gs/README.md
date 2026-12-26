# envoy-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Prometheus Envoy Exporter YAML configuration headers.

## Allowlisted Top-Level Keys (11)
- `envoy.admin-url`
- `envoy.timeout`
- `envoy.tls-skip-verify`
- `web.listen-address`
- `web.telemetry-path`
- `log.level`
- `log.format`
- `tls_config`
- `labels`
- `scrape_interval`
- `timeout`

Supports `#` comments, `LF`/`CRLF` line endings, duplicate top-level key rejection, and tab/control-byte rejection.

## Build & Verify
```sh
gs_driver_p3.elf --det-compile envoy_exporter_yaml_cfg_hdr_pure_gs_gate.gs envoy_exporter_yaml_cfg_hdr_pure_gs_gate.elf --geo 1024,0,0,0,0,0,0,0 --region-result
```

46/46 deterministic self-tests pass with 2-run `env -i PATH=""` parity.
