# Canonical Seed Provenance & Acceptance Record — 23,239 B Semantic Assembler (`gs-p3-as.elf`)

**Date:** 2026-12-25 (`de3`)  
**Repository HEAD verified:** `626dabeedb6fd889b700003fb07390c50b0f97e2` (`origin/main`)  
**Target acceptance verdict:** **NO-GO for unconditional 100% pure-GS declaration on `origin/main` yet** (seed provenance is independently reproduced and bit-exact, and `flags 8..31` seccomp cap unification just landed in `626dabe`; remaining functional boundaries below are still open).

## 1. Independent Reproduction of the `23,239 B` Semantic Assembler ELF

- **Reproduced artifact:** `as` (`gs-p3-as.elf`), **`23,239 B`**
- **SHA-256 (verified across 11 existing copies + 2 fresh isolated builds):**  
  `381378da7278beaf0ade1c93715993caceb348a4a1b443e48c19c0e941983a1f`
- **Fresh isolated staging dir:** `/tmp/gs-seed-prov-repro.qhsPvj` (via `/tmp/gs-m1-semantic-gen.oiMs7iwS/cold.py /srv/projects/gs-code "$D"`, executed inside `bwrap --unshare-all --die-with-parent --new-session --clearenv --setenv PATH "" --dev /dev`).
- **Source revision:** `0ae631201e4fffd665129b636ac559137c29d8ab`
  - `/src/assemble.gs`: `7,362 B`, `sha256=1b986df56c461932150fa89b568d130f23f6b68a0d970e6b79fbfd4085561483`
  - `/src/atlas.gs` (`src/selfhost/record-instruction-atlas.gs`): `6,963 B`, `sha256=969b873fe3d558bbf8d30bf8fe1b5b0ab86461e4421d75dc5010231d0f00aaab`
  - `/src/rawlink.gs` (`selfhost-pure-gs/src/record-elf-linker.gs` + `raw-profile.gs`): `14,325 B`, `sha256=635b38a7a4735c646cf61b116451c2c6598a0bfb85085a67b8bbac2b75c6c364`
  - `/src/p3.gsa`: `21,652 B`, `sha256=879b91bb1a22b71cbb85e71fb72222888e91f6dbabc4500252ba76d7a09739c5`
  - `/genesis.sh` (`cold-transport.sh`): `4,246 B`, `sha256=25433384935bc227be09e5d1085b0888f00292045a78329d17374d096071b0d1`
- **Build chain & flags (no GAS, objdump, Node, C compiler, P2, P3, binary atlas, or packed word-emitter):**
  1. `atlas()` parses `src/selfhost/record-instruction-atlas.gs` (1,963 signed 32-bit ints) → `/out/atlas.s32` (`7,852 B`, `08acb4c2026bd252fecbd2f67b4dedc8f5a43fc1f8135bb35c3dca78f4e42ba4`).
  2. `build /src/rawlink.gs 2 0 2097152 1835016 /seed/native-record-elf-linker-linux.elf /out/s5` → `/out/s5` (`22,494 B`, `f9fc749dfe0ef0bf123d7ce62e83665073f62410deb94fd6a888e850322a2b6b`).
  3. `build /src/assemble.gs 2 1 4096 16384 /out/s5 /out/as` → `/out/as` (`23,239 B`, `381378da7278beaf0ade1c93715993caceb348a4a1b443e48c19c0e941983a1f`).
  4. `/out/as < /src/p3.gsa > /out/p3` → `/out/p3` (`3,200 B`, `112e7f4038493680dc1eeef99175e684ebe258f8ae0ff5d5bcb339f1847301fc`).
- **Dual independent seed lineages verified bit-exact:**
  - `stack95` (`9bfe06902e3bbbe72d1c10c37289565759663dbd`, 5 ELF seeds = `229,958 B`): **PASS**
  - `stack99` (`885e97c45c08fc4c0015c667fca2ded2aa2b3d77`, 5 ELF seeds = `225,590 B`): **PASS**
- **Explicit genesis trust boundary (zero hidden binaries):**
  - Only the 5 historical static project ELFs (S1–S5) + the text sources above + explicit bootstrap transport (`busybox` `826,128 B`, `libc.so.6` `1,995,216 B`, `libresolv.so.2` `59,840 B`, `ld-linux-x86-64.so.2` `225,672 B`) for this one-time provenance experiment.
  - All 11 pre-existing copies of the `23,239 B` `as` ELF across `/tmp/gs-m1-integrated.4Ctidr/` and `/tmp/gs-m1-semantic-gen.oiMs7iwS/` match `381378da7278beaf0ade1c93715993caceb348a4a1b443e48c19c0e941983a1f` byte-for-byte.

## 2. Audit of `origin/main` Milestones & Remaining GS Functional Boundaries

### Closed on `origin/main`
- **`80aabfe`**: Zero-libc static x86-64 runtime Phase 1 (`gs_rt_fs.s`, `gs_rt_proc.s`, `gs_rt_arena.s`, `gs_rt_json.s`, `38/38 PASS`).
- **`670c154`**: Zero-libc runtime Phase 2 (`gs_rt_net.s`, `gs_rt_crypto.s`, `32/32 PASS`) + standalone `gs_doctor.elf` (`9,288 B`).
- **`2b16f58`**: Unlocked `--scalars 16 / bmask 65535` in `src/selfhost/record-elf-linker.gs` + fixed `REPO_DIR` in `scripts/build-pure-gs.sh`.
- **`626dabe`**: Unified `src/selfhost/record-elf-linker.gs` with `selfhost-pure-gs/src/` (`flags<=31` seccomp caps: `allow_file_ro` bit 4, `allow_clock` bit 3, `iso` bit 2, `resSca` bit 1; magic `92002`).
- **`c129106`**: Eliminated last 89 `env -i`, octal `printf`, `sha256sum`, and `ls -dn` calls across `scripts/*.sh`.

### Open Functional Boundaries Blocking Unconditional 100% `main` Declaration
1. **Trusted seed boundary (non-empty seed):** Genesis provenance for `23,239 B` `as` still requires 5 historical static S1–S5 ELFs plus `busybox`/glibc/dynamic loader for the one-time genesis transport (and `conductor.gsa` → 545 B dispatcher for native 7-ELF replay).
2. **In-flight runtime Phase 3:** `selfhost-pure-gs/runtime/gs_rt_http.s`, `gs_http_probe.s`, and `test_gs_rt_p3.s` exist as untracked WIP on `de3` (sibling worker; not yet committed to `origin/main`).
3. **Remaining shell-script tool invocations:** `scripts/gs-doctor.sh` line 176 still invokes `sha256sum -c --quiet SHA256SUMS` (and line 681 invokes `env -i PATH="" "$BIN_DIR/gs_doctor.elf"`).
4. **Compiler ABI & capacity limits tracked in backlog:** `GS-W16-ABI-RET` (`abi_unsupp_ret_or_regions`, `closure_gt63`, `tok_cap_24000` causing remaining `S3_fail` in `selfhost_87` / `compiler_40`).
5. **Untracked / dirty working tree:** Numerous untracked `*.o`, `*.s`, `*.mcpbackup.*`, and `test/native-*.test.mjs` files remain in `/srv/projects/gs-code/` outside `origin/main`.
6. **External proof orchestrator:** The `2-start / 4-gen` (`31/31` + `76` app + `45` negative) milestone verification and `cold.py` provenance replay still live in `/tmp/gs-m1-*` and rely on host Python/Bubblewrap/Git outside the native sandbox.
