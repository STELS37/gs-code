# Ogg / OpusHead / FLAC Security Guard (Pure-GS zero-libc)

Standalone deterministic Pure-GS zero-libc verifier (`opus_ogg_flac_pure_gs_gate.{gs,elf}`) with strict linear `s:ints` and zero edits to `std/`.

## Coverage (44 checks)
- **Ogg Page Framing (16 checks)**: exact `"OggS"` magic, `version == 0`, header type flags (`0..7`), split-16 non-reflected IEEE CRC-32 (`0x04C11DB7`, zero bit-31 shifts), `page_segments` lacing table sum exact match, truncation/trailing-garbage/corruption rejection.
- **OpusHead RFC 7845 (14 checks)**: `"OpusHead"` magic, `version == 1`, `channels` (`1..255`), `mapping_family` (`0..2`), family-0 stereo/mono length check, family-1/2 `stream_count`/`coupled_count` and channel mapping bounds.
- **FLAC `"fLaC"` / `STREAMINFO` (14 checks)**: magic, first metadata block `STREAMINFO` (`len=34`), `min_block >= 16`, `min_block <= max_block`, `sample_rate != 0`, `channels` (`1..8`), `bits_per_sample` (`4..32`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/opus-ogg-flac-pure-gs/opus_ogg_flac_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/opus-ogg-flac-pure-gs/opus_ogg_flac_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
