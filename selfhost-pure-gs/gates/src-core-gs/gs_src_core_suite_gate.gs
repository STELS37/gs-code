// Pure-GS suite gate policy kernel replacing gs_src_core_suite_gate.c
// Enforces the exact 4-ELF / 47-module src-core invariant alongside
// selfhost-pure-gs/bin/gs-verify-sha256.sh (O_NOFOLLOW=0400000, env -i PATH="").
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = openat flags missing O_NOFOLLOW/O_CLOEXEC or env not empty
//   2 = ELF count != 4 or non-static ELF detected
//   3 = SHA-256 verification count != 4
//   4 = covered module count != 47
//  10 = internal selftest invariant failure

fn gs_sc_flags_ok(o_flags:int, env_empty:int) -> int
  = (env_empty != 1 || ((o_flags / 131072) % 2 != 1) || ((o_flags / 524288) % 2 != 1)) ? 1 : 0;

fn gs_sc_eval(
  o_flags:int,
  env_empty:int,
  elf_count:int,
  bad_elf:int,
  sha_ok:int,
  covered:int,
  reserved_a:int,
  reserved_b:int
) -> int
  = (gs_sc_flags_ok(o_flags, env_empty) != 0) ? 1 :
    ((elf_count != 4 || bad_elf != 0) ? 2 :
    ((sha_ok != 4) ? 3 :
    ((covered != 47 || reserved_a < 0 || reserved_b < 0) ? 4 : 0)));

fn gs_src_core_suite_gate_eval(
  o_flags:int,
  env_empty:int,
  elf_count:int,
  bad_elf:int,
  sha_ok:int,
  covered:int,
  reserved_a:int,
  reserved_b:int
) -> int
  ensures result == 0 || result == 1 || result == 2 || result == 3 || result == 4 || result == 10
  = (gs_sc_eval(655360, 1, 4, 0, 4, 47, 0, 0) != 0 ||
     gs_sc_eval(0, 1, 4, 0, 4, 47, 0, 0) != 1 ||
     gs_sc_eval(655360, 0, 4, 0, 4, 47, 0, 0) != 1 ||
     gs_sc_eval(655360, 1, 3, 0, 4, 47, 0, 0) != 2 ||
     gs_sc_eval(655360, 1, 4, 1, 4, 47, 0, 0) != 2 ||
     gs_sc_eval(655360, 1, 4, 0, 3, 47, 0, 0) != 3 ||
     gs_sc_eval(655360, 1, 4, 0, 4, 46, 0, 0) != 4) ? 10 :
    gs_sc_eval(o_flags, env_empty, elf_count, bad_elf, sha_ok, covered, reserved_a, reserved_b);
