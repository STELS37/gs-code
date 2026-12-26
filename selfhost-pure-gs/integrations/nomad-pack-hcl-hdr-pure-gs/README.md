# nomad-pack-hcl-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Nomad Pack `metadata.hcl` HCL2 validator (`selfhost-pure-gs/integrations/nomad-pack-hcl-hdr-pure-gs/`).

## Scope

Validates HashiCorp Nomad Pack HCL2 metadata files (pivoted from existing `nomad-hcl-cfg-hdr-pure-gs`, `vault-hcl-cfg-hdr-pure-gs`, and `consul-hcl-cfg-hdr-pure-gs`):

- Allowlisted top-level singleton blocks: `app`, `pack`, `integration`, `registry` (duplicates and labels rejected)
- Allowlisted repeatable block: `variable` (optional quoted label)
- Allowlisted top-level singleton keys (`key = value`): `name`, `description`, `version`, `url`, `author` (duplicate rejected)
- Balanced `{ }` braces (including nested blocks)
- `#` and `//` line comments
- `LF` / `CRLF` line endings (bare `\r` rejected)
- Control-byte rejection (including `0x7F`), escaped quotes, and unclosed string rejection

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/nomad-pack-hcl-hdr-pure-gs/nomad_pack_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/nomad-pack-hcl-hdr-pure-gs/nomad_pack_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x4e504b31`)
