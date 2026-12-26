# SHA-256 Hardware Fast-Path ABI & Benchmark

**Host:** `de2-netcup` (`AMD EPYC-Genoa Processor`, flags: `aes avx2 bmi1 bmi2 sha_ni`)  
**Isolation:** `env -i PATH=""` (zero-libc static ELFs, no `PATH`, no env vars)  
**Baseline HEAD:** `04a207af2f0a4a8a644cb7ce93a453100b69e2cd`  
**Parity:** `5/5` bit-exact SHA-256 prefix matches across pure-GS, `gs_rt_crypto.s`, and SHA-NI (`PARITY_RT_VS_SHANI=PASS`).

---

## 1. Measured Benchmark (Pure-GS vs `gs_rt_crypto.s` vs SHA-NI)

Buffer fill pattern: `buf[i] = (i * 31 + 17) & 255`. Pure-GS binary compiled via `bootstrap/gs-seed.x86_64.elf --det-compile --cli --regions 0 --scalars 0` (`41,566 B`, `det=1`, `zero_libc=1`, `sha256=42df11c10e1d50e9cf8002a6554bcef8e532a5ae058ebb2c2c7e04c105f176bb`) using the verbatim 8x-unrolled `sha256_core_at` implementation from `tools/gs-symbol-store/dag-parts/gs_symstore_dag_p01.gs`. Native binary compiled with `gcc -O3 -msha -msse4.1 -mssse3 -static` linking `selfhost-pure-gs/runtime/gs_rt_crypto.s` (`gs_sha256`).

| Size | Pure-GS (ns) | Pure-GS (MiB/s) | `gs_rt_crypto.s` (ns) | `gs_rt_crypto.s` (MiB/s) | SHA-NI (ns) | SHA-NI (MiB/s) | RT / GS | SHA-NI / GS | SHA-NI / RT | Digest[:16] |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 128 B | 59,383.8 | 2.06 | 962.9 | 126.8 | 143.0 | 853.6 | 61.67× | 415.27× | 6.73× | `fdb50d75cc2ca565` |
| 1 KiB | 291,169.6 | 3.35 | 5,270.8 | 185.3 | 636.7 | 1,533.8 | 55.24× | 457.31× | 8.28× | `56e147db975bb990` |
| 8 KiB | 2,203,814.8 | 3.54 | 38,445.6 | 203.2 | 4,670.8 | 1,672.6 | 57.32× | 471.83× | 8.23× | `dbad062eb0fd46ce` |
| 64 KiB | 17,249,483.1 | 3.62 | 304,897.8 | 205.0 | 43,653.0 | 1,431.7 | 56.57× | 395.15× | 6.98× | `f8a38b49873588ee` |
| 1 MiB | 271,639,687.4 | 3.68 | 5,083,456.2 | 196.7 | 700,758.7 | 1,427.0 | 53.44× | 387.64× | 7.25× | `042d84d3772b8cc9` |

**Why pure-GS is ~3.6 MiB/s:** S4 lacks native `ror32`/`bswap32` (and peephole `(x >> n) | (x << (32 - n)) -> ror`), so every SHA-256 round expands rotations into shift/shift/or pairs and `sha_load_w4` expands byte swaps into shift/mask chains.  
**Key takeaway:** Moving from pure-GS to `gs_rt_crypto.s` already eliminates **~98.2%** of SHA-256 compute (`53–62×`). Moving to SHA-NI (`src/selfhost/x86-crypto.gs`) eliminates **~99.7–99.8%** (`388–472×`).

---

## 2. Projected End-to-End Speedup (Amdahl's Law)

Formula: `T_new = T_base * ((1 - p) + p / S)`, where `p` is the actual share of wall time spent in SHA-256. Because `gs_symstore_cas` and `gs_symstore_dag` are not isolated to pure SHA-256, projections are stated honestly as a function of SHA-256 share `p`.

### `gs_symstore_cas` (`65.0 ms` baseline, 128 B–1 KiB profile: `S_rt = 55.24×`, `S_ni = 457.31×`)

| SHA-256 share `p` | Projected w/ `gs_rt_crypto.s` | Delta | Projected w/ SHA-NI | Delta |
|---:|---:|---:|---:|---:|
| 15% | 55.4 ms | -14.7% | 55.3 ms | -15.0% |
| 30% | 45.9 ms | -29.5% | 45.5 ms | -29.9% |
| 45% | 36.3 ms | -44.2% | 35.8 ms | -44.9% |

### `gs_symstore_dag` `LARGE COLD` (`2,093.0 ms` baseline, round 9 `7b2a0714`, 8 KiB–64 KiB profile)

Using 8 KiB ratios (`S_rt = 57.32×`, `S_ni = 471.83×`; 64 KiB ratios `56.57×` / `395.15×` differ by `< 1 ms`):

| SHA-256 share `p` | Projected w/ `gs_rt_crypto.s` | Delta | Projected w/ SHA-NI | Delta |
|---:|---:|---:|---:|---:|
| 30% | 1,476.1 ms | -29.5% | 1,466.4 ms | -29.9% |
| 50% | 1,064.8 ms | -49.1% | 1,048.7 ms | -49.9% |
| 70% | 653.5 ms | -68.8% | 631.0 ms | -69.9% |
| 85% | 345.0 ms | -83.5% | 317.7 ms | -84.8% |

*Note:* Small-batch `gs_symstore_dag` (`N=500 SMALL_COLD`, `~0.1637 ms/sym`) is syscall/parser-bound (`~84%` outside `verify_gs_source`/`body_sha`/`sig_sha` per round-2 profiling), so hardware SHA-256 primarily unlocks `LARGE COLD` and bulk CAS/TLS record hashing rather than small-batch commit latency.

---

## 3. Minimal Fast-Path ABI & Integration Contract

Goal: a single, zero-allocation, zero-libc contract shared by `gs_symstore_cas`, `gs_symstore_dag`, `tls13_core`, and `src/selfhost/sha256.gs` with no duplicated round constants or endian logic.

### 3.1 Existing Assets Reused
- **Hardware probe & loop:** `src/selfhost/x86-crypto.gs` (`crypto_sha_probe` 52 B, `crypto_probe_restore` 6 B, `crypto_sha_loop` 788 B using `SHA256RNDS2`/`SHA256MSG1`/`SHA256MSG2`/`PSHUFB`, 6 pinned SHA-256 identity contracts; parity gate `tools/gs-canon/verify_x86_crypto_parity.gs` `PASS 23/23`).
- **Scalar asm fallback:** `selfhost-pure-gs/runtime/gs_rt_crypto.s` (`gs_sha256`, `gs_hmac_sha256`, `gs_ct_eq`, `gs_hex_encode`, `gs_hex_decode`, `gs_b64_encode`, `gs_b64_decode`; `GS_RT_P2_SELFTEST=PASS 32/32`).
- **Pure-GS baseline fallback:** `sha256_core_at` (used on non-x86_64 targets such as AArch64 or when runtime dispatch is disabled).

### 3.2 Canonical ABI Signatures (SysV x86_64 / Pure-GS Lowering)

```text
gs_sha256_caps() -> u64
  bit 0 (0x01): SHA-NI available (CPUID.(EAX=7,ECX=0):EBX[29] == 1 && SSSE3/SSE4.1)
  bit 1 (0x02): scalar asm fast-path available (bswap/ror)
  bit 2..63:    reserved (MUST be 0)

gs_sha256_raw(src: ptr, len: u64, dst32: ptr) -> i64
  Preconditions:
    - dst32 != 0, writable for at least 32 bytes
    - if len > 0: src != 0, readable for len bytes
    - src[0..len) and dst32[0..32) MAY alias safely (digest emitted after last block read)
    - len <= MAX_SHA256_LEN (default fail-closed bound: 64 MiB per call)
  Returns:
    - 0 on success (writes big-endian 32-byte FIPS 180-4 digest to dst32)
    - negative errno on invalid pointer/length (-22 EINVAL)

gs_sha256_compress_blocks(state8: ptr, blocks: ptr, nblocks: u64) -> i64
  Preconditions:
    - state8 != 0, writable 32 bytes (8 x u32 host-endian SHA-256 chaining state)
    - if nblocks > 0: blocks != 0, readable for nblocks * 64 bytes
  Returns:
    - 0 on success; updates state8[0..8) in place
    - negative errno (-22 EINVAL) if state8 == 0 or (nblocks > 0 && blocks == 0)
```

### 3.3 Register & Clobber Rules (Zero Heap, Zero Red-Zone Reliance)
- **Arguments (SysV AMD64):** `rdi = src/state8`, `rsi = len/blocks`, `rdx = dst32/nblocks`; return `rax = 0` or `-EINVAL`.
- **Callee-saved preservation:** `rbx`, `rbp`, `r12..r15` MUST be preserved (explicitly `push/pop rbx` around `cpuid` as enforced by `crypto_probe_restore` in `src/selfhost/x86-crypto.gs`).
- **XMM preservation:** `xmm0..xmm7` scratch only inside the SHA-NI leaf; no AVX-512 / `vzeroupper` transition cost required.
- **No dynamic allocation:** all padding (64–128 B tail block) lives on stack or caller-provided arena slot (`<= 128 B`), compatible with strict seccomp-BPF profiles and `env -i PATH=""`.
- **No syscalls:** pure CPU instruction execution (`mmap`/stack reads only).

### 3.4 Dispatch & Fallback Policy
1. **One-time CPUID probe** (cached in a single immutable slot at process init, or inline check for stateless leaf ELFs):
   - If `gs_sha256_caps() & 0x01`: dispatch to SHA-NI (`crypto_sha_loop`).
   - Else if `gs_sha256_caps() & 0x02`: dispatch to `gs_rt_crypto.s` (`gs_sha256`, scalar `bswap`/`ror`).
   - Else (non-x86_64 or probe failure): dispatch to pure-GS `sha256_core_at`.
2. **Fail-closed guarantee:** if CPUID probe is skipped or returns 0, output is bit-for-bit identical via fallback; no undefined instructions (`SIGILL`) can ever execute.
3. **Deterministic parity requirement:** any consumer migrating to `gs_sha256_raw` must preserve identical digests across all three backends (`verify_x86_crypto_parity.gs` + empty, `"abc"`, 55/56/63/64/65 B block-boundary vectors, and 128 B–1 MiB regression vectors).

### 3.5 Rollout Sequence (Post-P0/P1, Zero Duplication)
1. **Step 1 — Wire `gs_sha256_raw` in S4/runtime** once `gs_driver_p3.c` / S1–S5 compression closes (add `ror32`/`bswap32` peephole in parallel for non-SHA-NI pure-GS code).
2. **Step 2 — Cut over `gs_symstore_dag` (`dag-parts/gs_symstore_dag_p01.gs`)**: replace `sha256_core_at` body with `gs_sha256_raw` (keep `sha_emit_hex` / `sha_emit_raw` thin wrappers). Re-run `N=500 LARGE COLD` and `SMALL_COLD` benchmarks + exact `txlog` parity.
3. **Step 3 — Cut over `gs_symstore_cas` (`cas-parts/01_mem_io_sha_paths.gs`)** and shared `core-parts/symbol_store_core_p01.gs`, `gs_symstore_occ.gs`, `gs_symstore_link.gs`: delete duplicate `sha256_k` tables (`5` copies currently exist across `tools/gs-symbol-store/`).
4. **Step 4 — Cut over `tls13_core` and `src/selfhost/sha256.gs` / `std/sha256.gs`**: route transcript/HKDF/HMAC compression through `gs_sha256_compress_blocks` and keep `std/sha256.gs` as the pure-GS fallback specification.
