# redis-sentinel-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Redis Sentinel `sentinel.conf` configuration files.

## Supported Directives

- `port <1..65535>`
- `bind <ip>...` (IPv4 dotted-quad bounds check)
- `protected-mode <yes|no>`
- `daemonize <yes|no>`
- `dir <path>`
- `logfile <path|"">`
- `loglevel <debug|verbose|notice|warning>`
- `sentinel monitor <name> <ip> <port> <quorum>`
- `sentinel down-after-milliseconds <name> <ms>`
- `sentinel parallel-syncs <name> <num>`
- `sentinel failover-timeout <name> <ms>`
- `sentinel auth-pass <name> <pass>`
- `sentinel resolve-hostnames <yes|no>`
- `sentinel announce-hostnames <yes|no>`
- `#` comments, empty lines, `LF` / `CRLF` line endings, optional trailing newline

## Output Layout (`8192 x int32 LE`, `32768` B)

- Slot `0`: magic `0x52534e54` (`"RSNT"`)
- Slot `1`: `PASS` (`44`)
- Slot `2`: `FAIL` (`0`)
- Slot `3`: `TOTAL` (`44`)
- Slot `4`: `ALL_OK` (`1`)
- Slots `300..343`: per-vector pass flag (`1` = PASS)
- Slots `400..443`: per-vector error code (`0` when valid)

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/redis-sentinel-conf-hdr-pure-gs/redis_sentinel_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/redis-sentinel-conf-hdr-pure-gs/redis_sentinel_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Verified with:
- `bytes=29226`, `det=1`, `zero_libc=1`
- `sha256=d28bc8038f286abb74b15fe44858c3c19628b13e1502c68b9548effc3526a03e`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run stdout parity under `env -i PATH=""`: `f75c933b103c807263ec7fa698d8c66360e7353eec7b46b83e9b2b3e15cf4f5a`
- `MAGIC=0x52534e54 PASS=44 FAIL=0 TOTAL=44 ALL_OK=1 V300_SUM=44`
