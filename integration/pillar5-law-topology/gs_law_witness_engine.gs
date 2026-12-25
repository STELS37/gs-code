// gs_law_witness_engine.gs
// Deterministic zero-libc pure-GS law invariant checker & witness verifier.
//
// Scalar ABI (6 int64 inputs -> 1 int64 result):
//   mode:        0 = internal positive + adversarial selftest matrix
//                1 = evaluate law invariant (law_id, a, b, c)
//                2 = evaluate law invariant + verify deterministic witness_tag
//
//   law_id:      1 = CONSERVATION   (a >= 0, b >= 0, a + b == c)
//                2 = MONOTONIC      (a <= b && b <= c)
//                3 = RANGE_BOUND    (b <= c && a >= b && a <= c)
//                4 = WITNESS_DIGEST (witness_tag == lw_tag(4, a, b, c))
//                5 = NON_NEG_QUOTA  (a >= 0 && b >= 0 && a <= b && (b - a) == c)
//
// Return codes:
//   0 = PASS (law holds and witness verified if mode == 2)
//   3 = FAIL_CLOSED (counterexample, witness mismatch, invalid law_id, or invalid mode)

fn lw_mask31(x:int) -> int
  = x & 2147483647;

fn lw_tag(law_id:int, a:int, b:int, c:int) -> int
  = lw_mask31((law_id * 17) ^ lw_mask31(a) ^ lw_mask31(b * 31) ^ lw_mask31(c * 131));

fn lw_check(law_id:int, a:int, b:int, c:int) -> int
  = (law_id == 1) ? ((a >= 0 && b >= 0 && (a + b) == c) ? 0 : 3) :
    ((law_id == 2) ? ((a <= b && b <= c) ? 0 : 3) :
    ((law_id == 3) ? ((b <= c && a >= b && a <= c) ? 0 : 3) :
    ((law_id == 4) ? 0 :
    ((law_id == 5) ? ((a >= 0 && b >= 0 && a <= b && (b - a) == c) ? 0 : 3) : 3))));

fn lw_check_witness(law_id:int, a:int, b:int, c:int, witness_tag:int) -> int
  = (lw_check(law_id, a, b, c) != 0) ? 3 :
    ((witness_tag == lw_tag(law_id, a, b, c)) ? 0 : 3);

fn lw_selftest() -> int
  = (lw_check(1, 78, 68, 146) != 0) ? 3 :
    ((lw_check(1, 78, 68, 145) != 3) ? 3 :
    ((lw_check(1, -1, 5, 4) != 3) ? 3 :
    ((lw_check(2, 1, 5, 9) != 0) ? 3 :
    ((lw_check(2, 5, 1, 9) != 3) ? 3 :
    ((lw_check(3, 5, 1, 9) != 0) ? 3 :
    ((lw_check(3, 10, 1, 9) != 3) ? 3 :
    ((lw_check(5, 30, 100, 70) != 0) ? 3 :
    ((lw_check(5, 110, 100, -10) != 3) ? 3 :
    ((lw_check(99, 0, 0, 0) != 3) ? 3 :
    ((lw_check_witness(1, 78, 68, 146, lw_tag(1, 78, 68, 146)) != 0) ? 3 :
    ((lw_check_witness(1, 78, 68, 146, lw_tag(1, 78, 68, 146) ^ 1) != 3) ? 3 :
    ((lw_check_witness(4, 11, 22, 33, lw_tag(4, 11, 22, 33)) != 0) ? 3 :
    ((lw_check_witness(4, 11, 22, 33, 123) != 3) ? 3 : 0)))))))))))));

fn gs_law_witness_engine_eval(mode:int, law_id:int, a:int, b:int, c:int, witness_tag:int) -> int
  ensures result == 0 || result == 3
  = (lw_selftest() != 0) ? 3 :
    ((mode == 0) ? 0 :
    ((mode == 1) ? lw_check(law_id, a, b, c) :
    ((mode == 2) ? lw_check_witness(law_id, a, b, c, witness_tag) : 3)));
