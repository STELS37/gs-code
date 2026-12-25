fn check_stage_op(op:int) -> int =
  (op <= 16) ? 1 : 0;

fn check_receipt_code(code:int) -> int =
  (code == 0) ? 1 :
  (code == 10) ? 1 :
  (code == 11) ? 1 :
  (code == 12) ? 1 :
  (code == 13) ? 1 : 0;

fn is_allowed_syscall(nr:int) -> int =
  (nr == 0) ? 1 :
  (nr == 1) ? 1 :
  (nr == 3) ? 1 :
  (nr == 60) ? 1 :
  (nr == 74) ? 1 :
  (nr == 257) ? 1 :
  (nr == 263) ? 1 :
  (nr == 265) ? 1 :
  (nr == 318) ? 1 : 0;

fn syscall_arg_rule_count(nr:int) -> int =
  (nr == 0) ? 1 :
  (nr == 1) ? 0 :
  (nr == 3) ? 0 :
  (nr == 60) ? 0 :
  (nr == 74) ? 0 :
  (nr == 257) ? 3 :
  (nr == 263) ? 2 :
  (nr == 265) ? 3 :
  (nr == 318) ? 1 : 99;

fn check_openat_args(dirfd:int, flags:int, mode:int) -> int =
  (dirfd == 3) ? ((flags == 655553) ? ((mode == 384) ? 1 : 0) : 0) : 0;

fn check_linkat_args(olddirfd:int, newdirfd:int, flags:int) -> int =
  (olddirfd == 3) ? ((newdirfd == 3) ? ((flags == 0) ? 1 : 0) : 0) : 0;

fn check_unlinkat_args(dirfd:int, flags:int) -> int =
  (dirfd == 3) ? ((flags == 0) ? 1 : 0) : 0;

fn check_getrandom_flags(flags:int) -> int =
  (flags == 0) ? 1 : 0;

fn protocol_const(which:int) -> int =
  (which == 0) ? 3 :
  (which == 1) ? 264 :
  (which == 2) ? 65536 : 0;

fn stage_exit_code(op:int) -> int =
  (op == 9) ? 0 :
  (op == 10) ? 10 :
  (op == 12) ? 11 :
  (op == 13) ? 11 :
  (op == 14) ? 12 :
  (op == 15) ? 13 : 99;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? check_stage_op(a) :
  (mode == 1) ? check_receipt_code(a) :
  (mode == 2) ? is_allowed_syscall(a) :
  (mode == 3) ? syscall_arg_rule_count(a) :
  (mode == 4) ? check_openat_args(a, b, c) :
  (mode == 5) ? check_linkat_args(a, b, c) :
  (mode == 6) ? check_unlinkat_args(a, b) :
  (mode == 7) ? check_getrandom_flags(a) :
  (mode == 8) ? protocol_const(a) :
  (mode == 9) ? stage_exit_code(a) :
  999;
