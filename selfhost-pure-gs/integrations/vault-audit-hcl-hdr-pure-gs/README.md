# vault-audit-hcl-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Vault audit device `.hcl` config validator (`selfhost-pure-gs/integrations/vault-audit-hcl-hdr-pure-gs/`).

## Scope

Validates HashiCorp Vault audit device HCL2 configuration headers:

- Allowlisted singleton blocks: `vault`, `audit`, `telemetry`, `storage`, `listener`, `ui` (duplicates and labels rejected)
- Allowlisted repeatable blocks: `file`, `syslog`, `socket` (optional quoted label)
- Allowlisted singleton keys (`key = value`): `path`, `type`, `description`, `log_raw`, `hmac_accessor`, `format` (duplicate rejected)
- Pending slot staged in slot `1035` and flushed unconditionally into `1040..1051` upon block/assignment confirmation
- Balanced `{ }` braces (including nested blocks)
- `#` and `//` line comments
- `LF` / `CRLF` line endings (bare `\r` rejected)
- Control-byte rejection (including `0x7F`), escaped quotes, and unclosed string rejection

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vault-audit-hcl-hdr-pure-gs/vault_audit_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-audit-hcl-hdr-pure-gs/vault_audit_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x56415544`)
