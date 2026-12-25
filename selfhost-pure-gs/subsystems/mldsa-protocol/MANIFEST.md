# Pure-GS Subsystem: `mldsa-protocol` (`src/selfhost/{keccak,pq-packed,mldsa-polynomial,mldsa-protocol}.gs`)

- **Sources**: unmodified `keccak.gs` + `pq-packed.gs` + `mldsa-polynomial.gs` + `mldsa-protocol.gs` (`38,380 B`, 204 functions)
- **Entrypoint**: `dsa_protocol(s:ints,mode:int,set:int,budget:int,messageBytes:int) -> ints` (`--ordinal 202`)
- **Build Flags**: `--ordinal 202 --regions 1 --scalars 4 --geo 1048576,0,0 --region-result` (no `--zero-owned`)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, post `292b6bf` `FN_MAX=1024`)
- **Binary**: `bin/mldsa-protocol.elf` (`129,935 B`)
- **SHA-256**: `465660e5bb7c4de15949ba55f1e9330222dbf9d9b9cc021d3a51904f2f4f44f1`
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: Compiled deterministically; negative-guard paths (`set=10`, `mode=3`, `budget=0`) pass with `rc=0, st=0, off=0, len=0, code=0` (`3.4–4.3ms`). Reference WASM (`src/generated/native-mldsa-protocol.mjs`, arg order `(arenaWords, 0, mode, set, budget, messageBytes)`) passes **12/12 seeded FIPS 204 round-trip KAT** (`set=44,65,87` keygen/sign/verify/tampered-sig, `3.1–10.0ms`, `sig_44=0c5c7db7342836e0`, `sig_65=06f81f44fb2c880a`, `sig_87=7a3201f2ac2b873d`). Seeded **ELF64** keygen/sign/verify is **BLOCKED (0/3 keygen)** on the same `gs_launcher_p2.elf` compiler codegen trap (`rc=3`) inside shared `pq_tail` (`src/selfhost/pq-packed.gs:49–54`) under `iterate(...)`.
- **Latency** (`env -i PATH=""`, 6 runs): `min=3.02ms`, `p50=3.98ms`, `max=4.31ms`
- **Wire ABI (`native-linux-regions-v1`)**: `u64le(len0), i64le(mode), i64le(set), i64le(budget), i64le(messageBytes) || s[len0]`. Output: `s[len0]` (`i32le`).
