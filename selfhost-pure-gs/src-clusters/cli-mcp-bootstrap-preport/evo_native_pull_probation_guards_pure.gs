fn min2(a: int, b: int) -> int =
  a <= b ? a : b;

fn max2(a: int, b: int) -> int =
  a >= b ? a : b;

fn pull_operand_ok(has_e: int, work: int, depth: int) -> int =
  (has_e == 1 && work <= 1024 && depth <= 32) ? 1 : 0;

fn pull_callee_ok(has_callee: int, reqs_len: int, is_total: int) -> int =
  (has_callee == 1 && reqs_len == 0 && is_total == 1) ? 1 : 0;

fn pull_event_size(kind: int, val_bytes: int) -> int =
  64 + (kind == 0 ? val_bytes : 0);

fn pull_admit_spare_ok(capacity: int, bytes: int, pending: int) -> int =
  (capacity >= (bytes + pending) && (capacity - bytes - pending) >= 256) ? 1 : 0;

fn pull_probation_sample(capacity: int) -> int =
  min2(1024, max2(32, capacity / 512));

fn pull_probation_fast_admit(misses: int, hits: int, sample: int) -> int =
  (misses <= sample || (hits * 8) >= misses) ? 1 : 0;

fn pull_probation_range_hit(index: int, first: int, last: int) -> int =
  (index >= first && index <= last) ? 1 : 0;

fn pull_probation_table_admit(slots: int, spare: int, capacity: int) -> int =
  ((slots * 4 + 128) <= spare && (slots * 4 + 128) <= (capacity / 16)) ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32701 :
  op == 1 ? pull_operand_ok(a, b, c) :
  op == 2 ? pull_callee_ok(a, b, c) :
  op == 3 ? pull_event_size(a, b) :
  op == 4 ? pull_admit_spare_ok(a, b, c) :
  op == 5 ? pull_probation_sample(a) :
  op == 6 ? pull_probation_fast_admit(a, b, c) :
  op == 7 ? pull_probation_range_hit(a, b, c) :
  op == 8 ? pull_probation_table_admit(a, b, c) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
