fn min2(a: int, b: int) -> int =
  a <= b ? a : b;

fn max2(a: int, b: int) -> int =
  a >= b ? a : b;

fn single_snapshot_eligible(obs_scalar_plans: int, retain_history: int, deltas_len: int, reqs_len: int) -> int =
  (obs_scalar_plans != 0 && retain_history == 0 && deltas_len == 0 && reqs_len == 1) ? 1 : 0;

fn scalar_plan_reuse(has_prior: int, abi_eq: int) -> int =
  (has_prior == 1 && abi_eq == 1) ? 1 : 0;

fn pull_retain_evidence(retain_history: int, deltas_len: int) -> int =
  (retain_history != 0 || deltas_len > 0) ? 1 : 0;

fn pull_capacity(budget: int, extent: int, estimated: int) -> int =
  min2(524288, min2(budget / 8, 512 * min2(extent, estimated)));

fn pull_need_within_allowance(bytes: int, pending: int, additional: int, allowance: int) -> int =
  (bytes + pending + additional) <= allowance ? 1 : 0;

fn pull_wanted_chunk(capacity: int, allowance: int, missing: int) -> int =
  capacity >= allowance ?
    min2(capacity - allowance, max2(missing, min2(65536, max2(4096, allowance)))) :
  0;

fn pull_row_wanted(capacity: int, allowance: int) -> int =
  capacity >= allowance ? min2(8192, min2(capacity / 8, capacity - allowance)) : 0;

fn pull_row_admit(wanted: int) -> int =
  wanted >= 256 ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32601 :
  op == 1 ? single_snapshot_eligible(a, b, c, d) :
  op == 2 ? scalar_plan_reuse(a, b) :
  op == 3 ? pull_retain_evidence(a, b) :
  op == 4 ? pull_capacity(a, b, c) :
  op == 5 ? pull_need_within_allowance(a, b, c, d) :
  op == 6 ? pull_wanted_chunk(a, b, c) :
  op == 7 ? pull_row_wanted(a, b) :
  op == 8 ? pull_row_admit(a) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
