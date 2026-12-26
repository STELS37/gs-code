// SVGO JSON Config Validator in pure GS zero-libc ELF64
// Strict RFC 8259 JSON object with allowlisted top-level keys:
// multipass, floatPrecision (0..10), datauri (base64|enc|unenc), js2svg, plugins
// MAGIC = 0x5356474F ("SVGO")

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn neq(a: int, b: int) -> int = a == b ? 0 : 1;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn is_ws(b: int) -> int = bor(bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0), bor(b == 10 ? 1 : 0, b == 13 ? 1 : 0));
fn is_dig(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_hex(b: int) -> int = bor(is_dig(b), bor(band(b >= 65 ? 1 : 0, b <= 70 ? 1 : 0), band(b >= 97 ? 1 : 0, b <= 102 ? 1 : 0)));
fn is_esc_ch(b: int) -> int = bor(bor(bor(b == 34 ? 1 : 0, b == 92 ? 1 : 0), bor(b == 47 ? 1 : 0, b == 98 ? 1 : 0)), bor(bor(b == 102 ? 1 : 0, b == 110 ? 1 : 0), bor(b == 114 ? 1 : 0, b == 116 ? 1 : 0)));
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;

fn key_id(h: int, ln: int) -> int =
  band(h == 865071 ? 1 : 0, ln == 9 ? 1 : 0) == 1 ? 1 :
  band(h == 91910 ? 1 : 0, ln == 14 ? 1 : 0) == 1 ? 2 :
  band(h == 255075 ? 1 : 0, ln == 7 ? 1 : 0) == 1 ? 3 :
  band(h == 489321 ? 1 : 0, ln == 6 ? 1 : 0) == 1 ? 4 :
  band(h == 277631 ? 1 : 0, ln == 7 ? 1 : 0) == 1 ? 5 :
  0;

fn key_bit(kid: int) -> int =
  kid == 1 ? 1 :
  kid == 2 ? 2 :
  kid == 3 ? 4 :
  kid == 4 ? 8 :
  kid == 5 ? 16 :
  0;

fn is_datauri(h: int, ln: int) -> int =
  band(h == 754393 ? 1 : 0, ln == 6 ? 1 : 0) == 1 ? 1 :
  band(h == 100570 ? 1 : 0, ln == 3 ? 1 : 0) == 1 ? 1 :
  band(h == 429204 ? 1 : 0, ln == 5 ? 1 : 0) == 1 ? 1 :
  0;

fn set_err(s: ints) -> ints =
  let s1 = ints_set(s, 1001, 99) in
  ints_set(s1, 1002, 1);

fn fail_if(s: ints, cond: int) -> ints = cond == 1 ? set_err(s) : s;

fn set_st(s: ints, ns: int) -> ints = ints_set(s, 1001, ns);

fn hash_byte(s: ints, b: int) -> ints =
  let h = hstep(ints_get(s, 1004, 0), b) in
  let ln = ints_get(s, 1005, 0) + 1 in
  let s1 = ints_set(s, 1004, h) in
  ints_set(s1, 1005, ln);

fn str_esc_step(s: ints, b: int) -> ints =
  let urem = ints_get(s, 1018, 0) in
  let esc = ints_get(s, 1006, 0) in
  let is_u = band(urem == 0 ? 1 : 0, band(esc == 1 ? 1 : 0, b == 117 ? 1 : 0)) in
  let is_ok_e = band(urem == 0 ? 1 : 0, band(esc == 1 ? 1 : 0, is_esc_ch(b))) in
  let is_bad_e = band(urem == 0 ? 1 : 0, band(esc == 1 ? 1 : 0, band(bnot(is_u), bnot(is_ok_e)))) in
  let is_bad_u = band(urem > 0 ? 1 : 0, bnot(is_hex(b))) in
  let s = urem > 0 ? ints_set(s, 1018, urem - 1) : s in
  let s = is_u == 1 ? ints_set(s, 1018, 4) : s in
  let s = esc == 1 ? ints_set(s, 1006, 0) : s in
  let s = hash_byte(s, b) in
  fail_if(s, bor(is_bad_e, is_bad_u));

fn lit_exp(lid: int, pos: int) -> int =
  lid == 1 ? (pos == 1 ? 114 : (pos == 2 ? 117 : (pos == 3 ? 101 : 0))) :
  lid == 2 ? (pos == 1 ? 97 : (pos == 2 ? 108 : (pos == 3 ? 115 : (pos == 4 ? 101 : 0)))) :
  lid == 3 ? (pos == 1 ? 117 : (pos == 2 ? 108 : (pos == 3 ? 108 : 0))) :
  0;

fn lit_len(lid: int) -> int = lid == 2 ? 5 : 4;

fn finish_top_key(s: ints) -> ints =
  let kid = key_id(ints_get(s, 1004, 0), ints_get(s, 1005, 0)) in
  let bit = key_bit(kid) in
  let mask = ints_get(s, 1003, 0) in
  let dup = bit == 0 ? 1 : (((mask / bit) % 2) == 1 ? 1 : 0) in
  let s = ints_set(s, 1007, kid) in
  let s = dup == 0 ? ints_set(s, 1003, mask + bit) : s in
  let s = dup == 0 ? ints_set(s, 1001, 3) : s in
  fail_if(s, dup);

fn finish_datauri(s: ints) -> ints =
  let ok = is_datauri(ints_get(s, 1004, 0), ints_get(s, 1005, 0)) in
  let s = ok == 1 ? ints_set(s, 1001, 10) : s in
  fail_if(s, bnot(ok));

fn do_s0(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let ob = b == 123 ? 1 : 0 in
  let s = ob == 1 ? ints_set(s, 1001, 1) : s in
  let s = ob == 1 ? ints_set(s, 1017, 0) : s in
  fail_if(s, band(bnot(ws), bnot(ob)));

fn do_s1(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let cs = ints_get(s, 1017, 0) in
  let qt = b == 34 ? 1 : 0 in
  let cb = band(b == 125 ? 1 : 0, bnot(cs)) in
  let s = qt == 1 ? ints_set(s, 1001, 2) : s in
  let s = qt == 1 ? ints_set(s, 1004, 0) : s in
  let s = qt == 1 ? ints_set(s, 1005, 0) : s in
  let s = qt == 1 ? ints_set(s, 1006, 0) : s in
  let s = qt == 1 ? ints_set(s, 1018, 0) : s in
  let s = cb == 1 ? ints_set(s, 1001, 9) : s in
  fail_if(s, band(bnot(ws), band(bnot(qt), bnot(cb))));

fn do_s2(s: ints, b: int) -> ints =
  let ctl = b < 32 ? 1 : 0 in
  let in_e = bor(ints_get(s, 1006, 0), ints_get(s, 1018, 0) > 0 ? 1 : 0) in
  let is_bs = band(bnot(in_e), b == 92 ? 1 : 0) in
  let is_qt = band(bnot(in_e), b == 34 ? 1 : 0) in
  let s = in_e == 1 ? str_esc_step(s, b) : s in
  let s = is_bs == 1 ? ints_set(s, 1006, 1) : s in
  let s = is_qt == 1 ? finish_top_key(s) : s in
  let plain = band(bnot(in_e), band(bnot(is_bs), bnot(is_qt))) in
  let s = plain == 1 ? hash_byte(s, b) : s in
  fail_if(s, ctl);

fn do_s3(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let cl = b == 58 ? 1 : 0 in
  let s = cl == 1 ? ints_set(s, 1001, 4) : s in
  fail_if(s, band(bnot(ws), bnot(cl)));

fn start_top_bool(s: ints, b: int) -> ints =
  let is_t = b == 116 ? 1 : 0 in
  let is_f = b == 102 ? 1 : 0 in
  let ok = bor(is_t, is_f) in
  let lid = is_t == 1 ? 1 : 2 in
  let s = ok == 1 ? ints_set(s, 1001, 5) : s in
  let s = ok == 1 ? ints_set(s, 1008, lid) : s in
  let s = ok == 1 ? ints_set(s, 1009, 1) : s in
  fail_if(s, bnot(ok));

fn start_top_num(s: ints, b: int) -> ints =
  let dg = is_dig(b) in
  let s = dg == 1 ? ints_set(s, 1001, 6) : s in
  let s = dg == 1 ? ints_set(s, 1010, b - 48) : s in
  let s = dg == 1 ? ints_set(s, 1011, 0) : s in
  let s = dg == 1 ? ints_set(s, 1012, 0) : s in
  let s = dg == 1 ? ints_set(s, 1013, 1) : s in
  fail_if(s, bnot(dg));

fn start_top_str(s: ints, b: int) -> ints =
  let qt = b == 34 ? 1 : 0 in
  let s = qt == 1 ? ints_set(s, 1001, 7) : s in
  let s = qt == 1 ? ints_set(s, 1004, 0) : s in
  let s = qt == 1 ? ints_set(s, 1005, 0) : s in
  let s = qt == 1 ? ints_set(s, 1006, 0) : s in
  let s = qt == 1 ? ints_set(s, 1018, 0) : s in
  fail_if(s, bnot(qt));

fn start_top_cont(s: ints, b: int, want: int, ctype: int) -> ints =
  let ok = b == want ? 1 : 0 in
  let s = ok == 1 ? ints_set(s, 1001, 8) : s in
  let s = ok == 1 ? ints_set(s, 1014, 1) : s in
  let s = ok == 1 ? ints_set(s, 1101, ctype) : s in
  let s = ok == 1 ? ints_set(s, 1015, 0) : s in
  fail_if(s, bnot(ok));

fn do_s4(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let kid = ints_get(s, 1007, 0) in
  let s = band(bnot(ws), kid == 1 ? 1 : 0) == 1 ? start_top_bool(s, b) : s in
  let s = band(bnot(ws), kid == 2 ? 1 : 0) == 1 ? start_top_num(s, b) : s in
  let s = band(bnot(ws), kid == 3 ? 1 : 0) == 1 ? start_top_str(s, b) : s in
  let s = band(bnot(ws), kid == 4 ? 1 : 0) == 1 ? start_top_cont(s, b, 123, 1) : s in
  let s = band(bnot(ws), kid == 5 ? 1 : 0) == 1 ? start_top_cont(s, b, 91, 2) : s in
  s;

fn do_s5(s: ints, b: int) -> ints =
  let lid = ints_get(s, 1008, 0) in
  let pos = ints_get(s, 1009, 0) in
  let ok = b == lit_exp(lid, pos) ? 1 : 0 in
  let np = pos + 1 in
  let done = band(ok, np == lit_len(lid) ? 1 : 0) in
  let s = band(ok, bnot(done)) == 1 ? ints_set(s, 1009, np) : s in
  let s = done == 1 ? ints_set(s, 1001, 10) : s in
  fail_if(s, bnot(ok));

fn finish_fp_delim(s: ints, b: int) -> ints =
  let val = ints_get(s, 1010, 0) in
  let dot = ints_get(s, 1011, 0) in
  let fr = ints_get(s, 1012, 0) in
  let bad_dot = band(dot == 1 ? 1 : 0, fr == 0 ? 1 : 0) in
  let bad_hi = bor(val > 10 ? 1 : 0, band(val == 10 ? 1 : 0, fr > 0 ? 1 : 0)) in
  let bad = bor(bad_dot, bad_hi) in
  let is_ws_b = is_ws(b) in
  let is_cm = b == 44 ? 1 : 0 in
  let is_cb = b == 125 ? 1 : 0 in
  let s = band(bnot(bad), is_ws_b) == 1 ? ints_set(s, 1001, 10) : s in
  let s = band(bnot(bad), is_cm) == 1 ? ints_set(s, 1001, 1) : s in
  let s = band(bnot(bad), is_cm) == 1 ? ints_set(s, 1017, 1) : s in
  let s = band(bnot(bad), is_cb) == 1 ? ints_set(s, 1001, 9) : s in
  fail_if(s, bad);

fn do_s6(s: ints, b: int) -> ints =
  let dg = is_dig(b) in
  let is_pt = b == 46 ? 1 : 0 in
  let is_dl = bor(is_ws(b), bor(b == 44 ? 1 : 0, b == 125 ? 1 : 0)) in
  let dot = ints_get(s, 1011, 0) in
  let val = ints_get(s, 1010, 0) in
  let ln = ints_get(s, 1013, 0) in
  let lead0 = band(dg, band(bnot(dot), band(val == 0 ? 1 : 0, ln >= 1 ? 1 : 0))) in
  let bad_pt = band(is_pt, dot) in
  let add_int = band(dg, band(bnot(dot), bnot(lead0))) in
  let add_fr = band(dg, dot) in
  let s = add_int == 1 ? ints_set(s, 1010, val * 10 + (b - 48)) : s in
  let s = add_int == 1 ? ints_set(s, 1013, ln + 1) : s in
  let s = add_fr == 1 ? ints_set(s, 1012, ints_get(s, 1012, 0) + 1) : s in
  let s = band(is_pt, bnot(dot)) == 1 ? ints_set(s, 1011, 1) : s in
  let s = is_dl == 1 ? finish_fp_delim(s, b) : s in
  let bad = bor(lead0, bor(bad_pt, band(bnot(dg), band(bnot(is_pt), bnot(is_dl))))) in
  fail_if(s, bad);

fn do_s7(s: ints, b: int) -> ints =
  let ctl = b < 32 ? 1 : 0 in
  let in_e = bor(ints_get(s, 1006, 0), ints_get(s, 1018, 0) > 0 ? 1 : 0) in
  let is_bs = band(bnot(in_e), b == 92 ? 1 : 0) in
  let is_qt = band(bnot(in_e), b == 34 ? 1 : 0) in
  let s = in_e == 1 ? str_esc_step(s, b) : s in
  let s = is_bs == 1 ? ints_set(s, 1006, 1) : s in
  let s = is_qt == 1 ? finish_datauri(s) : s in
  let plain = band(bnot(in_e), band(bnot(is_bs), bnot(is_qt))) in
  let s = plain == 1 ? hash_byte(s, b) : s in
  fail_if(s, ctl);

fn sub_open_cont(s: ints, ctype: int) -> ints =
  let d = ints_get(s, 1014, 0) + 1 in
  let ov = d > 16 ? 1 : 0 in
  let s = ov == 0 ? ints_set(s, 1014, d) : s in
  let s = ov == 0 ? ints_set(s, 1100 + d, ctype) : s in
  let s = ov == 0 ? ints_set(s, 1015, 0) : s in
  fail_if(s, ov);

fn sub_close_cont(s: ints, ctype: int) -> ints =
  let d = ints_get(s, 1014, 0) in
  let ok = ints_get(s, 1100 + d, 0) == ctype ? 1 : 0 in
  let nd = d - 1 in
  let s = band(ok, nd == 0 ? 1 : 0) == 1 ? ints_set(s, 1001, 10) : s in
  let s = band(ok, nd == 0 ? 1 : 0) == 1 ? ints_set(s, 1014, 0) : s in
  let s = band(ok, nd > 0 ? 1 : 0) == 1 ? ints_set(s, 1014, nd) : s in
  let s = band(ok, nd > 0 ? 1 : 0) == 1 ? ints_set(s, 1015, 5) : s in
  fail_if(s, bnot(ok));

fn sub_start_val(s: ints, b: int) -> ints =
  let ob = b == 123 ? 1 : 0 in
  let oa = b == 91 ? 1 : 0 in
  let qt = b == 34 ? 1 : 0 in
  let is_t = b == 116 ? 1 : 0 in
  let is_f = b == 102 ? 1 : 0 in
  let is_n = b == 110 ? 1 : 0 in
  let is_num = bor(is_dig(b), b == 45 ? 1 : 0) in
  let ok = bor(bor(ob, oa), bor(bor(qt, is_num), bor(is_t, bor(is_f, is_n)))) in
  let s = ob == 1 ? sub_open_cont(s, 1) : s in
  let s = oa == 1 ? sub_open_cont(s, 2) : s in
  let s = qt == 1 ? ints_set(s, 1015, 6) : s in
  let s = qt == 1 ? ints_set(s, 1006, 0) : s in
  let s = qt == 1 ? ints_set(s, 1018, 0) : s in
  let s = is_num == 1 ? ints_set(s, 1015, 7) : s in
  let s = is_num == 1 ? ints_set(s, 1016, b == 45 ? 1 : 0) : s in
  let lid = is_t == 1 ? 1 : (is_f == 1 ? 2 : 3) in
  let is_lit = bor(is_t, bor(is_f, is_n)) in
  let s = is_lit == 1 ? ints_set(s, 1015, 8) : s in
  let s = is_lit == 1 ? ints_set(s, 1008, lid) : s in
  let s = is_lit == 1 ? ints_set(s, 1009, 1) : s in
  fail_if(s, bnot(ok));

fn sub_s0(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let ct = ints_get(s, 1100 + ints_get(s, 1014, 0), 0) in
  let cl_obj = band(bnot(ws), band(ct == 1 ? 1 : 0, b == 125 ? 1 : 0)) in
  let cl_arr = band(bnot(ws), band(ct == 2 ? 1 : 0, b == 93 ? 1 : 0)) in
  let obj_k = band(bnot(ws), band(ct == 1 ? 1 : 0, b == 34 ? 1 : 0)) in
  let obj_bad = band(bnot(ws), band(ct == 1 ? 1 : 0, band(bnot(cl_obj), bnot(obj_k)))) in
  let arr_v = band(bnot(ws), band(ct == 2 ? 1 : 0, bnot(cl_arr))) in
  let s = cl_obj == 1 ? sub_close_cont(s, 1) : s in
  let s = cl_arr == 1 ? sub_close_cont(s, 2) : s in
  let s = obj_k == 1 ? ints_set(s, 1015, 2) : s in
  let s = obj_k == 1 ? ints_set(s, 1006, 0) : s in
  let s = obj_k == 1 ? ints_set(s, 1018, 0) : s in
  let s = arr_v == 1 ? sub_start_val(s, b) : s in
  fail_if(s, obj_bad);

fn sub_s1(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let qt = b == 34 ? 1 : 0 in
  let s = qt == 1 ? ints_set(s, 1015, 2) : s in
  let s = qt == 1 ? ints_set(s, 1006, 0) : s in
  let s = qt == 1 ? ints_set(s, 1018, 0) : s in
  fail_if(s, band(bnot(ws), bnot(qt)));

fn sub_s2_or_6(s: ints, b: int, nst: int) -> ints =
  let ctl = b < 32 ? 1 : 0 in
  let in_e = bor(ints_get(s, 1006, 0), ints_get(s, 1018, 0) > 0 ? 1 : 0) in
  let is_bs = band(bnot(in_e), b == 92 ? 1 : 0) in
  let is_qt = band(bnot(in_e), b == 34 ? 1 : 0) in
  let s = in_e == 1 ? str_esc_step(s, b) : s in
  let s = is_bs == 1 ? ints_set(s, 1006, 1) : s in
  let s = is_qt == 1 ? ints_set(s, 1015, nst) : s in
  fail_if(s, ctl);

fn sub_s3(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let cl = b == 58 ? 1 : 0 in
  let s = cl == 1 ? ints_set(s, 1015, 4) : s in
  fail_if(s, band(bnot(ws), bnot(cl)));

fn sub_s4(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  bnot(ws) == 1 ? sub_start_val(s, b) : s;

fn sub_s5(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let ct = ints_get(s, 1100 + ints_get(s, 1014, 0), 0) in
  let cm = b == 44 ? 1 : 0 in
  let cb = band(ct == 1 ? 1 : 0, b == 125 ? 1 : 0) in
  let ca = band(ct == 2 ? 1 : 0, b == 93 ? 1 : 0) in
  let s = band(cm, ct == 1 ? 1 : 0) == 1 ? ints_set(s, 1015, 1) : s in
  let s = band(cm, ct == 2 ? 1 : 0) == 1 ? ints_set(s, 1015, 4) : s in
  let s = cb == 1 ? sub_close_cont(s, 1) : s in
  let s = ca == 1 ? sub_close_cont(s, 2) : s in
  fail_if(s, band(bnot(ws), band(bnot(cm), band(bnot(cb), bnot(ca)))));

fn sub_s7(s: ints, b: int) -> ints =
  let dg = is_dig(b) in
  let pt = b == 46 ? 1 : 0 in
  let dl = bor(is_ws(b), bor(b == 44 ? 1 : 0, bor(b == 125 ? 1 : 0, b == 93 ? 1 : 0))) in
  let nst = ints_get(s, 1016, 0) in
  let bad_m = band(nst == 1 ? 1 : 0, bnot(dg)) in
  let s = band(dg, nst == 1 ? 1 : 0) == 1 ? ints_set(s, 1016, 0) : s in
  let s = band(dl, bnot(bad_m)) == 1 ? ints_set(s, 1015, 5) : s in
  let s = band(dl, bnot(bad_m)) == 1 ? sub_s5(s, b) : s in
  let ok = bor(dg, bor(pt, dl)) in
  fail_if(s, bor(bad_m, bnot(ok)));

fn sub_s8(s: ints, b: int) -> ints =
  let lid = ints_get(s, 1008, 0) in
  let pos = ints_get(s, 1009, 0) in
  let ok = b == lit_exp(lid, pos) ? 1 : 0 in
  let np = pos + 1 in
  let done = band(ok, np == lit_len(lid) ? 1 : 0) in
  let s = band(ok, bnot(done)) == 1 ? ints_set(s, 1009, np) : s in
  let s = done == 1 ? ints_set(s, 1015, 5) : s in
  fail_if(s, bnot(ok));

fn do_s8(s: ints, b: int) -> ints =
  let ss = ints_get(s, 1015, 0) in
  ss == 0 ? sub_s0(s, b) :
  ss == 1 ? sub_s1(s, b) :
  ss == 2 ? sub_s2_or_6(s, b, 3) :
  ss == 3 ? sub_s3(s, b) :
  ss == 4 ? sub_s4(s, b) :
  ss == 5 ? sub_s5(s, b) :
  ss == 6 ? sub_s2_or_6(s, b, 5) :
  ss == 7 ? sub_s7(s, b) :
  ss == 8 ? sub_s8(s, b) :
  set_err(s);

fn do_s9(s: ints, b: int) -> ints = fail_if(s, bnot(is_ws(b)));

fn do_s10(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let cm = b == 44 ? 1 : 0 in
  let cb = b == 125 ? 1 : 0 in
  let s = cm == 1 ? ints_set(s, 1001, 1) : s in
  let s = cm == 1 ? ints_set(s, 1017, 1) : s in
  let s = cb == 1 ? ints_set(s, 1001, 9) : s in
  fail_if(s, band(bnot(ws), band(bnot(cm), bnot(cb))));

fn step_byte(s: ints, i: int, extra: int) -> ints =
  let b = ints_get(s, 2000 + i, 0) in
  let st = ints_get(s, 1001, 0) in
  st == 0 ? do_s0(s, b) :
  st == 1 ? do_s1(s, b) :
  st == 2 ? do_s2(s, b) :
  st == 3 ? do_s3(s, b) :
  st == 4 ? do_s4(s, b) :
  st == 5 ? do_s5(s, b) :
  st == 6 ? do_s6(s, b) :
  st == 7 ? do_s7(s, b) :
  st == 8 ? do_s8(s, b) :
  st == 9 ? do_s9(s, b) :
  st == 10 ? do_s10(s, b) :
  s;

fn validate(s: ints, ln: int) -> ints =
  let s = ints_set(s, 1000, ln) in
  let s = ints_set(s, 1001, 0) in
  let s = ints_set(s, 1002, 0) in
  let s = ints_set(s, 1003, 0) in
  let s = ints_set(s, 1014, 0) in
  let s = ints_set(s, 1017, 0) in
  let s = iterate(step_byte, ln, s, 0) in
  let ok = band(ln > 0 ? 1 : 0, band(ln <= 256 ? 1 : 0, band(ints_get(s, 1002, 0) == 0 ? 1 : 0, ints_get(s, 1001, 0) == 9 ? 1 : 0))) in
  ints_set(s, 1099, ok);

fn load_v0(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 125) in
  validate(s1, 2);

fn load_v1(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 109) in
  let s3 = ints_set(s2, 2003, 117) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 116) in
  let s6 = ints_set(s5, 2006, 105) in
  let s7 = ints_set(s6, 2007, 112) in
  let s8 = ints_set(s7, 2008, 97) in
  let s9 = ints_set(s8, 2009, 115) in
  let s10 = ints_set(s9, 2010, 115) in
  let s11 = ints_set(s10, 2011, 34) in
  let s12 = ints_set(s11, 2012, 58) in
  let s13 = ints_set(s12, 2013, 32) in
  let s14 = ints_set(s13, 2014, 116) in
  let s15 = ints_set(s14, 2015, 114) in
  let s16 = ints_set(s15, 2016, 117) in
  let s17 = ints_set(s16, 2017, 101) in
  let s18 = ints_set(s17, 2018, 125) in
  validate(s18, 19);

fn load_v2(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 109) in
  let s3 = ints_set(s2, 2003, 117) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 116) in
  let s6 = ints_set(s5, 2006, 105) in
  let s7 = ints_set(s6, 2007, 112) in
  let s8 = ints_set(s7, 2008, 97) in
  let s9 = ints_set(s8, 2009, 115) in
  let s10 = ints_set(s9, 2010, 115) in
  let s11 = ints_set(s10, 2011, 34) in
  let s12 = ints_set(s11, 2012, 58) in
  let s13 = ints_set(s12, 2013, 32) in
  let s14 = ints_set(s13, 2014, 102) in
  let s15 = ints_set(s14, 2015, 97) in
  let s16 = ints_set(s15, 2016, 108) in
  let s17 = ints_set(s16, 2017, 115) in
  let s18 = ints_set(s17, 2018, 101) in
  let s19 = ints_set(s18, 2019, 125) in
  validate(s19, 20);

fn load_v3(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 116) in
  let s7 = ints_set(s6, 2007, 80) in
  let s8 = ints_set(s7, 2008, 114) in
  let s9 = ints_set(s8, 2009, 101) in
  let s10 = ints_set(s9, 2010, 99) in
  let s11 = ints_set(s10, 2011, 105) in
  let s12 = ints_set(s11, 2012, 115) in
  let s13 = ints_set(s12, 2013, 105) in
  let s14 = ints_set(s13, 2014, 111) in
  let s15 = ints_set(s14, 2015, 110) in
  let s16 = ints_set(s15, 2016, 34) in
  let s17 = ints_set(s16, 2017, 58) in
  let s18 = ints_set(s17, 2018, 32) in
  let s19 = ints_set(s18, 2019, 48) in
  let s20 = ints_set(s19, 2020, 125) in
  validate(s20, 21);

fn load_v4(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 116) in
  let s7 = ints_set(s6, 2007, 80) in
  let s8 = ints_set(s7, 2008, 114) in
  let s9 = ints_set(s8, 2009, 101) in
  let s10 = ints_set(s9, 2010, 99) in
  let s11 = ints_set(s10, 2011, 105) in
  let s12 = ints_set(s11, 2012, 115) in
  let s13 = ints_set(s12, 2013, 105) in
  let s14 = ints_set(s13, 2014, 111) in
  let s15 = ints_set(s14, 2015, 110) in
  let s16 = ints_set(s15, 2016, 34) in
  let s17 = ints_set(s16, 2017, 58) in
  let s18 = ints_set(s17, 2018, 32) in
  let s19 = ints_set(s18, 2019, 49) in
  let s20 = ints_set(s19, 2020, 125) in
  validate(s20, 21);

fn load_v5(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 116) in
  let s7 = ints_set(s6, 2007, 80) in
  let s8 = ints_set(s7, 2008, 114) in
  let s9 = ints_set(s8, 2009, 101) in
  let s10 = ints_set(s9, 2010, 99) in
  let s11 = ints_set(s10, 2011, 105) in
  let s12 = ints_set(s11, 2012, 115) in
  let s13 = ints_set(s12, 2013, 105) in
  let s14 = ints_set(s13, 2014, 111) in
  let s15 = ints_set(s14, 2015, 110) in
  let s16 = ints_set(s15, 2016, 34) in
  let s17 = ints_set(s16, 2017, 58) in
  let s18 = ints_set(s17, 2018, 32) in
  let s19 = ints_set(s18, 2019, 50) in
  let s20 = ints_set(s19, 2020, 125) in
  validate(s20, 21);

fn load_v6(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 116) in
  let s7 = ints_set(s6, 2007, 80) in
  let s8 = ints_set(s7, 2008, 114) in
  let s9 = ints_set(s8, 2009, 101) in
  let s10 = ints_set(s9, 2010, 99) in
  let s11 = ints_set(s10, 2011, 105) in
  let s12 = ints_set(s11, 2012, 115) in
  let s13 = ints_set(s12, 2013, 105) in
  let s14 = ints_set(s13, 2014, 111) in
  let s15 = ints_set(s14, 2015, 110) in
  let s16 = ints_set(s15, 2016, 34) in
  let s17 = ints_set(s16, 2017, 58) in
  let s18 = ints_set(s17, 2018, 32) in
  let s19 = ints_set(s18, 2019, 53) in
  let s20 = ints_set(s19, 2020, 125) in
  validate(s20, 21);

fn load_v7(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 116) in
  let s7 = ints_set(s6, 2007, 80) in
  let s8 = ints_set(s7, 2008, 114) in
  let s9 = ints_set(s8, 2009, 101) in
  let s10 = ints_set(s9, 2010, 99) in
  let s11 = ints_set(s10, 2011, 105) in
  let s12 = ints_set(s11, 2012, 115) in
  let s13 = ints_set(s12, 2013, 105) in
  let s14 = ints_set(s13, 2014, 111) in
  let s15 = ints_set(s14, 2015, 110) in
  let s16 = ints_set(s15, 2016, 34) in
  let s17 = ints_set(s16, 2017, 58) in
  let s18 = ints_set(s17, 2018, 32) in
  let s19 = ints_set(s18, 2019, 49) in
  let s20 = ints_set(s19, 2020, 48) in
  let s21 = ints_set(s20, 2021, 125) in
  validate(s21, 22);

fn load_v8(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 116) in
  let s7 = ints_set(s6, 2007, 80) in
  let s8 = ints_set(s7, 2008, 114) in
  let s9 = ints_set(s8, 2009, 101) in
  let s10 = ints_set(s9, 2010, 99) in
  let s11 = ints_set(s10, 2011, 105) in
  let s12 = ints_set(s11, 2012, 115) in
  let s13 = ints_set(s12, 2013, 105) in
  let s14 = ints_set(s13, 2014, 111) in
  let s15 = ints_set(s14, 2015, 110) in
  let s16 = ints_set(s15, 2016, 34) in
  let s17 = ints_set(s16, 2017, 58) in
  let s18 = ints_set(s17, 2018, 32) in
  let s19 = ints_set(s18, 2019, 51) in
  let s20 = ints_set(s19, 2020, 46) in
  let s21 = ints_set(s20, 2021, 53) in
  let s22 = ints_set(s21, 2022, 125) in
  validate(s22, 23);

fn load_v9(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 100) in
  let s3 = ints_set(s2, 2003, 97) in
  let s4 = ints_set(s3, 2004, 116) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 117) in
  let s7 = ints_set(s6, 2007, 114) in
  let s8 = ints_set(s7, 2008, 105) in
  let s9 = ints_set(s8, 2009, 34) in
  let s10 = ints_set(s9, 2010, 58) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 34) in
  let s13 = ints_set(s12, 2013, 98) in
  let s14 = ints_set(s13, 2014, 97) in
  let s15 = ints_set(s14, 2015, 115) in
  let s16 = ints_set(s15, 2016, 101) in
  let s17 = ints_set(s16, 2017, 54) in
  let s18 = ints_set(s17, 2018, 52) in
  let s19 = ints_set(s18, 2019, 34) in
  let s20 = ints_set(s19, 2020, 125) in
  validate(s20, 21);

fn load_v10(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 100) in
  let s3 = ints_set(s2, 2003, 97) in
  let s4 = ints_set(s3, 2004, 116) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 117) in
  let s7 = ints_set(s6, 2007, 114) in
  let s8 = ints_set(s7, 2008, 105) in
  let s9 = ints_set(s8, 2009, 34) in
  let s10 = ints_set(s9, 2010, 58) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 34) in
  let s13 = ints_set(s12, 2013, 101) in
  let s14 = ints_set(s13, 2014, 110) in
  let s15 = ints_set(s14, 2015, 99) in
  let s16 = ints_set(s15, 2016, 34) in
  let s17 = ints_set(s16, 2017, 125) in
  validate(s17, 18);

fn load_v11(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 100) in
  let s3 = ints_set(s2, 2003, 97) in
  let s4 = ints_set(s3, 2004, 116) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 117) in
  let s7 = ints_set(s6, 2007, 114) in
  let s8 = ints_set(s7, 2008, 105) in
  let s9 = ints_set(s8, 2009, 34) in
  let s10 = ints_set(s9, 2010, 58) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 34) in
  let s13 = ints_set(s12, 2013, 117) in
  let s14 = ints_set(s13, 2014, 110) in
  let s15 = ints_set(s14, 2015, 101) in
  let s16 = ints_set(s15, 2016, 110) in
  let s17 = ints_set(s16, 2017, 99) in
  let s18 = ints_set(s17, 2018, 34) in
  let s19 = ints_set(s18, 2019, 125) in
  validate(s19, 20);

fn load_v12(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 106) in
  let s3 = ints_set(s2, 2003, 115) in
  let s4 = ints_set(s3, 2004, 50) in
  let s5 = ints_set(s4, 2005, 115) in
  let s6 = ints_set(s5, 2006, 118) in
  let s7 = ints_set(s6, 2007, 103) in
  let s8 = ints_set(s7, 2008, 34) in
  let s9 = ints_set(s8, 2009, 58) in
  let s10 = ints_set(s9, 2010, 32) in
  let s11 = ints_set(s10, 2011, 123) in
  let s12 = ints_set(s11, 2012, 34) in
  let s13 = ints_set(s12, 2013, 112) in
  let s14 = ints_set(s13, 2014, 114) in
  let s15 = ints_set(s14, 2015, 101) in
  let s16 = ints_set(s15, 2016, 116) in
  let s17 = ints_set(s16, 2017, 116) in
  let s18 = ints_set(s17, 2018, 121) in
  let s19 = ints_set(s18, 2019, 34) in
  let s20 = ints_set(s19, 2020, 58) in
  let s21 = ints_set(s20, 2021, 32) in
  let s22 = ints_set(s21, 2022, 116) in
  let s23 = ints_set(s22, 2023, 114) in
  let s24 = ints_set(s23, 2024, 117) in
  let s25 = ints_set(s24, 2025, 101) in
  let s26 = ints_set(s25, 2026, 44) in
  let s27 = ints_set(s26, 2027, 32) in
  let s28 = ints_set(s27, 2028, 34) in
  let s29 = ints_set(s28, 2029, 105) in
  let s30 = ints_set(s29, 2030, 110) in
  let s31 = ints_set(s30, 2031, 100) in
  let s32 = ints_set(s31, 2032, 101) in
  let s33 = ints_set(s32, 2033, 110) in
  let s34 = ints_set(s33, 2034, 116) in
  let s35 = ints_set(s34, 2035, 34) in
  let s36 = ints_set(s35, 2036, 58) in
  let s37 = ints_set(s36, 2037, 32) in
  let s38 = ints_set(s37, 2038, 50) in
  let s39 = ints_set(s38, 2039, 125) in
  let s40 = ints_set(s39, 2040, 125) in
  validate(s40, 41);

fn load_v13(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 112) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 117) in
  let s5 = ints_set(s4, 2005, 103) in
  let s6 = ints_set(s5, 2006, 105) in
  let s7 = ints_set(s6, 2007, 110) in
  let s8 = ints_set(s7, 2008, 115) in
  let s9 = ints_set(s8, 2009, 34) in
  let s10 = ints_set(s9, 2010, 58) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 91) in
  let s13 = ints_set(s12, 2013, 34) in
  let s14 = ints_set(s13, 2014, 112) in
  let s15 = ints_set(s14, 2015, 114) in
  let s16 = ints_set(s15, 2016, 101) in
  let s17 = ints_set(s16, 2017, 115) in
  let s18 = ints_set(s17, 2018, 101) in
  let s19 = ints_set(s18, 2019, 116) in
  let s20 = ints_set(s19, 2020, 45) in
  let s21 = ints_set(s20, 2021, 100) in
  let s22 = ints_set(s21, 2022, 101) in
  let s23 = ints_set(s22, 2023, 102) in
  let s24 = ints_set(s23, 2024, 97) in
  let s25 = ints_set(s24, 2025, 117) in
  let s26 = ints_set(s25, 2026, 108) in
  let s27 = ints_set(s26, 2027, 116) in
  let s28 = ints_set(s27, 2028, 34) in
  let s29 = ints_set(s28, 2029, 93) in
  let s30 = ints_set(s29, 2030, 125) in
  validate(s30, 31);

fn load_v14(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 112) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 117) in
  let s5 = ints_set(s4, 2005, 103) in
  let s6 = ints_set(s5, 2006, 105) in
  let s7 = ints_set(s6, 2007, 110) in
  let s8 = ints_set(s7, 2008, 115) in
  let s9 = ints_set(s8, 2009, 34) in
  let s10 = ints_set(s9, 2010, 58) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 91) in
  let s13 = ints_set(s12, 2013, 123) in
  let s14 = ints_set(s13, 2014, 34) in
  let s15 = ints_set(s14, 2015, 110) in
  let s16 = ints_set(s15, 2016, 97) in
  let s17 = ints_set(s16, 2017, 109) in
  let s18 = ints_set(s17, 2018, 101) in
  let s19 = ints_set(s18, 2019, 34) in
  let s20 = ints_set(s19, 2020, 58) in
  let s21 = ints_set(s20, 2021, 32) in
  let s22 = ints_set(s21, 2022, 34) in
  let s23 = ints_set(s22, 2023, 112) in
  let s24 = ints_set(s23, 2024, 114) in
  let s25 = ints_set(s24, 2025, 101) in
  let s26 = ints_set(s25, 2026, 115) in
  let s27 = ints_set(s26, 2027, 101) in
  let s28 = ints_set(s27, 2028, 116) in
  let s29 = ints_set(s28, 2029, 45) in
  let s30 = ints_set(s29, 2030, 100) in
  let s31 = ints_set(s30, 2031, 101) in
  let s32 = ints_set(s31, 2032, 102) in
  let s33 = ints_set(s32, 2033, 97) in
  let s34 = ints_set(s33, 2034, 117) in
  let s35 = ints_set(s34, 2035, 108) in
  let s36 = ints_set(s35, 2036, 116) in
  let s37 = ints_set(s36, 2037, 34) in
  let s38 = ints_set(s37, 2038, 44) in
  let s39 = ints_set(s38, 2039, 32) in
  let s40 = ints_set(s39, 2040, 34) in
  let s41 = ints_set(s40, 2041, 112) in
  let s42 = ints_set(s41, 2042, 97) in
  let s43 = ints_set(s42, 2043, 114) in
  let s44 = ints_set(s43, 2044, 97) in
  let s45 = ints_set(s44, 2045, 109) in
  let s46 = ints_set(s45, 2046, 115) in
  let s47 = ints_set(s46, 2047, 34) in
  let s48 = ints_set(s47, 2048, 58) in
  let s49 = ints_set(s48, 2049, 32) in
  let s50 = ints_set(s49, 2050, 123) in
  let s51 = ints_set(s50, 2051, 34) in
  let s52 = ints_set(s51, 2052, 111) in
  let s53 = ints_set(s52, 2053, 118) in
  let s54 = ints_set(s53, 2054, 101) in
  let s55 = ints_set(s54, 2055, 114) in
  let s56 = ints_set(s55, 2056, 114) in
  let s57 = ints_set(s56, 2057, 105) in
  let s58 = ints_set(s57, 2058, 100) in
  let s59 = ints_set(s58, 2059, 101) in
  let s60 = ints_set(s59, 2060, 115) in
  let s61 = ints_set(s60, 2061, 34) in
  let s62 = ints_set(s61, 2062, 58) in
  let s63 = ints_set(s62, 2063, 32) in
  let s64 = ints_set(s63, 2064, 123) in
  let s65 = ints_set(s64, 2065, 34) in
  let s66 = ints_set(s65, 2066, 114) in
  let s67 = ints_set(s66, 2067, 101) in
  let s68 = ints_set(s67, 2068, 109) in
  let s69 = ints_set(s68, 2069, 111) in
  let s70 = ints_set(s69, 2070, 118) in
  let s71 = ints_set(s70, 2071, 101) in
  let s72 = ints_set(s71, 2072, 86) in
  let s73 = ints_set(s72, 2073, 105) in
  let s74 = ints_set(s73, 2074, 101) in
  let s75 = ints_set(s74, 2075, 119) in
  let s76 = ints_set(s75, 2076, 66) in
  let s77 = ints_set(s76, 2077, 111) in
  let s78 = ints_set(s77, 2078, 120) in
  let s79 = ints_set(s78, 2079, 34) in
  let s80 = ints_set(s79, 2080, 58) in
  let s81 = ints_set(s80, 2081, 32) in
  let s82 = ints_set(s81, 2082, 102) in
  let s83 = ints_set(s82, 2083, 97) in
  let s84 = ints_set(s83, 2084, 108) in
  let s85 = ints_set(s84, 2085, 115) in
  let s86 = ints_set(s85, 2086, 101) in
  let s87 = ints_set(s86, 2087, 125) in
  let s88 = ints_set(s87, 2088, 125) in
  let s89 = ints_set(s88, 2089, 125) in
  let s90 = ints_set(s89, 2090, 93) in
  let s91 = ints_set(s90, 2091, 125) in
  validate(s91, 92);

fn load_v15(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 109) in
  let s3 = ints_set(s2, 2003, 117) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 116) in
  let s6 = ints_set(s5, 2006, 105) in
  let s7 = ints_set(s6, 2007, 112) in
  let s8 = ints_set(s7, 2008, 97) in
  let s9 = ints_set(s8, 2009, 115) in
  let s10 = ints_set(s9, 2010, 115) in
  let s11 = ints_set(s10, 2011, 34) in
  let s12 = ints_set(s11, 2012, 58) in
  let s13 = ints_set(s12, 2013, 32) in
  let s14 = ints_set(s13, 2014, 116) in
  let s15 = ints_set(s14, 2015, 114) in
  let s16 = ints_set(s15, 2016, 117) in
  let s17 = ints_set(s16, 2017, 101) in
  let s18 = ints_set(s17, 2018, 44) in
  let s19 = ints_set(s18, 2019, 32) in
  let s20 = ints_set(s19, 2020, 34) in
  let s21 = ints_set(s20, 2021, 102) in
  let s22 = ints_set(s21, 2022, 108) in
  let s23 = ints_set(s22, 2023, 111) in
  let s24 = ints_set(s23, 2024, 97) in
  let s25 = ints_set(s24, 2025, 116) in
  let s26 = ints_set(s25, 2026, 80) in
  let s27 = ints_set(s26, 2027, 114) in
  let s28 = ints_set(s27, 2028, 101) in
  let s29 = ints_set(s28, 2029, 99) in
  let s30 = ints_set(s29, 2030, 105) in
  let s31 = ints_set(s30, 2031, 115) in
  let s32 = ints_set(s31, 2032, 105) in
  let s33 = ints_set(s32, 2033, 111) in
  let s34 = ints_set(s33, 2034, 110) in
  let s35 = ints_set(s34, 2035, 34) in
  let s36 = ints_set(s35, 2036, 58) in
  let s37 = ints_set(s36, 2037, 32) in
  let s38 = ints_set(s37, 2038, 52) in
  let s39 = ints_set(s38, 2039, 44) in
  let s40 = ints_set(s39, 2040, 32) in
  let s41 = ints_set(s40, 2041, 34) in
  let s42 = ints_set(s41, 2042, 100) in
  let s43 = ints_set(s42, 2043, 97) in
  let s44 = ints_set(s43, 2044, 116) in
  let s45 = ints_set(s44, 2045, 97) in
  let s46 = ints_set(s45, 2046, 117) in
  let s47 = ints_set(s46, 2047, 114) in
  let s48 = ints_set(s47, 2048, 105) in
  let s49 = ints_set(s48, 2049, 34) in
  let s50 = ints_set(s49, 2050, 58) in
  let s51 = ints_set(s50, 2051, 32) in
  let s52 = ints_set(s51, 2052, 34) in
  let s53 = ints_set(s52, 2053, 98) in
  let s54 = ints_set(s53, 2054, 97) in
  let s55 = ints_set(s54, 2055, 115) in
  let s56 = ints_set(s55, 2056, 101) in
  let s57 = ints_set(s56, 2057, 54) in
  let s58 = ints_set(s57, 2058, 52) in
  let s59 = ints_set(s58, 2059, 34) in
  let s60 = ints_set(s59, 2060, 44) in
  let s61 = ints_set(s60, 2061, 32) in
  let s62 = ints_set(s61, 2062, 34) in
  let s63 = ints_set(s62, 2063, 106) in
  let s64 = ints_set(s63, 2064, 115) in
  let s65 = ints_set(s64, 2065, 50) in
  let s66 = ints_set(s65, 2066, 115) in
  let s67 = ints_set(s66, 2067, 118) in
  let s68 = ints_set(s67, 2068, 103) in
  let s69 = ints_set(s68, 2069, 34) in
  let s70 = ints_set(s69, 2070, 58) in
  let s71 = ints_set(s70, 2071, 32) in
  let s72 = ints_set(s71, 2072, 123) in
  let s73 = ints_set(s72, 2073, 34) in
  let s74 = ints_set(s73, 2074, 105) in
  let s75 = ints_set(s74, 2075, 110) in
  let s76 = ints_set(s75, 2076, 100) in
  let s77 = ints_set(s76, 2077, 101) in
  let s78 = ints_set(s77, 2078, 110) in
  let s79 = ints_set(s78, 2079, 116) in
  let s80 = ints_set(s79, 2080, 34) in
  let s81 = ints_set(s80, 2081, 58) in
  let s82 = ints_set(s81, 2082, 32) in
  let s83 = ints_set(s82, 2083, 50) in
  let s84 = ints_set(s83, 2084, 125) in
  let s85 = ints_set(s84, 2085, 44) in
  let s86 = ints_set(s85, 2086, 32) in
  let s87 = ints_set(s86, 2087, 34) in
  let s88 = ints_set(s87, 2088, 112) in
  let s89 = ints_set(s88, 2089, 108) in
  let s90 = ints_set(s89, 2090, 117) in
  let s91 = ints_set(s90, 2091, 103) in
  let s92 = ints_set(s91, 2092, 105) in
  let s93 = ints_set(s92, 2093, 110) in
  let s94 = ints_set(s93, 2094, 115) in
  let s95 = ints_set(s94, 2095, 34) in
  let s96 = ints_set(s95, 2096, 58) in
  let s97 = ints_set(s96, 2097, 32) in
  let s98 = ints_set(s97, 2098, 91) in
  let s99 = ints_set(s98, 2099, 93) in
  let s100 = ints_set(s99, 2100, 125) in
  validate(s100, 101);

fn load_v16(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 32) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 123) in
  let s3 = ints_set(s2, 2003, 10) in
  let s4 = ints_set(s3, 2004, 32) in
  let s5 = ints_set(s4, 2005, 32) in
  let s6 = ints_set(s5, 2006, 34) in
  let s7 = ints_set(s6, 2007, 109) in
  let s8 = ints_set(s7, 2008, 117) in
  let s9 = ints_set(s8, 2009, 108) in
  let s10 = ints_set(s9, 2010, 116) in
  let s11 = ints_set(s10, 2011, 105) in
  let s12 = ints_set(s11, 2012, 112) in
  let s13 = ints_set(s12, 2013, 97) in
  let s14 = ints_set(s13, 2014, 115) in
  let s15 = ints_set(s14, 2015, 115) in
  let s16 = ints_set(s15, 2016, 34) in
  let s17 = ints_set(s16, 2017, 58) in
  let s18 = ints_set(s17, 2018, 32) in
  let s19 = ints_set(s18, 2019, 116) in
  let s20 = ints_set(s19, 2020, 114) in
  let s21 = ints_set(s20, 2021, 117) in
  let s22 = ints_set(s21, 2022, 101) in
  let s23 = ints_set(s22, 2023, 44) in
  let s24 = ints_set(s23, 2024, 10) in
  let s25 = ints_set(s24, 2025, 32) in
  let s26 = ints_set(s25, 2026, 32) in
  let s27 = ints_set(s26, 2027, 34) in
  let s28 = ints_set(s27, 2028, 112) in
  let s29 = ints_set(s28, 2029, 108) in
  let s30 = ints_set(s29, 2030, 117) in
  let s31 = ints_set(s30, 2031, 103) in
  let s32 = ints_set(s31, 2032, 105) in
  let s33 = ints_set(s32, 2033, 110) in
  let s34 = ints_set(s33, 2034, 115) in
  let s35 = ints_set(s34, 2035, 34) in
  let s36 = ints_set(s35, 2036, 58) in
  let s37 = ints_set(s36, 2037, 32) in
  let s38 = ints_set(s37, 2038, 91) in
  let s39 = ints_set(s38, 2039, 34) in
  let s40 = ints_set(s39, 2040, 114) in
  let s41 = ints_set(s40, 2041, 101) in
  let s42 = ints_set(s41, 2042, 109) in
  let s43 = ints_set(s42, 2043, 111) in
  let s44 = ints_set(s43, 2044, 118) in
  let s45 = ints_set(s44, 2045, 101) in
  let s46 = ints_set(s45, 2046, 67) in
  let s47 = ints_set(s46, 2047, 111) in
  let s48 = ints_set(s47, 2048, 109) in
  let s49 = ints_set(s48, 2049, 109) in
  let s50 = ints_set(s49, 2050, 101) in
  let s51 = ints_set(s50, 2051, 110) in
  let s52 = ints_set(s51, 2052, 116) in
  let s53 = ints_set(s52, 2053, 115) in
  let s54 = ints_set(s53, 2054, 34) in
  let s55 = ints_set(s54, 2055, 44) in
  let s56 = ints_set(s55, 2056, 32) in
  let s57 = ints_set(s56, 2057, 34) in
  let s58 = ints_set(s57, 2058, 99) in
  let s59 = ints_set(s58, 2059, 108) in
  let s60 = ints_set(s59, 2060, 101) in
  let s61 = ints_set(s60, 2061, 97) in
  let s62 = ints_set(s61, 2062, 110) in
  let s63 = ints_set(s62, 2063, 117) in
  let s64 = ints_set(s63, 2064, 112) in
  let s65 = ints_set(s64, 2065, 73) in
  let s66 = ints_set(s65, 2066, 100) in
  let s67 = ints_set(s66, 2067, 115) in
  let s68 = ints_set(s67, 2068, 34) in
  let s69 = ints_set(s68, 2069, 93) in
  let s70 = ints_set(s69, 2070, 10) in
  let s71 = ints_set(s70, 2071, 125) in
  let s72 = ints_set(s71, 2072, 32) in
  let s73 = ints_set(s72, 2073, 32) in
  validate(s73, 74);

fn load_v17(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 106) in
  let s3 = ints_set(s2, 2003, 115) in
  let s4 = ints_set(s3, 2004, 50) in
  let s5 = ints_set(s4, 2005, 115) in
  let s6 = ints_set(s5, 2006, 118) in
  let s7 = ints_set(s6, 2007, 103) in
  let s8 = ints_set(s7, 2008, 34) in
  let s9 = ints_set(s8, 2009, 58) in
  let s10 = ints_set(s9, 2010, 32) in
  let s11 = ints_set(s10, 2011, 123) in
  let s12 = ints_set(s11, 2012, 34) in
  let s13 = ints_set(s12, 2013, 101) in
  let s14 = ints_set(s13, 2014, 111) in
  let s15 = ints_set(s14, 2015, 108) in
  let s16 = ints_set(s15, 2016, 34) in
  let s17 = ints_set(s16, 2017, 58) in
  let s18 = ints_set(s17, 2018, 32) in
  let s19 = ints_set(s18, 2019, 34) in
  let s20 = ints_set(s19, 2020, 108) in
  let s21 = ints_set(s20, 2021, 102) in
  let s22 = ints_set(s21, 2022, 34) in
  let s23 = ints_set(s22, 2023, 44) in
  let s24 = ints_set(s23, 2024, 32) in
  let s25 = ints_set(s24, 2025, 34) in
  let s26 = ints_set(s25, 2026, 102) in
  let s27 = ints_set(s26, 2027, 105) in
  let s28 = ints_set(s27, 2028, 110) in
  let s29 = ints_set(s28, 2029, 97) in
  let s30 = ints_set(s29, 2030, 108) in
  let s31 = ints_set(s30, 2031, 78) in
  let s32 = ints_set(s31, 2032, 101) in
  let s33 = ints_set(s32, 2033, 119) in
  let s34 = ints_set(s33, 2034, 108) in
  let s35 = ints_set(s34, 2035, 105) in
  let s36 = ints_set(s35, 2036, 110) in
  let s37 = ints_set(s36, 2037, 101) in
  let s38 = ints_set(s37, 2038, 34) in
  let s39 = ints_set(s38, 2039, 58) in
  let s40 = ints_set(s39, 2040, 32) in
  let s41 = ints_set(s40, 2041, 102) in
  let s42 = ints_set(s41, 2042, 97) in
  let s43 = ints_set(s42, 2043, 108) in
  let s44 = ints_set(s43, 2044, 115) in
  let s45 = ints_set(s44, 2045, 101) in
  let s46 = ints_set(s45, 2046, 44) in
  let s47 = ints_set(s46, 2047, 32) in
  let s48 = ints_set(s47, 2048, 34) in
  let s49 = ints_set(s48, 2049, 97) in
  let s50 = ints_set(s49, 2050, 116) in
  let s51 = ints_set(s50, 2051, 116) in
  let s52 = ints_set(s51, 2052, 114) in
  let s53 = ints_set(s52, 2053, 83) in
  let s54 = ints_set(s53, 2054, 116) in
  let s55 = ints_set(s54, 2055, 97) in
  let s56 = ints_set(s55, 2056, 114) in
  let s57 = ints_set(s56, 2057, 116) in
  let s58 = ints_set(s57, 2058, 34) in
  let s59 = ints_set(s58, 2059, 58) in
  let s60 = ints_set(s59, 2060, 32) in
  let s61 = ints_set(s60, 2061, 34) in
  let s62 = ints_set(s61, 2062, 92) in
  let s63 = ints_set(s62, 2063, 34) in
  let s64 = ints_set(s63, 2064, 34) in
  let s65 = ints_set(s64, 2065, 125) in
  let s66 = ints_set(s65, 2066, 125) in
  validate(s66, 67);

fn load_v18(s: ints) -> ints =
  validate(s, 0);

fn load_v19(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 32) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 32) in
  let s3 = ints_set(s2, 2003, 10) in
  let s4 = ints_set(s3, 2004, 9) in
  let s5 = ints_set(s4, 2005, 32) in
  let s6 = ints_set(s5, 2006, 32) in
  validate(s6, 7);

fn load_v20(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 91) in
  let s1 = ints_set(s0, 2001, 93) in
  validate(s1, 2);

fn load_v21(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 116) in
  let s1 = ints_set(s0, 2001, 114) in
  let s2 = ints_set(s1, 2002, 117) in
  let s3 = ints_set(s2, 2003, 101) in
  validate(s3, 4);

fn load_v22(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 34) in
  let s1 = ints_set(s0, 2001, 104) in
  let s2 = ints_set(s1, 2002, 101) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 111) in
  let s6 = ints_set(s5, 2006, 34) in
  validate(s6, 7);

fn load_v23(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 49) in
  let s1 = ints_set(s0, 2001, 50) in
  let s2 = ints_set(s1, 2002, 51) in
  validate(s2, 3);

fn load_v24(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  validate(s0, 1);

fn load_v25(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 109) in
  let s3 = ints_set(s2, 2003, 117) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 116) in
  let s6 = ints_set(s5, 2006, 105) in
  let s7 = ints_set(s6, 2007, 112) in
  let s8 = ints_set(s7, 2008, 97) in
  let s9 = ints_set(s8, 2009, 115) in
  let s10 = ints_set(s9, 2010, 115) in
  let s11 = ints_set(s10, 2011, 34) in
  let s12 = ints_set(s11, 2012, 58) in
  let s13 = ints_set(s12, 2013, 32) in
  let s14 = ints_set(s13, 2014, 116) in
  let s15 = ints_set(s14, 2015, 114) in
  let s16 = ints_set(s15, 2016, 117) in
  let s17 = ints_set(s16, 2017, 101) in
  validate(s17, 18);

fn load_v26(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 109) in
  let s3 = ints_set(s2, 2003, 117) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 116) in
  let s6 = ints_set(s5, 2006, 105) in
  let s7 = ints_set(s6, 2007, 112) in
  let s8 = ints_set(s7, 2008, 97) in
  let s9 = ints_set(s8, 2009, 115) in
  let s10 = ints_set(s9, 2010, 115) in
  let s11 = ints_set(s10, 2011, 34) in
  let s12 = ints_set(s11, 2012, 58) in
  let s13 = ints_set(s12, 2013, 32) in
  let s14 = ints_set(s13, 2014, 116) in
  let s15 = ints_set(s14, 2015, 114) in
  let s16 = ints_set(s15, 2016, 117) in
  let s17 = ints_set(s16, 2017, 101) in
  let s18 = ints_set(s17, 2018, 44) in
  let s19 = ints_set(s18, 2019, 125) in
  validate(s19, 20);

fn load_v27(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 112) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 117) in
  let s5 = ints_set(s4, 2005, 103) in
  let s6 = ints_set(s5, 2006, 105) in
  let s7 = ints_set(s6, 2007, 110) in
  let s8 = ints_set(s7, 2008, 115) in
  let s9 = ints_set(s8, 2009, 34) in
  let s10 = ints_set(s9, 2010, 58) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 91) in
  let s13 = ints_set(s12, 2013, 34) in
  let s14 = ints_set(s13, 2014, 112) in
  let s15 = ints_set(s14, 2015, 114) in
  let s16 = ints_set(s15, 2016, 101) in
  let s17 = ints_set(s16, 2017, 115) in
  let s18 = ints_set(s17, 2018, 101) in
  let s19 = ints_set(s18, 2019, 116) in
  let s20 = ints_set(s19, 2020, 45) in
  let s21 = ints_set(s20, 2021, 100) in
  let s22 = ints_set(s21, 2022, 101) in
  let s23 = ints_set(s22, 2023, 102) in
  let s24 = ints_set(s23, 2024, 97) in
  let s25 = ints_set(s24, 2025, 117) in
  let s26 = ints_set(s25, 2026, 108) in
  let s27 = ints_set(s26, 2027, 116) in
  let s28 = ints_set(s27, 2028, 34) in
  let s29 = ints_set(s28, 2029, 44) in
  let s30 = ints_set(s29, 2030, 93) in
  let s31 = ints_set(s30, 2031, 125) in
  validate(s31, 32);

fn load_v28(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 106) in
  let s3 = ints_set(s2, 2003, 115) in
  let s4 = ints_set(s3, 2004, 50) in
  let s5 = ints_set(s4, 2005, 115) in
  let s6 = ints_set(s5, 2006, 118) in
  let s7 = ints_set(s6, 2007, 103) in
  let s8 = ints_set(s7, 2008, 34) in
  let s9 = ints_set(s8, 2009, 58) in
  let s10 = ints_set(s9, 2010, 32) in
  let s11 = ints_set(s10, 2011, 123) in
  let s12 = ints_set(s11, 2012, 34) in
  let s13 = ints_set(s12, 2013, 112) in
  let s14 = ints_set(s13, 2014, 114) in
  let s15 = ints_set(s14, 2015, 101) in
  let s16 = ints_set(s15, 2016, 116) in
  let s17 = ints_set(s16, 2017, 116) in
  let s18 = ints_set(s17, 2018, 121) in
  let s19 = ints_set(s18, 2019, 34) in
  let s20 = ints_set(s19, 2020, 58) in
  let s21 = ints_set(s20, 2021, 32) in
  let s22 = ints_set(s21, 2022, 116) in
  let s23 = ints_set(s22, 2023, 114) in
  let s24 = ints_set(s23, 2024, 117) in
  let s25 = ints_set(s24, 2025, 101) in
  let s26 = ints_set(s25, 2026, 44) in
  let s27 = ints_set(s26, 2027, 125) in
  let s28 = ints_set(s27, 2028, 125) in
  validate(s28, 29);

fn load_v29(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 117) in
  let s3 = ints_set(s2, 2003, 110) in
  let s4 = ints_set(s3, 2004, 107) in
  let s5 = ints_set(s4, 2005, 110) in
  let s6 = ints_set(s5, 2006, 111) in
  let s7 = ints_set(s6, 2007, 119) in
  let s8 = ints_set(s7, 2008, 110) in
  let s9 = ints_set(s8, 2009, 34) in
  let s10 = ints_set(s9, 2010, 58) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 116) in
  let s13 = ints_set(s12, 2013, 114) in
  let s14 = ints_set(s13, 2014, 117) in
  let s15 = ints_set(s14, 2015, 101) in
  let s16 = ints_set(s15, 2016, 125) in
  validate(s16, 17);

fn load_v30(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 109) in
  let s3 = ints_set(s2, 2003, 117) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 116) in
  let s6 = ints_set(s5, 2006, 105) in
  let s7 = ints_set(s6, 2007, 112) in
  let s8 = ints_set(s7, 2008, 97) in
  let s9 = ints_set(s8, 2009, 115) in
  let s10 = ints_set(s9, 2010, 115) in
  let s11 = ints_set(s10, 2011, 34) in
  let s12 = ints_set(s11, 2012, 58) in
  let s13 = ints_set(s12, 2013, 32) in
  let s14 = ints_set(s13, 2014, 116) in
  let s15 = ints_set(s14, 2015, 114) in
  let s16 = ints_set(s15, 2016, 117) in
  let s17 = ints_set(s16, 2017, 101) in
  let s18 = ints_set(s17, 2018, 44) in
  let s19 = ints_set(s18, 2019, 32) in
  let s20 = ints_set(s19, 2020, 34) in
  let s21 = ints_set(s20, 2021, 109) in
  let s22 = ints_set(s21, 2022, 117) in
  let s23 = ints_set(s22, 2023, 108) in
  let s24 = ints_set(s23, 2024, 116) in
  let s25 = ints_set(s24, 2025, 105) in
  let s26 = ints_set(s25, 2026, 112) in
  let s27 = ints_set(s26, 2027, 97) in
  let s28 = ints_set(s27, 2028, 115) in
  let s29 = ints_set(s28, 2029, 115) in
  let s30 = ints_set(s29, 2030, 34) in
  let s31 = ints_set(s30, 2031, 58) in
  let s32 = ints_set(s31, 2032, 32) in
  let s33 = ints_set(s32, 2033, 102) in
  let s34 = ints_set(s33, 2034, 97) in
  let s35 = ints_set(s34, 2035, 108) in
  let s36 = ints_set(s35, 2036, 115) in
  let s37 = ints_set(s36, 2037, 101) in
  let s38 = ints_set(s37, 2038, 125) in
  validate(s38, 39);

fn load_v31(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 116) in
  let s7 = ints_set(s6, 2007, 80) in
  let s8 = ints_set(s7, 2008, 114) in
  let s9 = ints_set(s8, 2009, 101) in
  let s10 = ints_set(s9, 2010, 99) in
  let s11 = ints_set(s10, 2011, 105) in
  let s12 = ints_set(s11, 2012, 115) in
  let s13 = ints_set(s12, 2013, 105) in
  let s14 = ints_set(s13, 2014, 111) in
  let s15 = ints_set(s14, 2015, 110) in
  let s16 = ints_set(s15, 2016, 34) in
  let s17 = ints_set(s16, 2017, 58) in
  let s18 = ints_set(s17, 2018, 32) in
  let s19 = ints_set(s18, 2019, 49) in
  let s20 = ints_set(s19, 2020, 44) in
  let s21 = ints_set(s20, 2021, 32) in
  let s22 = ints_set(s21, 2022, 34) in
  let s23 = ints_set(s22, 2023, 102) in
  let s24 = ints_set(s23, 2024, 108) in
  let s25 = ints_set(s24, 2025, 111) in
  let s26 = ints_set(s25, 2026, 97) in
  let s27 = ints_set(s26, 2027, 116) in
  let s28 = ints_set(s27, 2028, 80) in
  let s29 = ints_set(s28, 2029, 114) in
  let s30 = ints_set(s29, 2030, 101) in
  let s31 = ints_set(s30, 2031, 99) in
  let s32 = ints_set(s31, 2032, 105) in
  let s33 = ints_set(s32, 2033, 115) in
  let s34 = ints_set(s33, 2034, 105) in
  let s35 = ints_set(s34, 2035, 111) in
  let s36 = ints_set(s35, 2036, 110) in
  let s37 = ints_set(s36, 2037, 34) in
  let s38 = ints_set(s37, 2038, 58) in
  let s39 = ints_set(s38, 2039, 32) in
  let s40 = ints_set(s39, 2040, 50) in
  let s41 = ints_set(s40, 2041, 125) in
  validate(s41, 42);

fn load_v32(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 109) in
  let s3 = ints_set(s2, 2003, 117) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 116) in
  let s6 = ints_set(s5, 2006, 105) in
  let s7 = ints_set(s6, 2007, 112) in
  let s8 = ints_set(s7, 2008, 97) in
  let s9 = ints_set(s8, 2009, 115) in
  let s10 = ints_set(s9, 2010, 115) in
  let s11 = ints_set(s10, 2011, 34) in
  let s12 = ints_set(s11, 2012, 58) in
  let s13 = ints_set(s12, 2013, 32) in
  let s14 = ints_set(s13, 2014, 34) in
  let s15 = ints_set(s14, 2015, 116) in
  let s16 = ints_set(s15, 2016, 114) in
  let s17 = ints_set(s16, 2017, 117) in
  let s18 = ints_set(s17, 2018, 101) in
  let s19 = ints_set(s18, 2019, 34) in
  let s20 = ints_set(s19, 2020, 125) in
  validate(s20, 21);

fn load_v33(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 109) in
  let s3 = ints_set(s2, 2003, 117) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 116) in
  let s6 = ints_set(s5, 2006, 105) in
  let s7 = ints_set(s6, 2007, 112) in
  let s8 = ints_set(s7, 2008, 97) in
  let s9 = ints_set(s8, 2009, 115) in
  let s10 = ints_set(s9, 2010, 115) in
  let s11 = ints_set(s10, 2011, 34) in
  let s12 = ints_set(s11, 2012, 58) in
  let s13 = ints_set(s12, 2013, 32) in
  let s14 = ints_set(s13, 2014, 49) in
  let s15 = ints_set(s14, 2015, 125) in
  validate(s15, 16);

fn load_v34(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 109) in
  let s3 = ints_set(s2, 2003, 117) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 116) in
  let s6 = ints_set(s5, 2006, 105) in
  let s7 = ints_set(s6, 2007, 112) in
  let s8 = ints_set(s7, 2008, 97) in
  let s9 = ints_set(s8, 2009, 115) in
  let s10 = ints_set(s9, 2010, 115) in
  let s11 = ints_set(s10, 2011, 34) in
  let s12 = ints_set(s11, 2012, 58) in
  let s13 = ints_set(s12, 2013, 32) in
  let s14 = ints_set(s13, 2014, 110) in
  let s15 = ints_set(s14, 2015, 117) in
  let s16 = ints_set(s15, 2016, 108) in
  let s17 = ints_set(s16, 2017, 108) in
  let s18 = ints_set(s17, 2018, 125) in
  validate(s18, 19);

fn load_v35(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 116) in
  let s7 = ints_set(s6, 2007, 80) in
  let s8 = ints_set(s7, 2008, 114) in
  let s9 = ints_set(s8, 2009, 101) in
  let s10 = ints_set(s9, 2010, 99) in
  let s11 = ints_set(s10, 2011, 105) in
  let s12 = ints_set(s11, 2012, 115) in
  let s13 = ints_set(s12, 2013, 105) in
  let s14 = ints_set(s13, 2014, 111) in
  let s15 = ints_set(s14, 2015, 110) in
  let s16 = ints_set(s15, 2016, 34) in
  let s17 = ints_set(s16, 2017, 58) in
  let s18 = ints_set(s17, 2018, 32) in
  let s19 = ints_set(s18, 2019, 45) in
  let s20 = ints_set(s19, 2020, 49) in
  let s21 = ints_set(s20, 2021, 125) in
  validate(s21, 22);

fn load_v36(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 116) in
  let s7 = ints_set(s6, 2007, 80) in
  let s8 = ints_set(s7, 2008, 114) in
  let s9 = ints_set(s8, 2009, 101) in
  let s10 = ints_set(s9, 2010, 99) in
  let s11 = ints_set(s10, 2011, 105) in
  let s12 = ints_set(s11, 2012, 115) in
  let s13 = ints_set(s12, 2013, 105) in
  let s14 = ints_set(s13, 2014, 111) in
  let s15 = ints_set(s14, 2015, 110) in
  let s16 = ints_set(s15, 2016, 34) in
  let s17 = ints_set(s16, 2017, 58) in
  let s18 = ints_set(s17, 2018, 32) in
  let s19 = ints_set(s18, 2019, 49) in
  let s20 = ints_set(s19, 2020, 49) in
  let s21 = ints_set(s20, 2021, 125) in
  validate(s21, 22);

fn load_v37(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 116) in
  let s7 = ints_set(s6, 2007, 80) in
  let s8 = ints_set(s7, 2008, 114) in
  let s9 = ints_set(s8, 2009, 101) in
  let s10 = ints_set(s9, 2010, 99) in
  let s11 = ints_set(s10, 2011, 105) in
  let s12 = ints_set(s11, 2012, 115) in
  let s13 = ints_set(s12, 2013, 105) in
  let s14 = ints_set(s13, 2014, 111) in
  let s15 = ints_set(s14, 2015, 110) in
  let s16 = ints_set(s15, 2016, 34) in
  let s17 = ints_set(s16, 2017, 58) in
  let s18 = ints_set(s17, 2018, 32) in
  let s19 = ints_set(s18, 2019, 34) in
  let s20 = ints_set(s19, 2020, 50) in
  let s21 = ints_set(s20, 2021, 34) in
  let s22 = ints_set(s21, 2022, 125) in
  validate(s22, 23);

fn load_v38(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 116) in
  let s7 = ints_set(s6, 2007, 80) in
  let s8 = ints_set(s7, 2008, 114) in
  let s9 = ints_set(s8, 2009, 101) in
  let s10 = ints_set(s9, 2010, 99) in
  let s11 = ints_set(s10, 2011, 105) in
  let s12 = ints_set(s11, 2012, 115) in
  let s13 = ints_set(s12, 2013, 105) in
  let s14 = ints_set(s13, 2014, 111) in
  let s15 = ints_set(s14, 2015, 110) in
  let s16 = ints_set(s15, 2016, 34) in
  let s17 = ints_set(s16, 2017, 58) in
  let s18 = ints_set(s17, 2018, 32) in
  let s19 = ints_set(s18, 2019, 116) in
  let s20 = ints_set(s19, 2020, 114) in
  let s21 = ints_set(s20, 2021, 117) in
  let s22 = ints_set(s21, 2022, 101) in
  let s23 = ints_set(s22, 2023, 125) in
  validate(s23, 24);

fn load_v39(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 100) in
  let s3 = ints_set(s2, 2003, 97) in
  let s4 = ints_set(s3, 2004, 116) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 117) in
  let s7 = ints_set(s6, 2007, 114) in
  let s8 = ints_set(s7, 2008, 105) in
  let s9 = ints_set(s8, 2009, 34) in
  let s10 = ints_set(s9, 2010, 58) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 34) in
  let s13 = ints_set(s12, 2013, 115) in
  let s14 = ints_set(s13, 2014, 118) in
  let s15 = ints_set(s14, 2015, 103) in
  let s16 = ints_set(s15, 2016, 34) in
  let s17 = ints_set(s16, 2017, 125) in
  validate(s17, 18);

fn load_v40(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 100) in
  let s3 = ints_set(s2, 2003, 97) in
  let s4 = ints_set(s3, 2004, 116) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 117) in
  let s7 = ints_set(s6, 2007, 114) in
  let s8 = ints_set(s7, 2008, 105) in
  let s9 = ints_set(s8, 2009, 34) in
  let s10 = ints_set(s9, 2010, 58) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 49) in
  let s13 = ints_set(s12, 2013, 50) in
  let s14 = ints_set(s13, 2014, 51) in
  let s15 = ints_set(s14, 2015, 125) in
  validate(s15, 16);

fn load_v41(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 106) in
  let s3 = ints_set(s2, 2003, 115) in
  let s4 = ints_set(s3, 2004, 50) in
  let s5 = ints_set(s4, 2005, 115) in
  let s6 = ints_set(s5, 2006, 118) in
  let s7 = ints_set(s6, 2007, 103) in
  let s8 = ints_set(s7, 2008, 34) in
  let s9 = ints_set(s8, 2009, 58) in
  let s10 = ints_set(s9, 2010, 32) in
  let s11 = ints_set(s10, 2011, 91) in
  let s12 = ints_set(s11, 2012, 93) in
  let s13 = ints_set(s12, 2013, 125) in
  validate(s13, 14);

fn load_v42(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 112) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 117) in
  let s5 = ints_set(s4, 2005, 103) in
  let s6 = ints_set(s5, 2006, 105) in
  let s7 = ints_set(s6, 2007, 110) in
  let s8 = ints_set(s7, 2008, 115) in
  let s9 = ints_set(s8, 2009, 34) in
  let s10 = ints_set(s9, 2010, 58) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 123) in
  let s13 = ints_set(s12, 2013, 125) in
  let s14 = ints_set(s13, 2014, 125) in
  validate(s14, 15);

fn load_v43(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 112) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 117) in
  let s5 = ints_set(s4, 2005, 103) in
  let s6 = ints_set(s5, 2006, 105) in
  let s7 = ints_set(s6, 2007, 110) in
  let s8 = ints_set(s7, 2008, 115) in
  let s9 = ints_set(s8, 2009, 34) in
  let s10 = ints_set(s9, 2010, 58) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 34) in
  let s13 = ints_set(s12, 2013, 112) in
  let s14 = ints_set(s13, 2014, 114) in
  let s15 = ints_set(s14, 2015, 101) in
  let s16 = ints_set(s15, 2016, 115) in
  let s17 = ints_set(s16, 2017, 101) in
  let s18 = ints_set(s17, 2018, 116) in
  let s19 = ints_set(s18, 2019, 45) in
  let s20 = ints_set(s19, 2020, 100) in
  let s21 = ints_set(s20, 2021, 101) in
  let s22 = ints_set(s21, 2022, 102) in
  let s23 = ints_set(s22, 2023, 97) in
  let s24 = ints_set(s23, 2024, 117) in
  let s25 = ints_set(s24, 2025, 108) in
  let s26 = ints_set(s25, 2026, 116) in
  let s27 = ints_set(s26, 2027, 34) in
  let s28 = ints_set(s27, 2028, 125) in
  validate(s28, 29);

fn load_v44(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 109) in
  let s3 = ints_set(s2, 2003, 117) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 116) in
  let s6 = ints_set(s5, 2006, 105) in
  let s7 = ints_set(s6, 2007, 112) in
  let s8 = ints_set(s7, 2008, 97) in
  let s9 = ints_set(s8, 2009, 115) in
  let s10 = ints_set(s9, 2010, 115) in
  let s11 = ints_set(s10, 2011, 34) in
  let s12 = ints_set(s11, 2012, 58) in
  let s13 = ints_set(s12, 2013, 32) in
  let s14 = ints_set(s13, 2014, 116) in
  let s15 = ints_set(s14, 2015, 114) in
  let s16 = ints_set(s15, 2016, 117) in
  let s17 = ints_set(s16, 2017, 125) in
  validate(s17, 18);

fn load_v45(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 100) in
  let s3 = ints_set(s2, 2003, 97) in
  let s4 = ints_set(s3, 2004, 116) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 117) in
  let s7 = ints_set(s6, 2007, 114) in
  let s8 = ints_set(s7, 2008, 105) in
  let s9 = ints_set(s8, 2009, 34) in
  let s10 = ints_set(s9, 2010, 58) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 34) in
  let s13 = ints_set(s12, 2013, 98) in
  let s14 = ints_set(s13, 2014, 97) in
  let s15 = ints_set(s14, 2015, 115) in
  let s16 = ints_set(s15, 2016, 101) in
  let s17 = ints_set(s16, 2017, 54) in
  let s18 = ints_set(s17, 2018, 52) in
  let s19 = ints_set(s18, 2019, 125) in
  validate(s19, 20);

fn load_v46(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 109) in
  let s3 = ints_set(s2, 2003, 117) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 116) in
  let s6 = ints_set(s5, 2006, 105) in
  let s7 = ints_set(s6, 2007, 112) in
  let s8 = ints_set(s7, 2008, 97) in
  let s9 = ints_set(s8, 2009, 115) in
  let s10 = ints_set(s9, 2010, 115) in
  let s11 = ints_set(s10, 2011, 34) in
  let s12 = ints_set(s11, 2012, 58) in
  let s13 = ints_set(s12, 2013, 32) in
  let s14 = ints_set(s13, 2014, 116) in
  let s15 = ints_set(s14, 2015, 114) in
  let s16 = ints_set(s15, 2016, 117) in
  let s17 = ints_set(s16, 2017, 101) in
  let s18 = ints_set(s17, 2018, 125) in
  let s19 = ints_set(s18, 2019, 32) in
  let s20 = ints_set(s19, 2020, 116) in
  let s21 = ints_set(s20, 2021, 114) in
  let s22 = ints_set(s21, 2022, 97) in
  let s23 = ints_set(s22, 2023, 105) in
  let s24 = ints_set(s23, 2024, 108) in
  let s25 = ints_set(s24, 2025, 105) in
  let s26 = ints_set(s25, 2026, 110) in
  let s27 = ints_set(s26, 2027, 103) in
  validate(s27, 28);

fn load_v47(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 123) in
  let s1 = ints_set(s0, 2001, 34) in
  let s2 = ints_set(s1, 2002, 100) in
  let s3 = ints_set(s2, 2003, 97) in
  let s4 = ints_set(s3, 2004, 116) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 117) in
  let s7 = ints_set(s6, 2007, 114) in
  let s8 = ints_set(s7, 2008, 105) in
  let s9 = ints_set(s8, 2009, 34) in
  let s10 = ints_set(s9, 2010, 58) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 34) in
  let s13 = ints_set(s12, 2013, 98) in
  let s14 = ints_set(s13, 2014, 97) in
  let s15 = ints_set(s14, 2015, 115) in
  let s16 = ints_set(s15, 2016, 101) in
  let s17 = ints_set(s16, 2017, 54) in
  let s18 = ints_set(s17, 2018, 52) in
  let s19 = ints_set(s18, 2019, 1) in
  let s20 = ints_set(s19, 2020, 34) in
  let s21 = ints_set(s20, 2021, 125) in
  validate(s21, 22);

fn run_vec(s: ints, idx: int) -> ints =
  idx == 0 ? load_v0(s) :
  idx == 1 ? load_v1(s) :
  idx == 2 ? load_v2(s) :
  idx == 3 ? load_v3(s) :
  idx == 4 ? load_v4(s) :
  idx == 5 ? load_v5(s) :
  idx == 6 ? load_v6(s) :
  idx == 7 ? load_v7(s) :
  idx == 8 ? load_v8(s) :
  idx == 9 ? load_v9(s) :
  idx == 10 ? load_v10(s) :
  idx == 11 ? load_v11(s) :
  idx == 12 ? load_v12(s) :
  idx == 13 ? load_v13(s) :
  idx == 14 ? load_v14(s) :
  idx == 15 ? load_v15(s) :
  idx == 16 ? load_v16(s) :
  idx == 17 ? load_v17(s) :
  idx == 18 ? load_v18(s) :
  idx == 19 ? load_v19(s) :
  idx == 20 ? load_v20(s) :
  idx == 21 ? load_v21(s) :
  idx == 22 ? load_v22(s) :
  idx == 23 ? load_v23(s) :
  idx == 24 ? load_v24(s) :
  idx == 25 ? load_v25(s) :
  idx == 26 ? load_v26(s) :
  idx == 27 ? load_v27(s) :
  idx == 28 ? load_v28(s) :
  idx == 29 ? load_v29(s) :
  idx == 30 ? load_v30(s) :
  idx == 31 ? load_v31(s) :
  idx == 32 ? load_v32(s) :
  idx == 33 ? load_v33(s) :
  idx == 34 ? load_v34(s) :
  idx == 35 ? load_v35(s) :
  idx == 36 ? load_v36(s) :
  idx == 37 ? load_v37(s) :
  idx == 38 ? load_v38(s) :
  idx == 39 ? load_v39(s) :
  idx == 40 ? load_v40(s) :
  idx == 41 ? load_v41(s) :
  idx == 42 ? load_v42(s) :
  idx == 43 ? load_v43(s) :
  idx == 44 ? load_v44(s) :
  idx == 45 ? load_v45(s) :
  idx == 46 ? load_v46(s) :
  idx == 47 ? load_v47(s) :
  s;

fn exp_vec(idx: int) -> int =
  idx == 0 ? 1 :
  idx == 1 ? 1 :
  idx == 2 ? 1 :
  idx == 3 ? 1 :
  idx == 4 ? 1 :
  idx == 5 ? 1 :
  idx == 6 ? 1 :
  idx == 7 ? 1 :
  idx == 8 ? 1 :
  idx == 9 ? 1 :
  idx == 10 ? 1 :
  idx == 11 ? 1 :
  idx == 12 ? 1 :
  idx == 13 ? 1 :
  idx == 14 ? 1 :
  idx == 15 ? 1 :
  idx == 16 ? 1 :
  idx == 17 ? 1 :
  idx == 18 ? 0 :
  idx == 19 ? 0 :
  idx == 20 ? 0 :
  idx == 21 ? 0 :
  idx == 22 ? 0 :
  idx == 23 ? 0 :
  idx == 24 ? 0 :
  idx == 25 ? 0 :
  idx == 26 ? 0 :
  idx == 27 ? 0 :
  idx == 28 ? 0 :
  idx == 29 ? 0 :
  idx == 30 ? 0 :
  idx == 31 ? 0 :
  idx == 32 ? 0 :
  idx == 33 ? 0 :
  idx == 34 ? 0 :
  idx == 35 ? 0 :
  idx == 36 ? 0 :
  idx == 37 ? 0 :
  idx == 38 ? 0 :
  idx == 39 ? 0 :
  idx == 40 ? 0 :
  idx == 41 ? 0 :
  idx == 42 ? 0 :
  idx == 43 ? 0 :
  idx == 44 ? 0 :
  idx == 45 ? 0 :
  idx == 46 ? 0 :
  idx == 47 ? 0 :
  0;

fn test_step(s: ints, idx: int, extra: int) -> ints =
  let s = run_vec(s, idx) in
  let got = ints_get(s, 1099, 0) in
  let ok = got == exp_vec(idx) ? 1 : 0 in
  let s = ints_set(s, 100 + idx, ok) in
  let s = ok == 1 ? ints_set(s, 1, ints_get(s, 1, 0) + 1) : ints_set(s, 2, ints_get(s, 2, 0) + 1) in
  s;

fn main(s: ints) -> ints =
  let s = ints_set(s, 0, 1398163279) in
  let s = ints_set(s, 1, 0) in
  let s = ints_set(s, 2, 0) in
  let s = ints_set(s, 3, 48) in
  let s = iterate(test_step, 48, s, 0) in
  let all_ok = band(ints_get(s, 1, 0) == 48 ? 1 : 0, ints_get(s, 2, 0) == 0 ? 1 : 0) in
  ints_set(s, 4, all_ok);
