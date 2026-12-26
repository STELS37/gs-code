# collectd-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Prometheus Collectd Exporter YAML configs.

## Allowlisted Top-Level Keys (11)
- `collectd.listen-address`
- `collectd.auth-file`
- `collectd.security-level`
- `collectd.typesdb-path`
- `web.listen-address`
- `web.telemetry-path`
- `log.level`
- `log.format`
- `tls_config`
- `labels`
- `timeout`

## Deterministic Build & Verification
- Magic tag: `CDTE` (`1128551493`)
- ELF binary: `collectd_exporter_yaml_cfg_hdr_pure_gs_gate.elf` (`` bytes)
- ELF SHA-256: ``
- Linkage: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `46/46 PASS` (`23` valid, `23` invalid)
- 2-run runtime parity (`env -i PATH=""`): ``
