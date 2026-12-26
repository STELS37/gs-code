# journalbeat-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Elastic Journalbeat (`journalbeat.yml`) YAML configuration files.

## Scope

Validates top-level keys and structural hygiene:
- Allowlisted top-level keys: `journalbeat.inputs`, `journalbeat.registry_file`, `setup.template.settings`, `setup.kibana`, `output.elasticsearch`, `output.logstash`, `output.console`, `processors`, `logging`, `monitoring`, `name`, `tags`
- `#` comments and blank lines
- `LF` and `CRLF` line endings
- Duplicate top-level key rejection (pending bit staged in `s[207]` before flushing to seen bitmask `s[203]`)
- Tab and control-byte rejection

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/journalbeat-yaml-cfg-hdr-pure-gs/journalbeat_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/journalbeat-yaml-cfg-hdr-pure-gs/journalbeat_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- Binary: `journalbeat_yaml_cfg_hdr_pure_gs_gate.elf` (`49,050` B)
- SHA-256: `465aa8f6d08b0f940ecf8ddc9a0093deb0f42655a25223b33a3056f385eaf09e`
- Source SHA-256 (`journalbeat_yaml_cfg_hdr_pure_gs_gate.gs`): `6be63ae8c766c65f4321b903cb82c774db585cb4568d586ab7876bf60ff38f99`
- Determinism: `DET=true` (2× `--det-compile` under `env -i PATH=""`)
- Zero-libc: `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Header: `[1, 44, 44, 999, 1, 1, 1, 1245862221]` (`MAGIC=0x4A42594D` / `"JBYM"`)
- Self-tests: `44/44 PASS` (`2.92 ms` at `nw=8192`, `timeout=3s`)
- 2-run stdout parity (`env -i PATH=""`): `d4571d95b7fb317b9749666e631ef5e920e54717db44f1baf7365c98016cce06`
- Helper scripts added (`.sh`/`.py`/`.mjs`/`.c`): `0`
