# mosdns-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `mosdns` plug-in DNS forwarder/splitter `config.yaml` YAML configurations.

## Validation Rules
- Allowlisted top-level keys (12-bit seen mask, staged pending key bit):
  `log`, `api`, `include`, `plugins`, `data_providers`, `servers`, `entry`, `cache`, `forward`, `ecs`, `ipset`, `nftset`.
- Full-line `#` comments, space-indented nested YAML lines, blank lines, `LF`/`CRLF`.
- Rejects duplicate top-level keys, unknown/malformed top-level keys, missing `:`, empty/comment-only/whitespace-only inputs, bare `CR`, tabs, and control bytes (`0x00..0x08`, `0x09`, `0x0B..0x0C`, `0x0E..0x1F`, `0x7F`).

## Deterministic Build & Verify
```sh
gs_driver_p3.elf --det-compile mosdns_yaml_cfg_hdr_pure_gs_gate.gs mosdns_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- Self-tests: `44/44 PASS` (`MAGIC=0x4d4f5344`, `STREAM_LEN=1151`).
- Zero libc: `INTERP=0 DYNAMIC=0 NEEDED=0`.
