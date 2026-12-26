# Windows Minidump (`MDMP`) Header & Stream Directory Pure-GS Security Guard (`minidump-hdr-pure-gs`)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the Windows Minidump 32-byte Header (`MINIDUMP_HEADER`) and Stream Directory (`MINIDUMP_DIRECTORY`).

## Checks Enforced (48 tests)
- `buf_len >= 32`, LE signature `0x504D444D` (`"MDMP"`), `version & 0xFFFF == 0xA793`.
- `1 <= num_streams <= 64`, `timestamp != 0`.
- `stream_directory_rva >= 32` and `stream_directory_rva + num_streams * 12 <= buf_len` (overflow-guarded).
- `MINIDUMP_DIRECTORY` 12-byte entries: canonical `stream_type` allowlist `3..22` (plus `0` UnusedStream only when `data_size == 0`).
- Active stream payload bounds `rva + data_size <= buf_len`, anti-overlap against header/directory and pairwise across streams, MSB overflow protection.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile minidump_hdr_pure_gs_gate.gs minidump_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | env -i PATH="" ./minidump_hdr_pure_gs_gate.elf > out.bin
sha256sum -c SHA256SUMS
```

## Constraints
- Strict linear `s:ints` (no recursion, no nested `iterate`, no linear binding reuse, no signed i32 bit-31 shifts).
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true`, 2-run SHA-256 parity.
- Summary tuple at `s[7936..7943]` (byte offset `31744`): `(rc, pass, total, fail, fields, det_flag, 0x4D444D50, zero_libc)`.
