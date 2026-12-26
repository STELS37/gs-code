// Pure-GS zero-libc model invariants core for integration/native-app/ (C-FREEZE: zero C).
// Covers cohesive pure-logic/validation/layout invariants from:
//   - desktop.mjs / desktop.py (ledger conservation & freeze guard, vector/affine/material/curve/path bounds)
//   - keyed.mjs (monotonic durable revision, reopen parity)
//   - browser.mjs (transfer precondition & conservation invariant)
//
// Non-recursive Frame ABI v1:
//   --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result
//   mode=0: ledger_transfer(balance, savings, amount, frozen)
//     -> out[0]=rc(0 ok, 1 frozen, 2 bad_amount, 3 insufficient, 4 bad_balance),
//        out[1]=new_balance, out[2]=new_savings, out[3]=total
//   mode=1: vector_valid(level, live)
//     -> out[0]=0, out[1]=1 valid / 0 invalid
//   mode=2: affine_valid(shift, reach, reflected)
//     -> out[0]=0, out[1]=1 valid / 0 invalid
//   mode=3: material_valid(alpha, endpoint, reach)
//     -> out[0]=0, out[1]=1 valid / 0 invalid
//   mode=4: curve_valid(reach, pose, alpha)
//     -> out[0]=0, out[1]=1 valid / 0 invalid
//   mode=5: path_valid(bend, alpha, shift)
//     -> out[0]=0, out[1]=1 valid / 0 invalid
//   mode=6: rev_step_ok(prev_rev, next_rev)
//     -> out[0]=0, out[1]=1 valid / 0 invalid
//   mode=7: reopen_parity_ok(rev_before, rev_after, bal_before, bal_after)
//     -> out[0]=0, out[1]=1 match / 0 mismatch
//   mode=8: selftest() -> out[0]=0 if 10/10 PASS else 1, out[1]=passed

fn mi_res2(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn mi_res4(buf: ints, rc: int, v1: int, v2: int, v3: int) -> ints =
  ints_set(ints_set(mi_res2(buf, rc, v1), 2, v2), 3, v3);

fn mi_ledger_ok(bal: int, sav: int, amt: int, frozen: int) -> int =
  frozen != 0 ? 1 :
  ((bal < 0 || sav < 0) ? 4 :
  (amt <= 0 ? 2 :
  (amt > bal ? 3 : 0)));

fn mi_vector_ok(level: int, live: int) -> int =
  (level >= 0 && level <= 100 && (live == 0 || live == 1)) ? 1 : 0;

fn mi_affine_ok(shift: int, reach: int, reflected: int) -> int =
  (shift >= 0 && reach >= shift && (reflected == 0 || reflected == 1)) ? 1 : 0;

fn mi_material_ok(alpha: int, endpoint: int, reach: int) -> int =
  (alpha >= 0 && alpha <= 1000 && endpoint >= 0 && reach >= endpoint) ? 1 : 0;

fn mi_curve_ok(reach: int, pose: int, alpha: int) -> int =
  (reach >= 0 && pose >= -180 && pose <= 180 && alpha >= 0 && alpha <= 255) ? 1 : 0;

fn mi_path_ok(bend: int, alpha: int, shift: int) -> int =
  (bend >= 0 && alpha >= 0 && alpha <= 255 && shift >= 0) ? 1 : 0;

fn mi_rev_step(prev: int, nxt: int) -> int =
  (prev >= 0 && nxt == prev + 1) ? 1 : 0;

fn mi_reopen_ok(rb: int, ra: int, bb: int, ba: int) -> int =
  (rb >= 0 && rb == ra && bb == ba) ? 1 : 0;

fn native_app_model_invariants_gs(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let bal = ints_get(buf, 1, -1) in
     let sav = ints_get(buf, 2, -1) in
     let amt = ints_get(buf, 3, 0) in
     let frz = ints_get(buf, 4, 0) in
     let rc = mi_ledger_ok(bal, sav, amt, frz) in
     rc != 0 ? mi_res4(buf, rc, bal, sav, bal + sav) :
     mi_res4(buf, 0, bal - amt, sav + amt, bal + sav)) :
  (mode == 1 ?
    mi_res2(buf, 0, mi_vector_ok(ints_get(buf, 1, -1), ints_get(buf, 2, -1))) :
  (mode == 2 ?
    mi_res2(buf, 0, mi_affine_ok(ints_get(buf, 1, -1), ints_get(buf, 2, -1), ints_get(buf, 3, -1))) :
  (mode == 3 ?
    mi_res2(buf, 0, mi_material_ok(ints_get(buf, 1, -1), ints_get(buf, 2, -1), ints_get(buf, 3, -1))) :
  (mode == 4 ?
    mi_res2(buf, 0, mi_curve_ok(ints_get(buf, 1, -1), ints_get(buf, 2, 0), ints_get(buf, 3, -1))) :
  (mode == 5 ?
    mi_res2(buf, 0, mi_path_ok(ints_get(buf, 1, -1), ints_get(buf, 2, -1), ints_get(buf, 3, -1))) :
  (mode == 6 ?
    mi_res2(buf, 0, mi_rev_step(ints_get(buf, 1, -1), ints_get(buf, 2, -1))) :
  (mode == 7 ?
    mi_res2(buf, 0, mi_reopen_ok(ints_get(buf, 1, -1), ints_get(buf, 2, -1), ints_get(buf, 3, -1), ints_get(buf, 4, -1))) :
  (mode == 8 ?
    (let t1 = (mi_ledger_ok(120000, 80000, 3000, 0) == 0) ? 1 : 0 in
     let t2 = (mi_ledger_ok(120000, 80000, 3000, 1) == 1) ? 1 : 0 in
     let t3 = (mi_ledger_ok(120000, 80000, 130000, 0) == 3) ? 1 : 0 in
     let t4 = (mi_ledger_ok(120000, 80000, 0, 0) == 2) ? 1 : 0 in
     let t5 = (mi_vector_ok(100, 1) == 1 && mi_vector_ok(101, 1) == 0) ? 1 : 0 in
     let t6 = (mi_affine_ok(100, 120, 1) == 1 && mi_affine_ok(130, 120, 0) == 0) ? 1 : 0 in
     let t7 = (mi_material_ok(999, 40, 160) == 1 && mi_material_ok(1001, 40, 160) == 0) ? 1 : 0 in
     let t8 = (mi_curve_ok(180, 20, 128) == 1 && mi_curve_ok(180, 20, 256) == 0) ? 1 : 0 in
     let t9 = (mi_path_ok(180, 128, 8) == 1 && mi_path_ok(-1, 128, 8) == 0) ? 1 : 0 in
     let t10 = (mi_rev_step(2, 3) == 1 && mi_reopen_ok(3, 3, 117000, 117000) == 1) ? 1 : 0 in
     let p = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 in
     mi_res2(buf, p == 10 ? 0 : 1, p)) :
  mi_res2(buf, 2, -1)))))))));
