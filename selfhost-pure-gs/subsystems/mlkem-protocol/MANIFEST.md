# Pure-GS Subsystem: `mlkem-protocol` (`src/selfhost/{keccak,pq-packed,mlkem-polynomial,mlkem-protocol}.gs`)

- **Sources**: unmodified `keccak.gs` + `pq-packed.gs` + `mlkem-polynomial.gs` + `mlkem-protocol.gs` (`29,985 B`, 150 functions)
- **Entrypoint**: `kem_protocol(s:ints,mode:int,k:int,budget:int) -> ints` (`--ordinal 148`)
- **Build Flags**: `--ordinal 148 --regions 1 --scalars 3 --geo 1048576,0,0 --region-result` (no `--zero-owned`)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, post `292b6bf` `FN_MAX=1024`)
- **Binary**: `bin/mlkem-protocol.elf` (`103,368 B`)
- **SHA-256**: `f31acf23818ff3147a59c0468750e0420de03c4e294b66ed7285fe45577e9f81`
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: Compiled deterministically; negative-guard paths (`k=1`, `mode=3`, `budget=0`) pass with `rc=0, st=0, off=0, len=0, code=0` (`2.7–4.2ms`). Reference WASM (`src/generated/native-mlkem-protocol.mjs`, arg order `(arenaWords, 0, mode, k, budget)`) passes **12/12 seeded FIPS 203 round-trip KAT** (`k=2,3,4` keygen/encap/decap/implicit-reject, `1.1–3.4ms`, `ss_k2=8803406bda5361b8`, `ss_k3=a984f2bcfe4c98a7`, `ss_k4=f5ae6e2c625006e2`). Seeded **ELF64** keygen/encap/decap is **BLOCKED (0/3 keygen)** on a confirmed `gs_launcher_p2.elf` compiler codegen trap (`rc=3`) inside `pq_tail` (`src/selfhost/pq-packed.gs:49–54`) when called via `iterate(...)` with dynamic `suffix`/`u32_shl(suffix, 8*left)` (`tail_direct_0 rc=0`, `tail_direct_8 rc=0`, `tail_iter_1 rc=0`, `tail_iter_18 rc=3`, `5arg_const rc=0`).
- **Latency** (`env -i PATH=""`, 8 runs): `min=2.55ms`, `p50=3.30ms`, `max=6.55ms`
- **Wire ABI (`native-linux-regions-v1`)**: `u64le(len0), i64le(mode), i64le(k), i64le(budget) || s[len0]`. Output: `s[len0]` (`i32le`).
