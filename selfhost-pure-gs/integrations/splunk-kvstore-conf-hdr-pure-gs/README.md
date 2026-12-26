# splunk-kvstore-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `kvstore.conf` KV Store configuration headers.

## Allowlisted Keys (12)

1. `port`
2. `disabled`
3. `replicaset`
4. `replication_port`
5. `dbPath`
6. `storageEngine`
7. `wiredTigerCacheSize`
8. `maxConnections`
9. `logLevel`
10. `sslVerifyServerCert`
11. `sslCertPath`
12. `description`

## Checks

- `[stanza]` header framing and `#`/`;` comment lines
- `LF` and `CRLF` line endings; bare `CR` rejection
- Strict key allowlist (case-sensitive) and duplicate key rejection via staged pending bit slot
- Tab (`0x09`) and ASCII control-byte (`<0x20`, `0x7f`) rejection
- 44 embedded test vectors (`44/44 PASS`), magic header `0x53504B56` (`"SPKV"`)

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/splunk-kvstore-conf-hdr-pure-gs/splunk_kvstore_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/splunk-kvstore-conf-hdr-pure-gs/splunk_kvstore_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/splunk-kvstore-conf-hdr-pure-gs/SHA256SUMS
```

## Artifacts

- `splunk_kvstore_conf_hdr_pure_gs_gate.elf`: `90810` bytes, sha256 `7e4bb8bbdb9fb7f66da4404d9902926ffef6f7075eebc416468a8b526c60c48a` (`DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `splunk_kvstore_conf_hdr_pure_gs_gate.gs`: `40981` bytes, sha256 `ebe3f94c601d41f4a3f9e149065ddb313787e55666f18e38d0c372a412c0b856`
