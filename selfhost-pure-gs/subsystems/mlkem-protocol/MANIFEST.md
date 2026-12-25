# Pure-GS Subsystem: `mlkem-protocol` (`src/selfhost/{keccak,pq-packed,mlkem-polynomial,mlkem-protocol}.gs`)

- **Sources**: `keccak.gs` + `pq-packed.gs` + `mlkem-polynomial.gs` + `mlkem-protocol.gs` (`29,985 B`, 150 functions) + subsystem-local `pq_i32(x)` signed-32-bit range-wrap workaround (13 `ints_set` sites; zero changes to `src/selfhost/*.gs`)
- **Entrypoint**: `kem_protocol(s:ints,mode:int,k:int,budget:int) -> ints` (`--ordinal 149`, shifted +1 by `pq_i32`)
- **Build Flags**: `--ordinal 149 --regions 1 --scalars 3 --geo 1048576,0,0 --region-result` (no `--zero-owned`)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, post `292b6bf` `FN_MAX=1024`)
- **Binary**: `bin/mlkem-protocol.elf` (`103,983 B`)
- **SHA-256**: `c8b702a897a52f67cac2a2a8ce3ed61876fcd0569ff4b6a850c0713e7379231b`
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: **VERIFIED 12/12 seeded FIPS 203 round-trip KAT parity** (`k=2,3,4` keygen/encap/decap/implicit-reject) against reference WASM (`src/generated/native-mlkem-protocol.mjs`, bit-exact): `ss_k2=8803406bda5361b8` (`rej=171f76099c365055`), `ss_k3=a984f2bcfe4c98a7` (`rej=d5476c303a2859b7`), `ss_k4=f5ae6e2c625006e2` (`rej=6be0a2c0c39995a6`). Root cause of prior `rc=3` trap proven via `objdump`: `record-emitter.gs` emits signed 32-bit range check `[-2147483648, 2147483647]` in `ints_set`, trapping on unsigned `0x80000000..0xffffffff` values from `u32_*`/`keccak_*`. Fixed in subsystem build via `fn pq_i32(x:int)->int=x>2147483647?x-4294967296:x;` (pending upstream `record-emitter.gs` patch logged in `AGENT_BACKLOG.md`).
- **Latency** (`env -i PATH=""`, 12 seeded KAT runs): ELF `min=25.94ms`, `p50=52.70ms`, `max=77.65ms` (WASM `min=1.20ms`, `p50=1.57ms`, `max=7.57ms`)
- **Wire ABI (`native-linux-regions-v1`)**: `u64le(len0), i64le(mode), i64le(k), i64le(budget) || s[len0]`. Output: `s[len0]` (`i32le`).
