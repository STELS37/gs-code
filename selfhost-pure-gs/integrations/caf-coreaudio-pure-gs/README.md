# caf-coreaudio-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for **Apple Core Audio Format (CAF)** containers (`"caff"`, `mFileVersion == 1`, `mFileFlags == 0`).

## Security & Framing Coverage (`42/42 PASS`)

- **Group A — Header & BE64 Chunk Walker (21 checks)**:
  - Valid `lpcm` mono/stereo 16-bit 44100 Hz, auxiliary `free` chunks, `data`-before-`desc` ordering, and empty audio (`data` size `== 4` with `mEditCount`).
  - Rejects buffers `< 8` B, bad magic (`"RIFF"`), `mFileVersion != 1`, `mFileFlags != 0`, truncated chunk headers (`< 12` B), BE64 `-1` sentinel (`0xFFFFFFFFFFFFFFFF`), nonzero high32 in `mChunkSize`, high-bit low32 overflow, payload truncation, trailing garbage, duplicate `desc`/`data`, missing `desc`, and chunk count cap exceeded (`> 24`).
- **Group B — `desc` ASBD / Format Allowlist / `data` & Anti-Bomb (21 checks)**:
  - Rejects missing `data`, `desc` size `!= 32`, negative/zero/subnormal/inf/NaN/out-of-range IEEE 754 BE64 `mSampleRate` (`exp` outside `1034..1040`), unsupported `mFormatID` (`"flac"`), `mChannelsPerFrame` outside `1..8`, `mBitsPerChannel` outside `{0, 8, 16, 24, 32}`, `mBytesPerPacket`/`mFramesPerPacket` mismatches for `lpcm`/`alac`, `data` size `< 4`, and unaligned `lpcm` audio payloads.
  - Accepts valid `"lpcm"`, `"alac"`, `"aac "`, `"ulaw"`, and `"alaw"` streams across 8000–192000 Hz, 1–8 channels, and 0/8/16/24/32 bits per channel.

## Build & Verification

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/caf-coreaudio-pure-gs/caf_coreaudio_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/caf-coreaudio-pure-gs/caf_coreaudio_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

- **Strict linear single-use `s:ints`**: no recursion, no nested `iterate`, no signed bit-31 shifts.
- **Zero-libc ELF64**: `22,746` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **SHA-256**: `589b3dda2aae595ec865c33e2f674792007866294ea64298317a5e986730cbbc`.
- **2-run parity (`env -i PATH=""`)**: `79385cab5e9e535ae88a0818e7f9ec9c55afa669ff744440aa4192a0f9af6722`.
- **Region summary (`s[16000..16006]`)**: `OVERALL=1`, `PASS=42/42`, `FIRST_FAIL=0`, `A_PASS=21`, `B_OK=1`, `MAGIC=0x43414631`.
- Does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
