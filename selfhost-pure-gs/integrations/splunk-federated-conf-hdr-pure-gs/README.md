# splunk-federated-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `federated.conf` federated search provider configuration headers.

## Allowlisted Keys (12)

1. `type`
2. `host`
3. `port`
4. `username`
5. `password`
6. `splunk_app`
7. `disabled`
8. `description`
9. `verify_ssl`
10. `timeout`
11. `proxy`
12. `ca_cert`

## Checks

- `[stanza]` header framing and `#`/`;` comment lines
- `LF` and `CRLF` line endings; bare `CR` rejection
- Strict key allowlist (case-sensitive) and duplicate key rejection via staged pending bit slot
- Tab (`0x09`) and ASCII control-byte (`<0x20`, `0x7f`) rejection
- 44 embedded test vectors (`44/44 PASS`), magic header `0x53504645` (`"SPFE"`)

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/splunk-federated-conf-hdr-pure-gs/splunk_federated_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/splunk-federated-conf-hdr-pure-gs/splunk_federated_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/splunk-federated-conf-hdr-pure-gs/SHA256SUMS
```

## Artifacts

- `splunk_federated_conf_hdr_pure_gs_gate.elf`: `82138` bytes, sha256 `7c4a1a080cb868ba9ab7637da345d838e720de845aab249fb11268ed7edb51cd` (`DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `splunk_federated_conf_hdr_pure_gs_gate.gs`: `35344` bytes, sha256 `57db75b65ef376151bf044d0949b7706307371868155b45f9d4dbe10a45d8ab9`
