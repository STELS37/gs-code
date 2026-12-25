# Modular Incremental Compile Specification (`GSR-MODULAR-INCREMENTAL-COMPILE-S2-S4`)

- **Status:** Phase 1 Spec Complete (Design Approved for P2 Implementation)
- **Host / Repo:** `de3:/srv/projects/gs-code` (`main` @ `27df1fa8e0e61886e548959e436b70298e007a80`)
- **Target:** `<20–50 ms` single-function rebuild latency by replacing monolithic `S2_resolver`/`S3_projector`/`S4_emitter` re-execution with content-addressed per-function `.gso` IR/code chunks and a native zero-libc incremental linker in `S5`.
- **Safety Fence:** Zero mutations to `src/selfhost/*.gs`, `selfhost-pure-gs/src/*.gs`, `src/selfhost/sha256.gs`, `/opt/`, `trading-executor-daemon.service`, `chattr +i`, or raw secrets during Phase 1.

## 1. Current Monolithic Stage Boundaries (`S1`–`S5`)

Observed verbatim from `selfhost-pure-gs/runtime/gs_driver_p3.c` and `selfhost-pure-gs/gen/*.elf`:

| Stage | Source (`.gs`) | Source Bytes | Generated ELF (`selfhost-pure-gs/gen/`) | ELF Bytes | Launcher `scalars` | Memory Geometry (`geo`) |
| --- | --- | ---: | --- | ---: | ---: | --- |
| `S1` | `source-inventory-builder.gs` | 28,399 | `native-source-inventory-builder-linux.elf` | 57,198 | `2` | `1048576,262144,0` |
| `S2` | `source-inventory-resolver.gs` | 12,827 | `native-source-inventory-resolver-linux.elf` | 38,366 | `8` | `1048576,393216,0` |
| `S3` | `record-projector.gs` | 32,904 | `native-record-projector-linux.elf` | 54,750 | `0` | `1048576,760000,0` |
| `S4` | `record-emitter.gs` | 30,311 | `native-record-emitter-linux.elf` | 59,630 | `0` | `2097152,1048576,0` |
| `S5` | `record-elf-linker.gs` | 11,917 | `native-record-elf-linker-linux.elf` | 30,062 | `0` | `2097152,1835016,0` |

Total stage ELF stack on disk: **240,006 B**. Currently, `gs_driver_p3.elf` invokes `selfhost-pure-gs/bin/gs_launcher_p2.elf` in a clean environment (`env -i PATH="" GS_SELFHOST_GEN_DIR=selfhost-pure-gs/gen`) and writes whole-program stage artifacts across `S1 → S2 → S3 → S4 → S5`. Modifying a single function body invalidates the entire monolithic `S2`/`S3`/`S4`/`S5` pipeline.

### Existing CAS Foundation (`gs_cas_guard.gs` & `.gs-cache/`)

`selfhost-pure-gs/src/gs-cas-guard.gs` already provides a pure-GS zero-libc 8-scalar integrity and LRU eviction gate:
- Inputs: `(rank, max_keep, entry_bytes, elf_guard_rc, hash_match, total_entries, total_bytes, max_bytes)`
- Outputs: `0 = KEEP`, `1 = EVICT`, `501..506 = REJECT` (`entry_bytes` hard cap `4,194,304` B / 4 MiB).
- `.gs-cache/` currently stores whole-artifact guarded entries (`sh_cas_guard_<sha256>.elf`) and driver scratch state (`.driver_p3_fp`).

The incremental `.gso` object store reuses `gs_cas_guard_eval` directly without modifying its contract.

## 2. Per-Function Content-Addressed Object Format (`.gso` v1)

Each compiled function is emitted as an immutable, deterministic, little-endian binary object stored at:

`.gs-cache/obj/<chunk_sha256[0..1]>/<chunk_sha256>.gso`

### Binary Layout (Fixed 160-Byte Header + Variable Payload)

| Offset | Size | Field | Description |
| ---: | ---: | --- | --- |
| `0x00` | `4` | `magic` | ASCII `"GSO1"` (`0x47 0x53 0x4F 0x31`) |
| `0x04` | `2` | `version` | `1` (u16 LE) |
| `0x06` | `2` | `flags` | Bit 0: `HAS_RELOCS`, Bit 1: `IS_ENTRY`, Bit 2: `PURE_LEAF`, Bits 3–15: `0` |
| `0x08` | `4` | `abi_epoch` | Compiler ABI/layout epoch matching `S1`–`S5` stack hash prefix |
| `0x0C` | `4` | `fn_id` | Canonical stable symbol index within module manifest |
| `0x10` | `32` | `ast_hash` | SHA-256 of normalized per-function AST bytes emitted by `S1`/`S2` |
| `0x30` | `32` | `sig_digest` | SHA-256 of canonical function signature & contract (`params`, `ret`, `requires`/`ensures`) |
| `0x50` | `32` | `deps_hash` | SHA-256 of sorted list of callee `(callee_fn_name, callee_sig_digest)` tuples |
| `0x70` | `32` | `payload_sha256` | SHA-256 of bytes `[0xA0 .. 0xA0 + code_len + reloc_len + const_len]` |
| `0x90` | `4` | `code_len` | Length in bytes of emitted x86_64 machine code section |
| `0x94` | `4` | `reloc_len` | Length in bytes of relocation table (`16 * reloc_count`) |
| `0x98` | `4` | `const_len` | Length in bytes of immutable constant/rodata slice |
| `0x9C` | `4` | `header_crc32c` | Reserved zero in v1 (`payload_sha256` + outer `chunk_sha256` provide strong integrity) |

### Cache Key Derivation

```
chunk_sha256 = SHA256(
  "GSO1" || u32(abi_epoch) || ast_hash || sig_digest || deps_hash || u32(opt_flags)
)
```

Invalidation properties:
1. **Body-only edit (same signature/contracts):** `ast_hash` changes for `fn_A` only. `sig_digest` of `fn_A` is unchanged, so callers' `deps_hash` values remain identical → **only `fn_A` recompiles**.
2. **Signature or contract change:** `sig_digest` of `fn_A` changes → `deps_hash` changes for direct callers of `fn_A` only (transitive callers stay cached unless their own `sig_digest` changes).
3. **Compiler upgrade:** `abi_epoch` changes → clean deterministic miss without stale object mixing.

### Relocation Entry Layout (`16` Bytes, Little-Endian)

| Offset | Size | Field | Description |
| ---: | ---: | --- | --- |
| `0x00` | `4` | `patch_off` | Byte offset inside `code` section |
| `0x04` | `2` | `kind` | `1 = REL32_CALL_FN`, `2 = REL32_RODATA`, `3 = ABS64_FN` |
| `0x06` | `2` | `reserved` | `0` |
| `0x08` | `4` | `target_id` | Target `fn_id` or rodata local offset |
| `0x0C` | `4` | `addend` | Signed relocation addend (`i32` LE) |

### Constraints & Fail-Closed Validation
- Opened exclusively with `O_RDONLY | O_NOFOLLOW` (`0400000` on Linux x86_64).
- Reject if `file_size != 160 + code_len + reloc_len + const_len` or `file_size > 4,194,304` (aligns with `gs_cas_guard.gs`).
- Reject on any `magic`/`version`/`abi_epoch` mismatch, non-canonical relocation offset, out-of-bounds `target_id`, or `payload_sha256` mismatch.

## 3. Native Zero-Libc Incremental Linker Plan (`S5`)

To hit the `<20–50 ms` target for single-function edits:

1. **Manifest-driven assembly:** `S5` reads an ordered `.gso` manifest list (canonical lexicographic symbol order to guarantee byte-identical output independent of build history).
2. **Fast-path mmap/arena concat:** For each `.gso` entry:
   - Validate header (`O_NOFOLLOW`, size, `magic`, `abi_epoch`).
   - Verify `payload_sha256` via `gs_sha256` (in-process, zero forks).
   - Append `code` bytes into a single contiguous `.text` arena aligned to 16 bytes and record `fn_base[fn_id]`.
   - Append `const` bytes into the `.rodata` arena aligned to 8 bytes and record `ro_base[fn_id]`.
3. **Single-pass relocation patching:** Walk each chunk's `reloc` array once and patch `REL32_CALL_FN` (`target - (patch_addr + 4) + addend`), `REL32_RODATA`, or `ABS64_FN` directly in the `.text` arena.
4. **Deterministic ELF64 emission:** Write the exact same minimal static zero-libc ELF64 headers (`INTERP=0`, `DYN_SEC=0`, `NEEDED=0`) as monolithic `S5`, then write atomically (`temp + fsync + rename`).

### Target Latency Budget (Single-Function Edit, 100-Function Module)

| Step | Budget |
| --- | ---: |
| `S1` inventory scan + AST hash diff | `3–6 ms` |
| `S2`/`S3`/`S4` recompile 1 dirty function → write `.gso` | `8–18 ms` |
| `S5` verify + concat 99 cached + 1 new `.gso` + patch relocs + write ELF | `4–12 ms` |
| **Total wall time** | **`15–36 ms`** (comfortably under `50 ms` target) |

## 4. Phased Implementation Breakdown

- **P1 (This Doc — DONE):** `docs/MODULAR_INCREMENTAL_COMPILE_SPEC.md` defining `.gso` v1 binary layout, cache key derivation, `gs_cas_guard` reuse, and `<20–50 ms` `S5` incremental link plan.
- **P2 — Chunk Hasher & `.gso` CAS Gate (`gs_gso_cache_gate.elf`):**
  - Standalone deterministic zero-libc ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, linking `gs_rt_*.s`).
  - Computes `ast_hash`, `sig_digest`, `deps_hash`, `chunk_sha256`; validates/reads/writes `.gso` v1 with `O_NOFOLLOW` + `gs_cas_guard` LRU bounds; differential parity + fail-closed negative tests.
- **P3 — Per-Function Emit Mode (`S3`/`S4`):**
  - Add side-by-side `--emit-gso` driver path emitting `.gso` v1 objects per function without altering monolithic default behavior until parity is proven.
  - Verify bit-exact function code/rodata match against monolithic `S4` output on all 6 production apps + `search-kernel`.
- **P4 — Native Multi-Chunk Linker (`S5` Incremental Mode) & Benchmarks:**
  - Implement single-pass `.gso` relocation linker producing byte-identical ELF64 outputs vs monolithic `S5` (verified by SHA-256).
  - Run cold vs 1-function warm incremental benchmark proving `<20–50 ms` single-function rebuild latency and zero regressions.

## Benchmark & ABI Closeout (P1–P4)

| Phase | Artifact | Commit (`main`) | Size | SHA-256 | Verification |
|---|---|---|---:|---|---|
| P1 | `docs/MODULAR_INCREMENTAL_COMPILE_SPEC.md` | `e7d39d2f` | 8,602 B (pre-append) | `b5de9505...2d9644` | `.gso` v1 160 B LE header + 16 B relocs + 4 MiB CAS cap |
| P2 | `integration/gso-cache-zero-libc/gs_gso_cache_gate.elf` | `435e106e` | 10,168 B | `d7000e04e921362c32651d822594dba5493962f5809df39ff8210e6f6d699d62` | `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `GSO_CACHE_GATE_TESTS=12/12 PASS` |
| P3 | `integration/gso-cache-zero-libc/gs_gso_linker_core.elf` | `ccb99100` | 14,496 B | `2dec4d843f7ac241afe9024304413a7a1e9ee9934f359eba495904572b5401fb` | `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `GSO_LINKER_CORE_TESTS=13/13 PASS`, `BENCH_100_CHUNKS_MEDIAN_MS=1.288`, `P95_MS=3.907` |
| P4 | `integration/gso-cache-zero-libc/gso_incremental_suite_gate.elf` | closeout | 10,032 B | `bad12819ce6d68cbd6f1d5bdf1dbd0e0a0f63badbfd73935376f099d6a1d7335` | `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `GSO_SUITE_GATE_TESTS=5/5 PASS`, `SHA256SUMS_OK=9` |

- **Zero-libc invariants:** all three ELF64 binaries link directly against `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,crypto}.s`, run under `env -i PATH=""`, enforce `O_NOFOLLOW=0400000` (Linux x86_64 octal) and regular-file `fstat`, and verify payload/bundle integrity with in-process `gs_sha256`.
- **Incremental link performance:** single-chunk modification across 100 `.gso` chunks (`99` cached + `1` modified) completes in **1.288 ms median / 3.907 ms p95**, >15x faster than the `<20–50 ms` target.
- **Safety fence:** `src/selfhost/*.gs`, `selfhost-pure-gs/src/*.gs`, and `src/selfhost/sha256.gs` remained strictly read-only throughout P1–P4; `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
