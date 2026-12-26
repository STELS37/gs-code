# `vault-token-hcl-hdr-pure-gs`

Standalone pure-GS zero-libc HashiCorp Vault Token auth method `.hcl` configuration validator (`selfhost-pure-gs/integrations/vault-token-hcl-hdr-pure-gs/`).

## Allowlisted singleton keys
- `default_lease_ttl`, `max_lease_ttl`, `allowed_policies`, `disallowed_policies`, `explicit_max_ttl`, `period`, `renewable`, `orphan`, `path_suffix`, `token_type`, `token_num_uses`, `token_bound_cidrs`

## Enforced invariants
- Duplicate singleton key rejection via staged pending slot (`1035` flushed to `1040 + slot`)
- `#` and `//` comments, `LF` and `CRLF` line endings (bare `CR` rejected)
- Control-byte and `0x7F` rejection
- Escaped quotes and unclosed string rejection
- Balanced braces / unknown keys / disallowed block forms rejected
- `44/44` deterministic self-tests (`MAGIC=0x56544B4E`)

## Build & Run
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile vault_token_hcl_hdr_pure_gs_gate.gs vault_token_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
