# mds-media-desc-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the **Alcohol 120% `.mds` Media Descriptor** 88-byte header and 24-byte session table entries.

## Checks enforced
- Buffer framing: requires `buf_len >= 88`.
- 16-byte signature (`0x00..0x0F`): exact ASCII `"MEDIA DESCRIPTOR"`.
- 2-byte version (`0x10..0x11`): `major` in `{1, 2}`, `minor <= 9`.
- LE16 `medium_type` (`0x12..0x13`): allowlist `{0x00 CD, 0x01 CD-R, 0x02 CD-RW, 0x10 DVD, 0x12 DVD-R}`.
- LE16 `num_sessions` (`0x14..0x15`): strictly in `1..99`.
- LE32 `session_blocks_offset` (`0x50..0x53`) & `track_blocks_offset` (`0x54..0x57`): bit-31 guard (`high_byte < 128`), `>= 88`, `< buf_len`, and `num_sessions * 24 <= buf_len - session_blocks_offset`.
- 24-byte session descriptor entries (flat `iterate`): `session_start_sector` bit-31 guard, `session_num >= 1`, `num_all_blocks >= 1`, `num_nontrack_blocks <= num_all_blocks`, `first_track >= 1`, `last_track >= first_track`.

## Build & Run
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mds-media-desc-pure-gs/mds_media_desc_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mds-media-desc-pure-gs/mds_media_desc_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs a 32,768-byte little-endian `s:ints` region with `<8i` summary at word index `7936` and 44 per-check pass/fail flags at word indices `7944..7987`.
