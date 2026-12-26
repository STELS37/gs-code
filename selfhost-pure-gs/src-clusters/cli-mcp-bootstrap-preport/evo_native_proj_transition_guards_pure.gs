fn min2(a: int, b: int) -> int = a < b ? a : b;

fn exact_transition_eligible(is_persistent: int, seq_len: int, is_fn: int) -> int =
  is_persistent == 1 ? (seq_len > 0 ? (is_fn == 1 ? 1 : 0) : 0) : 0;

fn exact_transition_limit(budget: int) -> int =
  min2(65536, budget / 8);

fn exact_transition_limit_ok(limit: int, seed_bytes: int, cap_bytes: int) -> int =
  limit >= 512 ? (seed_bytes <= limit ? (cap_bytes <= limit ? 1 : 0) : 0) : 0;

fn exact_transition_prefix_ok(prefix_len: int, limit: int) -> int =
  (2 * prefix_len + 256) <= limit ? 1 : 0;

fn exact_transition_allowance(limit: int, prefix_len: int) -> int =
  (2 * prefix_len + 192) >= limit ? 0 : (limit - 2 * prefix_len - 192);

fn exact_transition_write_ok(in_bytes: int, out_bytes: int, allowance: int) -> int =
  (in_bytes + out_bytes) <= allowance ? 1 : 0;

fn exact_transition_record_bytes(in_bytes: int, out_bytes: int) -> int =
  64 + in_bytes + out_bytes;

fn moment_sum_hit(token_match: int, total_len: int, degree: int) -> int =
  token_match == 1 ? (total_len > degree ? 1 : 0) : 0;

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? exact_transition_eligible(a1, a2, a3) :
  (op == 2 ? exact_transition_limit(a1) :
  (op == 3 ? exact_transition_limit_ok(a1, a2, a3) :
  (op == 4 ? exact_transition_prefix_ok(a1, a2) :
  (op == 5 ? exact_transition_allowance(a1, a2) :
  (op == 6 ? exact_transition_write_ok(a1, a2, a3) :
  (op == 7 ? exact_transition_record_bytes(a1, a2) :
  (op == 8 ? moment_sum_hit(a1, a2, a3) : (0 - 1))))))));

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op < 1 ? (0 - 1) :
  (op > 8 ? (0 - 1) :
  (a1 < 0 ? (0 - 1) :
  (a2 < 0 ? (0 - 1) :
  (a3 < 0 ? (0 - 1) :
  (a4 < 0 ? (0 - 1) :
  (a5 < 0 ? (0 - 1) :
  (a6 < 0 ? (0 - 1) :
  (a7 < 0 ? (0 - 1) : dispatch(op, a1, a2, a3, a4, a5, a6, a7)))))))));
