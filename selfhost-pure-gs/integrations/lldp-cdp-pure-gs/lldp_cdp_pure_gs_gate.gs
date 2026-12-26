// Standalone Pure-GS Zero-Libc IEEE 802.1AB LLDP TLV Guard
// Subsystem: selfhost-pure-gs/integrations/lldp-cdp-pure-gs/lldp_cdp_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Strict single-use linear s:ints passing and pure iterate(...) loops (zero recursion)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn fill_step(s:ints, i:int, off:int, base:int, step:int) -> ints =
  w(s, off + i, (base + i * step) & 255);
fn fill_seq(s:ints, off:int, n:int, base:int, step:int) -> ints =
  iterate(fill_step, n, s, off, base, step);

fn write_be16(s:ints, o:int, v:int) -> ints =
  w(w(s, o, (v >> 8) & 255), o + 1, v & 255);
fn read_be16(s:ints, o:int) -> int =
  ((r(s, o) & 255) << 8) | (r(s, o + 1) & 255);

fn set_res(s:ints, ok:int, err:int, aux:int, out_len:int) -> ints =
  put4(s, 4096, ok, err, aux, out_len);

fn __l_rec_write(s:ints, idx:int, ok:int, passed:int, total:int, prev_fail:int, g1:int, g2:int, g3:int) -> ints =
  w(w(w(w(w(w(w(s, 7944 + (idx - 1), ok), 7937, passed + ok), 7938, total + 1),
    7939, (ok == 0 && prev_fail == 0) ? idx : prev_fail),
    7940, (idx <= 14 && ok == 0) ? 0 : g1),
    7941, (idx > 14 && idx <= 28 && ok == 0) ? 0 : g2),
    7942, (idx > 28 && ok == 0) ? 0 : g3);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec_write(s, idx, ok, r(s, 7937), r(s, 7938), r(s, 7939), r(s, 7940), r(s, 7941), r(s, 7942));

fn rec_res(s:ints, idx:int, exp_ok:int) -> ints =
  rec(s, idx, r(s, 4096) == exp_ok ? 1 : 0);

fn __l_fail(s:ints, err:int) -> ints = w(w(s, 4202, 0), 4203, err);

fn ascii_step(s:ints, i:int, off:int) -> ints =
  let b = r(s, off + i) & 255 in
  (b < 32 || b > 126) ? w(s, 4207, 1) : s;

fn check_ascii(s:ints, off:int, n:int) -> ints =
  iterate(ascii_step, n, w(s, 4207, 0), off);

fn __l_opt_str_fin(s:ints) -> ints =
  r(s, 4207) == 1 ? __l_fail(s, 32) : s;

fn __l_opt_str(s:ints, body:int, tlen:int) -> ints =
  tlen == 0 ? __l_fail(s, 31) : __l_opt_str_fin(check_ascii(s, body, tlen));

fn __l_opt_org(s:ints, body:int, tlen:int) -> ints =
  tlen < 4 ? __l_fail(s, 34) :
    (((r(s, body) | r(s, body + 1) | r(s, body + 2)) == 0) ? __l_fail(s, 35) : s);

fn __l_lldp_tlv_opt(s:ints, ttype:int, tlen:int, body:int) -> ints =
  (ttype == 1 || ttype == 2 || ttype == 3) ? __l_fail(s, 15) :
    ((ttype == 4 || ttype == 5 || ttype == 6) ? __l_opt_str(s, body, tlen) :
      (ttype == 7 ? (tlen != 4 ? __l_fail(s, 33) : s) :
        (ttype == 8 ? (tlen < 9 ? __l_fail(s, 33) : s) :
          (ttype == 127 ? __l_opt_org(s, body, tlen) : __l_fail(s, 16)))));

fn __l_lldp_tlv_check_mand(s:ints, idx:int, ttype:int, tlen:int, body:int) -> ints =
  idx == 0 ?
    ((ttype != 1 || tlen < 2 || tlen > 256 || (r(s, body) & 255) < 1 || (r(s, body) & 255) > 7) ?
      __l_fail(s, 11) : s) :
  (idx == 1 ?
    ((ttype != 2 || tlen < 2 || tlen > 256 || (r(s, body) & 255) < 1 || (r(s, body) & 255) > 7) ?
      __l_fail(s, 12) : s) :
  (idx == 2 ?
    ((ttype != 3 || tlen != 2 || read_be16(s, body) > r(s, 4205)) ?
      __l_fail(s, 13) : w(s, 4206, read_be16(s, body))) :
    __l_lldp_tlv_opt(s, ttype, tlen, body)));

fn __l_lldp_tlv_after_mand(s:ints, next_off:int, next_idx:int) -> ints =
  r(s, 4202) == 0 ? s : w(w(s, 4200, next_off), 4204, next_idx);

fn __l_lldp_tlv_dispatch(s:ints, o:int, end_off:int, ttype:int, tlen:int, idx:int) -> ints =
  ttype == 0 ?
    (tlen != 0 ? __l_fail(s, 21) :
      (idx < 3 ? __l_fail(s, 22) :
        ((o + 2) != end_off ? __l_fail(s, 23) : w(w(s, 4200, o + 2), 4202, 2)))) :
    ((o + 2 + tlen) > end_off ? __l_fail(s, 24) :
      (idx >= 32 ? __l_fail(s, 36) :
        __l_lldp_tlv_after_mand(__l_lldp_tlv_check_mand(s, idx, ttype, tlen, o + 2), o + 2 + tlen, idx + 1)));

fn __l_lldp_step_body(s:ints, o:int, end_off:int) -> ints =
  (o + 2) > end_off ? __l_fail(s, 20) :
    (let b0 = r(s, o) & 255 in
     let b1 = r(s, o + 1) & 255 in
     let ttype = (b0 >> 1) & 127 in
     let tlen = ((b0 & 1) << 8) | b1 in
     __l_lldp_tlv_dispatch(s, o, end_off, ttype, tlen, r(s, 4204)));

fn lldp_step(s:ints, _i:int) -> ints =
  r(s, 4202) != 1 ? s : __l_lldp_step_body(s, r(s, 4200), r(s, 4201));

fn __l_lldp_fin(s:ints) -> ints =
  r(s, 4202) == 2 ? set_res(s, 1, 0, r(s, 4204), r(s, 4206)) :
    (r(s, 4202) == 0 ? set_res(s, 0, r(s, 4203), r(s, 4200), 0) :
      set_res(s, 0, 25, r(s, 4204), 0));

fn parse_lldp(s:ints, off:int, len:int, max_ttl:int) -> ints =
  len < 12 ? set_res(s, 0, 10, len, 0) :
    __l_lldp_fin(iterate(lldp_step, 34, w(w(put4(w(s, 4204, 0), 4200, off, off + len, 1, 0), 4205, max_ttl), 4206, 0)));

fn tlv_hdr(s:ints, o:int, ttype:int, tlen:int) -> ints =
  w(w(s, o, ((ttype & 127) << 1) | ((tlen >> 8) & 1)), o + 1, tlen & 255);

fn tlv_end(s:ints, o:int) -> ints = tlv_hdr(s, o, 0, 0);

fn tlv_id(s:ints, o:int, ttype:int, subtype:int, payload_len:int) -> ints =
  fill_seq(w(tlv_hdr(s, o, ttype, 1 + payload_len), o + 2, subtype), o + 3, payload_len, 65, 1);

fn tlv_ttl(s:ints, o:int, ttl:int) -> ints =
  write_be16(tlv_hdr(s, o, 3, 2), o + 2, ttl);

fn tlv_str(s:ints, o:int, ttype:int, slen:int, ch:int) -> ints =
  fill_seq(tlv_hdr(s, o, ttype, slen), o + 2, slen, ch, 0);

fn tlv_caps(s:ints, o:int, tlen:int) -> ints =
  fill_seq(tlv_hdr(s, o, 7, tlen), o + 2, tlen, 20, 0);

fn tlv_org(s:ints, o:int, o0:int, o1:int, o2:int, sub:int) -> ints =
  fill_seq(put4(tlv_hdr(s, o, 127, 6), o + 2, o0, o1, o2, sub), o + 6, 2, 50, 1);

fn base_lldp(s:ints, ttl:int) -> ints =
  tlv_ttl(tlv_id(tlv_id(s, 256, 1, 4, 6), 265, 2, 3, 6), 274, ttl);

fn add_many_str(s:ints, n:int) -> ints =
  let b = 278 in
  let s1 = tlv_str(s, b, 5, 1, 65) in
  let s2 = tlv_str(s1, b + 3, 5, 1, 65) in
  let s3 = tlv_str(s2, b + 6, 5, 1, 65) in
  let s4 = tlv_str(s3, b + 9, 5, 1, 65) in
  let s5 = tlv_str(s4, b + 12, 5, 1, 65) in
  let s6 = tlv_str(s5, b + 15, 5, 1, 65) in
  let s7 = tlv_str(s6, b + 18, 5, 1, 65) in
  let s8 = tlv_str(s7, b + 21, 5, 1, 65) in
  let s9 = tlv_str(s8, b + 24, 5, 1, 65) in
  let s10 = tlv_str(s9, b + 27, 5, 1, 65) in
  let s11 = tlv_str(s10, b + 30, 5, 1, 65) in
  let s12 = tlv_str(s11, b + 33, 5, 1, 65) in
  let s13 = tlv_str(s12, b + 36, 5, 1, 65) in
  let s14 = tlv_str(s13, b + 39, 5, 1, 65) in
  let s15 = tlv_str(s14, b + 42, 5, 1, 65) in
  let s16 = tlv_str(s15, b + 45, 5, 1, 65) in
  let s17 = tlv_str(s16, b + 48, 5, 1, 65) in
  let s18 = tlv_str(s17, b + 51, 5, 1, 65) in
  let s19 = tlv_str(s18, b + 54, 5, 1, 65) in
  let s20 = tlv_str(s19, b + 57, 5, 1, 65) in
  let s21 = tlv_str(s20, b + 60, 5, 1, 65) in
  let s22 = tlv_str(s21, b + 63, 5, 1, 65) in
  let s23 = tlv_str(s22, b + 66, 5, 1, 65) in
  let s24 = tlv_str(s23, b + 69, 5, 1, 65) in
  let s25 = tlv_str(s24, b + 72, 5, 1, 65) in
  let s26 = tlv_str(s25, b + 75, 5, 1, 65) in
  let s27 = tlv_str(s26, b + 78, 5, 1, 65) in
  let s28 = tlv_str(s27, b + 81, 5, 1, 65) in
  let s29 = tlv_str(s28, b + 84, 5, 1, 65) in
  n == 30 ? tlv_str(s29, b + 87, 5, 1, 65) : s29;

fn run_g1_a(s:ints) -> ints =
  let s1 = rec_res(parse_lldp(tlv_end(base_lldp(s, 120), 278), 256, 24, 3600), 1, 1) in
  let s2 = rec_res(parse_lldp(tlv_end(base_lldp(s1, 0), 278), 256, 24, 3600), 2, 1) in
  let s3 = rec_res(parse_lldp(tlv_end(base_lldp(s2, 3600), 278), 256, 24, 3600), 3, 1) in
  let s4 = rec_res(parse_lldp(tlv_end(tlv_ttl(tlv_id(tlv_id(s3, 256, 1, 1, 4), 263, 2, 7, 4), 270, 60), 274), 256, 20, 3600), 4, 1) in
  let s5 = rec_res(parse_lldp(tlv_end(tlv_str(base_lldp(s4, 120), 278, 5, 6, 97), 286), 256, 32, 3600), 5, 1) in
  let s6 = rec_res(parse_lldp(tlv_end(tlv_str(tlv_str(tlv_str(base_lldp(s5, 120), 278, 4, 4, 66), 284, 5, 4, 67), 290, 6, 4, 68), 296), 256, 42, 3600), 6, 1) in
  rec_res(parse_lldp(tlv_end(tlv_caps(base_lldp(s6, 120), 278, 4), 284), 256, 30, 3600), 7, 1);

fn run_g1_b(s:ints) -> ints =
  let s1 = rec_res(parse_lldp(tlv_end(tlv_org(base_lldp(s, 120), 278, 0, 128, 194, 1), 286), 256, 32, 3600), 8, 1) in
  let s2 = rec_res(parse_lldp(tlv_end(tlv_ttl(tlv_id(tlv_id(s1, 256, 1, 4, 255), 514, 2, 3, 4), 521, 120), 525), 256, 271, 3600), 9, 1) in
  let s3 = rec_res(parse_lldp(tlv_end(tlv_ttl(tlv_id(tlv_id(s2, 256, 2, 3, 6), 265, 1, 4, 6), 274, 120), 278), 256, 24, 3600), 10, 0) in
  let s4 = rec_res(parse_lldp(tlv_end(tlv_id(tlv_ttl(tlv_id(s3, 256, 1, 4, 6), 265, 120), 269, 2, 3, 6), 278), 256, 24, 3600), 11, 0) in
  let s5 = rec_res(parse_lldp(tlv_end(tlv_str(tlv_id(tlv_id(s4, 256, 1, 4, 6), 265, 2, 3, 6), 274, 5, 2, 65), 278), 256, 24, 3600), 12, 0) in
  let s6 = rec_res(parse_lldp(tlv_end(tlv_hdr(tlv_id(tlv_id(s5, 256, 1, 4, 6), 265, 2, 3, 6), 274, 3, 4), 280), 256, 26, 3600), 13, 0) in
  rec_res(parse_lldp(tlv_end(base_lldp(s6, 3601), 278), 256, 24, 3600), 14, 0);

fn run_g2_a(s:ints) -> ints =
  let s1 = rec_res(parse_lldp(base_lldp(s, 120), 256, 22, 3600), 15, 0) in
  let s2 = rec_res(parse_lldp(tlv_hdr(base_lldp(s1, 120), 278, 0, 1), 256, 25, 3600), 16, 0) in
  let s3 = rec_res(parse_lldp(w(tlv_end(base_lldp(s2, 120), 278), 280, 99), 256, 25, 3600), 17, 0) in
  let s4 = rec_res(parse_lldp(tlv_end(tlv_id(tlv_id(s3, 256, 1, 4, 6), 265, 2, 3, 6), 274), 256, 20, 3600), 18, 0) in
  let s5 = rec_res(parse_lldp(tlv_end(tlv_id(base_lldp(s4, 120), 278, 1, 4, 4), 285), 256, 31, 3600), 19, 0) in
  let s6 = rec_res(parse_lldp(tlv_end(tlv_id(base_lldp(s5, 120), 278, 2, 3, 4), 285), 256, 31, 3600), 20, 0) in
  rec_res(parse_lldp(tlv_end(tlv_ttl(base_lldp(s6, 120), 278, 60), 282), 256, 28, 3600), 21, 0);

fn run_g2_b(s:ints) -> ints =
  let s1 = rec_res(parse_lldp(tlv_end(tlv_ttl(tlv_id(tlv_id(s, 256, 1, 0, 6), 265, 2, 3, 6), 274, 120), 278), 256, 24, 3600), 22, 0) in
  let s2 = rec_res(parse_lldp(tlv_end(tlv_ttl(tlv_id(tlv_id(s1, 256, 1, 8, 6), 265, 2, 3, 6), 274, 120), 278), 256, 24, 3600), 23, 0) in
  let s3 = rec_res(parse_lldp(tlv_end(tlv_ttl(tlv_id(tlv_id(s2, 256, 1, 4, 6), 265, 2, 0, 6), 274, 120), 278), 256, 24, 3600), 24, 0) in
  let s4 = rec_res(parse_lldp(tlv_end(tlv_ttl(tlv_id(tlv_id(s3, 256, 1, 4, 6), 265, 2, 8, 6), 274, 120), 278), 256, 24, 3600), 25, 0) in
  let s5 = rec_res(parse_lldp(tlv_end(tlv_ttl(tlv_id(tlv_id(s4, 256, 1, 4, 0), 259, 2, 3, 6), 268, 120), 272), 256, 18, 3600), 26, 0) in
  let s6 = rec_res(parse_lldp(tlv_end(tlv_str(base_lldp(s5, 120), 278, 5, 20, 65), 286), 256, 32, 3600), 27, 0) in
  rec_res(parse_lldp(s6, 256, 10, 3600), 28, 0);

fn run_g3_a(s:ints) -> ints =
  let s1 = rec_res(parse_lldp(tlv_end(w(tlv_str(base_lldp(s, 120), 278, 5, 4, 65), 281, 0), 284), 256, 30, 3600), 29, 0) in
  let s2 = rec_res(parse_lldp(tlv_end(w(tlv_str(base_lldp(s1, 120), 278, 6, 4, 65), 281, 13), 284), 256, 30, 3600), 30, 0) in
  let s3 = rec_res(parse_lldp(tlv_end(w(tlv_str(base_lldp(s2, 120), 278, 4, 4, 65), 281, 10), 284), 256, 30, 3600), 31, 0) in
  let s4 = rec_res(parse_lldp(tlv_end(w(tlv_str(base_lldp(s3, 120), 278, 5, 4, 65), 281, 27), 284), 256, 30, 3600), 32, 0) in
  let s5 = rec_res(parse_lldp(tlv_end(w(tlv_str(base_lldp(s4, 120), 278, 5, 4, 65), 281, 127), 284), 256, 30, 3600), 33, 0) in
  let s6 = rec_res(parse_lldp(tlv_end(tlv_hdr(base_lldp(s5, 120), 278, 5, 0), 280), 256, 26, 3600), 34, 0) in
  rec_res(parse_lldp(tlv_end(w(w(tlv_str(base_lldp(s6, 120), 278, 5, 2, 32), 281, 126), 282, 0), 282), 256, 28, 3600), 35, 1);

fn run_g3_b(s:ints) -> ints =
  let s1 = rec_res(parse_lldp(tlv_end(tlv_str(base_lldp(s, 120), 278, 9, 2, 65), 282), 256, 28, 3600), 36, 0) in
  let s2 = rec_res(parse_lldp(tlv_end(tlv_caps(base_lldp(s1, 120), 278, 2), 282), 256, 28, 3600), 37, 0) in
  let s3 = rec_res(parse_lldp(tlv_end(fill_seq(tlv_hdr(base_lldp(s2, 120), 278, 127, 3), 280, 3, 1, 1), 283), 256, 29, 3600), 38, 0) in
  let s4 = rec_res(parse_lldp(tlv_end(tlv_org(base_lldp(s3, 120), 278, 0, 0, 0, 1), 286), 256, 32, 3600), 39, 0) in
  let s5 = rec_res(parse_lldp(tlv_end(fill_seq(tlv_hdr(base_lldp(s4, 120), 278, 8, 5), 280, 5, 1, 1), 285), 256, 31, 3600), 40, 0) in
  let s6 = rec_res(parse_lldp(tlv_end(add_many_str(base_lldp(s5, 120), 29), 365), 256, 111, 3600), 41, 1) in
  rec_res(parse_lldp(tlv_end(add_many_str(base_lldp(s6, 120), 30), 368), 256, 114, 3600), 42, 0);

fn finalize(s:ints) -> ints =
  let overall = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(s, 7936, overall), 7943, 1280066640); // 0x4C4C4450 ("LLDP")

fn main(s:ints) -> ints =
  let s0 = w(put4(s, 7936, 0, 0, 0, 0), 7940, 1) in
  let s1 = w(w(s0, 7941, 1), 7942, 1) in
  finalize(run_g3_b(run_g3_a(run_g2_b(run_g2_a(run_g1_b(run_g1_a(s1)))))));
