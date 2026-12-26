# corosync-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Corosync HA cluster `/etc/corosync/corosync.conf` block configuration files.

## Rules Validated

- Allowlisted top-level blocks:
  - Singleton blocks (duplicates rejected): `totem`, `nodelist`, `quorum`, `logging`, `resources`
  - Repeatable blocks (multiple allowed): `interface`, `node`
- Unknown top-level block rejection.
- Empty / comments-only document rejection (at least one top-level block required).
- Block header syntax: top-level block name must be followed by `{` (optional spaces/tabs allowed before `{`).
- Balanced `{}` braces with depth limit 8 (rejects unclosed `{`, extra `}`, and nesting > 8).
- Nested blocks and `key: value` directives allowed inside blocks (`depth >= 1`).
- `#` full-line and inline comments supported.
- `LF` and `CRLF` line endings supported.
- Control bytes (`0x00..0x08`, `0x0B..0x0C`, `0x0E..0x1F`, `0x7F`) rejected.

## Build & ABI

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/corosync-conf-hdr-pure-gs/corosync_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/corosync-conf-hdr-pure-gs/corosync_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Runtime stdin: `struct.pack("<II", 8192, 0) + b"\x00" * 32768`
- Runtime stdout: `32768` bytes (`8192` little-endian `i32` slots)
- Result header at `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=1129467697)` (`0x43524f31`, `"CRO1"`)
- Per-test flags at `s[7944..7987]` (`1` = pass, `0` = fail)
