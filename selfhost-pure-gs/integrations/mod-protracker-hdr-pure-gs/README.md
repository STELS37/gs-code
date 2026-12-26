# Pure-GS Amiga ProTracker (`.mod`) Header Security Verifier (`mod-protracker-hdr-pure-gs`)

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for Amiga ProTracker (`.mod`) 1084-byte module headers (`mod_protracker_hdr_pure_gs_gate.{gs,elf}`).

## Invariants
- Strictly linear `s:ints` (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`), zero recursion, zero nested `iterate`, zero external imports, zero `.sh/.py/.mjs/.c`.
- `buf_len >= 1084`, 4-byte tag allowlist at offset 1080: `"M.K."`, `"M!K!"`, `"4CHN"`, `"6CHN"`, `"8CHN"`.
- `song_length` in `[1, 128]`; all 128 pattern order entries `< 64` (anti-bomb cap).
- All 31 × 30-byte sample descriptors: `finetune <= 15`, `volume <= 64`, `repeat_start + repeat_len <= sample_len` when `repeat_len > 1`.
- Exact payload bounds: `1084 + num_patterns * channels * 256 + sum(sample_len * 2) <= buf_len`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mod-protracker-hdr-pure-gs/mod_protracker_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mod-protracker-hdr-pure-gs/mod_protracker_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Summary
- `mod_protracker_hdr_pure_gs_gate.elf`: `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- `42/42 PASS` (14 valid modules + 14 framing/tag/song_length/order rejections + 14 sample/pattern/bounds rejections) under `env -i PATH=""`.
