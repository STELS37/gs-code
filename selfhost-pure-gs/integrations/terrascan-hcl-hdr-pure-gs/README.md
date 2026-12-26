# terrascan-hcl-hdr-pure-gs

Standalone pure-GS zero-libc Tenable Terrascan config HCL validator (`selfhost-pure-gs/integrations/terrascan-hcl-hdr-pure-gs/`).

## Scope

Validates Tenable Terrascan scanner configuration headers:

- Allowlisted singleton blocks: `severity`, `category`, `policy`, `notifications`, `k8s-admission-control` (duplicates and labels rejected)
- Allowlisted repeatable blocks: `rules` (optional quoted label)
- Allowlisted singleton keys (`key = value`): `level`, `repo_url`, `repo_type`, `branch`, `local_path`, `scan_rules`, `skip_rules` (duplicate rejected)
- Balanced `{ }` braces (including nested blocks)
- `#` and `//` line comments
- `LF` / `CRLF` line endings (bare `\r` rejected)
- Control-byte rejection (including `0x7F`), escaped quotes, and unclosed string rejection

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/terrascan-hcl-hdr-pure-gs/terrascan_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/terrascan-hcl-hdr-pure-gs/terrascan_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x5453434E`)
