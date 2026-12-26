# vault-kerberos-hcl-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Vault Kerberos auth method `.hcl` configuration validator (`ELF64`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `det=1`, `zero_libc=1`).

## Allowlisted keys
`keytab`, `service_account`, `disable_fast_negotiation`, `remove_instance_name`, `add_group_aliases`, `ldap_url`, `ldap_binddn`, `ldap_bindpass`, `token_ttl`, `token_max_ttl`, `token_policies`, `description`

## Guarantees
- `#` and `//` line comments, `LF` and `CRLF` line endings
- Duplicate key rejection via staged pending slot (`1035` -> `1040..1051`)
- Control-byte and bare-`CR` rejection
- Unique 4-byte `MAGIC`: `0x564B5242` (`1447776834`)
- 44 deterministic self-tests (`PASS=44/44`)

## Deterministic build
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vault-kerberos-hcl-hdr-pure-gs/vault_kerberos_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-kerberos-hcl-hdr-pure-gs/vault_kerberos_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
