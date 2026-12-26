# `vault-kubernetes-hcl-hdr-pure-gs`

Standalone pure-GS zero-libc HashiCorp Vault Kubernetes auth method `.hcl` configuration validator (`selfhost-pure-gs/integrations/vault-kubernetes-hcl-hdr-pure-gs/`).

## Allowlisted singleton keys
- `kubernetes_host`, `kubernetes_ca_cert`, `token_reviewer_jwt`, `pem_keys`, `issuer`, `disable_iss_validation`, `disable_local_ca_jwt`, `use_annotations_as_alias_metadata`, `token_ttl`, `token_max_ttl`, `token_policies`, `token_bound_cidrs`

## Enforced invariants
- Duplicate singleton key rejection via staged pending slot (`1035` flushed to `1040 + slot`)
- `#` and `//` comments, `LF` and `CRLF` line endings (bare `CR` rejected)
- Control-byte and `0x7F` rejection
- Escaped quotes and unclosed string rejection
- Balanced braces / unknown keys / disallowed block forms rejected
- `44/44` deterministic self-tests (`MAGIC=0x564B3853`)

## Build & Run
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile vault_kubernetes_hcl_hdr_pure_gs_gate.gs vault_kubernetes_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
