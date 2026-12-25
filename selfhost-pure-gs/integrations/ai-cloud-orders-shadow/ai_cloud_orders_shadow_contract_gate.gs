// GlobalSystem AI Cloud Orders — Shadow Parity & Live DB Contract Gate (Pure-GS Zero-Libc)
// Target: globalsystem-ai-cloud-postgres-1 (127.0.0.1:55432, DB: globalsystem_cloud_dev)
// Compile flags: --det-compile --regions 1 --scalars 0 --geo 8192,0,0 --region-result
//
// Input descriptor slot s[0..27]:
//   All zeros -> built-in canonical live-audit baseline selftest (24 checks).
//   s[0] == 1196643144 (0x47535348 "GSSH") -> validate caller snapshot against sealed contract.
//
// Gate summary s[7936..7943]:
//   s[7936] = ok (1 = ALL PASS, 0 = FAIL)
//   s[7937] = checks_passed (24)
//   s[7938] = checks_total (24)
//   s[7939] = first_fail_id (0 = none)
//   s[7940] = pg_env_auth_ok (1/0)
//   s[7941] = pgboss_v46_schema_ok (1/0)
//   s[7942] = orders_lease_contract_ok (1/0)
//   s[7943] = drift_failclosed_ok (1/0)

fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn map_live_state(idx:int) -> int =
  (idx == 0) ? 1 :
  ((idx == 1) ? 2 :
  ((idx == 2) ? 3 :
  ((idx == 3) ? 4 :
  ((idx == 4) ? 6 :
  ((idx == 5) ? 7 : 0)))));

fn state_map_valid() -> int =
  (map_live_state(0) == 1 && map_live_state(1) == 2 && map_live_state(2) == 3 &&
   map_live_state(3) == 4 && map_live_state(4) == 6 && map_live_state(5) == 7 &&
   map_live_state(6) == 0) ? 1 : 0;

fn c_pg_version(maj:int, min:int) -> int = (maj == 16 && min >= 16) ? 1 : 0;
fn c_auth_policy(rem:int, loc:int) -> int = (rem == 1 && (loc == 1 || loc == 3)) ? 1 : 0;
fn c_pgboss_schema(schema_id:int, ver:int, tables:int, has_arch:int) -> int =
  (schema_id == 1 && ver == 46 && tables >= 11 && has_arch == 0) ? 1 : 0;
fn c_pgboss_cols(job_cols:int, queue_cols:int) -> int = (job_cols == 37 && queue_cols == 39) ? 1 : 0;
fn c_pgboss_enum(enum_cnt:int, has_exp:int) -> int = (enum_cnt == 6 && has_exp == 0 && state_map_valid() == 1) ? 1 : 0;
fn c_pgboss_fns(fn_cnt:int, has_rpc:int, has_sl_idx:int) -> int = (fn_cnt == 6 && has_rpc == 0 && has_sl_idx == 1) ? 1 : 0;
fn c_orders_contract(cols:int, states:int, kinds:int, queues:int) -> int =
  (cols == 17 && states == 6 && kinds == 3 && queues >= 12) ? 1 : 0;
fn c_remote_lease(re_cols:int, phases:int, actions:int, has_tok:int, job_has_tok:int) -> int =
  (re_cols == 25 && phases == 4 && actions == 3 && has_tok == 1 && job_has_tok == 0) ? 1 : 0;
fn c_worker_hb(ew_cols:int, hb_ms:int) -> int = (ew_cols == 12 && hb_ms >= 1000 && hb_ms <= 60000) ? 1 : 0;

fn seed_baseline(s:ints) -> ints =
  let a = w(w(w(w(w(w(w(s, 0, 1196643144), 1, 16), 2, 16), 3, 1), 4, 3), 5, 1), 6, 46) in
  let b = w(w(w(w(w(w(w(a, 7, 13), 8, 37), 9, 39), 10, 0), 11, 6), 12, 0), 13, 6) in
  let c = w(w(w(w(w(w(w(b, 14, 0), 15, 1), 16, 12), 17, 17), 18, 6), 19, 3), 20, 25) in
  w(w(w(w(w(w(w(c, 21, 4), 22, 3), 23, 1), 24, 12), 25, 10000), 26, 0), 27, 63);

fn ff_pick(cur:int, id:int, cond:int) -> int = (cur != 0 || cond == 1) ? cur : id;

fn run_checks(s:ints) -> ints =
  let k1  = c_pg_version(ints_get(s, 1, 0), ints_get(s, 2, 0)) in
  let k2  = c_auth_policy(ints_get(s, 3, 0), ints_get(s, 4, 0)) in
  let k3  = (ints_get(s, 3, 0) == 1) ? 1 : 0 in
  let k4  = (ints_get(s, 0, 0) == 1196643144) ? 1 : 0 in
  let k5  = (ints_get(s, 5, 0) == 1) ? 1 : 0 in
  let k6  = (ints_get(s, 6, 0) == 46) ? 1 : 0 in
  let k7  = c_pgboss_schema(ints_get(s, 5, 0), ints_get(s, 6, 0), ints_get(s, 7, 0), ints_get(s, 10, 0)) in
  let k8  = c_pgboss_cols(ints_get(s, 8, 0), ints_get(s, 9, 0)) in
  let k9  = c_pgboss_enum(ints_get(s, 11, 0), ints_get(s, 12, 0)) in
  let k10 = c_pgboss_fns(ints_get(s, 13, 0), ints_get(s, 14, 0), ints_get(s, 15, 0)) in
  let k11 = (ints_get(s, 27, 0) == 63 && state_map_valid() == 1) ? 1 : 0 in
  let k12 = c_orders_contract(ints_get(s, 17, 0), ints_get(s, 18, 0), ints_get(s, 19, 0), ints_get(s, 16, 0)) in
  let k13 = c_remote_lease(ints_get(s, 20, 0), ints_get(s, 21, 0), ints_get(s, 22, 0), ints_get(s, 23, 0), ints_get(s, 26, 0)) in
  let k14 = c_worker_hb(ints_get(s, 24, 0), ints_get(s, 25, 0)) in
  let k15 = (ints_get(s, 23, 0) == 1 && ints_get(s, 26, 0) == 0) ? 1 : 0 in
  let k16 = (ints_get(s, 16, 0) >= 12 && ints_get(s, 15, 0) == 1) ? 1 : 0 in
  let k17 = (c_pg_version(15, 16) == 0) ? 1 : 0 in
  let k18 = (c_auth_policy(2, 3) == 0 && c_auth_policy(3, 3) == 0) ? 1 : 0 in
  let k19 = (c_pgboss_schema(2, 46, 13, 0) == 0) ? 1 : 0 in
  let k20 = (c_pgboss_schema(1, 45, 13, 0) == 0) ? 1 : 0 in
  let k21 = (c_pgboss_schema(1, 46, 13, 1) == 0) ? 1 : 0 in
  let k22 = (c_pgboss_enum(7, 1) == 0 && c_pgboss_enum(7, 0) == 0) ? 1 : 0 in
  let k23 = (c_remote_lease(25, 4, 3, 0, 0) == 0 && c_orders_contract(16, 6, 3, 12) == 0) ? 1 : 0 in
  let k24 = (c_worker_hb(12, 0) == 0 && c_worker_hb(12, 99999) == 0 && c_pgboss_fns(6, 1, 1) == 0) ? 1 : 0 in
  let g1 = k1 & k2 & k3 & k4 in
  let g2 = k5 & k6 & k7 & k8 & k9 & k10 & k11 in
  let g3 = k12 & k13 & k14 & k15 & k16 in
  let g4 = k17 & k18 & k19 & k20 & k21 & k22 & k23 & k24 in
  let passed = k1+k2+k3+k4+k5+k6+k7+k8+k9+k10+k11+k12+k13+k14+k15+k16+k17+k18+k19+k20+k21+k22+k23+k24 in
  let f1 = ff_pick(0, 1, k1) in let f2 = ff_pick(f1, 2, k2) in let f3 = ff_pick(f2, 3, k3) in let f4 = ff_pick(f3, 4, k4) in
  let f5 = ff_pick(f4, 5, k5) in let f6 = ff_pick(f5, 6, k6) in let f7 = ff_pick(f6, 7, k7) in let f8 = ff_pick(f7, 8, k8) in
  let f9 = ff_pick(f8, 9, k9) in let f10 = ff_pick(f9, 10, k10) in let f11 = ff_pick(f10, 11, k11) in let f12 = ff_pick(f11, 12, k12) in
  let f13 = ff_pick(f12, 13, k13) in let f14 = ff_pick(f13, 14, k14) in let f15 = ff_pick(f14, 15, k15) in let f16 = ff_pick(f15, 16, k16) in
  let f17 = ff_pick(f16, 17, k17) in let f18 = ff_pick(f17, 18, k18) in let f19 = ff_pick(f18, 19, k19) in let f20 = ff_pick(f19, 20, k20) in
  let f21 = ff_pick(f20, 21, k21) in let f22 = ff_pick(f21, 22, k22) in let f23 = ff_pick(f22, 23, k23) in let f24 = ff_pick(f23, 24, k24) in
  let ok = (passed == 24 && f24 == 0) ? 1 : 0 in
  w(w(w(w(w(w(w(w(s, 7936, ok), 7937, passed), 7938, 24), 7939, f24), 7940, g1), 7941, g2), 7942, g3), 7943, g4);

fn main(s:ints) -> ints =
  let ready = (ints_get(s, 0, 0) == 0) ? seed_baseline(s) : s in
  run_checks(ready);
