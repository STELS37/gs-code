# btrfs-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux Btrfs `btrfsmaintenance` (`/etc/sysconfig/btrfsmaintenance`) configuration files.

## Rules Verified
- 12 allowlisted singleton keys: `BTRFS_LOG_OUTPUT`, `BTRFS_SCRUB_MOUNTPOINTS`, `BTRFS_SCRUB_PERIOD`, `BTRFS_SCRUB_PRIORITY`, `BTRFS_SCRUB_READ_ONLY`, `BTRFS_BALANCE_MOUNTPOINTS`, `BTRFS_BALANCE_PERIOD`, `BTRFS_BALANCE_DUSAGE`, `BTRFS_BALANCE_MUSAGE`, `BTRFS_TRIM_MOUNTPOINTS`, `BTRFS_TRIM_PERIOD`, `BTRFS_ALLOW_CONCURRENCY`
- Duplicate key rejection
- Non-empty values and balanced quoted strings (including escaped quotes)
- `#` comments, `LF` and `CRLF` line endings (bare `CR` rejected)
- Control-byte rejection (`0x00..0x08`, `0x0B`, `0x0C`, `0x0E..0x1F`, `0x7F`)

## Build & Verification
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/btrfs-conf-hdr-pure-gs/btrfs_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/btrfs-conf-hdr-pure-gs/btrfs_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `` bytes
- SHA-256: ``
- Zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `46/46 PASS` (`MAGIC=0x42545246`)
- 2-run `timeout 3s env -i PATH=""` parity: ``
