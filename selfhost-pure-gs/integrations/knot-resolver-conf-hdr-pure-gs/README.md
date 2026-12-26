# knot-resolver-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for CZ.NIC Knot Resolver `kresd.conf` / YAML-style resolver configuration files.

## Scope & Validation Rules
- Allowlisted directives (both `:` and `=` separators accepted):
  - Repeatable: `network.listen`, `modules`, `trust_anchors`, `policy`
  - Singleton (duplicate rejected):
    - `user`, `cache.size`, `rundir` (non-empty string)
    - `net.ipv6`, `net.ipv4`, `verbose` (`true|false|yes|no`)
    - `log_level` (`crit|err|warning|notice|info|debug`)
    - `workers` (integer `1..256`, no leading zero)
- Comments: full-line `--` (Lua-style) and `#` (YAML-style), plus blank lines accepted.
- Line endings: `LF` and `CRLF` accepted; bare `CR` and ASCII control bytes rejected.
- Trailing spaces/tabs on values trimmed prior to enum/range validation.

## Build & Determinism
Compiled with `gs_driver_p3.elf --det-compile`:

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/knot-resolver-conf-hdr-pure-gs/knot_resolver_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/knot-resolver-conf-hdr-pure-gs/knot_resolver_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary: `knot_resolver_conf_hdr_pure_gs_gate.elf`
- Size: `22698` bytes
- ELF64 SHA-256 (`DET=true`): `f894aa5914f193d7bb11a0b1b07c34979e1433cfe45de7643c31791c84888c28`
- Linkage: static zero-libc (`zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)

## Verification
- Embedded test suite: `MAGIC=0x4b524553` `PASS=44 FAIL=0 TOTAL=44 ALL_OK=1 VSUM=44`
- 2-run runtime parity under `env -i PATH=""` (`32768` B stdout, `RC=0,0`): `cf6e520fc73e21d95398560bdaed36cb2c5ee941d32755ec950b400acef64cf8`
