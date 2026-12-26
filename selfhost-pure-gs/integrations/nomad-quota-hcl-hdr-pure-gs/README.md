# nomad-quota-hcl-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for HashiCorp Nomad resource quota `.hcl` configuration files.

## Allowlist
- **Singleton blocks** (duplicates and labels rejected): `meta`, `telemetry`, `audit`
- **Repeatable blocks** (optional quoted label): `quota`, `limit`, `region_limit`, `variables_limit`
- **Singleton keys** (duplicates rejected via staged pending slot): `name`, `description`, `region`, `cpu`, `memory_mb`, `disk_mb`

## Validation Rules
- Balanced `{` / `}` braces
- `#` and `//` line comments
- `LF` and `CRLF` line endings (bare `CR` rejected)
- Control-byte (`< 0x20` except `HT`/`LF`/`CR`) and `0x7F` rejection
- Escaped quotes inside string literals; unclosed strings rejected

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/nomad-quota-hcl-hdr-pure-gs/nomad_quota_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/nomad-quota-hcl-hdr-pure-gs/nomad_quota_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result header magic: `0x4E515441` (`NQTA`), `44/44` deterministic self-test vectors.
