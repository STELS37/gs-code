# dmx-doom-mus-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for idTech/DMX Doom `.mus` music headers and instrument patch tables (`BL-051`).

## Checks Enforced
- Minimum buffer length `buf_len >= 16` (error `1`)
- Exact 4-byte magic `"MUS\x1a"` (`4D 55 53 1A`, error `2`)
- `score_len >= 1` LE16 (error `3`)
- `channels` in `[1, 15]` LE16 (error `4`)
- `sec_channels <= 15` LE16 (error `5`)
- `instr_cnt` in `[1, 128]` LE16 (error `6`)
- `dummy == 0` LE16 (error `7`)
- Non-overlapping instrument table `score_start >= 16 + instr_cnt * 2` (error `8`)
- Exact score bounds `score_start + score_len <= buf_len` (error `9`)
- Every LE16 instrument patch index `<= 181` (GM `0..127` or percussion `128..181`, error `10`)

## ABI (Region 0, 4096 i32 LE words)
- Input: `[0]=op` (`1` = verify, `99` = selftest), `[1]=buf_len`, `[64..]=bytes` (1 byte per i32 slot)
- Output: `[0]=1297437466` (`"MUS\x1a"`), `[1]=OK`, `[2]=ERR`, `[3]=VAL` (`instr_cnt`), `[4]=PASS`, `[5]=TOTAL`

## Build & Verify
```sh
gs_driver_p3.elf --det-compile dmx_doom_mus_pure_gs_gate.gs dmx_doom_mus_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
