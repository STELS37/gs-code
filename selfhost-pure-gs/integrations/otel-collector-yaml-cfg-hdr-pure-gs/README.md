# otel-collector-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for OpenTelemetry Collector YAML configuration files (pivoted from `winlogbeat-yaml-cfg-hdr-pure-gs` / `fleet-server-yaml-cfg-hdr-pure-gs`, both already present on `origin/main`).

## Scope

Validates top-level keys and structural hygiene:
- Allowlisted top-level keys: `receivers`, `processors`, `exporters`, `extensions`, `connectors`, `service`, `telemetry`, `pipelines`, `config_sources`, `debug`, `zpages`, `health_check`
- `#` comments and blank lines
- `LF` and `CRLF` line endings
- Duplicate top-level key rejection (pending bit staged in `s[207]` before flushing to seen bitmask `s[203]`)
- Tab and control-byte rejection

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/otel-collector-yaml-cfg-hdr-pure-gs/otel_collector_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/otel-collector-yaml-cfg-hdr-pure-gs/otel_collector_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- Binary: `otel_collector_yaml_cfg_hdr_pure_gs_gate.elf` (`60,938` B)
- SHA-256: `01301afb756ed7e0d0a6cddc8d2bf92d47e4773d83e7083dc71b939f52b5113e`
- Source SHA-256 (`otel_collector_yaml_cfg_hdr_pure_gs_gate.gs`): `dd2b975d8b09ca5cebcf922b09c0b777ade7b28e4f54b0fe79cb1963cc638de3`
- Determinism: `DET=true` (2× `--det-compile` under `env -i PATH=""`)
- Zero-libc: `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Header: `[1, 44, 44, 999, 1, 1, 1, 1330922828]` (`MAGIC=0x4F54454C` / `"OTEL"`)
- Self-tests: `44/44 PASS` (`5.42 ms` / `4.96 ms` at `nw=8192`, `timeout=3s`)
- 2-run stdout parity (`env -i PATH=""`): `3c4e34b3b47809fd5cf215a759504144a9e002202462d58cbccfaed5dcd11fba`
- Helper scripts added (`.sh`/`.py`/`.mjs`/`.c`): `0`
