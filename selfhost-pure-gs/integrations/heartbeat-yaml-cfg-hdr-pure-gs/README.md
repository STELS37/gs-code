# heartbeat-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Elastic Heartbeat `heartbeat.yml` YAML configuration headers.

## Scope

- Allowlisted top-level keys (12): `heartbeat.monitors`, `heartbeat.config.monitors`, `heartbeat.scheduler`, `setup.template.settings`, `setup.kibana`, `output.elasticsearch`, `output.logstash`, `output.console`, `processors`, `logging`, `monitoring`, `name`
- `#` line comments (full-line, inline, and indented)
- `LF` and `CRLF` line endings (stray/trailing `CR` rejected)
- Duplicate top-level key rejection via staged pending key bit flushed into 12-bit arithmetic mask
- Tab (`0x09`) and control-byte (`< 0x20` other than `LF`/`CR`, plus `0x7F`) rejection
- Missing colon and invalid top-level key character rejection

## Files

- `heartbeat_yaml_cfg_hdr_pure_gs_gate.gs` — pure-GS source (`22,379` B, SHA-256 `7b31992a2ce9b0623c3c34adc38ed00138fb744e772ca65b03e86e0ac1bdd37a`)
- `heartbeat_yaml_cfg_hdr_pure_gs_gate.elf` — deterministically built zero-libc ELF64 binary (`50,250` B, SHA-256 `53f8cfac2a83de690887ebae6afd8b6df4928cd95da24fdad1fe806f8e4f3f25`)
- `SHA256SUMS` — checksums for source, binary, and README

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/heartbeat-yaml-cfg-hdr-pure-gs/heartbeat_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/heartbeat-yaml-cfg-hdr-pure-gs/heartbeat_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- Determinism: `DET=true` (2× identical builds)
- Zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `44/44 PASS` (`3.02 ms` runtime under `env -i PATH=""`)
- Magic: `0x4842594D` (`HBYM`)
- 2-run SHA-256 parity under `env -i PATH=""`: `66c7741ffae2c035bd21f4d20ecec92617d4ba9906a863646fe36f2dfdb5252a` (`LEN=32768`)
