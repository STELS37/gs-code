# DSIK Digital Sound Module (`.dsm`) Header & Framing Guard (`dsm-dsik-hdr-pure-gs`)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for DSIK `.dsm` RIFF/DSMF containers (`GS-CODE-PURE-GS-DSM-DSIK-HDR-GUARD-CLOSURE`).

## Invariants
- Exact outer `"RIFF"` + LE32 `riff_size` (`8 + riff_size == buf_len`) + `"DSMF"` framing (`buf_len >= 12`).
- Rejects negative/bit-31 LE32 sizes and integer overflows during even-byte padding (`size + (size & 1)`).
- Printable ASCII 4CC chunk walk capped at `16` chunks (optional `"INST"`/`"PATT"` chunks counted).
- Mandatory unique `"SONG"` chunk (`size == 192`): `num_orders` in `[1, 128]`, `num_samples <= 64`, `num_patterns <= 64`, `num_channels` in `[1, 16]`, `global_vol <= 64`, `init_speed` in `[1, 31]`, `init_bpm` in `[32, 255]`.
- Strict linear `s:ints`, zero recursion, zero nested `iterate`, zero libc dependencies.

## Gate
Compile with:
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dsm-dsik-hdr-pure-gs/dsm_dsik_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dsm-dsik-hdr-pure-gs/dsm_dsik_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result region: `s[0] = 0x44534D46` (`"DSMF"`), `s[1] = 42`, `s[2] = 42`, `s[3] = 1`.
