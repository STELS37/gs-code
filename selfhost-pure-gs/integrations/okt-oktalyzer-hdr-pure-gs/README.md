# Pure-GS Amiga Oktalyzer (`.okt`) Header Security Verifier (`okt-oktalyzer-hdr-pure-gs`)

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for Amiga Oktalyzer (`.okt`) IFF-like chunk streams (`okt_oktalyzer_hdr_pure_gs_gate.{gs,elf}`).

## Invariants
- Strictly linear `s:ints` (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`), zero recursion, zero nested `iterate`, zero external imports, zero `.sh/.py/.mjs/.c`.
- `buf_len >= 8`, exact 8-byte ASCII magic `"OKTASONG"`.
- Iterative chunk walk (cap `<= 24`): 4-byte printable ASCII chunk ID + BE32 `size` (no bit-31 overflow), exact `pos + 8 + size <= buf_len`.
- Mandatory unique `"CMOD"` (`size == 8`, each channel flag in `{0, 1}`).
- Mandatory `"SAMP"` (`size % 32 == 0 && size <= 36 * 32`).
- Optional `"SPEE"` (`size == 2`, speed in `[1, 15]`), `"SLEN"`/`"PLEN"` (`size == 2`), `"PATT"`/`"PBOD"`/`"SBOD"`.
- Rejects missing/duplicate `"CMOD"`, missing `"SAMP"`, trailing garbage, truncation, and overflow.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/okt-oktalyzer-hdr-pure-gs/okt_oktalyzer_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/okt-oktalyzer-hdr-pure-gs/okt_oktalyzer_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Summary
- `okt_oktalyzer_hdr_pure_gs_gate.elf`: `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- `42/42 PASS` (14 valid streams + 14 framing/magic/ID/bounds rejections + 14 chunk-schema/mandatory rejections) under `env -i PATH=""`.
