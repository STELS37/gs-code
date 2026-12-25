// Pure-GS zero-libc ratchet gate for scripts/*.sh retirement policy.
// Companion to scripts/SH_RETIREMENT_MAP.md (no .sh wrappers modified).
// Ratchet lowered 68 -> 67 (thin_shims 4 -> 3) after deleting scripts/test-zero-node-all.sh.
// Scalar ABI (4 int64 inputs, 1 int64 result):
//   0  = PASS (total_sh <= 67, zero_caller <= 6, retirable_now == 0, thin_shims <= 3)
//   10 = internal selftest invariant failure
//   11 = total_sh out of range (expected 0..67)
//   12 = zero_caller out of range (expected 0..6)
//   13 = retirable_now != 0 (confirmed dead/obsolete .sh still present)
//   14 = thin_shims out of range (expected 0..3)

fn sh_ret_eval(total_sh:int, zero_caller:int, thin_shims:int, retirable_now:int) -> int
  = (total_sh < 0 || total_sh > 67) ? 11 :
    ((zero_caller < 0 || zero_caller > 6) ? 12 :
    ((retirable_now != 0) ? 13 :
    ((thin_shims < 0 || thin_shims > 3) ? 14 : 0)));

fn sh_retirement_gate_eval(total_sh:int, zero_caller:int, thin_shims:int, retirable_now:int) -> int
  ensures result == 0 || result == 10 || result == 11 || result == 12 || result == 13 || result == 14
  = (sh_ret_eval(67, 6, 3, 0) != 0 ||
     sh_ret_eval(0, 0, 0, 0) != 0 ||
     sh_ret_eval(68, 6, 3, 0) != 11 ||
     sh_ret_eval(67, 7, 3, 0) != 12 ||
     sh_ret_eval(67, 6, 3, 1) != 13 ||
     sh_ret_eval(67, 6, 4, 0) != 14) ? 10 :
    sh_ret_eval(total_sh, zero_caller, thin_shims, retirable_now);
