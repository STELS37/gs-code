# pam-limits-conf-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Linux `limits.conf(5)` (`/etc/security/limits.conf`). Pivoted from `login-defs-etc-hdr-pure-gs` (already present on `origin/main`).

## Specification
- Whitespace-separated 4-field entries: `<domain> <type> <item> <value>`
- `domain`: `*`, `%`, `%group`, `@group`, username `[a-z_][a-z0-9_-]*` (length 1..32), or decimal UID
- `type`: `soft`, `hard`, or `-`
- `item`: `core`, `data`, `fsize`, `memlock`, `nofile`, `rss`, `stack`, `cpu`, `nproc`, `as`, `maxlogins`, `maxsyslogins`, `priority`, `locks`, `sigpending`, `msgqueue`, `nice`, `rtprio`, `rttime`
- `value`: `unlimited`, `-1`, or `0..1000000000` (`-20..19` for `nice`/`priority`)
- Rejects duplicate `(domain, type, item)` triples (up to 64 entries), bare `CR`, control bytes, empty/blank-only/comment-only, and oversized (`>4096`) inputs
- Permits `#` comments, blank lines, and `LF`/`CRLF` line endings

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile pam_limits_conf_hdr_pure_gs_gate.gs pam_limits_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  env -i PATH="" ./pam_limits_conf_hdr_pure_gs_gate.elf
```

- Output ABI: `MAGIC=0x50414D4C` (`PAML`), `PASS=48`, `FAIL=0`, `TOTAL=48`, `ALL_OK=1`
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Size: `` bytes
