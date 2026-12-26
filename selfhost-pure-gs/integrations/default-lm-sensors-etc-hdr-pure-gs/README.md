# default-lm-sensors-etc-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Debian/Ubuntu `/etc/default/lm-sensors`.

- Allowlisted keys (12): `HWMON_MODULES`, `BUS_MODULES`, `MODULES`, `MODULES_0`, `MODULE_0`, `MODULE_1`, `ENABLED`, `VERBOSE`, `DEBUG`, `LOGFILE`, `PIDFILE`, `OPTIONS`
- Supports `#` comments, blank lines, `LF` / `CRLF`, unquoted and double-quoted values
- Rejects unknown keys, duplicate keys (via staged pending slot flushed on valid EOL), empty unquoted values, missing `=`, bare `CR`, control bytes (`< 0x20` other than `\t`/`\r`/`\n`, and `0x7f`), unclosed quotes
- Magic (`slot 16006`): `1145851219` (`"DLMS"`)
- Self-tests: `44/44 PASS` (`STATUS=1`, `PASSED_SLOT=44`)
- Binary: `default_lm_sensors_etc_hdr_pure_gs_gate.elf` (`72042` B, SHA-256 `92301c3bd350d99e796e247eee92f50c00d43ddc08a53e79d8811f80db4f83ae`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- 2-run parity (`timeout 3s env -i PATH=""`, 65,536 B): `c2ef3f817d01749d4bddfd63abb583159cb981cd8c72d9fac776e482741f37a0`
