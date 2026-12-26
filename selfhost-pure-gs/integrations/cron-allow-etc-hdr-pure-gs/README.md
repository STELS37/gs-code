# cron-allow-etc-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Linux/BSD `cron.allow(5)` (`/etc/cron.allow` and `/etc/cron.deny`).

## Specification
- One POSIX username per non-blank, non-comment line: `[a-z_][a-z0-9_-]*`, length `1..32`, unique across entries (up to 64, checked in a flat second pass with dual modular hash pair mod `1000003` / `1000033`)
- Optional horizontal whitespace (` `, `\t`) around username
- Optional `#` comment lines and inline comments
- `LF` and `CRLF` line endings; rejects bare `CR`
- Rejects duplicate usernames, extra tokens, control bytes (`< 32` except HT/LF/CR) and `>= 127`
- Rejects empty, blank-only, comment-only, and oversized (`> 4096`) inputs

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile cron_allow_etc_hdr_pure_gs_gate.gs cron_allow_etc_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  timeout 3s env -i PATH="" ./cron_allow_etc_hdr_pure_gs_gate.elf
```

- Output ABI: `MAGIC=0x43524F4E` (`CRON`), `PASS=48`, `FAIL=0`, `TOTAL=48`, `ALL_OK=1`
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Size: `484074` bytes
