# beanstalkd-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Prometheus Beanstalkd Exporter YAML configs.

## Allowlisted Top-Level Keys (11)
- `beanstalkd.address`
- `beanstalkd.timeout`
- `web.listen-address`
- `web.telemetry-path`
- `log.level`
- `log.format`
- `tls_config`
- `labels`
- `scrape_interval`
- `keep_alive`
- `metrics_path`

## Deterministic Build & Verification
- Magic tag: `BTEX` (`1112819032`)
- ELF binary: `beanstalkd_exporter_yaml_cfg_hdr_pure_gs_gate.elf` (`` bytes)
- ELF SHA-256: ``
- Linkage: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `46/46 PASS` (`23` valid, `23` invalid)
- 2-run runtime parity (`env -i PATH=""`): ``
