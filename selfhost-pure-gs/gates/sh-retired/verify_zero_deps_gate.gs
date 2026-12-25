// Pure-GS zero-libc policy gate absorbing scripts/verify-zero-deps.sh (42 LOC).
// Scalar ABI (5 int64 inputs, 1 int64 result):
//   0  = PASS
//   10 = internal selftest invariant failure
//   11 = missing required verifier ELF (env_exec, verify, or audit)
//   12 = verify JSON missing "ok":"true"
//   13 = hardZeroViolations != 0

fn vzd_eval(
  env_exec_ok:int,
  verify_elf_ok:int,
  audit_elf_ok:int,
  verify_json_ok:int,
  hard_zero_violations:int
) -> int
  = (env_exec_ok != 1 || verify_elf_ok != 1 || audit_elf_ok != 1) ? 11 :
    ((verify_json_ok != 1) ? 12 :
    ((hard_zero_violations != 0) ? 13 : 0));

fn verify_zero_deps_gate_eval(
  env_exec_ok:int,
  verify_elf_ok:int,
  audit_elf_ok:int,
  verify_json_ok:int,
  hard_zero_violations:int
) -> int
  ensures result == 0 || result == 10 || result == 11 || result == 12 || result == 13
  = (vzd_eval(1, 1, 1, 1, 0) != 0 ||
     vzd_eval(0, 1, 1, 1, 0) != 11 ||
     vzd_eval(1, 0, 1, 1, 0) != 11 ||
     vzd_eval(1, 1, 0, 1, 0) != 11 ||
     vzd_eval(1, 1, 1, 0, 0) != 12 ||
     vzd_eval(1, 1, 1, 1, 1) != 13) ? 10 :
    vzd_eval(env_exec_ok, verify_elf_ok, audit_elf_ok, verify_json_ok, hard_zero_violations);
