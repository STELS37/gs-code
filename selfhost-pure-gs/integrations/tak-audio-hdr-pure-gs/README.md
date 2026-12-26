# Pure-GS Tom's lossless Audio Kompressor (`.tak`) Header Security Verifier (`tak-audio-hdr-pure-gs`)

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for `.tak` container headers and LE24 metadata block streams (`tak_audio_hdr_pure_gs_gate.{gs,elf}`).

## Invariants
- Strictly linear `s:ints` (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`), zero recursion, zero nested `iterate`, zero external imports, zero `.sh/.py/.mjs/.c`.
- `buf_len >= 8`, exact 4-byte ASCII magic `"tBaK"` (`0x74 0x42 0x61 0x4B`).
- Metadata block stream (cap `<= 16`): 1-byte `type` allowlist `0..7` (`END`, `STREAMINFO`, `SEEKTABLE`, `SIMPLE_WAVE_DATA`, `ENCODER_INFO`, `PADDING`, `MD5`, `LAST_FRAME_INFO`) + 3-byte LE24 `payload_size`.
- Mandatory unique `STREAMINFO` (`type == 1`, `payload_size == 10`).
- `END` (`type == 0`) must have `payload_size == 0` and terminate the stream with no trailing garbage.
- Strict payload bounds `pos + 4 + payload_size <= buf_len`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/tak-audio-hdr-pure-gs/tak_audio_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/tak-audio-hdr-pure-gs/tak_audio_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Summary
- `tak_audio_hdr_pure_gs_gate.elf`: `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- `42/42 PASS` (14 valid streams + 14 framing/magic/block/END rejections + 14 STREAMINFO/bounds/overflow rejections) under `env -i PATH=""`.
