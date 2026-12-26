# Unix `a.out` Header Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for Unix `a.out` 32-byte exec headers under `selfhost-pure-gs/integrations/aout-hdr-pure-gs/`.

## Build
```sh
gs_driver_p3.elf --det-compile aout_hdr_pure_gs_gate.gs aout_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## Checks (44/44)
- Framing: `buf_len >= 32`, LE32 `a_info` low 16-bit magic in `{0x0107 OMAGIC, 0x0108 NMAGIC, 0x010B ZMAGIC, 0x00CC QMAGIC}`.
- Segment sanity: high-bit/negative rejection across `a_text`, `a_data`, `a_bss`, `a_syms`, `a_entry`, `a_trsize`, `a_drsize`.
- Alignment & limits: `a_text > 0`, `a_syms % 12 == 0`, `a_trsize % 8 == 0`, `a_drsize % 8 == 0`, anti-bomb `a_bss <= 16777216`, `a_entry < a_text`.
- Bounds: overflow-safe subtraction check for `32 + a_text + a_data + a_trsize + a_drsize + a_syms == buf_len` (rejects truncation and trailing garbage).

## Runtime ABI
- Input: `<Q4096i` (`4096` i32 LE words, `op=1` single case with `w[1]=buf_len` and header bytes at `w[16..47]`, `op=99` 44-test selftest).
- Output: `16384` bytes (`w[0]=1095718228 ("AOUT")`, `w[1]=OK`, `w[2]=ERR`, `w[3]=magic/TOTAL`, `w[4]=PASS`).
- Executed under `env -i PATH=""`, `INTERP=0 DYNAMIC=0 NEEDED=0`, deterministic 2-run SHA-256 parity.
