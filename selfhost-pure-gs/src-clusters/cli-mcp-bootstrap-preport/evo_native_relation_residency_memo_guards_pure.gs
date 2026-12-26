fn evo_tag() -> int = 30401;

fn probation_admit_ok(key_bytes: int, probation_limit: int) -> int =
  (96 + key_bytes) <= probation_limit ? 1 : 0;

fn probation_evict(size: int, max_entries: int, prob_bytes: int, limit: int) -> int =
  (size > max_entries || prob_bytes > limit) ? 1 : 0;

fn memo_expired(clock: int, last: int, idle_ops: int) -> int =
  (clock >= last && (clock - last) > idle_ops) ? 1 : 0;

fn trace_overflow(used: int, key_bytes: int, max_bytes: int) -> int =
  (used + 128 + key_bytes) > max_bytes ? 1 : 0;

fn maintenance_scale_next(scale: int, cost: int) -> int =
  ((3 * scale) + (cost < 32 ? 32 : cost) + 3) / 4 < 32 ? 32 :
  (((3 * scale) + (cost < 32 ? 32 : cost) + 3) / 4);

fn memo_avoided_work(derived: int, bucket: int, group_rows: int, join_pairs: int) -> int =
  derived + bucket + (2 * group_rows) + (3 * join_pairs);

fn memo_finish_action(has_ticket: int, is_hit: int, avoided: int, min_work: int, repeated: int, overflow: int, sz: int) -> int =
  (has_ticket == 0 || is_hit != 0) ? 0 :
  avoided < min_work ? 1 :
  repeated == 0 ? 2 :
  (overflow != 0 || sz > 4194304) ? 3 :
  4;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? evo_tag() :
  op == 1 ? probation_admit_ok(a, b) :
  op == 2 ? probation_evict(a, b, c, d) :
  op == 3 ? memo_expired(a, b, c) :
  op == 4 ? trace_overflow(a, b, c) :
  op == 5 ? maintenance_scale_next(a, b) :
  op == 6 ? memo_avoided_work(a, b, c, d) :
  op == 7 ? memo_finish_action(a, b, c, d, e, f, g) :
  999;
