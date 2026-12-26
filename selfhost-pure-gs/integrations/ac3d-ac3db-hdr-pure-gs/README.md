# ac3d-ac3db-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for AC3D `.AC` (`"AC3Db"`) ASCII 3D model headers, `MATERIAL` declarations, `OBJECT` types, material indices, and `kids` hierarchy balance.

## Validation Rules

- Printable ASCII only (`0x20..0x7E`) plus `LF (0x0A)` and `CR (0x0D)` line endings.
- First line must be exact `"AC3Db"`.
- `MATERIAL "<name>"` declarations require opening and closing quotes and increment `mat_count`.
- `OBJECT <type>` accepts strictly `{world, poly, group, light}` and increments `obj_count`; each child `OBJECT` after the root consumes `1` from `pending_kids`.
- `mat <uint>` requires a non-empty unsigned decimal integer strictly `< mat_count`.
- `name`, `numvert`, `numsurf`, and `refs` lines are accepted with validated syntax.
- `kids <uint>` requires a non-empty unsigned decimal integer and adds its value to `pending_kids`.
- At EOF, `obj_count >= 1` and `pending_kids == 0`.

## Return Codes (`s[10]`)

- `0`: valid AC3Db stream
- `1`: truncated buffer (`buf_len < 5`)
- `2`: invalid control or non-ASCII byte
- `3`: bad magic (first line is not `"AC3Db"`)
- `4`: malformed `MATERIAL` declaration (missing quotes)
- `5`: unknown `OBJECT` type
- `6`: `mat` index out of range (`>= mat_count`) or malformed integer
- `7`: unmatched `kids` hierarchy balance or missing `OBJECT`

## Build & Run

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ac3d-ac3db-hdr-pure-gs/ac3d_ac3db_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ac3d-ac3db-hdr-pure-gs/ac3d_ac3db_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input ABI: 8-byte LE `uint64(8192)` followed by `32768` zero bytes (`8192 x int32 LE`).
Output ABI (`32768` B): `s[0]=0x41433344 ("AC3D")`, `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL (44)`, `s[4]=ALL_OK (1)`, per-vector pass flags in `s[300..343]`.
