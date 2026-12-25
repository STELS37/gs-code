// Pure-GS decision/validation/bounds/state kernel extracted from:
//   /srv/projects/gs-code/src/evolution-reuse.mjs (45,369 B, 831 L, io_hits=0)
// ABI: 16 scalar i64 args -> 1 scalar i64 result (zero-libc static ELF64, seccomp-BPF).
// Keep op in a0 and sub >= 0 in a1; signed/data args live in a2..a15.
// Zero division/modulo/bitwise/recursion for stack101-s3-unblock/gen4 compatibility.

fn er_patch_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  sub == 0 ? (a2 == a3 && a4 == a5 ? 1 : 0) :
  sub == 1 ? (
    a2 == a3 ? 0 :
    a4 != a5 ? -1 :
    a6 == a7 ? 1 : 2
  ) :
  sub == 2 ? (a2 > 0 ? 1 : 0) : -1;

fn er_applicable_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  sub == 0 ? (a2 == 1 && a3 == a4 && a5 <= a6 && a7 == 1 ? 1 : 0) : -1;

fn er_proof_lead_op(sub: int, a2: int, a3: int, a4: int, a5: int) -> int =
  sub == 0 ? (
    a2 > 0 || a3 > 0
      ? (a2 > 0 && a3 == 0 ? 1 : 0)
      : (a4 > 0 && a5 == 0 ? 2 : 0)
  ) :
  sub == 1 ? (a2 > 0 ? 1 : 0) : -1;

fn er_cache_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int) -> int =
  sub == 0 ? (a2 <= a3 && a4 > 0 ? 1 : 0) :
  sub == 1 ? (a2 > 0 && (a3 + a4 > a5 || a2 >= a6) ? 1 : 0) :
  sub == 2 ? (a2 - a3 + a4) :
  sub == 3 ? (a2 == 1 ? a3 : 1) : -1;

fn er_compose_op(sub: int, a2: int, a3: int, a4: int, a5: int) -> int =
  sub == 0 ? (a2 >= 2 && a3 >= 2 ? 1 : 0) :
  sub == 1 ? (a2 <= a3 ? 1 : 0) :
  sub == 2 ? (a2 == 0 && a3 <= a4 && a3 < a5 ? 1 : 0) : -1;

fn er_const_op(sub: int, a2: int) -> int =
  sub == 0 ? 4194304 :
  sub == 1 ? 256 :
  sub == 2 ? (
    a2 == 1 ? 1 :
    a2 == 2 ? 2 :
    a2 == 3 ? 3 : 4
  ) : -1;

fn evolution_reuse_core(
  op: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  op == 1 ? er_patch_op(a1, a2, a3, a4, a5, a6, a7) :
  op == 2 ? er_applicable_op(a1, a2, a3, a4, a5, a6, a7) :
  op == 3 ? er_proof_lead_op(a1, a2, a3, a4, a5) :
  op == 4 ? er_cache_op(a1, a2, a3, a4, a5, a6) :
  op == 5 ? er_compose_op(a1, a2, a3, a4, a5) :
  op == 6 ? er_const_op(a1, a2) :
  -2;
