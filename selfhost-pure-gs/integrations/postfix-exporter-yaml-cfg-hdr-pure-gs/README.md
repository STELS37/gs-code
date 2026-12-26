# postfix-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Prometheus Postfix Exporter YAML config validator.

## Allowlisted Top-Level Keys (11)
- `postfix.showq-path`
- `postfix.logfile-path`
- `systemd.enable`
- `systemd.unit`
- `web.listen-address`
- `web.telemetry-path`
- `log.level`
- `log.format`
- `tls_config`
- `labels`
- `timeout`

## Deterministic Build & Verification
- Magic tag: `PXEX` (`1347962200`)
- ELF binary: `_gate.elf` (`` bytes)
- ELF SHA-256: ``
- Linkage: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `46/46 PASS` (`23` valid, `23` invalid)
- 2-run runtime parity (`env -i PATH=""`): ``
