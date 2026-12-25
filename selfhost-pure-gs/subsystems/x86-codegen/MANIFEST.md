# Pure-GS Subsystem: `x86-codegen` (`src/selfhost/x86-codegen.gs`)

- **Source**: unmodified `src/selfhost/x86-codegen.gs` (`19,780 B`, 74 functions, 425 lines)
- **Entrypoint**: `xc_build_image(work:ints,graph:ints,prefix:ints,n:int) -> ints`
- **Build Flags**: `--regions 3 --scalars 1 --geo 1048576,262144,262144 --region-result` (no `--zero-owned`, which zeros owned region bytes on read in `record-elf-linker.gs`)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, post `292b6bf` `FN_MAX=1024`)
- **Binary**: `bin/x86-codegen.elf` (`59,158 B`)
- **SHA-256**: `a1d965e31691b933dd4ace5fd1148b39270aeec1ca0f569d77c9e0eb5ac0d4c9`
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Differential Parity**: `16/16 PASS` (`happy=14`, `fail=0`) bit-exact against `src/generated/native-x86-codegen.mjs` (`nativeFunctions.xc_build_image`), covering header words `0..63` and emitted image bytes (`n=0..4`, `false`, `true`, `arg`, `lit`, `neg`, `not`, `add`, `sub`, `mul`, `eq`, `lt`, `and`, `or`, `select`, `badlen`).
- **Latency** (`env -i PATH=""`, 16 runs): `min=2.57ms`, `p50=3.63ms`, `max=12.98ms`
- **Wire ABI (`native-linux-regions-v1`)**: `u64le(len0), u64le(len1), u64le(len2), i64le(n) || work[len0] || graph[len1] || prefix[len2]`. Output: `work[len0]` (`i32le`).
