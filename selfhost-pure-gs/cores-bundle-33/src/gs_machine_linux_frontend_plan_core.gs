// Pure-GS Linux frontend affine frame & geometry verification core
// Extracted from gs-code/src/native-machine-linux-frontend-plan.mjs (12,880 B, 167 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar
//
// Ops:
//   0: lfp_frame_bytes(mode)
//   1: lfp_mode_flags(mode)
//   2: lfp_entry_count(mode)
//   3: lfp_affine_eval(coeff, constant, n)
//   4: lfp_region_geom_ok(token_c, token_k, node_c, node_k, ns_c, ns_k)
//   5: lfp_sym_geom_ok(sym_c, sym_k, lkp_c, lkp_k, out_c, out_k)
//   6: lfp_compiler_ok(sel_c, sel_k, row_c, row_k)
//   7: lfp_utf8_ok(hdr_c, hdr_k, link_c, link_k, exp_k)
//   8: lfp_coord_valid(coeff, constant, max_n)
//   9: lfp_node_max_ok(max_n)
//  10: lfp_extent_ok(bytes_c, bytes_k)
//  11: lfp_to_bytes_eval(words_c, words_k, n)
//  12: lfp_field_offset(field_id)

fn lfp_frame_bytes(mode: int) -> int =
  (mode == 0) ? 304 :
  ((mode == 1) ? 304 :
   ((mode == 2) ? 880 :
    ((mode == 3) ? 880 :
     ((mode == 4) ? 880 :
      ((mode == 5) ? 1056 :
       ((mode == 6) ? 1248 : 0))))));

fn lfp_mode_flags(mode: int) -> int =
  (mode == 0) ? 0 :
  ((mode == 1) ? 1 :
   ((mode == 2) ? 3 :
    ((mode == 3) ? 3 :
     ((mode == 4) ? 3 :
      ((mode == 5) ? 7 :
       ((mode == 6) ? 15 : 0))))));

fn lfp_entry_count(mode: int) -> int =
  (mode == 0) ? 2 :
  ((mode == 1) ? 4 :
   ((mode == 2) ? 12 :
    ((mode == 3) ? 12 :
     ((mode == 4) ? 12 :
      ((mode == 5) ? 15 :
       ((mode == 6) ? 15 : 0))))));

fn lfp_affine_eval(coeff: int, constant: int, n: int) -> int =
  coeff * n + constant;

fn lfp_region_geom_ok(tc: int, tk: int, nc: int, nk: int, nsc: int, nsk: int) -> int =
  (tc == 7) ? ((tk == 15) ? ((nc == 5) ? ((nk == 0) ? ((nsc == 10) ? ((nsk == 23) ? 1 : 0) : 0) : 0) : 0) : 0) : 0;

fn lfp_sym_geom_ok(sc: int, sk: int, lc: int, lk: int, oc: int, ok: int) -> int =
  (sc == 4) ? ((sk == 12) ? ((lc == 1) ? ((lk == 10) ? ((oc == 1) ? ((ok == 9) ? 1 : 0) : 0) : 0) : 0) : 0) : 0;

fn lfp_compiler_ok(sc: int, sk: int, rc: int, rk: int) -> int =
  (sc == 0) ? ((sk == 40) ? ((rc == 0) ? ((rk == 65536) ? 1 : 0) : 0) : 0) : 0;

fn lfp_utf8_ok(hc: int, hk: int, lc: int, lk: int, ek: int) -> int =
  (hc == 0) ? ((hk == 6) ? ((lc == 0) ? ((lk == 69642) ? ((lk <= ek) ? 1 : 0) : 0) : 0) : 0) : 0;

fn lfp_coord_valid(coeff: int, constant: int, max_n: int) -> int =
  (coeff <= 2147483647) ?
  ((constant <= 2147483647) ?
   ((coeff * max_n + constant <= 4294967295) ? 1 : 0) : 0) : 0;

fn lfp_node_max_ok(max_n: int) -> int =
  (2 * max_n <= 2147483647) ? 1 : 0;

fn lfp_extent_ok(bc: int, bk: int) -> int =
  (bc > 0) ? ((bk <= 4294967295) ? 1 : 0) : 0;

fn lfp_to_bytes_eval(wc: int, wk: int, n: int) -> int =
  4 * (wc * n + wk);

fn lfp_field_offset_lo(fid: int) -> int =
  (fid == 0) ? 0 :
  ((fid == 1) ? 8 :
   ((fid == 2) ? 16 :
    ((fid == 3) ? 24 :
     ((fid == 4) ? 32 :
      ((fid == 5) ? 160 : 304)))));

fn lfp_field_offset_hi(fid: int) -> int =
  (fid == 7) ? 320 :
  ((fid == 8) ? 872 :
   ((fid == 9) ? 880 :
    ((fid == 10) ? 1056 :
     ((fid == 11) ? 1232 : 0))));

fn lfp_field_offset(fid: int) -> int =
  (fid <= 6) ? lfp_field_offset_lo(fid) : lfp_field_offset_hi(fid);

fn lfp_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  (op == 0) ? lfp_frame_bytes(a) :
  ((op == 1) ? lfp_mode_flags(a) :
   ((op == 2) ? lfp_entry_count(a) :
    ((op == 3) ? lfp_affine_eval(a, b, c) :
     ((op == 4) ? lfp_region_geom_ok(a, b, c, d, e, f) :
      ((op == 5) ? lfp_sym_geom_ok(a, b, c, d, e, f) :
       lfp_compiler_ok(a, b, c, d))))));

fn lfp_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 7) ? lfp_utf8_ok(a, b, c, d, e) :
  ((op == 8) ? lfp_coord_valid(a, b, c) :
   ((op == 9) ? lfp_node_max_ok(a) :
    ((op == 10) ? lfp_extent_ok(a, b) :
     ((op == 11) ? lfp_to_bytes_eval(a, b, c) :
      ((op == 12) ? lfp_field_offset(a) : 0)))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 6) ? lfp_dispatch_lo(op, a, b, c, d, e, f) : lfp_dispatch_hi(op, a, b, c, d, e);
