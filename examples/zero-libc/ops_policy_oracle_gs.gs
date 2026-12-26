// Pure-GS zero-libc policy/regression oracle for examples/, tools/, and pillar5/
// (C-FREEZE: zero C, zero fenced files touched):
//   - tools/gs-arena/gs-arena.sh (modes 0..2: bytes/score/counts regression gates)
//   - tools/gs-cap-runtime/gs-cap.sh (mode 3: effect mask check, cap:http1 covers event-loop)
//   - pillar5/deterministic-replay/run_p5_deterministic_replay_gate.sh (mode 4: neg gates)
//   - pillar5/gate/run_p5_master_gate.sh (mode 5: zero-libc header gate)
//   - examples/smoke-std-examples.sh (mode 6: smoke gate)
//
// Non-recursive Frame ABI v1:
//   --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result
//   mode=0: reg_bytes_ok(cand, base, max_pct) -> (0, cand-base) | (1, cand-limit) | (2, -1)
//   mode=1: reg_score_ok(cand, base, max_drop) -> (0, cand-base) | (1, floor-cand) | (2, -1)
//   mode=2: reg_counts_ok(b_tot, c_tot, c_dok, c_aok, c_ajok, c_det, b_det) -> (0, c_tot) | (1, 1|2|3)
//   mode=3: cap_effect_missing(granted, required) -> (0, 0) | (1, missing_mask)
//   mode=4: p5_replay_neg_gates(noarg, miss, sym, div, trunc) -> (0, 5) | (1, 0)
//   mode=5: p5_zero_libc_ok(interp, dyn, needed) -> (0, 1) | (1, 0)
//   mode=6: examples_smoke_ok(checked, hello_ok, svc_ok, zero_libc) -> (0, checked) | (1, 0)
//   mode=7: selftest() -> (0, 9) | (1, passed)
//   default: (2, -1)

fn op_res2(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn op_has_bit(m: int, b: int) -> int =
  (m / b) % 2;

fn op_missing_mask(granted: int, req: int) -> int =
  let m1 = (op_has_bit(req, 1) == 1 && op_has_bit(granted, 1) == 0 && op_has_bit(granted, 16) == 0) ? 1 : 0 in
  let m2 = (op_has_bit(req, 2) == 1 && op_has_bit(granted, 2) == 0) ? 2 : 0 in
  let m4 = (op_has_bit(req, 4) == 1 && op_has_bit(granted, 4) == 0) ? 4 : 0 in
  let m8 = (op_has_bit(req, 8) == 1 && op_has_bit(granted, 8) == 0) ? 8 : 0 in
  let m16 = (op_has_bit(req, 16) == 1 && op_has_bit(granted, 16) == 0) ? 16 : 0 in
  m1 + m2 + m4 + m8 + m16;

fn op_counts_check(bt: int, ct: int, dok: int, aok: int, ajok: int, cd: int, bd: int) -> int =
  (bt == 0 || ct != bt) ? 1 :
  ((dok != ct || aok != ct || ajok != ct) ? 2 :
  ((cd < bd || cd != ct) ? 3 : 0));

fn op_replay_gates(na: int, ms: int, sy: int, dv: int, tr: int) -> int =
  (na == 22 && ms == 2 && sy == 40 && dv == 13 && tr == 13) ? 1 : 0;

fn ops_policy_oracle_gs(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let cand = ints_get(buf, 1, -1) in
     let base = ints_get(buf, 2, -1) in
     let pct = ints_get(buf, 3, -1) in
     (cand < 0 || base < 0 || pct < 0) ? op_res2(buf, 2, -1) :
     (let limit = base + (base * pct) / 100 in
      cand <= limit ? op_res2(buf, 0, cand - base) : op_res2(buf, 1, cand - limit))) :
  (mode == 1 ?
    (let cand = ints_get(buf, 1, 0) in
     let base = ints_get(buf, 2, 0) in
     let drop = ints_get(buf, 3, -1) in
     drop < 0 ? op_res2(buf, 2, -1) :
     (let floor = base - drop in
      cand >= floor ? op_res2(buf, 0, cand - base) : op_res2(buf, 1, floor - cand))) :
  (mode == 2 ?
    (let ct = ints_get(buf, 2, 0) in
     let rc = op_counts_check(
       ints_get(buf, 1, 0), ct, ints_get(buf, 3, 0), ints_get(buf, 4, 0),
       ints_get(buf, 5, 0), ints_get(buf, 6, 0), ints_get(buf, 7, 0)) in
     rc == 0 ? op_res2(buf, 0, ct) : op_res2(buf, 1, rc)) :
  (mode == 3 ?
    (let g = ints_get(buf, 1, -1) in
     let r = ints_get(buf, 2, -1) in
     (g < 0 || r < 0 || g > 31 || r > 31) ? op_res2(buf, 2, -1) :
     (let miss = op_missing_mask(g, r) in
      miss == 0 ? op_res2(buf, 0, 0) : op_res2(buf, 1, miss))) :
  (mode == 4 ?
    (let ok = op_replay_gates(
       ints_get(buf, 1, 0), ints_get(buf, 2, 0), ints_get(buf, 3, 0),
       ints_get(buf, 4, 0), ints_get(buf, 5, 0)) in
     ok == 1 ? op_res2(buf, 0, 5) : op_res2(buf, 1, 0)) :
  (mode == 5 ?
    (let ok = (ints_get(buf, 1, 1) == 0 && ints_get(buf, 2, 1) == 0 && ints_get(buf, 3, 1) == 0) ? 1 : 0 in
     ok == 1 ? op_res2(buf, 0, 1) : op_res2(buf, 1, 0)) :
  (mode == 6 ?
    (let chk = ints_get(buf, 1, 0) in
     let ok = (chk >= 9 && ints_get(buf, 2, 0) == 1 && ints_get(buf, 3, 0) == 1 && ints_get(buf, 4, 0) == 1) ? 1 : 0 in
     ok == 1 ? op_res2(buf, 0, chk) : op_res2(buf, 1, 0)) :
  (mode == 7 ?
    (let t1 = (op_missing_mask(16, 1) == 0) ? 1 : 0 in
     let t2 = (op_missing_mask(0, 1) == 1) ? 1 : 0 in
     let t3 = (op_missing_mask(2, 10) == 8) ? 1 : 0 in
     let t4 = (op_counts_check(10, 10, 10, 10, 10, 10, 10) == 0) ? 1 : 0 in
     let t5 = (op_counts_check(10, 9, 9, 9, 9, 9, 10) == 1) ? 1 : 0 in
     let t6 = (op_counts_check(10, 10, 9, 10, 10, 10, 10) == 2) ? 1 : 0 in
     let t7 = (op_counts_check(10, 10, 10, 10, 10, 9, 10) == 3) ? 1 : 0 in
     let t8 = (op_replay_gates(22, 2, 40, 13, 13) == 1) ? 1 : 0 in
     let t9 = (op_replay_gates(22, 2, 40, 1, 13) == 0) ? 1 : 0 in
     let p = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 in
     op_res2(buf, p == 9 ? 0 : 1, p)) :
  op_res2(buf, 2, -1))))))));
