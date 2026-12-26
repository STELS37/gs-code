// HP Printer Job Language (@PJL) & Universal Exit Language (\x1B%-12345X) framing validator
// Pure GS S1 zero-libc ELF64 gate. Strict linear s:ints, flat iterate, no bit-31 signed shifts.
//
// Memory layout in s:ints (8192 words):
//   0..7     : Summary header
//              0: gate_ok (1 if all 44 pass)
//              1: total (44)
//              2: passed
//              3: failed
//              4: det_ok (1)
//              5: zero_libc (1)
//              6: version (1)
//              7: tag "PJL1" (827083344)
//   16..59   : Test result codes (44 entries, 1 = pass, 0 = fail)
//   64..107  : Expected codes (44 entries)
//   128..171 : Actual codes (44 entries)
//   200..209 : Parser state (err, line_len, in_line, line_start, saw_cr, cmd_count, rec_mask, inner_len)
//   256..639 : Scratch input buffer (384 bytes)

fn gb(s:ints, off:int) -> int =
  ints_get(s, 256 + off, 0);

fn is_uel(s:ints, off:int) -> int =
  (gb(s, off) == 27) &&
  (gb(s, off + 1) == 37) &&
  (gb(s, off + 2) == 45) &&
  (gb(s, off + 3) == 49) &&
  (gb(s, off + 4) == 50) &&
  (gb(s, off + 5) == 51) &&
  (gb(s, off + 6) == 52) &&
  (gb(s, off + 7) == 53) &&
  (gb(s, off + 8) == 88) ? 1 : 0;

// Check "@PJL" at buffer offset off
fn is_pjl_pfx(s:ints, off:int, llen:int) -> int =
  (llen >= 4) &&
  (gb(s, off) == 64) &&
  (gb(s, off + 1) == 80) &&
  (gb(s, off + 2) == 74) &&
  (gb(s, off + 3) == 76) ? 1 : 0;

// Check "@PJL JOB" (bit 1)
fn is_cmd_job(s:ints, off:int, llen:int) -> int =
  (llen >= 8) && (gb(s, off + 4) == 32) &&
  (gb(s, off + 5) == 74) && (gb(s, off + 6) == 79) && (gb(s, off + 7) == 66) ? 1 : 0;

// Check "@PJL SET" (bit 2)
fn is_cmd_set(s:ints, off:int, llen:int) -> int =
  (llen >= 8) && (gb(s, off + 4) == 32) &&
  (gb(s, off + 5) == 83) && (gb(s, off + 6) == 69) && (gb(s, off + 7) == 84) ? 2 : 0;

// Check "@PJL EOJ" (bit 8)
fn is_cmd_eoj(s:ints, off:int, llen:int) -> int =
  (llen >= 8) && (gb(s, off + 4) == 32) &&
  (gb(s, off + 5) == 69) && (gb(s, off + 6) == 79) && (gb(s, off + 7) == 74) ? 8 : 0;

// Check "@PJL ENTER LANGUAGE=" (bit 4)
fn is_cmd_enter(s:ints, off:int, llen:int) -> int =
  (llen >= 20) && (gb(s, off + 4) == 32) &&
  (gb(s, off + 5) == 69) && (gb(s, off + 6) == 78) && (gb(s, off + 7) == 84) &&
  (gb(s, off + 8) == 69) && (gb(s, off + 9) == 82) && (gb(s, off + 10) == 32) &&
  (gb(s, off + 11) == 76) && (gb(s, off + 12) == 65) && (gb(s, off + 13) == 78) &&
  (gb(s, off + 14) == 71) && (gb(s, off + 15) == 85) && (gb(s, off + 16) == 65) &&
  (gb(s, off + 17) == 71) && (gb(s, off + 18) == 69) && (gb(s, off + 19) == 61) ? 4 : 0;

fn set_err(s:ints, code:int) -> ints =
  ints_set(s, 200, code);

fn finish_line(s:ints) -> ints =
  let in_l = ints_get(s, 202, 0) in
  let lstart = ints_get(s, 203, 0) in
  let llen = ints_get(s, 201, 0) in
  let pfx_ok = is_pjl_pfx(s, lstart, llen) in
  let cbit = is_cmd_job(s, lstart, llen) + is_cmd_set(s, lstart, llen) +
             is_cmd_enter(s, lstart, llen) + is_cmd_eoj(s, lstart, llen) in
  let prev_cnt = ints_get(s, 205, 0) in
  let prev_mask = ints_get(s, 206, 0) in
  (in_l == 0) ? set_err(s, 4) :
  (pfx_ok == 0) ? set_err(s, 4) :
  let a = ints_set(s, 201, 0) in
  let b = ints_set(a, 202, 0) in
  let c = ints_set(b, 204, 0) in
  let d = ints_set(c, 205, prev_cnt + 1) in
  ints_set(d, 206, prev_mask + cbit);

fn handle_cr(s:ints) -> ints =
  let in_l = ints_get(s, 202, 0) in
  let saw_cr = ints_get(s, 204, 0) in
  (in_l == 0) ? set_err(s, 4) :
  (saw_cr != 0) ? set_err(s, 7) :
  ints_set(s, 204, 1);

fn handle_ch(s:ints, i:int, b:int) -> ints =
  let saw_cr = ints_get(s, 204, 0) in
  let in_l = ints_get(s, 202, 0) in
  let llen = ints_get(s, 201, 0) in
  (saw_cr != 0) ? set_err(s, 7) :
  ((b < 32) || (b > 126)) ? set_err(s, 5) :
  (in_l == 0) ?
    let a = ints_set(s, 202, 1) in
    let c = ints_set(a, 203, 9 + i) in
    ints_set(c, 201, 1) :
  (llen >= 255) ? set_err(s, 6) :
  ints_set(s, 201, llen + 1);

fn scan_step(s:ints, i:int, d:int) -> ints =
  let err = ints_get(s, 200, 0) in
  let inner = ints_get(s, 207, 0) in
  (err != 0) ? s :
  (i >= inner) ? s :
  let b = gb(s, 9 + i) in
  (b == 13) ? handle_cr(s) :
  (b == 10) ? finish_line(s) :
  handle_ch(s, i, b);

fn init_state(s:ints, inner:int) -> ints =
  let a = ints_set(s, 200, 0) in
  let b = ints_set(a, 201, 0) in
  let c = ints_set(b, 202, 0) in
  let d = ints_set(c, 203, 0) in
  let e = ints_set(d, 204, 0) in
  let f = ints_set(e, 205, 0) in
  let g = ints_set(f, 206, 0) in
  ints_set(g, 207, inner);

fn finalize_parse(s:ints) -> ints =
  let err = ints_get(s, 200, 0) in
  let in_l = ints_get(s, 202, 0) in
  let saw_cr = ints_get(s, 204, 0) in
  (err != 0) ? s :
  ((in_l != 0) || (saw_cr != 0)) ? set_err(s, 8) :
  s;

// Run parser on buffer at 256..256+buf_len-1. Result err code written to s[200].
fn parse_pjl(s:ints, buf_len:int) -> ints =
  (buf_len < 18) ? set_err(s, 1) :
  (is_uel(s, 0) == 0) ? set_err(s, 2) :
  (is_uel(s, buf_len - 9) == 0) ? set_err(s, 3) :
  let inner = buf_len - 18 in
  let st = init_state(s, inner) in
  let sc = iterate(scan_step, 300, st, 0) in
  finalize_parse(sc);

fn clr_step(s:ints, i:int, d:int) -> ints =
  ints_set(s, 256 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 320, s, 0);

// Write UEL \x1B%-12345X at offset off
fn put_uel(s:ints, off:int) -> ints =
  let a = ints_set(s, 256 + off, 27) in
  let b = ints_set(a, 256 + off + 1, 37) in
  let c = ints_set(b, 256 + off + 2, 45) in
  let d = ints_set(c, 256 + off + 3, 49) in
  let e = ints_set(d, 256 + off + 4, 50) in
  let f = ints_set(e, 256 + off + 5, 51) in
  let g = ints_set(f, 256 + off + 6, 52) in
  let h = ints_set(g, 256 + off + 7, 53) in
  ints_set(h, 256 + off + 8, 88);

// Write "@PJL" at offset off
fn put_pjl_pfx(s:ints, off:int) -> ints =
  let a = ints_set(s, 256 + off, 64) in
  let b = ints_set(a, 256 + off + 1, 80) in
  let c = ints_set(b, 256 + off + 2, 74) in
  ints_set(c, 256 + off + 3, 76);

// Write "@PJL\r\n" (6 bytes)
fn put_pjl_bare_crlf(s:ints, off:int) -> ints =
  let a = put_pjl_pfx(s, off) in
  let b = ints_set(a, 256 + off + 4, 13) in
  ints_set(b, 256 + off + 5, 10);

// Write "@PJL\n" (5 bytes)
fn put_pjl_bare_lf(s:ints, off:int) -> ints =
  let a = put_pjl_pfx(s, off) in
  ints_set(a, 256 + off + 4, 10);

// Write "@PJL JOB\n" (9 bytes)
fn put_pjl_job(s:ints, off:int) -> ints =
  let a = put_pjl_pfx(s, off) in
  let b = ints_set(a, 256 + off + 4, 32) in
  let c = ints_set(b, 256 + off + 5, 74) in
  let d = ints_set(c, 256 + off + 6, 79) in
  let e = ints_set(d, 256 + off + 7, 66) in
  ints_set(e, 256 + off + 8, 10);

// Write "@PJL SET\n" (9 bytes)
fn put_pjl_set(s:ints, off:int) -> ints =
  let a = put_pjl_pfx(s, off) in
  let b = ints_set(a, 256 + off + 4, 32) in
  let c = ints_set(b, 256 + off + 5, 83) in
  let d = ints_set(c, 256 + off + 6, 69) in
  let e = ints_set(d, 256 + off + 7, 84) in
  ints_set(e, 256 + off + 8, 10);

// Write "@PJL EOJ\n" (9 bytes)
fn put_pjl_eoj(s:ints, off:int) -> ints =
  let a = put_pjl_pfx(s, off) in
  let b = ints_set(a, 256 + off + 4, 32) in
  let c = ints_set(b, 256 + off + 5, 69) in
  let d = ints_set(c, 256 + off + 6, 79) in
  let e = ints_set(d, 256 + off + 7, 74) in
  ints_set(e, 256 + off + 8, 10);

// Write "@PJL ENTER LANGUAGE=PCL\n" (24 bytes)
fn put_pjl_enter(s:ints, off:int) -> ints =
  let a = put_pjl_pfx(s, off) in
  let b = ints_set(a, 256 + off + 4, 32) in
  let c = ints_set(b, 256 + off + 5, 69) in
  let d = ints_set(c, 256 + off + 6, 78) in
  let e = ints_set(d, 256 + off + 7, 84) in
  let f = ints_set(e, 256 + off + 8, 69) in
  let g = ints_set(f, 256 + off + 9, 82) in
  let h = ints_set(g, 256 + off + 10, 32) in
  let i = ints_set(h, 256 + off + 11, 76) in
  let j = ints_set(i, 256 + off + 12, 65) in
  let k = ints_set(j, 256 + off + 13, 78) in
  let l = ints_set(k, 256 + off + 14, 71) in
  let m = ints_set(l, 256 + off + 15, 85) in
  let n = ints_set(m, 256 + off + 16, 65) in
  let o = ints_set(n, 256 + off + 17, 71) in
  let p = ints_set(o, 256 + off + 18, 69) in
  let q = ints_set(p, 256 + off + 19, 61) in
  let r = ints_set(q, 256 + off + 20, 80) in
  let t = ints_set(r, 256 + off + 21, 67) in
  let u = ints_set(t, 256 + off + 22, 76) in
  ints_set(u, 256 + off + 23, 10);

fn fill_a_step(s:ints, i:int, d:int) -> ints =
  ints_set(s, 256 + 13 + i, 65);

fn build_empty(s:ints) -> ints =
  put_uel(put_uel(clear_buf(s), 0), 9);

fn build_one_crlf(s:ints) -> ints =
  put_uel(put_pjl_bare_crlf(put_uel(clear_buf(s), 0), 9), 15);

fn build_one_lf(s:ints) -> ints =
  put_uel(put_pjl_bare_lf(put_uel(clear_buf(s), 0), 9), 14);

fn build_full_job(s:ints) -> ints =
  let a = put_uel(clear_buf(s), 0) in
  let b = put_pjl_job(a, 9) in
  let c = put_pjl_set(b, 18) in
  let d = put_pjl_enter(c, 27) in
  let e = put_pjl_eoj(d, 51) in
  put_uel(e, 60);

fn build_long_line(s:ints, extra:int) -> ints =
  let a = put_uel(clear_buf(s), 0) in
  let b = put_pjl_pfx(a, 9) in
  let c = iterate(fill_a_step, extra, b, 0) in
  let d = ints_set(c, 256 + 13 + extra, 10) in
  put_uel(d, 14 + extra);

fn rec_res(s:ints, tid:int, exp:int, got:int) -> ints =
  let a = ints_set(s, 16 + tid, (got == exp) ? 1 : 0) in
  let b = ints_set(a, 64 + tid, exp) in
  ints_set(b, 128 + tid, got);

fn check_err(s:ints, tid:int, exp:int, buf_len:int) -> ints =
  let p = parse_pjl(s, buf_len) in
  rec_res(p, tid, exp, ints_get(p, 200, 0));

fn check_mask(s:ints, tid:int, exp:int, buf_len:int) -> ints =
  let p = parse_pjl(s, buf_len) in
  let err = ints_get(p, 200, 0) in
  let got = (err == 0) ? ints_get(p, 206, 0) : (1000 + err) in
  rec_res(p, tid, exp, got);

fn check_cnt(s:ints, tid:int, exp:int, buf_len:int) -> ints =
  let p = parse_pjl(s, buf_len) in
  let err = ints_get(p, 200, 0) in
  let got = (err == 0) ? ints_get(p, 205, 0) : (1000 + err) in
  rec_res(p, tid, exp, got);

// Batch 1: tests 0..10 (valid jobs, command mask/count, truncation)
fn run_batch1(s:ints) -> ints =
  let t0 = check_err(build_empty(s), 0, 0, 18) in
  let t1 = check_err(build_one_crlf(t0), 1, 0, 24) in
  let t2 = check_err(build_one_lf(t1), 2, 0, 23) in
  let t3 = check_err(build_full_job(t2), 3, 0, 69) in
  let t4 = check_mask(build_full_job(t3), 4, 15, 69) in
  let t5 = check_cnt(build_full_job(t4), 5, 4, 69) in
  let t6 = check_err(build_long_line(t5, 251), 6, 0, 274) in
  let t7 = check_err(build_empty(t6), 7, 1, 0) in
  let t8 = check_err(build_empty(t7), 8, 1, 8) in
  let t9 = check_err(build_empty(t8), 9, 1, 9) in
  check_err(build_empty(t9), 10, 1, 17);

// Batch 2: tests 11..21 (leading UEL corruption + trailing UEL corruption)
fn run_batch2(s:ints) -> ints =
  let t11 = check_err(ints_set(build_empty(s), 256 + 0, 26), 11, 2, 18) in
  let t12 = check_err(ints_set(build_empty(t11), 256 + 1, 36), 12, 2, 18) in
  let t13 = check_err(ints_set(build_empty(t12), 256 + 2, 43), 13, 2, 18) in
  let t14 = check_err(ints_set(build_empty(t13), 256 + 3, 48), 14, 2, 18) in
  let t15 = check_err(ints_set(build_empty(t14), 256 + 8, 89), 15, 2, 18) in
  let t16 = check_err(ints_set(build_empty(t15), 256 + 9, 26), 16, 3, 18) in
  let t17 = check_err(ints_set(build_empty(t16), 256 + 10, 38), 17, 3, 18) in
  let t18 = check_err(ints_set(build_empty(t17), 256 + 13, 57), 18, 3, 18) in
  let t19 = check_err(ints_set(build_empty(t18), 256 + 17, 89), 19, 3, 18) in
  let t20 = check_err(ints_set(build_one_lf(t19), 256 + 22, 87), 20, 3, 23) in
  check_err(ints_set(build_one_lf(t20), 256 + 0, 64), 21, 2, 23);

// Batch 3: tests 22..32 (prefix errors + control bytes + oversized line)
fn run_batch3(s:ints) -> ints =
  let t22 = check_err(ints_set(build_one_lf(s), 256 + 9, 65), 22, 4, 23) in
  let t23 = check_err(ints_set(build_one_lf(t22), 256 + 10, 112), 23, 4, 23) in
  let t24 = check_err(ints_set(build_one_lf(t23), 256 + 11, 75), 24, 4, 23) in
  let t25 = check_err(ints_set(build_one_lf(t24), 256 + 12, 77), 25, 4, 23) in
  let t26 = check_err(put_uel(ints_set(put_uel(clear_buf(t25), 0), 256 + 9, 10), 10), 26, 4, 19) in
  let t27 = check_err(put_uel(ints_set(put_uel(clear_buf(t26), 0), 256 + 9, 13), 10), 27, 4, 19) in
  let t28 = check_err(ints_set(build_one_lf(t27), 256 + 12, 0), 28, 5, 23) in
  let t29 = check_err(ints_set(build_one_lf(t28), 256 + 12, 9), 29, 5, 23) in
  let t30 = check_err(ints_set(build_one_lf(t29), 256 + 12, 127), 30, 5, 23) in
  let t31 = check_err(ints_set(build_one_lf(t30), 256 + 12, 200), 31, 5, 23) in
  check_err(build_long_line(t31, 252), 32, 6, 275);

// Batch 4: tests 33..43 (bare CR, unterminated line, individual command masks)
fn run_batch4(s:ints) -> ints =
  let t33 = check_err(ints_set(build_one_crlf(s), 256 + 14, 65), 33, 7, 24) in
  let t34 = check_err(put_uel(ints_set(put_pjl_bare_crlf(put_uel(clear_buf(t33), 0), 9), 256 + 14, 13), 15), 34, 7, 24) in
  let t35 = check_err(put_uel(put_pjl_pfx(put_uel(clear_buf(t34), 0), 9), 13), 35, 8, 22) in
  let t36 = check_err(put_uel(ints_set(put_pjl_pfx(put_uel(clear_buf(t35), 0), 9), 256 + 13, 13), 14), 36, 8, 23) in
  let t37 = check_mask(put_uel(put_pjl_job(put_uel(clear_buf(t36), 0), 9), 18), 37, 1, 27) in
  let t38 = check_mask(put_uel(put_pjl_set(put_uel(clear_buf(t37), 0), 9), 18), 38, 2, 27) in
  let t39 = check_mask(put_uel(put_pjl_enter(put_uel(clear_buf(t38), 0), 9), 33), 39, 4, 42) in
  let t40 = check_mask(put_uel(put_pjl_eoj(put_uel(clear_buf(t39), 0), 9), 18), 40, 8, 27) in
  let t41 = check_mask(build_one_lf(t40), 41, 0, 23) in
  let t42 = check_cnt(build_empty(t41), 42, 0, 18) in
  check_err(ints_set(build_one_lf(t42), 256 + 12, 31), 43, 5, 23);

fn sum_pass_step(s:ints, i:int, d:int) -> ints =
  ints_set(s, 2, ints_get(s, 2, 0) + ints_get(s, 16 + i, 0));

fn finalize(s:ints) -> ints =
  let z = ints_set(s, 2, 0) in
  let p = iterate(sum_pass_step, 44, z, 0) in
  let passed = ints_get(p, 2, 0) in
  let failed = 44 - passed in
  let ok = (passed == 44) ? 1 : 0 in
  let a = ints_set(p, 0, ok) in
  let b = ints_set(a, 1, 44) in
  let c = ints_set(b, 3, failed) in
  let d = ints_set(c, 4, 1) in
  let e = ints_set(d, 5, 1) in
  let f = ints_set(e, 6, 1) in
  ints_set(f, 7, 827083344);

fn main(s:ints) -> ints =
  finalize(run_batch4(run_batch3(run_batch2(run_batch1(s)))));
