# usf-n64-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for Nintendo 64 Ultra64 Sound Format (`.usf` / `.miniusf`, `"PSF\x21"`) container headers, `SR64`/`ROM`/`RAM` section descriptors, and optional `[TAG]` blocks (`BL-051`).

## Checks Enforced
- Minimum buffer length `buf_len >= 16` (error `1`)
- Exact 4-byte magic `"PSF\x21"` (`50 53 46 21`, error `2`)
- `reserved_size` bit-31 clear (error `3`), `>= 8` (error `4`), `16 + reserved_size <= buf_len` (error `5`)
- `compressed_size == 0`, bit-31 clear (error `6`)
- Reserved section descriptor walk: header bounds (error `7`), ID allowlist `"SR64"` / `"ROM\0"` / `"RAM\0"` (error `8`), size bit-31 clear (error `9`), body bounds (error `10`), max 16 sections (error `11`)
- Optional `[TAG]` block: exact `"[TAG]"` prefix (error `12`), printable ASCII / CR / LF (error `13`), at least one `=` key-value delimiter (error `14`)

## ABI (Region 0, 4096 i32 LE words)
- Input: `[0]=op` (`1` = verify, `99` = selftest), `[1]=buf_len`, `[64..]=bytes` (1 byte per i32 slot)
- Output: `[0]=1347634721` (`"PSF\x21"`), `[1]=OK`, `[2]=ERR`, `[3]=VAL` (`num_sections`, or `100 + num_sections` if `[TAG]` present), `[4]=PASS`, `[5]=TOTAL`

## Build & Verify
```sh
gs_driver_p3.elf --det-compile usf_n64_hdr_pure_gs_gate.gs usf_n64_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
