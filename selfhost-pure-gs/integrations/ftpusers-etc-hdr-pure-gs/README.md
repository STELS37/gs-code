# ftpusers-etc-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Linux/BSD `ftpusers(5)` (`/etc/ftpusers`). Pivoted after confirming `services-etc-iana-hdr-pure-gs`, `protocols-etc-iana-hdr-pure-gs`, and `networks-etc-linux-hdr-pure-gs` already exist on `origin/main`.

## Specification
- One POSIX username per line: `[a-z_][a-z0-9_-]*` (length 1..32)
- Optional leading/trailing spaces/tabs, `#` comment lines, and blank lines permitted
- Rejects duplicate usernames (up to 64 entries), bare `CR`, control bytes, empty/blank-only/comment-only, and oversized (`>4096`) inputs
- Permits `LF` and `CRLF` line endings

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile ftpusers_etc_hdr_pure_gs_gate.gs ftpusers_etc_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  timeout 3s env -i PATH="" ./ftpusers_etc_hdr_pure_gs_gate.elf
```

- Output ABI: `MAGIC=0x46545055` (`FTPU`), `PASS=48`, `FAIL=0`, `TOTAL=48`, `ALL_OK=1`
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Size: `` bytes
