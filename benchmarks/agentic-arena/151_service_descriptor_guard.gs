import std/service_descriptor

// Zero-MD Pillar 5: GSD4 service descriptor invariants + op cap escalation witness.
fn solve(ops_count:int, timeout_ms:int) -> int =
  let pos = sdesc_validate(101, ops_count, 7, 32, 32, timeout_ms, 255) in
  let neg = sdesc_validate(0, ops_count, 7, 32, 32, timeout_ms, 255) in
  let op_pos = sdesc_op_ok(1, 3, 7, 16, 32, 16, 32, 500, timeout_ms) in
  let op_neg = sdesc_op_ok(1, 8, 7, 16, 32, 16, 32, 500, timeout_ms) in
  (pos == 0 && neg == 1 && op_pos == 1 && op_neg == 0) ? (ops_count + timeout_ms) : -1;
