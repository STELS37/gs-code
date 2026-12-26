// GS-CODE-PURE-GS-HDR-RGBE-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc Radiance RGBE (.hdr) header & scanline framing verifier.
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Single-use __l_N helpers, branchless commits, avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..4095    : input byte buffer (1 byte per int slot, 0..255)
//   7800       : valid (1=PASS, 0=REJECT)
//   7801       : err_code
//                0=OK, 1=ERR_MAGIC, 2=ERR_INFO_CTRL, 3=ERR_INFO_CAP (>32 lines),
//                4=ERR_FMT_DUP, 5=ERR_FMT_VAL, 6=ERR_FMT_MISS, 7=ERR_NO_BLANK,
//                8=ERR_RES_TRUNC, 9=ERR_RES_SYNTAX, 10=ERR_RES_BOUNDS,
//                11=ERR_SCAN_TRUNC, 12=ERR_SCAN_RLE_WIDTH, 13=ERR_SCAN_RLE_DATA,
//                14=ERR_SCAN_UNCOMP_LEN, 15=ERR_INFO_LINE_LEN (>256)
//   7802       : magic_type (1=RADIANCE, 2=RGBE)
//   7803       : fmt_type (1=32-bit_rle_rgbe, 2=32-bit_rle_xyze)
//   7804       : info_lines
//   7805       : y_sign (1='-', 2='+')
//   7806       : x_sign (1='-', 2='+')
//   7807       : height
//   7808       : width
//   7809       : scan_pos
//   7810       : scan_mode (1=RLE_NEW, 2=UNCOMPRESSED)
//   7811       : rle_bytes_consumed
//   7812       : has_format
//   7813       : res_phase
//   7814       : pos
//   7815       : buf_len
//   7816       : done
//   7817       : stop_err
//   7818       : line_start
//   7819       : line_end
//   7820       : rle_ch
//   7821       : rle_px
//   7822       : rle_pos
//   7823       : acc_num
//   7824       : num_digits
//   7936..7985 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn b(s:ints, i:int) -> int = (i >= 0 && i < 4096) ? r(s, i) : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_printable_info_byte(c:int) -> int = ((c >= 32 && c <= 126) || c == 9) ? 1 : 0;

// "#?RADIANCE\n" = 11 bytes
fn match_radiance(s:ints, n:int) -> int =
  (n >= 11 &&
   b(s, 0) == 35 && b(s, 1) == 63 && b(s, 2) == 82 && b(s, 3) == 65 &&
   b(s, 4) == 68 && b(s, 5) == 73 && b(s, 6) == 65 && b(s, 7) == 78 &&
   b(s, 8) == 67 && b(s, 9) == 69 && b(s, 10) == 10) ? 1 : 0;

// "#?RGBE\n" = 7 bytes
fn match_rgbe(s:ints, n:int) -> int =
  (n >= 7 &&
   b(s, 0) == 35 && b(s, 1) == 63 && b(s, 2) == 82 && b(s, 3) == 71 &&
   b(s, 4) == 66 && b(s, 5) == 69 && b(s, 6) == 10) ? 1 : 0;

// "FORMAT=" = 7 bytes
fn is_format_prefix(s:ints, st:int, ln:int) -> int =
  (ln >= 7 &&
   b(s, st + 0) == 70 && b(s, st + 1) == 79 && b(s, st + 2) == 82 &&
   b(s, st + 3) == 77 && b(s, st + 4) == 65 && b(s, st + 5) == 84 &&
   b(s, st + 6) == 61) ? 1 : 0;

// "32-bit_rle_" = 11 bytes
fn is_fmt_common(s:ints, st:int) -> int =
  (b(s, st + 7) == 51 && b(s, st + 8) == 50 && b(s, st + 9) == 45 &&
   b(s, st + 10) == 98 && b(s, st + 11) == 105 && b(s, st + 12) == 116 &&
   b(s, st + 13) == 95 && b(s, st + 14) == 114 && b(s, st + 15) == 108 &&
   b(s, st + 16) == 101 && b(s, st + 17) == 95) ? 1 : 0;

// 1="FORMAT=32-bit_rle_rgbe", 2="FORMAT=32-bit_rle_xyze", 0=other
fn fmt_kind(s:ints, st:int, ln:int) -> int =
  let ok_base = (ln == 22 && is_format_prefix(s, st, ln) == 1 && is_fmt_common(s, st) == 1) ? 1 : 0 in
  let is_rgbe = (ok_base == 1 &&
                 b(s, st + 18) == 114 && b(s, st + 19) == 103 &&
                 b(s, st + 20) == 98 && b(s, st + 21) == 101) ? 1 : 0 in
  let is_xyze = (ok_base == 1 &&
                 b(s, st + 18) == 120 && b(s, st + 19) == 121 &&
                 b(s, st + 20) == 122 && b(s, st + 21) == 101) ? 1 : 0 in
  is_rgbe == 1 ? 1 : (is_xyze == 1 ? 2 : 0);

// ---- Phase 1: Info header lines ----

fn __l_info_commit(s:ints, n_pos:int, n_st:int, n_lines:int, n_has_f:int, n_fmt_t:int, n_done:int, n_err:int) -> ints =
  let s1 = w(s, 7814, n_pos) in
  let s2 = w(s1, 7818, n_st) in
  let s3 = w(s2, 7804, n_lines) in
  let s4 = w(s3, 7812, n_has_f) in
  let s5 = w(s4, 7803, n_fmt_t) in
  let s6 = w(s5, 7816, n_done) in
  w(s6, 7817, n_err);

fn __l_info_step(s:ints, i:int, ctx:int) -> ints =
  let n = r(s, 7815) in
  let cur = r(s, 7814) in
  let done = r(s, 7816) in
  let err0 = r(s, 7817) in
  let st = r(s, 7818) in
  let lines = r(s, 7804) in
  let has_f = r(s, 7812) in
  let fmt_t = r(s, 7803) in
  let active = (done == 0 && err0 == 0 && cur < n) ? 1 : 0 in
  let ch = active == 1 ? b(s, cur) : 0 in
  let is_nl = (active == 1 && ch == 10) ? 1 : 0 in
  let ln = cur - st in
  let bad_ctrl = (active == 1 && is_nl == 0 && is_printable_info_byte(ch) == 0) ? 1 : 0 in
  let bad_len_mid = (active == 1 && is_nl == 0 && ln >= 256) ? 1 : 0 in
  let is_blank = (is_nl == 1 && ln == 0) ? 1 : 0 in
  let is_nonblank = (is_nl == 1 && ln > 0) ? 1 : 0 in
  let bad_len_nl = (is_nonblank == 1 && ln > 256) ? 1 : 0 in
  let bad_cap = (is_nonblank == 1 && lines >= 32) ? 1 : 0 in
  let is_fmt = (is_nonblank == 1 && is_format_prefix(s, st, ln) == 1) ? 1 : 0 in
  let f_dup = (is_fmt == 1 && has_f == 1) ? 1 : 0 in
  let fk = (is_fmt == 1 && has_f == 0) ? fmt_kind(s, st, ln) : 0 in
  let f_bad = (is_fmt == 1 && has_f == 0 && fk == 0) ? 1 : 0 in
  let f_good = (is_fmt == 1 && has_f == 0 && fk > 0) ? 1 : 0 in
  let e1 = bad_ctrl == 1 ? 2 : 0 in
  let e2 = (e1 == 0 && bad_len_mid == 1) ? 15 : e1 in
  let e3 = (e2 == 0 && bad_len_nl == 1) ? 15 : e2 in
  let e4 = (e3 == 0 && bad_cap == 1) ? 3 : e3 in
  let e5 = (e4 == 0 && f_dup == 1) ? 4 : e4 in
  let e6 = (e5 == 0 && f_bad == 1) ? 5 : e5 in
  let n_err = err0 != 0 ? err0 : e6 in
  let n_pos = (active == 1 && n_err == 0) ? (cur + 1) : cur in
  let n_st = (is_nl == 1 && n_err == 0) ? (cur + 1) : st in
  let n_lines = (is_nonblank == 1 && n_err == 0) ? (lines + 1) : lines in
  let n_has_f = (f_good == 1 && n_err == 0) ? 1 : has_f in
  let n_fmt_t = (f_good == 1 && n_err == 0) ? fk : fmt_t in
  let n_done = (is_blank == 1 && n_err == 0) ? 1 : done in
  __l_info_commit(s, n_pos, n_st, n_lines, n_has_f, n_fmt_t, n_done, n_err);

fn __l_parse_info(s:ints, start_pos:int, n:int) -> ints =
  let s1 = __l_info_commit(s, start_pos, start_pos, 0, 0, 0, 0, 0) in
  let s2 = w(s1, 7815, n) in
  let rem = n - start_pos in
  let s3 = rem > 0 ? iterate(__l_info_step, rem, s2, 0) : s2 in
  let err0 = r(s3, 7817) in
  let done = r(s3, 7816) in
  let has_f = r(s3, 7812) in
  let e_post = (err0 == 0 && done == 0) ? 7 : ((err0 == 0 && done == 1 && has_f == 0) ? 6 : err0) in
  w(s3, 7817, e_post);

// ---- Phase 2: Resolution line "(-|+)Y <h> (-|+)X <w>\n" ----

fn __l_res_commit_a(s:ints, n_pos:int, n_phase:int, n_ys:int, n_xs:int, n_h:int) -> ints =
  let s1 = w(s, 7814, n_pos) in
  let s2 = w(s1, 7813, n_phase) in
  let s3 = w(s2, 7805, n_ys) in
  let s4 = w(s3, 7806, n_xs) in
  w(s4, 7807, n_h);

fn __l_res_commit_b(s:ints, n_w:int, n_acc:int, n_dig:int, n_done:int, n_err:int) -> ints =
  let s1 = w(s, 7808, n_w) in
  let s2 = w(s1, 7823, n_acc) in
  let s3 = w(s2, 7824, n_dig) in
  let s4 = w(s3, 7816, n_done) in
  w(s4, 7817, n_err);

fn __l_res_step(s:ints, i:int, ctx:int) -> ints =
  let n = r(s, 7815) in
  let cur = r(s, 7814) in
  let phase = r(s, 7813) in
  let ys = r(s, 7805) in
  let xs = r(s, 7806) in
  let h = r(s, 7807) in
  let w0 = r(s, 7808) in
  let acc = r(s, 7823) in
  let dig = r(s, 7824) in
  let done = r(s, 7816) in
  let err0 = r(s, 7817) in
  let active = (done == 0 && err0 == 0 && cur < n) ? 1 : 0 in
  let ch = active == 1 ? b(s, cur) : 0 in
  let p0_ok = (active == 1 && phase == 0 && (ch == 45 || ch == 43)) ? 1 : 0 in
  let p0_ys = p0_ok == 1 ? (ch == 45 ? 1 : 2) : ys in
  let p0_err = (active == 1 && phase == 0 && p0_ok == 0) ? 9 : 0 in
  let p1_ok = (active == 1 && phase == 1 && ch == 89) ? 1 : 0 in
  let p1_err = (active == 1 && phase == 1 && p1_ok == 0) ? 9 : 0 in
  let p2_ok = (active == 1 && phase == 2 && ch == 32) ? 1 : 0 in
  let p2_err = (active == 1 && phase == 2 && p2_ok == 0) ? 9 : 0 in
  let p3_is_d = (active == 1 && phase == 3 && is_digit(ch) == 1) ? 1 : 0 in
  let p3_is_sp = (active == 1 && phase == 3 && ch == 32) ? 1 : 0 in
  let p3_lead0 = (p3_is_d == 1 && dig == 0 && ch == 48) ? 1 : 0 in
  let p3_ovf = (p3_is_d == 1 && (acc > 16384 || (acc * 10 + (ch - 48)) > 16384)) ? 1 : 0 in
  let p3_sp_bad_syn = (p3_is_sp == 1 && dig == 0) ? 1 : 0 in
  let p3_sp_bad_bnd = (p3_is_sp == 1 && dig > 0 && (acc < 1 || acc > 16384)) ? 1 : 0 in
  let p3_other = (active == 1 && phase == 3 && p3_is_d == 0 && p3_is_sp == 0) ? 1 : 0 in
  let p3_err = (p3_lead0 == 1 || p3_sp_bad_syn == 1 || p3_other == 1) ? 9 : ((p3_ovf == 1 || p3_sp_bad_bnd == 1) ? 10 : 0) in
  let p4_ok = (active == 1 && phase == 4 && (ch == 45 || ch == 43)) ? 1 : 0 in
  let p4_xs = p4_ok == 1 ? (ch == 45 ? 1 : 2) : xs in
  let p4_err = (active == 1 && phase == 4 && p4_ok == 0) ? 9 : 0 in
  let p5_ok = (active == 1 && phase == 5 && ch == 88) ? 1 : 0 in
  let p5_err = (active == 1 && phase == 5 && p5_ok == 0) ? 9 : 0 in
  let p6_ok = (active == 1 && phase == 6 && ch == 32) ? 1 : 0 in
  let p6_err = (active == 1 && phase == 6 && p6_ok == 0) ? 9 : 0 in
  let p7_is_d = (active == 1 && phase == 7 && is_digit(ch) == 1) ? 1 : 0 in
  let p7_is_nl = (active == 1 && phase == 7 && ch == 10) ? 1 : 0 in
  let p7_lead0 = (p7_is_d == 1 && dig == 0 && ch == 48) ? 1 : 0 in
  let p7_ovf = (p7_is_d == 1 && (acc > 16384 || (acc * 10 + (ch - 48)) > 16384)) ? 1 : 0 in
  let p7_nl_bad_syn = (p7_is_nl == 1 && dig == 0) ? 1 : 0 in
  let p7_nl_bad_bnd = (p7_is_nl == 1 && dig > 0 && (acc < 1 || acc > 16384)) ? 1 : 0 in
  let p7_other = (active == 1 && phase == 7 && p7_is_d == 0 && p7_is_nl == 0) ? 1 : 0 in
  let p7_err = (p7_lead0 == 1 || p7_nl_bad_syn == 1 || p7_other == 1) ? 9 : ((p7_ovf == 1 || p7_nl_bad_bnd == 1) ? 10 : 0) in
  let se1 = p0_err != 0 ? p0_err : (p1_err != 0 ? p1_err : (p2_err != 0 ? p2_err : p3_err)) in
  let se2 = p4_err != 0 ? p4_err : (p5_err != 0 ? p5_err : (p6_err != 0 ? p6_err : p7_err)) in
  let step_err = se1 != 0 ? se1 : se2 in
  let n_err = err0 != 0 ? err0 : step_err in
  let n_pos = (active == 1 && n_err == 0) ? (cur + 1) : cur in
  let np1 = p0_ok == 1 ? 1 : (p1_ok == 1 ? 2 : (p2_ok == 1 ? 3 : (p3_is_sp == 1 ? 4 : -1))) in
  let np2 = p4_ok == 1 ? 5 : (p5_ok == 1 ? 6 : (p6_ok == 1 ? 7 : phase)) in
  let n_phase = n_err != 0 ? phase : (np1 >= 0 ? np1 : np2) in
  let n_ys = n_err == 0 ? p0_ys : ys in
  let n_xs = n_err == 0 ? p4_xs : xs in
  let n_h = (n_err == 0 && p3_is_sp == 1) ? acc : h in
  let n_w = (n_err == 0 && p7_is_nl == 1) ? acc : w0 in
  let n_acc = n_err != 0 ? acc : ((p3_is_d == 1 || p7_is_d == 1) ? (acc * 10 + (ch - 48)) : ((p3_is_sp == 1 || p7_is_nl == 1) ? 0 : acc)) in
  let n_dig = n_err != 0 ? dig : ((p3_is_d == 1 || p7_is_d == 1) ? (dig + 1) : ((p3_is_sp == 1 || p7_is_nl == 1) ? 0 : dig)) in
  let n_done = (n_err == 0 && p7_is_nl == 1) ? 1 : done in
  let s1 = __l_res_commit_a(s, n_pos, n_phase, n_ys, n_xs, n_h) in
  __l_res_commit_b(s1, n_w, n_acc, n_dig, n_done, n_err);

fn __l_parse_res(s:ints, start_pos:int, n:int) -> ints =
  let s0 = __l_res_commit_a(s, start_pos, 0, 0, 0, 0) in
  let s1 = __l_res_commit_b(s0, 0, 0, 0, 0, 0) in
  let s2 = w(s1, 7815, n) in
  let rem = n - start_pos in
  let s3 = rem > 0 ? iterate(__l_res_step, rem, s2, 0) : w(s2, 7817, 8) in
  let err0 = r(s3, 7817) in
  let done = r(s3, 7816) in
  let e_post = (err0 == 0 && done == 0) ? 8 : err0 in
  w(s3, 7817, e_post);

// ---- Phase 3: Scanline framing (new-style RLE or uncompressed) ----

fn __l_rle_commit(s:ints, n_pos:int, n_ch:int, n_px:int, n_done:int, n_err:int) -> ints =
  let s1 = w(s, 7822, n_pos) in
  let s2 = w(s1, 7820, n_ch) in
  let s3 = w(s2, 7821, n_px) in
  let s4 = w(s3, 7816, n_done) in
  w(s4, 7817, n_err);

fn __l_rle_step(s:ints, i:int, ctx:int) -> ints =
  let n = r(s, 7815) in
  let wd = r(s, 7808) in
  let pos = r(s, 7822) in
  let ch = r(s, 7820) in
  let px = r(s, 7821) in
  let done = r(s, 7816) in
  let err0 = r(s, 7817) in
  let active = (done == 0 && err0 == 0) ? 1 : 0 in
  let need_hdr = (active == 1 && pos < n) ? 1 : 0 in
  let trunc_hdr = (active == 1 && pos >= n) ? 1 : 0 in
  let cnt = need_hdr == 1 ? b(s, pos) : 0 in
  let is_run = (need_hdr == 1 && cnt > 128) ? 1 : 0 in
  let is_lit = (need_hdr == 1 && cnt > 0 && cnt < 128) ? 1 : 0 in
  let bad_cnt = (need_hdr == 1 && (cnt == 0 || cnt == 128)) ? 1 : 0 in
  let rlen = is_run == 1 ? (cnt - 128) : (is_lit == 1 ? cnt : 0) in
  let adv = is_run == 1 ? 2 : (is_lit == 1 ? (1 + cnt) : 0) in
  let bad_trunc = ((is_run == 1 || is_lit == 1) && (pos + adv > n)) ? 1 : 0 in
  let bad_ovf = ((is_run == 1 || is_lit == 1) && bad_trunc == 0 && (px + rlen > wd)) ? 1 : 0 in
  let step_err = (trunc_hdr == 1 || bad_cnt == 1 || bad_trunc == 1 || bad_ovf == 1) ? 13 : 0 in
  let n_err = err0 != 0 ? err0 : step_err in
  let ok_adv = (active == 1 && n_err == 0) ? 1 : 0 in
  let next_pos = ok_adv == 1 ? (pos + adv) : pos in
  let next_px_raw = ok_adv == 1 ? (px + rlen) : px in
  let ch_finished = (ok_adv == 1 && next_px_raw == wd) ? 1 : 0 in
  let next_ch = ch_finished == 1 ? (ch + 1) : ch in
  let next_px = ch_finished == 1 ? 0 : next_px_raw in
  let n_done = (ch_finished == 1 && next_ch == 4) ? 1 : done in
  __l_rle_commit(s, next_pos, next_ch, next_px, n_done, n_err);

fn __l_parse_scan_rle(s:ints, sp:int, n:int, wd:int) -> ints =
  let enough = (sp + 4 <= n) ? 1 : 0 in
  let b2 = enough == 1 ? b(s, sp + 2) : 0 in
  let b3 = enough == 1 ? b(s, sp + 3) : 0 in
  let rle_w = b2 * 256 + b3 in
  let bad_w = (enough == 1 && (wd < 8 || wd > 32767 || rle_w != wd)) ? 1 : 0 in
  let s1 = w(s, 7810, 1) in
  let s2 = w(s1, 7815, n) in
  let s3 = __l_rle_commit(s2, sp + 4, 0, 0, 0, bad_w == 1 ? 12 : 0) in
  let max_steps = n - (sp + 4) in
  let s4 = (bad_w == 0 && max_steps > 0) ? iterate(__l_rle_step, max_steps, s3, 0) : w(s3, 7817, bad_w == 1 ? 12 : 13) in
  let err0 = r(s4, 7817) in
  let done = r(s4, 7816) in
  let end_pos = r(s4, 7822) in
  let e_post = (err0 == 0 && done == 0) ? 13 : ((err0 == 0 && end_pos != n) ? 13 : err0) in
  let consumed = e_post == 0 ? (end_pos - sp) : 0 in
  let s5 = w(s4, 7811, consumed) in
  w(s5, 7817, e_post);

fn __l_parse_scan_uncomp(s:ints, sp:int, n:int, wd:int) -> ints =
  let need = wd * 4 in
  let rem = n - sp in
  let ok = rem == need ? 1 : 0 in
  let s1 = w(s, 7810, 2) in
  let s2 = w(s1, 7811, ok == 1 ? need : 0) in
  w(s2, 7817, ok == 1 ? 0 : 14);

fn __l_parse_scan(s:ints, sp:int, n:int) -> ints =
  let wd = r(s, 7808) in
  let rem = n - sp in
  let is_rle = (rem >= 2 && b(s, sp) == 2 && b(s, sp + 1) == 2) ? 1 : 0 in
  rem <= 0 ? w(s, 7817, 11) :
    (is_rle == 1 ? __l_parse_scan_rle(s, sp, n, wd) : __l_parse_scan_uncomp(s, sp, n, wd));

// ---- Top-level parser (bottom-up, no forward calls) ----

fn __l_reset_state(s:ints, n:int) -> ints =
  let s1 = w(s, 7800, 0) in
  let s2 = w(s1, 7801, 0) in
  let s3 = w(s2, 7802, 0) in
  let s4 = w(s3, 7803, 0) in
  let s5 = w(s4, 7804, 0) in
  let s6 = w(s5, 7805, 0) in
  let s7 = w(s6, 7806, 0) in
  let s8 = w(s7, 7807, 0) in
  let s9 = w(s8, 7808, 0) in
  let s10 = w(s9, 7809, 0) in
  let s11 = w(s10, 7810, 0) in
  let s12 = w(s11, 7811, 0) in
  w(s12, 7815, n);

fn __l_parse_after_res(s:ints, scan_start:int, n:int) -> ints =
  let s5 = __l_parse_scan(s, scan_start, n) in
  let e5 = r(s5, 7817) in
  let s6 = w(s5, 7801, e5) in
  w(s6, 7800, e5 == 0 ? 1 : 0);

fn __l_parse_after_info(s:ints, res_start:int, n:int) -> ints =
  let s3 = __l_parse_res(s, res_start, n) in
  let e3 = r(s3, 7817) in
  let scan_start = r(s3, 7814) in
  let s4 = w(s3, 7809, scan_start) in
  e3 != 0 ? w(s4, 7801, e3) : __l_parse_after_res(s4, scan_start, n);

fn __l_parse_after_magic(s:ints, info_start:int, n:int) -> ints =
  let s2 = __l_parse_info(s, info_start, n) in
  let e2 = r(s2, 7817) in
  let res_start = r(s2, 7814) in
  e2 != 0 ? w(s2, 7801, e2) : __l_parse_after_info(s2, res_start, n);

fn parse_hdr(s:ints, n:int) -> ints =
  let s0 = __l_reset_state(s, n) in
  let is_rad = match_radiance(s0, n) in
  let is_rgbe = is_rad == 1 ? 0 : match_rgbe(s0, n) in
  let mtype = is_rad == 1 ? 1 : (is_rgbe == 1 ? 2 : 0) in
  let info_start = is_rad == 1 ? 11 : (is_rgbe == 1 ? 7 : 0) in
  let s1 = w(s0, 7802, mtype) in
  mtype == 0 ? w(s1, 7801, 1) : __l_parse_after_magic(s1, info_start, n);

// ---- Test buffer builders ----

fn put4(s:ints, o:int, a:int, b0:int, c:int, d:int) -> ints =
  let s1 = w(s, o + 0, a) in
  let s2 = w(s1, o + 1, b0) in
  let s3 = w(s2, o + 2, c) in
  w(s3, o + 3, d);

fn put_magic_rad(s:ints) -> ints =
  let s1 = put4(s, 0, 35, 63, 82, 65) in
  let s2 = put4(s1, 4, 68, 73, 65, 78) in
  let s3 = w(s2, 8, 67) in
  let s4 = w(s3, 9, 69) in
  w(s4, 10, 10);

fn put_magic_rgbe(s:ints) -> ints =
  let s1 = put4(s, 0, 35, 63, 82, 71) in
  let s2 = w(s1, 4, 66) in
  let s3 = w(s2, 5, 69) in
  w(s3, 6, 10);

fn put_fmt_rgbe(s:ints, o:int) -> ints =
  let s1 = put4(s, o, 70, 79, 82, 77) in
  let s2 = put4(s1, o + 4, 65, 84, 61, 51) in
  let s3 = put4(s2, o + 8, 50, 45, 98, 105) in
  let s4 = put4(s3, o + 12, 116, 95, 114, 108) in
  let s5 = put4(s4, o + 16, 101, 95, 114, 103) in
  let s6 = w(s5, o + 20, 98) in
  let s7 = w(s6, o + 21, 101) in
  w(s7, o + 22, 10);

fn put_fmt_xyze(s:ints, o:int) -> ints =
  let s1 = put_fmt_rgbe(s, o) in
  let s2 = w(s1, o + 18, 120) in
  let s3 = w(s2, o + 19, 121) in
  let s4 = w(s3, o + 20, 122) in
  w(s4, o + 21, 101);

fn put_exp(s:ints, o:int) -> ints =
  let s1 = put4(s, o, 69, 88, 80, 79) in
  let s2 = put4(s1, o + 4, 83, 85, 82, 69) in
  let s3 = put4(s2, o + 8, 61, 49, 46, 48) in
  w(s3, o + 12, 10);

fn put_res_1x8(s:ints, o:int) -> ints =
  let s1 = put4(s, o, 45, 89, 32, 49) in
  let s2 = put4(s1, o + 4, 32, 43, 88, 32) in
  let s3 = w(s2, o + 8, 56) in
  w(s3, o + 9, 10);

fn put_res_1x4(s:ints, o:int) -> ints =
  let s1 = put_res_1x8(s, o) in
  w(s1, o + 8, 52);

fn put_rle8_ok(s:ints, o:int) -> ints =
  let s1 = put4(s, o, 2, 2, 0, 8) in
  let s2 = put4(s1, o + 4, 136, 10, 136, 20) in
  put4(s2, o + 8, 136, 30, 136, 128);

fn build_rad_rle8(s:ints) -> ints =
  let s1 = put_magic_rad(s) in
  let s2 = put_fmt_rgbe(s1, 11) in
  let s3 = w(s2, 34, 10) in
  let s4 = put_res_1x8(s3, 35) in
  put_rle8_ok(s4, 45);

fn build_rgbe_xyze_rle8(s:ints) -> ints =
  let s1 = put_magic_rgbe(s) in
  let s2 = put_fmt_xyze(s1, 7) in
  let s3 = w(s2, 30, 10) in
  let s4 = put_res_1x8(s3, 31) in
  put_rle8_ok(s4, 41);

fn put_uncomp4(s:ints, o:int) -> ints =
  let s1 = put4(s, o, 100, 110, 120, 128) in
  let s2 = put4(s1, o + 4, 101, 111, 121, 128) in
  let s3 = put4(s2, o + 8, 102, 112, 122, 128) in
  put4(s3, o + 12, 103, 113, 123, 128);

fn build_rad_uncomp4(s:ints) -> ints =
  let s1 = put_magic_rad(s) in
  let s2 = put_fmt_rgbe(s1, 11) in
  let s3 = w(s2, 34, 10) in
  let s4 = put_res_1x4(s3, 35) in
  put_uncomp4(s4, 45);

fn __l_fill_byte(s:ints, i:int, ctx:int) -> ints =
  let base = ctx / 256 in
  let val = ctx - base * 256 in
  w(s, base + i, val);

fn fill_range(s:ints, base:int, len:int, val:int) -> ints =
  iterate(__l_fill_byte, len, s, base * 256 + val);

fn __l_put_a_nl(s:ints, i:int, ctx:int) -> ints =
  let s1 = w(s, ctx + i * 2, 65) in
  w(s1, ctx + i * 2 + 1, 10);

fn __l_put_lit8_ch(s:ints, ch:int, base:int) -> ints =
  let o = base + ch * 9 in
  let s1 = w(s, o, 8) in
  let s2 = put4(s1, o + 1, 1, 2, 3, 4) in
  put4(s2, o + 5, 5, 6, 7, 8);

fn rec(s:ints, tid:int, ok:int) -> ints = w(s, 7943 + tid, ok);

fn chk_valid(s:ints, tid:int, n:int, exp_m:int, exp_f:int, exp_h:int, exp_w:int, exp_mode:int, exp_cons:int) -> ints =
  let s1 = parse_hdr(s, n) in
  let ok = (r(s1, 7800) == 1 &&
            r(s1, 7801) == 0 &&
            r(s1, 7802) == exp_m &&
            r(s1, 7803) == exp_f &&
            r(s1, 7807) == exp_h &&
            r(s1, 7808) == exp_w &&
            r(s1, 7810) == exp_mode &&
            r(s1, 7811) == exp_cons) ? 1 : 0 in
  rec(s1, tid, ok);

fn chk_err(s:ints, tid:int, n:int, exp_e:int) -> ints =
  let s1 = parse_hdr(s, n) in
  let ok = (r(s1, 7800) == 0 && r(s1, 7801) == exp_e) ? 1 : 0 in
  rec(s1, tid, ok);

// ---- Group 1: Magic & Info Header (Tests 1..18) ----
fn t01(s:ints) -> ints = chk_valid(build_rad_rle8(s), 1, 57, 1, 1, 1, 8, 1, 12);
fn t02(s:ints) -> ints = chk_valid(build_rgbe_xyze_rle8(s), 2, 53, 2, 2, 1, 8, 1, 12);
fn t03(s:ints) -> ints = chk_err(s, 3, 0, 1);
fn t04(s:ints) -> ints = chk_err(w(put_magic_rad(s), 0, 64), 4, 57, 1);
fn t05(s:ints) -> ints = chk_err(put_magic_rad(s), 5, 10, 1);
fn t06(s:ints) -> ints = chk_err(w(put_magic_rad(s), 10, 32), 6, 11, 1);
fn t07(s:ints) -> ints = chk_err(put_magic_rgbe(s), 7, 6, 1);
fn t08(s:ints) -> ints = chk_err(w(put_magic_rgbe(s), 6, 13), 8, 7, 1);
fn t09(s:ints) -> ints = chk_err(w(build_rad_rle8(s), 11, 0), 9, 57, 2);
fn t10(s:ints) -> ints = chk_err(w(build_rad_rle8(s), 11, 7), 10, 57, 2);
fn t11(s:ints) -> ints = chk_err(w(build_rad_rle8(s), 11, 127), 11, 57, 2);
fn t12(s:ints) -> ints = chk_err(w(build_rad_rle8(s), 11, 128), 12, 57, 2);
fn t13(s:ints) -> ints = chk_err(w(build_rad_rle8(s), 11, 255), 13, 57, 2);

fn t14(s:ints) -> ints =
  let s1 = put_magic_rad(s) in
  let s2 = fill_range(s1, 11, 257, 65) in
  let s3 = w(s2, 268, 10) in
  chk_err(s3, 14, 269, 15);

fn t15(s:ints) -> ints =
  let s1 = put_magic_rad(s) in
  let s2 = iterate(__l_put_a_nl, 31, s1, 11) in
  let s3 = put_fmt_rgbe(s2, 73) in
  let s4 = w(s3, 96, 10) in
  let s5 = put_res_1x8(s4, 97) in
  let s6 = put_rle8_ok(s5, 107) in
  chk_valid(s6, 15, 119, 1, 1, 1, 8, 1, 12);

fn t16(s:ints) -> ints =
  let s1 = put_magic_rad(s) in
  let s2 = iterate(__l_put_a_nl, 32, s1, 11) in
  let s3 = put_fmt_rgbe(s2, 75) in
  let s4 = w(s3, 98, 10) in
  let s5 = put_res_1x8(s4, 99) in
  let s6 = put_rle8_ok(s5, 109) in
  chk_err(s6, 16, 121, 3);

fn t17(s:ints) -> ints =
  let s1 = put_magic_rad(s) in
  let s2 = put_fmt_rgbe(s1, 11) in
  let s3 = put_fmt_rgbe(s2, 34) in
  let s4 = w(s3, 57, 10) in
  let s5 = put_res_1x8(s4, 58) in
  let s6 = put_rle8_ok(s5, 68) in
  chk_err(s6, 17, 80, 4);

fn t18(s:ints) -> ints =
  let s1 = build_rad_rle8(s) in
  let s2 = w(s1, 32, 88) in
  chk_err(s2, 18, 57, 5);

// ---- Group 2: Blank, FORMAT presence, Info extras, Resolution (Tests 19..29) ----
fn t19(s:ints) -> ints =
  let s1 = put_magic_rad(s) in
  let s2 = put_exp(s1, 11) in
  let s3 = w(s2, 24, 10) in
  let s4 = put_res_1x8(s3, 25) in
  let s5 = put_rle8_ok(s4, 35) in
  chk_err(s5, 19, 47, 6);

fn t20(s:ints) -> ints =
  let s1 = put_magic_rad(s) in
  let s2 = put_fmt_rgbe(s1, 11) in
  chk_err(s2, 20, 34, 7);

fn t21(s:ints) -> ints =
  let s1 = put_magic_rad(s) in
  let s2 = put_exp(s1, 11) in
  let s3 = put_fmt_rgbe(s2, 24) in
  let s4 = w(s3, 47, 10) in
  let s5 = put_res_1x8(s4, 48) in
  let s6 = put_rle8_ok(s5, 58) in
  chk_valid(s6, 21, 70, 1, 1, 1, 8, 1, 12);

fn t22(s:ints) -> ints =
  let s1 = put_magic_rad(s) in
  let s2 = put4(s1, 11, 65, 9, 66, 10) in
  let s3 = put_fmt_rgbe(s2, 15) in
  let s4 = w(s3, 38, 10) in
  let s5 = put_res_1x8(s4, 39) in
  let s6 = put_rle8_ok(s5, 49) in
  chk_valid(s6, 22, 61, 1, 1, 1, 8, 1, 12);

fn t23(s:ints) -> ints =
  let s1 = put_magic_rad(s) in
  let s2 = put_fmt_rgbe(s1, 11) in
  let s3 = w(s2, 34, 10) in
  chk_err(s3, 23, 35, 8);

fn t24(s:ints) -> ints = chk_err(build_rad_rle8(s), 24, 44, 8);

fn t25(s:ints) -> ints =
  let s1 = build_rad_rle8(s) in
  let s2 = w(s1, 35, 43) in
  let s3 = w(s2, 40, 45) in
  chk_valid(s3, 25, 57, 1, 1, 1, 8, 1, 12);

fn t26(s:ints) -> ints = chk_err(w(build_rad_rle8(s), 36, 90), 26, 57, 9);

fn t27(s:ints) -> ints =
  let s1 = put_magic_rad(s) in
  let s2 = put_fmt_rgbe(s1, 11) in
  let s3 = w(s2, 34, 10) in
  let s4 = put4(s3, 35, 45, 89, 32, 48) in
  let s5 = put4(s4, 39, 49, 32, 43, 88) in
  let s6 = put4(s5, 43, 32, 56, 10, 0) in
  chk_err(s6, 27, 46, 9);

fn t28(s:ints) -> ints = chk_err(w(build_rad_rle8(s), 38, 48), 28, 57, 9);

fn t29(s:ints) -> ints =
  let s1 = put_magic_rad(s) in
  let s2 = put_fmt_rgbe(s1, 11) in
  let s3 = w(s2, 34, 10) in
  let s4 = put4(s3, 35, 45, 89, 32, 49) in
  let s5 = put4(s4, 39, 54, 51, 56, 53) in
  let s6 = put4(s5, 43, 32, 43, 88, 32) in
  let s7 = w(s6, 47, 56) in
  let s8 = w(s7, 48, 10) in
  chk_err(s8, 29, 49, 10);

// ---- Group 3: Scanline Framing & Security Guards (Tests 30..42) ----
fn t30(s:ints) -> ints =
  let s1 = put_magic_rad(s) in
  let s2 = put_fmt_rgbe(s1, 11) in
  let s3 = w(s2, 34, 10) in
  let s4 = put4(s3, 35, 45, 89, 32, 49) in
  let s5 = put4(s4, 39, 32, 43, 88, 32) in
  let s6 = put4(s5, 43, 49, 54, 51, 56) in
  let s7 = w(s6, 47, 53) in
  let s8 = w(s7, 48, 10) in
  chk_err(s8, 30, 49, 10);

fn t31(s:ints) -> ints = chk_err(build_rad_rle8(s), 31, 45, 11);
fn t32(s:ints) -> ints = chk_err(w(build_rad_rle8(s), 48, 9), 32, 57, 12);

fn t33(s:ints) -> ints =
  let s1 = put_magic_rad(s) in
  let s2 = put_fmt_rgbe(s1, 11) in
  let s3 = w(s2, 34, 10) in
  let s4 = put_res_1x4(s3, 35) in
  let s5 = put4(s4, 45, 2, 2, 0, 4) in
  chk_err(s5, 33, 49, 12);

fn t34(s:ints) -> ints = chk_err(w(build_rad_rle8(s), 49, 0), 34, 57, 13);
fn t35(s:ints) -> ints = chk_err(w(build_rad_rle8(s), 49, 128), 35, 57, 13);
fn t36(s:ints) -> ints = chk_err(build_rad_rle8(s), 36, 56, 13);
fn t37(s:ints) -> ints = chk_err(w(build_rad_rle8(s), 49, 137), 37, 57, 13);

fn t38(s:ints) -> ints =
  let s1 = put_magic_rad(s) in
  let s2 = put_fmt_rgbe(s1, 11) in
  let s3 = w(s2, 34, 10) in
  let s4 = put_res_1x8(s3, 35) in
  let s5 = put4(s4, 45, 2, 2, 0, 8) in
  let s6 = iterate(__l_put_lit8_ch, 4, s5, 49) in
  chk_valid(s6, 38, 85, 1, 1, 1, 8, 1, 40);

fn t39(s:ints) -> ints =
  let s1 = build_rad_rle8(s) in
  let s2 = w(s1, 57, 0) in
  chk_err(s2, 39, 58, 13);

fn t40(s:ints) -> ints = chk_valid(build_rad_uncomp4(s), 40, 61, 1, 1, 1, 4, 2, 16);
fn t41(s:ints) -> ints = chk_err(build_rad_uncomp4(s), 41, 60, 14);
fn t42(s:ints) -> ints =
  let s1 = build_rad_uncomp4(s) in
  let s2 = w(s1, 61, 99) in
  chk_err(s2, 42, 62, 14);

fn __l_sum_g(s:ints, i:int, ctx:int) -> ints =
  let start = ctx / 256 in
  let dst = ctx - start * 256 in
  let prev = r(s, 7936 + dst) in
  let v = r(s, 7943 + start + i) in
  w(s, 7936 + dst, (prev == 1 && v == 1) ? 1 : 0);

fn __l_sum_passed(s:ints, i:int, ctx:int) -> ints =
  let v = r(s, 7944 + i) in
  let p = r(s, 7937) in
  let ff = r(s, 7939) in
  let s1 = w(s, 7937, p + v) in
  w(s1, 7939, (ff == 0 && v == 0) ? (i + 1) : ff);

fn run_g1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in let s5 = t05(s4) in
  let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in let s9 = t09(s8) in let s10 = t10(s9) in
  let s11 = t11(s10) in let s12 = t12(s11) in let s13 = t13(s12) in let s14 = t14(s13) in let s15 = t15(s14) in
  let s16 = t16(s15) in let s17 = t17(s16) in t18(s17);

fn run_g2(s:ints) -> ints =
  let s19 = t19(s) in let s20 = t20(s19) in let s21 = t21(s20) in let s22 = t22(s21) in let s23 = t23(s22) in
  let s24 = t24(s23) in let s25 = t25(s24) in let s26 = t26(s25) in let s27 = t27(s26) in let s28 = t28(s27) in
  t29(s28);

fn run_g3(s:ints) -> ints =
  let s30 = t30(s) in let s31 = t31(s30) in let s32 = t32(s31) in let s33 = t33(s32) in let s34 = t34(s33) in
  let s35 = t35(s34) in let s36 = t36(s35) in let s37 = t37(s36) in let s38 = t38(s37) in let s39 = t39(s38) in
  let s40 = t40(s39) in let s41 = t41(s40) in t42(s41);

fn finalize(s:ints) -> ints =
  let a1 = w(s, 7937, 0) in
  let a2 = w(a1, 7938, 42) in
  let a3 = w(a2, 7939, 0) in
  let a4 = w(a3, 7940, 1) in
  let a5 = w(a4, 7941, 1) in
  let a6 = w(a5, 7942, 1) in
  let a7 = w(a6, 7943, 1212437078) in
  let b1 = iterate(__l_sum_passed, 42, a7, 0) in
  let b2 = iterate(__l_sum_g, 18, b1, 1 * 256 + 4) in
  let b3 = iterate(__l_sum_g, 11, b2, 19 * 256 + 5) in
  let b4 = iterate(__l_sum_g, 13, b3, 30 * 256 + 6) in
  let overall = (r(b4, 7937) == 42 && r(b4, 7940) == 1 && r(b4, 7941) == 1 && r(b4, 7942) == 1) ? 1 : 0 in
  w(b4, 7936, overall);

fn main(s:ints) -> ints =
  let s1 = run_g1(s) in
  let s2 = run_g2(s1) in
  let s3 = run_g3(s2) in
  finalize(s3);
