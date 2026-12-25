# Pure-GS Subsystem: `search-kernel` (`src/selfhost/search.gs`)

- **Source**: unmodified `src/selfhost/search.gs` (`35,261 B`, 69 functions, max arity 4)
- **Entrypoint**: `search_stem_text(s:ints) -> ints` (`--ordinal -1 --regions 1 --scalars 0 --bool-mask 0 --geo 65536,0,0 --region-result`)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`)
- **Binary**: `bin/search-kernel.elf` (`68,016 B`)
- **SHA-256**: `2da8a729515eaffe4e48c5050d78a208a9118ddf5bc05b6c2b2a6a5ae84e1f9f`
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- **Differential Parity**: `24/24 PASS (fail=0)` bit-exact against `src/native-search.mjs` WASM (`stemText`), covering English & Russian Snowball stemming, `ё -> е` folding, punctuation, digits, and empty input.
- **Cold Benchmark** (10 runs, `env -i PATH=""`): `p50=2.18ms`, `min=1.90ms`, `max=2.89ms`
- **Region ABI (`CAP=65536`)**:
  - `stdin`: `u64le(65536) || u64le(65536) || i32le(len) || i32le(0) || i32le(0) || i32le(utf16[0..len-1]) || zero_pad`
  - `stdout`: `262,144 B` (`65,536 x i32le`); `out[4]` = output length, `out[5..5+outLen-1]` = stemmed UTF-16 code units.
