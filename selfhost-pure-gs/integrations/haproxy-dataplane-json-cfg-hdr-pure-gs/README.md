# haproxy-dataplane-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for HAProxy Data Plane API JSON configuration files.

## Rules Validated

- Root value must be a non-empty JSON object (`{ ... }`) with no trailing non-whitespace tokens.
- Allowlisted top-level JSON keys (12):
  - `config_version`
  - `name`
  - `dataplaneapi`
  - `haproxy`
  - `log_targets`
  - `syslog`
  - `cluster`
  - `service_discovery`
  - `userlist`
  - `transaction`
  - `runtime`
  - `stats`
- Duplicate top-level key rejection via bitmask tracking.
- Unknown top-level key rejection.
- Missing colon after top-level key rejection.
- Trailing comma rejection at root object level.
- Strict `{}`/`[]` brace and bracket balance with 16-level nesting stack (rejects mismatched `{]`/`[}`, unclosed delimiters, extra closing delimiters, and nesting > 16).
- String scanning with `\"` / `\\` escape handling; unclosed string rejection.
- Control-byte rejection (`0x00..0x08`, `0x0B..0x0C`, `0x0E..0x1F`, `0x7F` globally; all `0x00..0x1F` inside strings).

## Build & ABI

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/haproxy-dataplane-json-cfg-hdr-pure-gs/haproxy_dataplane_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/haproxy-dataplane-json-cfg-hdr-pure-gs/haproxy_dataplane_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Runtime stdin: `struct.pack("<II", 8192, 0) + b"\x00" * 32768`
- Runtime stdout: `32768` bytes (`8192` little-endian `i32` slots)
- Result header at `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=1212436529)` (`0x48445031`, `"HDP1"`)
- Per-test flags at `s[7944..7987]` (`1` = pass, `0` = fail)
