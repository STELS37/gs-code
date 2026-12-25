# theorem-pattern-canonical (pure-GS zero-libc ELF64)

- Cluster domain: Parser / AST / canonicalization (`src/native-theorem-pattern.mjs`, `src/native-theorem-canonical.mjs`)
- Status: Pure-GS static zero-libc ELF64 built via `selfhost-pure-gs/bin/gs_driver_p3.elf` (`INTERP=0 DYNAMIC=0 NEEDED=0 DET=true`).
- Note: Upstream commit `55fe07f` concurrently retired both `src/native-theorem-pattern.mjs` and `src/native-theorem-canonical.mjs` from root `src/` and `src_mjs_cutover_map.tsv`; `src_mjs_cutover_map.tsv` was intentionally left untouched.
- Verification:
  - 50/50 checks PASS under `env -i PATH=""` (with 8 zero bytes on stdin; self-installed `prctl(PR_SET_NO_NEW_PRIVS, 1)` + `seccomp` BPF filter).
  - Byte-exact differential parity verified against pre-retirement Node JS baseline digests (`C1_KEY=afcc30f7...`, `C2_KEY=b71ebefc...`, `C4_KEY=af2825db...`, `C6_KEY=1123f117...`, `A1_KEY=924f9308...`).
  - Covers `sparseTheoremRow` validation, `rowShape` canonical 4-sort invariance, `pairShape` motif symmetry, bipartite cycle rejection, degree-1 tree center peeling, `canonicalNativeEmbedding` injectivity & JS-baseline key parity, and `std/sha256` canonical preimage padding contract.
