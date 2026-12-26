# stl-bin-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier gate for the Binary STL 3D mesh format.

## Checks Enforced

- `buf_len >= 84` (rejects truncated headers)
- Rejects 80-byte headers starting with ASCII `"solid "` (ambiguous ASCII vs. Binary STL)
- LE32 `num_triangles` high-bit anti-overflow check (`b3 < 128`) and anti-bomb cap (`1 <= num_triangles <= 32`)
- Exact buffer length check: `84 + num_triangles * 50 == buf_len` (no truncation or trailing garbage)
- For every triangle (up to 32 checked):
  - All 12 IEEE-754 binary32 LE fields (3 normal + 9 vertex coords) checked for `exponent != 0xFF` (rejects `+Inf`, `-Inf`, `+qNaN`, `-qNaN`, `sNaN`)
  - Strict `attr_byte_count == 0` (rejects non-zero reserved attribute bytes)

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/stl-bin-hdr-pure-gs/stl_bin_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/stl-bin-hdr-pure-gs/stl_bin_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } \
  | env -i PATH="" ./selfhost-pure-gs/integrations/stl-bin-hdr-pure-gs/stl_bin_hdr_pure_gs_gate.elf > out.bin
```

Summary tuple at `s[7936..7943]`: `(0, 48, 48, 0, 47, 0, 1398033474, 1)` (`0x53544C42` = `"STLB"`).
