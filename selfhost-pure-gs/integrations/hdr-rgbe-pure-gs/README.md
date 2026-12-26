# hdr-rgbe-pure-gs

Standalone deterministic Pure-GS zero-libc verifier for Radiance RGBE (`.hdr`) image headers and scanline framing (`GS-CODE-PURE-GS-HDR-RGBE-GUARD-CLOSURE`).

## Coverage
- Magic allowlist: exact `#?RADIANCE\n` or `#?RGBE\n`.
- Info header lines: printable ASCII + tab only (rejects NUL/control bytes), line length cap `<= 256`, non-blank line cap `<= 32`, mandatory single `FORMAT=32-bit_rle_rgbe` or `FORMAT=32-bit_rle_xyze` (rejects duplicate/missing/invalid `FORMAT=`), mandatory blank line separator.
- Resolution string: strict `(-|+)Y <h> (-|+)X <w>\n`, no leading zeros, positive decimal bounds `1..16384` (anti-bomb).
- Scanline framing: new-style RLE (`0x02 0x02` + BE16 width match for `8 <= width <= 32767`, 4 channels decoded rejecting `cnt==0`, `cnt==128`, truncation, overflow, trailing bytes) or exact uncompressed `width * 4` bytes.
- Strict linear `s:ints`, zero recursion, zero nested `iterate`, no signed i32 bit-31 shifts, single-use `__l_N` helpers.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/hdr-rgbe-pure-gs/hdr_rgbe_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/hdr-rgbe-pure-gs/hdr_rgbe_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-test ABI
- Input: `struct.pack("<8I", 8192, 0, 0, 0, 0, 0, 0, 0) + b"\x00" * 32768`
- Output: `32,768` bytes (`<8192i`), slots `7936..7985`: `overall=1`, `passed=42`, `total=42`, `first_fail=0`, `g1=1`, `g2=1`, `g3=1`, `magic=0x48445256` (`"HDRV"`).
- Verified `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, and identical 2-run SHA-256 under `env -i PATH=""`.
