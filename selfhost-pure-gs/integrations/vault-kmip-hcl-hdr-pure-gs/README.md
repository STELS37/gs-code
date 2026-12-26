# vault-kmip-hcl-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for HashiCorp Vault KMIP secrets engine `.hcl` configuration files.

## Allowlist
- **Singleton blocks** (duplicates and labels rejected): `kmip`, `meta`, `telemetry`, `tls`
- **Repeatable blocks** (optional quoted label): `scope`, `role`, `listen_addrs`, `ca_certs`
- **Singleton keys** (duplicates rejected via staged pending slot): `server_hostnames`, `server_ips`, `tls_ca_key_type`, `tls_ca_key_bits`, `tls_min_version`, `default_tls_client_key_type`

## Validation Rules
- Balanced `{` / `}` braces
- `#` and `//` line comments
- `LF` and `CRLF` line endings (bare `CR` rejected)
- Control-byte (`< 0x20` except `HT`/`LF`/`CR`) and `0x7F` rejection
- Escaped quotes inside string literals; unclosed strings rejected

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/vault-kmip-hcl-hdr-pure-gs/vault_kmip_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-kmip-hcl-hdr-pure-gs/vault_kmip_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result header magic: `0x564B4D50` (`VKMP`), `44/44` deterministic self-test vectors.
