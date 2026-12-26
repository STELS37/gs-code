# vault-telemetry-hcl-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Vault telemetry `.hcl` config validator (`selfhost-pure-gs/integrations/vault-telemetry-hcl-hdr-pure-gs/`).

## Scope

Validates HashiCorp Vault telemetry HCL2 configuration headers (pivoted from existing `terraform-backend-hcl-hdr-pure-gs`, `consul-service-hcl-hdr-pure-gs`, and `nomad-job-hcl-hdr-pure-gs`):

- Allowlisted singleton blocks: `telemetry`, `prometheus`, `statsd`, `dogstatsd`, `cirron`, `stackdriver` (duplicates and labels rejected)
- Allowlisted repeatable blocks: `metric`, `filter`, `sink` (optional quoted label)
- Allowlisted singleton keys (`key = value`): `prometheus_retention_time`, `disable_hostname`, `enable_hostname_label`, `metrics_prefix`, `statsd_address`, `dogstatsd_addr` (duplicate rejected)
- Pending slot staged in slot `1035` and flushed unconditionally into `1040..1051` upon block/assignment confirmation
- Balanced `{ }` braces (including nested blocks)
- `#` and `//` line comments
- `LF` / `CRLF` line endings (bare `\r` rejected)
- Control-byte rejection (including `0x7F`), escaped quotes, and unclosed string rejection

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vault-telemetry-hcl-hdr-pure-gs/vault_telemetry_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-telemetry-hcl-hdr-pure-gs/vault_telemetry_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x5654454C`)
