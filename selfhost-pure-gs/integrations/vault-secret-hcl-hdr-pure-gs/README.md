# vault-secret-hcl-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Vault secrets engine `.hcl` config validator (`selfhost-pure-gs/integrations/vault-secret-hcl-hdr-pure-gs/`).

## Scope

Validates HashiCorp Vault secrets engine HCL2 configuration headers:

- Allowlisted singleton blocks: `secrets`, `tune`, `storage`, `telemetry`, `audit`, `ha_storage` (duplicates and labels rejected)
- Allowlisted repeatable blocks: `role`, `mount`, `plugin` (optional quoted label)
- Allowlisted singleton keys (`key = value`): `path`, `type`, `description`, `default_lease_ttl`, `max_lease_ttl`, `seal_wrap` (duplicate rejected)
- Pending slot staged in slot `1035` and flushed unconditionally into `1040..1051` upon block/assignment confirmation
- Balanced `{ }` braces (including nested blocks)
- `#` and `//` line comments
- `LF` / `CRLF` line endings (bare `\r` rejected)
- Control-byte rejection (including `0x7F`), escaped quotes, and unclosed string rejection

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vault-secret-hcl-hdr-pure-gs/vault_secret_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-secret-hcl-hdr-pure-gs/vault_secret_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x56534543`)
