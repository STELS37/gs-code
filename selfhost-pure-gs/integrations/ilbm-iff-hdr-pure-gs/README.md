# ilbm-iff-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for EA IFF-85 / Amiga ILBM image containers.

## Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, no bit-31 signed shifts, no `record` keyword).
- IFF/ILBM framing: `buf_len >= 12`, exact `"FORM"` + BE32 `form_size` (`8 + form_size == buf_len`) + `"ILBM"`, 4-byte uppercase ASCII chunk IDs, even-byte chunk padding (`size + (size & 1)`), chunk count cap `<= 16`, reject truncation and trailing garbage.
- BMHD / CMAP / BODY guards: mandatory unique `"BMHD"` (`size == 20`, `1 <= w <= 16384`, `1 <= h <= 16384`, `1 <= nPlanes <= 32`, `masking` in `{0, 1, 2, 3}`, `compression` in `{0, 1}`), optional unique `"CMAP"` (`size % 3 == 0`, `size <= 768`), mandatory `"BODY"` payload.

## Verification
- Build: `gs_driver_p3.elf --det-compile ilbm_iff_hdr_pure_gs_gate.gs ilbm_iff_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64: `` bytes, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`
- Tests: `42/42 PASS` (12 positive + 30 negative), magic `0x494c424d` (`"ILBM"`)
- 2-run SHA-256 parity under `env -i PATH=""`: ``
