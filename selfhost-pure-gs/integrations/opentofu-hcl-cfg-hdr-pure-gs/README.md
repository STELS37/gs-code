# opentofu-hcl-cfg-hdr-pure-gs

Standalone pure-GS zero-libc OpenTofu (`.tofu`) HCL2 configuration block validator (`selfhost-pure-gs/integrations/opentofu-hcl-cfg-hdr-pure-gs/`).

## Scope

Validates OpenTofu HCL2 configuration blocks:

- Allowlisted top-level blocks with exact quoted label counts:
  - 0 labels: `terraform`, `locals`, `moved`, `import`, `removed`
  - 1 label: `provider`, `variable`, `output`, `module`, `check`
  - 2 labels: `resource`, `data`
- Empty label rejection (`""`), unknown block rejection
- Balanced `{ }` braces (including nested blocks and braces inside strings)
- `#` and `//` line comments
- `LF` / `CRLF` line endings (bare `\r` rejected)
- Control-byte rejection (including `0x7F`) and escaped quotes

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/opentofu-hcl-cfg-hdr-pure-gs/opentofu_hcl_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/opentofu-hcl-cfg-hdr-pure-gs/opentofu_hcl_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x544F4655`)
