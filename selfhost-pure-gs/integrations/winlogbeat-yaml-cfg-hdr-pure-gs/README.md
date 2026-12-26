# winlogbeat-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Elastic Winlogbeat (`winlogbeat.yml`) YAML configuration files.

## Scope

Validates top-level keys and structural hygiene:
- Allowlisted top-level keys: `winlogbeat.event_logs`, `winlogbeat.registry_file`, `setup.template.settings`, `setup.kibana`, `output.elasticsearch`, `output.logstash`, `output.console`, `processors`, `logging`, `monitoring`, `name`, `tags`
- `#` comments and blank lines
- `LF` and `CRLF` line endings
- Duplicate top-level key rejection (pending bit staged in `s[207]` before flushing to seen bitmask `s[203]`)
- Tab and control-byte rejection

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/winlogbeat-yaml-cfg-hdr-pure-gs/winlogbeat_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/winlogbeat-yaml-cfg-hdr-pure-gs/winlogbeat_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- Binary: `winlogbeat_yaml_cfg_hdr_pure_gs_gate.elf` (`49,210` B)
- SHA-256: `6230636d4602ec270934434d66a623476d5a75f8d6b6c0d79e6cde05e11be2d1`
- Source SHA-256 (`winlogbeat_yaml_cfg_hdr_pure_gs_gate.gs`): `c29396f9d63d78efffbf4f6cf54082f2fc8dbea482e1fd1ede5b569f37d049e9`
- Determinism: `DET=true` (2× `--det-compile` under `env -i PATH=""`)
- Zero-libc: `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Header: `[1, 44, 44, 999, 1, 1, 1, 1463966029]` (`MAGIC=0x5742594D` / `"WBYM"`)
- Self-tests: `44/44 PASS` (`3.15 ms` at `nw=8192`, `timeout=3s`)
- 2-run stdout parity (`env -i PATH=""`): `e50b4954d68201c5c1fd5932896b341d63901028f515bc9f3bae660127b14496`
- Helper scripts added (`.sh`/`.py`/`.mjs`/`.c`): `0`
