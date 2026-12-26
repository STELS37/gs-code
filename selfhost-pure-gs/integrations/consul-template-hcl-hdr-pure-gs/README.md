# consul-template-hcl-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Consul Template HCL configuration validator (`selfhost-pure-gs/integrations/consul-template-hcl-hdr-pure-gs/`).

## Scope

Validates HashiCorp Consul Template HCL configuration files:

- Allowlisted top-level singleton blocks: `consul`, `vault`, `syslog`, `deduplicate`, `exec` (duplicate rejected)
- Allowlisted singleton block or scalar key: `wait` (duplicate rejected)
- Allowlisted repeatable block: `template`
- Allowlisted top-level singleton keys (`key = value`): `log_level`, `pid_file`, `reload_signal`, `kill_signal`, `max_stale`, `err_on_failed_lookup` (duplicate rejected)
- Balanced `{ }` braces (including nested blocks)
- `#` and `//` line comments
- `LF` / `CRLF` line endings (bare `\r` rejected)
- Control-byte rejection (including `0x7F`) and unclosed string rejection

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/consul-template-hcl-hdr-pure-gs/consul_template_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/consul-template-hcl-hdr-pure-gs/consul_template_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x43544D50`)
