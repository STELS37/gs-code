# tta-trueaudio-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for True Audio (`.tta` TTA1) 22-byte headers and seek-table bounds (`BL-051`).

## Checks Enforced
- Minimum buffer length `buf_len >= 22` (error `1`)
- Exact 4-byte ASCII magic `"TTA1"` (`54 54 41 31`, error `2`)
- `audio_format == 1` LE16 (error `3`)
- `num_channels` in `[1, 8]` LE16 (error `4`)
- `bits_per_sample` in `{8, 16, 24}` LE16 (error `5`)
- `sample_rate` in `[8000, 192000]` LE32 with bit-31 overflow rejection (error `6`)
- `data_length > 0` LE32 with bit-31 overflow rejection (error `7`)
- IEEE 802.3 CRC-32 over header bytes `0..17` computed via safe dual-u16 halves (no signed bit-31 shifts, error `8`)
- `num_frames` anti-bomb cap `[1, 64]` using `frame_len = (sample_rate * 256) / 245` (error `9`)
- Seek table bounds `22 + (num_frames + 1) * 4 <= buf_len` (error `10`)

## ABI (Region 0, 4096 i32 LE words)
- Input: `[0]=op` (`1` = verify, `99` = selftest), `[1]=buf_len`, `[64..]=bytes` (1 byte per i32 slot)
- Output: `[0]=1414807857` (`"TTA1"`), `[1]=OK`, `[2]=ERR`, `[3]=VAL`, `[4]=PASS`, `[5]=TOTAL`

## Build & Verify
```sh
gs_driver_p3.elf --det-compile tta_trueaudio_hdr_pure_gs_gate.gs tta_trueaudio_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
