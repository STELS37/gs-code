# quake2-bsp-ibsp-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for id Tech 2 Quake II `.BSP` (`"IBSP"` v38) 160-byte little-endian headers and 19-lump directory tables.

## Header Layout (`0x00..0x9F`)

| Offset | Size | Field | Validation |
|---|---|---|---|
| `0x00` | 4 | Signature | Exact ASCII `"IBSP"` (`0x49 0x42 0x53 0x50`) |
| `0x04` | 4 | `version` (LE32) | Strictly `== 38` |
| `0x08` | `19 * 8` | Lump directory | 19 entries of `(LE32 offset, LE32 length)` |

For each lump entry:
- Bit-31 overflow guard on both `offset` and `length` (`msb < 128`).
- Empty lump (`length == 0`): `offset == 0` or `160 <= offset <= buf_len`.
- Non-empty lump (`length > 0`): `offset >= 160`, `offset <= buf_len`, and `length <= buf_len - offset`.
- Pairwise anti-overlap across all `19` lumps: any two non-empty lumps `[off_i, off_i + len_i)` and `[off_j, off_j + len_j)` must be disjoint.

## Return Codes (`s[10]`)

- `0`: valid Quake II IBSP v38 header & 19-lump directory
- `1`: truncated header (`buf_len < 160`)
- `2`: bad magic (not `"IBSP"`)
- `3`: bad version (`!= 38`)
- `4`: bit-31 overflow on lump offset or length
- `5`: out-of-bounds lump offset or length
- `6`: overlapping non-empty lumps

## Build & Run

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/quake2-bsp-ibsp-hdr-pure-gs/quake2_bsp_ibsp_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/quake2-bsp-ibsp-hdr-pure-gs/quake2_bsp_ibsp_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input ABI: 8-byte LE `uint64(8192)` followed by `32768` zero bytes (`8192 x int32 LE`).
Output ABI (`32768` B): `s[0]=0x49425350 ("IBSP")`, `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL (44)`, `s[4]=ALL_OK (1)`, per-vector pass flags in `s[300..343]`.
