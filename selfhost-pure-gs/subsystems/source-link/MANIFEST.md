# Pure-GS Subsystem: `source-link` (`frontend_link_total` 25-fn closure from `src/selfhost/source-link.gs`)

- **Source**: exact 25-function transitive closure (`2,442 B`) of `frontend_link_total(n:int) -> int` extracted from `src/selfhost/source-link.gs` (full 8-file closure `185,381 B`, 588 fns still hits `ERR S1` above `470` fns / `148,396 B`).
- **Entrypoint**: `frontend_link_total(n:int) -> int`
- **Build Flags**: `--regions 0 --scalars 1 --scalar-result --zero-owned`
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, post `292b6bf` `FN_MAX=1024`)
- **Binary**: `bin/source-link.elf` (`5,511 B`)
- **SHA-256**: `9af9798366b89671a171392cbb3ad6c2fd8eaa1536b5af291f76602305274bc2`
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Differential Parity**: `24/24 PASS` (`fail=0`) bit-exact against `src/generated/native-source-link.mjs` (`nativeFunctions.frontend_link_total`) across `n = 0 .. 1,234,567`.
- **Latency** (`env -i PATH=""`, 24 runs): `min=1.89ms`, `p50=2.85ms`, `max=11.14ms`
- **Wire ABI**: `i64le(n)` -> `i64le(result)`.
