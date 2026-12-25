# Pure-GS Subsystem: `x86-control` (`src/selfhost/x86-codegen.gs` + `x86-control.gs`)

- **Sources**: unmodified `src/selfhost/x86-codegen.gs` (`19,780 B`, 74 fns) + `src/selfhost/x86-control.gs` (`10,604 B`, 36 fns) = `30,384 B`, 110 functions
- **Entrypoint**: `cc_build_image(work:ints,graph:ints,prefix:ints,blocks:int,maxn:int,arity:int) -> ints`
- **Build Flags**: `--regions 3 --scalars 3 --geo 1048576,262144,262144 --region-result` (no `--zero-owned`)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, post `292b6bf` `FN_MAX=1024`)
- **Binary**: `bin/x86-control.elf` (`94,037 B`)
- **SHA-256**: `2d274ca9b0bc6178354eb8c64c7931f1e2daac1ca297129ba63c7e1a34dfb1e0`
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Differential Parity**: `10/10 PASS` (`happy=8`, `fail=0`) bit-exact against `src/generated/native-x86-control.mjs` (`nativeFunctions.cc_build_image`), covering `blocks=0`, `leaf false/true/arg/lit/add/shift`, 2-block reg cmp, 2-block lit cmp, and `arity=7` guard.
- **Latency** (`env -i PATH=""`, 10 runs): `min=2.75ms`, `p50=3.38ms`, `max=3.61ms`
- **Wire ABI (`native-linux-regions-v1`)**: `u64le(len0), u64le(len1), u64le(len2), i64le(blocks), i64le(maxn), i64le(arity) || work[len0] || graph[len1] || prefix[len2]`. Output: `work[len0]` (`i32le`).
