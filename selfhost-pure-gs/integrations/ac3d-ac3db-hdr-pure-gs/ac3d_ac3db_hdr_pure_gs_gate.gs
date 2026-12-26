// ac3d_ac3db_hdr_pure_gs_gate.gs
// AC3D .AC "AC3Db" ASCII 3D model header, MATERIAL definitions & OBJECT/kids validator.
// Output header at s[0..4]: MAGIC=0x41433344 ("AC3D"), PASS, FAIL, TOTAL, ALL_OK.

fn b(s: ints, idx: int) -> int = ints_get(s, 1000 + idx, 0) & 255;

fn setb(s: ints, idx: int, v: int) -> ints = ints_set(s, 1000 + idx, v & 255);

fn lb(s: ints, idx: int) -> int = ints_get(s, 120 + idx, 0) & 255;

fn is_digit(c: int) -> int = (c >= 48 ? (c <= 57 ? 1 : 0) : 0);

fn is_ctrl_bad(c: int) -> int =
  c == 10 ? 0 :
  c == 13 ? 0 :
  (c < 32 ? 1 : (c >= 127 ? 1 : 0));

// Parse 1..6 digit unsigned decimal integer starting at line offset off.
// Returns value if valid, or -1 if empty / non-digit.
fn parse_uint(s: ints, off: int, llen: int) -> int =
  let rem = llen - off in
  let ok0 = (rem >= 1 ? is_digit(lb(s, off)) : 0) in
  let d0 = ok0 == 1 ? (lb(s, off) - 48) : 0 in
  let ok1 = (rem >= 2 ? is_digit(lb(s, off + 1)) : 0) in
  let v1 = ok1 == 1 ? (d0 * 10 + lb(s, off + 1) - 48) : d0 in
  let ok2 = (rem >= 3 ? (ok1 == 1 ? is_digit(lb(s, off + 2)) : 0) : 0) in
  let v2 = ok2 == 1 ? (v1 * 10 + lb(s, off + 2) - 48) : v1 in
  let bad1 = (rem >= 2 ? (ok1 == 0 ? 1 : 0) : 0) in
  let bad2 = (rem >= 3 ? (ok2 == 0 ? 1 : 0) : 0) in
  let bad3 = rem >= 4 ? 1 : 0 in
  (ok0 == 0 ? -1 : (bad1 == 1 ? -1 : (bad2 == 1 ? -1 : (bad3 == 1 ? -1 : v2))));

fn is_ac3db_line(s: ints, llen: int) -> int =
  llen != 5 ? 0 :
  lb(s, 0) != 65 ? 0 :
  lb(s, 1) != 67 ? 0 :
  lb(s, 2) != 51 ? 0 :
  lb(s, 3) != 68 ? 0 :
  lb(s, 4) != 98 ? 0 : 1;

fn starts_material(s: ints, llen: int) -> int =
  llen < 10 ? 0 :
  lb(s, 0) != 77 ? 0 :
  lb(s, 1) != 65 ? 0 :
  lb(s, 2) != 84 ? 0 :
  lb(s, 3) != 69 ? 0 :
  lb(s, 4) != 82 ? 0 :
  lb(s, 5) != 73 ? 0 :
  lb(s, 6) != 65 ? 0 :
  lb(s, 7) != 76 ? 0 :
  lb(s, 8) != 32 ? 0 : 1;

fn has_quoted_name(s: ints, off: int, llen: int) -> int =
  let q_open = (llen > off + 1 ? (lb(s, off) == 34 ? 1 : 0) : 0) in
  let q_close = (q_open == 1 ? (lb(s, off + 2) == 34 ? 1 : (lb(s, off + 3) == 34 ? 1 : (lb(s, llen - 1) == 34 ? 1 : 0))) : 0) in
  (q_open == 1 ? (q_close == 1 ? 1 : 0) : 0);

fn starts_object(s: ints, llen: int) -> int =
  llen < 7 ? 0 :
  lb(s, 0) != 79 ? 0 :
  lb(s, 1) != 66 ? 0 :
  lb(s, 2) != 74 ? 0 :
  lb(s, 3) != 69 ? 0 :
  lb(s, 4) != 67 ? 0 :
  lb(s, 5) != 84 ? 0 :
  lb(s, 6) != 32 ? 0 : 1;

fn is_obj_world(s: ints, llen: int) -> int =
  llen != 12 ? 0 :
  lb(s, 7) != 119 ? 0 : lb(s, 8) != 111 ? 0 : lb(s, 9) != 114 ? 0 : lb(s, 10) != 108 ? 0 : lb(s, 11) != 100 ? 0 : 1;

fn is_obj_poly(s: ints, llen: int) -> int =
  llen != 11 ? 0 :
  lb(s, 7) != 112 ? 0 : lb(s, 8) != 111 ? 0 : lb(s, 9) != 108 ? 0 : lb(s, 10) != 121 ? 0 : 1;

fn is_obj_group(s: ints, llen: int) -> int =
  llen != 12 ? 0 :
  lb(s, 7) != 103 ? 0 : lb(s, 8) != 114 ? 0 : lb(s, 9) != 111 ? 0 : lb(s, 10) != 117 ? 0 : lb(s, 11) != 112 ? 0 : 1;

fn is_obj_light(s: ints, llen: int) -> int =
  llen != 12 ? 0 :
  lb(s, 7) != 108 ? 0 : lb(s, 8) != 105 ? 0 : lb(s, 9) != 103 ? 0 : lb(s, 10) != 104 ? 0 : lb(s, 11) != 116 ? 0 : 1;

fn is_obj_type_ok(s: ints, llen: int) -> int =
  is_obj_world(s, llen) == 1 ? 1 :
  is_obj_poly(s, llen) == 1 ? 1 :
  is_obj_group(s, llen) == 1 ? 1 :
  is_obj_light(s, llen) == 1 ? 1 : 0;

fn starts_mat(s: ints, llen: int) -> int =
  llen < 5 ? 0 :
  lb(s, 0) != 109 ? 0 : lb(s, 1) != 97 ? 0 : lb(s, 2) != 116 ? 0 : lb(s, 3) != 32 ? 0 : 1;

fn starts_kids(s: ints, llen: int) -> int =
  llen < 6 ? 0 :
  lb(s, 0) != 107 ? 0 : lb(s, 1) != 105 ? 0 : lb(s, 2) != 100 ? 0 : lb(s, 3) != 115 ? 0 : lb(s, 4) != 32 ? 0 : 1;

fn starts_name(s: ints, llen: int) -> int =
  llen < 6 ? 0 :
  lb(s, 0) != 110 ? 0 : lb(s, 1) != 97 ? 0 : lb(s, 2) != 109 ? 0 : lb(s, 3) != 101 ? 0 : lb(s, 4) != 32 ? 0 : 1;

fn starts_numvert(s: ints, llen: int) -> int =
  llen < 9 ? 0 :
  lb(s, 0) != 110 ? 0 : lb(s, 1) != 117 ? 0 : lb(s, 2) != 109 ? 0 : lb(s, 3) != 118 ? 0 :
  lb(s, 4) != 101 ? 0 : lb(s, 5) != 114 ? 0 : lb(s, 6) != 116 ? 0 : lb(s, 7) != 32 ? 0 : 1;

fn starts_numsurf(s: ints, llen: int) -> int =
  llen < 9 ? 0 :
  lb(s, 0) != 110 ? 0 : lb(s, 1) != 117 ? 0 : lb(s, 2) != 109 ? 0 : lb(s, 3) != 115 ? 0 :
  lb(s, 4) != 117 ? 0 : lb(s, 5) != 114 ? 0 : lb(s, 6) != 102 ? 0 : lb(s, 7) != 32 ? 0 : 1;

fn starts_refs(s: ints, llen: int) -> int =
  llen < 6 ? 0 :
  lb(s, 0) != 114 ? 0 : lb(s, 1) != 101 ? 0 : lb(s, 2) != 102 ? 0 : lb(s, 3) != 115 ? 0 : lb(s, 4) != 32 ? 0 : 1;

// State slots:
//   s[20] = line_len
//   s[21] = line_idx
//   s[22] = mat_count
//   s[23] = obj_count
//   s[24] = pending_kids
//   s[25] = err
fn process_line(s: ints) -> ints =
  let llen = ints_get(s, 20, 0) in
  let lidx = ints_get(s, 21, 0) in
  let matc = ints_get(s, 22, 0) in
  let objc = ints_get(s, 23, 0) in
  let pkids = ints_get(s, 24, 0) in
  let err = ints_get(s, 25, 0) in
  let skip = (err != 0 ? 1 : (llen == 0 ? (lidx == 0 ? 0 : 1) : 0)) in
  let magic_bad = (skip == 0 ? (lidx == 0 ? (is_ac3db_line(s, llen) == 0 ? 1 : 0) : 0) : 0) in
  let is_mat_def = (skip == 0 ? (lidx > 0 ? starts_material(s, llen) : 0) : 0) in
  let mat_def_ok = is_mat_def == 1 ? has_quoted_name(s, 9, llen) : 0 in
  let is_obj = (skip == 0 ? (lidx > 0 ? starts_object(s, llen) : 0) : 0) in
  let obj_type_ok = is_obj == 1 ? is_obj_type_ok(s, llen) : 0 in
  let obj_kids_bad = (is_obj == 1 ? (obj_type_ok == 1 ? (objc > 0 ? (pkids <= 0 ? 1 : 0) : 0) : 0) : 0) in
  let is_mat_ref = (skip == 0 ? (lidx > 0 ? starts_mat(s, llen) : 0) : 0) in
  let mat_idx = is_mat_ref == 1 ? parse_uint(s, 4, llen) : 0 in
  let mat_ref_bad = (is_mat_ref == 1 ? (mat_idx < 0 ? 1 : (mat_idx >= matc ? 1 : 0)) : 0) in
  let is_kids = (skip == 0 ? (lidx > 0 ? starts_kids(s, llen) : 0) : 0) in
  let kids_v = is_kids == 1 ? parse_uint(s, 5, llen) : 0 in
  let kids_bad = (is_kids == 1 ? (kids_v < 0 ? 1 : 0) : 0) in
  let is_nv = (skip == 0 ? (lidx > 0 ? starts_numvert(s, llen) : 0) : 0) in
  let nv_bad = (is_nv == 1 ? (parse_uint(s, 8, llen) < 0 ? 1 : 0) : 0) in
  let is_ns = (skip == 0 ? (lidx > 0 ? starts_numsurf(s, llen) : 0) : 0) in
  let ns_bad = (is_ns == 1 ? (parse_uint(s, 8, llen) < 0 ? 1 : 0) : 0) in
  let is_rf = (skip == 0 ? (lidx > 0 ? starts_refs(s, llen) : 0) : 0) in
  let rf_bad = (is_rf == 1 ? (parse_uint(s, 5, llen) < 0 ? 1 : 0) : 0) in
  let is_nm = (skip == 0 ? (lidx > 0 ? starts_name(s, llen) : 0) : 0) in
  let nm_bad = (is_nm == 1 ? (has_quoted_name(s, 5, llen) == 0 ? 1 : 0) : 0) in
  let nerr =
    err != 0 ? err :
    magic_bad == 1 ? 3 :
    (is_mat_def == 1 ? (mat_def_ok == 0 ? 4 : 0) : 0) != 0 ? 4 :
    (is_obj == 1 ? (obj_type_ok == 0 ? 5 : 0) : 0) != 0 ? 5 :
    obj_kids_bad == 1 ? 7 :
    mat_ref_bad == 1 ? 6 :
    kids_bad == 1 ? 7 :
    nv_bad == 1 ? 6 :
    ns_bad == 1 ? 6 :
    rf_bad == 1 ? 6 :
    nm_bad == 1 ? 4 : 0 in
  let nmatc = (nerr == 0 ? (is_mat_def == 1 ? matc + 1 : matc) : matc) in
  let nobjc = (nerr == 0 ? (is_obj == 1 ? objc + 1 : objc) : objc) in
  let npkids =
    nerr != 0 ? pkids :
    is_obj == 1 ? (objc > 0 ? pkids - 1 : pkids) :
    is_kids == 1 ? pkids + kids_v : pkids in
  let nlidx = (skip == 0 ? lidx + 1 : lidx) in
  let s1 = ints_set(s, 20, 0) in
  let s2 = ints_set(s1, 21, nlidx) in
  let s3 = ints_set(s2, 22, nmatc) in
  let s4 = ints_set(s3, 23, nobjc) in
  let s5 = ints_set(s4, 24, npkids) in
  ints_set(s5, 25, nerr);

fn byte_step(s: ints, i: int, buf_len: int) -> ints =
  let err = ints_get(s, 25, 0) in
  let eof = (i == buf_len ? 1 : 0) in
  let active = (err == 0 ? (i <= buf_len ? 1 : 0) : 0) in
  let c = (active == 1 ? (eof == 1 ? 10 : b(s, i)) : 0) in
  let bad_c = (active == 1 ? (eof == 0 ? is_ctrl_bad(c) : 0) : 0) in
  let is_cr = (active == 1 ? (c == 13 ? 1 : 0) : 0) in
  let is_lf = (active == 1 ? (c == 10 ? 1 : 0) : 0) in
  let llen = ints_get(s, 20, 0) in
  let s1 = (bad_c == 1 ? ints_set(s, 25, 2) : s) in
  let s2 =
    (active == 1 ? (bad_c == 0 ? (is_cr == 0 ? (is_lf == 0 ?
      (llen < 60 ? ints_set(ints_set(s1, 120 + llen, c), 20, llen + 1) : s1)
      : s1) : s1) : s1) : s1) in
  let do_line = (active == 1 ? (bad_c == 0 ? (is_lf == 1 ? 1 : 0) : 0) : 0) in
  let llen2 = ints_get(s2, 20, 0) in
  (do_line == 1 ? ((eof == 0 || llen2 > 0) ? process_line(s2) : s2) : s2);

fn validate_ac3d(s: ints, buf_len: int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0) in
  let s1 = buf_len >= 5 ? iterate(byte_step, buf_len + 1, s0, buf_len) : s0 in
  let err = ints_get(s1, 25, 0) in
  let objc = ints_get(s1, 23, 0) in
  let pkids = ints_get(s1, 24, 0) in
  let rc =
    buf_len < 5 ? 1 :
    err != 0 ? err :
    objc == 0 ? 7 :
    pkids != 0 ? 7 : 0 in
  ints_set(s1, 10, rc);

// Builder helpers (write ASCII into s[1000+pos], track pos in s[30])
fn reset_b(s: ints) -> ints = ints_set(s, 30, 0);

fn ch(s: ints, c: int) -> ints =
  let p = ints_get(s, 30, 0) in
  ints_set(setb(s, p, c), 30, p + 1);

fn e_lf(s: ints) -> ints = ch(s, 10);
fn e_crlf(s: ints) -> ints = ch(ch(s, 13), 10);

fn e_magic(s: ints) -> ints = ch(ch(ch(ch(ch(s, 65), 67), 51), 68), 98); // AC3Db
fn e_hdr(s: ints) -> ints = e_lf(e_magic(s));

// MATERIAL "m"
fn e_mat(s: ints, c: int) -> ints =
  e_lf(ch(ch(ch(ch(ch(ch(ch(ch(ch(ch(ch(ch(s, 77), 65), 84), 69), 82), 73), 65), 76), 32), 34), c), 34));

// OBJECT world/poly/group/light
fn e_obj_pfx(s: ints) -> ints = ch(ch(ch(ch(ch(ch(ch(s, 79), 66), 74), 69), 67), 84), 32);
fn e_world(s: ints) -> ints = e_lf(ch(ch(ch(ch(ch(e_obj_pfx(s), 119), 111), 114), 108), 100));
fn e_poly(s: ints) -> ints = e_lf(ch(ch(ch(ch(e_obj_pfx(s), 112), 111), 108), 121));
fn e_group(s: ints) -> ints = e_lf(ch(ch(ch(ch(ch(e_obj_pfx(s), 103), 114), 111), 117), 112));
fn e_light(s: ints) -> ints = e_lf(ch(ch(ch(ch(ch(e_obj_pfx(s), 108), 105), 103), 104), 116));

// kids <d> (single digit 0..9)
fn e_kids(s: ints, d: int) -> ints = e_lf(ch(ch(ch(ch(ch(ch(s, 107), 105), 100), 115), 32), 48 + d));

// mat <d> (single digit 0..9)
fn e_mat_idx(s: ints, d: int) -> ints = e_lf(ch(ch(ch(ch(ch(s, 109), 97), 116), 32), 48 + d));

// name "x"
fn e_name(s: ints, c: int) -> ints = e_lf(ch(ch(ch(ch(ch(ch(ch(ch(s, 110), 97), 109), 101), 32), 34), c), 34));

// numvert <d> / numsurf <d> / refs <d>
fn e_numvert(s: ints, d: int) -> ints =
  e_lf(ch(ch(ch(ch(ch(ch(ch(ch(ch(s, 110), 117), 109), 118), 101), 114), 116), 32), 48 + d));
fn e_numsurf(s: ints, d: int) -> ints =
  e_lf(ch(ch(ch(ch(ch(ch(ch(ch(ch(s, 110), 117), 109), 115), 117), 114), 102), 32), 48 + d));
fn e_refs(s: ints, d: int) -> ints =
  e_lf(ch(ch(ch(ch(ch(ch(s, 114), 101), 102), 115), 32), 48 + d));

fn run_b(s: ints) -> ints = validate_ac3d(s, ints_get(s, 30, 0));

fn rec_vec(s: ints, idx: int, expected: int) -> ints =
  let got = ints_get(s, 10, -1) in
  let ok = got == expected ? 1 : 0 in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let t = ints_get(s, 3, 0) in
  let np = ok == 1 ? p + 1 : p in
  let nf = ok == 1 ? f : f + 1 in
  let s1 = ints_set(s, 1, np) in
  let s2 = ints_set(s1, 2, nf) in
  let s3 = ints_set(s2, 3, t + 1) in
  ints_set(s3, 300 + idx, ok);

fn main(s: ints) -> ints =
  let st = ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1094923076), 1, 0), 2, 0), 3, 0), 4, 0) in

  // 0: Minimal valid world with kids 0
  let st = rec_vec(run_b(e_kids(e_world(e_hdr(reset_b(st))), 0)), 0, 0) in
  // 1: Minimal valid world with CRLF on header
  let st = rec_vec(run_b(e_kids(e_world(e_crlf(e_magic(reset_b(st)))), 0)), 1, 0) in
  // 2: Valid with 1 MATERIAL + world + 1 poly child
  let st = rec_vec(run_b(e_kids(e_poly(e_kids(e_world(e_mat(e_hdr(reset_b(st)), 97)), 1)), 0)), 2, 0) in
  // 3: Valid with 2 MATERIALs + mat 0 + mat 1
  let st = rec_vec(run_b(e_kids(e_mat_idx(e_mat_idx(e_poly(e_kids(e_world(e_mat(e_mat(e_hdr(reset_b(st)), 97), 98)), 1)), 0), 1), 0)), 3, 0) in
  // 4: Valid group with 2 children (poly + light)
  let st = rec_vec(run_b(e_kids(e_light(e_kids(e_poly(e_kids(e_group(e_kids(e_world(e_hdr(reset_b(st))), 1)), 2)), 0)), 0)), 4, 0) in
  // 5: Valid poly with name, numvert, numsurf, refs
  let st = rec_vec(run_b(e_kids(e_refs(e_numsurf(e_numvert(e_name(e_poly(e_hdr(reset_b(st))), 120), 4), 1), 3), 0)), 5, 0) in
  // 6: Valid light with name
  let st = rec_vec(run_b(e_kids(e_name(e_light(e_hdr(reset_b(st))), 76), 0)), 6, 0) in
  // 7: Valid group with 0 kids
  let st = rec_vec(run_b(e_kids(e_group(e_hdr(reset_b(st))), 0)), 7, 0) in
  // 8: Valid with missing trailing LF on kids 0
  let st = rec_vec(run_b(ch(ch(ch(ch(ch(ch(e_world(e_hdr(reset_b(st))), 107), 105), 100), 115), 32), 48)), 8, 0) in
  // 9: Valid with blank line between header and world
  let st = rec_vec(run_b(e_kids(e_world(e_lf(e_hdr(reset_b(st)))), 0)), 9, 0) in
  // 10: Valid with 3 MATERIALs and mat 2
  let st = rec_vec(run_b(e_kids(e_mat_idx(e_poly(e_mat(e_mat(e_mat(e_hdr(reset_b(st)), 49), 50), 51)), 2), 0)), 10, 0) in
  // 11: Valid deep hierarchy (world->group->group->poly)
  let st = rec_vec(run_b(e_kids(e_poly(e_kids(e_group(e_kids(e_group(e_kids(e_world(e_hdr(reset_b(st))), 1)), 1)), 1)), 0)), 11, 0) in
  // 12: Valid sibling polys (world kids 3 -> 3 polys)
  let st = rec_vec(run_b(e_kids(e_poly(e_kids(e_poly(e_kids(e_poly(e_kids(e_world(e_hdr(reset_b(st))), 3)), 0)), 0)), 0)), 12, 0) in
  // 13: Valid poly with multi-digit numvert 12
  let st = rec_vec(run_b(e_kids(e_lf(ch(ch(ch(ch(ch(ch(ch(ch(ch(ch(e_poly(e_hdr(reset_b(st))), 110), 117), 109), 118), 101), 114), 116), 32), 49), 50)), 0)), 13, 0) in

  // 14..17: Truncated (len 0, 1, 3, 4)
  let st = rec_vec(validate_ac3d(reset_b(st), 0), 14, 1) in
  let st = rec_vec(validate_ac3d(ch(reset_b(st), 65), 1), 15, 1) in
  let st = rec_vec(validate_ac3d(ch(ch(ch(reset_b(st), 65), 67), 51), 3), 16, 1) in
  let st = rec_vec(validate_ac3d(ch(ch(ch(ch(reset_b(st), 65), 67), 51), 68), 4), 17, 1) in

  // 18..21: Control / non-ASCII bytes (NUL, TAB, ESC, DEL)
  let st = rec_vec(run_b(e_kids(e_world(ch(e_hdr(reset_b(st)), 0)), 0)), 18, 2) in
  let st = rec_vec(run_b(e_kids(e_world(ch(e_hdr(reset_b(st)), 9)), 0)), 19, 2) in
  let st = rec_vec(run_b(e_kids(e_world(ch(e_hdr(reset_b(st)), 27)), 0)), 20, 2) in
  let st = rec_vec(run_b(e_kids(e_world(ch(e_hdr(reset_b(st)), 127)), 0)), 21, 2) in

  // 22..25: Bad magic (AC3Dc, AC3Da, AC2Db, empty first line)
  let st = rec_vec(run_b(e_kids(e_world(e_lf(ch(ch(ch(ch(ch(reset_b(st), 65), 67), 51), 68), 99))), 0)), 22, 3) in
  let st = rec_vec(run_b(e_kids(e_world(e_lf(ch(ch(ch(ch(ch(reset_b(st), 65), 67), 51), 68), 97))), 0)), 23, 3) in
  let st = rec_vec(run_b(e_kids(e_world(e_lf(ch(ch(ch(ch(ch(reset_b(st), 65), 67), 50), 68), 98))), 0)), 24, 3) in
  let st = rec_vec(run_b(e_kids(e_world(e_lf(reset_b(st))), 0)), 25, 3) in

  // 26..28: Malformed MATERIAL (missing open quote, missing close quote, malformed name)
  let st = rec_vec(run_b(e_lf(ch(ch(ch(ch(ch(ch(ch(ch(ch(ch(e_hdr(reset_b(st)), 77), 65), 84), 69), 82), 73), 65), 76), 32), 97))), 26, 4) in
  let st = rec_vec(run_b(e_lf(ch(ch(ch(ch(ch(ch(ch(ch(ch(ch(ch(e_hdr(reset_b(st)), 77), 65), 84), 69), 82), 73), 65), 76), 32), 34), 97))), 27, 4) in
  let st = rec_vec(run_b(e_lf(ch(ch(ch(ch(ch(ch(ch(e_world(e_hdr(reset_b(st))), 110), 97), 109), 101), 32), 97), 98))), 28, 4) in

  // 29..32: Unknown OBJECT type (mesh, cube, box, worlds)
  let st = rec_vec(run_b(e_lf(ch(ch(ch(ch(e_obj_pfx(e_hdr(reset_b(st))), 109), 101), 115), 104))), 29, 5) in
  let st = rec_vec(run_b(e_lf(ch(ch(ch(ch(e_obj_pfx(e_hdr(reset_b(st))), 99), 117), 98), 101))), 30, 5) in
  let st = rec_vec(run_b(e_lf(ch(ch(ch(e_obj_pfx(e_hdr(reset_b(st))), 98), 111), 120))), 31, 5) in
  let st = rec_vec(run_b(e_lf(ch(ch(ch(ch(ch(ch(e_obj_pfx(e_hdr(reset_b(st))), 119), 111), 114), 108), 100), 115))), 32, 5) in

  // 33..37: mat index out of range / malformed numeric field
  let st = rec_vec(run_b(e_kids(e_mat_idx(e_poly(e_hdr(reset_b(st))), 0), 0)), 33, 6) in
  let st = rec_vec(run_b(e_kids(e_mat_idx(e_poly(e_mat(e_hdr(reset_b(st)), 97)), 1), 0)), 34, 6) in
  let st = rec_vec(run_b(e_kids(e_lf(ch(ch(ch(ch(ch(e_poly(e_hdr(reset_b(st))), 109), 97), 116), 32), 120)), 0)), 35, 6) in
  let st = rec_vec(run_b(e_kids(e_lf(ch(ch(ch(ch(ch(ch(ch(ch(ch(e_poly(e_hdr(reset_b(st))), 110), 117), 109), 118), 101), 114), 116), 32), 97)), 0)), 36, 6) in
  let st = rec_vec(run_b(e_kids(e_lf(ch(ch(ch(ch(ch(ch(e_poly(e_hdr(reset_b(st))), 114), 101), 102), 115), 32), 63)), 0)), 37, 6) in

  // 38..43: Unmatched kids / missing OBJECT (header only, kids 1 no child, kids 2 only 1 child, extra child with kids 0, non-digit kids, world no kids=ok?)
  let st = rec_vec(run_b(e_hdr(reset_b(st))), 38, 7) in
  let st = rec_vec(run_b(e_kids(e_world(e_hdr(reset_b(st))), 1)), 39, 7) in
  let st = rec_vec(run_b(e_kids(e_poly(e_kids(e_world(e_hdr(reset_b(st))), 2)), 0)), 40, 7) in
  let st = rec_vec(run_b(e_kids(e_poly(e_kids(e_world(e_hdr(reset_b(st))), 0)), 0)), 41, 7) in
  let st = rec_vec(run_b(e_lf(ch(ch(ch(ch(ch(ch(e_world(e_hdr(reset_b(st))), 107), 105), 100), 115), 32), 120))), 42, 7) in
  let st = rec_vec(run_b(e_kids(e_group(e_kids(e_poly(e_kids(e_world(e_hdr(reset_b(st))), 1)), 1)), 1)), 43, 7) in

  let ok_all = (ints_get(st, 2, 1) == 0 ? (ints_get(st, 3, 0) == 44 ? 1 : 0) : 0) in
  ints_set(st, 4, ok_all);
