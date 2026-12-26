# subuid-subgid-etc-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Linux `subuid(5)` / `subgid(5)` (`/etc/subuid`, `/etc/subgid`) subordinate UID/GID mapping tables.

## Specification
- Colon-separated 3-field entries: `<user_or_uid>:<start_id>:<count>`
- `user_or_uid`: POSIX username `[a-z_][a-z0-9_-]*` (length 1..32) or decimal UID `0..1000000000`
- `start_id`: decimal `0..1000000000` (no leading zeros except `0`)
- `count`: decimal `1..1000000000` (no leading zeros)
- Safe from bit-31 signed `i32` shifts/overflows (`end_id = start_id + count - 1 <= 1999999999`)
- Rejects duplicate `user_or_uid`, duplicate `start_id`, and overlapping ranges (up to 64 entries)
- Accepts `#` comment lines, empty lines, `LF` and `CRLF` line endings; rejects bare `CR`, control bytes, empty/blank-only/comment-only, and oversized (`>4096`) inputs

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile subuid_subgid_etc_hdr_pure_gs_gate.gs subuid_subgid_etc_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  env -i PATH="" ./subuid_subgid_etc_hdr_pure_gs_gate.elf
```

- Output ABI: `MAGIC=0x53554255` (`SUBU`), `PASS=48`, `FAIL=0`, `TOTAL=48`, `ALL_OK=1`
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Size: `` bytes
