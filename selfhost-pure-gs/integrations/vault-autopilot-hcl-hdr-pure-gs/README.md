# vault-autopilot-hcl-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Vault Autopilot `.hcl` configuration validator (`ELF64`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `det=1`, `zero_libc=1`).

## Allowlisted keys
`cleanup_dead_servers`, `last_contact_threshold`, `dead_server_last_contact_threshold`, `server_stabilization_time`, `min_quorum`, `max_trailing_logs`, `disable_upgrade_migration`, `enable_redundancy_zones`, `enable_custom_upgrades`, `reconcile_interval`, `upgrade_version`, `description`

## Guarantees
- `#` and `//` line comments, `LF` and `CRLF` line endings
- Duplicate key rejection via staged pending slot (`1035` -> `1040..1051`)
- Control-byte and bare-`CR` rejection
- Unique 4-byte `MAGIC`: `0x56415554` (`1447122260`)
- 44 deterministic self-tests (`PASS=44/44`)

## Deterministic build
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vault-autopilot-hcl-hdr-pure-gs/vault_autopilot_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-autopilot-hcl-hdr-pure-gs/vault_autopilot_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
