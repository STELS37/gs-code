# Self-Host 2-Generation Reproducibility & Office Slice Verification Report

- **Date:** 2026-12-26
- **Goal:** `GS-MASTER-COMPILER-SELFHOST-OFFICE-SLICE` (Master Plan §11)
- **Repository:** `/srv/projects/gs-code` (`de3`)
- **Base `HEAD`:** `7a4a7ec4b7f3`
- **Status:** `PASS` for 2-generation cross-run reproducibility (`5/5`), unseen Office slice determinism/execution (`5/5`), and `PRC1` certificate self-test (`10/10`); **1 stale on-disk artifact gap documented** (`selfhost-pure-gs/gen/native-record-emitter-linux.elf`).

## 1. Seed & Stack Verification

- **Seed binary:** `bootstrap/gs-seed.x86_64.elf` (`72,096 B`)
- **SHA-256:** `dd7b224a8450ae926c139768a91bf15de72f8ba9f16ae31ab1109869c865f8e7` (matches `bootstrap/gs-seed.sha256` and is byte-identical to `selfhost-pure-gs/bin/gs_driver_p3.elf`)
- **ELF64 zero-libc check:** `ELF64_ZERO_LIBC=PASS bytes=72096 sha256=dd7b224a8450ae92`
- **`--verify-stack --json`:** `status=PASS`, `launcher_bytes=79069`, `launcher_zero_libc=1`, `stages_present=5`, `stages_zero_libc=5`, `s1_s5_bytes=592363`, `tc_fp=ad46ec261068f26f41ada21da13b52e1053d9aeda0a6be0cb58a50bc960f59b5`
- **Pure-GS source dependency count (`selfhost-pure-gs/src/*.gs`):** `169` `.gs` files (zero `.c` changes, zero `.elf` added to Git).

## 2. Two-Generation Self-Build (`seed -> gen1 -> gen2`, 2 Independent Runs)

Executed in isolated `/tmp/gs_selfhost_office_*` directories (cleaned up in `finally:`) via `env={} bootstrap/gs-seed.x86_64.elf --bootstrap <copy_of_seed_gen>`. Both runs returned `ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5/5` (`exit=0`) and produced **identical SHA-256 digests across all 5 stages**:

| Stage Binary | Bytes | Run 1 == Run 2 SHA-256 | On-Disk `selfhost-pure-gs/gen/` SHA-256 | Disk Match |
| --- | ---: | --- | --- | --- |
| `native-source-inventory-builder-linux.elf` | `105,823` | `b355ad726962c7f46b161463c7654eac6b84f1a3a59e934aa3b4cc4becf09f9d` | `b355ad726962c7f46b161463c7654eac6b84f1a3a59e934aa3b4cc4becf09f9d` | YES |
| `native-source-inventory-resolver-linux.elf` | `34,063` | `d4121e1c5ef879ee28d60daf13c759e4bf69d6b9d16143d8751ed99a4de581d3` | `d4121e1c5ef879ee28d60daf13c759e4bf69d6b9d16143d8751ed99a4de581d3` | YES |
| `native-record-projector-linux.elf` | `90,335` | `56e3c004f605ccc8552d7f5fd4e65450c5f0908f65dfaeaa90a23bbfda32cd69` | `56e3c004f605ccc8552d7f5fd4e65450c5f0908f65dfaeaa90a23bbfda32cd69` | YES |
| `native-record-emitter-linux.elf` | `80,191` | `6d7918c6408899c0fc924c700656c32703db9fa90b834bf8785bf0da9c03d24b` | `57b4efc0c4a89ab36bb8208efaa2820958cb6e9184a9565ceabb51b02ab736c4` | **NO (stale)** |
| `native-record-elf-linker-linux.elf` | `281,951` | `22575945ac7875aed1acfd37afc2b46e59967ce6a4ee85395fc7d13f8a49be70` | `22575945ac7875aed1acfd37afc2b46e59967ce6a4ee85395fc7d13f8a49be70` | YES |

### Root Cause of `--fixed-point` `4/5` (`S4 mismatch`)

- Running `./bootstrap/gs-seed.x86_64.elf --fixed-point --json` directly against `selfhost-pure-gs/gen/` reports `fp_matches=4, fp_total=5` with `ERR[fixed-point]: S4 mismatch (built=80191B ref=80191B)`.
- Both `src/selfhost/record-emitter.gs` and `selfhost-pure-gs/src/record-emitter.gs` are identical (`40,549 B`, mtime `Dec 26 10:25`, commit `aa17ebc6e`: `.rodata` plen cap lift `128 KiB -> 512 KiB`), while the on-disk untracked `selfhost-pure-gs/gen/native-record-emitter-linux.elf` dates from `Dec 26 07:01`.
- Two fresh self-builds (`gen2`) agree bit-for-bit on `6d7918c6408899c0fc924c700656c32703db9fa90b834bf8785bf0da9c03d24b`, confirming the compiler is deterministic; the on-disk `gen/` binary simply needs a planned rebuild/refresh when promoted.

## 3. Unseen Office Calculation Slice & Certificate Verification

- **Slice source (compiled strictly in `/tmp/`, outside Git):** `office_invoice_sla.gs` (imports `std/math`, computes clamped invoice gross, tier discount `0/5/10/15%`, and capped late-SLA penalty `0..20%`).
- **Determinism:** compiled twice via `--det-compile --ordinal -1 --regions 0 --scalars 4 --bool-mask 0 --scalar-result` -> `2,803 B`, identical SHA-256 `54100e4b60851f66b495e8b16cee6453b270d1728d2fc42714bf98a3677b88ad`.
- **Zero-libc check:** `ELF64_ZERO_LIBC=PASS`.
- **Runtime verification (`env={}`, stdin `struct.pack("<4q", ...)`, stdout `struct.unpack("<q", ...)`):** `5/5` vectors PASS:
  - `(10, 1000, 0, 0) -> 10000`
  - `(10, 1000, 2, 0) -> 9000`
  - `(25, 400, 3, 5) -> 7650`
  - `(100, 500, 1, 20) -> 38000`
  - `(0, 0, 9, 99) -> 1`
- **Certificate checker (`scripts/gs-proof-receipt.py --self-test`):** `PRC1_SELFTEST_OK pass=10 fail=0 commit=7a4a7ec4b7f3 elf_bytes=1714 elf_sha12=090677882ed7 witness_tag=1328717516 sig_tag=1853111806` (includes fail-closed tamper verification).
- **Gap note on legacy "334 scenarios" checker:** no standalone checker referencing `334` scenarios was located under `docs/`, `scripts/`, or `selfhost-pure-gs/provenance/`; `scripts/gs-proof-receipt.py` (`PRC1`) is the active independent proof-receipt verifier on `HEAD`.

## 4. Reproducible Command

```sh
python3 scripts/verify-selfhost-office-slice.py
```

## 5. Safety & Moratorium Compliance

- Zero new `.elf`, `*-hdr-pure-gs`, `SCORECARD_*.md`, or `.c` files added to Git.
- Zero `git worktree`, zero feature branches, zero `.bak*`/`.mcpbackup*` files.
- No fenced files modified.
