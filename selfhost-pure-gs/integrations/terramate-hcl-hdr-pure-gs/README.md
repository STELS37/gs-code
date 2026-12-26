# terramate-hcl-hdr-pure-gs

Standalone pure-GS zero-libc Terramate `terramate.tm.hcl` HCL2 config validator (`selfhost-pure-gs/integrations/terramate-hcl-hdr-pure-gs/`).

## Scope

Validates Terramate IaC orchestration HCL2 configuration headers (pivoted here because `waypoint-hcl-cfg-hdr-pure-gs`, `boundary-hcl-cfg-hdr-pure-gs`, and `consul-hcl-cfg-hdr-pure-gs` already exist on `origin/main`):

- Allowlisted singleton blocks: `terramate`, `config`, `cloud`, `git`, `run`, `check` (duplicates and labels rejected)
- Allowlisted repeatable blocks: `stack`, `globals`, `generate_hcl`, `generate_file`, `script` (optional quoted label)
- Allowlisted singleton keys (`key = value`): `required_version`, `default_branch`, `name`, `description`, `id`, `env` (duplicate rejected)
- Pending slot staged in slot `1035` and flushed unconditionally into `1040..1051` upon block/assignment confirmation
- Balanced `{ }` braces (including nested blocks)
- `#` and `//` line comments
- `LF` / `CRLF` line endings (bare `\r` rejected)
- Control-byte rejection (including `0x7F`), escaped quotes, and unclosed string rejection

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/terramate-hcl-hdr-pure-gs/terramate_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/terramate-hcl-hdr-pure-gs/terramate_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x544D5445`)
