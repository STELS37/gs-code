# `vault-jwt-hcl-hdr-pure-gs`

Standalone pure-GS zero-libc HashiCorp Vault JWT/OIDC auth method `.hcl` configuration validator (`selfhost-pure-gs/integrations/vault-jwt-hcl-hdr-pure-gs/`).

## Allowlisted singleton keys
- `oidc_discovery_url`, `oidc_discovery_ca_pem`, `oidc_client_id`, `oidc_client_secret`, `bound_issuer`, `jwt_validation_pubkeys`, `jwt_supported_algs`, `default_role`, `jwks_url`, `jwks_ca_pem`, `namespace_in_state`, `provider_config`

## Enforced invariants
- Duplicate singleton key rejection via staged pending slot (`1035` flushed to `1040 + slot`)
- `#` and `//` comments, `LF` and `CRLF` line endings (bare `CR` rejected)
- Control-byte and `0x7F` rejection
- Escaped quotes and unclosed string rejection
- Balanced braces / unknown keys / disallowed block forms rejected
- `44/44` deterministic self-tests (`MAGIC=0x564A5754`)

## Build & Run
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile vault_jwt_hcl_hdr_pure_gs_gate.gs vault_jwt_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
