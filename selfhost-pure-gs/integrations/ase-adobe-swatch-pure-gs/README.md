# ase-adobe-swatch-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for Adobe Swatch Exchange (`.ase` `"ASEF"`) binary palette headers and block streams (`BL-051`).

## Checks Enforced
- Minimum buffer length `buf_len >= 12` (error `1`)
- Exact 4-byte ASCII magic `"ASEF"` (`41 53 45 46`, error `2`)
- Version BE16 `major == 1`, `minor == 0` (error `3`)
- `num_blocks` BE32 bit-31 clear, in `[1, 32]` (error `4`)
- Block header framing `pos + 6 <= buf_len` (error `5`)
- Block type allowlist `{0x0001, 0xC001, 0xC002}` (error `6`)
- Block length bit-31 clear (error `7`), bounds `pos + 6 + block_len <= buf_len` (error `8`)
- Balanced `group_depth` in `[0, 4]` (error `9` overflow, error `10` unmatched end), `0xC002` requires `block_len == 0` (error `11`), final `depth == 0` (error `12`)
- Exact stream termination `final pos == buf_len` (error `13`)

## ABI (Region 0, 4096 i32 LE words)
- Input: `[0]=op` (`1` = verify, `99` = selftest), `[1]=buf_len`, `[64..]=bytes` (1 byte per i32 slot)
- Output: `[0]=1095976262` (`"ASEF"`), `[1]=OK`, `[2]=ERR`, `[3]=VAL` (`num_blocks`), `[4]=PASS`, `[5]=TOTAL`

## Build & Verify
```sh
gs_driver_p3.elf --det-compile ase_adobe_swatch_pure_gs_gate.gs ase_adobe_swatch_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
