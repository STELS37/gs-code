# Pure-GS Subsystem: `mldsa-protocol` (`src/selfhost/{keccak,pq-packed,mldsa-polynomial,mldsa-protocol}.gs`)

- **Sources**: `keccak.gs` + `pq-packed.gs` + `mldsa-polynomial.gs` + `mldsa-protocol.gs` (`38,380 B`, 204 functions) + subsystem-local `pq_i32(x)` signed-32-bit range-wrap workaround (12 `ints_set` sites; zero changes to `src/selfhost/*.gs`)
- **Entrypoint**: `dsa_protocol(s:ints,mode:int,set:int,budget:int,messageBytes:int) -> ints` (`--ordinal 203`, shifted +1 by `pq_i32`)
- **Build Flags**: `--ordinal 203 --regions 1 --scalars 4 --geo 1048576,0,0 --region-result` (no `--zero-owned`)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, post `292b6bf` `FN_MAX=1024`)
- **Binary**: `bin/mldsa-protocol.elf` (`130,525 B`)
- **SHA-256**: `f2403c57e68c72874a4c707dcb7da6fa6548ed76426d55e29460c04950cfbdca`
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: **VERIFIED 12/12 seeded FIPS 204 round-trip KAT parity** (`set=44,65,87` keygen/sign/verify/tampered-sig) against reference WASM (`src/generated/native-mldsa-protocol.mjs`, bit-exact): `sig_44=0c5c7db7342836e0`, `sig_65=06f81f44fb2c880a`, `sig_87=7a3201f2ac2b873d` (`verify ok=1`, `verify_bad ok=0`). Root cause of prior `rc=3` trap proven via `objdump`: `record-emitter.gs` emits signed 32-bit range check `[-2147483648, 2147483647]` in `ints_set`, trapping on unsigned `0x80000000..0xffffffff` values from `u32_*`/`keccak_*`/`dsa_diff_word`. Fixed in subsystem build via `fn pq_i32(x:int)->int=x>2147483647?x-4294967296:x;` (pending upstream `record-emitter.gs` patch logged in `AGENT_BACKLOG.md`).
- **Latency** (`env -i PATH=""`, 12 seeded KAT runs): ELF `min=94.83ms`, `p50=190.24ms`, `max=355.86ms` (WASM `min=2.44ms`, `p50=5.92ms`, `max=10.12ms`)
- **Wire ABI (`native-linux-regions-v1`)**: `u64le(len0), i64le(mode), i64le(set), i64le(budget), i64le(messageBytes) || s[len0]`. Output: `s[len0]` (`i32le`).
