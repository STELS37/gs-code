# checkov-hcl-hdr-pure-gs

Standalone pure-GS zero-libc Bridgecrew Checkov IaC policy scanner config HCL validator (`selfhost-pure-gs/integrations/checkov-hcl-hdr-pure-gs/`).

## Scope

Validates Bridgecrew Checkov configuration headers:

- Allowlisted singleton blocks: `framework`, `skip-framework`, `output`, `baseline` (duplicates and labels rejected)
- Allowlisted repeatable blocks: `check`, `skip-check` (optional quoted label)
- Allowlisted singleton keys (`key = value`): `compact`, `quiet`, `soft-fail`, `download-external-modules`, `evaluate-variables`, `directory`, `file` (duplicate rejected)
- Balanced `{ }` braces (including nested blocks)
- `#` and `//` line comments
- `LF` / `CRLF` line endings (bare `\r` rejected)
- Control-byte rejection (including `0x7F`), escaped quotes, and unclosed string rejection

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/checkov-hcl-hdr-pure-gs/checkov_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/checkov-hcl-hdr-pure-gs/checkov_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x434B4F56`)
