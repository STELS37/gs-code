# `vault-ldap-hcl-hdr-pure-gs`

Standalone pure-GS zero-libc HashiCorp Vault LDAP auth method `.hcl` configuration validator (`selfhost-pure-gs/integrations/vault-ldap-hcl-hdr-pure-gs/`).

## Allowlisted singleton keys
- `url`, `binddn`, `bindpass`, `userdn`, `userattr`, `groupdn`, `groupattr`, `groupfilter`, `starttls`, `insecure_tls`, `certificate`, `tls_min_version`

## Enforced invariants
- Duplicate singleton key rejection via staged pending slot (`1035` flushed to `1040 + slot`)
- `#` and `//` comments, `LF` and `CRLF` line endings (bare `CR` rejected)
- Control-byte and `0x7F` rejection
- Escaped quotes and unclosed string rejection
- Balanced braces / unknown keys / disallowed block forms rejected
- `44/44` deterministic self-tests (`MAGIC=0x564C4450`)

## Build & Run
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile vault_ldap_hcl_hdr_pure_gs_gate.gs vault_ldap_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
