# mt2-madtracker-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for MadTracker 2 `.mt2` (`"MT20"`) module headers and section/order directory (`BL-051`).

## Checks Enforced
- Minimum buffer length `buf_len >= 126` (error `1`)
- Exact 4-byte ASCII magic `"MT20"` (`4D 54 32 30`, error `2`)
- Version in `[0x0200, 0x02FF]` (error `3`)
- `tracker_name` (`10..41`) printable ASCII or NUL (error `4`)
- `title` (`42..105`) printable ASCII or NUL (error `5`)
- `num_positions` in `[1, 256]` (error `6`), `restart_pos < num_positions` (error `7`)
- `num_patterns` in `[1, 256]` (error `8`)
- `num_channels` in `[1, 64]` (error `9`)
- `samples_per_tick` in `[1, 4096]` (error `10`)
- `ticks_per_line` in `[1, 64]` (error `11`)
- `lines_per_beat` in `[1, 64]` (error `12`)
- `num_instruments <= 255` (error `13`)
- `num_samples <= 256` (error `14`)
- Order/section directory bounds `126 + num_positions <= buf_len` (error `15`)
- Flags upper reserved bits `(flags & 0xFF00) == 0` (error `16`)

## ABI (Region 0, 4096 i32 LE words)
- Input: `[0]=op` (`1` = verify, `99` = selftest), `[1]=buf_len`, `[64..]=bytes` (1 byte per i32 slot)
- Output: `[0]=1297363504` (`"MT20"`), `[1]=OK`, `[2]=ERR`, `[3]=VAL` (`num_patterns`), `[4]=PASS`, `[5]=TOTAL`

## Build & Verify
```sh
gs_driver_p3.elf --det-compile mt2_madtracker_hdr_pure_gs_gate.gs mt2_madtracker_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
