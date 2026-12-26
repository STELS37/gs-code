# 2mg-apple2-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc Apple II Universal Disk Image (`.2mg`) 64-byte `"2IMG"` header validator gate (`BL-051`).

## Coverage

- Framing & magic: `buf_len >= 64`, exact 4-byte ASCII magic `"2IMG"` (`32 49 4D 47`), printable ASCII `creator_id` (`0x20..0x7E`).
- Header fields: LE16 `header_size == 64`, LE16 `version == 1`, LE32 `image_format` in `{0, 1, 2}` (DOS 3.3 / ProDOS / NIB), LE32 `flags`, LE32 `num_blocks`.
- Bounds & overflow guards: rejects bit-31 set on all LE32 fields (`image_format`, `flags`, `num_blocks`, `data_offset`, `data_len`, `comment_offset`, `comment_len`, `creator_offset`, `creator_len`), requires `data_offset >= 64` and `data_len >= 1`, validates `data`, optional `comment`, and optional `creator` ranges inside `buf_len` using subtraction-safe bounds, and enforces pairwise non-overlap across all three regions.
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero libc dependencies.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/2mg-apple2-hdr-pure-gs/2mg_apple2_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/2mg-apple2-hdr-pure-gs/2mg_apple2_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=44, total=44, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x32494d47)`.
2-run SHA-256 output parity: `bb3efdbe9c5d00f4bceabb56ca53956d8f56b7ead9b92e1ee734367e1dda97a5`.
