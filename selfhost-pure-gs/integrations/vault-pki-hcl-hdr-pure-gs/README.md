# vault-pki-hcl-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for HashiCorp Vault PKI secrets engine `.hcl` configuration files.

## Allowlist
- **Singleton blocks** (duplicates and labels rejected): `pki`, `meta`, `telemetry`, `crl`
- **Repeatable blocks** (optional quoted label): `role`, `issuer`, `ca_chain`, `url`
- **Singleton keys** (duplicates rejected via staged pending slot): `common_name`, `ttl`, `max_ttl`, `key_type`, `key_bits`, `allowed_domains`

## Validation Rules
- Balanced `{` / `}` braces
- `#` and `//` line comments
- `LF` and `CRLF` line endings (bare `CR` rejected)
- Control-byte (`< 0x20` except `HT`/`LF`/`CR`) and `0x7F` rejection
- Escaped quotes inside string literals; unclosed strings rejected

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/vault-pki-hcl-hdr-pure-gs/vault_pki_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-pki-hcl-hdr-pure-gs/vault_pki_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result header magic: `0x56504B49` (`VPKI`), `44/44` deterministic self-test vectors.
