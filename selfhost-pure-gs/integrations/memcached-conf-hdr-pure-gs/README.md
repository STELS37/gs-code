# memcached-conf-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Memcached `/etc/memcached.conf` CLI-style configuration files.

## Rules Validated
- Boolean flags (no argument): `-d`, `-v`.
- Value flags (single required argument):
  - `-m <MB>`: integer `1..1048576`.
  - `-p <port>`: integer `0..65535`.
  - `-U <udp_port>`: integer `0..65535`.
  - `-u <user>`: `[a-zA-Z_][a-zA-Z0-9_-]*` (max 32).
  - `-l <ip>`: strict IPv4 `a.b.c.d` (`0..255` per octet).
  - `-c <maxconn>`: integer `1..65535`.
  - `-P <pidfile>`: absolute path starting with `/` (len `2..64`).
  - `-t <threads>`: integer `1..256`.
  - `-I <slab_max>`: `<digits>[k|K|m|M]?` (`>= 1`).
- Framing: `#` comments (line-start and trailing after flag/arg), blank lines, `LF` and `CRLF` endings, strict ASCII safety (`\t`, `\n`, `\r`, `32..126`), input bounds `1..4096`.
- Rejects empty/comment-only/oversized inputs, unknown/duplicate flags, missing/extra args, out-of-range values, invalid usernames/IPv4/pidfiles/slabs, stray `\r`, and control/non-ASCII bytes.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/memcached-conf-hdr-pure-gs/memcached_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/memcached-conf-hdr-pure-gs/memcached_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Output tuple (`vals[7936..7943]`): magic `0x4D434143` (`"MCAC"` = `1296253251`), `passed=46`, `total=46`, `failed=0`.
