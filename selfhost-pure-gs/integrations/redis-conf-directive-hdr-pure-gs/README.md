# redis-conf-directive-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Redis `redis.conf` directive parser and bounds validator (`MAGIC=0x52444346` `"RDCF"`).

## Scope

Validates ASCII `redis.conf` configuration snippets (`LF`/`CRLF`, `#` comments, single/double-quoted tokens):

- **Allowlisted directives** (case-insensitive):
  - `port <0..65535>`
  - `bind <addr> [<addr> ...]`
  - `protected-mode <yes|no>`
  - `timeout <>=0>`
  - `tcp-keepalive <>=0>`
  - `databases <>=1>`
  - `loglevel <debug|verbose|notice|warning>`
  - `daemonize <yes|no>`
  - `maxmemory <uint[b|kb|mb|gb|k|m|g]>`
  - `maxmemory-policy <volatile-lru|allkeys-lru|volatile-lfu|allkeys-lfu|volatile-random|allkeys-random|volatile-ttl|noeviction>`
  - `appendonly <yes|no>`
  - `appendfsync <always|everysec|no>`
  - `save <seconds>=0 <changes>=0` or `save ""`
- **Rejections (fail-closed)**:
  - `err=1`: empty config (no active directives)
  - `err=2`: control byte outside printable ASCII / HT / LF / CR
  - `err=3`: unterminated quote (`"` or `'`)
  - `err=4`: unknown directive
  - `err=5`: missing argument or wrong arity
  - `err=6`: invalid numeric syntax or out-of-range value (`port > 65535`, `databases == 0`, negative value, bad `maxmemory` suffix)
  - `err=7`: invalid enum value
  - `err=8`: line/token limit exceeded

## Build & Verify

Compiled deterministically with `gs_driver_p3.elf --det-compile`:

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/redis-conf-directive-hdr-pure-gs/redis_conf_directive_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/redis-conf-directive-hdr-pure-gs/redis_conf_directive_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs `8192 x int32 LE` (`32768` B) on stdout under `env -i PATH=""`:
- Slot `0`: `0x52444346` (`"RDCF"`)
- Slot `1`: `PASS` count
- Slot `2`: `FAIL` count
- Slot `3`: `TOTAL` count (`44`)
- Slot `4`: `ALL_OK` (`1` iff `FAIL==0 && PASS==TOTAL && TOTAL>=42`)
- Slots `300..343`: per-vector pass flag (`1=PASS, 0=FAIL`)
- Slots `400..443`: per-vector actual error code
