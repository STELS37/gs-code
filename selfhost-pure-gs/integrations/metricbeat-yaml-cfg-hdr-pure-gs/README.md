# metricbeat-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Elastic Metricbeat `metricbeat.yml` YAML configuration headers.

## Scope

- Allowlisted top-level keys (12): `metricbeat.modules`, `metricbeat.config.modules`, `setup.template.settings`, `setup.kibana`, `output.elasticsearch`, `output.logstash`, `output.console`, `processors`, `logging`, `monitoring`, `name`, `tags`
- `#` line comments (full-line, inline, and indented)
- `LF` and `CRLF` line endings (stray/trailing `CR` rejected)
- Duplicate top-level key rejection via 12-bit arithmetic mask
- Tab (`0x09`) and control-byte (`< 0x20` other than `LF`/`CR`, plus `0x7F`) rejection
- Missing colon and invalid top-level key character rejection

## Files

- `metricbeat_yaml_cfg_hdr_pure_gs_gate.gs` — pure-GS source (`22,214` B, SHA-256 `77741aa425e5b9ebbf92c1d3c06ed9ea6e569fc131b04f79066e2466e835d704`)
- `metricbeat_yaml_cfg_hdr_pure_gs_gate.elf` — deterministically built zero-libc ELF64 binary (`48,810` B, SHA-256 `898f96bbd78890008b6c81591d25da9f4c5f0a0a66ee8dd9bfe34d41abdccbb7`)
- `SHA256SUMS` — checksums for source, binary, and README

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/metricbeat-yaml-cfg-hdr-pure-gs/metricbeat_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/metricbeat-yaml-cfg-hdr-pure-gs/metricbeat_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- Determinism: `DET=true` (2× identical builds)
- Zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `44/44 PASS`
- Magic: `0x4D42594D` (`MBYM`)
- 2-run SHA-256 parity under `env -i PATH=""`: `a09a1bb3d4716f3599644dc6a095e5b7a54cbf888e7dd61de26a0a3f87a5b40b` (`LEN=32768`)
