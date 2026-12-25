// Standalone Pure-GS Zero-Libc RFC 5280 CRL & RFC 6960 OCSP Revocation Verifier
// Subsystem: selfhost-pure-gs/integrations/crl-ocsp-pure-gs/crl_ocsp_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Reuses std/sha256.gs read-only (zero edits to std/).
// Strict single-use linear s:ints passing and pure iterate(...) loops (zero recursion)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.

import std/sha256

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn flip_byte(s:ints, off:int) -> ints = w(s, off, r(s, off) ^ 1);

fn fill_step(s:ints, i:int, off:int, base:int, step:int) -> ints =
  w(s, off + i, (base + i * step) & 255);
fn fill_seq(s:ints, off:int, n:int, base:int, step:int) -> ints =
  iterate(fill_step, n, s, off, base, step);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  w(s, dst + i, r(s, src + i));
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints =
  iterate(copy_step, n, s, src, dst);

fn eq_step(s:ints, i:int, a_off:int, b_off:int, dst:int) -> ints =
  r(s, a_off + i) == r(s, b_off + i) ? s : w(s, dst, 0);
fn bytes_eq_to(s:ints, a_off:int, b_off:int, n:int, dst:int) -> ints =
  iterate(eq_step, n, w(s, dst, 1), a_off, b_off, dst);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn write_be32(s:ints, o:int, v:int) -> ints =
  put4(s, o, (v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255);

fn read_be32(s:ints, o:int) -> int =
  ((r(s, o) & 255) << 24) | ((r(s, o + 1) & 255) << 16) | ((r(s, o + 2) & 255) << 8) | (r(s, o + 3) & 255);

fn set_res(s:ints, ok:int, err:int, aux:int, out_len:int) -> ints =
  put4(s, 4096, ok, err, aux, out_len);

fn rec(s:ints, idx:int, ok:int) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let prev_fail = r(s, 7939) in
  let g1 = r(s, 7940) in
  let g2 = r(s, 7941) in
  let g3 = r(s, 7942) in
  let s1 = w(s, 7944 + (idx - 1), ok) in
  let s2 = w(s1, 7937, passed + ok) in
  let s3 = w(s2, 7938, total + 1) in
  let s4 = w(s3, 7939, (ok == 0 && prev_fail == 0) ? idx : prev_fail) in
  let s5 = w(s4, 7940, (idx <= 14 && ok == 0) ? 0 : g1) in
  let s6 = w(s5, 7941, (idx > 14 && idx <= 28 && ok == 0) ? 0 : g2) in
  w(s6, 7942, (idx > 28 && ok == 0) ? 0 : g3);

fn rec_tlv_fail(s:ints, idx:int) -> ints =
  rec(s, idx, r(s, 4096) == 0 ? 1 : 0);

fn sha256_of_slice_res(s:ints, out_off:int) -> ints =
  r(s, 192) == 1 ? set_res(copy_bytes(s, 96, out_off, 32), 1, 0, 0, 32) : set_res(s, 0, 22, r(s, 193), 0);
fn sha256_of_slice(s:ints, msg_off:int, msg_len:int, out_off:int) -> ints =
  sha256_of_slice_res(std_sha256_digest_bytes_run(copy_bytes(s, msg_off, 256, msg_len), 256, msg_len), out_off);

// Strict Minimal-Length DER ASN.1 TLV Parser
fn der_set_ok(s:ints, tag:int, v_off:int, v_len:int) -> ints =
  set_res(put4(s, 4130, tag, v_off, v_len, v_off + v_len), 1, 0, tag, v_len);

fn der_read_tlv(s:ints, off:int, end_off:int) -> ints =
  off + 2 > end_off ? set_res(s, 0, 1, 0, 0) :
  let tag = r(s, off) & 255 in
  let l0 = r(s, off + 1) & 255 in
  l0 < 128 ? (
    off + 2 + l0 > end_off ? set_res(s, 0, 1, tag, 0) : der_set_ok(s, tag, off + 2, l0)
  ) :
  l0 == 128 ? set_res(s, 0, 2, tag, 0) :
  l0 == 129 ? (
    off + 3 > end_off ? set_res(s, 0, 1, tag, 0) :
    let l1 = r(s, off + 2) & 255 in
    l1 < 128 ? set_res(s, 0, 3, tag, 0) :
    off + 3 + l1 > end_off ? set_res(s, 0, 1, tag, 0) : der_set_ok(s, tag, off + 3, l1)
  ) :
  l0 == 130 ? (
    off + 4 > end_off ? set_res(s, 0, 1, tag, 0) :
    let hi = r(s, off + 2) & 255 in
    let lo = r(s, off + 3) & 255 in
    hi == 0 ? set_res(s, 0, 3, tag, 0) :
    let lv = (hi << 8) | lo in
    off + 4 + lv > end_off ? set_res(s, 0, 1, tag, 0) : der_set_ok(s, tag, off + 4, lv)
  ) : set_res(s, 0, 4, tag, 0);

// ---------------------------------------------------------------------------
// RFC 5280 CRL Verifier
// ---------------------------------------------------------------------------
fn crl_fail(s:ints, err:int) -> ints = w(w(s, 4110, 0), 4111, err);

fn crl_entry_step(s:ints, i:int, r_off:int, next_ts:int) -> ints =
  r(s, 4164) == 0 ? s :
  let e_off = r_off + i * 9 in
  let serial = read_be32(s, e_off) in
  let rev_ts = read_be32(s, e_off + 4) in
  let reason = r(s, e_off + 8) & 255 in
  let prev = r(s, 4163) in
  serial == 0 ? w(w(s, 4164, 0), 4165, 14) :
  (i > 0 && serial <= prev) ? w(w(s, 4164, 0), 4165, 15) :
  rev_ts > next_ts ? w(w(s, 4164, 0), 4165, 16) :
  reason > 10 ? w(w(s, 4164, 0), 4165, 17) :
  w(s, 4163, serial);

fn verify_crl_s4c(s:ints, cnt:int, seq_end:int, next_ts:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 48 || r(s, 4132) != cnt * 9) ? crl_fail(s, 12) :
  r(s, 4133) != seq_end ? crl_fail(s, 13) :
  let s4 = iterate(crl_entry_step, cnt, w(w(w(s, 4163, 0), 4164, 1), 4165, 0), r(s, 4131), next_ts) in
  r(s4, 4164) == 1 ? w(w(s4, 4110, 1), 4111, 0) : crl_fail(s4, r(s4, 4165));

fn verify_crl_s4b(s:ints, seq_end:int, next_ts:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 2 || r(s, 4132) != 1) ? crl_fail(s, 10) :
  let cnt = r(s, r(s, 4131)) & 255 in
  cnt > 16 ? crl_fail(s, 11) :
  verify_crl_s4c(der_read_tlv(s, r(s, 4133), seq_end), cnt, seq_end, next_ts);

fn verify_crl_s3c(s:ints, this_ts:int, seq_end:int, now_ts:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 2 || r(s, 4132) != 4) ? crl_fail(s, 6) :
  let next_ts = read_be32(s, r(s, 4131)) in
  next_ts < this_ts ? crl_fail(s, 7) :
  now_ts < this_ts ? crl_fail(s, 8) :
  now_ts > next_ts ? crl_fail(s, 9) :
  verify_crl_s4b(der_read_tlv(s, r(s, 4133), seq_end), seq_end, next_ts);

fn verify_crl_s3b(s:ints, seq_end:int, now_ts:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 2 || r(s, 4132) != 4) ? crl_fail(s, 5) :
  let this_ts = read_be32(s, r(s, 4131)) in
  verify_crl_s3c(der_read_tlv(s, r(s, 4133), seq_end), this_ts, seq_end, now_ts);

fn verify_crl_s2c(s:ints, seq_end:int, now_ts:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 4 || r(s, 4132) == 0) ? crl_fail(s, 4) :
  verify_crl_s3b(der_read_tlv(s, r(s, 4133), seq_end), seq_end, now_ts);

fn verify_crl_s2b(s:ints, seq_end:int, now_ts:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 2 || r(s, 4132) != 1 || r(s, r(s, 4131)) != 1) ? crl_fail(s, 3) :
  verify_crl_s2c(der_read_tlv(s, r(s, 4133), seq_end), seq_end, now_ts);

fn verify_crl_s1b(s:ints, end_off:int, now_ts:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 48) ? crl_fail(s, 1) :
  r(s, 4133) != end_off ? crl_fail(s, 2) :
  verify_crl_s2b(der_read_tlv(s, r(s, 4131), r(s, 4131) + r(s, 4132)), r(s, 4131) + r(s, 4132), now_ts);

fn verify_crl(s:ints, off:int, total_len:int, now_ts:int) -> ints =
  verify_crl_s1b(der_read_tlv(s, off, off + total_len), off + total_len, now_ts);

fn crl_add_entry(s:ints, p:int, serial:int, rev_ts:int, reason:int) -> ints =
  w(write_be32(write_be32(s, p, serial), p + 4, rev_ts), p + 8, reason & 255);

fn crl_set_entries(s:ints, ser0:int, rev0:int, rsn0:int, ser1:int, rev1:int, rsn1:int) -> ints =
  w(w(w(w(w(w(s, 4170, ser0), 4171, ser1), 4172, rev0), 4173, rev1), 4174, rsn0), 4175, rsn1);

fn build_crl_tail(s:ints, base:int, p6:int, cnt:int) -> ints =
  let p8 = p6 + cnt * 9 in
  let s1 = cnt >= 1 ? crl_add_entry(s, p6, r(s, 4170), r(s, 4172), r(s, 4174)) : s in
  let s2 = cnt >= 2 ? crl_add_entry(s1, p6 + 9, r(s1, 4171), r(s1, 4173), r(s1, 4175)) : s1 in
  w(w(w(s2, base, 48), base + 1, (p8 - (base + 2)) & 255), 4120, p8 - base);

fn build_crl_fixture(s:ints, ver:int, issuer_len:int, this_ts:int, next_ts:int, cnt:int) -> ints =
  let base = 2048 in
  let p1 = base + 5 in
  let p2 = p1 + 2 + issuer_len in
  let p3 = p2 + 6 in
  let p4 = p3 + 6 in
  let p5 = p4 + 3 in
  let s1 = w(w(w(s, base + 2, 2), base + 3, 1), base + 4, ver & 255) in
  let s2 = fill_seq(w(w(s1, p1, 4), p1 + 1, issuer_len & 255), p1 + 2, issuer_len, 65, 1) in
  let s3 = write_be32(w(w(s2, p2, 2), p2 + 1, 4), p2 + 2, this_ts) in
  let s4 = write_be32(w(w(s3, p3, 2), p3 + 1, 4), p3 + 2, next_ts) in
  let s5 = w(w(w(s4, p4, 2), p4 + 1, 1), p4 + 2, cnt & 255) in
  build_crl_tail(w(w(s5, p5, 48), p5 + 1, (cnt * 9) & 255), base, p5 + 2, cnt);

fn chk_crl_res(s:ints, idx:int, exp_ok:int) -> ints =
  rec(s, idx, r(s, 4110) == exp_ok ? 1 : 0);

fn chk_crl(s:ints, idx:int, now_ts:int, exp_ok:int) -> ints =
  chk_crl_res(verify_crl(s, 2048, r(s, 4120), now_ts), idx, exp_ok);

// ---------------------------------------------------------------------------
// RFC 6960 OCSP Verifier
// ---------------------------------------------------------------------------
fn ocsp_fail(s:ints, err:int) -> ints = w(w(s, 4140, 0), 4141, err);

fn oid_eq(s:ints, a:int, b:int) -> int =
  (r(s, a) == r(s, b) && r(s, a+1) == r(s, b+1) && r(s, a+2) == r(s, b+2) &&
   r(s, a+3) == r(s, b+3) && r(s, a+4) == r(s, b+4) && r(s, a+5) == r(s, b+5) &&
   r(s, a+6) == r(s, b+6) && r(s, a+7) == r(s, b+7) && r(s, a+8) == r(s, b+8)) ? 1 : 0;

fn init_oids_all(s:ints) -> ints =
  put4(w(put4(w(put4(put4(s, 3300, 43, 6, 1, 5), 3304, 5, 7, 48, 1), 3308, 1), 3316, 96, 134, 72, 1), 3320, 101), 3321, 3, 4, 2, 1);

fn verify_ocsp_tail_d(s:ints) -> ints =
  r(s, 4167) != 1 ? ocsp_fail(s, 27) :
  w(w(w(s, 4140, 1), 4141, 0), 4142, r(s, 4191));

fn verify_ocsp_tail_c(s:ints, dig_off:int) -> ints =
  r(s, 4096) != 1 ? ocsp_fail(s, 26) :
  verify_ocsp_tail_d(bytes_eq_to(s, 3200, dig_off, 32, 4167));

fn verify_ocsp_tail_b(s:ints, dig_off:int, seq_end:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 3 || r(s, 4132) < 2 || r(s, 4133) != seq_end) ? ocsp_fail(s, 24) :
  (r(s, r(s, 4131)) & 255) != 0 ? ocsp_fail(s, 25) :
  verify_ocsp_tail_c(sha256_of_slice(s, r(s, 4185), r(s, 4186), 3200), dig_off);

fn verify_ocsp_tail_a(s:ints, seq_end:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 4 || r(s, 4132) != 32) ? ocsp_fail(s, 23) :
  verify_ocsp_tail_b(der_read_tlv(s, r(s, 4133), seq_end), r(s, 4131), seq_end);

fn verify_ocsp_times_c(s:ints, this_ts:int, tbs_end:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 2 || r(s, 4132) != 4 || r(s, 4133) != tbs_end) ? ocsp_fail(s, 18) :
  let next_ts = read_be32(s, r(s, 4131)) in
  next_ts < this_ts ? ocsp_fail(s, 19) :
  r(s, 4189) > next_ts ? ocsp_fail(s, 20) :
  r(s, 4183) + r(s, 4184) < this_ts ? ocsp_fail(s, 21) :
  r(s, 4183) - r(s, 4184) > next_ts ? ocsp_fail(s, 22) :
  verify_ocsp_tail_a(der_read_tlv(s, r(s, 4187), r(s, 4188)), r(s, 4188));

fn verify_ocsp_times_b(s:ints, tbs_end:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 2 || r(s, 4132) != 4) ? ocsp_fail(s, 17) :
  verify_ocsp_times_c(der_read_tlv(s, r(s, 4133), tbs_end), read_be32(s, r(s, 4131)), tbs_end);

fn verify_ocsp_cs(s:ints, tbs_end:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 10 || r(s, 4132) != 1) ? ocsp_fail(s, 15) :
  let cstat = r(s, r(s, 4131)) & 255 in
  cstat > 2 ? ocsp_fail(s, 16) :
  verify_ocsp_times_b(der_read_tlv(w(s, 4191, cstat), r(s, 4133), tbs_end), tbs_end);

fn verify_ocsp_ser(s:ints, tbs_end:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 2 || r(s, 4132) != 4) ? ocsp_fail(s, 13) :
  read_be32(s, r(s, 4131)) != r(s, 4182) ? ocsp_fail(s, 14) :
  verify_ocsp_cs(der_read_tlv(s, r(s, 4133), tbs_end), tbs_end);

fn verify_ocsp_key_eq(s:ints, tbs_end:int) -> ints =
  r(s, 4167) != 1 ? ocsp_fail(s, 12) :
  verify_ocsp_ser(der_read_tlv(s, r(s, 4133), tbs_end), tbs_end);

fn verify_ocsp_key(s:ints, tbs_end:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 4 || r(s, 4132) != 32) ? ocsp_fail(s, 11) :
  verify_ocsp_key_eq(bytes_eq_to(s, r(s, 4131), r(s, 4181), 32, 4167), tbs_end);

fn verify_ocsp_name_eq(s:ints, tbs_end:int) -> ints =
  r(s, 4167) != 1 ? ocsp_fail(s, 10) :
  verify_ocsp_key(der_read_tlv(s, r(s, 4133), tbs_end), tbs_end);

fn verify_ocsp_name(s:ints, tbs_end:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 4 || r(s, 4132) != 32) ? ocsp_fail(s, 9) :
  verify_ocsp_name_eq(bytes_eq_to(s, r(s, 4131), r(s, 4180), 32, 4167), tbs_end);

fn verify_ocsp_hashalg(s:ints, tbs_end:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 6 || r(s, 4132) != 9) ? ocsp_fail(s, 7) :
  oid_eq(s, r(s, 4131), 3316) != 1 ? ocsp_fail(s, 8) :
  verify_ocsp_name(der_read_tlv(s, r(s, 4133), tbs_end), tbs_end);

fn verify_ocsp_prod(s:ints, tbs_end:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 2 || r(s, 4132) != 4) ? ocsp_fail(s, 6) :
  verify_ocsp_hashalg(der_read_tlv(w(s, 4189, read_be32(s, r(s, 4131))), r(s, 4133), tbs_end), tbs_end);

fn verify_ocsp_tbs_b(s:ints, tbs_tlv_off:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 48) ? ocsp_fail(s, 5) :
  let tbs_off = r(s, 4131) in
  let tbs_end = r(s, 4131) + r(s, 4132) in
  let after_tbs = r(s, 4133) in
  let s1b = w(put4(s, 4185, tbs_tlv_off, after_tbs - tbs_tlv_off, after_tbs, r(s, 4188)), 4190, tbs_end) in
  verify_ocsp_prod(der_read_tlv(s1b, tbs_off, tbs_end), tbs_end);

fn verify_ocsp_type(s:ints, seq_end:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 6 || r(s, 4132) != 9) ? ocsp_fail(s, 3) :
  oid_eq(s, r(s, 4131), 3300) != 1 ? ocsp_fail(s, 4) :
  verify_ocsp_tbs_b(der_read_tlv(s, r(s, 4133), seq_end), r(s, 4133));

fn verify_ocsp_stat(s:ints, seq_end:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 10 || r(s, 4132) != 1 || r(s, r(s, 4131)) != 0) ? ocsp_fail(s, 2) :
  verify_ocsp_type(der_read_tlv(s, r(s, 4133), seq_end), seq_end);

fn verify_ocsp_hdr(s:ints, end_off:int) -> ints =
  (r(s, 4096) != 1 || r(s, 4130) != 48 || r(s, 4133) != end_off) ? ocsp_fail(s, 1) :
  let seq_off = r(s, 4131) in
  let seq_end = r(s, 4131) + r(s, 4132) in
  verify_ocsp_stat(der_read_tlv(w(s, 4188, seq_end), seq_off, seq_end), seq_end);

fn verify_ocsp(s:ints, off:int, total_len:int) -> ints =
  verify_ocsp_hdr(der_read_tlv(s, off, off + total_len), off + total_len);

fn ocsp_fx_defaults(s:ints) -> ints =
  put4(put4(put4(s, 4200, 0, 0, 0, 3072), 4204, 3104, 4242, 0, 1700000000), 4208, 1700000000, 1700001000, 0, 0);

fn build_ocsp_fx_body(s:ints) -> ints =
  let q0 = 2219 in
  let s1 = write_be32(w(w(s, q0, 2), q0 + 1, 4), q0 + 2, r(s, 4207)) in
  let s2 = copy_bytes(w(w(s1, q0 + 6, 6), q0 + 7, 9), 3316, q0 + 8, 9) in
  let s3 = r(s2, 4202) == 1 ? w(s2, q0 + 16, 2) : s2 in
  let s4 = copy_bytes(w(w(s3, q0 + 17, 4), q0 + 18, 32), r(s3, 4203), q0 + 19, 32) in
  let s5 = copy_bytes(w(w(s4, q0 + 51, 4), q0 + 52, 32), r(s4, 4204), q0 + 53, 32) in
  let s6 = write_be32(w(w(s5, q0 + 85, 2), q0 + 86, 4), q0 + 87, r(s5, 4205)) in
  let s7 = w(w(w(s6, q0 + 91, 10), q0 + 92, 1), q0 + 93, r(s6, 4206) & 255) in
  let s8 = write_be32(w(w(s7, q0 + 94, 2), q0 + 95, 4), q0 + 96, r(s7, 4208)) in
  write_be32(w(w(s8, q0 + 100, 2), q0 + 101, 4), q0 + 102, r(s8, 4209));

fn build_ocsp_fx(s:ints) -> ints =
  let s1 = put4(s, 2200, 48, 129, 163, 10) in
  let s2 = w(w(s1, 2204, 1), 2205, r(s1, 4200) & 255) in
  let s3 = copy_bytes(w(w(s2, 2206, 6), 2207, 9), 3300, 2208, 9) in
  let s4 = r(s3, 4201) == 1 ? w(s3, 2216, 2) : s3 in
  let s5 = build_ocsp_fx_body(w(w(s4, 2217, 48), 2218, 106)) in
  let s6 = sha256_of_slice(s5, 2217, 108, 3232) in
  let s7 = copy_bytes(w(w(s6, 2325, 4), 2326, 32), 3232, 2327, 32) in
  let s8 = put4(s7, 2359, 3, 5, r(s7, 4210) & 255, 170) in
  w(put4(s8, 2363, 187, 204, 221, 0), 4150, 166);

fn chk_ocsp_res(s:ints, idx:int, exp_ok:int, exp_cs:int) -> ints =
  rec(s, idx, (r(s, 4140) == exp_ok && (exp_ok == 0 || r(s, 4142) == exp_cs)) ? 1 : 0);

fn chk_ocsp(s:ints, idx:int, exp_ok:int, exp_cs:int) -> ints =
  chk_ocsp_res(verify_ocsp(s, 2200, r(s, 4150)), idx, exp_ok, exp_cs);

// ---------------------------------------------------------------------------
// Checks 1..38
// ---------------------------------------------------------------------------
fn run_crl_a(s:ints) -> ints =
  let s1 = chk_crl(build_crl_fixture(crl_set_entries(s, 100, 1700000100, 1, 200, 1700000200, 4), 1, 8, 1700000000, 1700001000, 2), 1, 1700000500, 1) in
  let s2 = chk_crl(build_crl_fixture(crl_set_entries(s1, 0, 0, 0, 0, 0, 0), 1, 8, 1700000000, 1700001000, 0), 2, 1700000500, 1) in
  let s3 = chk_crl(build_crl_fixture(crl_set_entries(s2, 55, 1700000000, 0, 0, 0, 0), 1, 6, 1700000000, 1700001000, 1), 3, 1700000000, 1) in
  let s4 = chk_crl(s3, 4, 1700001000, 1) in
  let s5 = chk_crl(build_crl_fixture(crl_set_entries(s4, 10, 1700000000, 1, 0, 0, 0), 0, 8, 1700000000, 1700001000, 1), 5, 1700000500, 0) in
  let s6 = chk_crl(build_crl_fixture(crl_set_entries(s5, 0, 0, 0, 0, 0, 0), 1, 0, 1700000000, 1700001000, 0), 6, 1700000500, 0) in
  chk_crl(build_crl_fixture(s6, 1, 8, 1700000000, 1700001000, 0), 7, 1700001001, 0);

fn run_crl_b_tail(s:ints) -> ints =
  let flen = r(s, 4120) in
  let s1 = chk_crl_res(verify_crl(w(s, 2048 + flen, 0), 2048, flen + 1, 1700000500), 13, 0) in
  chk_crl_res(verify_crl(w(w(s1, 2048, 48), 2049, 128), 2048, 16, 1700000500), 14, 0);

fn run_crl_b(s:ints) -> ints =
  let s1 = chk_crl(s, 8, 1699999999, 0) in
  let s2 = chk_crl(build_crl_fixture(s1, 1, 8, 1700001000, 1700000000, 0), 9, 1700000500, 0) in
  let s3 = chk_crl(build_crl_fixture(crl_set_entries(s2, 100, 1700000000, 1, 100, 1700000000, 2), 1, 8, 1700000000, 1700001000, 2), 10, 1700000500, 0) in
  let s4 = chk_crl(build_crl_fixture(crl_set_entries(s3, 200, 1700000000, 1, 100, 1700000000, 2), 1, 8, 1700000000, 1700001000, 2), 11, 1700000500, 0) in
  let s5 = chk_crl(build_crl_fixture(crl_set_entries(s4, 100, 1700000000, 11, 0, 0, 0), 1, 8, 1700000000, 1700001000, 1), 12, 1700000500, 0) in
  run_crl_b_tail(build_crl_fixture(s5, 1, 8, 1700000000, 1700001000, 0));

fn run_ocsp_a(s:ints) -> ints =
  let s0a = fill_seq(init_oids_all(s), 300, 12, 67, 3) in
  let s0b = sha256_of_slice(s0a, 300, 12, 3072) in
  let s0c = fill_seq(s0b, 320, 32, 17, 7) in
  let s0d = sha256_of_slice(s0c, 320, 32, 3104) in
  let s0 = w(put4(s0d, 4180, 3072, 3104, 4242, 1700000500), 4184, 300) in
  let s1 = chk_ocsp(build_ocsp_fx(ocsp_fx_defaults(s0)), 15, 1, 0) in
  let s2 = chk_ocsp(build_ocsp_fx(w(ocsp_fx_defaults(s1), 4206, 1)), 16, 1, 1) in
  let s3 = chk_ocsp(build_ocsp_fx(w(ocsp_fx_defaults(s2), 4206, 2)), 17, 1, 2) in
  let s4 = chk_ocsp(build_ocsp_fx(w(ocsp_fx_defaults(s3), 4200, 1)), 18, 0, 0) in
  let s5 = chk_ocsp(build_ocsp_fx(w(ocsp_fx_defaults(s4), 4200, 3)), 19, 0, 0) in
  let s6 = chk_ocsp(build_ocsp_fx(w(ocsp_fx_defaults(s5), 4200, 6)), 20, 0, 0) in
  chk_ocsp(build_ocsp_fx(w(ocsp_fx_defaults(s6), 4201, 1)), 21, 0, 0);

fn run_ocsp_b(s:ints) -> ints =
  let s1 = chk_ocsp(build_ocsp_fx(w(ocsp_fx_defaults(s), 4202, 1)), 22, 0, 0) in
  let s2 = chk_ocsp(build_ocsp_fx(w(ocsp_fx_defaults(s1), 4206, 3)), 23, 0, 0) in
  let s3 = build_ocsp_fx(ocsp_fx_defaults(s2)) in
  let s4 = chk_ocsp(w(s3, 4183, 1699999701), 24, 1, 0) in
  let s5 = chk_ocsp(w(s4, 4183, 1700001299), 25, 1, 0) in
  let s6 = chk_ocsp(w(s5, 4183, 1700001301), 26, 0, 0) in
  let s7 = chk_ocsp(w(s6, 4183, 1699999699), 27, 0, 0) in
  chk_ocsp(build_ocsp_fx(w(w(ocsp_fx_defaults(s7), 4207, 1700001010), 4183, 1700000500)), 28, 0, 0);

fn run_tamper_a(s:ints) -> ints =
  let s0 = flip_byte(copy_bytes(flip_byte(copy_bytes(s, 3072, 3136, 32), 3136), 3104, 3168, 32), 3199) in
  let s1 = chk_ocsp(build_ocsp_fx(w(ocsp_fx_defaults(s0), 4203, 3136)), 29, 0, 0) in
  let s2 = chk_ocsp(build_ocsp_fx(w(ocsp_fx_defaults(s1), 4204, 3168)), 30, 0, 0) in
  let s3 = build_ocsp_fx(ocsp_fx_defaults(s2)) in
  let s4 = chk_ocsp(w(s3, 4182, 4243), 31, 0, 0) in
  let s5 = chk_ocsp(flip_byte(w(s4, 4182, 4242), 2240), 32, 0, 0) in
  chk_ocsp(build_ocsp_fx(w(ocsp_fx_defaults(s5), 4210, 3)), 33, 0, 0);

fn run_tamper_b_34(s:ints) -> ints =
  let olen = r(s, 4150) in
  chk_ocsp_res(verify_ocsp(w(s, 2200 + olen, 0), 2200, olen + 1), 34, 0, 0);

fn run_tamper_b_38(s:ints, crl_ok:int) -> ints =
  rec(s, 38, (crl_ok == 1 && r(s, 4140) == 1 && r(s, 4142) == 0) ? 1 : 0);

fn run_tamper_b_38_prep(s:ints) -> ints =
  let crl_ok = r(s, 4110) in
  run_tamper_b_38(verify_ocsp(build_ocsp_fx(ocsp_fx_defaults(s)), 2200, 166), crl_ok);

fn run_tamper_b(s:ints) -> ints =
  let s1 = run_tamper_b_34(build_ocsp_fx(ocsp_fx_defaults(s))) in
  let s2 = rec_tlv_fail(der_read_tlv(w(w(w(s1, 2500, 48), 2501, 129), 2502, 50), 2500, 2560), 35) in
  let s3 = chk_crl(build_crl_fixture(crl_set_entries(s2, 77, 1700001001, 1, 0, 0, 0), 1, 8, 1700000000, 1700001000, 1), 36, 1700000500, 0) in
  let s4 = chk_crl(build_crl_fixture(crl_set_entries(s3, 0, 1700000000, 1, 0, 0, 0), 1, 8, 1700000000, 1700001000, 1), 37, 1700000500, 0) in
  run_tamper_b_38_prep(verify_crl(build_crl_fixture(crl_set_entries(s4, 111, 1700000010, 1, 0, 0, 0), 1, 8, 1700000000, 1700001000, 1), 2048, 41, 1700000500));

fn finalize(s:ints) -> ints =
  let overall = (r(s, 7937) == 38 && r(s, 7938) == 38) ? 1 : 0 in
  w(w(s, 7936, overall), 7943, 1330594640); // 0x4F4F4350 ("OOCP")

fn main(s:ints) -> ints =
  let s0 = w(put4(s, 7936, 0, 0, 0, 0), 7940, 1) in
  let s1 = w(w(s0, 7941, 1), 7942, 1) in
  finalize(run_tamper_b(run_tamper_a(run_ocsp_b(run_ocsp_a(run_crl_b(run_crl_a(s1)))))));
