# myers-diff-pure-gs

Standalone deterministic Pure-GS zero-libc Myers O(ND) line-diff generator, unified diff emitter, and in-memory roundtrip verifier (`myers_diff_pure_gs_gate.{gs,elf}`), compiled strictly with `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` without modifying `std/`.

## Architecture & Guarantees

- **Strict linear `s:ints` (zero recursion)**: all loops use bounded `iterate(...)`, and all 73 multi-use intermediate `ints` bindings are lifted into single-use parameter-passing helpers (`fn __l_N(...)`) per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.
- **Zero-libc static ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic compilation (`DET=true`), runs cleanly under `env -i PATH=""`.
- **Exact Myers O(ND) minimality**: 30-bit rolling line hash fast-path with full byte-by-byte verification and trailing-EOL equality check (ensures exact `\ No newline at end of file` emission when only one side lacks a trailing `\n`), trace snapshots (`D_max <= 32`), and non-recursive backtracking into minimal `EQUAL`/`DELETE`/`INSERT` edit scripts.
- **Unified diff emission & hunk grouping**: merges adjacent edits when gap `<= 2 * ctx`, supports configurable context lines (`0..32`), emits strict `--- a/f.txt` / `+++ b/f.txt` / `@@ -old_start,old_count +new_start,new_count @@` headers and exact `\ No newline at end of file` markers.
- **Fail-closed guards & roundtrip verification**: enforces `MAX_LINES=64`, `D_MAX=32`, `MAX_TEXT=512`, `MAX_DIFF=2048`, and `0 <= ctx <= 32`; includes an in-memory applier that reconstructs `B'` from `diff(A, B)` and verifies byte-for-byte `B' == B`.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/myers-diff-pure-gs/myers_diff_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/myers-diff-pure-gs/myers_diff_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0,0,0,0,0,0 --region-result
```

## Verified Metrics

| Metric | Value |
| --- | --- |
| ELF64 size | `58426` bytes |
| ELF64 SHA-256 | `bf16bcf3533df052e63d7b8872a25c05e020a28e7c2e24ecc8fcc67fa21ed64c` |
| Determinism (`--det-compile` x2) | `DET=true` |
| Dynamic deps | `INTERP=0 DYNAMIC=0 NEEDED=0` |
| Environment | `env -i PATH=""` |
| Checks (`PASS/TOTAL`) | `40/40` (`SUMMARY: (1, 40, 40, 0, 1, 1, 1, 1297695814)`) |
| 2-run output SHA-256 parity | `True` (`f2d34987f6a9f6d140bc9a7455f150021d9e60d9bfb6bafe315d451e89cccfa0`) |
| Input/output ABI | `<Q 16384` + `65536` LE zero bytes -> `65536` LE output bytes |

## Check Groups (`1..40`)

- **1–6**: empty/identical inputs (both empty, insert/delete from empty, identical single/multi-line, identical no-EOL).
- **7–14**: single edits & Myers minimality (insert/delete at start/middle/end, replace `D=2`, disjoint `D=4`).
- **15–22**: multi-hunk & context grouping (`ctx=0,1,2,3`, merging close edits, 3-hunk separation, reorder/swap LCS).
- **23–28**: EOF newline boundaries (A-has/B-lacks, A-lacks/B-has, both-lack, add/remove after no-EOL, empty line insert).
- **29–32**: unified diff format & header verification (`---`/`+++`/`@@`, multi-digit line numbers, CRLF preservation, multi-byte lines).
- **33–40**: negative/limit/fail-closed guards (`D_max` exceeded, `d_max > d_cap`, `>64` lines in A/B, negative `ctx`, text buffer overflow, corrupted diff roundtrip rejection).

## Error Codes (`s[15360]`)

`0`=OK, `1`=ERR_TOO_MANY_LINES, `2`=ERR_D_MAX_EXCEEDED, `3`=ERR_BUF_OVERFLOW, `4`=ERR_BAD_CONTEXT, `5`=ERR_DIFF_OVERFLOW, `6`=ERR_ROUNDTRIP_MISMATCH.
