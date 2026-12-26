# vault-cf-hcl-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Vault Cloud Foundry auth method `.hcl` configuration validator (`ELF64`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `det=1`, `zero_libc=1`).

## Allowlisted keys
`role`, `bound_application_ids`, `bound_space_ids`, `bound_organization_ids`, `bound_instance_ids`, `bound_ip_addresses`, `token_ttl`, `token_max_ttl`, `token_policies`, `token_bound_cidrs`, `token_period`, `description`

## Guarantees
- `#` and `//` line comments, `LF` and `CRLF` line endings
- Duplicate key rejection via staged pending slot (`1035` -> `1040..1051`)
- Control-byte and bare-`CR` rejection
- Unique 4-byte `MAGIC`: `0x56434641` (`1447249473`)
- 44 deterministic self-tests (`PASS=44/44`)

## Deterministic build
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vault-cf-hcl-hdr-pure-gs/vault_cf_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-cf-hcl-hdr-pure-gs/vault_cf_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
