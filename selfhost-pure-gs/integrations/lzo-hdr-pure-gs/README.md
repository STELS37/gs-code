# lzop (`.lzo`) Container Header & Block Framing Pure-GS Security Guard (`lzo-hdr-pure-gs`)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the `lzop` (`.lzo`) container header and block framing.

## Checks Enforced (48 tests)
- Exact 9-byte magic `89 4C 5A 4F 00 0D 0A 1A 0A`.
- `version >= 0x0940`, `0 < version_needed <= version`.
- `method` allowlist `{1` (LZO1X_1), `2` (LZO1X_1_15), `3` (LZO1X_999)`}`, `level` in `1..9`.
- `flags` optional checksum sizing (`F_ADLER32_D`, `F_ADLER32_C`, `F_CRC32_D`, `F_CRC32_C`, `F_H_FILTER`).
- Filename validation: printable ASCII (`0x20..0x7E`), rejects `/`, `\`, control bytes, and `..` traversal.
- Block walker (capped at 16 blocks): BE32 `dst_len <= 262144` (anti-bomb), `0 < src_len <= dst_len`, zero-length EOF terminator with exact buffer consumption, rejects truncation/trailing garbage/overflow.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile lzo_hdr_pure_gs_gate.gs lzo_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | env -i PATH="" ./lzo_hdr_pure_gs_gate.elf > out.bin
sha256sum -c SHA256SUMS
```

## Constraints
- Strict linear `s:ints` (no recursion, no nested `iterate`, no linear binding reuse, no signed i32 bit-31 shifts).
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true`, 2-run SHA-256 parity.
- Summary tuple at `s[7936..7943]` (byte offset `31744`): `(rc, pass, total, fail, fields, det_flag, 0x4C5A4F50, zero_libc)`.
