# terragrunt-root-hcl-hdr-pure-gs

Standalone pure-GS zero-libc Terragrunt `root.hcl` multi-region/account root orchestration HCL2 config validator (`selfhost-pure-gs/integrations/terragrunt-root-hcl-hdr-pure-gs/`).

## Scope

Validates Terragrunt `root.hcl` HCL2 configuration files:

- Allowlisted top-level singleton blocks: `locals`, `remote_state` (duplicate rejected)
- Allowlisted repeatable labeled block: `generate` (requires quoted label)
- Allowlisted top-level singleton keys (`key = value`): `inputs`, `retry_max_attempts`, `retry_sleep_interval_sec`, `retryable_errors`, `terraform_binary`, `terragrunt_version_constraint`, `terraform_version_constraint`, `exclude_dir`, `include_in_copy` (duplicate rejected)
- Balanced `{ }` braces (including nested blocks and map literals like `inputs = { ... }`)
- `#` and `//` line comments
- `LF` / `CRLF` line endings (bare `\r` rejected)
- Control-byte rejection (including `0x7F`), escaped quotes, and unclosed string rejection

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/terragrunt-root-hcl-hdr-pure-gs/terragrunt_root_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/terragrunt-root-hcl-hdr-pure-gs/terragrunt_root_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x54475252`)
