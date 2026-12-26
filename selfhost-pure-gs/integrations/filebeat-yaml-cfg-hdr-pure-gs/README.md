# filebeat-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Elastic Filebeat `filebeat.yml` log shipper YAML configuration headers.

## Scope

- Allowlisted top-level keys (12): `filebeat.inputs`, `filebeat.config.modules`, `setup.template.settings`, `setup.kibana`, `output.elasticsearch`, `output.logstash`, `output.console`, `processors`, `logging`, `monitoring`, `name`, `tags`
- `#` line comments (full-line, inline, and indented)
- `LF` and `CRLF` line endings (stray/trailing `CR` rejected)
- Duplicate top-level key rejection via 12-bit arithmetic mask
- Tab (`0x09`) and control-byte (`< 0x20` other than `LF`/`CR`, plus `0x7F`) rejection
- Missing colon and invalid top-level key character rejection

## Files

- `filebeat_yaml_cfg_hdr_pure_gs_gate.gs` — pure-GS source (`22,598` B, SHA-256 `1a55ffa8cdfb4ec619ac8e9eefc81469d03c2e8f741877c39c580e57c46cb5e9`)
- `filebeat_yaml_cfg_hdr_pure_gs_gate.elf` — deterministically built zero-libc ELF64 binary (`48,426` B, SHA-256 `50e617a55466f8330e8adcda27c575b97ec8124d24a2083a44dccdcf4e270ccd`)
- `SHA256SUMS` — checksums for source, binary, and README

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/filebeat-yaml-cfg-hdr-pure-gs/filebeat_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/filebeat-yaml-cfg-hdr-pure-gs/filebeat_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- Determinism: `DET=true` (2× identical builds)
- Zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `44/44 PASS`
- Magic: `0x4642594D` (`FBYM`)
- 2-run SHA-256 parity under `env -i PATH=""`: `d08377d8de3b809e136b6ec9f028b61ed78d3c32e20c9ee7bd9a5b4e964967b0` (`LEN=32768`)
