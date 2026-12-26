# casio-fx-cat-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc validator for Casio CFX/FX-9860 `.cat`/`.g1m`/`.g1r` `"USBPower"` 32-byte calculator container headers (`BL-051`).

## Scope & Checks
- Strict linear `s:ints`, flat `iterate`, no nested `iterate`, no bit-31 shifts.
- Buffer length bounds `32 <= buf_len <= 16777216` (error `1`).
- Byte range guard `0..255` across all 32 header bytes (error `6`).
- Exact 8-byte magic `"USBPower"` (raw ASCII with `format_byte == 0x00`, or bitwise-inverted ASCII; error `2`).
- BE32 `file_size == buf_len` with bit-31 overflow rejection (error `3`).
- BE16 `num_objects` in `1..32` (error `4`).
- 8-byte NUL/space-padded printable ASCII `object_name` with at least 1 non-empty character (error `5`).

## ABI (Region 0, 8192 i32 LE words; scratch slots `16..25`)
- Input: `[0]=op` (`1` = verify, `99` = selftest), `[1]=buf_len`, `[64..95]=bytes` (1 byte per i32 slot).
- Output `[0..7]`: `(0x4341534F, ok, err, val, pass_count, total_count, header_len_or_fsize, inv_flag)`.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/casio-fx-cat-hdr-pure-gs/casio_fx_cat_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/casio-fx-cat-hdr-pure-gs/casio_fx_cat_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
(cd selfhost-pure-gs/integrations/casio-fx-cat-hdr-pure-gs && sha256sum -c SHA256SUMS)
```
