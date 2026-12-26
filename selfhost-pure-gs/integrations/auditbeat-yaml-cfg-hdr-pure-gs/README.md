# auditbeat-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Elastic Auditbeat `auditbeat.yml` YAML configuration headers.

## Scope

- Allowlisted top-level keys (12): `auditbeat.modules`, `auditbeat.config.modules`, `setup.template.settings`, `setup.kibana`, `output.elasticsearch`, `output.logstash`, `output.console`, `processors`, `logging`, `monitoring`, `name`, `tags`
- `#` line comments (full-line, inline, and indented)
- `LF` and `CRLF` line endings (stray/trailing `CR` rejected)
- Duplicate top-level key rejection via 12-bit arithmetic mask
- Tab (`0x09`) and control-byte (`< 0x20` other than `LF`/`CR`, plus `0x7F`) rejection
- Missing colon and invalid top-level key character rejection

## Files

- `auditbeat_yaml_cfg_hdr_pure_gs_gate.gs` — pure-GS source (`21,411` B, SHA-256 `55a7a64b0e6de4945f25f7db7b1811455247d93e2d602402013752fd0d50ab54`)
- `auditbeat_yaml_cfg_hdr_pure_gs_gate.elf` — deterministically built zero-libc ELF64 binary (`48,666` B, SHA-256 `b22d6236375b9b50a8a236a34a3f16f9d7d6f3d178ee857781a4e7514eabab0a`)
- `SHA256SUMS` — checksums for source, binary, and README

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/auditbeat-yaml-cfg-hdr-pure-gs/auditbeat_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/auditbeat-yaml-cfg-hdr-pure-gs/auditbeat_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- Determinism: `DET=true` (2× identical builds)
- Zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `44/44 PASS`
- Magic: `0x4142594D` (`ABYM`)
- 2-run SHA-256 parity under `env -i PATH=""`: `8ccace54cc206dd3ee8ca49a88faf55455d15eb8d9ef24f9bc239931e0c46b16` (`LEN=32768`)
