# logstash-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Elastic Logstash (`logstash.yml`) YAML configuration files.

## Scope

Validates top-level keys and structural hygiene:
- Allowlisted top-level keys: `node.name`, `path.data`, `path.logs`, `path.config`, `pipeline.workers`, `pipeline.batch.size`, `pipeline.batch.delay`, `http.host`, `http.port`, `log.level`, `queue.type`, `monitoring.enabled`
- `#` comments and blank lines
- `LF` and `CRLF` line endings
- Duplicate top-level key rejection (pending bit staged in `s[207]` before flushing to seen bitmask `s[203]`)
- Tab and control-byte rejection

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/logstash-yaml-cfg-hdr-pure-gs/logstash_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/logstash-yaml-cfg-hdr-pure-gs/logstash_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- Binary: `logstash_yaml_cfg_hdr_pure_gs_gate.elf` (`57,850` B)
- SHA-256: `27dc782ab6e8fc018f21934e23f19bf63d81f7791faedd1cc53591c31b96ee72`
- Source SHA-256 (`logstash_yaml_cfg_hdr_pure_gs_gate.gs`): `c5cdf9f2d86cdfc416eb3b7ec60125e6da6be8cc01f718309fbca4fa7c2790d6`
- Determinism: `DET=true` (2× `--det-compile` under `env -i PATH=""`)
- Zero-libc: `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Header: `[1, 44, 44, 999, 1, 1, 1, 1280530765]` (`MAGIC=0x4C53594D` / `"LSYM"`)
- Self-tests: `44/44 PASS` (`3.15 ms` at `nw=8192`, `timeout=3s`)
- 2-run stdout parity (`env -i PATH=""`): `b2009c28d1005112f95cf8b150b974a03c41d8be42d8d7476897e50c71460aae`
- Helper scripts added (`.sh`/`.py`/`.mjs`/`.c`): `0`
