# vault-database-hcl-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Vault Database secrets engine `.hcl` configuration validator (`ELF64`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `det=1`, `zero_libc=1`).

## Allowlisted keys
`plugin_name`, `connection_url`, `allowed_roles`, `verify_connection`, `username`, `password`, `max_open_connections`, `max_idle_connections`, `max_connection_lifetime`, `username_template`, `password_policy`, `description`

## Guarantees
- `#` and `//` line comments, `LF` and `CRLF` line endings
- Duplicate key rejection via staged pending slot (`1035` -> `1040..1051`)
- Control-byte and bare-`CR` rejection
- Unique 4-byte `MAGIC`: `0x56444241` (`1447313985`)
- 44 deterministic self-tests (`PASS=44/44`)

## Deterministic build
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vault-database-hcl-hdr-pure-gs/vault_database_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-database-hcl-hdr-pure-gs/vault_database_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
