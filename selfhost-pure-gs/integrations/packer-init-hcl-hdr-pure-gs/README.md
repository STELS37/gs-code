# packer-init-hcl-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Packer `packer { required_plugins { ... } }` HCL2 config validator (`selfhost-pure-gs/integrations/packer-init-hcl-hdr-pure-gs/`).

## Scope

Validates HashiCorp Packer init HCL2 configuration files:

- Allowlisted singleton blocks: `packer`, `required_plugins` (duplicates and labels rejected)
- Allowlisted repeatable blocks: `source`, `build`, `variable`, `locals` (optional quoted label)
- Allowlisted singleton keys (`key = value`): `required_version`, `version`, `source` (when followed by `=`), `name`, `default`, `type` (duplicate rejected)
- Balanced `{ }` braces (including nested blocks)
- `#` and `//` line comments
- `LF` / `CRLF` line endings (bare `\r` rejected)
- Control-byte rejection (including `0x7F`), escaped quotes, and unclosed string rejection

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/packer-init-hcl-hdr-pure-gs/packer_init_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/packer-init-hcl-hdr-pure-gs/packer_init_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x50494E54`)
