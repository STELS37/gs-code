# envconsul-hcl-cfg-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Envconsul HCL configuration validator (`selfhost-pure-gs/integrations/envconsul-hcl-cfg-hdr-pure-gs/`).

## Scope

Validates HashiCorp Envconsul HCL configuration files:

- Allowlisted top-level singleton blocks: `consul`, `vault`, `auth`, `exec` (duplicate rejected)
- Allowlisted repeatable blocks: `secret`, `prefix`
- Allowlisted top-level singleton keys (`key = value`): `log_level`, `pid_file`, `max_stale`, `pristine`, `sanitize`, `upcase`, `reload_signal`, `kill_signal` (duplicate rejected)
- Balanced `{ }` braces (including nested blocks)
- `#` and `//` line comments
- `LF` / `CRLF` line endings (bare `\r` rejected)
- Control-byte rejection (including `0x7F`) and unclosed string rejection

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/envconsul-hcl-cfg-hdr-pure-gs/envconsul_hcl_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/envconsul-hcl-cfg-hdr-pure-gs/envconsul_hcl_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x454E5643`)
