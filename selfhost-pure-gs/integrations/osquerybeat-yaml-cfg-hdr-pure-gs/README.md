# osquerybeat-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Elastic Osquerybeat (`osquerybeat.yml`) YAML configuration files.

## Scope

Validates top-level keys and structural hygiene:
- Allowlisted top-level keys: `osquerybeat.config`, `osquerybeat.packs`, `output.elasticsearch`, `output.logstash`, `setup.kibana`, `setup.template`, `logging.level`, `logging.to_files`, `name`, `tags`, `fields`, `queue.mem`
- `#` comments and blank lines
- `LF` and `CRLF` line endings
- Duplicate top-level key rejection (pending bit staged in `s[207]` before flushing to seen bitmask `s[203]`)
- Tab and control-byte rejection

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/osquerybeat-yaml-cfg-hdr-pure-gs/osquerybeat_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/osquerybeat-yaml-cfg-hdr-pure-gs/osquerybeat_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- Binary: `osquerybeat_yaml_cfg_hdr_pure_gs_gate.elf` (`73,226` B)
- SHA-256: `6e517871f85421f1611bbd15bd3b4222dc51695f8e8bf92e4fe9d774a4bc19fa`
- Source SHA-256 (`osquerybeat_yaml_cfg_hdr_pure_gs_gate.gs`): `3bc030f6c3cf53f277532ac6464f12c858b8b044df0b3978ddbc259cbb5b1e7f`
- Determinism: `DET=true` (2× `--det-compile` under `env -i PATH=""`)
- Zero-libc: `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Header: `[1, 44, 44, 999, 1, 1, 1, 1330860354]` (`MAGIC=0x4F535142` / `"OSQB"`)
- Self-tests: `44/44 PASS` (`7.74 ms` / `6.92 ms` at `nw=8192`, `timeout=3s`)
- 2-run stdout parity (`env -i PATH=""`): `b39767fe7d0013e72a6942af85abef4f5f71a95a817b83af195c588e98186841`
- Helper scripts added (`.sh`/`.py`/`.mjs`/`.c`): `0`
