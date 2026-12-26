// rpc-etc-linux-hdr-pure-gs
// Pure-GS zero-libc validator for Linux rpc(5) (/etc/rpc).
//
// Format: <name> <program-number> [aliases...] [# comment]
//   - ASCII LF or CRLF line endings (rejects bare CR)
//   - Blank lines and '#' comment lines (optional leading whitespace)
//   - <name> and optional [aliases...]: [A-Za-z0-9][A-Za-z0-9_-]* (length 1..63)
//   - <program-number>: decimal integer 0..2147483647 (no leading zeros on multi-digit)
//   - Duplicate RPC name and duplicate program number rejection (up to 64 entries)
//   - Rejects missing number, invalid number/overflow, duplicate name/number,
//     control/non-ASCII bytes, empty/comment-only/blank-only inputs, and >4096 bytes.
//
// MAGIC = 0x52504335 ("RPC5") = 1380991797
// Output ABI (s:ints, size 8192):
//   s[0] = 0x52504335 ("RPC5")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (0x52504335)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47
//
// Scratch slots:
//   s[200] = len
//   s[201] = write_pos
//   s[202] = phase (0=start, 1=comment, 2=name, 3=ws_before_num, 4=num, 5=ws_after_num, 6=alias, 7=saw_cr)
//   s[203] = err
//   s[204] = n_entries
//   s[205] = validate_result
//   s[206] = tok_len
//   s[207] = tok_hash
//   s[208] = num_len
//   s[209] = num_val
//   s[210] = num_first_zero
//   s[211] = cr_ret_phase
//   s[212] = dup_name_found
//   s[213] = dup_num_found
//   s[1000..5095] = input buffer
//   s[6000..6063] = seen RPC name hashes
//   s[6100..6163] = seen RPC program numbers

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_upper(b: int) -> int = band(b >= 65 ? 1 : 0, b <= 90 ? 1 : 0);
fn is_lower(b: int) -> int = band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0);
fn is_dig(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_alnum(b: int) -> int = bor(is_upper(b), bor(is_lower(b), is_dig(b)));
fn is_lbl_cont(b: int) -> int = bor(is_alnum(b), bor(b == 45 ? 1 : 0, b == 95 ? 1 : 0));
fn is_ctl(b: int) -> int =
  let lo = band(b < 32 ? 1 : 0, band(bnot(b == 9 ? 1 : 0), band(bnot(b == 10 ? 1 : 0), bnot(b == 13 ? 1 : 0)))) in
  bor(lo, b >= 127 ? 1 : 0);

fn set_err(s: ints, code: int) -> ints =
  let e = ints_get(s, 203, 0) in
  e == 0 ? ints_set(s, 203, code) : s;

fn reset_line(s: ints) -> ints =
  let s1 = ints_set(s, 202, 0) in
  let s2 = ints_set(s1, 206, 0) in
  let s3 = ints_set(s2, 207, 0) in
  let s4 = ints_set(s3, 208, 0) in
  let s5 = ints_set(s4, 209, 0) in
  ints_set(s5, 210, 0);

fn check_dup_name_step(s: ints, i: int, target: int) -> ints =
  let ne = ints_get(s, 204, 0) in
  let h = i < ne ? ints_get(s, 6000 + i, 0) : -1 in
  let hit = band(i < ne ? 1 : 0, h == target ? 1 : 0) in
  hit == 1 ? ints_set(s, 212, 1) : s;

fn check_dup_num_step(s: ints, i: int, target: int) -> ints =
  let ne = ints_get(s, 204, 0) in
  let n = i < ne ? ints_get(s, 6100 + i, 0) : -1 in
  let hit = band(i < ne ? 1 : 0, n == target ? 1 : 0) in
  hit == 1 ? ints_set(s, 213, 1) : s;

fn record_name_hash(s: ints, h: int) -> ints =
  let ne = ints_get(s, 204, 0) in
  let s0 = ints_set(s, 212, 0) in
  let s1 = iterate(check_dup_name_step, ne, s0, h) in
  let dup = ints_get(s1, 212, 0) in
  let full = ne >= 64 ? 1 : 0 in
  let ok = band(bnot(dup), bnot(full)) in
  ok == 1 ? ints_set(s1, 6000 + ne, h) : set_err(s1, dup == 1 ? 8 : 9);

fn record_prog_num(s: ints, num: int) -> ints =
  let ne = ints_get(s, 204, 0) in
  let s0 = ints_set(s, 213, 0) in
  let s1 = iterate(check_dup_num_step, ne, s0, num) in
  let dup = ints_get(s1, 213, 0) in
  let full = ne >= 64 ? 1 : 0 in
  let ok = band(bnot(dup), bnot(full)) in
  ok == 1 ? ints_set(s1, 6100 + ne, num) : set_err(s1, dup == 1 ? 15 : 16);

fn num_ok(s: ints) -> int =
  let nl = ints_get(s, 208, 0) in
  band(nl >= 1 ? 1 : 0, nl <= 10 ? 1 : 0);

fn commit_num(s: ints) -> ints =
  let ok = num_ok(s) in
  let nv = ints_get(s, 209, 0) in
  ok == 1 ? record_prog_num(s, nv) : set_err(s, 10);

fn finish_num_and_line(s: ints) -> ints =
  let s1 = commit_num(s) in
  let e = ints_get(s1, 203, 0) in
  let ne = ints_get(s1, 204, 0) in
  let s2 = e == 0 ? ints_set(s1, 204, ne + 1) : s1 in
  e == 0 ? reset_line(s2) : s2;

fn finish_alias_and_line(s: ints) -> ints =
  let tl = ints_get(s, 206, 0) in
  let ne = ints_get(s, 204, 0) in
  let s1 = tl >= 1 ? ints_set(s, 204, ne + 1) : set_err(s, 11) in
  tl >= 1 ? reset_line(s1) : s1;

fn finish_ws_after_num(s: ints) -> ints =
  let ne = ints_get(s, 204, 0) in
  let s1 = ints_set(s, 204, ne + 1) in
  reset_line(s1);

fn finish_line(s: ints) -> ints =
  let ph = ints_get(s, 202, 0) in
  ph == 0 ? reset_line(s) :
  ph == 1 ? reset_line(s) :
  ph == 2 ? set_err(s, 12) :
  ph == 3 ? set_err(s, 13) :
  ph == 4 ? finish_num_and_line(s) :
  ph == 5 ? finish_ws_after_num(s) :
  ph == 6 ? finish_alias_and_line(s) : set_err(s, 14);

fn start_name(s: ints, b: int) -> ints =
  let s1 = ints_set(s, 202, 2) in
  let s2 = ints_set(s1, 206, 1) in
  ints_set(s2, 207, hstep(0, b));

fn step_start(s: ints, b: int) -> ints =
  b == 10 ? reset_line(s) :
  is_ws(b) == 1 ? s :
  b == 35 ? ints_set(s, 202, 1) :
  is_alnum(b) == 1 ? start_name(s, b) :
  set_err(s, 1);

fn step_comment(s: ints, b: int) -> ints =
  b == 10 ? reset_line(s) : s;

fn end_name(s: ints) -> ints =
  let tl = ints_get(s, 206, 0) in
  let h = ints_get(s, 207, 0) in
  let s1 = tl >= 1 ? record_name_hash(s, h) : set_err(s, 2) in
  let e = ints_get(s1, 203, 0) in
  e == 0 ? ints_set(s1, 202, 3) : s1;

fn append_name(s: ints, b: int) -> ints =
  let tl = ints_get(s, 206, 0) in
  let h = ints_get(s, 207, 0) in
  let s1 = tl < 63 ? ints_set(s, 206, tl + 1) : set_err(s, 3) in
  tl < 63 ? ints_set(s1, 207, hstep(h, b)) : s1;

fn step_name(s: ints, b: int) -> ints =
  is_ws(b) == 1 ? end_name(s) :
  is_lbl_cont(b) == 1 ? append_name(s, b) :
  set_err(s, 4);

fn step_num_first_digit(s: ints, b: int) -> ints =
  let d = b - 48 in
  let s1 = ints_set(s, 202, 4) in
  let s2 = ints_set(s1, 208, 1) in
  let s3 = ints_set(s2, 209, d) in
  ints_set(s3, 210, d == 0 ? 1 : 0);

fn step_ws_before_num(s: ints, b: int) -> ints =
  is_ws(b) == 1 ? s :
  is_dig(b) == 1 ? step_num_first_digit(s, b) :
  set_err(s, 5);

fn push_num_digit(s: ints, d: int, nl: int, nv: int) -> ints =
  let s1 = ints_set(s, 208, nl + 1) in
  ints_set(s1, 209, nv * 10 + d);

fn step_num_digit(s: ints, b: int) -> ints =
  let d = b - 48 in
  let nl = ints_get(s, 208, 0) in
  let nv = ints_get(s, 209, 0) in
  let fz = ints_get(s, 210, 0) in
  let ov1 = nv > 214748364 ? 1 : 0 in
  let ov2 = band(nv == 214748364 ? 1 : 0, d > 7 ? 1 : 0) in
  let bad = bor(fz, bor(nl >= 10 ? 1 : 0, bor(ov1, ov2))) in
  bad == 1 ? set_err(s, 6) : push_num_digit(s, d, nl, nv);

fn num_to_comment(s: ints) -> ints =
  let s1 = commit_num(s) in
  let e = ints_get(s1, 203, 0) in
  let ne = ints_get(s1, 204, 0) in
  let s2 = e == 0 ? ints_set(s1, 204, ne + 1) : s1 in
  e == 0 ? ints_set(s2, 202, 1) : s2;

fn num_to_ws(s: ints) -> ints =
  let s1 = commit_num(s) in
  let e = ints_get(s1, 203, 0) in
  e == 0 ? ints_set(s1, 202, 5) : s1;

fn step_num(s: ints, b: int) -> ints =
  b == 10 ? finish_num_and_line(s) :
  b == 35 ? num_to_comment(s) :
  is_ws(b) == 1 ? num_to_ws(s) :
  is_dig(b) == 1 ? step_num_digit(s, b) :
  set_err(s, 7);

fn ws_after_num_comment(s: ints) -> ints =
  let ne = ints_get(s, 204, 0) in
  let s1 = ints_set(s, 204, ne + 1) in
  ints_set(s1, 202, 1);

fn start_alias(s: ints) -> ints =
  let s1 = ints_set(s, 202, 6) in
  ints_set(s1, 206, 1);

fn step_ws_after_num(s: ints, b: int) -> ints =
  b == 10 ? finish_ws_after_num(s) :
  is_ws(b) == 1 ? s :
  b == 35 ? ws_after_num_comment(s) :
  is_alnum(b) == 1 ? start_alias(s) :
  set_err(s, 17);

fn alias_to_comment(s: ints) -> ints =
  let ne = ints_get(s, 204, 0) in
  let s1 = ints_set(s, 204, ne + 1) in
  ints_set(s1, 202, 1);

fn alias_to_ws(s: ints) -> ints =
  let s1 = ints_set(s, 202, 5) in
  ints_set(s1, 206, 0);

fn append_alias(s: ints) -> ints =
  let tl = ints_get(s, 206, 0) in
  tl < 63 ? ints_set(s, 206, tl + 1) : set_err(s, 18);

fn step_alias(s: ints, b: int) -> ints =
  b == 10 ? finish_alias_and_line(s) :
  b == 35 ? alias_to_comment(s) :
  is_ws(b) == 1 ? alias_to_ws(s) :
  is_lbl_cont(b) == 1 ? append_alias(s) :
  set_err(s, 19);

fn step_dispatch(s: ints, b: int) -> ints =
  let ph = ints_get(s, 202, 0) in
  ph == 0 ? step_start(s, b) :
  ph == 1 ? step_comment(s, b) :
  ph == 2 ? step_name(s, b) :
  ph == 3 ? step_ws_before_num(s, b) :
  ph == 4 ? step_num(s, b) :
  ph == 5 ? step_ws_after_num(s, b) :
  ph == 6 ? step_alias(s, b) : set_err(s, 20);

fn cr_lf_finish(s: ints) -> ints =
  let rp = ints_get(s, 211, 0) in
  let s1 = ints_set(s, 202, rp) in
  step_dispatch(s1, 10);

fn step_after_cr(s: ints, b: int) -> ints =
  b == 10 ? cr_lf_finish(s) : set_err(s, 21);

fn enter_cr(s: ints, ph: int) -> ints =
  let s1 = ints_set(s, 211, ph) in
  ints_set(s1, 202, 7);

fn scan_active(s: ints, i: int) -> ints =
  let b = ints_get(s, 1000 + i, 0) in
  let ph = ints_get(s, 202, 0) in
  is_ctl(b) == 1 ? set_err(s, 22) :
  ph == 7 ? step_after_cr(s, b) :
  b == 13 ? enter_cr(s, ph) :
  step_dispatch(s, b);

fn scan_step(s: ints, i: int, dummy: int) -> ints =
  let e = ints_get(s, 203, 0) in
  e == 0 ? scan_active(s, i) : s;

fn validate_nonempty(s: ints, ln: int) -> ints =
  let s0 = reset_line(s) in
  let s1 = ints_set(s0, 203, 0) in
  let s2 = ints_set(s1, 204, 0) in
  let s3 = iterate(scan_step, ln, s2, 0) in
  let e0 = ints_get(s3, 203, 0) in
  let s4 = e0 == 0 ? finish_line(s3) : s3 in
  let e1 = ints_get(s4, 203, 0) in
  let ne = ints_get(s4, 204, 0) in
  let ok = band(e1 == 0 ? 1 : 0, ne >= 1 ? 1 : 0) in
  ints_set(s4, 205, ok);

fn validate_buf(s: ints) -> ints =
  let ln = ints_get(s, 200, 0) in
  let bad_len = bor(ln <= 0 ? 1 : 0, ln > 4096 ? 1 : 0) in
  bad_len == 1 ? ints_set(s, 205, 0) : validate_nonempty(s, ln);

// Buffer builder helpers
fn bclr(s: ints) -> ints = ints_set(s, 201, 0);
fn bpush(s: ints, b: int) -> ints =
  let pos = ints_get(s, 201, 0) in
  let s1 = ints_set(s, 1000 + pos, b) in
  ints_set(s1, 201, pos + 1);
fn blf(s: ints) -> ints = bpush(s, 10);
fn bcrlf(s: ints) -> ints = bpush(bpush(s, 13), 10);
fn bsp(s: ints) -> ints = bpush(s, 32);
fn btab(s: ints) -> ints = bpush(s, 9);
fn bhash(s: ints) -> ints = bpush(s, 35);
fn commit_len(s: ints) -> ints =
  let pos = ints_get(s, 201, 0) in
  ints_set(s, 200, pos);

fn n_pm(s: ints) -> ints = bpush(bpush(bpush(bpush(bpush(bpush(bpush(bpush(bpush(bpush(s, 112), 111), 114), 116), 109), 97), 112), 112), 101), 114);
fn n_nfs(s: ints) -> ints = bpush(bpush(bpush(s, 110), 102), 115);
fn n_mnt(s: ints) -> ints = bpush(bpush(bpush(bpush(bpush(bpush(s, 109), 111), 117), 110), 116), 100);
fn n_nlock(s: ints) -> ints = bpush(bpush(bpush(bpush(bpush(bpush(bpush(bpush(s, 110), 108), 111), 99), 107), 109), 103), 114);
fn n_stat(s: ints) -> ints = bpush(bpush(bpush(bpush(bpush(bpush(s, 115), 116), 97), 116), 117), 115);
fn n_ypb(s: ints) -> ints = bpush(bpush(bpush(bpush(bpush(bpush(s, 121), 112), 98), 105), 110), 100);
fn n_sun(s: ints) -> ints = bpush(bpush(bpush(bpush(bpush(bpush(s, 115), 117), 110), 114), 112), 99);
fn n_rpc(s: ints) -> ints = bpush(bpush(bpush(s, 114), 112), 99);
fn n_foo(s: ints) -> ints = bpush(bpush(bpush(s, 102), 111), 111);
fn n_bar(s: ints) -> ints = bpush(bpush(bpush(s, 98), 97), 114);
fn d_100000(s: ints) -> ints = bpush(bpush(bpush(bpush(bpush(bpush(s, 49), 48), 48), 48), 48), 48);
fn d_100003(s: ints) -> ints = bpush(bpush(bpush(bpush(bpush(bpush(s, 49), 48), 48), 48), 48), 51);
fn d_100005(s: ints) -> ints = bpush(bpush(bpush(bpush(bpush(bpush(s, 49), 48), 48), 48), 48), 53);
fn d_100007(s: ints) -> ints = bpush(bpush(bpush(bpush(bpush(bpush(s, 49), 48), 48), 48), 48), 55);
fn d_100021(s: ints) -> ints = bpush(bpush(bpush(bpush(bpush(bpush(s, 49), 48), 48), 48), 50), 49);
fn d_100024(s: ints) -> ints = bpush(bpush(bpush(bpush(bpush(bpush(s, 49), 48), 48), 48), 50), 52);
fn d_max(s: ints) -> ints = bpush(bpush(bpush(bpush(bpush(bpush(bpush(bpush(bpush(bpush(s, 50), 49), 52), 55), 52), 56), 51), 54), 52), 55);
fn d_over(s: ints) -> ints = bpush(bpush(bpush(bpush(bpush(bpush(bpush(bpush(bpush(bpush(s, 50), 49), 52), 55), 52), 56), 51), 54), 52), 56);

fn fill_a(s: ints, i: int, d: int) -> ints = bpush(s, 97);
fn line_pm(s: ints) -> ints = d_100000(bsp(n_pm(s)));
fn line_nfs(s: ints) -> ints = d_100003(bsp(n_nfs(s)));

fn rec(s: ints, idx: int, want: int) -> ints =
  let s0 = commit_len(s) in
  let s1 = validate_buf(s0) in
  let got = ints_get(s1, 205, 0) in
  let ok = got == want ? 1 : 0 in
  let s2 = ints_set(s1, 100 + idx, ok) in
  let pa = ints_get(s2, 1, 0) in
  let fa = ints_get(s2, 2, 0) in
  let tot = ints_get(s2, 3, 0) in
  let s3 = ints_set(s2, 3, tot + 1) in
  ok == 1 ? ints_set(s3, 1, pa + 1) : ints_set(s3, 2, fa + 1);

fn run_a(s: ints) -> ints =
  let t0 = rec(blf(line_pm(bclr(s))), 0, 1) in
  let t1 = rec(line_pm(bclr(t0)), 1, 1) in
  let t2 = rec(bcrlf(line_pm(bclr(t1))), 2, 1) in
  let t3 = rec(blf(n_sun(bsp(line_pm(bclr(t2))))), 3, 1) in
  let t4 = rec(blf(n_rpc(bsp(n_sun(bsp(line_pm(bclr(t3))))))), 4, 1) in
  let t5 = rec(blf(d_100000(btab(n_pm(bclr(t4))))), 5, 1) in
  let t6 = rec(blf(d_100000(bsp(bsp(btab(n_pm(bclr(t5))))))), 6, 1) in
  let t7 = rec(blf(line_pm(bsp(bsp(bclr(t6))))), 7, 1) in
  let t8 = rec(blf(bsp(bsp(line_pm(bclr(t7))))), 8, 1) in
  let t9 = rec(blf(n_foo(bsp(bhash(blf(line_pm(bclr(t8))))))), 9, 1) in
  let t10 = rec(blf(line_pm(blf(n_foo(bhash(bclr(t9)))))), 10, 1) in
  rec(blf(n_foo(bhash(bsp(line_pm(bclr(t10)))))), 11, 1);

fn run_b(s: ints) -> ints =
  let t12 = rec(blf(n_foo(bhash(bsp(n_sun(bsp(line_pm(bclr(s)))))))), 12, 1) in
  let t13 = rec(blf(n_foo(bhash(line_pm(bclr(t12))))), 13, 1) in
  let t14 = rec(blf(line_nfs(blf(blf(line_pm(bclr(t13)))))), 14, 1) in
  let m0 = blf(line_pm(bclr(t14))) in
  let m1 = blf(line_nfs(m0)) in
  let m2 = blf(d_100005(bsp(n_mnt(m1)))) in
  let m3 = blf(d_100007(bsp(n_ypb(m2)))) in
  let m4 = blf(d_100021(bsp(n_nlock(m3)))) in
  let t15 = rec(blf(d_100024(bsp(n_stat(m4)))), 15, 1) in
  let t16 = rec(blf(bpush(bsp(n_foo(bclr(t15))), 48)), 16, 1) in
  let t17 = rec(blf(d_max(bsp(n_foo(bclr(t16))))), 17, 1) in
  let t18 = rec(blf(d_100000(bsp(n_bar(bpush(n_foo(bclr(t17)), 45))))), 18, 1) in
  let t19 = rec(blf(d_100000(bsp(n_bar(bpush(n_foo(bclr(t18)), 95))))), 19, 1) in
  let t20 = rec(blf(d_100000(bsp(iterate(fill_a, 63, bclr(t19), 0)))), 20, 1) in
  let t21 = rec(blf(n_sun(bsp(d_100000(bsp(n_nfs(bclr(t20))))))), 21, 1) in
  let t22 = rec(bclr(t21), 22, 0) in
  rec(blf(blf(bclr(t22))), 23, 0);

fn run_c(s: ints) -> ints =
  let t24 = rec(blf(n_foo(bhash(bclr(s)))), 24, 0) in
  let t25 = rec(blf(n_pm(bclr(t24))), 25, 0) in
  let t26 = rec(blf(bsp(n_pm(bclr(t25)))), 26, 0) in
  let t27 = rec(blf(n_foo(bsp(n_pm(bclr(t26))))), 27, 0) in
  let t28 = rec(blf(bpush(bpush(bsp(n_pm(bclr(t27))), 45), 49)), 28, 0) in
  let t29 = rec(blf(bpush(bpush(bsp(n_pm(bclr(t28))), 48), 49)), 29, 0) in
  let t30 = rec(blf(bpush(bpush(bsp(n_pm(bclr(t29))), 48), 48)), 30, 0) in
  let t31 = rec(blf(d_over(bsp(n_foo(bclr(t30))))), 31, 0) in
  let t32 = rec(blf(bpush(d_max(bsp(n_foo(bclr(t31)))), 48)), 32, 0) in
  let t33 = rec(blf(d_100003(bsp(n_pm(blf(line_pm(bclr(t32))))))), 33, 0) in
  let t34 = rec(blf(d_100000(bsp(n_nfs(blf(line_pm(bclr(t33))))))), 34, 0) in
  rec(blf(d_100000(bsp(iterate(fill_a, 64, bclr(t34), 0)))), 35, 0);

fn run_d(s: ints) -> ints =
  let t36 = rec(blf(d_100000(bsp(n_foo(bpush(bclr(s), 45))))), 36, 0) in
  let t37 = rec(blf(d_100000(bsp(n_foo(bpush(bclr(t36), 95))))), 37, 0) in
  let t38 = rec(blf(d_100000(bsp(bpush(n_foo(bclr(t37)), 46)))), 38, 0) in
  let t39 = rec(blf(d_100000(bsp(bpush(n_foo(bclr(t38)), 33)))), 39, 0) in
  let t40 = rec(blf(n_foo(bpush(bsp(line_pm(bclr(t39))), 45))), 40, 0) in
  let t41 = rec(blf(bpush(bsp(line_pm(bclr(t40))), 46)), 41, 0) in
  let t42 = rec(blf(bpush(bpush(line_pm(bclr(t41)), 13), 97)), 42, 0) in
  let t43 = rec(blf(bpush(line_pm(bclr(t42)), 0)), 43, 0) in
  let t44 = rec(blf(bpush(line_pm(bclr(t43)), 1)), 44, 0) in
  let t45 = rec(blf(bpush(line_pm(bclr(t44)), 127)), 45, 0) in
  let t46 = rec(blf(bpush(line_pm(bclr(t45)), 128)), 46, 0) in
  rec(blf(iterate(fill_a, 4096, bclr(t46), 0)), 47, 0);

fn main(s: ints) -> ints =
  let s0 = ints_set(s, 0, 0) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 0) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = run_a(s4) in
  let s6 = run_b(s5) in
  let s7 = run_c(s6) in
  let s8 = run_d(s7) in
  let pa = ints_get(s8, 1, 0) in
  let fa = ints_get(s8, 2, 0) in
  let tot = ints_get(s8, 3, 0) in
  let all_ok = band(pa == tot ? 1 : 0, band(fa == 0 ? 1 : 0, tot == 48 ? 1 : 0)) in
  let s9 = ints_set(s8, 0, 1380991797) in
  let s10 = ints_set(s9, 4, all_ok) in
  ints_set(s10, 5, 1380991797);
