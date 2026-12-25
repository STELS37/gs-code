// Pure-GS contract for p121_behavior (replaces gs_p121_behavior.c)
// returns: 0=passed, 1=incomplete, 2=failed, 3=ERR_FINGERPRINT/ERR_SNAPSHOT
fn p121_verify_behavior(snap_eq:int, rec_eq:int, bad_fp:int, bE:int, bO:int, dE:int, dO:int, pE:int, pO:int, hD:int, hP:int) -> int =
  bad_fp == 1 ? 3 :
  (snap_eq == 0 || rec_eq == 0) ? 3 :
  (hD == 0 && hP == 0) ? 1 :
  let f_bal = bE != bO ? 1 : 0 in
  let f_debit = hD == 1 && dE != dO ? 1 : 0 in
  let f_prev = hP == 1 && pE != pO ? 1 : 0 in
  (f_bal == 0 && f_debit == 0 && f_prev == 0) ? 0 : 2;

fn gs_p121_behavior() -> int =
  let c0 = p121_verify_behavior(1, 1, 0, 100, 100, 50, 50, 25, 25, 1, 1) == 0 ? 1 : 0 in
  let c1 = c0 + (p121_verify_behavior(1, 1, 0, 100, 100, 0, 0, 0, 0, 0, 0) == 1 ? 1 : 0) in
  let c2 = c1 + (p121_verify_behavior(1, 1, 0, 100, 100, 50, 49, 25, 25, 1, 1) == 2 ? 1 : 0) in
  let c3 = c2 + (p121_verify_behavior(1, 1, 1, 100, 100, 50, 50, 25, 25, 1, 1) == 3 ? 1 : 0) in
  let c4 = c3 + (p121_verify_behavior(0, 1, 0, 100, 100, 50, 50, 25, 25, 1, 1) == 3 ? 1 : 0) in
  c4 == 5 ? 0 : 3;
