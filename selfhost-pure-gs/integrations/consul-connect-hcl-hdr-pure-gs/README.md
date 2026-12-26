# consul-connect-hcl-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for HashiCorp Consul Connect service mesh `.hcl` configurations (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`).

## Scope

- **Allowlisted singleton blocks** (duplicates and labels rejected): `connect`, `ca_provider`, `ca_config`, `proxy`, `mesh_gateway`, `transparent_proxy`
- **Allowlisted repeatable blocks** (optional quoted label allowed): `intention`, `upstream`, `listener`
- **Allowlisted singleton keys** (duplicates rejected via staged pending slot `1035` flushed unconditionally to `1040..1050`): `enabled`, `connect_sidecar_port`, `leaf_cert_ttl`, `rotation_period`, `intermediate_cert_ttl` (note: `ca_provider` is registered in the flat matcher as a singleton block).
- **Syntax & safety checks**: balanced `{ }`, `#` and `//` comments, `LF`/`CRLF` line endings (bare `\r` rejected), control-byte and `0x7F` rejection, escaped quotes, unclosed string rejection.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/consul-connect-hcl-hdr-pure-gs/consul_connect_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/consul-connect-hcl-hdr-pure-gs/consul_connect_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Run under `timeout 3s env -i PATH=""` with an 8-byte LE64 header (`8192`) followed by `32768` zero bytes on stdin. Output header `MAGIC=0x43434F4E` (`CCON`), `44/44` self-test vectors pass.

## Files

- `consul_connect_hcl_hdr_pure_gs_gate.gs` — pure-GS validator and 44 embedded test vectors
- `consul_connect_hcl_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 binary
- `SHA256SUMS` — checksum manifest
