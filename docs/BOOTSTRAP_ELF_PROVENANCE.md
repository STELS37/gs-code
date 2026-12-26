# Bootstrap ELF Provenance & Redundancy Audit (`GS-MASTER-BOOTSTRAP-PROVENANCE-FIX`)

- **Audited ref:** `origin/main` (post `514e357c1`, `gs multicall v14`)
- **Audit date:** 2026-12-26
- **Policy:** Phase 0 Moratorium (strictly **7** tracked `.elf` files in Git; zero new `.elf`, zero new `.c`, zero `.bak*`)
- **Total tracked bootstrap footprint (7 `.elf` + atlas):** **779,552 B** (`771,248 B` ELF64 + `8,304 B` atlas)

## Decision Summary

**Verdict: KEEP all 7 `.elf` binaries (+ `native-record-instruction-atlas.s32`) pinned in Git. All 3 prior provenance drifts are RESOLVED with zero binary changes.**

1. **`bootstrap/README.md` drift (resolved):** Already synced on `origin/main` (`514e357c1`) to `bootstrap/gs-seed.x86_64.elf` = `94,264 B` (`388427bb...`, `gs multicall v14`) and total ELF bytes = `771,248 B` (`753.17 KiB`). All 7/7 pinned `.elf` files + `native-record-instruction-atlas.s32` match `bootstrap/gs-seed.x86_64.elf.sha256` and `bootstrap/stages/SHA256SUMS`.
2. **S5 5,552 B drift (root-caused & verified 2/2 bit-exact):** Pinned `bootstrap/stages/native-record-elf-linker-linux.elf` (`287,503 B`, `55a1bb83...`) reproduces **2/2 bit-exact** from canonical **`src/selfhost/record-elf-linker.gs`**. The prior audit (`de41c1e7d`) rebuilt the **stale copy** `selfhost-pure-gs/src/record-elf-linker.gs` (`281,951 B`, `22575945...`), which is **exactly 5,552 B smaller** because it lacks Phase 2.2b/2.2c/2.2d/Landlock ABI=6 additions (`el_bpf_net_ext` syscalls `51,55,7,43,72,228`, `SOCK_STREAM` filter in `el_seccomp_filter_caps`, `el_landlock_prologue` with `flags` bit 12 / `flags <= 8191`, `42*__ia_nt` vs `26*__ia_nt`, and 16-bit `sock_fprog.len` encoding).
3. **`gs_launcher_p2.gs` build flags (documented & verified 2/2 bit-exact):** Compiling `selfhost-pure-gs/runtime/gs_launcher_p2.gs` via `bootstrap/gs-seed.x86_64.elf --compile` with `--cli --no-isolate --regions 0 --scalars 1 --scalar-result` reproduces **2/2 bit-exact** (`79,069 B`, `5867847a...`). Running via `scripts/gs-selfhost-compile.sh` fails at `ERR S1` because `gs_launcher_p2.gs` requires the driver's lowering; omitting `--no-isolate` produces `80,902 B` (`f40f6d6d...`).

All 6/6 binaries under `bootstrap/stages/` (S1–S5 + `gs_launcher_p2.elf`) are now **2/2 bit-exact reproducible** from tracked `.gs` sources on `origin/main`.

## Tracked ELF Provenance & Verification Table

| File | Bytes | SHA-256 (pinned on `origin/main`) | ELF64 Zero-Libc | Canonical `.gs` Source | Repo Caller Hits (`origin/main`) | 2x Rebuild Result (`/tmp/`) | Decision |
|---|---:|---|---|---|---|---|---|
| `bootstrap/gs-seed.x86_64.elf` | 94,264 | `388427bb815026ff5ec58ca822c7e262f01ac571b5c74a03857cfe006eba405a` | zero-libc (`gs multicall v14`) | Matches `bootstrap/gs-seed.x86_64.elf.sha256` | Canonical seed | N/A (root seed) | **KEEP (pinned)** |
| `bootstrap/stages/gs_launcher_p2.elf` | 79,069 | `5867847aa59288e4f1f06ad4a1e64093f84aecadbf8c8676301292b7ce804747` | `class=2 type=2 mach=62 ph=2 INTERP=0 DYN=0` | `selfhost-pure-gs/runtime/gs_launcher_p2.gs` | 36 | `DET_2X=True`, **`PINNED_MATCH=True`** | **KEEP (required bootstrap)** |
| `bootstrap/stages/native-source-inventory-builder-linux.elf` (S1) | 105,823 | `b355ad726962c7f46b161463c7654eac6b84f1a3a59e934aa3b4cc4becf09f9d` | `class=2 type=2 mach=62 ph=2 INTERP=0 DYN=0` | `selfhost-pure-gs/src/source-inventory-builder.gs` | 30 | `DET_2X=True`, **`PINNED_MATCH=True`** | **KEEP (required bootstrap)** |
| `bootstrap/stages/native-source-inventory-resolver-linux.elf` (S2) | 34,063 | `d4121e1c5ef879ee28d60daf13c759e4bf69d6b9d16143d8751ed99a4de581d3` | `class=2 type=2 mach=62 ph=2 INTERP=0 DYN=0` | `selfhost-pure-gs/src/source-inventory-resolver.gs` | 22 | `DET_2X=True`, **`PINNED_MATCH=True`** | **KEEP (required bootstrap)** |
| `bootstrap/stages/native-record-projector-linux.elf` (S3) | 90,335 | `56e3c004f605ccc8552d7f5fd4e65450c5f0908f65dfaeaa90a23bbfda32cd69` | `class=2 type=2 mach=62 ph=2 INTERP=0 DYN=0` | `selfhost-pure-gs/src/record-projector.gs` | 24 | `DET_2X=True`, **`PINNED_MATCH=True`** | **KEEP (required bootstrap)** |
| `bootstrap/stages/native-record-emitter-linux.elf` (S4) | 80,191 | `6d7918c6408899c0fc924c700656c32703db9fa90b834bf8785bf0da9c03d24b` | `class=2 type=2 mach=62 ph=2 INTERP=0 DYN=0` | `selfhost-pure-gs/src/record-emitter.gs` | 33 | `DET_2X=True`, **`PINNED_MATCH=True`** | **KEEP (required bootstrap)** |
| `bootstrap/stages/native-record-elf-linker-linux.elf` (S5) | 287,503 | `55a1bb83b1e72686d37f11a8835b195ee2ca5690584fa95a4634e6159a0f1261` | `class=2 type=2 mach=62 ph=2 INTERP=0 DYN=0` | `src/selfhost/record-elf-linker.gs` | 27 | `DET_2X=True`, **`PINNED_MATCH=True`** | **KEEP (required bootstrap)** |
| `bootstrap/stages/native-record-instruction-atlas.s32` (data) | 8,304 | `ff29b9cf1912422c78a2e1abc978e7ba34af092b3897f5d90164e019499ccde1` | N/A (data table) | Tracked in `bootstrap/stages/SHA256SUMS` | Used by S4/S5 | N/A | **KEEP (pinned)** |

All 7 entries in `bootstrap/stages/SHA256SUMS` match the committed blobs on `origin/main`, and `bootstrap/gs-seed.x86_64.elf` matches `bootstrap/gs-seed.x86_64.elf.sha256`.

## Hard Fallback Callers for `bootstrap/stages/`

- `scripts/gs-selfhost-compile.sh:110-111,130` — resolves `GEN_DIR` and helper ELFs from `bootstrap/stages/` when `.gs-cache/cas/` is absent.
- `scripts/gs-selfhost-bootstrap.sh:5-6` — passes `bootstrap/stages` as default `GS_SELFHOST_SEED_DIR`.
- `scripts/test-effect-seccomp-bpf.sh:12` — falls back to `bootstrap/stages/gs_launcher_p2.elf`.
- `selfhost-pure-gs/runtime/gs_driver_p3.c:3775-3783` — hard-coded fallback search path for `gs_launcher_p2.elf` and `GEN_DIR`.
- `scripts/gs-anticopy-gate.sh:67,69,120` — fallback lookup in `bootstrap/stages/`.
- `scripts/gs-contracts.sh:4` — documents `.gs-cache/cas/` → `bootstrap/stages/` resolution order.

## Verified Reproducibility Commands

Run in an isolated `/tmp/` checkout extracted via `git archive origin/main`:

### S5 (`native-record-elf-linker-linux.elf`) — 2/2 Bit-Exact (`287,503 B`, `55a1bb83...`)
```sh
env -i PATH="/usr/bin:/bin" \
  GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" \
  GS_LAUNCHER="$PWD/bootstrap/stages/gs_launcher_p2.elf" \
  GS_SELFHOST_NO_CACHE=1 \
  /bin/sh scripts/gs-selfhost-compile.sh \
  src/selfhost/record-elf-linker.gs /tmp/s5.elf \
  --ordinal -1 --regions 2 --scalars 0 --geo 2097152,1835016,0 --region-result --zero-owned
```

### Launcher (`gs_launcher_p2.elf`) — 2/2 Bit-Exact (`79,069 B`, `5867847a...`)
```sh
env -i PATH="" \
  ./bootstrap/gs-seed.x86_64.elf --compile \
  selfhost-pure-gs/runtime/gs_launcher_p2.gs /tmp/gs_launcher_p2.elf \
  --cli --no-isolate --regions 0 --scalars 1 --scalar-result
```

### S5 5,552 B Root Cause Detail
- `selfhost-pure-gs/src/record-elf-linker.gs` is a **stale copy** missing 50 lines of Phase 2.2b/2.2c/2.2d/Landlock ABI=6 changes present in `src/selfhost/record-elf-linker.gs`:
  - `el_bpf_net_ext`: missing syscalls `51` (`getsockname`), `55` (`getsockopt`), `7` (`poll`), `43` (`accept`), `72` (`fcntl`), `228` (`clock_gettime`).
  - `el_seccomp_filter_caps`: missing `SOCK_STREAM` filter (`el_bpf_and_eq(..., 24, 255, 1)`).
  - Missing `el_landlock_prologue(s, en)` and `flags` bit 12 (`flags <= 8191` vs `4095`).
  - BPF count coefficient: `42*__ia_nt` vs `26*__ia_nt` (+16 instructions).
  - `sock_fprog.len` 16-bit encoding: `(__lv1004_4 & 255), ((__lv1004_4 >> 8) & 255)` vs `__lv1004_4, 0`.
- Rebuilding the stale copy deterministically yields `281,951 B` (`22575945...`), exactly **5,552 B** smaller than canonical `287,503 B` (`55a1bb83...`).
