# nsv-nullsoft-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for Nullsoft Streaming Video (`.nsv`) `"NSVf"` file headers and `"NSVs"` sync headers (`BL-051`).

## Checks Enforced
- Minimum buffer length `buf_len >= 28` (error `1`)
- Exact 4-byte ASCII magic `"NSVf"` (`4E 53 56 66`, error `2`)
- `header_size` bit-31 clear, `[28, buf_len]` (error `3`)
- `file_size` bit-31 clear, `>= header_size` (error `4`)
- `duration_ms` bit-31 clear (error `5`)
- `metadata_size` bit-31 clear, `<= header_size - 28` (error `6`)
- `toc_alloc` bit-31 clear, `<= 1024` (error `7`)
- `toc_size` bit-31 clear, `<= toc_alloc` (error `8`)
- Overflow-safe framing `28 + metadata_size + toc_alloc * 4 <= header_size` (error `9`)
- Optional `"NSVs"` sync header at `header_size`: `buf_len >= header_size + 19` (error `10`), printable ASCII 4CC `vid_fmt` (error `11`), `aud_fmt` (error `12`), `width` in `[1, 8192]` (error `13`), `height` in `[1, 8192]` (error `14`)

## ABI (Region 0, 4096 i32 LE words)
- Input: `[0]=op` (`1` = verify, `99` = selftest), `[1]=buf_len`, `[64..]=bytes` (1 byte per i32 slot)
- Output: `[0]=1314084454` (`"NSVf"`), `[1]=OK`, `[2]=ERR`, `[3]=VAL` (`1`=NSVf, `2`=NSVf+NSVs), `[4]=PASS`, `[5]=TOTAL`

## Build & Verify
```sh
gs_driver_p3.elf --det-compile nsv_nullsoft_hdr_pure_gs_gate.gs nsv_nullsoft_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
