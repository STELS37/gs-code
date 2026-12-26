# hcp-packer-hcl-cfg-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp HCP Packer `.pkr.hcl` HCL2 config validator (`selfhost-pure-gs/integrations/hcp-packer-hcl-cfg-hdr-pure-gs/`).

## Scope

Validates HashiCorp Packer / HCP Packer HCL2 configuration files:

- Allowlisted top-level singleton blocks: `packer`, `locals`, `hcp_packer_registry`, `required_plugins` (duplicate and labels rejected)
- Allowlisted repeatable blocks: `source`, `build`, `variable`, `data`, `provisioner`, `post-processor` (optional quoted labels)
- Balanced `{ }` braces (including nested blocks)
- `#` and `//` line comments
- `LF` / `CRLF` line endings (bare `\r` rejected)
- Control-byte rejection (including `0x7F`), escaped quotes, and unclosed string rejection

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/hcp-packer-hcl-cfg-hdr-pure-gs/hcp_packer_hcl_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/hcp-packer-hcl-cfg-hdr-pure-gs/hcp_packer_hcl_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x4843504b`)
