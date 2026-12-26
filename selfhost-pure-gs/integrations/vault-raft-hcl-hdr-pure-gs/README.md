# vault-raft-hcl-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Vault Integrated Storage Raft `.hcl` configuration validator (`ELF64`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `det=1`, `zero_libc=1`).

## Allowlisted keys
`path`, `node_id`, `performance_multiplier`, `trailing_logs`, `snapshot_threshold`, `snapshot_interval`, `max_entry_size`, `autopilot_reconcile_interval`, `retry_join`, `leader_api_addr`, `leader_ca_cert`, `description`

## Guarantees
- `#` and `//` line comments, `LF` and `CRLF` line endings
- Duplicate key rejection via staged pending slot (`1035` -> `1040..1051`)
- Control-byte and bare-`CR` rejection
- Unique 4-byte `MAGIC`: `0x56524654` (`1448232532`)
- 44 deterministic self-tests (`PASS=44/44`)

## Deterministic build
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vault-raft-hcl-hdr-pure-gs/vault_raft_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-raft-hcl-hdr-pure-gs/vault_raft_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
