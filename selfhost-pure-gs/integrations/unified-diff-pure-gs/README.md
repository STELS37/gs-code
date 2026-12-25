# unified-diff-pure-gs

Standalone deterministic Pure-GS zero-libc unified diff parser and safe dry-run applier gate (`unified_diff_pure_gs_gate.{gs,elf}`), compiled strictly with `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` without modifying `std/`.

## Architecture & Guarantees

- **Strict linear `s:ints` (zero recursion)**: all loops use `iterate(...)`, and every multi-use intermediate `ints` state is passed as a single-use function parameter per `docs/PURE_GS_LINEAR_INTS_GUIDE.md` so no mutating `ints` expression is duplicated.
- **Zero-libc static ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic compilation (`DET=true`), runs cleanly under `env -i PATH=""`.
- **Atomic fail-closed dry-run**: patches are applied into a staging buffer (`s[3072..4095]`) and copied to the committed output buffer (`s[2048..3071]`) only when `err_code == 0`; any error zeroes the output buffer and sets `out_committed=0`.

## Implemented Scope

1. **Unified diff parsing** (`checks 1..12`):
   - File headers (`--- a/...`, `+++ b/...`), optional `\t<timestamp>` stripping, `/dev/null` create/delete detection.
   - Hunk headers `@@ -old_start,old_count +new_start,new_count @@`, omitted `,count` defaulting to `1`, optional trailing text.
   - Exact old/new line counts and `\ No newline at end of file` handling.
2. **In-memory dry-run apply** (`checks 13..24`):
   - Exact byte-level verification of context (` `) and removed (`-`) lines against source line index.
   - Multi-hunk prefix/tail copying, create/delete/modify modes, conflict/offset detection, atomic commit/rollback.
3. **Security & fail-closed guards** (`checks 25..36`):
   - Path traversal (`../`, leading `/`, NUL, `..` inside path segment, `\`, empty path).
   - Binary patch rejection (`GIT binary patch`, `Binary files `, embedded NUL in patch).
   - Malformed hunk header/count mismatch, overlapping/out-of-order hunks, hunk line overflow, create on non-empty target, delete with leftover lines.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/unified-diff-pure-gs/unified_diff_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/unified-diff-pure-gs/unified_diff_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verified Metrics

| Metric | Value |
| --- | --- |
| ELF64 size | `56970` bytes |
| ELF64 SHA-256 | `14209ad2f02116dc3de7e204351cc077852bec21e08498a7fe764380c62d739b` |
| Determinism (`--det-compile` x2) | `DET=true` |
| Dynamic deps | `INTERP=0 DYNAMIC=0 NEEDED=0` |
| Environment | `env -i PATH=""` |
| Checks (`PASS/TOTAL`) | `36/36` (`SUMMARY: (1, 36, 36, 0, 1, 1, 1, 1430538566)`) |
| 2-run output SHA-256 parity | `True` (`4f9d2696e987ae8a9650641b1fb55f2c24e949c23abd755b7340dc555aac87aa`) |
| Input/output ABI | `<Q 8192` + `32768` LE zero bytes -> `32768` LE output bytes |

## Error Codes (`s[4096]`)

`0`=OK, `1`=BAD_HEADER, `2`=PATH_TRAVERSAL, `3`=BOTH_DEV_NULL, `4`=BINARY_PATCH, `5`=BAD_HUNK_HDR, `6`=HUNK_OVERFLOW, `7`=HUNK_COUNT_MISMATCH, `8`=HUNK_ORDER_OVERLAP, `9`=BAD_HUNK_PREFIX, `10`=CONTEXT_MISMATCH, `11`=REMOVE_MISMATCH, `12`=RANGE_OOB, `13`=NO_HUNKS, `14`=BAD_NO_NEWLINE, `15`=CREATE_NONEMPTY, `16`=DELETE_LEFTOVER.
