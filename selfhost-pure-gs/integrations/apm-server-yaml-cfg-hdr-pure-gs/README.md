# apm-server-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Elastic APM Server (`apm-server.yml`) YAML configuration files.

## Scope

Validates top-level keys and structural hygiene:
- Allowlisted top-level keys: `apm-server.host`, `apm-server.secret_token`, `apm-server.max_unzipped_size`, `apm-server.rum.enabled`, `apm-server.kibana`, `output.elasticsearch`, `output.logstash`, `queue.mem`, `logging`, `monitoring`, `name`, `tags`
- `#` comments and blank lines
- `LF` and `CRLF` line endings
- Duplicate top-level key rejection (pending bit staged in `s[207]` before flushing to seen bitmask `s[203]`)
- Tab and control-byte rejection

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/apm-server-yaml-cfg-hdr-pure-gs/apm_server_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/apm-server-yaml-cfg-hdr-pure-gs/apm_server_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- Binary: `apm_server_yaml_cfg_hdr_pure_gs_gate.elf` (`59,370` B)
- SHA-256: `0bc947bdcb0c676604f0607b8489d1c687bc3e69661d1885a30c2978d6399b2a`
- Source SHA-256 (`apm_server_yaml_cfg_hdr_pure_gs_gate.gs`): `07a1fe8165ad28a5d0e4c9b398b2fb89e5b8d05967d9dbb2ee2ce3104e05de1e`
- Determinism: `DET=true` (2× `--det-compile` under `env -i PATH=""`)
- Zero-libc: `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Header: `[1, 44, 44, 999, 1, 1, 1, 1095781715]` (`MAGIC=0x41504D53` / `"APMS"`)
- Self-tests: `44/44 PASS` (`4.17 ms` at `nw=8192`, `timeout=3s`)
- 2-run stdout parity (`env -i PATH=""`): `5408845bff5cc8342b49234f996d598429ff66e10cf5de0cf9489343df89ebac`
- Helper scripts added (`.sh`/`.py`/`.mjs`/`.c`): `0`
