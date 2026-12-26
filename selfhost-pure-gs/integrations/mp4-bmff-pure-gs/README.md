# MP4 / ISOBMFF ISO/IEC 14496-12 Pure-GS Zero-Libc Security Verifier Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for ISO/IEC 14496-12 ISOBMFF / MP4 container box framing (`selfhost-pure-gs/integrations/mp4-bmff-pure-gs/`). Zero edits to `std/`.

## Scope
- **Box framing**: `size >= 8` (`>= 16` for `size == 1` 64-bit largesize), `size == 0` to-EOF, reject `size` in `2..7`, safe BE u32 overflow check (no signed i32 bit-31 shifts), parent/file bounds check, printable 4CC validation.
- **`ftyp` & brands**: require `ftyp` first, reject late `ftyp` after `moov`/`mdat`, allowlist `isom`/`mp41`/`mp42`/`avc1`, reject invalid `ftyp` size or oversized `compatible_brands` (`> 16`), printable compatible brands check.
- **Anti-box-bomb & FullBox**: container nesting depth cap (`<= 6`), total box count cap (`<= 64`), trailing garbage reject, FullBox (`mvhd`/`tkhd`/`mdhd`) `version <= 1` and flags bounds.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mp4-bmff-pure-gs/mp4_bmff_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mp4-bmff-pure-gs/mp4_bmff_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Verification
- Summary ABI (`env -i PATH=""`): `overall=1 passed=44 total=44 first_fail=0 hdr=1 ftyp=1 sec=1 magic=0x4d503442`
- Determinism: 2x compile identical (`DET=true`), `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, 2-run SHA-256 parity verified.
