# tflint-hcl-cfg-hdr-pure-gs

Standalone pure-GS zero-libc TFLint `.tflint.hcl` HCL2 config validator (`selfhost-pure-gs/integrations/tflint-hcl-cfg-hdr-pure-gs/`).

## Scope

Validates TFLint `.tflint.hcl` configuration files:

- Allowlisted singleton block: `config` (duplicate and labels rejected)
- Allowlisted repeatable blocks: `plugin`, `rule`, `module` (optional quoted label)
- Allowlisted singleton keys (`key = value`): `enabled`, `version`, `source`, `format`, `call_module_type`, `force`, `disabled_by_default` (duplicate rejected)
- Balanced `{ }` braces (including nested blocks)
- `#` and `//` line comments
- `LF` / `CRLF` line endings (bare `\r` rejected)
- Control-byte rejection (including `0x7F`), escaped quotes, and unclosed string rejection

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/tflint-hcl-cfg-hdr-pure-gs/tflint_hcl_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/tflint-hcl-cfg-hdr-pure-gs/tflint_hcl_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x54464c54`)
