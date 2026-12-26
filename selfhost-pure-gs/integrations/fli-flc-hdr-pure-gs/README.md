# fli-flc-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc verifier for Autodesk Animator FLI/FLC 128-byte headers and first frame chunk framing (`GS-CODE-PURE-GS-FLI-FLC-HDR-GUARD-CLOSURE`).

## Coverage
- Header framing: `buf_len >= 128`, safe unsigned-31-bit LE32 `size == buf_len` (rejects bit-31 overflow), LE16 `magic` in `{0xAF11 (FLI), 0xAF12 (FLC)}`, `1 <= frames <= 4000`, `1 <= width <= 16384`, `1 <= height <= 16384` (anti-bomb), `depth == 8`, `flags == 0`.
- Frame offsets (FLC `0xAF12`): `oframe1 >= 128 && oframe1 < buf_len`, optional `oframe2 == 0 || (oframe2 >= oframe1 && oframe2 < buf_len)`, rejects bit-31 overflow.
- First frame chunk framing (FLC at `oframe1`, FLI at `128` when `buf_len > 128`): `fsize >= 16`, `ftype == 0xF1FA`, `oframe1 + fsize <= buf_len`, rejects bit-31 overflow and truncation.
- Strict linear `s:ints`, zero recursion, zero nested `iterate`, no signed i32 bit-31 shifts, single-use `__l_N` helpers.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/fli-flc-hdr-pure-gs/fli_flc_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/fli-flc-hdr-pure-gs/fli_flc_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-test ABI
- Input: `struct.pack("<8I", 8192, 0, 0, 0, 0, 0, 0, 0) + b"\x00" * 32768`
- Output: `32,768` bytes (`<8192i`), slots `7936..7987`: `overall=1`, `passed=44`, `total=44`, `first_fail=0`, `g1=1`, `g2=1`, `g3=1`, `magic=0x464C4943` (`"FLIC"`).
- Verified `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, and identical 2-run SHA-256 under `env -i PATH=""`.
