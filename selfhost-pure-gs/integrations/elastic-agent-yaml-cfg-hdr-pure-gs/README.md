# elastic-agent-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Elastic Agent (`elastic-agent.yml`) YAML configuration files.

## Scope

Validates top-level keys and structural hygiene:
- Allowlisted top-level keys: `inputs`, `outputs`, `providers`, `agent`, `fleet`, `monitoring`, `logging`, `processors`, `id`, `revision`, `name`, `tags`
- `#` comments and blank lines
- `LF` and `CRLF` line endings
- Duplicate top-level key rejection (pending bit staged in `s[207]` before flushing to seen bitmask `s[203]`)
- Tab and control-byte rejection

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/elastic-agent-yaml-cfg-hdr-pure-gs/elastic_agent_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/elastic-agent-yaml-cfg-hdr-pure-gs/elastic_agent_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- Binary: `elastic_agent_yaml_cfg_hdr_pure_gs_gate.elf` (`48,074` B)
- SHA-256: `780f7f1e7a30be574d8ae7d0b742f356d152d33eb4bd0a37f2c6116e66c8649a`
- Source SHA-256 (`elastic_agent_yaml_cfg_hdr_pure_gs_gate.gs`): `e1b3ed8f52868872ddbe987750d45a1a85ccdd3eae7c0a1f18d36ddab8ef7b63`
- Determinism: `DET=true` (2× `--det-compile` under `env -i PATH=""`)
- Zero-libc: `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Header: `[1, 44, 44, 999, 1, 1, 1, 1161906004]` (`MAGIC=0x45414754` / `"EAGT"`)
- Self-tests: `44/44 PASS` (`2.18 ms` at `nw=8192`, `timeout=3s`)
- 2-run stdout parity (`env -i PATH=""`): `c276e9566f0ee22cca6c33be0c6be624c427c3eac2d0a280e7772206589c2b7e`
- Helper scripts added (`.sh`/`.py`/`.mjs`/`.c`): `0`
