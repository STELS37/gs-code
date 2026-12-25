# Canonical `origin/main` Acceptance Verdict — `GS-M1-SEED-PROVENANCE-AND-ACCEPTANCE`

- **Date:** 2026-12-25
- **Repository:** `/srv/projects/gs-code` (`de3`)
- **Evaluated `HEAD` / `origin/main`:** `555025cafd3aa968ae4e8439df2bb6bc0422c903`
- **Verdict:** **`CONDITIONAL GO`**
  - **GO** for canonical acceptance of the verified pure-GS compiler/runtime/provenance baseline on `origin/main` (`555025c`) with the explicit historical genesis trust boundary documented below.
  - **NO-GO** for an unqualified "zero-seed / 100% done" declaration while the in-flight S1/S2 limit lifts (`c_0bd0c44753529f77`), standalone driver/PNG/crypto subsystems, and the one-time 5-ELF + `busybox`/glibc genesis transport remain.

## 1. Live Verification Receipts (`origin/main` @ `555025c`)

| Check | Command | Live Result |
| --- | --- | --- |
| Provenance receipts (zero-Python) | `./selfhost-pure-gs/provenance/verify_provenance.sh` | `GS_PROVENANCE_RECEIPTS=PASS:9 FAIL:0` (exit `0`) |
| Native self-test suite | `./scripts/gs-self-test.sh` | `GS_NATIVE_SELF_TEST=1270/1270_PASS (fail=0)` (exit `0`) |
| Zero-libc doctor ELF | `env -i PATH="" ./selfhost-pure-gs/bin/gs_doctor.elf --json` | `{"guard_ok":6,"guard_miss":0,"s1_s5_bytes":230934,"tmp_residue":1}` (exit `0`) |
| Doctor wrapper | `./scripts/gs-doctor.sh` | `ZERO_DEP_STATUS forbidden_files=0 forbidden_tools=0 tracked_mcpbackup=0` (`GS_DOCTOR_ELF=OK guard_ok=6 guard_miss=0 s1_s5_bytes=230934`) |
| `gs-doctor.sh` zero-tool grep | `sha256sum` / `env -i` | Only internal `verify_sha256sums()` (lines `25`, `196`); no external `sha256sum` or `env -i` calls |
| Protected file integrity | `src/selfhost/sha256.gs` | `d941f3f09fbba0a23e0d0d429082652816ad06e0c83822c47032afb24a218f69` (intact, read-only) |
| Repo hygiene | `*.mcpbackup.*` / `*.s` / `*.o` | `mcpbackup=0`; `17/17` `*.s` files tracked; `0` `*.o` artifacts in `selfhost-pure-gs/runtime/` (ignored via `.gitignore`) |
| Cold export (`GS-REL-055-CLOSURE`) | `git archive 555025c` | `verify-zero-deps.mjs` `ok: true`, `zeroDeps: true`, `46/46 PASS` (`0` fail, `0` skipped) |

## 2. Semantic Assembler Seed Provenance (`23,239 B`)

Independently reproduced from source (`0ae631201e4fffd665129b636ac559137c29d8ab`) in isolated `/tmp/gs-seed-prov-repro.qhsPvj` (`bwrap --unshare-all --die-with-parent --new-session --clearenv --setenv PATH "" --dev /dev`) across both seed lineages (`stack95` @ `9bfe0690`, `229,958 B`; `stack99` @ `885e97c4`, `225,590 B`). Detailed record: `selfhost-pure-gs/provenance/SEED_PROVENANCE_23239.md`.

| Artifact | Size | SHA-256 |
| --- | ---: | --- |
| `as` (`gs-p3-as.elf`) | `23,239 B` | `381378da7278beaf0ade1c93715993caceb348a4a1b443e48c19c0e941983a1f` |
| `p3` | `3,200 B` | `112e7f4038493680dc1eeef99175e684ebe258f8ae0ff5d5bcb339f1847301fc` |
| `s5` | `22,494 B` | `f9fc749dfe0ef0bf123d7ce62e83665073f62410deb94fd6a888e850322a2b6b` |
| `atlas.s32` | `7,852 B` | `08acb4c2026bd252fecbd2f67b4dedc8f5a43fc1f8135bb35c3dca78f4e42ba4` |

Source inputs verified in `selfhost-pure-gs/provenance/SHA256SUMS`:
- `/src/assemble.gs` (`7,362 B`): `1b986df56c461932150fa89b568d130f23f6b68a0d970e6b79fbfd4085561483`
- `/src/atlas.gs` (`6,963 B`): `969b873fe3d558bbf8d30bf8fe1b5b0ab86461e4421d75dc5010231d0f00aaab`
- `/src/rawlink.gs` (`14,325 B`): `635b38a7a4735c646cf61b116451c2c6598a0bfb85085a67b8bbac2b75c6c364`
- `/src/p3.gsa` (`21,652 B`): `879b91bb1a22b71cbb85e71fb72222888e91f6dbabc4500252ba76d7a09739c5`
- `/genesis.sh` (`4,246 B`): `25433384935bc227be09e5d1085b0888f00292045a78329d17374d096071b0d1`

## 3. Exact Boundary Classification

### CLOSED (Landed on `origin/main` @ `555025c`)
- **`80aabfe` / `670c154` / `afea037`:** Zero-libc static x86-64 runtime Phases 1–3 (`gs_rt_{fs,proc,arena,json,net,crypto,http}.s`, `gs_http_probe.elf`, `gs_doctor.elf` wiring).
- **`2b16f58` / `626dabe`:** `--scalars 16` / `bmask 65535` unlock and `flags<=31` seccomp cap unification (magic `92002`) in `src/selfhost/record-elf-linker.gs`.
- **`e92aff3` / `92bb3d4`:** 6/6 shared compiler file unification across `src/selfhost/` and `selfhost-pure-gs/src/` (`S1–S5 = 230,934 B`).
- **`daa23ba`:** Closed `scripts/gs-doctor.sh` external `sha256sum`/`env -i` gaps, removed 15 `*.mcpbackup.*` files, and committed provenance receipts under `selfhost-pure-gs/provenance/` + `docs/provenance/` (`verify_provenance.sh PASS:9 FAIL:0`).
- **`555025c`:** `GS-REL-055-CLOSURE` closed (`46/46 PASS` and `verify-zero-deps.mjs ok: true` in clean cold `git archive 555025c` export).
- **Seed provenance:** `23,239 B` `gs-p3-as.elf` independently reproduced bit-exact across `stack95` and `stack99`.

### IN_FLIGHT (Active Work Outside This Verdict Commit)
- **Sibling `c_0bd0c44753529f77`:** Lifting the 3 remaining S1/S2 compiler limits (active edits observed in `src/selfhost/{record-emitter,record-projector,source-inventory-builder,source-inventory-resolver}.gs` and `selfhost-pure-gs/{src,gen}/...`; untouched by this commit).
- **Standalone runtime / driver work:** `gs_driver_p3.o` (`selfhost-pure-gs/runtime/`) and remaining PNG/crypto subsystems.
- **Historical replay helpers (`docs/provenance/{cold.py,verify.py}`):** Outside `gs-doctor.sh`'s `PURE_DIR`/`APPS_DIR` scan (`forbidden_files=0`); kept intact because both files are checksummed in `selfhost-pure-gs/provenance/RECEIPTS_SHA256SUMS` (`PASS:9 FAIL:0`). Prior `files=2` in `gs-doctor.sh` was transient sibling residue cleared before `292b6bf`/`88152cc`, and `selfhost-pure-gs/runtime/*.o` is now clean and ignored via `.gitignore`.

### TRUE HISTORICAL GENESIS BOUNDARY (Explicitly Acknowledged)
- **5 static S1–S5 ELF seeds** (`stack95`: `229,958 B`, `stack99`: `225,590 B`) used to bootstrap the initial stage lineage.
- **One-time genesis replay transport binaries:** `busybox` (`826,128 B`), `libc.so.6` (`1,995,216 B`), `libresolv.so.2` (`59,840 B`), `ld-linux-x86-64.so.2` (`225,672 B`), plus host `python3`/`bwrap` orchestrator (`docs/provenance/{cold.py,verify.py}`). These are replay/verification tools only, never linked into any pure-GS ELF64 output.
