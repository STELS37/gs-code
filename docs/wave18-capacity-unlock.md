# Wave 18 — Self-Hosted Compiler Capacity & Universality Unlock (Stages 2–5)

- **Host / Workspace:** `de3`, isolated verification in `/tmp/gs-w18-univ/`, promoted cleanly onto live `main`
- **Patch artifact:** `docs/wave18-capacity-unlock.patch` (153 lines; 6 files)
- **Fixpoint verification:** **5/5 bit-exact (`G1 === G2 === G3`)**, zero binary size bloat vs. Wave 17
- **Direct native ELF verification:** **PASS** on `sanity-simple.elf` (5/5 cases, sparse `ints(...)`) and `sanity-sumsq.elf` (5/5 cases, `iterate(...)` arithmetic)
- **Full sweep (`162.62s`):** `selfhost_87`: **2,640 / 2,726 (96.85%)** (**+2** vs. Wave 17), `compiler_40`: **1,410 / 1,476 (95.53%)** (**+2** vs. Wave 17); **`S3_fail` cut from 12 → 7 (−5)** with zero regressions

## 1. Root Cause & Changes (`docs/wave18-capacity-unlock.patch`)

Wave 18 removes artificial arena, token-count, machine-code byte, and region-extent caps across Stages 2–5 of the self-hosted compiler without weakening proofs or increasing compiled compiler binary sizes:

1. **`src/selfhost/source-inventory-resolver.gs`:**
   - Raised region extent bounds in `dc_publish`: `owner <= 1048576 || loanA <= 1048576 || loanB <= 524288` (4× arena, up from `262144 / 262144 / 131072`).
2. **`src/selfhost/record-projector.gs`:**
   - Arena `s`: `147456 → 262144`.
   - Token row capacity `tf_tok`: `24000 → 48000` (2×).
   - Relocated `tf_pc` / `tf_job` base: `131072 → 251904` (`251904 + 5*2048 = 262144`, zero overlap with max `tf_tok` offset `11008 + 5*48000 = 251008`).
   - Region gate `tf_gate`: `owner <= 1048576 || a <= 1048576 || b <= 524288`.
3. **`src/selfhost/record-emitter.gs`:**
   - Arena `s`: `262144 → 524288`.
   - Relocated `rs_fill` byte output base: `32768 → 65536` (eliminates overlap with `s[16..48015]` token→offset map).
   - Machine-code byte cap `rs_span`: `229376 → 458752` (448 KB = 2×).
   - Input caps: `ints_len(g) <= 262144` (was `131072`), `count <= 48000` (was `24000`).
4. **`src/selfhost/record-elf-linker.gs`:**
   - Arena `s`: `262144 → 524288`.
   - Input/code caps: `ints_len(g) <= 458760` (was `229384`), `nb <= 458752` (was `229376`, 448 KB = 2×).
5. **`scripts/gs-selfhost-compile.sh`:**
   - Stage 3 `u64le 262144`, Stage 4 `u64le 524288` with `skip=65536`, Stage 5 `u64le 524288`.
6. **`scripts/gs-selfhost-bootstrap.sh`:**
   - Stage 3 `--geo 262144,196608,0`, Stage 4 `--geo 524288,262144,0`, Stage 5 `--geo 524288,458760,0`.

## 2. 5/5 Bit-Exact Fixpoint Proof

Built via `node /tmp/gs-w18-univ/run_fixpoint.mjs` (33.12s), bootstrapping `g0p-resolver.elf` and `g0p-projector.elf` from Wave 17 live ELFs (`ae82d36`):

`FIXPOINT G1===G2: 5/5  G2===G3: 5/5`

| Artifact | Size (bytes) | SHA-256 (`G1 = G2 = G3`) |
|---|---:|---|
| `builder` | 144,927 | `9438b8fe6e25371fb6f6b7e089610049e614f81ae2faac88a1261c7c0feb844c` |
| `resolver` | 54,473 | `bd4cc290f45ddc8f74471c5da51940feda74c8fd337e3baaa5269c8b1d8c3f1c` |
| `projector` | 131,116 | `9e64971cb752b59d90988153484767083872810b00ae485b6cee35fbde612ece` |
| `emitter` | 21,111 | `6abe016bb64fc18431c0bd8fda29eb9254fb824d4639e73f334e8e3588a48651` |
| `linker` | 44,948 | `60a3e52d73fe7f1b42817902b75981a5a0deee5387e052483939456d5b73b7a2` |

## 3. Direct End-to-End Native ELF Verification

Compiled through all 5 Wave 18 `g3-*.elf` stages and executed natively on Linux x86-64 under empty environment (`env={"PATH": ""}`) with seccomp-BPF isolation enabled:

- **`sanity-simple.elf` (1,861 B, `s3_n=90`, `s4_nb=751`):** `fn h(a:ints,i:int) -> int = ints_get(ints(10,0,20),i,-1);` — **5/5 PASS** (`-1→-1, 0→10, 1→0, 2→20, 3→-1`).
- **`sanity-sumsq.elf` (2,036 B, `s3_n=98`, `s4_nb=923`):** `iterate(step, n, s)` sum of squares — **5/5 PASS** (`0→0, 1→0, 5→30, 10→285, 100→328350`).

## 4. Before / After Full Sweep Coverage

### `selfhost_87` (87 modules, 2,726 definitions)

| Metric | Wave 17 (`ae82d36`) | **Wave 18** | Delta |
|---|---:|---:|---:|
| `compiled_functions` | 2,638 | **2,640** | **+2** |
| `coverage_pct` | 96.77% | **96.85%** | **+0.08 pp** |
| `direct_abi_functions` | 1,158 | 1,158 | 0 |
| `adapter_abi_functions` | 1,234 | **1,236** | **+2** |
| `scalar_table_lowered_functions` | 246 | 246 | 0 |
| `S3_fail(st=0,magic=0)` | 12 | **7** | **−5** |
| `S4_fail(st=0)` | 3 | 5 | +2 (advanced from S3) |
| `ELF gen3-linker.elf exited 3` | 0 | 1 | +1 (advanced from S3) |
| `abi_unsupp_ret_or_regions` | 39 | 39 | 0 |
| `S1_fail(st1=0,ln=0)` | 27 | 27 | 0 |
| `ELF gen3-builder.elf exited 3` | 5 | 5 | 0 |
| `S2_fail(st=0,magic=0)` | 2 | 2 | 0 |

### `compiler_40` (40 modules, 1,476 definitions)

| Metric | Wave 17 (`ae82d36`) | **Wave 18** | Delta |
|---|---:|---:|---:|
| `compiled_functions` | 1,408 | **1,410** | **+2** |
| `coverage_pct` | 95.39% | **95.53%** | **+0.14 pp** |
| `direct_abi_functions` | 578 | 578 | 0 |
| `adapter_abi_functions` | 622 | **624** | **+2** |
| `scalar_table_lowered_functions` | 208 | 208 | 0 |
| `S3_fail(st=0,magic=0)` | 12 | **7** | **−5** |
| `S4_fail(st=0)` | 1 | 3 | +2 (advanced from S3) |
| `ELF gen3-linker.elf exited 3` | 0 | 1 | +1 (advanced from S3) |
| `abi_unsupp_ret_or_regions` | 28 | 28 | 0 |
| `S1_fail(st1=0,ln=0)` | 24 | 24 | 0 |
| `S2_fail(st=0,magic=0)` | 2 | 2 | 0 |
| `ELF gen3-builder.elf exited 3` | 1 | 1 | 0 |

### Per-Module Breakdown of Remaining Non-S1/ABI Failures (Wave 18)

- **`selfhost/source-arithmetic.gs`:** **135 / 154** (+2 unlocked vs. Wave 17; only `S3_fail: 1` left).
- **`selfhost/source-link.gs`:** 228 / 232 (`S3_fail: 2 → 0`, `S4_fail: 1 → 3`).
- **`selfhost/module-index.gs`:** 18 / 21 (`S3_fail: 3 → 2`, `ELF gen3-linker.elf exited 3: 1`).
- **`selfhost/mldsa-protocol.gs`:** 96 / 98 (`S4_fail: 2`).
- **`selfhost/parser-graph.gs`:** 38 / 42 (`S3_fail: 3`).
- **`selfhost/frontend.gs`:** 8 / 9 (`S3_fail: 1`).
- **`selfhost/storage.gs`:** 29 / 32 (`S2_fail: 2`).
- **`selfhost/binary.gs`:** 7 / 12 (`ELF gen3-builder.elf exited 3: 4`).
- **`selfhost/unicode-nfc.gs`:** 80 / 90 (`ELF gen3-builder.elf exited 3: 1`).

## 5. Wave 19 Roadmap (Highest-Leverage Remaining Bottlenecks)

1. **Diagnose Stage 4 (`S4_fail: 5`) and Stage 5 (`gen3-linker exit 3: 1`):** Inspect `selfhost/source-link.gs` (3), `selfhost/mldsa-protocol.gs` (2), and `selfhost/module-index.gs` (1) now that Wave 18 pushed them cleanly past Stage 3.
2. **Stage 1 remaining caps (`source-inventory-builder.gs`):**
   - Raise `tc >= 44000` (requires enlarging builder arena above `262144` since `130000 + 3*44000 = 262000`; blocks 3 `unicode-nfc.gs` functions).
   - Raise parameter arity packing `ar <= 12` → `ar <= 20` (Stage 3 already supports `n <= 20`; blocks `rg_mask_band` `ar=13`).
3. **Stage 3 label cap (`record-projector.gs:26`):** `tf_label_now` cap `id > 6000` (relevant to `parser-graph.gs` `S3_fail: 3` and `module-index.gs` `S3_fail: 2`).
4. **Stages 2–5 owned `ints(...)`, `ints_concat`, `text_slice`, `text_concat`:** Unlocks the 10 remaining `S1_fail` functions in `unicode-nfc.gs`, `unicode.gs`, `source-view.gs`, `elf-clock.gs`, and `graph.gs`.
5. **GreenChat `candidateGsIr: 5`:** `chain_amount_units.ts:33` (`safeScale`), `gcoins.ts:128` (`derivedUsdPriceNano`), `green_oracle.ts:157` (`deviationBps`), `swaps.ts:244` (`calculateSwapAmount`), `utxo.ts:21` (`utxoTransactionFee`).
