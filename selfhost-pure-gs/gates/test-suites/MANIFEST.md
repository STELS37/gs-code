# Test Suites Unified Master Gate

- **Task ID**: `GSR-TEST-SUITES-MASTER-GATE`
- **Binary**: `test_suites_master_gate.elf` (`13,600 B`, zero-libc ELF64, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`)
- **SHA-256**: `f1d96147e200eb55726c9c930795576f9eff26de13054b6b7234ee926c3c8359`
- **Source**: `test_suites_master_gate.c` (links `selfhost-pure-gs/runtime/gs_rt_{fs,proc,crypto,arena}.s`)
- **Usage**: `env -i PATH="" ./test_suites_master_gate.elf <test-zero-libc-core-suites-dir>`

## Guarantees
1. Recursively walks `<test-zero-libc-core-suites-dir>` up to `MAX_DEPTH=8` using static per-depth `getdents64` buffers and `O_NOFOLLOW`.
2. Rejects any symlink (`rc=4`), any `.js`/`.mjs` file (`rc=5`), and any `.mcpbackup.` file (`rc=5`).
3. Verifies every `SHA256SUMS` file in-process via `gs_sha256` (`rc=9` on checksum mismatch, `rc=7` on missing target, `rc=6` on empty manifest, `rc=9` on unsafe relpath).
4. Verifies ELF64 zero-libc headers (`INTERP=0 DYN_SEC=0`) on every `.elf` entry (`rc=10` on failure).
5. Fails closed on bad arguments (`rc=2`) and missing/non-directory root (`rc=3`).
6. Emits `TEST_SUITES_MASTER_GATE=PASS sums_files=<N> sums_ok=<M> elfs_ok=<K> js=0 bak=0 zero_libc=PASS`.

## Verified Baseline
- Audit tree (`origin/main` `e07ca7ff`): `sums_files=57 sums_ok=228 elfs_ok=57 js=0 bak=0 zero_libc=PASS`
- Negative/fixture tests: `10/10_PASS` (`argc0=2`, `argc2=2`, `empty_arg=2`, `missing_root=3`, `fixture_ok=0`, `tampered_byte=9`, `missing_file=7`, `symlink=4`, `forbidden_mjs=5`, `forbidden_bak=5`).
