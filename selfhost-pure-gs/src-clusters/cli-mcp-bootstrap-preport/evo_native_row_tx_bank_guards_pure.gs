fn init_uses_packed(mode_packed: int, mode_auto: int, expected_rows: int, capacity: int) -> int =
  (mode_packed == 1 || (mode_auto == 1 && expected_rows >= capacity)) ? 1 : 0;

fn auto_should_promote(mode_auto: int, next_size: int, capacity: int) -> int =
  (mode_auto == 1 && next_size >= capacity) ? 1 : 0;

fn next_bank_for_plan(has_root: int, expected_bank: int) -> int =
  has_root != 0 ? (3 - expected_bank) : expected_bank;

fn plan_check_status(status: int, busy: int, stamp_eq: int) -> int =
  status == 2 ? 0 :
  status != 0 ? 1 :
  busy != 0 ? 2 :
  stamp_eq == 0 ? 3 : 4;

fn plan_abort_ok(status: int) -> int =
  status == 0 ? 1 : 0;

fn publish_discard_code(status: int, busy: int) -> int =
  status != 0 ? 0 : (busy != 0 ? 2 : 1);

fn bank_retire_old(next_bank: int, expected_bank: int) -> int =
  next_bank != expected_bank ? 1 : 0;

fn scan_packed_ok(has_packed: int) -> int =
  has_packed != 0 ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int) -> int =
  op == 0 ? 31401 :
  op == 1 ? init_uses_packed(a, b, c, d) :
  op == 2 ? auto_should_promote(a, b, c) :
  op == 3 ? next_bank_for_plan(a, b) :
  op == 4 ? plan_check_status(a, b, c) :
  op == 5 ? plan_abort_ok(a) :
  op == 6 ? publish_discard_code(a, b) :
  op == 7 ? bank_retire_old(a, b) :
  op == 8 ? scan_packed_ok(a) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d);
