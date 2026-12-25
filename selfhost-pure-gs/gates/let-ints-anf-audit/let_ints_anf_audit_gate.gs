// Pure-GS Zero-Libc Regression Gate: let_ints_anf_audit_gate
// Scans raw GS source bytes for dangerous multi-use `let x = ... ints_set(...) ... in <body>`
// bindings (the exact S3 re-evaluation bug class from c_3478a6fee4382cf2 / raster-png-decode).
// Strictly linear s:ints threading, zero recursion, zero multi-use `let ... = ints_set(...)`.
//
// Compiler:
//   ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
//     selfhost-pure-gs/gates/let-ints-anf-audit/let_ints_anf_audit_gate.gs \
//     selfhost-pure-gs/gates/let-ints-anf-audit/let_ints_anf_audit_gate.elf \
//     --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 4096 i32 words, 16384 bytes LE):
//   s[0..2047]    : raw GS source bytes (0..255 each) for op=1
//   s[2048]       : magic 1279874113 ("LAA1")
//   s[2049]       : op (1=scan, 99=selftest)
//   s[2050]       : len (0..2048)
//   s[2051]       : flags (must be 0)
//   s[3968]       : ok (1=PASS, 0=FAIL)
//   s[3969]       : err_code (0=OK, -1=BAD_MAGIC, -2=BAD_OP, -3=BAD_FLAGS, -4=BAD_LEN,
//                   -10=E_MULTI_USE_NON_TERNARY, -11=E_MULTI_USE_TERNARY,
//                   -12=E_UNTERMINATED_LET, -99=E_SELFTEST_FAIL)
//   s[3970]       : let_bindings_seen
//   s[3971]       : single_use_ok (or selftest_passed for op=99)
//   s[3972]       : multi_use_count (or selftest_total for op=99)
//   s[3973]       : ternary_multi_count
//   s[3974]       : max_var_uses
//   s[3975]       : first_bad_offset (-1 if none)
//   s[3976]       : selftest_mask (6-bit mask for op=99)
//   s[3977]       : gate_version (1)

fn laa_magic() -> int = 1279874113;

fn laa_b(s:ints, off:int) -> int =
  ints_get(s, off, 0) & 255;

fn laa_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn laa_is_id_start(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

fn laa_is_id(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

fn laa_is_let_kw(s:ints, off:int, len:int) -> int =
  (off + 3 <= len &&
   laa_b(s, off) == 108 && laa_b(s, off + 1) == 101 && laa_b(s, off + 2) == 116 &&
   (off == 0 || laa_is_id(laa_b(s, off - 1)) == 0) &&
   (off + 3 >= len || laa_is_id(laa_b(s, off + 3)) == 0)) ? 1 : 0;

fn laa_is_in_kw(s:ints, off:int, len:int) -> int =
  (off + 2 <= len &&
   laa_b(s, off) == 105 && laa_b(s, off + 1) == 110 &&
   (off == 0 || laa_is_id(laa_b(s, off - 1)) == 0) &&
   (off + 2 >= len || laa_is_id(laa_b(s, off + 2)) == 0)) ? 1 : 0;

fn laa_is_ints_set(s:ints, off:int, len:int) -> int =
  (off + 9 <= len &&
   laa_b(s, off) == 105 && laa_b(s, off + 1) == 110 &&
   laa_b(s, off + 2) == 116 && laa_b(s, off + 3) == 115 &&
   laa_b(s, off + 4) == 95 && laa_b(s, off + 5) == 115 &&
   laa_b(s, off + 6) == 101 && laa_b(s, off + 7) == 116 &&
   laa_b(s, off + 8) == 40) ? 1 : 0;

fn laa_id_eq_step(acc:int, i:int, s:ints, p:int, vs:int) -> int =
  acc == 0 ? 0 : (laa_b(s, p + i) == laa_b(s, vs + i) ? 1 : 0);

fn laa_id_match_at(s:ints, p:int, len:int, vs:int, vlen:int) -> int =
  (vlen <= 0 || p + vlen > len) ? 0 :
  (p > 0 && (laa_is_id(laa_b(s, p - 1)) == 1 || laa_b(s, p - 1) == 46)) ? 0 :
  (p + vlen < len && (laa_is_id(laa_b(s, p + vlen)) == 1 || laa_b(s, p + vlen) == 40)) ? 0 :
  iterate(laa_id_eq_step, vlen, 1, s, p, vs);

fn laa_skip_ws_step(p:int, i:int, s:ints, len:int) -> int =
  (p < len && laa_is_ws(laa_b(s, p)) == 1) ? (p + 1) : p;

fn laa_skip_ws(s:ints, p:int, len:int) -> int =
  iterate(laa_skip_ws_step, 32, p, s, len);

fn laa_idlen_step(acc:int, i:int, s:ints, p:int, len:int) -> int =
  (p + acc < len && laa_is_id(laa_b(s, p + acc)) == 1) ? (acc + 1) : acc;

fn laa_idlen(s:ints, p:int, len:int) -> int =
  iterate(laa_idlen_step, 64, 0, s, p, len);

fn laa_find_eq_step(acc:int, i:int, s:ints, len:int) -> int =
  acc < 0 ? acc :
  (acc >= len ? -1 :
   (laa_b(s, acc) == 61 ? ((acc + 1 < len && laa_b(s, acc + 1) == 61) ? -1 : acc) :
    (laa_b(s, acc) == 59 ? -1 : (acc + 1))));

fn laa_find_eq(s:ints, p:int, len:int) -> int =
  iterate(laa_find_eq_step, 64, p, s, len);

fn laa_rhs_step(s:ints, i:int, len:int) -> ints =
  let done = ints_get(s, 3998, 0) in
  done != 0 ? s :
  let p = ints_get(s, 3999, 0) in
  p >= len ? ints_set(s, 3998, -1) :
  let c = laa_b(s, p) in
  let d = ints_get(s, 3994, 0) in
  (c == 59 && d == 0) ? ints_set(s, 3998, -1) :
  (d == 0 && laa_is_in_kw(s, p, len) == 1) ?
    ints_set(ints_set(s, 3998, 1), 3999, p + 2) :
  let d2 = (c == 40 || c == 91 || c == 123) ? (d + 1) :
           ((c == 41 || c == 93 || c == 125) ? (d > 0 ? (d - 1) : -1) : d) in
  d2 < 0 ? ints_set(s, 3998, -1) :
  let iset = (ints_get(s, 3995, 0) == 1 || laa_is_ints_set(s, p, len) == 1) ? 1 : 0 in
  let tern = (ints_get(s, 3996, 0) == 1 || c == 63) ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(s, 3994, d2), 3995, iset), 3996, tern), 3999, p + 1);

fn laa_is_shadow_at(s:ints, p:int, len:int, vs:int, vlen:int) -> int =
  laa_is_let_kw(s, p, len) == 0 ? 0 :
  laa_id_match_at(s, laa_skip_ws(s, p + 3, len), len, vs, vlen);

fn laa_shadow_jump(s:ints, p:int, len:int, vlen:int, d2:int, tern:int) -> ints =
  let p_after = laa_skip_ws(s, p + 3, len) + vlen in
  let eqp = laa_find_eq(s, p_after, len) in
  let next_p = eqp >= 0 ? (eqp + 1) : (p + 1) in
  ints_set(ints_set(ints_set(ints_set(s, 3993, 1), 3994, d2), 3996, tern), 3999, next_p);

fn laa_body_step(s:ints, i:int, len:int, vs:int, vlen:int) -> ints =
  let done = ints_get(s, 3998, 0) in
  done != 0 ? s :
  let p = ints_get(s, 3999, 0) in
  p >= len ? ints_set(s, 3998, 1) :
  let c = laa_b(s, p) in
  let d = ints_get(s, 3994, 0) in
  (c == 59 && d == 0) ? ints_set(s, 3998, 1) :
  (d == 0 && (c == 41 || c == 93 || c == 125)) ? ints_set(s, 3998, 1) :
  let d2 = (c == 40 || c == 91 || c == 123) ? (d + 1) :
           ((c == 41 || c == 93 || c == 125) ? (d - 1) : d) in
  let tern = (ints_get(s, 3996, 0) == 1 || c == 63) ? 1 : 0 in
  let is_sh = laa_is_shadow_at(s, p, len, vs, vlen) in
  is_sh == 1 ? laa_shadow_jump(s, p, len, vlen, d2, tern) :
  let hit = laa_id_match_at(s, p, len, vs, vlen) in
  let u2 = ints_get(s, 3997, 0) + hit in
  let stop_at_in = (ints_get(s, 3993, 0) == 1 && d == 0 && laa_is_in_kw(s, p, len) == 1) ? 1 : 0 in
  stop_at_in == 1 ?
    ints_set(ints_set(s, 3998, 1), 3999, p + 2) :
  let next_step = hit == 1 ? (p + vlen) : (p + 1) in
  ints_set(ints_set(ints_set(ints_set(s, 3994, d2), 3996, tern), 3997, u2), 3999, next_step);

fn laa_commit_multi(s:ints, let_off:int, tern:int) -> ints =
  let multi = ints_get(s, 3986, 0) + 1 in
  let tmul = ints_get(s, 3987, 0) + tern in
  let fb0 = ints_get(s, 3989, -1) in
  let fb1 = fb0 < 0 ? let_off : fb0 in
  let e0 = ints_get(s, 3990, 0) in
  let e1 = (tern == 1 || e0 == -11) ? -11 : (e0 == 0 ? -10 : e0) in
  ints_set(ints_set(ints_set(ints_set(s, 3986, multi), 3987, tmul), 3989, fb1), 3990, e1);

fn laa_commit_let(s:ints, let_off:int) -> ints =
  let seen = ints_get(s, 3984, 0) + 1 in
  let uses = ints_get(s, 3997, 0) in
  let tern = ints_get(s, 3996, 0) in
  let mx0 = ints_get(s, 3988, 0) in
  let mx1 = uses > mx0 ? uses : mx0 in
  let s1 = ints_set(ints_set(s, 3984, seen), 3988, mx1) in
  uses <= 1 ? ints_set(s1, 3985, ints_get(s, 3985, 0) + 1) :
  laa_commit_multi(s1, let_off, tern);

fn laa_mark_unterm(s:ints, off:int) -> ints =
  let fb0 = ints_get(s, 3989, -1) in
  let fb1 = fb0 < 0 ? off : fb0 in
  let e0 = ints_get(s, 3990, 0) in
  let e1 = e0 == 0 ? -12 : e0 in
  ints_set(ints_set(s, 3990, e1), 3989, fb1);

fn laa_after_rhs(s:ints, off:int, len:int, p1:int, vlen:int) -> ints =
  ints_get(s, 3998, 0) != 1 ? laa_mark_unterm(s, off) :
  ints_get(s, 3995, 0) == 0 ? s :
  let bstart = ints_get(s, 3999, 0) in
  let s3 = ints_set(ints_set(ints_set(s, 3994, 0), 3998, 0), 3999, bstart) in
  laa_commit_let(iterate(laa_body_step, 1024, s3, len, p1, vlen), off);

fn laa_handle_let(s:ints, off:int, len:int) -> ints =
  let p1 = laa_skip_ws(s, off + 3, len) in
  let vlen = laa_idlen(s, p1, len) in
  (vlen <= 0 || laa_is_id_start(laa_b(s, p1)) == 0) ? s :
  let eqp = laa_find_eq(s, p1 + vlen, len) in
  eqp < 0 ? s :
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    ints_set(s, 3991, p1),
    3992, vlen),
    3993, 0),
    3994, 0),
    3995, 0),
    3996, 0),
    3997, 0) in
  let s1 = ints_set(ints_set(s0, 3998, 0), 3999, eqp + 1) in
  laa_after_rhs(iterate(laa_rhs_step, 512, s1, len), off, len, p1, vlen);

fn laa_scan_step(s:ints, i:int, len:int) -> ints =
  let p = ints_get(s, 3980, 0) in
  p >= len ? s :
  let c = laa_b(s, p) in
  let in_c = ints_get(s, 3981, 0) in
  let in_s = ints_get(s, 3982, 0) in
  let esc = ints_get(s, 3983, 0) in
  in_c == 1 ?
    ints_set(ints_set(s, 3981, c == 10 ? 0 : 1), 3980, p + 1) :
  in_s == 1 ?
    (esc == 1 ? ints_set(ints_set(s, 3983, 0), 3980, p + 1) :
     c == 92 ? ints_set(ints_set(s, 3983, 1), 3980, p + 1) :
     c == 34 ? ints_set(ints_set(s, 3982, 0), 3980, p + 1) :
     ints_set(s, 3980, p + 1)) :
  (c == 47 && p + 1 < len && laa_b(s, p + 1) == 47) ?
    ints_set(ints_set(s, 3981, 1), 3980, p + 2) :
  c == 34 ?
    ints_set(ints_set(s, 3982, 1), 3980, p + 1) :
  laa_is_let_kw(s, p, len) == 1 ?
    ints_set(laa_handle_let(s, p, len), 3980, p + 3) :
  ints_set(s, 3980, p + 1);

fn laa_zero_scratch(s:ints, i:int) -> ints =
  ints_set(s, 3980 + i, 0);

fn laa_write_hdr(s:ints, ok:int, err:int, seen:int, single:int, multi:int, tmul:int, mx:int, fb:int, mask:int) -> ints =
  let s0 = ints_set(s, 3968, ok) in
  let s1 = ints_set(s0, 3969, err) in
  let s2 = ints_set(s1, 3970, seen) in
  let s3 = ints_set(s2, 3971, single) in
  let s4 = ints_set(s3, 3972, multi) in
  let s5 = ints_set(s4, 3973, tmul) in
  let s6 = ints_set(s5, 3974, mx) in
  let s7 = ints_set(s6, 3975, fb) in
  let s8 = ints_set(s7, 3976, mask) in
  ints_set(s8, 3977, 1);

fn laa_finish_scan(s:ints) -> ints =
  let seen = ints_get(s, 3984, 0) in
  let single = ints_get(s, 3985, 0) in
  let multi = ints_get(s, 3986, 0) in
  let tmul = ints_get(s, 3987, 0) in
  let mx = ints_get(s, 3988, 0) in
  let fb = ints_get(s, 3989, -1) in
  let err = ints_get(s, 3990, 0) in
  let ok = err == 0 ? 1 : 0 in
  laa_write_hdr(s, ok, err, seen, single, multi, tmul, mx, fb, 0);

fn laa_scan_run(s:ints, len:int) -> ints =
  (len < 0 || len > 2048) ? laa_write_hdr(s, 0, -4, 0, 0, 0, 0, 0, -1, 0) :
  let s0 = iterate(laa_zero_scratch, 20, s) in
  let s1 = ints_set(s0, 3989, -1) in
  laa_finish_scan(iterate(laa_scan_step, 2048, s1, len));

fn laa_p4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn laa_p8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  laa_p4(laa_p4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn laa_check_t0(r:ints) -> ints =
  let ok = (ints_get(r, 3968, 0) == 1 && ints_get(r, 3969, 0) == 0 &&
            ints_get(r, 3970, 0) == 1 && ints_get(r, 3971, 0) == 1 &&
            ints_get(r, 3972, 0) == 0) ? 1 : 0 in
  ints_set(r, 3960, ok);

// T0 (POS, 39B): "let a=ints_set(s,0,1) in ints_set(a,1);"
fn laa_st_t0(s:ints) -> ints =
  let x = laa_p8(s, 0, 108, 101, 116, 32, 97, 61, 105, 110) in
  let y = laa_p8(x, 8, 116, 115, 95, 115, 101, 116, 40, 115) in
  let z = laa_p8(y, 16, 44, 48, 44, 49, 41, 32, 105, 110) in
  let w = laa_p8(z, 24, 32, 105, 110, 116, 115, 95, 115, 101) in
  let v = laa_p8(w, 32, 116, 40, 97, 44, 49, 41, 59, 32) in
  laa_check_t0(laa_scan_run(v, 39));

fn laa_check_t1(r:ints) -> ints =
  let ok = (ints_get(r, 3968, 0) == 1 && ints_get(r, 3969, 0) == 0 &&
            ints_get(r, 3970, 0) == 2 && ints_get(r, 3971, 0) == 2) ? 1 : 0 in
  ints_set(r, 3961, ok);

// T1 (POS shadowing, 50B): "let b=ints_set(s,0,1) in let b=ints_set(b,1) in b;"
fn laa_st_t1(s:ints) -> ints =
  let x = laa_p8(s, 0, 108, 101, 116, 32, 98, 61, 105, 110) in
  let y = laa_p8(x, 8, 116, 115, 95, 115, 101, 116, 40, 115) in
  let z = laa_p8(y, 16, 44, 48, 44, 49, 41, 32, 105, 110) in
  let w = laa_p8(z, 24, 32, 108, 101, 116, 32, 98, 61, 105) in
  let v = laa_p8(w, 32, 110, 116, 115, 95, 115, 101, 116, 40) in
  let u = laa_p8(v, 40, 98, 44, 49, 41, 32, 105, 110, 32) in
  let t = laa_p4(u, 48, 98, 59, 32, 32) in
  laa_check_t1(laa_scan_run(t, 50));

fn laa_check_t2(r:ints) -> ints =
  let ok = (ints_get(r, 3968, 0) == 1 && ints_get(r, 3969, 0) == 0 &&
            ints_get(r, 3970, 0) == 0) ? 1 : 0 in
  ints_set(r, 3962, ok);

// T2 (POS no ints_set, 15B): "let x=1 in x+x;"
fn laa_st_t2(s:ints) -> ints =
  let x = laa_p8(s, 0, 108, 101, 116, 32, 120, 61, 49, 32) in
  let y = laa_p8(x, 8, 105, 110, 32, 120, 43, 120, 59, 32) in
  laa_check_t2(laa_scan_run(y, 15));

fn laa_check_t3(r:ints) -> ints =
  let ok = (ints_get(r, 3968, 0) == 0 && ints_get(r, 3969, 0) == -11 &&
            ints_get(r, 3972, 0) == 1 && ints_get(r, 3973, 0) == 1 &&
            ints_get(r, 3974, 0) == 2) ? 1 : 0 in
  ints_set(r, 3963, ok);

// T3 (NEG ternary multi-use, 33B): "let a=c?ints_set(s,0):s in c?a:a;"
fn laa_st_t3(s:ints) -> ints =
  let x = laa_p8(s, 0, 108, 101, 116, 32, 97, 61, 99, 63) in
  let y = laa_p8(x, 8, 105, 110, 116, 115, 95, 115, 101, 116) in
  let z = laa_p8(y, 16, 40, 115, 44, 48, 41, 58, 115, 32) in
  let w = laa_p8(z, 24, 105, 110, 32, 99, 63, 97, 58, 97) in
  let v = laa_p4(w, 32, 59, 32, 32, 32) in
  laa_check_t3(laa_scan_run(v, 33));

fn laa_check_t4(r:ints) -> ints =
  let ok = (ints_get(r, 3968, 0) == 0 && ints_get(r, 3969, 0) == -10 &&
            ints_get(r, 3972, 0) == 1 && ints_get(r, 3973, 0) == 0) ? 1 : 0 in
  ints_set(r, 3964, ok);

// T4 (NEG non-ternary multi-use, 27B): "let a=ints_set(s,0) in a+a;"
fn laa_st_t4(s:ints) -> ints =
  let x = laa_p8(s, 0, 108, 101, 116, 32, 97, 61, 105, 110) in
  let y = laa_p8(x, 8, 116, 115, 95, 115, 101, 116, 40, 115) in
  let z = laa_p8(y, 16, 44, 48, 41, 32, 105, 110, 32, 97) in
  let w = laa_p8(z, 24, 43, 97, 59, 32, 32, 32, 32, 32) in
  laa_check_t4(laa_scan_run(w, 27));

fn laa_check_t5(r:ints) -> ints =
  let ok = (ints_get(r, 3968, 0) == 0 && ints_get(r, 3969, 0) == -12) ? 1 : 0 in
  ints_set(r, 3965, ok);

// T5 (NEG unterminated let, 20B): "let a=ints_set(s,0);"
fn laa_st_t5(s:ints) -> ints =
  let x = laa_p8(s, 0, 108, 101, 116, 32, 97, 61, 105, 110) in
  let y = laa_p8(x, 8, 116, 115, 95, 115, 101, 116, 40, 115) in
  let z = laa_p4(y, 16, 44, 48, 41, 59) in
  laa_check_t5(laa_scan_run(z, 20));

fn laa_selftest_finish(s:ints) -> ints =
  let p0 = ints_get(s, 3960, 0) in
  let p1 = ints_get(s, 3961, 0) in
  let p2 = ints_get(s, 3962, 0) in
  let p3 = ints_get(s, 3963, 0) in
  let p4 = ints_get(s, 3964, 0) in
  let p5 = ints_get(s, 3965, 0) in
  let passed = p0 + p1 + p2 + p3 + p4 + p5 in
  let mask = p0 + p1 * 2 + p2 * 4 + p3 * 8 + p4 * 16 + p5 * 32 in
  let ok = passed == 6 ? 1 : 0 in
  let err = ok == 1 ? 0 : -99 in
  laa_write_hdr(s, ok, err, 0, passed, 6, 0, 0, -1, mask);

fn laa_selftest(s:ints) -> ints =
  laa_selftest_finish(laa_st_t5(laa_st_t4(laa_st_t3(laa_st_t2(laa_st_t1(laa_st_t0(s)))))));

fn main(s:ints) -> ints =
  let magic = ints_get(s, 2048, 0) in
  let op = ints_get(s, 2049, 0) in
  let len = ints_get(s, 2050, 0) in
  let flags = ints_get(s, 2051, 0) in
  magic != laa_magic() ? laa_write_hdr(s, 0, -1, 0, 0, 0, 0, 0, -1, 0) :
  flags != 0 ? laa_write_hdr(s, 0, -3, 0, 0, 0, 0, 0, -1, 0) :
  op == 1 ? laa_scan_run(s, len) :
  op == 99 ? laa_selftest(s) :
  laa_write_hdr(s, 0, -2, 0, 0, 0, 0, 0, -1, 0);
