# md3-quake3-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for id Tech 3 Quake III MD3 108-byte model headers (`"IDP3"`, `BL-051`).

## Checks Enforced
- Minimum buffer length `buf_len >= 108` (error `1`)
- Exact 4-byte ASCII magic `"IDP3"` (`49 44 50 33`, error `2`)
- `version == 15` LE32, bit-31 clear (error `3`)
- `name` (`8..71`) printable ASCII or NUL (error `4`)
- `num_frames` in `[1, 1024]`, bit-31 clear (error `5`)
- `num_tags <= 16`, bit-31 clear (error `6`)
- `num_surfaces` in `[1, 32]`, bit-31 clear (error `7`)
- `num_skins <= 256`, bit-31 clear (error `8`)
- All offsets (`ofs_frames`, `ofs_tags`, `ofs_surfaces`, `ofs_eof`) bit-31 clear (error `9`)
- Monotonic offsets `108 <= ofs_frames <= ofs_tags <= ofs_surfaces <= ofs_eof <= buf_len` (error `10`)
- Frame table bounds `ofs_frames + num_frames * 56 <= ofs_tags` (error `11`)

## ABI (Region 0, 4096 i32 LE words)
- Input: `[0]=op` (`1` = verify, `99` = selftest), `[1]=buf_len`, `[64..]=bytes` (1 byte per i32 slot)
- Output: `[0]=1229213747` (`"IDP3"`), `[1]=OK`, `[2]=ERR`, `[3]=VAL` (`num_frames`), `[4]=PASS`, `[5]=TOTAL`

## Build & Verify
```sh
gs_driver_p3.elf --det-compile md3_quake3_hdr_pure_gs_gate.gs md3_quake3_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
