# vault-identity-hcl-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Vault Identity secrets engine `.hcl` configuration validator (`ELF64`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `det=1`, `zero_libc=1`).

## Allowlisted keys
`issuer`, `key_name`, `rotation_period`, `verification_ttl`, `algorithm`, `allowed_client_ids`, `ttl`, `max_ttl`, `template`, `client_id`, `group_name`, `description`

## Guarantees
- `#` and `//` line comments, `LF` and `CRLF` line endings
- Duplicate key rejection via staged pending slot (`1035` -> `1040..1051`)
- Control-byte and bare-`CR` rejection
- Unique 4-byte `MAGIC`: `0x56494445` (`1447642181`)
- 44 deterministic self-tests (`PASS=44/44`)

## Deterministic build
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vault-identity-hcl-hdr-pure-gs/vault_identity_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-identity-hcl-hdr-pure-gs/vault_identity_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
