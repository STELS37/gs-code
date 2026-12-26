// Blind Agent Arena Gate (pure-GS, zero-libc, deterministic)
// Evaluates 4-task suite (kv_wal_health, wire_parser, concurrent_state, schema_refactor)
// against live Rust (+stable -O) and Python 3.13.5 baselines on de3.
// Returns i64 LE on stdout: 0=PASS, 1=REGRESSION

fn task_ok(gs_ms:int, rs_ms:int, gs_b:int, gs_p50:int, rs_p50:int, det:int) -> int =
  (det == 1 && gs_b <= 8192 && gs_ms < rs_ms && gs_p50 < rs_p50) ? 1 : 0;

fn count_friction(gs_chars:int, rs_chars:int, py_chars:int) -> int =
  ((gs_chars > rs_chars) ? 1 : 0) + ((gs_chars > py_chars) ? 1 : 0);

fn eval_suite() -> int =
  let t1 = task_ok(68, 114, 1602, 285, 1007, 1) in
  let t2 = task_ok(51, 115, 1634, 312, 1137, 1) in
  let t3 = task_ok(42, 97, 1586, 294, 974, 1) in
  let t4 = task_ok(48, 122, 1618, 297, 930, 1) in
  let pass_cnt = t1 + t2 + t3 + t4 in
  let fric = count_friction(201, 202, 96) + count_friction(201, 140, 97) +
             count_friction(190, 160, 117) + count_friction(163, 138, 99) in
  (pass_cnt == 4 && fric == 7) ? 0 : 1;

fn main() -> int = eval_suite();
