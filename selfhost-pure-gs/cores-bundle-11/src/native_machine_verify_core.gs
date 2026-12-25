// Pure-GS decision/validation/bounds/cost kernel extracted from:
//   /srv/projects/gs-code/src/native-machine-verify.mjs (41,726 B, 707 L, io_hits=0)
// ABI: 16 scalar i64 args -> 1 scalar i64 result (zero-libc static ELF64, seccomp-BPF).
// Keep op in a0 and sub >= 0 in a1; signed/data args live in a2..a15.
// Zero division/modulo/bitwise/recursion for stack101-s3-unblock/gen4 compatibility.

fn mv_rep_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int, a8: int) -> int =
  sub == 0 ? (
    (a2 == 32 || a2 == 64) && (a3 == 1 || a3 == 2) && (a2 != 64 || a3 == 1) ? 1 : 0
  ) :
  sub == 1 ? (
    a2 == 0 ? 1 :
    (a3 == 64 && a4 == 0 && a5 == 0 && a6 == 0 && a7 == 0 && a8 == 0 ? 1 : 0)
  ) :
  sub == 2 ? (a2 == 1 && a3 > 0 && a3 <= 65536 ? 1 : 0) :
  sub == 3 ? (a2 == 0 ? 1 : (a3 == 32 && a4 == 2 ? 1 : 0)) :
  0;

fn mv_reg_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int, a8: int) -> int =
  sub == 0 ? (a2 == 1 && (a3 == 0 || a4 != 11) ? 1 : 0) :
  sub == 1 ? (a2 == 1 && a3 == 0 ? 1 : 0) :
  sub == 2 ? (a2 == 64 && a3 == 0 && a4 == 0 && a5 == 0 ? 1 : 0) :
  sub == 3 ? (
    a2 == 0 && a3 == 0 && a4 == 0 && a5 == 1 &&
    (a6 == (a7 == 32 && a8 == 1 ? 1 : 0)) ? 1 : 0
  ) :
  0;

fn mv_addr_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int) -> int =
  sub == 0 ? (a2 == 1 && a3 >= 0 && a3 < 4096 && a4 + a3 <= a5 ? 1 : 0) :
  sub == 1 ? (a2 >= 0 && a2 < a3 ? 1 : 0) :
  sub == 2 ? (a2 == 0 ? 1 : (a3 == 1 && a4 == 1 ? 1 : 0)) :
  sub == 3 ? (a2 == 0 ? 1 : (a3 == 1 && a4 == 1 && a5 == 1 && a6 == 1 ? 1 : 0)) :
  0;

fn mv_tail_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int) -> int =
  sub == 0 ? (
    (a2 == 1 || a2 == 2 || a2 == 3) && (a5 == 0 || (a6 > 0 && a6 < a3)) ? 1 : 0
  ) :
  sub == 1 ? (a2 == 1 || a3 == 1 ? (a4 == 1 ? 1 : 0) : 1) :
  sub == 2 ? (
    a2 == 1 ? 1 + (a3 == 32 && a4 == 1 ? 3 : 0) + (a5 == 1 ? (a3 == 64 ? 4 : 3) : 0) :
    a2 == 2 ? 2 + (a5 == 1 ? 2 : 0) :
    a2 == 3 ? 4 + (a5 == 1 ? 4 : 0) :
    0
  ) :
  sub == 3 ? (
    (a5 == 1 && a2 == 32 && a3 == 1 ? 1 : 0) + (a4 == 1 ? 1 : 0)
  ) :
  0;

fn mv_cache_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int, a8: int) -> int =
  sub == 0 ? (
    (a2 == 32 || a2 == 64) && a2 <= a3 && (a4 == 1 || a4 == 2) && (a2 != 64 || a4 == 1) ? 1 : 0
  ) :
  sub == 1 ? (
    a2 == 1 && a3 == 1 && a4 == 1 && a5 == 1 && a6 == 1 && a7 == 1 && a8 == 1 ? 1 : 0
  ) :
  sub == 2 ? 65536 :
  sub == 3 ? 4096 :
  0;

fn mv_insn_op(sub: int, a2: int, a3: int) -> int =
  sub == 0 ? a2 + a3 :
  sub == 1 ? 9 :
  sub == 2 ? 6 :
  sub == 3 ? a2 + 3 :
  0;

fn native_machine_verify_core(
  op: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  op == 1 ? mv_rep_op(a1, a2, a3, a4, a5, a6, a7, a8) :
  op == 2 ? mv_reg_op(a1, a2, a3, a4, a5, a6, a7, a8) :
  op == 3 ? mv_addr_op(a1, a2, a3, a4, a5, a6) :
  op == 4 ? mv_tail_op(a1, a2, a3, a4, a5, a6) :
  op == 5 ? mv_cache_op(a1, a2, a3, a4, a5, a6, a7, a8) :
  op == 6 ? mv_insn_op(a1, a2, a3) :
  0;
