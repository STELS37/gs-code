# adobe-psb-v2-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Adobe Photoshop Large Document Format (`.PSB`) `"8BPS"` `version == 2` 26-byte headers and 64-bit section length framing (complementary to `psd-hdr-pure-gs/`, which strictly rejects `version == 2`).

## Layout

| Offset | Size | Field | Validation |
|---|---|---|---|
| `0x00` | 4 | Signature | Exact ASCII `"8BPS"` (`0x38 0x42 0x50 0x53`) |
| `0x04` | 2 | `version` (BE16) | Strictly `== 2` (rejects PSD `1` and all others) |
| `0x06` | 6 | Reserved | All 6 bytes strictly `0x00` |
| `0x0C` | 2 | `channels` (BE16) | `1..56` |
| `0x0E` | 4 | `height` (BE32) | No bit-31 overflow, `1..300000` |
| `0x12` | 4 | `width` (BE32) | No bit-31 overflow, `1..300000` |
| `0x16` | 2 | `depth` (BE16) | `{1, 8, 16, 32}` |
| `0x18` | 2 | `color_mode` (BE16) | `{0, 1, 2, 3, 4, 7, 8, 9}` |
| `0x1A` | `4 + N` | Color Mode Data | BE32 length, no bit-31 overflow, within `buf_len` |
| next | `4 + M` | Image Resources | BE32 length, no bit-31 overflow, within `buf_len` |
| next | `8 + L` | Layer & Mask Info | BE64 length: `hi32 == 0`, `lo32 < 2^31`, within `buf_len` |

## Return Codes (`s[10]`)

- `0`: valid PSB v2 header and section framing
- `1`: truncated header (`buf_len < 26`)
- `2`: bad magic
- `3`: bad version (`!= 2`)
- `4`: non-zero reserved bytes
- `5`: bad channels (`< 1` or `> 56`)
- `6`: bad height/width (`0`, `> 300000`, or bit-31 overflow)
- `7`: bad depth (not in `{1, 8, 16, 32}`)
- `8`: bad color_mode (not in `{0, 1, 2, 3, 4, 7, 8, 9}`)
- `9`: truncated, overflow, non-zero BE64 high-32, or OOB section length

## Build & Run

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/adobe-psb-v2-hdr-pure-gs/adobe_psb_v2_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/adobe-psb-v2-hdr-pure-gs/adobe_psb_v2_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input ABI: 8-byte LE `uint64(8192)` followed by `32768` zero bytes (`8192 x int32 LE`).
Output ABI (`32768` B): `s[0]=0x50534232 ("PSB2")`, `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL (44)`, `s[4]=ALL_OK (1)`, per-vector pass flags in `s[300..343]`.
