# w64-wave64-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for **Sony Wave64** (`.w64`) 16-byte GUID chunk framing, `fmt `, and `data` guards.

## Verified Security Guards
- Header framing: `buf_len >= 40`, exact 16-byte `riff` GUID, LE64 `file_size == buf_len` (`high32 == 0` anti-bomb), exact 16-byte `wave` GUID.
- 8-byte aligned chunk walker (`(size + 7) & ~7`), chunk count cap `<= 16`, exact buffer consumption, rejects truncated headers, `size < 24`, `high32 != 0`, and overflow.
- Mandatory unique `fmt ` chunk (`chunk_size >= 40`): `audio_format` in `{1, 3}` (PCM / IEEE_FLOAT), `1 <= channels <= 8`, `8000 <= sample_rate <= 384000`, `bits_per_sample` in `{8, 16, 24, 32}`, `block_align == channels * (bits_per_sample / 8)`.
- Mandatory unique `data` chunk (`chunk_size >= 24`, payload divisible by `block_align`).

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/w64-wave64-hdr-pure-gs/w64_wave64_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/w64-wave64-hdr-pure-gs/w64_wave64_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Zero-libc standalone ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), strict linear `s:ints`, zero recursion, zero nested `iterate`, `42/42 PASS` with 2-run SHA-256 parity under `env -i PATH=""`.
