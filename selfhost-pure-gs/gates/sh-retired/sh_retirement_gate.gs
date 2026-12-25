// Pure-GS zero-libc ratchet gate for scripts/*.sh retirement policy.
// Companion to scripts/SH_RETIREMENT_MAP.md (no .sh wrappers modified).
// Ratchet lowered 68 -> 67 -> 66 (zero_caller 6 -> 5, thin_shims 4 -> 3) after retiring:
//   - scripts/test-zero-node-all.sh (15 LOC, e8e31d4b)
//   - scripts/test-symbol-edit-rebuild.sh (76 LOC -> symbol_edit_rebuild_gate.elf)
// Scalar ABI (4 int64 inputs, 1 int64 result):
//   0  = PASS (total_sh <= 66, zero_caller <= 5, retirable_now == 0, thin_shims <= 3)
//   10 = internal selftest invariant failure
//   11 = total_sh out of range (expected 0..66)
//   12 = zero_caller out of range (expected 0..5)
//   13 = retirable_now != 0 (confirmed dead/obsolete .sh still present)
//   14 = thin_shims out of range (expected 0..3)

fn sh_ret_eval(total_sh:int, zero_caller:int, thin_shims:int, retirable_now:int) -> int
  = (total_sh < 0 || total_sh > 66) ? 11 :
    ((zero_caller < 0 || zero_caller > 5) ? 12 :
    ((retirable_now != 0) ? 13 :
    ((thin_shims < 0 || thin_shims > 3) ? 14 : 0)));

fn sh_retirement_gate_eval(total_sh:int, zero_caller:int, thin_shims:int, retirable_now:int) -> int
  ensures result == 0 || result == 10 || result == 11 || result == 12 || result == 13 || result == 14
  = (sh_ret_eval(66, 5, 3, 0) != 0 ||
     sh_ret_eval(0, 0, 0, 0) != 0 ||
     sh_ret_eval(67, 5, 3, 0) != 11 ||
     sh_ret_eval(66, 6, 3, 0) != 12 ||
     sh_ret_eval(66, 5, 3, 1) != 13 ||
     sh_ret_eval(66, 5, 4, 0) != 14) ? 10 :
    sh_ret_eval(total_sh, zero_caller, thin_shims, retirable_now);
