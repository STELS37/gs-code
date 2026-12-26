fn min2(a: int, b: int) -> int = a < b ? a : b;

fn keyed_query_fits(query_len: int, allowance: int) -> int =
  2 * query_len + 128 <= allowance ? 1 : 0;

fn probation_admit_key(prob_size: int, rejected: int, keys_size: int, entry_bytes: int, query_len: int, allowance: int) -> int =
  rejected == 1 ? 0 :
  prob_size >= 128 ? 0 :
  keys_size < 4 ? (entry_bytes + 2 * query_len + 64 > min2(8192, allowance / 16) ? 2 : entry_bytes + 2 * query_len + 64) :
  entry_bytes;

fn probation_promote(keys_size: int, work: int, storage_len: int) -> int =
  keys_size >= 4 ? (work >= storage_len ? 1 : 0) : 0;

fn keyed_history_limit(allowance: int) -> int =
  min2(65536, allowance / 8);

fn keyed_history_keep(hist_len: int, hist_bytes: int, allowance: int) -> int =
  hist_len <= 64 ? (hist_bytes <= keyed_history_limit(allowance) ? 1 : 0) : 0;

fn keyed_retained_fits(index_bytes: int, hist_bytes: int, allowance: int) -> int =
  index_bytes + hist_bytes + 128 <= allowance ? 1 : 0;

fn observe_keyed_val(plan_kind: int, complement: int, storage_len: int, obs_count: int, obs_first: int) -> int =
  plan_kind == 1 ? obs_first :
  plan_kind == 2 ? (complement == 1 ? (storage_len >= obs_count ? storage_len - obs_count : 0) : obs_count) :
  plan_kind == 3 ? ((complement == 1 ? (storage_len >= obs_count ? storage_len - obs_count : 0) : obs_count) > 0 ? 1 : 0) :
  ((complement == 1 ? (storage_len >= obs_count ? storage_len - obs_count : 0) : obs_count) == storage_len ? 1 : 0);

fn finish_keyed_val(plan_kind: int, seed: int, value: int) -> int =
  plan_kind == 1 ? (seed > 0 ? seed : (value == 0 ? seed : value)) :
  plan_kind == 2 ? seed + value :
  plan_kind == 3 ? (seed == 1 ? 1 : (value != 0 ? 1 : 0)) :
  (seed == 1 ? (value != 0 ? 1 : 0) : 0);

fn keyed_outer_admit(flags_ok: int, budget: int, storage_len: int, total_ok: int) -> int =
  flags_ok == 1 ? (budget > 0 ? (storage_len >= 32 ? (total_ok == 1 ? 1 : 0) : 0) : 0) : 0;

fn dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  op == 0 ? keyed_query_fits(a, b) :
  op == 1 ? probation_admit_key(a, b, c, d, e, f) :
  op == 2 ? probation_promote(a, b, c) :
  op == 3 ? keyed_history_limit(a) :
  op == 4 ? keyed_history_keep(a, b, c) :
  op == 5 ? keyed_retained_fits(a, b, c) :
  op == 6 ? observe_keyed_val(a, b, c, d, e) :
  op == 7 ? finish_keyed_val(a, b, c) :
  op == 8 ? keyed_outer_admit(a, b, c, d) :
  0 - 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op < 0 ? 0 - 1 :
  op > 8 ? 0 - 1 :
  a < 0 ? 0 - 1 :
  b < 0 ? 0 - 1 :
  c < 0 ? 0 - 1 :
  d < 0 ? 0 - 1 :
  e < 0 ? 0 - 1 :
  f < 0 ? 0 - 1 :
  g < 0 ? 0 - 1 :
  dispatch(op, a, b, c, d, e, f);
