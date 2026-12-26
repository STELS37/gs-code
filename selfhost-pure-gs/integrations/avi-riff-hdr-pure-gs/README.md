# AVI RIFF Header Guard (Pure-GS, zero-libc)

Autonomous deterministic Pure-GS zero-libc subsystem implementing a strict Microsoft AVI RIFF header parser and security verifier.

## Files
- `avi_riff_hdr_pure_gs_gate.gs` — strict linear `s:ints` implementation (zero recursion, zero nested `iterate`, zero multi-use linear bindings, safe LE32 decoding avoiding signed `i32` bit-31 shifts).
- `avi_riff_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 built with `gs_driver_p3.elf --det-compile`.
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Checks Covered (44/44)
- **Framing**: exact `"RIFF"` + `"AVI "`, exact `8 + riff_size == buf_len`, even 2-byte chunk padding alignment, chunk count cap `<= 24`, truncation/trailing garbage/bit-31 overflow rejection.
- **Main AVI Header (`hdrl` / `avih`)**: mandatory `LIST "hdrl"` containing single `avih` (`size == 56`), duplicate `avih` and misplaced `avih` rejection, `micro_sec_per_frame > 0`, `1 <= streams <= 8`, anti-bomb `1 <= width <= 16384` & `1 <= height <= 16384`.
- **Stream Headers & Lists (`strl` / `strh` / `movi`)**: `strh` placement and minimum size bounds, `fccType` allowlist (`"vids"`, `"auds"`, `"txts"`), `scale > 0 && rate > 0`, `LIST`/`movi` bounds enforcement.

## Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Runtime: `env -i PATH=""` with 32,776-byte LE stdin (`8192` header + zeros), `RC=0`, 2-run SHA-256 parity
- Output summary word magic: `1096173856` (`0x41564920`, `AVI `), `overall_ok=1`, `frame_ok=1`, `hdr_ok=1`, `str_ok=1`, `44/44 PASS`
- ELF64 size:  B
- ELF64 SHA-256: ``
