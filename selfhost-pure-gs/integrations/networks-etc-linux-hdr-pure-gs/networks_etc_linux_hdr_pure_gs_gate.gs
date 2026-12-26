// networks-etc-linux-hdr-pure-gs
// Pure-GS zero-libc validator for Linux networks(5) (/etc/networks).
//
// Format: <name> <IPv4-network> [aliases...] [# comment]
//   - ASCII LF or CRLF line endings (rejects bare CR)
//   - Blank lines and '#' comment lines (optional leading whitespace)
//   - <name> and optional [aliases...]: [A-Za-z0-9][A-Za-z0-9_-]* (length 1..63)
//   - <IPv4-network>: strict dotted-quad A.B.C.D (each octet 0..255, no leading zeros)
//   - Duplicate network name rejection across entries (rolling hash table, up to 64 entries)
//   - Rejects missing IP, invalid IPv4, duplicate names, control/non-ASCII bytes,
//     empty/comment-only/blank-only inputs, and oversized (>4096) inputs.
//
// MAGIC = 0x4E455457 ("NETW") = 1313166423
// Output ABI (s:ints, size 8192):
//   s[0] = 0x4E455457 ("NETW")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (0x4E455457)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47
//
// Scratch slots:
//   s[200] = len
//   s[201] = write_pos
//   s[202] = phase (0=start, 1=comment, 2=name, 3=ws_before_ip, 4=ip, 5=ws_after_ip, 6=alias, 7=saw_cr)
//   s[203] = err
//   s[204] = n_entries
//   s[205] = validate_result
//   s[206] = tok_len
//   s[207] = tok_hash
//   s[208] = ip_octets (count of completed octets 0..3)
//   s[209] = ip_oct_len (digits in current octet)
//   s[210] = ip_oct_val (numeric value of current octet)
//   s[211] = ip_oct_first_zero (1 if first digit of current octet was '0')
//   s[212] = cr_ret_phase
//   s[213] = dup_found
//   s[1000..5095] = input buffer
//   s[6000..6063] = seen network name hashes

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
  let s6 = ints_set(s5, 210, 0) in
  ints_set(s6, 211, 0);

fn check_dup_step(s: ints, i: int, target: int) -> ints =
  let ne = ints_get(s, 204, 0) in
  let h = i < ne ? ints_get(s, 6000 + i, 0) : -1 in
  let dup = ints_get(s, 213, 0) in
  let hit = band(i < ne ? 1 : 0, h == target ? 1 : 0) in
  hit == 1 ? ints_set(s, 213, 1) : (dup == 1 ? s : s);

fn record_name_hash(s: ints, h: int) -> ints =
  let ne = ints_get(s, 204, 0) in
  let s0 = ints_set(s, 213, 0) in
  let s1 = iterate(check_dup_step, ne, s0, h) in
  let dup = ints_get(s1, 213, 0) in
  let full = ne >= 64 ? 1 : 0 in
  let ok = band(bnot(dup), bnot(full)) in
  ok == 1 ? ints_set(s1, 6000 + ne, h) : set_err(s1, dup == 1 ? 8 : 9);

fn oct_ok(s: ints) -> int =
  let ol = ints_get(s, 209, 0) in
  let ov = ints_get(s, 210, 0) in
  band(ol >= 1 ? 1 : 0, band(ol <= 3 ? 1 : 0, ov <= 255 ? 1 : 0));

fn ip_complete_ok(s: ints) -> int =
  let oc = ints_get(s, 208, 0) in
  band(oc == 3 ? 1 : 0, oct_ok(s));

fn finish_ip_and_line(s: ints) -> ints =
  let ok = ip_complete_ok(s) in
  let ne = ints_get(s, 204, 0) in
  let s1 = ok == 1 ? ints_set(s, 204, ne + 1) : set_err(s, 10) in
  ok == 1 ? reset_line(s1) : s1;

fn finish_alias_and_line(s: ints) -> ints =
  let tl = ints_get(s, 206, 0) in
  let ne = ints_get(s, 204, 0) in
  let s1 = tl >= 1 ? ints_set(s, 204, ne + 1) : set_err(s, 11) in
  tl >= 1 ? reset_line(s1) : s1;

fn finish_ws_after_ip(s: ints) -> ints =
  let ne = ints_get(s, 204, 0) in
  let s1 = ints_set(s, 204, ne + 1) in
  reset_line(s1);

fn finish_line(s: ints) -> ints =
  let ph = ints_get(s, 202, 0) in
  ph == 0 ? reset_line(s) :
  ph == 1 ? reset_line(s) :
  ph == 2 ? set_err(s, 12) :
  ph == 3 ? set_err(s, 13) :
  ph == 4 ? finish_ip_and_line(s) :
  ph == 5 ? finish_ws_after_ip(s) :
  ph == 6 ? finish_alias_and_line(s) : set_err(s, 14);

fn do_p0(s: ints, b: int) -> ints =
  b == 35 ? ints_set(s, 202, 1) :
  is_ws(b) == 1 ? s :
  is_alnum(b) == 1 ? (
    let s1 = ints_set(s, 206, 1) in
    let s2 = ints_set(s1, 207, hstep(0, b)) in
    ints_set(s2, 202, 2)
  ) : set_err(s, 2);

fn do_p2_end(s: ints) -> ints =
  let tl = ints_get(s, 206, 0) in
  let h = ints_get(s, 207, 0) in
  let s1 = record_name_hash(s, h) in
  let e = ints_get(s1, 203, 0) in
  let ok = band(e == 0 ? 1 : 0, tl >= 1 ? 1 : 0) in
  ok == 1 ? ints_set(s1, 202, 3) : s1;

fn do_p2(s: ints, b: int) -> ints =
  let tl = ints_get(s, 206, 0) in
  let h = ints_get(s, 207, 0) in
  is_ws(b) == 1 ? do_p2_end(s) :
  is_lbl_cont(b) == 1 ? (
    tl >= 63 ? set_err(s, 3) : (
      let s1 = ints_set(s, 206, tl + 1) in
      ints_set(s1, 207, hstep(h, b))
    )
  ) : set_err(s, 4);

fn do_ip_dig(s: ints, b: int) -> ints =
  let ol = ints_get(s, 209, 0) in
  let ov = ints_get(s, 210, 0) in
  let fz = ints_get(s, 211, 0) in
  let d = b - 48 in
  let bad_lz = band(ol >= 1 ? 1 : 0, fz == 1 ? 1 : 0) in
  let nov = ov * 10 + d in
  let ok = band(bnot(bad_lz), band(ol < 3 ? 1 : 0, nov <= 255 ? 1 : 0)) in
  let nfz = ol == 0 ? (d == 0 ? 1 : 0) : fz in
  let s1 = ok == 1 ? ints_set(s, 209, ol + 1) : set_err(s, 5) in
  let s2 = ok == 1 ? ints_set(s1, 210, nov) : s1 in
  ok == 1 ? ints_set(s2, 211, nfz) : s2;

fn do_p3(s: ints, b: int) -> ints =
  is_ws(b) == 1 ? s :
  is_dig(b) == 1 ? (
    let s1 = ints_set(s, 208, 0) in
    let s2 = ints_set(s1, 209, 0) in
    let s3 = ints_set(s2, 210, 0) in
    let s4 = ints_set(s3, 211, 0) in
    let s5 = ints_set(s4, 202, 4) in
    do_ip_dig(s5, b)
  ) : set_err(s, 6);

fn do_p4_dot(s: ints) -> ints =
  let oc = ints_get(s, 208, 0) in
  let ok = band(oc < 3 ? 1 : 0, oct_ok(s)) in
  let s1 = ok == 1 ? ints_set(s, 208, oc + 1) : set_err(s, 7) in
  let s2 = ok == 1 ? ints_set(s1, 209, 0) : s1 in
  let s3 = ok == 1 ? ints_set(s2, 210, 0) : s2 in
  ok == 1 ? ints_set(s3, 211, 0) : s3;

fn do_p4_ws(s: ints) -> ints =
  ip_complete_ok(s) == 1 ? ints_set(s, 202, 5) : set_err(s, 10);

fn do_p4(s: ints, b: int) -> ints =
  is_ws(b) == 1 ? do_p4_ws(s) :
  b == 46 ? do_p4_dot(s) :
  is_dig(b) == 1 ? do_ip_dig(s, b) : set_err(s, 15);

fn do_p5(s: ints, b: int) -> ints =
  is_ws(b) == 1 ? s :
  b == 35 ? (
    let ne = ints_get(s, 204, 0) in
    let s1 = ints_set(s, 204, ne + 1) in
    ints_set(s1, 202, 1)
  ) : (
    is_alnum(b) == 1 ? (
      let s1 = ints_set(s, 206, 1) in
      ints_set(s1, 202, 6)
    ) : set_err(s, 17)
  );

fn do_p6(s: ints, b: int) -> ints =
  let tl = ints_get(s, 206, 0) in
  is_ws(b) == 1 ? ints_set(s, 202, 5) :
  is_lbl_cont(b) == 1 ? (
    tl >= 63 ? set_err(s, 18) : ints_set(s, 206, tl + 1)
  ) : set_err(s, 19);

fn step_non_eol(s: ints, b: int) -> ints =
  let ph = ints_get(s, 202, 0) in
  ph == 0 ? do_p0(s, b) :
  ph == 1 ? s :
  ph == 2 ? do_p2(s, b) :
  ph == 3 ? do_p3(s, b) :
  ph == 4 ? do_p4(s, b) :
  ph == 5 ? do_p5(s, b) :
  ph == 6 ? do_p6(s, b) : set_err(s, 20);

fn step_cr(s: ints, b: int) -> ints =
  let ret = ints_get(s, 212, 0) in
  let s1 = ints_set(s, 202, ret) in
  b == 10 ? finish_line(s1) : set_err(s1, 16);

fn step_ok(s: ints, b: int) -> ints =
  let ph = ints_get(s, 202, 0) in
  b == 13 ? (
    let s1 = ints_set(s, 212, ph) in
    ints_set(s1, 202, 7)
  ) : (
    b == 10 ? finish_line(s) : step_non_eol(s, b)
  );

fn scan_step(s: ints, i: int, extra: int) -> ints =
  let n = ints_get(s, 200, 0) in
  let err = ints_get(s, 203, 0) in
  let skip = bor(err == 0 ? 0 : 1, i >= n ? 1 : 0) in
  skip == 1 ? s : (
    let b = ints_get(s, 1000 + i, 0) in
    let ph = ints_get(s, 202, 0) in
    ph == 7 ? step_cr(s, b) : (
      is_ctl(b) == 1 ? set_err(s, 1) : step_ok(s, b)
    )
  );

fn reset_all(s: ints) -> ints =
  let s1 = ints_set(s, 203, 0) in
  let s2 = ints_set(s1, 204, 0) in
  let s3 = ints_set(s2, 205, 0) in
  let s4 = ints_set(s3, 212, 0) in
  let s5 = ints_set(s4, 213, 0) in
  reset_line(s5);

fn validate_nonempty(s: ints, n: int) -> ints =
  let s0 = reset_all(s) in
  let s1 = iterate(scan_step, n, s0, 0) in
  let e1 = ints_get(s1, 203, 0) in
  let p1 = ints_get(s1, 202, 0) in
  let s2 = band(e1 == 0 ? 1 : 0, p1 == 7 ? 1 : 0) == 1 ? set_err(s1, 16) : s1 in
  let e2 = ints_get(s2, 203, 0) in
  let s3 = e2 == 0 ? finish_line(s2) : s2 in
  let e3 = ints_get(s3, 203, 0) in
  let ne = ints_get(s3, 204, 0) in
  let ok = band(e3 == 0 ? 1 : 0, ne >= 1 ? 1 : 0) in
  ints_set(s3, 205, ok);

fn validate_buf(s: ints) -> ints =
  let n = ints_get(s, 200, 0) in
  let ok_n = band(n >= 1 ? 1 : 0, n <= 4096 ? 1 : 0) in
  ok_n == 1 ? validate_nonempty(s, n) : ints_set(s, 205, 0);

// Builder helpers
fn bclr(s: ints) -> ints = ints_set(ints_set(s, 200, 0), 201, 0);
fn bpush(s: ints, b: int) -> ints =
  let p = ints_get(s, 201, 0) in
  let s1 = ints_set(s, 1000 + p, b) in
  let s2 = ints_set(s1, 201, p + 1) in
  ints_set(s2, 200, p + 1);
fn b3(s: ints, a: int, b: int, c: int) -> ints = bpush(bpush(bpush(s, a), b), c);
fn b4(s: ints, a: int, b: int, c: int, d: int) -> ints = bpush(b3(s, a, b, c), d);
fn blf(s: ints) -> ints = bpush(s, 10);
fn bcrlf(s: ints) -> ints = bpush(bpush(s, 13), 10);
fn fill_a(s: ints, i: int, extra: int) -> ints = bpush(s, 97);

fn n_lan(s: ints) -> ints = b4(s, 108, 97, 110, 32); // "lan "
fn n_wan(s: ints) -> ints = b4(s, 119, 97, 110, 32); // "wan "
fn n_lo(s: ints) -> ints = b3(s, 108, 111, 32);      // "lo "
fn ip_10(s: ints) -> ints = b4(b4(s, 49, 48, 46, 48), 46, 48, 46, 48); // 10.0.0.0
fn ip_127(s: ints) -> ints = bpush(b4(b4(s, 49, 50, 55, 46), 48, 46, 48, 46), 48); // 127.0.0.0
fn ip_192(s: ints) -> ints = b3(b4(b4(s, 49, 57, 50, 46), 49, 54, 56, 46), 49, 46, 48); // 192.168.1.0
fn ip_zero(s: ints) -> ints = b3(b4(s, 48, 46, 48, 46), 48, 46, 48); // 0.0.0.0
fn ip_max(s: ints) -> ints = b3(b4(b4(b4(s, 50, 53, 53, 46), 50, 53, 53, 46), 50, 53, 53, 46), 50, 53, 53); // 255.255.255.255

fn rec(s: ints, idx: int, expected: int) -> ints =
  let sv = validate_buf(s) in
  let got = ints_get(sv, 205, 0) in
  let ok = got == expected ? 1 : 0 in
  let p = ints_get(sv, 1, 0) in
  let f = ints_get(sv, 2, 0) in
  let t = ints_get(sv, 3, 0) in
  let s1 = ints_set(sv, 100 + idx, ok) in
  let s2 = ints_set(s1, 1, p + ok) in
  let s3 = ints_set(s2, 2, f + (1 - ok)) in
  ints_set(s3, 3, t + 1);

fn run_a(s: ints) -> ints =
  let t0 = rec(blf(ip_10(n_lan(bclr(s)))), 0, 1) in
  let t1 = rec(ip_10(n_lan(bclr(t0))), 1, 1) in
  let t2 = rec(bcrlf(ip_10(n_lan(bclr(t1)))), 2, 1) in
  let t3 = rec(blf(ip_127(n_lo(bclr(t2)))), 3, 1) in
  let t4 = rec(blf(ip_192(n_lan(bclr(t3)))), 4, 1) in
  let t5 = rec(blf(ip_zero(n_lan(bclr(t4)))), 5, 1) in
  let t6 = rec(blf(ip_max(n_lan(bclr(t5)))), 6, 1) in
  // 7: valid single alias
  let t7 = rec(blf(b3(bpush(ip_10(n_lan(bclr(t6))), 32), 110, 101, 116)), 7, 1) in
  // 8: valid multiple aliases
  let t8 = rec(blf(b3(bpush(b3(bpush(ip_10(n_lan(bclr(t7))), 32), 97, 49, 32), 98), 50, 99, 51)), 8, 1) in
  // 9: valid tab separator
  let t9 = rec(blf(ip_10(b4(bclr(t8), 108, 97, 110, 9))), 9, 1) in
  // 10: valid trailing comment
  let t10 = rec(blf(b4(bpush(ip_10(n_lan(bclr(t9))), 32), 35, 32, 111, 107)), 10, 1) in
  // 11: valid comment + blank + two distinct networks
  let m0 = blf(b4(bclr(t10), 35, 32, 111, 107)) in
  let m1 = blf(m0) in
  let m2 = blf(ip_10(n_lan(m1))) in
  rec(blf(ip_192(n_wan(m2))), 11, 1);

fn run_b(s: ints) -> ints =
  // 12: valid leading spaces before name
  let t12 = rec(blf(ip_10(n_lan(bpush(bclr(s), 32)))), 12, 1) in
  // 13: valid trailing spaces after IP
  let t13 = rec(blf(bpush(bpush(ip_10(n_lan(bclr(t12))), 32), 9)), 13, 1) in
  // 14: valid hyphen & underscore in name ("a-b_1")
  let t14 = rec(blf(ip_10(bpush(b3(b3(bclr(t13), 97, 45, 98), 95, 49, 32), 32))), 14, 1) in
  // 15: valid uppercase name ("LAN")
  let t15 = rec(blf(ip_10(b4(bclr(t14), 76, 65, 78, 32))), 15, 1) in
  // 16: valid numeric name ("1net")
  let t16 = rec(blf(ip_10(bpush(b4(bclr(t15), 49, 110, 101, 116), 32))), 16, 1) in
  // 17: valid 63-byte name
  let t17 = rec(blf(ip_10(bpush(iterate(fill_a, 63, bclr(t16), 0), 32))), 17, 1) in
  // 18: valid CRLF two entries
  let t18 = rec(bcrlf(ip_192(n_wan(bcrlf(ip_10(n_lan(bclr(t17))))))), 18, 1) in
  // 19: invalid empty buffer
  let t19 = rec(bclr(t18), 19, 0) in
  // 20: invalid blank lines only
  let t20 = rec(blf(blf(bclr(t19))), 20, 0) in
  // 21: invalid comment only
  let t21 = rec(blf(b4(bclr(t20), 35, 32, 104, 105)), 21, 0) in
  // 22: invalid missing IP ("lan\n")
  let t22 = rec(blf(b3(bclr(t21), 108, 97, 110)), 22, 0) in
  // 23: invalid name + ws only ("lan \n")
  rec(blf(n_lan(bclr(t22))), 23, 0);

fn run_c(s: ints) -> ints =
  // 24: invalid duplicate network name ("lan 10.0.0.0\nlan 192.168.1.0\n")
  let t24 = rec(blf(ip_192(n_lan(blf(ip_10(n_lan(bclr(s))))))), 24, 0) in
  // 25: invalid IPv4 octet 256 (256.0.0.0)
  let t25 = rec(blf(b4(b4(bpush(n_lan(bclr(t24)), 50), 53, 54, 46, 48), 46, 48, 46, 48)), 25, 0) in
  // 26: invalid IPv4 octet 999 (10.999.0.0)
  let t26 = rec(blf(bpush(bpush(b4(b4(n_lan(bclr(t25)), 49, 48, 46, 57), 57, 57, 46, 48), 46), 48)), 26, 0) in
  // 27: invalid IPv4 3 octets (10.0.0)
  let t27 = rec(blf(b3(b3(n_lan(bclr(t26)), 49, 48, 46), 48, 46, 48)), 27, 0) in
  // 28: invalid IPv4 5 octets (10.0.0.0.1)
  let t28 = rec(blf(bpush(bpush(ip_10(n_lan(bclr(t27))), 46), 49)), 28, 0) in
  // 29: invalid IPv4 trailing dot (10.0.0.0.)
  let t29 = rec(blf(bpush(ip_10(n_lan(bclr(t28))), 46)), 29, 0) in
  // 30: invalid IPv4 empty octet (10..0.0)
  let t30 = rec(blf(b3(b4(n_lan(bclr(t29)), 49, 48, 46, 46), 48, 46, 48)), 30, 0) in
  // 31: invalid IPv4 leading zero (010.0.0.0)
  let t31 = rec(blf(ip_10(bpush(n_lan(bclr(t30)), 48))), 31, 0) in
  // 32: invalid IPv4 alpha (10.a.0.0)
  let t32 = rec(blf(b4(b4(n_lan(bclr(t31)), 49, 48, 46, 97), 46, 48, 46, 48)), 32, 0) in
  // 33: invalid name leading hyphen (-lan 10.0.0.0)
  let t33 = rec(blf(ip_10(n_lan(bpush(bclr(t32), 45)))), 33, 0) in
  // 34: invalid name leading underscore (_lan 10.0.0.0)
  let t34 = rec(blf(ip_10(n_lan(bpush(bclr(t33), 95)))), 34, 0) in
  // 35: invalid name length 64
  rec(blf(ip_10(bpush(iterate(fill_a, 64, bclr(t34), 0), 32))), 35, 0);

fn run_d(s: ints) -> ints =
  // 36: invalid alias leading hyphen (lan 10.0.0.0 -a)
  let t36 = rec(blf(b3(ip_10(n_lan(bclr(s))), 32, 45, 97)), 36, 0) in
  // 37: invalid alias invalid char (lan 10.0.0.0 a!b)
  let t37 = rec(blf(b4(ip_10(n_lan(bclr(t36))), 32, 97, 33, 98)), 37, 0) in
  // 38: invalid semicolon comment (; ok)
  let t38 = rec(blf(b3(bclr(t37), 59, 32, 111)), 38, 0) in
  // 39: invalid name invalid char (a$b 10.0.0.0)
  let t39 = rec(blf(ip_10(b4(bclr(t38), 97, 36, 98, 32))), 39, 0) in
  // 40: invalid IPv4 with slash CIDR (10.0.0.0/8)
  let t40 = rec(blf(bpush(bpush(ip_10(n_lan(bclr(t39))), 47), 56)), 40, 0) in
  // 41: invalid bare CR at end
  let t41 = rec(bpush(ip_10(n_lan(bclr(t40))), 13), 41, 0) in
  // 42: invalid bare CR mid-line
  let t42 = rec(blf(bpush(bpush(ip_10(n_lan(bclr(t41))), 13), 97)), 42, 0) in
  // 43: invalid NUL byte 0x00
  let t43 = rec(blf(bpush(ip_10(n_lan(bclr(t42))), 0)), 43, 0) in
  // 44: invalid BEL byte 0x07
  let t44 = rec(blf(bpush(ip_10(n_lan(bclr(t43))), 7)), 44, 0) in
  // 45: invalid DEL byte 0x7F
  let t45 = rec(blf(bpush(ip_10(n_lan(bclr(t44))), 127)), 45, 0) in
  // 46: invalid non-ASCII 0xE0
  let t46 = rec(blf(bpush(ip_10(n_lan(bclr(t45))), 224)), 46, 0) in
  // 47: invalid oversized 4097 bytes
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
  let p = ints_get(s8, 1, 0) in
  let f = ints_get(s8, 2, 0) in
  let tot = ints_get(s8, 3, 0) in
  let all_ok = band(p == tot ? 1 : 0, band(f == 0 ? 1 : 0, tot == 48 ? 1 : 0)) in
  let s9 = ints_set(s8, 0, 1313166423) in
  let s10 = ints_set(s9, 4, all_ok) in
  ints_set(s10, 5, 1313166423);
