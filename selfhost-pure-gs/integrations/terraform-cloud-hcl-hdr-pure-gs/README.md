# terraform-cloud-hcl-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for HashiCorp Terraform Cloud / HCP Terraform `cloud {}` `.hcl` configuration files.

Pivoted from `consul-service-intentions-hcl-hdr-pure-gs` because `consul-intentions-hcl-hdr-pure-gs` already exists on `origin/main`.

## Allowlist
- **Singleton blocks** (duplicates and labels rejected): `cloud`, `workspaces`, `meta`, `telemetry`
- **Repeatable blocks** (optional quoted label): `tags`, `project`, `variable_set`, `notification`
- **Singleton keys** (duplicates rejected via staged pending slot): `organization`, `hostname`, `token`, `name`, `workspace_name`, `prefix`

## Validation Rules
- Balanced `{` / `}` braces
- `#` and `//` line comments
- `LF` and `CRLF` line endings (bare `CR` rejected)
- Control-byte (`< 0x20` except `HT`/`LF`/`CR`) and `0x7F` rejection
- Escaped quotes inside string literals; unclosed strings rejected

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/terraform-cloud-hcl-hdr-pure-gs/terraform_cloud_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/terraform-cloud-hcl-hdr-pure-gs/terraform_cloud_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result header magic: `0x5446434C` (`TFCL`), `44/44` deterministic self-test vectors.
