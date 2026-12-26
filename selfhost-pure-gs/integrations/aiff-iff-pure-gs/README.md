# aiff-iff-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for **EA IFF 85 / AIFF / AIFC** audio containers (`"FORM"` + BE32 size + `"AIFF"`/`"AIFC"`).

## Security & Framing Coverage (`43/43 PASS`)

- **Group A — FORM/AIFF/AIFC Framing & Chunk Walker (21 checks)**:
  - Valid AIFF (mono/stereo 16-bit 44100 Hz), valid AIFC (`COMM` size 22 with `"NONE"`), odd-length chunk even-word padding alignment, multiple auxiliary chunks (`NAME`/`AUTH`/`ANNO`), `SSND`-before-`COMM` order independence, and empty 0-frame AIFF.
  - Rejects buffers `< 12` B, bad `"FORM"` magic, bad form type (`"WAVE"`), trailing garbage / truncated `FORM`, high-bit `form_size` overflow, truncated chunk headers, overflowing chunk payloads, odd-size chunks missing pad byte, duplicate `COMM`/`SSND`, missing `COMM`/`SSND`, and chunk count cap exceeded (`> 24`).
- **Group B — `COMM` / `SSND` / IEEE 754 80-bit Extended `sampleRate` & Anti-Bomb (22 checks)**:
  - Valid 8-bit 8000 Hz, 24-bit stereo 48000 Hz, 32-bit 4ch 96000 Hz, 8ch 16-bit 44100 Hz, and `SSND` with nonzero `offset`.
  - Rejects AIFF `COMM` size `!= 18`, AIFC `COMM` size `< 22`, `channels` outside `1..8`, `sampleSize` outside `{8, 16, 24, 32}`, high-bit `numSampleFrames` overflow, `numSampleFrames > 65536` anti-bomb cap, negative/zero/subnormal/inf/NaN/unnormalized/out-of-range IEEE 754 80-bit extended `sampleRate` (`exp` outside `16395..16400`), `SSND` size `< 8`, `offset + blockSize > payload - 8`, and `SSND` audio bytes smaller than `numSampleFrames * frame_bytes`.

## Build & Verification

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/aiff-iff-pure-gs/aiff_iff_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/aiff-iff-pure-gs/aiff_iff_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

- **Strict linear single-use `s:ints`**: no recursion, no nested `iterate`, no signed bit-31 shifts.
- **Zero-libc ELF64**: `23,146` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **SHA-256**: `dd90573ff3a1e30b39cec39701320805afafefe430dc4bd41f6171dc2eb88a95`.
- **2-run parity (`env -i PATH=""`)**: `8f23cd00abd392aed959043730a244c29cb805ed00f26dad8fd9c5eeb95142de`.
- **Region summary (`s[16000..16006]`)**: `OVERALL=1`, `PASS=43/43`, `FIRST_FAIL=0`, `A_PASS=21`, `B_OK=1`, `MAGIC=0x41494631`.
- Does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
