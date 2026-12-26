// Autonomous deterministic Pure-GS zero-libc Lua 5.3 / 5.4 binary chunk header verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..63]      : active input byte buffer (0..255 per cell)
//   s[100..133]   : Lua 5.3 64-bit template (34 bytes)
//   s[140..165]   : Lua 5.3 32-bit template (26 bytes)
//   s[170..201]   : Lua 5.4 64-bit template (32 bytes)
//   s[210..233]   : Lua 5.4 32-bit template (24 bytes)
//   s[7900..7907] : parser outputs
//     7900: err (0=OK), 7901: version, 7902: sz_int, 7903: sz_num,
//     7904: num_upvalues, 7905: hdr_len, 7906: format, 7907: buf_len
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: sig_ver_data_ok (1..16), 7941: sizes_trunc_ok (17..30), 7942: endian_upv_ok (31..44)
//     7943: magic (0x4C554135 = 1280655669 "LUA5")
//   s[7944..7987] : per-check flags (1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wr1(s:ints, off:int, b:int) -> ints = w(s, off, b & 255);
fn wr4b(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0 & 255), off + 1, b1 & 255), off + 2, b2 & 255), off + 3, b3 & 255);

fn __l_cp_step(s:ints, i:int, src:int) -> ints = w(s, i, r(s, src + i));
fn load_tpl(s:ints, src:int, n:int) -> ints = iterate(__l_cp_step, n, s, src);

fn reset_out(s:ints, buf_len:int) -> ints =
  w(w(w(w(w(w(w(w(s, 7900, 0), 7901, 0), 7902, 0), 7903, 0), 7904, 0), 7905, 0), 7906, 0), 7907, buf_len);

fn __l_exp_f64(i:int) -> int = i == 5 ? 40 : (i == 6 ? 119 : (i == 7 ? 64 : 0));
fn __l_exp_f32(i:int) -> int = i == 1 ? 64 : (i == 2 ? 185 : (i == 3 ? 67 : 0));
fn __l_exp_int(i:int) -> int = i == 0 ? 120 : (i == 1 ? 86 : 0);

fn __l_chk_upv2(s:ints, upv:int, hdr_len:int) -> ints =
  w(w(w(s, 7904, upv), 7905, hdr_len), 7900, upv > 64 ? 10 : 0);

fn __l_num_step(s:ints, i:int, num_off:int, sz_num:int) -> ints =
  let b = r(s, num_off + i) in
  let want = sz_num == 8 ? __l_exp_f64(i) : __l_exp_f32(i) in
  w(s, 7911, r(s, 7911) + (b != want ? 1 : 0));

fn __l_int_step(s:ints, i:int, int_off:int) -> ints =
  let b = r(s, int_off + i) in
  w(s, 7910, r(s, 7910) + (b != __l_exp_int(i) ? 1 : 0));

fn __l_chk_num_done(s:ints, upv_off:int, bad:int) -> ints =
  bad != 0 ? w(s, 7900, 9) : __l_chk_upv2(s, r(s, upv_off), upv_off + 1);

fn __l_chk_int_done(s:ints, num_off:int, sz_num:int, bad:int) -> ints =
  let s1 = iterate(__l_num_step, sz_num, w(s, 7911, 0), num_off, sz_num) in
  bad != 0 ? w(s, 7900, 8) : __l_chk_num_done(s1, num_off + sz_num, r(s1, 7911));

fn __l_chk_tail(s:ints, int_off:int, sz_int:int, sz_num:int) -> ints =
  let s1 = iterate(__l_int_step, sz_int, w(s, 7910, 0), int_off) in
  __l_chk_int_done(s1, int_off + sz_int, sz_num, r(s1, 7910));

fn __l_chk_sizes_apply(s:ints, buf_len:int, int_off:int, ok:int, sz_lint:int, sz_lnum:int) -> ints =
  let need = int_off + sz_lint + sz_lnum + 1 in
  let err = ok == 0 ? 6 : (buf_len < need ? 7 : 0) in
  let s1 = w(w(w(s, 7902, sz_lint), 7903, sz_lnum), 7900, err) in
  err != 0 ? s1 : __l_chk_tail(s1, int_off, sz_lint, sz_lnum);

fn __l_sz_ok(ver:int, sz_cint:int, sz_szt:int, sz_ins:int, sz_lint:int, sz_lnum:int) -> int =
  let ec = ver == 84 ? 1 : (((sz_cint == 2 || sz_cint == 4 || sz_cint == 8) && (sz_szt == 4 || sz_szt == 8)) ? 1 : 0) in
  (ec != 0 && sz_ins == 4 && (sz_lint == 4 || sz_lint == 8) && (sz_lnum == 4 || sz_lnum == 8)) ? 1 : 0;

fn __l_chk_sizes(s:ints, ver:int, buf_len:int) -> ints =
  let int_off = ver == 83 ? 17 : 15 in
  let sz_cint = ver == 83 ? r(s, 12) : 4 in
  let sz_szt = ver == 83 ? r(s, 13) : 8 in
  let sz_ins = ver == 83 ? r(s, 14) : r(s, 12) in
  let sz_lint = ver == 83 ? r(s, 15) : r(s, 13) in
  let sz_lnum = ver == 83 ? r(s, 16) : r(s, 14) in
  __l_chk_sizes_apply(s, buf_len, int_off, __l_sz_ok(ver, sz_cint, sz_szt, sz_ins, sz_lint, sz_lnum), sz_lint, sz_lnum);

fn __l_hdr_err(s:ints, ver:int, fmt:int, buf_len:int) -> int =
  let sig_bad = (r(s, 0) != 27 || r(s, 1) != 76 || r(s, 2) != 117 || r(s, 3) != 97) ? 1 : 0 in
  let data_bad = (r(s, 6) != 25 || r(s, 7) != 147 || r(s, 8) != 13 || r(s, 9) != 10 || r(s, 10) != 26 || r(s, 11) != 10) ? 1 : 0 in
  sig_bad != 0 ? 2 :
  ((ver != 83 && ver != 84) ? 3 :
  (fmt != 0 ? 4 :
  (data_bad != 0 ? 5 :
  ((ver == 83 && buf_len < 17) ? 1 : 0))));

fn __l_chk_hdr(s:ints, buf_len:int) -> ints =
  let ver = r(s, 4) in
  let fmt = r(s, 5) in
  let err = __l_hdr_err(s, ver, fmt, buf_len) in
  let s1 = w(w(w(s, 7901, ver), 7906, fmt), 7900, err) in
  err != 0 ? s1 : __l_chk_sizes(s1, ver, buf_len);

fn parse_lua(s:ints, buf_len:int) -> ints =
  let s0 = reset_out(s, buf_len) in
  buf_len < 15 ? w(s0, 7900, 1) : __l_chk_hdr(s0, buf_len);

fn init_tpl(s:ints) -> ints =
  let s1 = wr1(wr1(wr4b(wr1(wr1(wr4b(s, 100, 27, 76, 117, 97), 104, 83), 105, 0), 106, 25, 147, 13, 10), 110, 26), 111, 10) in
  let s2 = wr1(wr4b(wr4b(wr4b(wr4b(wr1(wr4b(s1, 112, 4, 8, 4, 8), 116, 8), 117, 120, 86, 0, 0), 121, 0, 0, 0, 0), 125, 0, 0, 0, 0), 129, 0, 40, 119, 64), 133, 1) in
  let s3 = wr1(wr1(wr4b(wr1(wr1(wr4b(s2, 140, 27, 76, 117, 97), 144, 83), 145, 0), 146, 25, 147, 13, 10), 150, 26), 151, 10) in
  let s4 = wr1(wr4b(wr4b(wr1(wr4b(s3, 152, 4, 4, 4, 4), 156, 4), 157, 120, 86, 0, 0), 161, 0, 64, 185, 67), 165, 2) in
  let s5 = wr1(wr1(wr4b(wr1(wr1(wr4b(s4, 170, 27, 76, 117, 97), 174, 84), 175, 0), 176, 25, 147, 13, 10), 180, 26), 181, 10) in
  let s6 = wr1(wr4b(wr4b(wr4b(wr4b(wr1(wr1(wr1(s5, 182, 4), 183, 8), 184, 8), 185, 120, 86, 0, 0), 189, 0, 0, 0, 0), 193, 0, 0, 0, 0), 197, 0, 40, 119, 64), 201, 1) in
  let s7 = wr1(wr1(wr4b(wr1(wr1(wr4b(s6, 210, 27, 76, 117, 97), 214, 84), 215, 0), 216, 25, 147, 13, 10), 220, 26), 221, 10) in
  wr1(wr4b(wr4b(wr1(wr1(wr1(s7, 222, 4), 223, 4), 224, 4), 225, 120, 86, 0, 0), 229, 0, 64, 185, 67), 233, 0);

fn __l_rec(s:ints, id:int, ok:int, p:int, tot:int, ff:int) -> ints =
  w(w(w(w(s, 7943 + id, ok), 7937, p + ok), 7938, tot + 1), 7939, (ok == 0 && ff == 0) ? id : ff);

fn rec(s:ints, id:int, ok:int) -> ints =
  __l_rec(s, id, ok != 0 ? 1 : 0, r(s, 7937), r(s, 7938), r(s, 7939));

fn chk_err(s:ints, id:int, want:int) -> ints =
  rec(s, id, r(s, 7900) == want ? 1 : 0);

fn chk_ok(s:ints, id:int, ver:int, hdr_len:int, upv:int) -> ints =
  rec(s, id, (r(s, 7900) == 0 && r(s, 7901) == ver && r(s, 7905) == hdr_len && r(s, 7904) == upv) ? 1 : 0);

fn t_err(s:ints, id:int, tpl:int, len:int, off:int, val:int, want:int) -> ints =
  chk_err(parse_lua(off < 0 ? load_tpl(s, tpl, 34) : wr1(load_tpl(s, tpl, 34), off, val), len), id, want);

fn t_ok(s:ints, id:int, tpl:int, len:int, ver:int, hdr_len:int, upv:int) -> ints =
  chk_ok(parse_lua(load_tpl(s, tpl, 34), len), id, ver, hdr_len, upv);

fn run_g1(s:ints) -> ints =
  let s1 = t_ok(s, 1, 100, 34, 83, 34, 1) in
  let s2 = t_ok(s1, 2, 170, 32, 84, 32, 1) in
  let s3 = t_ok(s2, 3, 140, 26, 83, 26, 2) in
  let s4 = t_ok(s3, 4, 210, 24, 84, 24, 0) in
  let s5 = t_err(s4, 5, 100, 0, -1, 0, 1) in
  let s6 = t_err(s5, 6, 100, 14, -1, 0, 1) in
  let s7 = t_err(s6, 7, 100, 16, -1, 0, 1) in
  let s8 = t_err(s7, 8, 100, 34, 0, 28, 2) in
  let s9 = t_err(s8, 9, 170, 32, 1, 77, 2) in
  let s10 = t_err(s9, 10, 170, 32, 3, 98, 2) in
  let s11 = t_err(s10, 11, 100, 34, 4, 82, 3) in
  let s12 = t_err(s11, 12, 170, 32, 4, 85, 3) in
  let s13 = t_err(s12, 13, 100, 34, 5, 1, 4) in
  let s14 = t_err(s13, 14, 170, 32, 6, 24, 5) in
  let s15 = t_err(s14, 15, 100, 34, 9, 13, 5) in
  t_err(s15, 16, 170, 32, 11, 0, 5);

fn run_g2(s:ints) -> ints =
  let s1 = t_err(s, 17, 100, 34, 12, 3, 6) in
  let s2 = t_err(s1, 18, 100, 34, 12, 16, 6) in
  let s3 = chk_ok(parse_lua(wr1(load_tpl(s2, 100, 34), 12, 2), 34), 19, 83, 34, 1) in
  let s4 = t_err(s3, 20, 100, 34, 13, 2, 6) in
  let s5 = t_err(s4, 21, 100, 34, 14, 8, 6) in
  let s6 = t_err(s5, 22, 100, 34, 15, 2, 6) in
  let s7 = t_err(s6, 23, 100, 34, 16, 16, 6) in
  let s8 = t_err(s7, 24, 170, 32, 12, 2, 6) in
  let s9 = t_err(s8, 25, 170, 32, 13, 1, 6) in
  let s10 = t_err(s9, 26, 170, 32, 14, 2, 6) in
  let s11 = t_err(s10, 27, 100, 33, -1, 0, 7) in
  let s12 = t_err(s11, 28, 170, 31, -1, 0, 7) in
  let s13 = t_err(s12, 29, 140, 25, -1, 0, 7) in
  t_err(s13, 30, 210, 23, -1, 0, 7);

fn run_g3(s:ints) -> ints =
  let s1 = t_err(s, 31, 100, 34, 17, 121, 8) in
  let s2 = t_err(s1, 32, 100, 34, 18, 87, 8) in
  let s3 = t_err(s2, 33, 100, 34, 24, 1, 8) in
  let s4 = t_err(s3, 34, 170, 32, 15, 86, 8) in
  let s5 = t_err(s4, 35, 210, 24, 18, 255, 8) in
  let s6 = t_err(s5, 36, 100, 34, 32, 65, 9) in
  let s7 = t_err(s6, 37, 100, 34, 30, 41, 9) in
  let s8 = t_err(s7, 38, 170, 32, 23, 1, 9) in
  let s9 = t_err(s8, 39, 140, 26, 24, 68, 9) in
  let s10 = t_err(s9, 40, 210, 24, 20, 65, 9) in
  let s11 = chk_ok(parse_lua(wr1(load_tpl(s10, 100, 34), 33, 64), 34), 41, 83, 34, 64) in
  let s12 = t_err(s11, 42, 100, 34, 33, 65, 10) in
  let s13 = t_err(s12, 43, 170, 32, 31, 255, 10) in
  chk_ok(parse_lua(wr1(load_tpl(s13, 170, 32), 31, 64), 64), 44, 84, 32, 64);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_main_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1280655669);

fn __l_main_end(s:ints) -> ints =
  __l_main_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = init_tpl(w(w(w(s, 7937, 0), 7938, 0), 7939, 0)) in
  let s1 = run_g3(run_g2(run_g1(s0))) in
  let s2 = iterate(group_ok_step, 16, w(s1, 7940, 1), 7944, 7940) in
  let s3 = iterate(group_ok_step, 14, w(s2, 7941, 1), 7960, 7941) in
  let s4 = iterate(group_ok_step, 14, w(s3, 7942, 1), 7974, 7942) in
  __l_main_end(s4);
