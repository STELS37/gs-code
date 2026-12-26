# bink2-kb2-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc validator for **RAD Game Tools Bink 2 (`.bk2`)** 44-byte video container headers (`"KB2a"`, `"KB2d"`, `"KB2f"`, `"KB2g"`, `"KB2h"`, `"KB2i"`, `"KB2j"`, `"KB2k"`). Distinct from `bink-hdr-pure-gs/`, which only validates Bink 1 (`"BIKf".."BIKi"`).

## Scope & Error Codes

Header (`0x00..0x2B`, 44 bytes, little-endian):
- `0x00..0x03`: signature `"KB2"` + revision in `{'a','d','f','g','h','i','j','k'}`
- `0x04..0x07`: `file_size` (`8 + file_size == buf_len`, bit-31 clear)
- `0x08..0x0B`: `num_frames >= 1` (bit-31 clear)
- `0x0C..0x0F`: `largest_frame_size` (bit-31 clear)
- `0x14..0x17`: `width` in `1..8192`
- `0x18..0x1B`: `height` in `1..8192`
- `0x1C..0x1F`: `fps_num >= 1` (bit-31 clear)
- `0x20..0x23`: `fps_den >= 1` (bit-31 clear)
- `0x24..0x27`: `video_flags`
- `0x28..0x2B`: `num_audio_tracks <= 256` (bit-31 clear)

| Code | Meaning |
| --- | --- |
| `0` | Valid Bink 2 header |
| `1` | Truncated header (`buf_len < 44`) |
| `2` | Bad magic (incl. Bink 1 `"BIK"`) or unknown revision |
| `3` | `file_size` bit-31 overflow or `8 + file_size != buf_len` |
| `4` | `num_frames` overflow or `< 1` |
| `5` | `largest_frame_size` overflow |
| `6` | `width` overflow or out of `1..8192` |
| `7` | `height` overflow or out of `1..8192` |
| `8` | `fps_num` overflow or `< 1` |
| `9` | `fps_den` overflow or `< 1` |
| `10` | `num_audio_tracks` overflow or `> 256` |

## Build & Run

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/bink2-kb2-hdr-pure-gs/bink2_kb2_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/bink2-kb2-hdr-pure-gs/bink2_kb2_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input: `struct.pack("<Q", 8192) + b"\x00" * 32768` under `env -i PATH=""`.
Output summary at `s[0..4]`: `(0x4B423232, 44, 0, 44, 1)` (`"KB22"`).
