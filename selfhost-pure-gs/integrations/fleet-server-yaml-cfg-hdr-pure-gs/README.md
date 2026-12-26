# fleet-server-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Elastic Fleet Server (`fleet-server.yml`) YAML configuration files.

## Scope

Validates top-level keys and structural hygiene:
- Allowlisted top-level keys: `fleet-server.host`, `fleet-server.port`, `fleet-server.policy_id`, `fleet-server.service_token`, `fleet-server.ssl.certificate`, `fleet-server.ssl.key`, `output.elasticsearch`, `logging`, `monitoring`, `processors`, `name`, `tags`
- `#` comments and blank lines
- `LF` and `CRLF` line endings
- Duplicate top-level key rejection (pending bit staged in `s[207]` before flushing to seen bitmask `s[203]`)
- Tab and control-byte rejection

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/fleet-server-yaml-cfg-hdr-pure-gs/fleet_server_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/fleet-server-yaml-cfg-hdr-pure-gs/fleet_server_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- Binary: `fleet_server_yaml_cfg_hdr_pure_gs_gate.elf` (`60,602` B)
- SHA-256: `9e981dae319cedc6b4fb583afc2bac62f7c9942829493106f028ad421e243b75`
- Source SHA-256 (`fleet_server_yaml_cfg_hdr_pure_gs_gate.gs`): `b6342db55cab78ec8933b1298f224dbc3816bcc12da46fc64ce3ca8ccd7cdb09`
- Determinism: `DET=true` (2× `--det-compile` under `env -i PATH=""`)
- Zero-libc: `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Header: `[1, 44, 44, 999, 1, 1, 1, 1179407190]` (`MAGIC=0x464C5356` / `"FLSV"`)
- Self-tests: `44/44 PASS` (`2.91 ms` at `nw=8192`, `timeout=3s`)
- 2-run stdout parity (`env -i PATH=""`): `7bd8de39b6a470a834ac1bdf5a8ef8b9664b0fc8cb10aefe1319eda9949a0792`
- Helper scripts added (`.sh`/`.py`/`.mjs`/`.c`): `0`
