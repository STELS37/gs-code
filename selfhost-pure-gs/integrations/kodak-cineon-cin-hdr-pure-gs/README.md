# kodak-cineon-cin-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for **Kodak Cineon (`.CIN`)** film image headers and per-channel geometry descriptors.

## Scope

Validates the fixed 2048-byte Cineon header (`1024` generic + `1024` industry-specific) in both Big-Endian (`0x80 0x2A 0x5F 0xD7`) and Little-Endian (`0xD7 0x5F 0x2A 0x80`) byte orders:

- `buf_len >= 2048` (truncation check)
- Magic number (`0x802A5FD7` BE / `0xD75F2A80` LE)
- `image_offset` (`>= 2048`, `<= total_file_size`, `>= 2048 + user_hdr_size`)
- `gen_hdr_size == 1024` and `ind_hdr_size == 1024`
- `total_file_size >= 2048` and non-negative `user_hdr_size`
- `version` ASCII prefix `"V4.5"` with printable ASCII or NUL padding bytes (`4..7`)
- `orientation` in `0..7`
- `channels` in `1..8`
- Per-channel descriptors (offset `196 + i * 28`): `bits_per_pixel` in `{8, 10, 12, 16}`, `width` and `height` in `1..16384`

Distinct from `dpx-hdr-pure-gs/` (which validates SMPTE 268M DPX `"SDPX"`/`"XPDS"`, 1664-byte headers, `"V1.0"`/`"V2.0"`).

## Memory Map (`--geo 16384,0,0 --region-result`)

- `0..511`: raw `.CIN` header buffer slice
- `1024`: parser error code (`0=OK`, `1..12=reject`)
- `1025`: detected endianness (`1=BE`, `2=LE`, `0=invalid`)
- `1026`: channel count
- `4096..4139`: per-test pass flags (`tid 0..43`)
- `4200..4243`: per-test actual values
- `16000..16006`: summary tuple `(all_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 0x43494E)`

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/kodak-cineon-cin-hdr-pure-gs/kodak_cineon_cin_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/kodak-cineon-cin-hdr-pure-gs/kodak_cineon_cin_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

Run under `env -i PATH=""` with stdin `struct.pack("<Q", 16384) + bytes(16384 * 4)`. Expected result: `44/44 PASS` (`s[16000]==1`, `s[16001]==44`, `s[16002]==44`, `s[16003]==0`, `s[16004]==22`, `s[16005]==1`, `s[16006]==0x43494E`).
