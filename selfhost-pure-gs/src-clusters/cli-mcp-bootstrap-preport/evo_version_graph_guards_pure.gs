// evo_version_graph_guards_pure.gs — src/evolution.mjs:17246-17345
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: expand_limit_ok(expanded) -> 1 if expanded <= 512 else 0
// mode 2: min_pair(a, b) -> min(a, b)
// mode 3: max_pair(a, b) -> max(a, b)
// mode 4: demands_admit(demands_len) -> 1 if demands_len >= 2 else 0
// mode 5: branch_pressure(largest, second) -> max(largest, second + 1)
// mode 6: admit_scalar_type(is_ints, is_int) -> 1=skip_ints, 2=track_int, 3=skip_other
fn evo_expand_ok(expanded: int) -> int =
  expanded <= 512 ? 1 : 0;

fn evo_min_pair(a: int, b: int) -> int =
  a < b ? a : b;

fn evo_max_pair(a: int, b: int) -> int =
  a > b ? a : b;

fn evo_demands_admit(n: int) -> int =
  n >= 2 ? 1 : 0;

fn evo_branch_pressure(largest: int, second: int) -> int =
  largest > second + 1 ? largest : second + 1;

fn evo_admit_type(is_ints: int, is_int: int) -> int =
  is_ints != 0 ? 1 : (is_int != 0 ? 2 : 3);

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_expand_ok(a)
  : mode == 2 ? evo_min_pair(a, b)
  : mode == 3 ? evo_max_pair(a, b)
  : mode == 4 ? evo_demands_admit(a)
  : mode == 5 ? evo_branch_pressure(a, b)
  : mode == 6 ? evo_admit_type(a, b)
  : 0;
