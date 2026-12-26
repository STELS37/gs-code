# vault-listener-hcl-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for HashiCorp Vault listener `.hcl` configurations (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`).

## Scope

- **Allowlisted singleton blocks** (duplicates and labels rejected): `listener`, `tls`, `proxy_protocol`, `telemetry`, `profiling`, `flight_recorder`
- **Allowlisted repeatable blocks** (optional quoted label allowed): `tcp`, `unix`, `cors`
- **Allowlisted singleton keys** (duplicates rejected via staged pending slot `1035` flushed unconditionally to `1040..1051`): `address`, `cluster_address`, `tls_disable`, `tls_cert_file`, `tls_key_file`, `tls_min_version`
- **Syntax & safety checks**: balanced `{ }`, `#` and `//` comments, `LF`/`CRLF` line endings (bare `\r` rejected), control-byte and `0x7F` rejection, escaped quotes, unclosed string rejection.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/vault-listener-hcl-hdr-pure-gs/vault_listener_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-listener-hcl-hdr-pure-gs/vault_listener_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Run under `timeout 3s env -i PATH=""` with an 8-byte LE64 header (`8192`) followed by `32768` zero bytes on stdin. Output header `MAGIC=0x564C4953` (`VLIS`), `44/44` self-test vectors pass.

## Files

- `vault_listener_hcl_hdr_pure_gs_gate.gs` — pure-GS validator and 44 embedded test vectors
- `vault_listener_hcl_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 binary
- `SHA256SUMS` — checksum manifest
