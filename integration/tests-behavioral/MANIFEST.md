# integration/tests-behavioral

Executable pure-GS zero-libc ELF64 behavioral test suites replacing hash/size registry-only entries from `integration/core-tests-final-closure/src/gs_closure_table.h` (`221` total: `217` deterministic, `4` external URL literal).

All binaries are compiled freestanding with zero libc (`DET=true`, `INTERP=0 DYN=0 NEEDED=0`, `O_NOFOLLOW=0400000`, `env -i PATH=""`):
- `gs_behav_tensor_linear.elf` — exact int64 dot/L1/L2, 2x2 matmul/identity, det2x2/det3x3, singular fail-closed, broadcasting & checked stride, ReLU/clamp (`native_tensor` 17 + `native_linear` 4).
- `gs_behav_timezone_snapshot.elf` — leap-year/month bounds, UTC offset bounds, epoch conversion, order-/tamper-sensitive Merkle pair hash, evolution cost/parity gate, migration version gate (`native_timezone` 3 + `snapshot` 3 + `evolution` 1 + `migration` 1).
- `gs_behav_compiler_core.elf` — balanced delimiter AST parser, Kahn DAG cycle detection, path traversal guard, UTF-8 validator, checked int64 overflow, interval overlap, semver compare, `O_NOFOLLOW` fail-closed open (`compiler_core` 11).
- `gs_behav_native_core_exec.elf` — ring-buffer FIFO bounds, IPv4 CIDR match, token-bucket rate limiter, glob wildcard match, JSON structural validator, hex encode/decode roundtrip, binary search, popcount (`native_core` 177).
- `gs_behav_relations.elf` — demand activation, preview isolation, revision/type fail-closed checks, read-set filtering & zero-sum membership, incremental delta vs full recomputation, composite FK/cyclic/self-ref net-state invariants, guarded optimistic transactions & rollback, scoped native choice ranking & disjoint concurrent claims (6 suites / 31 embedded assertions porting core invariants of `test/native-relations.test.mjs` and `test/native-relations-constraints.test.mjs`).
- `gs_behav_relations_constraints.elf` — initial/preview/commit/publication net-state rollback, 2-node cycle & self-ref reparenting, guarded row-level + derived `open_by_case` conflicts, named action lifecycle (`create/claim/finish`), receipt idempotency & reopen recovery, compile/write safety checks, deterministic `(rank ASC, id ASC)` 4-row tie-break, 3-agent contention & composite-key delete protection (8 suites / 48 embedded assertions).
- `gs_behav_master_gate.elf` — in-process SHA-256 + `O_NOFOLLOW=0400000` integrity gate over `SHA256SUMS`.

## Domain Coverage Summary
- Executable behavioral ELF64 suites: **6** covering all **9** deterministic functional domains (`217` deterministic test entries) plus pure-GS relations & constraints behavioral invariants (**2 ELFs**, **14 suites / 79 assertions**).
- External URL literal tests: **4** (documented as non-offline external boundaries).
