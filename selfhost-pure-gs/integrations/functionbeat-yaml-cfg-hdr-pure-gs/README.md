# functionbeat-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Elastic Functionbeat (`functionbeat.yml`) YAML configuration files.

## Scope

Validates top-level keys and structural hygiene:
- Allowlisted top-level keys: `functionbeat.provider.aws.functions`, `functionbeat.provider.aws.deploy_bucket`, `setup.template.settings`, `setup.kibana`, `output.elasticsearch`, `output.logstash`, `output.console`, `processors`, `logging`, `monitoring`, `name`, `tags`
- `#` comments and blank lines
- `LF` and `CRLF` line endings
- Duplicate top-level key rejection (pending bit staged in `s[207]` before flushing to seen bitmask `s[203]`)
- Tab and control-byte rejection

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/functionbeat-yaml-cfg-hdr-pure-gs/functionbeat_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/functionbeat-yaml-cfg-hdr-pure-gs/functionbeat_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- Binary: `functionbeat_yaml_cfg_hdr_pure_gs_gate.elf` (`51,418` B)
- SHA-256: `1b7d4261e5201156a4087ae0acf48aa78833cb933f2c17c1fd3e4d622dbcb0e8`
- Source SHA-256 (`functionbeat_yaml_cfg_hdr_pure_gs_gate.gs`): `23fba15800781a2970c92168c3701fb4e5aac5bc6c5f60d227b0234f0fad3ef7`
- Determinism: `DET=true` (2× `--det-compile` under `env -i PATH=""`)
- Zero-libc: `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Header: `[1, 44, 44, 999, 1, 1, 1, 1179533908]` (`MAGIC=0x464E4254` / `"FNBT"`)
- Self-tests: `44/44 PASS` (`9.47 ms` at `nw=8192`, `timeout=3s`)
- 2-run stdout parity (`env -i PATH=""`): `1163e2558face7b42bfba0ec9755309f565f4599f8eb9c34eaf47049bb68bdc6`
- Helper scripts added (`.sh`/`.py`/`.mjs`/`.c`): `0`
