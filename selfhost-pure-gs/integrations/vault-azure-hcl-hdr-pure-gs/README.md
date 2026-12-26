# `vault-azure-hcl-hdr-pure-gs`

Standalone pure-GS zero-libc HashiCorp Vault Azure auth method `.hcl` configuration validator (`selfhost-pure-gs/integrations/vault-azure-hcl-hdr-pure-gs/`).

## Allowlisted singleton keys
- `tenant_id`, `resource`, `environment`, `client_id`, `client_secret`, `max_retries`, `identity_token_audience`, `identity_token_ttl`, `rotation_period`, `rotation_schedule`, `use_microsoft_graph_api`, `disable_automated_rotation`

## Enforced invariants
- Duplicate singleton key rejection via staged pending slot (`1035` flushed to `1040 + slot`)
- `#` and `//` comments, `LF` and `CRLF` line endings (bare `CR` rejected)
- Control-byte and `0x7F` rejection
- Escaped quotes and unclosed string rejection
- Balanced braces / unknown keys / disallowed block forms rejected
- `44/44` deterministic self-tests (`MAGIC=0x56415A52`)

## Build & Run
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile vault_azure_hcl_hdr_pure_gs_gate.gs vault_azure_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
