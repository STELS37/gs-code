# vault-terraform-hcl-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Vault Terraform Cloud secrets engine `.hcl` configuration validator (`ELF64`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `det=1`, `zero_libc=1`).

## Allowlisted keys
`token`, `address`, `base_path`, `organization`, `team_id`, `user_id`, `credential_type`, `ttl`, `max_ttl`, `max_retries`, `description`, `rotation_period`

## Guarantees
- `#` and `//` line comments, `LF` and `CRLF` line endings
- Duplicate key rejection via staged pending slot (`1035` -> `1040..1051`)
- Control-byte and bare-`CR` rejection
- Unique 4-byte `MAGIC`: `0x56544643` (`1448363587`)
- 44 deterministic self-tests (`PASS=44/44`)

## Deterministic build
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vault-terraform-hcl-hdr-pure-gs/vault_terraform_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-terraform-hcl-hdr-pure-gs/vault_terraform_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
