# `vault-approle-hcl-hdr-pure-gs`

Standalone pure-GS zero-libc HashiCorp Vault AppRole auth method `.hcl` configuration validator (`selfhost-pure-gs/integrations/vault-approle-hcl-hdr-pure-gs/`).

## Allowlisted singleton keys
- `bind_secret_id`, `secret_id_bound_cidrs`, `secret_id_num_uses`, `secret_id_ttl`, `token_ttl`, `token_max_ttl`, `token_policies`, `token_bound_cidrs`, `token_explicit_max_ttl`, `token_no_default_policy`, `token_num_uses`, `token_period`

## Enforced invariants
- Duplicate singleton key rejection via staged pending slot (`1035` flushed to `1040 + slot`)
- `#` and `//` comments, `LF` and `CRLF` line endings (bare `CR` rejected)
- Control-byte and `0x7F` rejection
- Escaped quotes and unclosed string rejection
- Balanced braces / unknown keys / disallowed block forms rejected
- `44/44` deterministic self-tests (`MAGIC=0x56415052`)

## Build & Run
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile vault_approle_hcl_hdr_pure_gs_gate.gs vault_approle_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
