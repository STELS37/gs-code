// Gate test for std/manifest_verify_wire.gs (mvw1_*).

import "std/manifest_verify_wire.gs"

/// Writes an ASCII byte sequence into buffer b at off using return value chaining.
fn mvg_put(b:int, off:int, c:int) -> int =
  let w = buf_set_byte(b, off, c) in off + 1;

/// Writes a valid 3-row 3-column TSV manifest starting at 5120; returns length.
fn mvg_write_valid(b:int) -> int =
  let p = 5120 in
  let p = mvg_put(b, p, 97) in
  let p = mvg_put(b, p, 9) in
  let p = mvg_put(b, p, 120) in
  let p = mvg_put(b, p, 9) in
  let p = mvg_put(b, p, 49) in
  let p = mvg_put(b, p, 10) in
  let p = mvg_put(b, p, 98) in
  let p = mvg_put(b, p, 9) in
  let p = mvg_put(b, p, 121) in
  let p = mvg_put(b, p, 9) in
  let p = mvg_put(b, p, 50) in
  let p = mvg_put(b, p, 10) in
  let p = mvg_put(b, p, 99) in
  let p = mvg_put(b, p, 9) in
  let p = mvg_put(b, p, 122) in
  let p = mvg_put(b, p, 9) in
  let p = mvg_put(b, p, 51) in
  let p = mvg_put(b, p, 10) in
  p - 5120;

/// Writes a 2-row TSV with duplicate column-0 ID "a"; returns length.
fn mvg_write_dup(b:int) -> int =
  let p = 5120 in
  let p = mvg_put(b, p, 97) in
  let p = mvg_put(b, p, 9) in
  let p = mvg_put(b, p, 120) in
  let p = mvg_put(b, p, 10) in
  let p = mvg_put(b, p, 97) in
  let p = mvg_put(b, p, 9) in
  let p = mvg_put(b, p, 121) in
  let p = mvg_put(b, p, 10) in
  p - 5120;

/// Writes a 1-row TSV with an invalid ID char ('!'); returns length.
fn mvg_write_badid(b:int) -> int =
  let p = 5120 in
  let p = mvg_put(b, p, 33) in
  let p = mvg_put(b, p, 9) in
  let p = mvg_put(b, p, 120) in
  let p = mvg_put(b, p, 10) in
  p - 5120;

/// Writes a 1-row TSV with CR control byte; returns length.
fn mvg_write_cr(b:int) -> int =
  let p = 5120 in
  let p = mvg_put(b, p, 97) in
  let p = mvg_put(b, p, 9) in
  let p = mvg_put(b, p, 120) in
  let p = mvg_put(b, p, 13) in
  let p = mvg_put(b, p, 10) in
  p - 5120;

/// Writes a 1-row TSV missing its trailing LF; returns length.
fn mvg_write_nolf(b:int) -> int =
  let p = 5120 in
  let p = mvg_put(b, p, 97) in
  let p = mvg_put(b, p, 9) in
  let p = mvg_put(b, p, 120) in
  p - 5120;

/// Runs all 8 deterministic checks for mvw1_verify_tsv and returns 0 on pass.
effect(mmap) fn main() -> int =
  let b = sys_mmap_rw(16384) in
  b <= 0 ? 90 :
  let lv = mvg_write_valid(b) in
  let r0 = mvw1_verify_tsv(b, 5120, lv, 3, 3) in
  let rc0 = mvw1_row_count(b) in
  let r_few = mvw1_verify_tsv(b, 5120, lv, 4, 4) in
  let r_many = mvw1_verify_tsv(b, 5120, lv, 2, 2) in
  let ld = mvg_write_dup(b) in
  let r_dup = mvw1_verify_tsv(b, 5120, ld, 2, 2) in
  let lb = mvg_write_badid(b) in
  let r_bid = mvw1_verify_tsv(b, 5120, lb, 2, 2) in
  let lc = mvg_write_cr(b) in
  let r_cr = mvw1_verify_tsv(b, 5120, lc, 2, 2) in
  let ln = mvg_write_nolf(b) in
  let r_nolf = mvw1_verify_tsv(b, 5120, ln, 2, 2) in
  let r_emp = mvw1_verify_tsv(b, 5120, 0, 2, 2) in
  r0 != 0 ? 11 :
  (rc0 != 3 ? 12 :
  (r_few != 3 ? 13 :
  (r_many != 3 ? 14 :
  (r_dup != 5 ? 15 :
  (r_bid != 4 ? 16 :
  (r_cr != 2 ? 17 :
  (r_nolf != 7 ? 18 :
  (r_emp != 8 ? 19 : 0))))))));
