// Pure-GS zero-libc retirement verification gate for 4 retired scripts/*.sh wrappers:
//   - scripts/gs-resolve-ordinal.sh (10 LOC -> scripts/pure-gs/gs_resolve_ordinal.elf)
//   - scripts/gs-release-check.sh   (20 LOC -> scripts/pure-gs/gs_release_seal.elf)
//   - scripts/generate-docs.sh      (23 LOC -> scripts/zero-libc-generators/gs_generate_docs.elf et al.)
//   - scripts/gs-arena-bench.sh     (24 LOC -> integration/{scripts-zero-py,final-zero-legacy}/*.elf)
// Scalar ABI (4 int64 inputs, 1 int64 result):
//   0  = PASS (retired_count == 4, repointed_callers >= 8, backing_elfs_ok == 7, deleted_sh_remaining == 0)
//   10 = internal selftest invariant failure
//   11 = retired_count mismatch (expected 4)
//   12 = repointed_callers insufficient (expected >= 8)
//   13 = backing_elfs_ok mismatch (expected 7)
//   14 = deleted_sh_remaining != 0 (retired wrapper still present)

fn rwg_eval(retired_count:int, repointed_callers:int, backing_elfs_ok:int, deleted_sh_remaining:int) -> int
  = (retired_count != 4) ? 11 :
    ((repointed_callers < 8) ? 12 :
    ((backing_elfs_ok != 7) ? 13 :
    ((deleted_sh_remaining != 0) ? 14 : 0)));

fn gs_retired_wrappers_gate_eval(retired_count:int, repointed_callers:int, backing_elfs_ok:int, deleted_sh_remaining:int) -> int
  ensures result == 0 || result == 10 || result == 11 || result == 12 || result == 13 || result == 14
  = (rwg_eval(4, 8, 7, 0) != 0 ||
     rwg_eval(4, 12, 7, 0) != 0 ||
     rwg_eval(3, 8, 7, 0) != 11 ||
     rwg_eval(5, 8, 7, 0) != 11 ||
     rwg_eval(4, 7, 7, 0) != 12 ||
     rwg_eval(4, 8, 6, 0) != 13 ||
     rwg_eval(4, 8, 7, 1) != 14) ? 10 :
    rwg_eval(retired_count, repointed_callers, backing_elfs_ok, deleted_sh_remaining);
