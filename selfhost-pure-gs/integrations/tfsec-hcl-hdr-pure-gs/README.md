# tfsec-hcl-hdr-pure-gs

Standalone pure-GS zero-libc Aqua tfsec scanner config HCL validator (`selfhost-pure-gs/integrations/tfsec-hcl-hdr-pure-gs/`).

## Scope

Validates Aqua tfsec scanner configuration headers:

- Allowlisted singleton blocks: `severity`, `exclude`, `include`, `overrides`, `output` (duplicates and labels rejected)
- Allowlisted repeatable blocks: `custom_checks` (optional quoted label)
- Allowlisted singleton keys (`key = value`): `minimum_severity`, `exclude_downloaded`, `include_ignored`, `include_passed`, `soft_fail`, `concise_output`, `format` (duplicate rejected)
- Balanced `{ }` braces (including nested blocks)
- `#` and `//` line comments
- `LF` / `CRLF` line endings (bare `\r` rejected)
- Control-byte rejection (including `0x7F`), escaped quotes, and unclosed string rejection

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/tfsec-hcl-hdr-pure-gs/tfsec_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/tfsec-hcl-hdr-pure-gs/tfsec_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x54465343`)
