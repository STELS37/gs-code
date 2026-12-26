// pam-limits-conf-hdr-pure-gs
// Pure-GS zero-libc validator for Linux limits.conf(5) (/etc/security/limits.conf).
//
// Format: <domain> <type> <item> <value>
//   - Whitespace-separated 4-field entries (space/tab)
//   - ASCII LF or CRLF line endings (rejects bare CR)
//   - Rejects control bytes (<32 except TAB/LF/CR, and >=127)
//   - Rejects empty, blank-only, comment-only, and oversized (>4096) inputs
//   - domain: '*', '%', '%group', '@group', username [a-z_][a-z0-9_-]* (len 1..32), or UID [0-9]+
//   - type: soft | hard | -
//   - item: core|data|fsize|memlock|nofile|rss|stack|cpu|nproc|as|maxlogins|maxsyslogins|priority|locks|sigpending|msgqueue|nice|rtprio|rttime
//   - value: 'unlimited' | -1 | 0..1000000000 (for nice/priority: -20..19)
//   - Rejects duplicate (domain, type, item) triples (up to 64 entries)
//   - '#' comment lines and blank lines permitted
//
// MAGIC = 0x50414D4C ("PAML") = 1346456908
// Output ABI (s:ints, size 8192):
//   s[0] = 1346456908 ("PAML")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1346456908)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47
//
// Scratch slots:
//   s[200] = len
//   s[202] = phase (0=start, 1=dom, 2=sp1, 3=type, 4=sp2, 5=item, 6=sp3, 7=val, 8=tail, 9=comment, 10=saw_cr)
//   s[203] = err
//   s[204] = n_entries
//   s[205] = validate_result
//   s[206] = field_len
//   s[207] = cur_hash
//   s[208] = dom_mode (1=alpha, 2=num, 3=star, 4=pct_opt, 5=at_req, 6=pct_name, 7=at_name)
//   s[209] = num_val
//   s[210] = dom_hash
//   s[211] = type_id
//   s[212] = item_id
//   s[213] = val_mode (1=pos_num, 2=neg_sign, 3=neg_num, 4=alpha)
//   s[214] = cr_ret_phase
//   s[1000..5095] = input buffer
//   s[6000..6063] = seen dom_hash
//   s[6100..6163] = seen type_id
//   s[6200..6263] = seen item_id

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_lower(b: int) -> int = band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0);
fn is_dig(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_name_start(b: int) -> int = bor(is_lower(b), b == 95 ? 1 : 0);
fn is_name_cont(b: int) -> int =
  bor(is_lower(b), bor(is_dig(b), bor(b == 95 ? 1 : 0, b == 45 ? 1 : 0)));
fn is_ctl(b: int) -> int =
  let lo = band(b < 32 ? 1 : 0, band(bnot(b == 9 ? 1 : 0), band(bnot(b == 10 ? 1 : 0), bnot(b == 13 ? 1 : 0)))) in
  bor(lo, b >= 127 ? 1 : 0);
fn can_append_1e9(cur: int, d: int) -> int =
  bor(cur < 100000000 ? 1 : 0, band(cur == 100000000 ? 1 : 0, d == 0 ? 1 : 0));

fn lookup_type(h: int) -> int =
  h == 535905 ? 1 :
  (h == 195106 ? 2 :
  (h == 45 ? 3 : 0));

fn lookup_item(h: int) -> int =
  h == 59606 ? 1 : (h == 76001 ? 2 : (h == 729604 ? 3 : (h == 137345 ? 4 : (h == 850715 ? 5 : (h == 113234 ? 6 : (h == 756737 ? 7 : (h == 98728 ? 8 : (h == 36681 ? 9 : (h == 3122 ? 10 : (h == 493827 ? 11 : (h == 793062 ? 12 : (h == 715478 ? 13 : (h == 145331 ? 14 : (h == 178542 ? 15 : (h == 296221 ? 16 : (h == 381076 ? 17 : (h == 291040 ? 18 : (h == 401669 ? 19 : (0)))))))))))))))))));

fn check_val_ok(item_id: int, vmode: int, h: int, num: int) -> int =
  let is_np = bor(item_id == 13 ? 1 : 0, item_id == 17 ? 1 : 0) in
  let ok_unlim = band(bnot(is_np), band(vmode == 4 ? 1 : 0, h == 557891 ? 1 : 0)) in
  let ok_pos_np = band(is_np, band(vmode == 1 ? 1 : 0, num <= 19 ? 1 : 0)) in
  let ok_neg_np = band(is_np, band(vmode == 3 ? 1 : 0, band(num >= 1 ? 1 : 0, num <= 20 ? 1 : 0))) in
  let ok_pos_gen = band(bnot(is_np), band(vmode == 1 ? 1 : 0, num <= 1000000000 ? 1 : 0)) in
  let ok_neg_gen = band(bnot(is_np), band(vmode == 3 ? 1 : 0, num == 1 ? 1 : 0)) in
  bor(ok_unlim, bor(ok_pos_np, bor(ok_neg_np, bor(ok_pos_gen, ok_neg_gen))));

fn set_err(s: ints, code: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let ne = e == 0 ? code : e in
  ints_set(s, 203, ne);

fn reset_line(s: ints) -> ints =
  let s1 = ints_set(s, 202, 0) in
  let s2 = ints_set(s1, 206, 0) in
  let s3 = ints_set(s2, 207, 0) in
  let s4 = ints_set(s3, 208, 0) in
  let s5 = ints_set(s4, 209, 0) in
  let s6 = ints_set(s5, 210, 0) in
  let s7 = ints_set(s6, 211, 0) in
  let s8 = ints_set(s7, 212, 0) in
  let s9 = ints_set(s8, 213, 0) in
  ints_set(s9, 214, 0);

fn commit_entry(s: ints) -> ints =
  let item_id = ints_get(s, 212, 0) in
  let vmode = ints_get(s, 213, 0) in
  let h = ints_get(s, 207, 0) in
  let num = ints_get(s, 209, 0) in
  let val_ok = check_val_ok(item_id, vmode, h, num) in
  let ne = ints_get(s, 204, 0) in
  let dh = ints_get(s, 210, 0) in
  let tid = ints_get(s, 211, 0) in
  let ok = band(val_ok, ne < 64 ? 1 : 0) in
  let sh = ok == 1 ? (6000 + ne) : 215 in
  let st = ok == 1 ? (6100 + ne) : 216 in
  let si = ok == 1 ? (6200 + ne) : 217 in
  let s1 = ints_set(s, sh, dh) in
  let s2 = ints_set(s1, st, tid) in
  let s3 = ints_set(s2, si, item_id) in
  let s4 = ints_set(s3, 204, ok == 1 ? (ne + 1) : ne) in
  let s5 = ok == 1 ? s4 : set_err(s4, 10) in
  reset_line(s5);

fn do_p0(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let hash = b == 35 ? 1 : 0 in
  let star = b == 42 ? 1 : 0 in
  let pct = b == 37 ? 1 : 0 in
  let at = b == 64 ? 1 : 0 in
  let ns = is_name_start(b) in
  let dg = is_dig(b) in
  let dom_st = bor(star, bor(pct, bor(at, bor(ns, dg)))) in
  let valid = bor(ws, bor(lf, bor(cr, bor(hash, dom_st)))) in
  let s1 = cr == 1 ? ints_set(s, 214, 0) : s in
  let nph = bor(ws, lf) == 1 ? 0 : (cr == 1 ? 10 : (hash == 1 ? 9 : (dom_st == 1 ? 1 : 0))) in
  let s2 = ints_set(s1, 202, nph) in
  let dmode = ns == 1 ? 1 : (dg == 1 ? 2 : (star == 1 ? 3 : (pct == 1 ? 4 : (at == 1 ? 5 : 0)))) in
  let s3 = dom_st == 1 ? ints_set(s2, 208, dmode) : s2 in
  let s4 = dom_st == 1 ? ints_set(s3, 207, hstep(0, b)) : s3 in
  let fl0 = bor(ns, dg) == 1 ? 1 : 0 in
  let s5 = dom_st == 1 ? ints_set(s4, 206, fl0) : s4 in
  valid == 1 ? s5 : set_err(s5, 11);

fn do_p1(s: ints, b: int) -> ints =
  let dm = ints_get(s, 208, 0) in
  let fl = ints_get(s, 206, 0) in
  let h = ints_get(s, 207, 0) in
  let ws = is_ws(b) in
  let ok_end = band(ws, bnot(dm == 5 ? 1 : 0)) in
  let ok_a = band(dm == 1 ? 1 : 0, band(is_name_cont(b), fl < 32 ? 1 : 0)) in
  let ok_n = band(dm == 2 ? 1 : 0, band(is_dig(b), fl < 10 ? 1 : 0)) in
  let ok_ps = band(dm == 4 ? 1 : 0, is_name_start(b)) in
  let ok_as = band(dm == 5 ? 1 : 0, is_name_start(b)) in
  let ok_pc = band(dm == 6 ? 1 : 0, band(is_name_cont(b), fl < 32 ? 1 : 0)) in
  let ok_ac = band(dm == 7 ? 1 : 0, band(is_name_cont(b), fl < 32 ? 1 : 0)) in
  let ok_c = bor(ok_a, bor(ok_n, bor(ok_ps, bor(ok_as, bor(ok_pc, ok_ac))))) in
  let s1 = ok_end == 1 ? ints_set(s, 210, h) : s in
  let s2 = ok_end == 1 ? ints_set(s1, 202, 2) : s1 in
  let s3 = ok_end == 1 ? ints_set(s2, 207, 0) : s2 in
  let s4 = ok_end == 1 ? ints_set(s3, 206, 0) : s3 in
  let s5 = band(bnot(ok_end), ok_c) == 1 ? ints_set(s4, 207, hstep(h, b)) : s4 in
  let s6 = band(bnot(ok_end), ok_c) == 1 ? ints_set(s5, 206, fl + 1) : s5 in
  let ndm = ok_ps == 1 ? 6 : (ok_as == 1 ? 7 : dm) in
  let s7 = band(bnot(ok_end), bor(ok_ps, ok_as)) == 1 ? ints_set(s6, 208, ndm) : s6 in
  bor(ok_end, ok_c) == 1 ? s7 : set_err(s7, 12);

fn do_p2(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let ok_c = bor(is_lower(b), b == 45 ? 1 : 0) in
  let s1 = ok_c == 1 ? ints_set(s, 202, 3) : s in
  let s2 = ok_c == 1 ? ints_set(s1, 207, hstep(0, b)) : s1 in
  let s3 = ok_c == 1 ? ints_set(s2, 206, 1) : s2 in
  bor(ws, ok_c) == 1 ? s3 : set_err(s3, 13);

fn do_p3(s: ints, b: int) -> ints =
  let h = ints_get(s, 207, 0) in
  let fl = ints_get(s, 206, 0) in
  let ws = is_ws(b) in
  let tid = ws == 1 ? lookup_type(h) : 0 in
  let ok_end = band(ws, tid >= 1 ? 1 : 0) in
  let ok_c = band(is_lower(b), fl < 8 ? 1 : 0) in
  let s1 = ok_end == 1 ? ints_set(s, 211, tid) : s in
  let s2 = ok_end == 1 ? ints_set(s1, 202, 4) : s1 in
  let s3 = ok_end == 1 ? ints_set(s2, 207, 0) : s2 in
  let s4 = ok_end == 1 ? ints_set(s3, 206, 0) : s3 in
  let s5 = band(bnot(ws), ok_c) == 1 ? ints_set(s4, 207, hstep(h, b)) : s4 in
  let s6 = band(bnot(ws), ok_c) == 1 ? ints_set(s5, 206, fl + 1) : s5 in
  bor(ok_end, band(bnot(ws), ok_c)) == 1 ? s6 : set_err(s6, 14);

fn do_p4(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let ok_c = is_lower(b) in
  let s1 = ok_c == 1 ? ints_set(s, 202, 5) : s in
  let s2 = ok_c == 1 ? ints_set(s1, 207, hstep(0, b)) : s1 in
  let s3 = ok_c == 1 ? ints_set(s2, 206, 1) : s2 in
  bor(ws, ok_c) == 1 ? s3 : set_err(s3, 15);

fn do_p5(s: ints, b: int) -> ints =
  let h = ints_get(s, 207, 0) in
  let fl = ints_get(s, 206, 0) in
  let ws = is_ws(b) in
  let iid = ws == 1 ? lookup_item(h) : 0 in
  let ok_end = band(ws, iid >= 1 ? 1 : 0) in
  let ok_c = band(is_lower(b), fl < 16 ? 1 : 0) in
  let s1 = ok_end == 1 ? ints_set(s, 212, iid) : s in
  let s2 = ok_end == 1 ? ints_set(s1, 202, 6) : s1 in
  let s3 = ok_end == 1 ? ints_set(s2, 207, 0) : s2 in
  let s4 = ok_end == 1 ? ints_set(s3, 206, 0) : s3 in
  let s5 = band(bnot(ws), ok_c) == 1 ? ints_set(s4, 207, hstep(h, b)) : s4 in
  let s6 = band(bnot(ws), ok_c) == 1 ? ints_set(s5, 206, fl + 1) : s5 in
  bor(ok_end, band(bnot(ws), ok_c)) == 1 ? s6 : set_err(s6, 16);

fn do_p6(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let dg = is_dig(b) in
  let minus = b == 45 ? 1 : 0 in
  let lo = is_lower(b) in
  let st = bor(dg, bor(minus, lo)) in
  let vm = dg == 1 ? 1 : (minus == 1 ? 2 : (lo == 1 ? 4 : 0)) in
  let s1 = st == 1 ? ints_set(s, 202, 7) : s in
  let s2 = st == 1 ? ints_set(s1, 213, vm) : s1 in
  let s3 = dg == 1 ? ints_set(s2, 209, b - 48) : (st == 1 ? ints_set(s2, 209, 0) : s2) in
  let s4 = lo == 1 ? ints_set(s3, 207, hstep(0, b)) : (st == 1 ? ints_set(s3, 207, 0) : s3) in
  let s5 = st == 1 ? ints_set(s4, 206, 1) : s4 in
  bor(ws, st) == 1 ? s5 : set_err(s5, 17);

fn do_p7(s: ints, b: int) -> ints =
  let vm = ints_get(s, 213, 0) in
  let cur = ints_get(s, 209, 0) in
  let h = ints_get(s, 207, 0) in
  let fl = ints_get(s, 206, 0) in
  let ws = is_ws(b) in
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let dg = is_dig(b) in
  let d = b - 48 in
  let lo = is_lower(b) in
  let ok_end = band(bor(ws, bor(lf, cr)), bnot(vm == 2 ? 1 : 0)) in
  let ok_d1 = band(vm == 1 ? 1 : 0, band(dg, can_append_1e9(cur, d))) in
  let ok_d2 = band(vm == 2 ? 1 : 0, dg) in
  let ok_d3 = band(vm == 3 ? 1 : 0, band(dg, can_append_1e9(cur, d))) in
  let ok_lo = band(vm == 4 ? 1 : 0, band(lo, fl < 16 ? 1 : 0)) in
  let ok_c = bor(ok_d1, bor(ok_d2, bor(ok_d3, ok_lo))) in
  let s1 = lf == 1 ? (ok_end == 1 ? commit_entry(s) : set_err(s, 18)) :
    (cr == 1 ? (ok_end == 1 ? ints_set(ints_set(s, 214, 7), 202, 10) : set_err(s, 18)) :
    (ws == 1 ? (ok_end == 1 ? ints_set(s, 202, 8) : set_err(s, 18)) :
    (ok_c == 1 ?
      let t1 = ok_lo == 1 ? ints_set(s, 207, hstep(h, b)) : ints_set(s, 209, cur * 10 + d) in
      let t2 = ok_d2 == 1 ? ints_set(t1, 213, 3) : t1 in
      ints_set(t2, 206, fl + 1) :
      set_err(s, 18)))) in
  s1;

fn do_p8(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  lf == 1 ? commit_entry(s) : (cr == 1 ? ints_set(ints_set(s, 214, 8), 202, 10) : (ws == 1 ? s : set_err(s, 19)));

fn do_p9(s: ints, b: int) -> ints =
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  lf == 1 ? reset_line(s) : (cr == 1 ? ints_set(ints_set(s, 214, 9), 202, 10) : s);

fn do_p10(s: ints, b: int) -> ints =
  let ret = ints_get(s, 214, 0) in
  let lf = b == 10 ? 1 : 0 in
  lf == 1 ? (bor(ret == 7 ? 1 : 0, ret == 8 ? 1 : 0) == 1 ? commit_entry(s) : reset_line(s)) : set_err(s, 20);

fn step_byte(s: ints, i: int, unused: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let b = ints_get(s, 1000 + i, 0) in
  let ph = ints_get(s, 202, 0) in
  let ctl_bad = is_ctl(b) in
  e != 0 ? s : (ctl_bad == 1 ? set_err(s, 2) :
    (ph == 0 ? do_p0(s, b) :
    (ph == 1 ? do_p1(s, b) :
    (ph == 2 ? do_p2(s, b) :
    (ph == 3 ? do_p3(s, b) :
    (ph == 4 ? do_p4(s, b) :
    (ph == 5 ? do_p5(s, b) :
    (ph == 6 ? do_p6(s, b) :
    (ph == 7 ? do_p7(s, b) :
    (ph == 8 ? do_p8(s, b) :
    (ph == 9 ? do_p9(s, b) :
     do_p10(s, b))))))))))));

fn finish_eof(s: ints) -> ints =
  let e = ints_get(s, 203, 0) in
  let ph = ints_get(s, 202, 0) in
  e != 0 ? s :
    (bor(ph == 7 ? 1 : 0, ph == 8 ? 1 : 0) == 1 ? commit_entry(s) :
    (bor(ph == 0 ? 1 : 0, ph == 9 ? 1 : 0) == 1 ? s : set_err(s, 21)));

fn dup_pair_step(s: ints, k: int, unused: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let ne = ints_get(s, 204, 0) in
  let i = k / 64 in
  let j = k % 64 in
  let active = band(e == 0 ? 1 : 0, band(j > i ? 1 : 0, j < ne ? 1 : 0)) in
  let di = active == 1 ? ints_get(s, 6000 + i, 0) : -1 in
  let dj = active == 1 ? ints_get(s, 6000 + j, 0) : -2 in
  let ti = active == 1 ? ints_get(s, 6100 + i, 0) : -1 in
  let tj = active == 1 ? ints_get(s, 6100 + j, 0) : -2 in
  let ii = active == 1 ? ints_get(s, 6200 + i, 0) : -1 in
  let ij = active == 1 ? ints_get(s, 6200 + j, 0) : -2 in
  let dup = active == 1 ? band(di == dj ? 1 : 0, band(ti == tj ? 1 : 0, ii == ij ? 1 : 0)) : 0 in
  dup == 1 ? set_err(s, 22) : s;

fn validate_buf(s: ints, ln: int) -> ints =
  let s0 = reset_line(s) in
  let s1 = ints_set(s0, 200, ln) in
  let s2 = ints_set(s1, 203, 0) in
  let s3 = ints_set(s2, 204, 0) in
  let s4 = ints_set(s3, 205, 0) in
  let sz_ok = band(ln >= 1 ? 1 : 0, ln <= 4096 ? 1 : 0) in
  let s5 = sz_ok == 1 ? iterate(step_byte, ln, s4, 0) : set_err(s4, 3) in
  let s6 = finish_eof(s5) in
  let e2 = ints_get(s6, 203, 0) in
  let ne = ints_get(s6, 204, 0) in
  let n_dup = band(e2 == 0 ? 1 : 0, ne >= 2 ? 1 : 0) == 1 ? (ne * 64) : 0 in
  let s7 = iterate(dup_pair_step, n_dup, s6, 0) in
  let e3 = ints_get(s7, 203, 0) in
  let ne3 = ints_get(s7, 204, 0) in
  let ok = band(e3 == 0 ? 1 : 0, ne3 >= 1 ? 1 : 0) in
  ints_set(s7, 205, ok);

fn put1(s: ints, off: int, a: int) -> ints = ints_set(s, off, a);
fn put2(s: ints, off: int, a: int, b: int) -> ints =
  let s1 = ints_set(s, off, a) in ints_set(s1, off + 1, b);
fn put4(s: ints, off: int, a: int, b: int, c: int, d: int) -> ints =
  let s1 = put2(s, off, a, b) in put2(s1, off + 2, c, d);
fn put6(s: ints, off: int, a: int, b: int, c: int, d: int, e: int, f: int) -> ints =
  let s1 = put4(s, off, a, b, c, d) in put2(s1, off + 4, e, f);

fn rec_res(s: ints, idx: int, exp: int) -> ints =
  let got = ints_get(s, 205, 0) in
  let ok = got == exp ? 1 : 0 in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let s1 = ints_set(s, 100 + idx, ok) in
  let s2 = ints_set(s1, 1, p + ok) in
  ints_set(s2, 2, f + bnot(ok));

fn test_0(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 111, 102, 105, 108) in
  let s3 = put6(s2, 1012, 101, 32, 54, 53, 53, 51) in
  let s4 = put2(s3, 1018, 54, 10) in
  let sv = validate_buf(s4, 20) in
  rec_res(sv, 0, 1);

fn test_1(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 104, 97, 114, 100) in
  let s2 = put6(s1, 1006, 32, 110, 111, 102, 105, 108) in
  let s3 = put6(s2, 1012, 101, 32, 54, 53, 53, 51) in
  let s4 = put2(s3, 1018, 54, 10) in
  let sv = validate_buf(s4, 20) in
  rec_res(sv, 1, 1);

fn test_2(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 45, 32, 110, 111) in
  let s2 = put6(s1, 1006, 102, 105, 108, 101, 32, 54) in
  let s3 = put4(s2, 1012, 53, 53, 51, 54) in
  let s4 = put1(s3, 1016, 10) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 2, 1);

fn test_3(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 99, 111, 114, 101, 32) in
  let s3 = put6(s2, 1012, 48, 10, 42, 32, 104, 97) in
  let s4 = put6(s3, 1018, 114, 100, 32, 99, 111, 114) in
  let s5 = put6(s4, 1024, 101, 32, 117, 110, 108, 105) in
  let s6 = put6(s5, 1030, 109, 105, 116, 101, 100, 10) in
  let sv = validate_buf(s6, 36) in
  rec_res(sv, 3, 1);

fn test_4(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 64, 119, 104, 101, 101, 108) in
  let s2 = put6(s1, 1006, 32, 115, 111, 102, 116, 32) in
  let s3 = put6(s2, 1012, 110, 112, 114, 111, 99, 32) in
  let s4 = put6(s3, 1018, 52, 48, 57, 54, 10, 64) in
  let s5 = put6(s4, 1024, 119, 104, 101, 101, 108, 32) in
  let s6 = put6(s5, 1030, 104, 97, 114, 100, 32, 110) in
  let s7 = put6(s6, 1036, 112, 114, 111, 99, 32, 56) in
  let s8 = put4(s7, 1042, 49, 57, 50, 10) in
  let sv = validate_buf(s8, 46) in
  rec_res(sv, 4, 1);

fn test_5(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 37, 97, 100, 109, 105, 110) in
  let s2 = put6(s1, 1006, 115, 32, 104, 97, 114, 100) in
  let s3 = put6(s2, 1012, 32, 109, 101, 109, 108, 111) in
  let s4 = put6(s3, 1018, 99, 107, 32, 117, 110, 108) in
  let s5 = put6(s4, 1024, 105, 109, 105, 116, 101, 100) in
  let s6 = put1(s5, 1030, 10) in
  let sv = validate_buf(s6, 31) in
  rec_res(sv, 5, 1);

fn test_6(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 37, 32, 104, 97, 114, 100) in
  let s2 = put6(s1, 1006, 32, 109, 97, 120, 108, 111) in
  let s3 = put6(s2, 1012, 103, 105, 110, 115, 32, 49) in
  let s4 = put2(s3, 1018, 48, 10) in
  let sv = validate_buf(s4, 20) in
  rec_res(sv, 6, 1);

fn test_7(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 32) in
  let s2 = put6(s1, 1006, 115, 111, 102, 116, 32, 102) in
  let s3 = put6(s2, 1012, 115, 105, 122, 101, 32, 49) in
  let s4 = put6(s3, 1018, 48, 48, 48, 48, 48, 48) in
  let s5 = put1(s4, 1024, 10) in
  let sv = validate_buf(s5, 25) in
  rec_res(sv, 7, 1);

fn test_8(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 95, 115, 118, 99, 45, 48) in
  let s2 = put6(s1, 1006, 49, 9, 115, 111, 102, 116) in
  let s3 = put6(s2, 1012, 9, 115, 116, 97, 99, 107) in
  let s4 = put6(s3, 1018, 9, 56, 49, 57, 50, 10) in
  let sv = validate_buf(s4, 24) in
  rec_res(sv, 8, 1);

fn test_9(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 49, 48, 48, 48, 32, 115) in
  let s2 = put6(s1, 1006, 111, 102, 116, 32, 99, 112) in
  let s3 = put4(s2, 1012, 117, 32, 54, 48) in
  let s4 = put1(s3, 1016, 10) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 9, 1);

fn test_10(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 111, 102, 105, 108) in
  let s3 = put6(s2, 1012, 101, 32, 52, 48, 57, 54) in
  let s4 = put6(s3, 1018, 13, 10, 42, 32, 104, 97) in
  let s5 = put6(s4, 1024, 114, 100, 32, 110, 111, 102) in
  let s6 = put6(s5, 1030, 105, 108, 101, 32, 56, 49) in
  let s7 = put4(s6, 1036, 57, 50, 13, 10) in
  let sv = validate_buf(s7, 40) in
  rec_res(sv, 10, 1);

fn test_11(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 111, 102, 105, 108) in
  let s3 = put6(s2, 1012, 101, 32, 52, 48, 57, 54) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 11, 1);

fn test_12(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 35, 32, 47, 101, 116, 99) in
  let s2 = put6(s1, 1006, 47, 115, 101, 99, 117, 114) in
  let s3 = put6(s2, 1012, 105, 116, 121, 47, 108, 105) in
  let s4 = put6(s3, 1018, 109, 105, 116, 115, 46, 99) in
  let s5 = put6(s4, 1024, 111, 110, 102, 10, 42, 32) in
  let s6 = put6(s5, 1030, 115, 111, 102, 116, 32, 110) in
  let s7 = put6(s6, 1036, 111, 102, 105, 108, 101, 32) in
  let s8 = put4(s7, 1042, 49, 48, 50, 52) in
  let s9 = put1(s8, 1046, 10) in
  let sv = validate_buf(s9, 47) in
  rec_res(sv, 12, 1);

fn test_13(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 32, 32, 32, 35, 32, 105) in
  let s2 = put6(s1, 1006, 110, 100, 101, 110, 116, 101) in
  let s3 = put6(s2, 1012, 100, 32, 99, 111, 109, 109) in
  let s4 = put6(s3, 1018, 101, 110, 116, 10, 32, 32) in
  let s5 = put6(s4, 1024, 10, 42, 32, 115, 111, 102) in
  let s6 = put6(s5, 1030, 116, 32, 100, 97, 116, 97) in
  let s7 = put6(s6, 1036, 32, 117, 110, 108, 105, 109) in
  let s8 = put4(s7, 1042, 105, 116, 101, 100) in
  let s9 = put1(s8, 1046, 10) in
  let sv = validate_buf(s9, 47) in
  rec_res(sv, 13, 1);

fn test_14(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 45, 32, 110, 105) in
  let s2 = put6(s1, 1006, 99, 101, 32, 45, 50, 48) in
  let s3 = put1(s2, 1012, 10) in
  let sv = validate_buf(s3, 13) in
  rec_res(sv, 14, 1);

fn test_15(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 112, 114, 105, 111, 114) in
  let s3 = put6(s2, 1012, 105, 116, 121, 32, 45, 49) in
  let s4 = put6(s3, 1018, 48, 10, 42, 32, 104, 97) in
  let s5 = put6(s4, 1024, 114, 100, 32, 112, 114, 105) in
  let s6 = put6(s5, 1030, 111, 114, 105, 116, 121, 32) in
  let s7 = put2(s6, 1036, 49, 57) in
  let s8 = put1(s7, 1038, 10) in
  let sv = validate_buf(s8, 39) in
  rec_res(sv, 15, 1);

fn test_16(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 114, 116, 116, 105, 109) in
  let s3 = put6(s2, 1012, 101, 32, 50, 48, 48, 48) in
  let s4 = put2(s3, 1018, 48, 48) in
  let s5 = put1(s4, 1020, 10) in
  let sv = validate_buf(s5, 21) in
  rec_res(sv, 16, 1);

fn test_17(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 104, 97, 114, 100) in
  let s2 = put6(s1, 1006, 32, 114, 116, 112, 114, 105) in
  let s3 = put4(s2, 1012, 111, 32, 57, 57) in
  let s4 = put1(s3, 1016, 10) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 17, 1);

fn test_18(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 109, 115, 103, 113, 117) in
  let s3 = put6(s2, 1012, 101, 117, 101, 32, 56, 49) in
  let s4 = put4(s3, 1018, 57, 50, 48, 48) in
  let s5 = put1(s4, 1022, 10) in
  let sv = validate_buf(s5, 23) in
  rec_res(sv, 18, 1);

fn test_19(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 115, 105, 103, 112, 101) in
  let s3 = put6(s2, 1012, 110, 100, 105, 110, 103, 32) in
  let s4 = put6(s3, 1018, 49, 54, 51, 56, 52, 10) in
  let sv = validate_buf(s4, 24) in
  rec_res(sv, 19, 1);

fn test_20(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 108, 111, 99, 107, 115) in
  let s3 = put6(s2, 1012, 32, 49, 48, 50, 52, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 20, 1);

fn test_21(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 97, 115, 32, 117, 110) in
  let s3 = put6(s2, 1012, 108, 105, 109, 105, 116, 101) in
  let s4 = put2(s3, 1018, 100, 10) in
  let sv = validate_buf(s4, 20) in
  rec_res(sv, 21, 1);

fn test_22(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 114, 115, 115, 32, 49) in
  let s3 = put6(s2, 1012, 48, 48, 48, 48, 48, 48) in
  let s4 = put4(s3, 1018, 48, 48, 48, 10) in
  let sv = validate_buf(s4, 22) in
  rec_res(sv, 22, 1);

fn test_23(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 111, 102, 105, 108) in
  let s3 = put6(s2, 1012, 101, 32, 45, 49, 10, 42) in
  let s4 = put6(s3, 1018, 32, 104, 97, 114, 100, 32) in
  let s5 = put6(s4, 1024, 109, 97, 120, 115, 121, 115) in
  let s6 = put6(s5, 1030, 108, 111, 103, 105, 110, 115) in
  let s7 = put4(s6, 1036, 32, 53, 48, 10) in
  let sv = validate_buf(s7, 40) in
  rec_res(sv, 23, 1);

fn test_24(s: ints) -> ints =
  let s0 = s in
  let sv = validate_buf(s0, 0) in
  rec_res(sv, 24, 0);

fn test_25(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 10, 10, 32, 32, 9, 32) in
  let s2 = put1(s1, 1006, 10) in
  let sv = validate_buf(s2, 7) in
  rec_res(sv, 25, 0);

fn test_26(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 35, 32, 99, 111, 109, 109) in
  let s2 = put6(s1, 1006, 101, 110, 116, 32, 111, 110) in
  let s3 = put2(s2, 1012, 108, 121) in
  let s4 = put1(s3, 1014, 10) in
  let sv = validate_buf(s4, 15) in
  rec_res(sv, 26, 0);

fn test_27(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 111, 102, 105, 108) in
  let s3 = put6(s2, 1012, 101, 32, 49, 48, 50, 52) in
  let s4 = put1(s3, 1018, 13) in
  let sv = validate_buf(s4, 19) in
  rec_res(sv, 27, 0);

fn test_28(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 111, 102, 105, 108) in
  let s3 = put6(s2, 1012, 101, 32, 49, 48, 50, 52) in
  let s4 = put6(s3, 1018, 13, 42, 32, 104, 97, 114) in
  let s5 = put6(s4, 1024, 100, 32, 110, 111, 102, 105) in
  let s6 = put6(s5, 1030, 108, 101, 32, 50, 48, 52) in
  let s7 = put2(s6, 1036, 56, 10) in
  let sv = validate_buf(s7, 38) in
  rec_res(sv, 28, 0);

fn test_29(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 111, 102, 105, 108) in
  let s3 = put2(s2, 1012, 101, 10) in
  let sv = validate_buf(s3, 14) in
  rec_res(sv, 29, 0);

fn test_30(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 111, 102, 105, 108) in
  let s3 = put6(s2, 1012, 101, 32, 49, 48, 50, 52) in
  let s4 = put6(s3, 1018, 32, 101, 120, 116, 114, 97) in
  let s5 = put1(s4, 1024, 10) in
  let sv = validate_buf(s5, 25) in
  rec_res(sv, 30, 0);

fn test_31(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 109, 101, 100, 105) in
  let s2 = put6(s1, 1006, 117, 109, 32, 110, 111, 102) in
  let s3 = put6(s2, 1012, 105, 108, 101, 32, 49, 48) in
  let s4 = put2(s3, 1018, 50, 52) in
  let s5 = put1(s4, 1020, 10) in
  let sv = validate_buf(s5, 21) in
  rec_res(sv, 31, 0);

fn test_32(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 98, 111, 103, 117, 115) in
  let s3 = put6(s2, 1012, 32, 49, 48, 50, 52, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 32, 0);

fn test_33(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 111, 102, 105, 108) in
  let s3 = put6(s2, 1012, 101, 32, 97, 98, 99, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 33, 0);

fn test_34(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 111, 102, 105, 108) in
  let s3 = put6(s2, 1012, 101, 32, 117, 110, 108, 105) in
  let s4 = put2(s3, 1018, 109, 10) in
  let sv = validate_buf(s4, 20) in
  rec_res(sv, 34, 0);

fn test_35(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 111, 102, 105, 108) in
  let s3 = put4(s2, 1012, 101, 32, 45, 50) in
  let s4 = put1(s3, 1016, 10) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 35, 0);

fn test_36(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 105, 99, 101, 32) in
  let s3 = put4(s2, 1012, 45, 50, 49, 10) in
  let sv = validate_buf(s3, 16) in
  rec_res(sv, 36, 0);

fn test_37(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 105, 99, 101, 32) in
  let s3 = put2(s2, 1012, 50, 48) in
  let s4 = put1(s3, 1014, 10) in
  let sv = validate_buf(s4, 15) in
  rec_res(sv, 37, 0);

fn test_38(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 112, 114, 105, 111, 114) in
  let s3 = put6(s2, 1012, 105, 116, 121, 32, 45, 50) in
  let s4 = put2(s3, 1018, 49, 10) in
  let sv = validate_buf(s4, 20) in
  rec_res(sv, 38, 0);

fn test_39(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 112, 114, 105, 111, 114) in
  let s3 = put6(s2, 1012, 105, 116, 121, 32, 50, 48) in
  let s4 = put1(s3, 1018, 10) in
  let sv = validate_buf(s4, 19) in
  rec_res(sv, 39, 0);

fn test_40(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 111, 102, 105, 108) in
  let s3 = put6(s2, 1012, 101, 32, 49, 48, 48, 48) in
  let s4 = put6(s3, 1018, 48, 48, 48, 48, 48, 49) in
  let s5 = put1(s4, 1024, 10) in
  let sv = validate_buf(s5, 25) in
  rec_res(sv, 40, 0);

fn test_41(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 111, 102, 105, 108) in
  let s3 = put6(s2, 1012, 101, 32, 49, 48, 50, 52) in
  let s4 = put6(s3, 1018, 10, 42, 32, 115, 111, 102) in
  let s5 = put6(s4, 1024, 116, 32, 110, 111, 102, 105) in
  let s6 = put6(s5, 1030, 108, 101, 32, 50, 48, 52) in
  let s7 = put2(s6, 1036, 56, 10) in
  let sv = validate_buf(s7, 38) in
  rec_res(sv, 41, 0);

fn test_42(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 64, 119, 104, 101, 101, 108) in
  let s2 = put6(s1, 1006, 32, 104, 97, 114, 100, 32) in
  let s3 = put6(s2, 1012, 110, 112, 114, 111, 99, 32) in
  let s4 = put6(s3, 1018, 49, 48, 48, 10, 64, 119) in
  let s5 = put6(s4, 1024, 104, 101, 101, 108, 32, 104) in
  let s6 = put6(s5, 1030, 97, 114, 100, 32, 110, 112) in
  let s7 = put6(s6, 1036, 114, 111, 99, 32, 50, 48) in
  let s8 = put2(s7, 1042, 48, 10) in
  let sv = validate_buf(s8, 44) in
  rec_res(sv, 42, 0);

fn test_43(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 65, 108, 105, 99, 101, 32) in
  let s2 = put6(s1, 1006, 115, 111, 102, 116, 32, 110) in
  let s3 = put6(s2, 1012, 111, 102, 105, 108, 101, 32) in
  let s4 = put4(s3, 1018, 49, 48, 50, 52) in
  let s5 = put1(s4, 1022, 10) in
  let sv = validate_buf(s5, 23) in
  rec_res(sv, 43, 0);

fn test_44(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 64, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 111, 102, 105, 108) in
  let s3 = put6(s2, 1012, 101, 32, 49, 48, 50, 52) in
  let s4 = put1(s3, 1018, 10) in
  let sv = validate_buf(s4, 19) in
  rec_res(sv, 44, 0);

fn test_45(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 45, 98, 97, 100, 32, 115) in
  let s2 = put6(s1, 1006, 111, 102, 116, 32, 110, 111) in
  let s3 = put6(s2, 1012, 102, 105, 108, 101, 32, 49) in
  let s4 = put4(s3, 1018, 48, 50, 52, 10) in
  let sv = validate_buf(s4, 22) in
  rec_res(sv, 45, 0);

fn test_46(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 97, 97, 97, 97, 97) in
  let s2 = put6(s1, 1006, 97, 97, 97, 97, 97, 97) in
  let s3 = put6(s2, 1012, 97, 97, 97, 97, 97, 97) in
  let s4 = put6(s3, 1018, 97, 97, 97, 97, 97, 97) in
  let s5 = put6(s4, 1024, 97, 97, 97, 97, 97, 97) in
  let s6 = put6(s5, 1030, 97, 97, 97, 32, 115, 111) in
  let s7 = put6(s6, 1036, 102, 116, 32, 110, 111, 102) in
  let s8 = put6(s7, 1042, 105, 108, 101, 32, 49, 48) in
  let s9 = put2(s8, 1048, 50, 52) in
  let s10 = put1(s9, 1050, 10) in
  let sv = validate_buf(s10, 51) in
  rec_res(sv, 46, 0);

fn test_47(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 42, 32, 115, 111, 102, 116) in
  let s2 = put6(s1, 1006, 32, 110, 111, 102, 105, 108) in
  let s3 = put6(s2, 1012, 101, 32, 49, 48, 50, 52) in
  let s4 = put2(s3, 1018, 7, 10) in
  let sv = validate_buf(s4, 20) in
  rec_res(sv, 47, 0);

fn main(s: ints) -> ints =
  let s0 = ints_set(s, 0, 1346456908) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1346456908) in
  let s6 = test_0(s5) in
  let s7 = test_1(s6) in
  let s8 = test_2(s7) in
  let s9 = test_3(s8) in
  let s10 = test_4(s9) in
  let s11 = test_5(s10) in
  let s12 = test_6(s11) in
  let s13 = test_7(s12) in
  let s14 = test_8(s13) in
  let s15 = test_9(s14) in
  let s16 = test_10(s15) in
  let s17 = test_11(s16) in
  let s18 = test_12(s17) in
  let s19 = test_13(s18) in
  let s20 = test_14(s19) in
  let s21 = test_15(s20) in
  let s22 = test_16(s21) in
  let s23 = test_17(s22) in
  let s24 = test_18(s23) in
  let s25 = test_19(s24) in
  let s26 = test_20(s25) in
  let s27 = test_21(s26) in
  let s28 = test_22(s27) in
  let s29 = test_23(s28) in
  let s30 = test_24(s29) in
  let s31 = test_25(s30) in
  let s32 = test_26(s31) in
  let s33 = test_27(s32) in
  let s34 = test_28(s33) in
  let s35 = test_29(s34) in
  let s36 = test_30(s35) in
  let s37 = test_31(s36) in
  let s38 = test_32(s37) in
  let s39 = test_33(s38) in
  let s40 = test_34(s39) in
  let s41 = test_35(s40) in
  let s42 = test_36(s41) in
  let s43 = test_37(s42) in
  let s44 = test_38(s43) in
  let s45 = test_39(s44) in
  let s46 = test_40(s45) in
  let s47 = test_41(s46) in
  let s48 = test_42(s47) in
  let s49 = test_43(s48) in
  let s50 = test_44(s49) in
  let s51 = test_45(s50) in
  let s52 = test_46(s51) in
  let s53 = test_47(s52) in
  let p = ints_get(s53, 1, 0) in
  let f = ints_get(s53, 2, 0) in
  ints_set(s53, 4, band(p == 48 ? 1 : 0, f == 0 ? 1 : 0));
