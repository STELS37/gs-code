# systemd-zram-generator-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `zram-generator.conf(5)` (`/etc/systemd/zram-generator.conf`) INI configuration files.

Note: `systemd-resolved-ini-hdr-pure-gs`, `systemd-timesyncd-ini-hdr-pure-gs`, and `systemd-sleep-ini-hdr-pure-gs` already existed on `origin/main`, so this gate covers the unique `zram-generator.conf(5)` subsystem.

## Scope
- Sections: `[zramN]` (where `N` is `0..9`, required at least one; duplicate `[zramN]` rejected)
- Allowlisted keys (duplicate key in same section rejected):
  - `zram-size` (non-empty printable ASCII expression/size)
  - `zram-resident-limit` (non-empty printable ASCII)
  - `compression-algorithm` (`lzo`, `lzo-rle`, `lz4`, `lz4hc`, `zstd`, `deflate`, `842`)
  - `swap-priority` (integer `-1..32767`)
  - `mount-point` (absolute path starting with `/`)
  - `fs-type` (`ext2`, `ext4`, `xfs`, `btrfs`, `vfat`)
  - `options` (non-empty printable ASCII)
  - `host-memory-limit` (positive decimal integer `>= 1`)
  - `writeback-device` (absolute path starting with `/`)
- Comments: `#` and `;` full-line comments, blank lines, `LF` and `CRLF` line endings
- Rejects control bytes, empty/oversized input (`>256` bytes), missing section, unknown/duplicate section or key, key before section, missing `=`, empty values, and invalid enum/numeric/path values

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  systemd_zram_generator_conf_hdr_pure_gs_gate.gs \
  systemd_zram_generator_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- Geometry: `8192` `i32` words (`32768` bytes stdout under `env -i PATH=""`)
- Header `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x5a524d31)`
- Per-test flags: `s[7944..7987]` (`1` = PASS)
