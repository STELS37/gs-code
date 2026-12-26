# atlas-hcl-hdr-pure-gs

Standalone pure-GS zero-libc Ariga Atlas `atlas.hcl` HCL2 config validator (`selfhost-pure-gs/integrations/atlas-hcl-hdr-pure-gs/`).

## Scope

Validates Ariga Atlas database schema and migration HCL2 configuration headers (pivoted here because `terragrunt-hcl-cfg-hdr-pure-gs`, `terragrunt-root-hcl-hdr-pure-gs`, `vault-hcl-cfg-hdr-pure-gs`, and `nomad-hcl-cfg-hdr-pure-gs` already exist on `origin/main`):

- Allowlisted singleton blocks: `schema`, `migration`, `diff`, `lint`, `format` (duplicates and labels rejected)
- Allowlisted repeatable blocks: `env`, `variable`, `locals`, `data` (optional quoted label)
- Allowlisted singleton keys (`key = value`): `url`, `dev`, `src`, `dir`, `baseline`, `lock_timeout` (duplicate rejected)
- Pending slot staged in slot `1035` and flushed unconditionally into `1040..1050` upon block/assignment confirmation
- Balanced `{ }` braces (including nested blocks)
- `#` and `//` line comments
- `LF` / `CRLF` line endings (bare `\r` rejected)
- Control-byte rejection (including `0x7F`), escaped quotes, and unclosed string rejection

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/atlas-hcl-hdr-pure-gs/atlas_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/atlas-hcl-hdr-pure-gs/atlas_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x41544C53`)
