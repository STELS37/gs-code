# packetbeat-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Elastic Packetbeat `packetbeat.yml` YAML configuration headers.

## Scope

- Allowlisted top-level keys (12): `packetbeat.interfaces`, `packetbeat.flows`, `packetbeat.protocols`, `setup.template.settings`, `setup.kibana`, `output.elasticsearch`, `output.logstash`, `output.console`, `processors`, `logging`, `monitoring`, `name`
- `#` line comments (full-line, inline, and indented)
- `LF` and `CRLF` line endings (stray/trailing `CR` rejected)
- Duplicate top-level key rejection via 12-bit arithmetic mask
- Tab (`0x09`) and control-byte (`< 0x20` other than `LF`/`CR`, plus `0x7F`) rejection
- Missing colon and invalid top-level key character rejection

## Files

- `packetbeat_yaml_cfg_hdr_pure_gs_gate.gs` — pure-GS source (`21,923` B, SHA-256 `ebfe5303237690ab15e07f598d2ec2c146a97b90f645241bb803d929a4b629dd`)
- `packetbeat_yaml_cfg_hdr_pure_gs_gate.elf` — deterministically built zero-libc ELF64 binary (`49,626` B, SHA-256 `8a230c243fa2906156daa21f3f3de23051334b5de317f6b836c5fc5892a9fc9f`)
- `SHA256SUMS` — checksums for source, binary, and README

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/packetbeat-yaml-cfg-hdr-pure-gs/packetbeat_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/packetbeat-yaml-cfg-hdr-pure-gs/packetbeat_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- Determinism: `DET=true` (2× identical builds)
- Zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `44/44 PASS` (`3.50 ms` runtime under `env -i PATH=""`)
- Magic: `0x5042594D` (`PBYM`)
- 2-run SHA-256 parity under `env -i PATH=""`: `1ebd82bda81a8c7c807fe422bdc8cbb081a108c6dbc6eb0f01f4fe2550822ee4` (`LEN=32768`)
