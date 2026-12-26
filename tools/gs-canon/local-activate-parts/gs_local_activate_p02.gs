fn s_st_iv2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 100, 101, 109) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 50) in
  pool_end(p);

effect(mmap)
fn s_st_iv3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 100, 101, 109) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 51) in
  pool_end(p);

effect(mmap)
fn s_st_rbb(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 100, 101, 109) in
  let p = bp_put4(p, 45, 114, 98, 45) in
  let p = bp_put(p, 98) in
  let p = bp_put(p, 97) in
  let p = bp_put(p, 100) in
  pool_end(p);

effect(mmap)
fn s_st_rb1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 100, 101, 109) in
  let p = bp_put4(p, 45, 114, 98, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 49) in
  pool_end(p);

effect(mmap)
fn s_st_n1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 116, 111, 111, 108) in
  let p = bp_put4(p, 95, 118, 49, 46) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 104) in
  pool_end(p);

effect(mmap)
fn s_st_n2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 116, 111, 111, 108) in
  let p = bp_put4(p, 95, 118, 50, 46) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 104) in
  pool_end(p);

effect(mmap)
fn s_st_n3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 116, 111, 111, 108) in
  let p = bp_put4(p, 95, 118, 51, 95) in
  let p = bp_put4(p, 98, 97, 100, 46) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 104) in
  pool_end(p);

effect(mmap)
fn s_st_p1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 115, 104, 97, 50) in
  let p = bp_put4(p, 53, 54, 58, 112) in
  let p = bp_put4(p, 114, 111, 111, 102) in
  let p = bp_put(p, 49) in
  pool_end(p);

effect(mmap)
fn s_st_p2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 115, 104, 97, 50) in
  let p = bp_put4(p, 53, 54, 58, 112) in
  let p = bp_put4(p, 114, 111, 111, 102) in
  let p = bp_put(p, 50) in
  pool_end(p);

effect(mmap)
fn s_st_p3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 115, 104, 97, 50) in
  let p = bp_put4(p, 53, 54, 58, 112) in
  let p = bp_put4(p, 114, 111, 111, 102) in
  let p = bp_put(p, 51) in
  pool_end(p);

effect(mmap)
fn s_st_g1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 103, 105, 116, 58) in
  let p = bp_put4(p, 116, 101, 115, 116) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 49) in
  pool_end(p);

effect(mmap)
fn s_st_g2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 103, 105, 116, 58) in
  let p = bp_put4(p, 116, 101, 115, 116) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 50) in
  pool_end(p);

effect(mmap)
fn s_st_g3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 103, 105, 116, 58) in
  let p = bp_put4(p, 116, 101, 115, 116) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 51) in
  pool_end(p);

// Emit JSON receipt into st + 70000, returns length
effect(mmap)
fn emit_receipt_activate(st:int, final_state:int, consumer:int, active_link:int, source_ref:int, proof_digest:int, idem_key:int, replay:int, staged_art:int, src_art:int, art_sha:int, prev_target:int, prev_ver:int, new_ver:int, active_after:int, rolled_back:int, confirm_rc:int, dry_run:int) -> int =
  let b = bp_set(st, st + 70000, 0) in
  let b = bp_put4(b, 123, 10, 32, 32) in
  let b = bp_put4(b, 34, 115, 99, 104) in
  let b = bp_put4(b, 101, 109, 97, 34) in
  let b = bp_put4(b, 58, 32, 34, 103) in
  let b = bp_put4(b, 115, 45, 108, 111) in
  let b = bp_put4(b, 99, 97, 108, 45) in
  let b = bp_put4(b, 97, 99, 116, 105) in
  let b = bp_put4(b, 118, 97, 116, 105) in
  let b = bp_put4(b, 111, 110, 45, 114) in
  let b = bp_put4(b, 101, 99, 101, 105) in
  let b = bp_put4(b, 112, 116, 47, 118) in
  let b = bp_put4(b, 50, 34, 44, 10) in
  let b = bp_put4(b, 32, 32, 34, 111) in
  let b = bp_put4(b, 112, 101, 114, 97) in
  let b = bp_put4(b, 116, 105, 111, 110) in
  let b = bp_put4(b, 34, 58, 32, 34) in
  let b = bp_put4(b, 97, 99, 116, 105) in
  let b = bp_put4(b, 118, 97, 116, 101) in
  let b = bp_put4(b, 34, 44, 10, 32) in
  let b = bp_put4(b, 32, 34, 115, 116) in
  let b = bp_put4(b, 97, 116, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, final_state) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 100, 114, 121) in
  let b = bp_put4(b, 95, 114, 117, 110) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_bool(b, dry_run) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 100, 101) in
  let b = bp_put4(b, 109, 112, 111, 116) in
  let b = bp_put4(b, 101, 110, 99, 121) in
  let b = bp_put4(b, 95, 107, 101, 121) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, idem_key) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 100, 101) in
  let b = bp_put4(b, 109, 112, 111, 116) in
  let b = bp_put4(b, 101, 110, 116, 95) in
  let b = bp_put4(b, 114, 101, 112, 108) in
  let b = bp_put4(b, 97, 121, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_bool(b, replay) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 99, 111, 110) in
  let b = bp_put4(b, 115, 117, 109, 101) in
  let b = bp_put4(b, 114, 34, 58, 32) in
  let b = bp_put_jstr(b, consumer) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 108, 105, 110) in
  let b = bp_put4(b, 107, 95, 112, 97) in
  let b = bp_put4(b, 116, 104, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, active_link) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 115, 111, 117) in
  let b = bp_put4(b, 114, 99, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, source_ref) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 111) in
  let b = bp_put4(b, 111, 102, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, proof_digest) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 97, 114, 116) in
  let b = bp_put4(b, 105, 102, 97, 99) in
  let b = bp_put4(b, 116, 34, 58, 32) in
  let b = bp_put4(b, 123, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 112) in
  let b = bp_put4(b, 97, 116, 104, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, staged_art) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 111, 117, 114, 99) in
  let b = bp_put4(b, 101, 95, 112, 97) in
  let b = bp_put4(b, 116, 104, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, src_art) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 104, 97, 50, 53) in
  let b = bp_put4(b, 54, 34, 58, 32) in
  let b = bp_put_jstr(b, art_sha) in
  let b = bp_put4(b, 10, 32, 32, 125) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 101) in
  let b = bp_put4(b, 118, 95, 116, 97) in
  let b = bp_put4(b, 114, 103, 101, 116) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr_or_null(b, prev_target) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 101) in
  let b = bp_put4(b, 118, 95, 118, 101) in
  let b = bp_put4(b, 114, 115, 105, 111) in
  let b = bp_put4(b, 110, 34, 58, 32) in
  let b = bp_put_jstr(b, prev_ver) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 110, 101, 119) in
  let b = bp_put4(b, 95, 118, 101, 114) in
  let b = bp_put4(b, 115, 105, 111, 110) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, new_ver) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 97, 99, 116) in
  let b = bp_put4(b, 105, 118, 101, 95) in
  let b = bp_put4(b, 116, 97, 114, 103) in
  let b = bp_put4(b, 101, 116, 95, 97) in
  let b = bp_put4(b, 102, 116, 101, 114) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr_or_null(b, active_after) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 114, 111, 108) in
  let b = bp_put4(b, 108, 101, 100, 95) in
  let b = bp_put4(b, 98, 97, 99, 107) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_bool(b, rolled_back) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 110, 100) in
  let b = bp_put4(b, 101, 112, 101, 110) in
  let b = bp_put4(b, 100, 101, 110, 116) in
  let b = bp_put4(b, 95, 99, 111, 110) in
  let b = bp_put4(b, 102, 105, 114, 109) in
  let b = bp_put4(b, 105, 110, 103, 95) in
  let b = bp_put4(b, 114, 101, 113, 117) in
  let b = bp_put4(b, 101, 115, 116, 34) in
  let b = bp_put4(b, 58, 32, 123, 10) in
  let b = bp_put4(b, 32, 32, 32, 32) in
  let b = bp_put4(b, 34, 114, 101, 116) in
  let b = bp_put4(b, 117, 114, 110, 99) in
  let b = bp_put4(b, 111, 100, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_int(b, confirm_rc) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 116, 100, 111, 117) in
  let b = bp_put4(b, 116, 34, 58, 32) in
  let b = bp_put_jstr(b, st + 4096) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 116, 100, 101, 114) in
  let b = bp_put4(b, 114, 34, 58, 32) in
  let b = bp_put_jstr(b, st + 140000) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 111) in
  let b = bp_put4(b, 107, 34, 58, 32) in
  let b = bp_put_bool(b, confirm_rc == 0 ? 1 : 0) in
  let b = bp_put4(b, 10, 32, 32, 125) in
  let b = bp_put(b, 10) in
  let b = bp_put(b, 125) in
  let b = bp_put(b, 10) in
  sget(b, 2);

effect(mmap)
fn emit_receipt_rollback(st:int, final_state:int, consumer:int, active_link:int, source_ref:int, proof_digest:int, idem_key:int, replay:int, from_key:int, prev_target:int, prev_ver:int, restore_target:int, restore_ver:int, confirm_rc:int) -> int =
  let b = bp_set(st, st + 70000, 0) in
  let b = bp_put4(b, 123, 10, 32, 32) in
  let b = bp_put4(b, 34, 115, 99, 104) in
  let b = bp_put4(b, 101, 109, 97, 34) in
  let b = bp_put4(b, 58, 32, 34, 103) in
  let b = bp_put4(b, 115, 45, 108, 111) in
  let b = bp_put4(b, 99, 97, 108, 45) in
  let b = bp_put4(b, 97, 99, 116, 105) in
  let b = bp_put4(b, 118, 97, 116, 105) in
  let b = bp_put4(b, 111, 110, 45, 114) in
  let b = bp_put4(b, 101, 99, 101, 105) in
  let b = bp_put4(b, 112, 116, 47, 118) in
  let b = bp_put4(b, 50, 34, 44, 10) in
  let b = bp_put4(b, 32, 32, 34, 111) in
  let b = bp_put4(b, 112, 101, 114, 97) in
  let b = bp_put4(b, 116, 105, 111, 110) in
  let b = bp_put4(b, 34, 58, 32, 34) in
  let b = bp_put4(b, 114, 111, 108, 108) in
  let b = bp_put4(b, 98, 97, 99, 107) in
  let b = bp_put4(b, 34, 44, 10, 32) in
  let b = bp_put4(b, 32, 34, 115, 116) in
  let b = bp_put4(b, 97, 116, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, final_state) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 100, 101) in
  let b = bp_put4(b, 109, 112, 111, 116) in
  let b = bp_put4(b, 101, 110, 99, 121) in
  let b = bp_put4(b, 95, 107, 101, 121) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, idem_key) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 100, 101) in
  let b = bp_put4(b, 109, 112, 111, 116) in
  let b = bp_put4(b, 101, 110, 116, 95) in
  let b = bp_put4(b, 114, 101, 112, 108) in
  let b = bp_put4(b, 97, 121, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_bool(b, replay) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 99, 111, 110) in
  let b = bp_put4(b, 115, 117, 109, 101) in
  let b = bp_put4(b, 114, 34, 58, 32) in
  let b = bp_put_jstr(b, consumer) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 108, 105, 110) in
  let b = bp_put4(b, 107, 95, 112, 97) in
  let b = bp_put4(b, 116, 104, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, active_link) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 115, 111, 117) in
  let b = bp_put4(b, 114, 99, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, source_ref) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 111) in
  let b = bp_put4(b, 111, 102, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, proof_digest) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 114, 111, 108) in
  let b = bp_put4(b, 108, 98, 97, 99) in
  let b = bp_put4(b, 107, 95, 111, 102) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, from_key) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 101) in
  let b = bp_put4(b, 118, 95, 116, 97) in
  let b = bp_put4(b, 114, 103, 101, 116) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr_or_null(b, prev_target) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 101) in
  let b = bp_put4(b, 118, 95, 118, 101) in
  let b = bp_put4(b, 114, 115, 105, 111) in
  let b = bp_put4(b, 110, 34, 58, 32) in
  let b = bp_put_jstr(b, prev_ver) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 110, 101, 119) in
  let b = bp_put4(b, 95, 118, 101, 114) in
  let b = bp_put4(b, 115, 105, 111, 110) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, restore_ver) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 97, 99, 116) in
  let b = bp_put4(b, 105, 118, 101, 95) in
  let b = bp_put4(b, 116, 97, 114, 103) in
  let b = bp_put4(b, 101, 116, 95, 97) in
  let b = bp_put4(b, 102, 116, 101, 114) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr_or_null(b, restore_target) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 110, 100) in
  let b = bp_put4(b, 101, 112, 101, 110) in
  let b = bp_put4(b, 100, 101, 110, 116) in
  let b = bp_put4(b, 95, 99, 111, 110) in
  let b = bp_put4(b, 102, 105, 114, 109) in
  let b = bp_put4(b, 105, 110, 103, 95) in
  let b = bp_put4(b, 114, 101, 113, 117) in
  let b = bp_put4(b, 101, 115, 116, 34) in
  let b = bp_put4(b, 58, 32, 123, 10) in
  let b = bp_put4(b, 32, 32, 32, 32) in
  let b = bp_put4(b, 34, 114, 101, 116) in
  let b = bp_put4(b, 117, 114, 110, 99) in
  let b = bp_put4(b, 111, 100, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_int(b, confirm_rc) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 116, 100, 111, 117) in
  let b = bp_put4(b, 116, 34, 58, 32) in
  let b = bp_put_jstr(b, st + 4096) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 116, 100, 101, 114) in
  let b = bp_put4(b, 114, 34, 58, 32) in
  let b = bp_put_jstr(b, st + 140000) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 111) in
  let b = bp_put4(b, 107, 34, 58, 32) in
  let b = bp_put_bool(b, confirm_rc == 0 ? 1 : 0) in
  let b = bp_put4(b, 10, 32, 32, 125) in
  let b = bp_put(b, 10) in
  let b = bp_put(b, 125) in
  let b = bp_put(b, 10) in
  sget(b, 2);

// Patch "idempotent_replay": false -> true in st + 70000 buffer (returns new len)
effect(mmap)
fn mark_replay_json(st:int, len:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 105, 100, 101) in
  let p = bp_put4(p, 109, 112, 111, 116) in
  let p = bp_put4(p, 101, 110, 116, 95) in
  let p = bp_put4(p, 114, 101, 112, 108) in
  let p = bp_put4(p, 97, 121, 34, 58) in
  let p = bp_put4(p, 32, 102, 97, 108) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 101) in
  let key = pool_end(p) in
  let pos = buf_find(st, st + 70000, len, key) in
  pos < 0 ? len :
  let klen = 26 in
  let b = bp_set(st, st + 210000, 0) in
  let b = bp_put_n(b, st + 70000, pos) in
  let b = bp_put4(b, 34, 105, 100, 101) in
  let b = bp_put4(b, 109, 112, 111, 116) in
  let b = bp_put4(b, 101, 110, 116, 95) in
  let b = bp_put4(b, 114, 101, 112, 108) in
  let b = bp_put4(b, 97, 121, 34, 58) in
  let b = bp_put4(b, 32, 116, 114, 117) in
  let b = bp_put(b, 101) in
  let b = bp_put_n(b, st + 70000 + pos + klen, len - pos - klen) in
  let nlen = sget(b, 2) in
  let cp = bp_put_n(bp_set(st, st + 70000, 0), st + 210000, nlen) in
  nlen + (cp & 0);

// Build receipt path <state_dir>/receipts/<key>.json
effect(mmap)
fn make_receipt_path(st:int, state_dir:int, key:int) -> int =
  let rdir = path_join(st, state_dir, s_receipts(st)) in
  let p = pool_begin(st) in
  let p = bp_put_cstr(p, key) in
  let p = bp_put4(p, 46, 106, 115, 111) in
  let p = bp_put(p, 110) in
  path_join(st, rdir, pool_end(p));

// Default link path <state_dir>/current-<consumer>
effect(mmap)
fn default_link_path(st:int, state_dir:int, consumer:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 99, 117, 114, 114) in
  let p = bp_put4(p, 101, 110, 116, 45) in
  let p = bp_put_cstr(p, consumer) in
  path_join(st, state_dir, pool_end(p));

// Core activate (returns 0=Confirmed/replay/dryrun, 1=ROLLBACK, 2=missing art, 3=io)
effect(openat, read, write, close, mkdir, symlink, readlink, rename, fsync, flock, fchmod, unlink, dup2, fork, execve, wait4, getpid, mmap)
fn do_activate(st:int, state_dir:int, consumer:int, art_path:int, new_ver:int, src_ref:int, proof_d:int, idem_key:int, link_arg:int, dry_run:int, from_cli:int, arr_ptr:int, cnt:int) -> int =
  let mk0 = dry_run == 0 ? mkdir_p(st, state_dir) : 0 in
  let lfd = dry_run == 0 ? lock_open(st + (mk0 & 0), state_dir) : 0 in
  (dry_run == 0 && lfd < 0) ? (let w = write_err(st, s_err_io(st)) in 3 + ((mk0 + w) & 0)) :
  let rdir = path_join(st, state_dir, s_receipts(st)) in
  let rpath = make_receipt_path(st, state_dir, idem_key) in
  let rn = dry_run == 0 ? read_file_nf(rpath, st + 70000, 65500) : (0 - 1) in
  rn > 0 ? (
    let nlen = mark_replay_json(st, rn) in
    let u = lock_close(lfd) in
    let w = write_out(st + 70000, nlen) in
    0 + ((u + w) & 0)
  ) :
  file_exists_nf(art_path) == 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_art(st)) in
    2 + ((u + w) & 0)
  ) :
  let art_sha = sha256_file_pool(st, art_path) in
  art_sha == 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_io(st)) in
    3 + ((u + w) & 0)
  ) :
  let vbase = path_join(st, path_join(st, state_dir, s_versions(st)), consumer) in
  let sdir = path_join(st, vbase, new_ver) in
  let staged = path_join(st, sdir, basename_ptr(st, art_path)) in
  let active_link = link_arg != 0 ? link_arg : default_link_path(st, state_dir, consumer) in
  let prev_t = readlink_pool(st, active_link) in
  let prev_v = infer_version(st, prev_t) in
  dry_run != 0 ? (
    let z0 = wr_b(st + 4096, 0, 0) in
    let z1 = wr_b(st + 140000, 0, 0) in
    let jlen = emit_receipt_activate(st + ((z0 + z1) & 0), s_st_conf(st), consumer, active_link, src_ref, proof_d, idem_key, 0, staged, art_path, art_sha, prev_t, prev_v, new_ver, staged, 0, 0, 1) in
    let u = lock_close(lfd) in
    let w = write_out(st + 70000, jlen) in
    0 + ((u + w) & 0)
  ) :
  let m1 = mkdir_p(st, rdir) in
  let m2 = mkdir_p(st + (m1 & 0), sdir) in
  let cp = copy_file_atomic(st + ((m1 + m2) & 0), art_path, staged) in
  cp < 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_io(st)) in
    3 + ((m1 + m2 + u + w) & 0)
  ) :
  let sw = atomic_symlink_switch(st, active_link, staged) in
  sw < 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_io(st)) in
    3 + ((m1 + m2 + u + w) & 0)
  ) :
  let crc = run_confirm(st, active_link, new_ver, from_cli, arr_ptr, cnt) in
  let rb_flag = crc == 0 ? 0 : (
    prev_t != 0 ? (let sr = atomic_symlink_switch(st, active_link, prev_t) in 1 + (sr & 0)) :
    (let ul = sys_unlink(active_link) in 1 + (ul & 0))
  ) in
  let fstate = crc == 0 ? s_st_conf(st) : s_st_rb(st) in
  let after_t = readlink_pool(st, active_link) in
  let jlen = emit_receipt_activate(st, fstate, consumer, active_link, src_ref, proof_d, idem_key, 0, staged, art_path, art_sha, prev_t, prev_v, new_ver, after_t, rb_flag, crc, 0) in
  let wr = atomic_write_buf(st, rpath, st + 70000, jlen) in
  let u = lock_close(lfd) in
  let w = write_out(st + 70000, jlen) in
  (wr < 0 ? 3 : crc == 0 ? 0 : 1) + ((u + w) & 0);

// Core rollback (returns 0=RolledBackConfirmed/replay, 1=RollbackConfirmFailed, 2=missing src/no prev_target, 3=io)
effect(openat, read, write, close, mkdir, symlink, readlink, rename, fsync, flock, unlink, dup2, fork, execve, wait4, getpid, mmap)
fn do_rollback(st:int, state_dir:int, consumer:int, from_key:int, idem_key:int, src_ref:int, proof_d:int, link_arg:int, from_cli:int, arr_ptr:int, cnt:int) -> int =
  let mk0 = mkdir_p(st, state_dir) in
  let lfd = lock_open(st + (mk0 & 0), state_dir) in
  lfd < 0 ? (let w = write_err(st, s_err_io(st)) in 3 + ((mk0 + w) & 0)) :
  let rpath = make_receipt_path(st, state_dir, idem_key) in
  let rn = read_file_nf(rpath, st + 70000, 65500) in
  rn > 0 ? (
    let nlen = mark_replay_json(st, rn) in
    let u = lock_close(lfd) in
    let w = write_out(st + 70000, nlen) in
    0 + ((u + w) & 0)
  ) :
  let spath = make_receipt_path(st, state_dir, from_key) in
  let sn = read_file_nf(spath, st + 360000, 65500) in
  sn <= 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_srcrec(st)) in
    2 + ((u + w) & 0)
  ) :
  let restore_t = json_get_str(st, st + 360000, sn, s_k_prev_t(st)) in
  restore_t == 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_noprev(st)) in
    2 + ((u + w) & 0)
  ) :
  let restore_v_raw = json_get_str(st, st + 360000, sn, s_k_prev_v(st)) in
  let restore_v = restore_v_raw != 0 ? restore_v_raw : infer_version(st, restore_t) in
  let rec_link = json_get_str(st, st + 360000, sn, s_k_link(st)) in
  let active_link = link_arg != 0 ? link_arg : (rec_link != 0 ? rec_link : default_link_path(st, state_dir, consumer)) in
  let cur_t = readlink_pool(st, active_link) in
  let cur_v = infer_version(st, cur_t) in
  let sw = atomic_symlink_switch(st, active_link, restore_t) in
  sw < 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_io(st)) in
    3 + ((u + w) & 0)
  ) :
  let crc = run_confirm(st, active_link, restore_v, from_cli, arr_ptr, cnt) in
  let fstate = crc == 0 ? s_st_rbc(st) : s_st_rbf(st) in
  let jlen = emit_receipt_rollback(st, fstate, consumer, active_link, src_ref, proof_d, idem_key, 0, from_key, cur_t, cur_v, restore_t, restore_v, crc) in
  let wr = atomic_write_buf(st, rpath, st + 70000, jlen) in
  let u = lock_close(lfd) in
  let w = write_out(st + 70000, jlen) in
  (wr < 0 ? 3 : crc == 0 ? 0 : 1) + ((u + w) & 0);

effect(mmap)
fn s_chk_v2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 115, 99, 104) in
  let p = bp_put4(p, 101, 109, 97, 34) in
  let p = bp_put4(p, 58, 32, 34, 103) in
  let p = bp_put4(p, 115, 45, 108, 111) in
  let p = bp_put4(p, 99, 97, 108, 45) in
  let p = bp_put4(p, 97, 99, 116, 105) in
  let p = bp_put4(p, 118, 97, 116, 105) in
  let p = bp_put4(p, 111, 110, 45, 114) in
  let p = bp_put4(p, 101, 99, 101, 105) in
  let p = bp_put4(p, 112, 116, 47, 118) in
  let p = bp_put(p, 50) in
  let p = bp_put(p, 34) in
  pool_end(p);
effect(mmap)
fn s_chk_conf(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 115, 116, 97) in
  let p = bp_put4(p, 116, 101, 34, 58) in
  let p = bp_put4(p, 32, 34, 67, 111) in
  let p = bp_put4(p, 110, 102, 105, 114) in
  let p = bp_put4(p, 109, 101, 100, 34) in
  pool_end(p);
effect(mmap)
fn s_chk_pnone(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 112, 114, 101) in
  let p = bp_put4(p, 118, 95, 118, 101) in
  let p = bp_put4(p, 114, 115, 105, 111) in
  let p = bp_put4(p, 110, 34, 58, 32) in
  let p = bp_put4(p, 34, 110, 111, 110) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 34) in
  pool_end(p);
effect(mmap)
fn s_chk_rep_t(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 105, 100, 101) in
  let p = bp_put4(p, 109, 112, 111, 116) in
  let p = bp_put4(p, 101, 110, 116, 95) in
  let p = bp_put4(p, 114, 101, 112, 108) in
  let p = bp_put4(p, 97, 121, 34, 58) in
  let p = bp_put4(p, 32, 116, 114, 117) in
  let p = bp_put(p, 101) in
  pool_end(p);
effect(mmap)
fn s_chk_rbc(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 115, 116, 97) in
  let p = bp_put4(p, 116, 101, 34, 58) in
  let p = bp_put4(p, 32, 34, 82, 111) in
  let p = bp_put4(p, 108, 108, 101, 100) in
  let p = bp_put4(p, 66, 97, 99, 107) in
  let p = bp_put4(p, 67, 111, 110, 102) in
  let p = bp_put4(p, 105, 114, 109, 101) in
  let p = bp_put(p, 100) in
  let p = bp_put(p, 34) in
  pool_end(p);
effect(mmap)
fn s_chk_nv1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 110, 101, 119) in
  let p = bp_put4(p, 95, 118, 101, 114) in
  let p = bp_put4(p, 115, 105, 111, 110) in
  let p = bp_put4(p, 34, 58, 32, 34) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 49) in
  let p = bp_put(p, 34) in
  pool_end(p);
effect(mmap)
fn s_chk_rb(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 115, 116, 97) in
  let p = bp_put4(p, 116, 101, 34, 58) in
  let p = bp_put4(p, 32, 34, 82, 79) in
  let p = bp_put4(p, 76, 76, 66, 65) in
  let p = bp_put(p, 67) in
  let p = bp_put(p, 75) in
  let p = bp_put(p, 34) in
  pool_end(p);
effect(mmap)
fn s_chk_rbt(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 114, 111, 108) in
  let p = bp_put4(p, 108, 101, 100, 95) in
  let p = bp_put4(p, 98, 97, 99, 107) in
  let p = bp_put4(p, 34, 58, 32, 116) in
  let p = bp_put(p, 114) in
  let p = bp_put(p, 117) in
  let p = bp_put(p, 101) in
  pool_end(p);
effect(mmap)
fn s_chk_okf(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 111, 107, 34) in
  let p = bp_put4(p, 58, 32, 102, 97) in
  let p = bp_put(p, 108) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 101) in
  pool_end(p);
effect(mmap)
fn st_has(st:int, needle:int) -> int = buf_find(st, st + 70000, 4096, needle) >= 0 ? 1 : 0;
effect(openat, read, write, close, mmap)
fn st_eq_v1(st:int, link:int) -> int =
  let t = readlink_pool(st, link) in
  t == 0 ? 0 : cstr_eq(st, infer_version(st, t), s_st_t1(st));

// Quiet wrapper for --self-test (suppresses receipt stdout)
effect(mmap, openat, read, write, close)
fn st_write_file(st:int, path:int, data:int) -> int =
  let len = cstr_len(st, data) in
  let fd = sys_openat(0 - 100, path, 577, 493) in
  fd < 0 ? (0 - 1) :
  let w = sys_write(fd, data, len) in
  let cl = sys_close(fd) in
  w == len ? (0 + (cl & 0)) : (0 - 1);

// Emit minimal static zero-libc x86_64 ELF64 test stub (no /bin/sh for strict seccomp-BPF)
// kind=1: writes "v1\n" to fd=1, exits 0 (159 B)
// kind=2: writes "v2\n" to fd=1, exits 0 (159 B)
// kind=3: writes "broken\n" to fd=2, exits 7 (163 B)
effect(mmap, openat, write, close)
fn st_write_stub_elf(st:int, path:int, kind:int) -> int =
  let o = 410000 in
  let sz = kind == 3 ? 163 : 159 in
  let u0 = wr_u64_le(st, o + 0, 282584257676671) in
  let u1 = wr_u64_le(st, o + 8, 0) in
  let u2 = wr_u64_le(st, o + 16, 4299030530) in
  let u3 = wr_u64_le(st, o + 24, 4194424) in
  let u4 = wr_u64_le(st, o + 32, 64) in
  let u5 = wr_u64_le(st, o + 40, 0) in
  let u6 = wr_u64_le(st, o + 48, 15762873573703680) in
  let u7 = wr_u64_le(st, o + 56, 1) in
  let u8 = wr_u64_le(st, o + 64, 21474836481) in
  let u9 = wr_u64_le(st, o + 72, 0) in
  let u10 = wr_u64_le(st, o + 80, 4194304) in
  let u11 = wr_u64_le(st, o + 88, 4194304) in
  let u12 = wr_u64_le(st, o + 96, sz) in
  let u13 = wr_u64_le(st, o + 104, sz) in
  let u14 = wr_u64_le(st, o + 112, 4096) in
  let u15 = wr_u64_le(st, o + 120, kind == 3 ? 772956674326968 : 491481697616312) in
  let u16 = wr_u64_le(st, o + 128, 21120724500480) in
  let u17 = wr_u64_le(st, o + 136, kind == 3 ? 364510094840805888 : 364510094840543744) in
  let u18 = wr_u64_le(st, o + 144, kind == 3 ? 2180331557895352 : 210006720920760) in
  let u19 = wr_u64_le(st, o + 152, kind == 1 ? 2869132727877632 : (kind == 2 ? 2870232239505408 : 7741532049790402560)) in
  let u20 = wr_u64_le(st, o + 160, kind == 3 ? 683621 : 0) in
  let z = (u0+u1+u2+u3+u4+u5+u6+u7+u8+u9+u10+u11+u12+u13+u14+u15+u16+u17+u18+u19+u20) & 0 in
  let fd = sys_openat(0 - 100, path + z, 577, 493) in
  fd < 0 ? (0 - 1) :
  let w = sys_write(fd, st + o, sz) in
  let cl = sys_close(fd) in
  w == sz ? (0 + (cl & 0)) : (0 - 1);

effect(openat, read, write, close, mkdir, symlink, readlink, rename, fsync, flock, fchmod, unlink, dup2, fork, execve, wait4, getpid, mmap)
fn run_selftest(st:int) -> int =
  let pid0 = sys_getpid() in
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 116, 109, 112) in
  let p = bp_put4(p, 47, 103, 115, 95) in
  let p = bp_put4(p, 97, 99, 116, 95) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 116) in
  let p = bp_put(p, 95) in
  let root = pool_end(bp_put_int(p, pid0)) in
  let state = path_join(st, root, s_def_src(st)) in
  let bin_d = path_join(st, root, s_bin(st)) in
  let link = path_join(st, bin_d, s_def_cons(st)) in
  let a1 = path_join(st, root, s_st_n1(st)) in
  let a2 = path_join(st, root, s_st_n2(st)) in
  let a3 = path_join(st, root, s_st_n3(st)) in
  let m0 = mkdir_p(st, root) in
  let m1 = mkdir_p(st, bin_d) in
  let w1 = st_write_stub_elf(st, a1, 1) in
  let w2 = st_write_stub_elf(st, a2, 2) in
  let w3 = st_write_stub_elf(st, a3, 3) in
  (m0 < 0 || m1 < 0 || w1 < 0 || w2 < 0 || w3 < 0) ? 10 :
  // build cmd1: ["{ACTIVE}"] at st + 400000 (direct zero-libc ELF64 stub, no /bin/sh)
  let u0 = wr_u64_le(st, 400000, s_active_tok(st)) in
  let z = u0 & 0 in
  // 1. activate v1
  let r1 = do_activate(st + z, state, s_def_cons(st), a1, s_st_t1(st), s_st_g1(st), s_st_p1(st), s_st_iv1(st), link, 0, 0, st + 400000, 1) in
  (r1 != 0 || st_has(st, s_chk_v2(st)) == 0 || st_has(st, s_chk_conf(st)) == 0 || st_has(st, s_chk_pnone(st)) == 0) ? 11 :
  // 2. rollback on initial v1 must fail closed (rc=2)
  let rbad = do_rollback(st, state, s_def_cons(st), s_st_iv1(st), s_st_rbb(st), s_op_rb(st), s_op_rb(st), link, 0, st + 400000, 1) in
  rbad != 2 ? 12 :
  // 3. activate v2
  let r2 = do_activate(st, state, s_def_cons(st), a2, s_st_t2(st), s_st_g2(st), s_st_p2(st), s_st_iv2(st), link, 0, 0, st + 400000, 1) in
  (r2 != 0 || st_has(st, s_chk_conf(st)) == 0) ? 13 :
  // 4. replay idem-v2
  let r2p = do_activate(st, state, s_def_cons(st), a2, s_st_t2(st), s_st_g2(st), s_st_p2(st), s_st_iv2(st), link, 0, 0, st + 400000, 1) in
  (r2p != 0 || st_has(st, s_chk_rep_t(st)) == 0) ? 14 :
  // 5. explicit rollback v2 -> v1 with confirming probe + replay
  let rb1 = do_rollback(st, state, s_def_cons(st), s_st_iv2(st), s_st_rb1(st), s_op_rb(st), s_op_rb(st), link, 0, st + 400000, 1) in
  (rb1 != 0 || st_has(st, s_chk_v2(st)) == 0 || st_has(st, s_chk_rbc(st)) == 0 || st_has(st, s_chk_nv1(st)) == 0 || st_eq_v1(st, link) == 0) ? 15 :
  let rb1p = do_rollback(st, state, s_def_cons(st), s_st_iv2(st), s_st_rb1(st), s_op_rb(st), s_op_rb(st), link, 0, st + 400000, 1) in
  (rb1p != 0 || st_has(st, s_chk_rep_t(st)) == 0) ? 17 :
  // 6. activate failing v3 -> auto-rollback to v1 (rc=1)
  let r3 = do_activate(st, state, s_def_cons(st), a3, s_st_t3(st), s_st_g3(st), s_st_p3(st), s_st_iv3(st), link, 0, 0, st + 400000, 1) in
  (r3 != 1 || st_has(st, s_chk_rb(st)) == 0 || st_has(st, s_chk_rbt(st)) == 0 || st_has(st, s_chk_okf(st)) == 0 || st_eq_v1(st, link) == 0) ? 16 :
  let ok = write_out(s_st_pass(st), cstr_len(st, s_st_pass(st))) in
  0 + (ok & 0);

// CLI parser
effect(mmap)
fn parse_step(acc:int, i:int, st:int) -> int =
  sget(st, 32) > 0 ? acc :
  i >= sget(st, 20) ? acc :
  sget(st, 19) != 0 ? (let u = sset(st, 19, 0) in acc + (u & 0)) :
  let a = cli_argv_ptr(i + 1) in
  cstr_eq(st, a, s_f_selftest(st)) == 1 ? (let u = sset(st, 22, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_dryrun(st)) == 1 ? (let u = sset(st, 21, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_state(st)) == 1 ? (let u = sset(sset(st, 23, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_cons(st)) == 1 ? (let u = sset(sset(st, 24, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_link(st)) == 1 ? (let u = sset(sset(st, 25, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_art(st)) == 1 ? (let u = sset(sset(st, 26, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_ver(st)) == 1 ? (let u = sset(sset(st, 27, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_src(st)) == 1 ? (let u = sset(sset(st, 28, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_proof(st)) == 1 ? (let u = sset(sset(st, 29, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_idem(st)) == 1 ? (let u = sset(sset(st, 30, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_rbof(st)) == 1 ? (let u = sset(sset(st, 31, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_confirm(st)) == 1 ? (
    let cs0 = i + 2 in
    let cs = (cs0 < sget(st, 20) && cstr_eq(st, cli_argv_ptr(cs0), s_f_dashdash(st)) == 1) ? cs0 + 1 : cs0 in
    let cc = sget(st, 20) - cs in
    let u = sset(sset(st, 32, cs), 33, cc > 0 ? cc : 0) in
    acc + (u & 0)
  ) : acc;

effect(openat, read, write, close, mkdir, symlink, readlink, rename, fsync, flock, fchmod, unlink, dup2, fork, execve, wait4, getpid, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let st = sys_mmap_rw(1048576) in
  st <= 0 ? sys_exit(202) :
  let s0 = sset(sset(sset(sset(sset(st, 0, 0), 20, argc), 23, s_def_state(st)), 24, s_def_cons(st)), 28, s_def_src(st)) in
  let s0 = sset(s0, 29, s_def_proof(st)) in
  let rp = iterate(parse_step, argc > 1 ? argc - 1 : 0, 0, sset(s0, 19, 0)) in
  let s1 = s0 + (rp & 0) in
  sget(s1, 22) != 0 ? sys_exit(run_selftest(s1)) :
  let rbof = sget(s1, 31) in
  let idem = sget(s1, 30) in
  let cc = sget(s1, 33) in
  rbof != 0 ? (
    (idem == 0 || cc <= 0) ? (let w = write_err(s1, s_err_args(s1)) in sys_exit(2 + (w & 0))) :
    sys_exit(do_rollback(s1, sget(s1, 23), sget(s1, 24), rbof, idem, sget(s1, 28), sget(s1, 29), sget(s1, 25), 1, 0, cc))
  ) : (
    let art = sget(s1, 26) in
    let ver = sget(s1, 27) in
    let dr = sget(s1, 21) in
    (art == 0 || ver == 0 || idem == 0 || (dr == 0 && cc <= 0)) ? (let w = write_err(s1, s_err_args(s1)) in sys_exit(2 + (w & 0))) :
    sys_exit(do_activate(s1, sget(s1, 23), sget(s1, 24), art, ver, sget(s1, 28), sget(s1, 29), idem, sget(s1, 25), dr, 1, 0, cc))
  );
