# vault-kv-hcl-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for HashiCorp Vault KV secrets engine `.hcl` configuration files.

## Allowlist
- **Singleton blocks** (duplicates and labels rejected): `kv`, `meta`, `telemetry`, `options`
- **Repeatable blocks** (optional quoted label): `mount`, `path`, `policy`, `version`
- **Singleton keys** (duplicates rejected via staged pending slot): `max_versions`, `cas_required`, `delete_version_after`, `description`, `default_lease_ttl`, `max_lease_ttl`

## Validation Rules
- Balanced `{` / `}` braces
- `#` and `//` line comments
- `LF` and `CRLF` line endings (bare `CR` rejected)
- Control-byte (`< 0x20` except `HT`/`LF`/`CR`) and `0x7F` rejection
- Escaped quotes inside string literals; unclosed strings rejected

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/vault-kv-hcl-hdr-pure-gs/vault_kv_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-kv-hcl-hdr-pure-gs/vault_kv_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result header magic: `0x564B5632` (`VKV2`), `44/44` deterministic self-test vectors.
