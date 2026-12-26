# zfs-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for OpenZFS `/etc/zfs/zed.d/zed.rc` event daemon configuration files (pivoted from existing `crypttab-linux-hdr-pure-gs`).

## Rules Verified
- 17 allowlisted singleton keys (`ZED_DEBUG_LOG`, `ZED_EMAIL_ADDR`, `ZED_EMAIL_PROG`, `ZED_EMAIL_OPTS`, `ZED_LOCKDIR`, `ZED_NOTIFY_INTERVAL_SECS`, `ZED_NOTIFY_VERBOSE`, `ZED_NOTIFY_DATA`, `ZED_RUNDIR`, `ZED_SYSLOG_PRIORITY`, `ZED_SYSLOG_TAG`, `ZED_SPARE_ON_CHECKSUM_ERRORS`, `ZED_SPARE_ON_IO_ERRORS`, `ZED_USE_ENCLOSURE_LEDS`, `ZED_SCRUB_AFTER_RESILVER`, `ZED_POWER_OFF_ENCLOSURE_SLOTS`, `ZED_PATH_ALIAS`)
- Duplicate key rejection
- Non-empty values and balanced quoted strings
- `#` comments, `LF` and `CRLF` line endings (bare `CR` rejected)
- Control-byte rejection (`0x00..0x08`, `0x0B`, `0x0C`, `0x0E..0x1F`, `0x7F`)

## Build & Verification
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/zfs-conf-hdr-pure-gs/zfs_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/zfs-conf-hdr-pure-gs/zfs_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `` bytes
- SHA-256: ``
- Zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `46/46 PASS` (`MAGIC=0x5A454452`)
- 2-run `timeout 3s env -i PATH=""` parity: ``
