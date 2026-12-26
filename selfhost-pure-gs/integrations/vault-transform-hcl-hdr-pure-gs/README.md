# vault-transform-hcl-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for HashiCorp Vault Transform secrets engine `.hcl` configuration files.

Pivoted from `vault-policy-hcl-hdr-pure-gs` because `vault-policy-hcl-hdr-pure-gs`, `waypoint-hcl-cfg-hdr-pure-gs`, and `boundary-target-hcl-hdr-pure-gs` already exist on `origin/main`.

## Allowlist
- **Singleton blocks** (duplicates and labels rejected): `transform`, `meta`, `telemetry`, `audit`
- **Repeatable blocks** (optional quoted label): `role`, `transformation`, `template`, `alphabet`
- **Singleton keys** (duplicates rejected via staged pending slot): `name`, `type`, `pattern`, `tweak_source`, `masking_character`, `allowed_roles`

## Validation Rules
- Balanced `{` / `}` braces
- `#` and `//` line comments
- `LF` and `CRLF` line endings (bare `CR` rejected)
- Control-byte (`< 0x20` except `HT`/`LF`/`CR`) and `0x7F` rejection
- Escaped quotes inside string literals; unclosed strings rejected

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/vault-transform-hcl-hdr-pure-gs/vault_transform_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-transform-hcl-hdr-pure-gs/vault_transform_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result header magic: `0x56545246` (`VTRF`), `44/44` deterministic self-test vectors.
