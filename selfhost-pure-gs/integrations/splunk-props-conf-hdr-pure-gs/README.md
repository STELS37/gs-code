# splunk-props-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `props.conf` event parsing and line-breaking configuration files.

## Scope

Validates `[stanza]` headers, `KEY = value` directives, and structural hygiene:
- Allowlisted keys: `SHOULD_LINEMERGE`, `LINE_BREAKER`, `TIME_PREFIX`, `TIME_FORMAT`, `MAX_TIMESTAMP_LOOKAHEAD`, `TRUNCATE`, `TZ`, `KV_MODE`, `CHARSET`, `EVENT_BREAKER`, `MAX_EVENTS`, `TRANSFORMS`
- `#` and `;` comments and blank lines
- `LF` and `CRLF` line endings
- Duplicate key rejection (pending bit staged in `s[207]` before flushing to seen bitmask `s[203]`)
- Tab and control-byte rejection

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/splunk-props-conf-hdr-pure-gs/splunk_props_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/splunk-props-conf-hdr-pure-gs/splunk_props_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- Binary: `splunk_props_conf_hdr_pure_gs_gate.elf` (`85,354` B)
- SHA-256: `cdc3556d16293d07fa388578ab55f3edb4206417be028feee14e26d83fa25b99`
- Source SHA-256 (`splunk_props_conf_hdr_pure_gs_gate.gs`): `9b08f0d36aab527093c311738d9212c2a0cf4073d478f917f9923f80da0b6d98`
- Determinism: `DET=true` (2× `--det-compile` under `env -i PATH=""`)
- Zero-libc: `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Header: `[1, 44, 44, 999, 1, 1, 1, 1397772370]` (`MAGIC=0x53505052` / `"SPPR"`)
- Self-tests: `44/44 PASS` (`5.60 ms` / `7.28 ms` at `nw=8192`, `timeout=3s`)
- 2-run stdout parity (`env -i PATH=""`): `a1fb68a50c11d9445cea703ade76bc8f7d7d2a7b81adf7c44ffd73c2aff1303f`
- Helper scripts added (`.sh`/`.py`/`.mjs`/`.c`): `0`
