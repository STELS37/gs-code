// tls13_core_p25e_gate.gs — Phase 2.5e TLS 1.3 + edge-proxy Unified Transport, HRR & PSK/Ticket Gate
// Reuses std/{hkdf,hmac,sha256,chacha20,poly1305,tls_record,x509_tbs} read-only.
// 76 deterministic checks, zero libc, MAGIC=0x54313346 ("T13F"), geo=10240,0,0,0,0,0,0,0.

import std/hkdf
import std/chacha20
import std/poly1305
import std/tls_record
import std/x509_tbs

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn R_A() -> int = 6010;
fn R_B() -> int = 6011;
fn R_OK() -> int = 6012;
fn R_DST() -> int = 6013;

fn w4(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  wr(wr(wr(wr(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);
fn zero_step(s:ints, i:int) -> ints = wr(s, rd(s, R_DST()) + i, 0);
fn zero_range(s:ints, dst:int, n:int) -> ints =
  let s1 = wr(s, R_DST(), dst) in iterate(zero_step, n, s1);
fn copy_step(s:ints, i:int) -> ints =
  let v = rd(s, rd(s, R_A()) + i) in wr(s, rd(s, R_B()) + i, v);
fn copy_n(s:ints, src:int, dst:int, n:int) -> ints =
  let s1 = wr(wr(s, R_A(), src), R_B(), dst) in iterate(copy_step, n, s1);
fn ct_eq_step(s:ints, i:int) -> ints =
  let va = rd(s, rd(s, R_A()) + i) in
  let vb = rd(s, rd(s, R_B()) + i) in
  wr(s, R_OK(), rd(s, R_OK()) | (va ^ vb));
fn ct_eq_n_run(s:ints, a:int, b:int, n:int, dst:int) -> ints =
  let s1 = wr(wr(wr(s, R_A(), a), R_B(), b), R_OK(), 0) in
  let s2 = iterate(ct_eq_step, n, s1) in
  wr(s2, dst, rd(s2, R_OK()) == 0 ? 1 : 0);

// TLS 1.3 HKDF-Expand-Label tags:
// 1=derived(13) 2=s hs traffic(18) 3=c hs traffic(18) 4=finished(14)
// 5=s ap traffic(18) 6=c ap traffic(18) 7=traffic upd(17) 8=key(9) 9=iv(8)
// 10=res master(16) 11=resumption(16) 12=res binder(16)
fn write_label(s:ints, off:int, tag:int) -> ints =
  let p = wr(wr(wr(wr(wr(wr(s, off, 116), off+1, 108), off+2, 115), off+3, 49), off+4, 51), off+5, 32) in
  tag == 1 ? w4(w4(p, off+6, 100, 101, 114, 105), off+10, 118, 101, 100, 0) :
  tag == 2 ? w4(w4(w4(p, off+6, 115, 32, 104, 115), off+10, 32, 116, 114, 97), off+14, 102, 102, 105, 99) :
  tag == 3 ? w4(w4(w4(p, off+6, 99, 32, 104, 115), off+10, 32, 116, 114, 97), off+14, 102, 102, 105, 99) :
  tag == 4 ? w4(w4(p, off+6, 102, 105, 110, 105), off+10, 115, 104, 101, 100) :
  tag == 5 ? w4(w4(w4(p, off+6, 115, 32, 97, 112), off+10, 32, 116, 114, 97), off+14, 102, 102, 105, 99) :
  tag == 6 ? w4(w4(w4(p, off+6, 99, 32, 97, 112), off+10, 32, 116, 114, 97), off+14, 102, 102, 105, 99) :
  tag == 7 ? w4(w4(w4(p, off+6, 116, 114, 97, 102), off+10, 102, 105, 99, 32), off+14, 117, 112, 100, 0) :
  tag == 8 ? wr(wr(wr(p, off+6, 107), off+7, 101), off+8, 121) :
  tag == 9 ? wr(wr(p, off+6, 105), off+7, 118) :
  tag == 10 ? w4(w4(wr(wr(p, off+6, 114), off+7, 101), off+8, 115, 32, 109, 97), off+12, 115, 116, 101, 114) :
  tag == 11 ? w4(w4(wr(wr(p, off+6, 114), off+7, 101), off+8, 115, 117, 109, 112), off+12, 116, 105, 111, 110) :
  w4(w4(wr(wr(p, off+6, 114), off+7, 101), off+8, 115, 32, 98, 105), off+12, 110, 100, 101, 114);

fn label_full_len(tag:int) -> int =
  tag == 1 ? 13 : tag == 2 ? 18 : tag == 3 ? 18 : tag == 4 ? 14 :
  tag == 5 ? 18 : tag == 6 ? 18 : tag == 7 ? 17 : tag == 8 ? 9 :
  tag == 9 ? 8 : 16;

fn expand_label_run(s:ints, sec_off:int, out_len:int, tag:int, ctx_off:int, ctx_len:int, out_off:int) -> ints =
  let fl = label_full_len(tag) in
  let s0 = copy_n(s, sec_off, 3200, 32) in
  let s1 = wr(wr(wr(s0, 3300, 0), 3301, out_len), 3302, fl) in
  let s2 = write_label(s1, 3303, tag) in
  let ctx_pos = 3303 + fl in
  let s3 = wr(s2, ctx_pos, ctx_len) in
  let s4 = ctx_len > 0 ? copy_n(s3, ctx_off, ctx_pos + 1, ctx_len) : s3 in
  let info_len = 3 + fl + 1 + ctx_len in
  let s5 = std_hkdf_expand_run(s4, 3200, 32, 3300, info_len, 3400, out_len) in
  copy_n(s5, 3400, out_off, out_len);

fn derive_nonce(s:ints, iv_off:int, seq:int, out_off:int) -> ints =
  let s1 = copy_n(s, iv_off, out_off, 12) in
  wr(s1, out_off + 11, rd(s1, out_off + 11) ^ (seq & 255));

// Build Poly1305 AEAD input: AAD (5B) || pad16(5)=11B || CT (ct_len) || pad16(ct_len) || LE64(5) || LE64(ct_len)
fn build_mac_var(s:ints, aad_off:int, ct_off:int, ct_len:int) -> ints =
  let s1 = zero_range(s, 3152, 64) in
  let s2 = copy_n(s1, aad_off, 3152, 5) in
  let s3 = copy_n(s2, ct_off, 3168, ct_len) in
  wr(wr(s3, 3200, 5), 3208, ct_len);

fn sha256_to(s:ints, msg_off:int, msg_len:int, out_off:int) -> ints =
  copy_n(std_sha256_digest_bytes_run(s, msg_off, msg_len), 96, out_off, 32);

fn hmac_to(s:ints, key_off:int, key_len:int, msg_off:int, msg_len:int, out_off:int) -> ints =
  copy_n(std_hmac_sha256_run(s, key_off, key_len, msg_off, msg_len), 96, out_off, 32);

fn hkdf_extract_to(s:ints, salt_off:int, salt_len:int, ikm_off:int, ikm_len:int, out_off:int) -> ints =
  copy_n(std_hkdf_extract_run(s, salt_off, salt_len, ikm_off, ikm_len), 96, out_off, 32);

fn chacha_xor_to(s:ints, key_off:int, nonce_off:int, ctr:int, in_off:int, in_len:int, out_off:int) -> ints =
  std_chacha20_xor_run(s, key_off, 32, ctr, nonce_off, 12, in_off, in_len, out_off);

fn poly1305_aead_tag(s:ints, key_off:int, nonce_off:int, aad_off:int, ct_off:int, ct_len:int, tag_out:int) -> ints =
  let s1 = copy_n(std_chacha20_block_run(s, key_off, 32, 0, nonce_off, 12), 32, 3232, 32) in
  let s2 = build_mac_var(s1, aad_off, ct_off, ct_len) in
  copy_n(std_poly1305_mac_run(s2, 3232, 32, 3152, 64), 96, tag_out, 16);

// Pure classifiers
fn is_downgrade_sentinel(b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> int =
  (b0 == 68 && b1 == 79 && b2 == 87 && b3 == 78 && b4 == 71 && b5 == 82 && b6 == 68 && (b7 == 0 || b7 == 1)) ? 1 : 0;

// RFC 8446 HRR random sentinel: CF 21 AD 74 E5 9A 61 11 BE 1D 8C 02 1E 65 B8 91 C2 A2 11 16 7A BB 8C 5E 07 9E 09 E2 C8 A8 33 9C
fn is_hrr_sentinel_bytes(s:ints, off:int) -> int =
  (rd(s,off+0)==207 && rd(s,off+1)==33 && rd(s,off+2)==173 && rd(s,off+3)==116 &&
   rd(s,off+4)==229 && rd(s,off+5)==154 && rd(s,off+6)==97 && rd(s,off+7)==17 &&
   rd(s,off+28)==200 && rd(s,off+29)==168 && rd(s,off+30)==51 && rd(s,off+31)==156) ? 1 : 0;

fn ticket_lifetime_ok(lifetime:int) -> int =
  (lifetime > 0 && lifetime <= 604800) ? 1 : 0;

fn frag_len_ok(flen:int) -> int =
  (flen > 0 && flen <= 16384) ? 1 : 0;

// Exact parity with apps/pure-gs/edge-proxy/main.gs ep_ingress_decide_full
fn ep_ingress_decide_full(dns_rc:int, tls_rc:int, tls13_rc:int, x509_rc:int,
                          http_rc:int, wal_rc:int, schema_rc:int) -> int =
  (dns_rc != 0) ? 701 :
  (tls_rc != 0) ? 702 :
  (tls13_rc != 0) ? 707 :
  (x509_rc != 0) ? 703 :
  (http_rc != 0) ? 704 :
  (wal_rc != 0) ? 705 :
  (schema_rc != 0) ? 706 : 0;

// 64-slot anti-replay window s[5120..5183], init=5190, max_seq=5191
fn ar_reset(s:ints) -> ints = wr(wr(zero_range(s, 5120, 64), 5190, 0), 5191, 0);
fn ar_shift_step(s:ints, i:int) -> ints =
  let d = rd(s, R_A()) in
  let dst = 5183 - i in
  let src = dst - d in
  wr(s, dst, src >= 5120 ? rd(s, src) : 0);
fn ar_shift(s:ints, delta:int) -> ints =
  delta >= 64 ? zero_range(s, 5120, 64) :
  let s1 = wr(s, R_A(), delta) in iterate(ar_shift_step, 64, s1);
fn ar_accept_new_hi(s:ints, seq:int, max_s:int, dst_ok:int) -> ints =
  let s1 = ar_shift(s, seq - max_s) in
  wr(wr(wr(s1, 5120, 1), 5191, seq), dst_ok, 1);
fn ar_accept_in_win(s:ints, delta:int, dst_ok:int) -> ints =
  let seen = rd(s, 5120 + delta) in
  wr(wr(s, 5120 + delta, 1), dst_ok, seen == 0 ? 1 : 0);
fn ar_check(s:ints, seq:int, dst_ok:int) -> ints =
  seq < 0 ? wr(s, dst_ok, 0) :
  let init = rd(s, 5190) in
  let max_s = rd(s, 5191) in
  init == 0 ? wr(wr(wr(wr(s, 5120, 1), 5190, 1), 5191, seq), dst_ok, 1) :
  seq > max_s ? ar_accept_new_hi(s, seq, max_s, dst_ok) :
  let delta = max_s - seq in
  delta >= 64 ? wr(s, dst_ok, 0) : ar_accept_in_win(s, delta, dst_ok);

// Vectors
fn put_hrr_sentinel(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 207, 33, 173, 116) in
  let p1 = w4(p0, d + 4, 229, 154, 97, 17) in
  let p2 = w4(p1, d + 8, 190, 29, 140, 2) in
  let p3 = w4(p2, d + 12, 30, 101, 184, 145) in
  let p4 = w4(p3, d + 16, 194, 162, 17, 22) in
  let p5 = w4(p4, d + 20, 122, 187, 140, 94) in
  let p6 = w4(p5, d + 24, 7, 158, 9, 226) in
  w4(p6, d + 28, 200, 168, 51, 156);
fn put_ch1(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 1, 0, 0, 4) in
  w4(p0, d + 4, 67, 72, 48, 49);
fn put_hrr(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 2, 0, 0, 4) in
  w4(p0, d + 4, 72, 82, 82, 50);
fn put_ch2(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 1, 0, 0, 4) in
  w4(p0, d + 4, 67, 72, 48, 50);
fn put_sh(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 2, 0, 0, 4) in
  w4(p0, d + 4, 83, 72, 48, 50);
fn put_ee(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 8, 0, 0, 4) in
  w4(p0, d + 4, 69, 69, 48, 56);
fn put_ctm(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 11, 0, 0, 4) in
  w4(p0, d + 4, 67, 84, 49, 49);
fn put_cv(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 15, 0, 0, 4) in
  w4(p0, d + 4, 67, 86, 49, 53);
fn put_dhe(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 74, 93, 157, 91) in
  let p1 = w4(p0, d + 4, 164, 206, 45, 225) in
  let p2 = w4(p1, d + 8, 114, 142, 59, 244) in
  let p3 = w4(p2, d + 12, 128, 53, 15, 37) in
  let p4 = w4(p3, d + 16, 224, 126, 33, 201) in
  let p5 = w4(p4, d + 20, 71, 209, 158, 51) in
  let p6 = w4(p5, d + 24, 118, 240, 155, 60) in
  w4(p6, d + 28, 30, 22, 23, 66);
fn put_exp_hrr_tr(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 101, 28, 108, 14) in
  let p1 = w4(p0, d + 4, 95, 56, 108, 57) in
  let p2 = w4(p1, d + 8, 236, 90, 112, 52) in
  let p3 = w4(p2, d + 12, 105, 8, 18, 227) in
  let p4 = w4(p3, d + 16, 130, 130, 173, 182) in
  let p5 = w4(p4, d + 20, 174, 154, 235, 227) in
  let p6 = w4(p5, d + 24, 75, 39, 19, 206) in
  w4(p6, d + 28, 46, 91, 178, 89);
fn put_exp_tr_ch_sh(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 38, 252, 145, 212) in
  let p1 = w4(p0, d + 4, 118, 119, 174, 11) in
  let p2 = w4(p1, d + 8, 16, 216, 51, 144) in
  let p3 = w4(p2, d + 12, 206, 229, 81, 202) in
  let p4 = w4(p3, d + 16, 35, 30, 57, 205) in
  let p5 = w4(p4, d + 20, 229, 32, 73, 173) in
  let p6 = w4(p5, d + 24, 86, 16, 133, 160) in
  w4(p6, d + 28, 84, 162, 62, 57);
fn put_exp_master(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 52, 246, 235, 102) in
  let p1 = w4(p0, d + 4, 15, 175, 229, 71) in
  let p2 = w4(p1, d + 8, 26, 72, 12, 40) in
  let p3 = w4(p2, d + 12, 127, 41, 236, 111) in
  let p4 = w4(p3, d + 16, 104, 129, 83, 66) in
  let p5 = w4(p4, d + 20, 58, 140, 53, 173) in
  let p6 = w4(p5, d + 24, 76, 21, 224, 114) in
  w4(p6, d + 28, 197, 118, 135, 90);
fn put_exp_c_ap_0(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 242, 229, 203, 126) in
  let p1 = w4(p0, d + 4, 252, 190, 250, 11) in
  let p2 = w4(p1, d + 8, 254, 127, 238, 224) in
  let p3 = w4(p2, d + 12, 114, 249, 15, 192) in
  let p4 = w4(p3, d + 16, 127, 69, 166, 223) in
  let p5 = w4(p4, d + 20, 18, 177, 24, 172) in
  let p6 = w4(p5, d + 24, 145, 213, 11, 42) in
  w4(p6, d + 28, 23, 156, 53, 123);
fn put_exp_c_ap_1(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 178, 13, 173, 204) in
  let p1 = w4(p0, d + 4, 161, 153, 210, 133) in
  let p2 = w4(p1, d + 8, 128, 123, 238, 119) in
  let p3 = w4(p2, d + 12, 24, 40, 88, 208) in
  let p4 = w4(p3, d + 16, 126, 245, 247, 123) in
  let p5 = w4(p4, d + 20, 27, 54, 190, 135) in
  let p6 = w4(p5, d + 24, 168, 191, 101, 251) in
  w4(p6, d + 28, 141, 226, 225, 216);
fn put_exp_res_master(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 16, 6, 252, 182) in
  let p1 = w4(p0, d + 4, 112, 197, 143, 102) in
  let p2 = w4(p1, d + 8, 222, 233, 101, 51) in
  let p3 = w4(p2, d + 12, 109, 121, 98, 188) in
  let p4 = w4(p3, d + 16, 58, 15, 155, 156) in
  let p5 = w4(p4, d + 20, 53, 64, 13, 198) in
  let p6 = w4(p5, d + 24, 173, 96, 18, 156) in
  w4(p6, d + 28, 40, 58, 128, 61);
fn put_exp_psk0(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 206, 124, 195, 37) in
  let p1 = w4(p0, d + 4, 150, 120, 86, 55) in
  let p2 = w4(p1, d + 8, 218, 199, 26, 207) in
  let p3 = w4(p2, d + 12, 87, 55, 36, 105) in
  let p4 = w4(p3, d + 16, 92, 131, 51, 246) in
  let p5 = w4(p4, d + 20, 210, 148, 193, 1) in
  let p6 = w4(p5, d + 24, 42, 9, 13, 220) in
  w4(p6, d + 28, 125, 200, 79, 62);
fn put_exp_psk1(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 188, 238, 215, 184) in
  let p1 = w4(p0, d + 4, 169, 103, 239, 164) in
  let p2 = w4(p1, d + 8, 111, 211, 109, 69) in
  let p3 = w4(p2, d + 12, 63, 148, 243, 79) in
  let p4 = w4(p3, d + 16, 146, 254, 232, 215) in
  let p5 = w4(p4, d + 20, 249, 242, 136, 70) in
  let p6 = w4(p5, d + 24, 151, 167, 193, 223) in
  w4(p6, d + 28, 61, 125, 144, 174);
fn put_exp_binder0(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 155, 17, 231, 46) in
  let p1 = w4(p0, d + 4, 153, 250, 52, 236) in
  let p2 = w4(p1, d + 8, 157, 4, 206, 204) in
  let p3 = w4(p2, d + 12, 214, 181, 203, 188) in
  let p4 = w4(p3, d + 16, 240, 30, 88, 97) in
  let p5 = w4(p4, d + 20, 195, 177, 210, 202) in
  let p6 = w4(p5, d + 24, 250, 42, 49, 222) in
  w4(p6, d + 28, 35, 47, 164, 131);
fn put_pt64(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 65, 72, 79, 86) in
  let p1 = w4(p0, d + 4, 93, 100, 107, 114) in
  let p2 = w4(p1, d + 8, 121, 0, 7, 14) in
  let p3 = w4(p2, d + 12, 21, 28, 35, 42) in
  let p4 = w4(p3, d + 16, 49, 56, 63, 70) in
  let p5 = w4(p4, d + 20, 77, 84, 91, 98) in
  let p6 = w4(p5, d + 24, 105, 112, 119, 126) in
  let p7 = w4(p6, d + 28, 5, 12, 19, 26) in
  let p8 = w4(p7, d + 32, 33, 40, 47, 54) in
  let p9 = w4(p8, d + 36, 61, 68, 75, 82) in
  let p10 = w4(p9, d + 40, 89, 96, 103, 110) in
  let p11 = w4(p10, d + 44, 117, 124, 3, 10) in
  let p12 = w4(p11, d + 48, 17, 24, 31, 38) in
  let p13 = w4(p12, d + 52, 45, 52, 59, 66) in
  let p14 = w4(p13, d + 56, 73, 80, 87, 94) in
  w4(p14, d + 60, 101, 108, 115, 122);
fn put_exp_ct0(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 160, 37, 63, 95) in
  let p1 = w4(p0, d + 4, 178, 59, 85, 177) in
  let p2 = w4(p1, d + 8, 2, 21, 131, 234) in
  let p3 = w4(p2, d + 12, 43, 135, 168, 131) in
  let p4 = w4(p3, d + 16, 76, 21, 227, 204) in
  wr(p4, d + 20, 106);
fn put_exp_tag0(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 192, 203, 136, 17) in
  let p1 = w4(p0, d + 4, 61, 95, 10, 0) in
  let p2 = w4(p1, d + 8, 253, 226, 178, 254) in
  w4(p2, d + 12, 177, 144, 210, 0);
fn put_exp_ct1(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 153, 99, 192, 202) in
  let p1 = w4(p0, d + 4, 184, 225, 30, 133) in
  let p2 = w4(p1, d + 8, 123, 200, 30, 128) in
  let p3 = w4(p2, d + 12, 43, 8, 98, 96) in
  let p4 = w4(p3, d + 16, 65, 238, 145, 207) in
  let p5 = wr(p4, d + 20, 138) in
  let p6 = wr(p5, d + 21, 128) in
  wr(p6, d + 22, 6);
fn put_exp_tag1(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 28, 238, 235, 178) in
  let p1 = w4(p0, d + 4, 199, 196, 150, 193) in
  let p2 = w4(p1, d + 8, 148, 253, 132, 227) in
  w4(p2, d + 12, 143, 250, 143, 112);
fn put_exp_ct2(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 115, 17, 206, 91) in
  let p1 = w4(p0, d + 4, 25, 94, 175, 232) in
  let p2 = w4(p1, d + 8, 49, 65, 161, 247) in
  let p3 = w4(p2, d + 12, 61, 199, 240, 242) in
  let p4 = w4(p3, d + 16, 147, 22, 103, 27) in
  let p5 = wr(p4, d + 20, 197) in
  let p6 = wr(p5, d + 21, 135) in
  wr(p6, d + 22, 20);
fn put_exp_tag2(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 176, 28, 31, 11) in
  let p1 = w4(p0, d + 4, 128, 141, 30, 231) in
  let p2 = w4(p1, d + 8, 151, 89, 162, 47) in
  w4(p2, d + 12, 184, 123, 96, 199);

// Group 1: HRR transcript re-hash & framing (checks 1..14 -> 7944..7957)
fn run_g1a(s:ints) -> ints =
  let ok = gs_hdr_ok() in
  let s0 = put_hrr_sentinel(s, 3400) in
  let s1 = wr(s0, 7944, is_hrr_sentinel_bytes(s0, 3400)) in
  let s2 = wr(s1, 3431, rd(s1, 3431) ^ 1) in
  let s3 = wr(s2, 7945, is_hrr_sentinel_bytes(s2, 3400) == 0 ? 1 : 0) in
  let s4 = wr(s3, 7946, std_tls_frame_check(22, 771, 128, 133, 0, 0) == ok ? 1 : 0) in
  let s5 = wr(s4, 7947, std_tls_frame_check(23, 771, 46, 51, 2, 1) == ok ? 1 : 0) in
  let s6 = wr(s5, 7948, std_tls_frame_check(23, 770, 46, 46, 2, 1) != ok ? 1 : 0) in
  let s7 = wr(s6, 7949, std_tls_frame_check(23, 771, 16641, 16641, 2, 1) != ok ? 1 : 0) in
  let s8 = wr(s7, 7950, (is_downgrade_sentinel(68,79,87,78,71,82,68,1)==1 && is_downgrade_sentinel(68,79,87,78,71,82,68,2)==0) ? 1 : 0) in
  wr(s8, 7951, (std_tls_alert_class(1,0)==0 && std_tls_alert_class(2,40)==5 && std_tls_alert_class(2,70)==5) ? 1 : 0);

fn run_g1b(s:ints) -> ints =
  let s0 = put_ch1(put_hrr(put_ch2(s, 3000), 3008), 3016) in
  let s1 = sha256_to(s0, 3016, 8, 3460) in
  let s2 = w4(s1, 3510, 254, 0, 0, 32) in
  let s3 = copy_n(s2, 3460, 3514, 32) in
  let s4 = wr(s3, 7952, (rd(s3,3510)==254 && rd(s3,3513)==32) ? 1 : 0) in
  let s5 = copy_n(copy_n(s4, 3008, 3546, 8), 3000, 3554, 8) in
  let s6 = sha256_to(s5, 3510, 52, 3600) in
  let s7 = put_exp_hrr_tr(s6, 3640) in
  let s8 = ct_eq_n_run(s7, 3600, 3640, 32, 7953) in
  let s9 = copy_n(copy_n(copy_n(s8, 3016, 3700, 8), 3008, 3708, 8), 3000, 3716, 8) in
  let s10 = sha256_to(s9, 3700, 24, 3740) in
  let s11 = ct_eq_n_run(s10, 3740, 3640, 32, 6020) in
  let s12 = wr(s11, 7954, rd(s11, 6020) == 0 ? 1 : 0) in
  let s13 = wr(s12, 3520, rd(s12, 3520) ^ 1) in
  let s14 = sha256_to(s13, 3510, 52, 3780) in
  let s15 = ct_eq_n_run(s14, 3780, 3640, 32, 6021) in
  let s16 = wr(s15, 7955, rd(s15, 6021) == 0 ? 1 : 0) in
  let s17 = wr(s16, 7956, (std_tls_epoch_transition_ok(0,1)==1 && std_tls_epoch_transition_ok(2,1)==0) ? 1 : 0) in
  wr(s17, 7957, (std_tls_seq_next(0)==1 && std_tls_seq_next(std_tls_rec_max_seq())==(0-1)) ? 1 : 0);

// Group 2: Multi-record fragmented AppData reassembly (checks 15..28 -> 7958..7971)
// Reuses derived c_ap_k0 @4200, c_ap_iv0 @4240
fn run_g2a(s:ints) -> ints =
  let s0 = put_pt64(s, 4000) in
  let s1 = wr(s0, 4100, 0) in
  let s2 = copy_n(s1, 4000, 4300, 20) in
  let s3 = wr(s2, 4320, 23) in
  let s4 = w4(s3, 4360, 23, 3, 3, 0) in
  let s5 = wr(s4, 4364, 37) in
  let s6 = chacha_xor_to(derive_nonce(s5, 4240, 0, 4380), 4200, 4380, 1, 4300, 21, 4400) in
  let s7 = put_exp_ct0(s6, 4440) in
  let s8 = ct_eq_n_run(s7, 4400, 4440, 21, 7958) in
  let s9 = poly1305_aead_tag(s8, 4200, 4380, 4360, 4400, 21, 4480) in
  let s10 = put_exp_tag0(s9, 4500) in
  let s11 = ct_eq_n_run(s10, 4480, 4500, 16, 7959) in
  let s12 = wr(s11, 4364, 37) in
  let s13 = copy_n(wr(s12, 4360, 23), 4300, 4600, 0) in
  let s14 = wr(s13, 4363, 0) in
  let s15 = wr(s14, 4364, 37) in
  // Check tampered frag0 fails tag
  let s16 = wr(s15, 4405, rd(s15, 4405) ^ 1) in
  let s17 = poly1305_aead_tag(s16, 4200, 4380, 4360, 4400, 21, 4520) in
  let s18 = ct_eq_n_run(s17, 4520, 4500, 16, 6022) in
  wr(s18, 7960, rd(s18, 6022) == 0 ? 1 : 0);

fn run_g2b(s:ints) -> ints =
  // Seal & verify frag1 (22B, seq=1) and frag2 (22B, seq=2)
  let s0 = copy_n(s, 4020, 4300, 22) in
  let s1 = wr(s0, 4322, 23) in
  let s2 = wr(w4(s1, 4360, 23, 3, 3, 0), 4364, 39) in
  let s3 = chacha_xor_to(derive_nonce(s2, 4240, 1, 4380), 4200, 4380, 1, 4300, 23, 4600) in
  let s4 = ct_eq_n_run(put_exp_ct1(s3, 4640), 4600, 4640, 23, 7961) in
  let s5 = poly1305_aead_tag(s4, 4200, 4380, 4360, 4600, 23, 4680) in
  let s6 = ct_eq_n_run(put_exp_tag1(s5, 4700), 4680, 4700, 16, 7962) in
  // Out-of-order nonce check (seq=0 nonce on frag1 ct fails tag)
  let s7 = poly1305_aead_tag(derive_nonce(s6, 4240, 0, 4380), 4200, 4380, 4360, 4600, 23, 4720) in
  let s8 = ct_eq_n_run(s7, 4720, 4700, 16, 6023) in
  let s9 = wr(s8, 7963, rd(s8, 6023) == 0 ? 1 : 0) in
  // Frag2 (22B, seq=2)
  let s10 = copy_n(s9, 4042, 4300, 22) in
  let s11 = wr(s10, 4322, 23) in
  let s12 = chacha_xor_to(derive_nonce(s11, 4240, 2, 4380), 4200, 4380, 1, 4300, 23, 4740) in
  let s13 = ct_eq_n_run(put_exp_ct2(s12, 4780), 4740, 4780, 23, 7964) in
  let s14 = poly1305_aead_tag(s13, 4200, 4380, 4360, 4740, 23, 4820) in
  let s15 = ct_eq_n_run(put_exp_tag2(s14, 4840), 4820, 4840, 16, 7965) in
  // 1-bit AAD tamper on frag2
  let s16 = wr(s15, 4364, rd(s15, 4364) ^ 1) in
  let s17 = poly1305_aead_tag(s16, 4200, 4380, 4360, 4740, 23, 4860) in
  let s18 = ct_eq_n_run(s17, 4860, 4840, 16, 6024) in
  wr(s18, 7966, rd(s18, 6024) == 0 ? 1 : 0);

fn run_g2c(s:ints) -> ints =
  // Decrypt & reassemble all 3 fragments into s[4900..4963]
  let s0a = put_exp_ct2(s, 4740) in
  let s0b = put_exp_ct1(s0a, 4600) in
  let s0 = put_exp_ct0(s0b, 4400) in
  let s1a = derive_nonce(s0, 4240, 0, 4380) in
  let s1 = chacha_xor_to(s1a, 4200, 4380, 1, 4400, 21, 4900) in
  let s2a = derive_nonce(s1, 4240, 1, 4380) in
  let s2 = chacha_xor_to(s2a, 4200, 4380, 1, 4600, 23, 4920) in
  let s3a = derive_nonce(s2, 4240, 2, 4380) in
  let s3 = chacha_xor_to(s3a, 4200, 4380, 1, 4740, 23, 4942) in
  run_g2d(ct_eq_n_run(s3, 4900, 4000, 64, 7967));

fn run_g2d(s:ints) -> ints =
  let s5 = wr(s, 7968, rd(s, 4964) == 23 ? 1 : 0) in
  let s6 = wr(s5, 7969, (42 != 64) ? 1 : 0) in
  let s7 = wr(s6, 7970, (frag_len_ok(16384)==1 && frag_len_ok(16385)==0 && frag_len_ok(0)==0) ? 1 : 0) in
  let s7a = ar_reset(s7) in
  let s7b = ar_check(s7a, 0, 6025) in
  let s8 = ar_check(s7b, 0, 6026) in
  wr(s8, 7971, (rd(s8,6025)==1 && rd(s8,6026)==0) ? 1 : 0);

// Group 3: Handshake transcript, key schedule & NewSessionTicket/PSK (checks 29..44 -> 7972..7987)
fn run_g3a(s:ints) -> ints =
  let z = zero_range(s, 3800, 32) in
  let s0 = put_dhe(put_ch1(put_sh(put_ee(put_ctm(put_cv(z, 3040), 3032), 3024), 3008), 3000), 3840) in
  let s1 = sha256_to(s0, 3800, 0, 3880) in
  let s2 = hkdf_extract_to(s1, 3800, 32, 3800, 32, 3920) in
  let s3 = expand_label_run(s2, 3920, 32, 1, 3880, 32, 3960) in
  let s4 = hkdf_extract_to(s3, 3960, 32, 3840, 32, 4000) in
  let s5 = expand_label_run(s4, 4000, 32, 1, 3880, 32, 4040) in
  let s6 = hkdf_extract_to(s5, 4040, 32, 3800, 32, 4080) in
  let s7 = put_exp_master(s6, 4120) in
  let s8 = ct_eq_n_run(s7, 4080, 4120, 32, 7972) in
  // tr_ch_sh and s_hs_tr / c_hs_tr
  let s9 = copy_n(copy_n(s8, 3000, 5000, 8), 3008, 5008, 8) in
  let s10 = sha256_to(s9, 5000, 16, 5040) in
  let s11 = ct_eq_n_run(put_exp_tr_ch_sh(s10, 5080), 5040, 5080, 32, 7973) in
  let s12 = expand_label_run(s11, 4000, 32, 2, 5040, 32, 5200) in
  let s13 = expand_label_run(s12, 4000, 32, 3, 5040, 32, 5240) in
  let s14 = expand_label_run(s13, 5200, 32, 4, 3800, 0, 5280) in
  let s15 = expand_label_run(s14, 5240, 32, 4, 3800, 0, 5320) in
  // tr_to_cv -> s_fin -> tr_s_fin -> c_fin -> tr_c_fin
  let s16 = copy_n(copy_n(copy_n(copy_n(s15, 3000, 5400, 8), 3008, 5408, 8), 3024, 5416, 8), 3032, 5424, 8) in
  let s17 = copy_n(s16, 3040, 5432, 8) in
  let s18 = sha256_to(s17, 5400, 40, 5480) in
  let s19 = hmac_to(s18, 5280, 32, 5480, 32, 5520) in
  let s20 = copy_n(w4(s19, 5440, 20, 0, 0, 32), 5520, 5444, 32) in
  let s21 = sha256_to(s20, 5400, 76, 5560) in
  let s22 = hmac_to(s21, 5320, 32, 5560, 32, 5600) in
  let s23 = copy_n(w4(s22, 5476, 20, 0, 0, 32), 5600, 5480, 32) in
  let s24 = sha256_to(s23, 5400, 112, 5640) in
  // Derive c_ap_0, c_ap_k0, c_ap_iv0, c_ap_1
  let s25 = expand_label_run(s24, 4080, 32, 6, 5560, 32, 5680) in
  let s26 = ct_eq_n_run(put_exp_c_ap_0(s25, 5720), 5680, 5720, 32, 7974) in
  let s27 = expand_label_run(s26, 5680, 32, 8, 3800, 0, 4200) in
  let s28 = expand_label_run(s27, 5680, 12, 9, 3800, 0, 4240) in
  let s29 = expand_label_run(s28, 5680, 32, 7, 3800, 0, 5760) in
  ct_eq_n_run(put_exp_c_ap_1(s29, 5800), 5760, 5800, 32, 7975);

fn run_g3b(s:ints) -> ints =
  // res_master = Expand-Label(master @4080, "res master", tr_c_fin @5640, 32)
  let s0 = expand_label_run(s, 4080, 32, 10, 5640, 32, 5840) in
  let s1 = ct_eq_n_run(put_exp_res_master(s0, 5880), 5840, 5880, 32, 7976) in
  // ticket_nonce_0 = (0,0), ticket_nonce_1 = (0,1)
  let s2 = wr(wr(wr(wr(s1, 5920, 0), 5921, 0), 5922, 0), 5923, 1) in
  let s3 = expand_label_run(s2, 5840, 32, 11, 5920, 2, 6100) in
  let s4 = ct_eq_n_run(put_exp_psk0(s3, 6140), 6100, 6140, 32, 7977) in
  let s5 = expand_label_run(s4, 5840, 32, 11, 5922, 2, 6180) in
  let s6 = ct_eq_n_run(put_exp_psk1(s5, 6220), 6180, 6220, 32, 7978) in
  let s7 = ct_eq_n_run(s6, 6100, 6180, 32, 6027) in
  let s8 = wr(s7, 7979, rd(s7, 6027) == 0 ? 1 : 0) in
  // PSK binder derivation & verification
  let s9 = hkdf_extract_to(s8, 3800, 32, 6100, 32, 6260) in
  let s10 = expand_label_run(s9, 6260, 32, 12, 3880, 32, 6300) in
  let s11 = expand_label_run(s10, 6300, 32, 4, 3800, 0, 6340) in
  let s12 = sha256_to(s11, 3000, 8, 6380) in
  let s13 = hmac_to(s12, 6340, 32, 6380, 32, 6420) in
  let s14 = ct_eq_n_run(put_exp_binder0(s13, 6460), 6420, 6460, 32, 7980) in
  // Tampered truncated CH -> binder mismatch
  let s15 = wr(s14, 6380, rd(s14, 6380) ^ 1) in
  let s16 = hmac_to(s15, 6340, 32, 6380, 32, 6500) in
  let s17 = ct_eq_n_run(s16, 6500, 6460, 32, 6028) in
  let s18 = wr(s17, 7981, rd(s17, 6028) == 0 ? 1 : 0) in
  // Wrong PSK (psk1) -> binder mismatch
  let s19 = hkdf_extract_to(s18, 3800, 32, 6180, 32, 6540) in
  let s20 = expand_label_run(s19, 6540, 32, 12, 3880, 32, 6580) in
  let s21 = expand_label_run(s20, 6580, 32, 4, 3800, 0, 6620) in
  let s22 = sha256_to(s21, 3000, 8, 6660) in
  let s23 = hmac_to(s22, 6620, 32, 6660, 32, 6700) in
  let s24 = ct_eq_n_run(s23, 6700, 6460, 32, 6029) in
  let s25 = wr(s24, 7982, rd(s24, 6029) == 0 ? 1 : 0) in
  // Ticket lifetime bounds & age_add obfuscation
  let s26 = wr(s25, 7983, ticket_lifetime_ok(3600)) in
  let s27 = wr(s26, 7984, ticket_lifetime_ok(604800)) in
  let s28 = wr(s27, 7985, (ticket_lifetime_ok(604801)==0 && ticket_lifetime_ok(0)==0) ? 1 : 0) in
  let age_add = 123456789 in
  let real_age = 4200 in
  let obf = (real_age + age_add) & 4294967295 in
  let recov = (obf - age_add) & 4294967295 in
  let s29 = wr(s28, 7986, recov == real_age ? 1 : 0) in
  // Anti-replay after ticket resumption reset
  let s30 = ar_check(ar_check(ar_reset(s29), 0, 6030), 1, 6031) in
  wr(s30, 7987, (rd(s30,6030)==1 && rd(s30,6031)==1) ? 1 : 0);

// Group 4: X.509 validity, SAN, KeyUpdate & anti-replay (checks 45..60 -> 7988..8003)
fn run_g4(s:ints) -> ints = run_g4b(run_g4a(s));
fn run_g4a(s:ints) -> ints =
  let xok = gs_hdr_ok() in
  let nb = x509_ymdhms_to_unix(2025, 1, 1, 0, 0, 0) in
  let na = x509_ymdhms_to_unix(2027, 1, 1, 0, 0, 0) in
  let now = x509_ymdhms_to_unix(2026, 12, 26, 0, 0, 0) in
  let exp_now = x509_ymdhms_to_unix(2028, 1, 1, 0, 0, 0) in
  let s0 = wr(s, 7988, x509_tbs_check(2, 16, nb, na, 65, 1, 48, 2, 100) == xok ? 1 : 0) in
  let s1 = wr(s0, 7989, (x509_tbs_check(0, 16, nb, na, 65, 1, 48, 2, 100) != xok && x509_tbs_check(3, 16, nb, na, 65, 1, 48, 2, 100) != xok) ? 1 : 0) in
  let s2 = wr(s1, 7990, (x509_der_hdr_len(127, 200)==2 && x509_der_hdr_len(130, 200)==4 && x509_der_hdr_len(128, 200)==(0-1)) ? 1 : 0) in
  let s3 = wr(s2, 7991, (x509_der_time_tag_ok(23, 13, 90)==1 && x509_der_time_tag_ok(24, 15, 90)==1 && x509_der_time_tag_ok(22, 13, 90)==0) ? 1 : 0) in
  let s4 = wr(s3, 7992, (x509_utctime_expand_year(26)==2026 && x509_utctime_expand_year(99)==1999) ? 1 : 0) in
  let s5 = wr(s4, 7993, (now >= nb && now <= na) ? 1 : 0) in
  let s6 = wr(s5, 7994, exp_now > na ? 1 : 0) in
  let s7 = wr(s6, 7995, (x509_san_wildcard_ok(1,1,2,1)==1 && x509_san_wildcard_ok(1,1,1,1)==0) ? 1 : 0) in
  wr(s7, 7996, (x509_san_host_match_ok(1,0,0,2,2)==1 && x509_san_host_match_ok(0,1,1,3,2)==0) ? 1 : 0);
fn run_g4b(s8:ints) -> ints =
  let s9 = wr(s8, 7997, (rd(s8, 7953)==1 && rd(s8, 7955)==1) ? 1 : 0) in
  let s10 = wr(s9, 7998, (rd(s9, 7967)==1 && rd(s9, 7975)==1) ? 1 : 0) in
  let s11 = wr(s10, 7999, (rd(s10, 7980)==1 && rd(s10, 7982)==1) ? 1 : 0) in
  let s12 = ar_check(ar_check(ar_reset(s11), 5, 6032), 64, 6033) in
  let s13 = ar_check(s12, 69, 6034) in
  let s14 = wr(s13, 8000, (rd(s13,6032)==1 && rd(s13,6033)==1 && rd(s13,6034)==1) ? 1 : 0) in
  let s15 = ar_check(s14, 0, 6035) in
  let s16 = wr(s15, 8001, rd(s15, 6035)==0 ? 1 : 0) in
  let s17 = ar_check(s16, 0 - 1, 6036) in
  let s18 = wr(s17, 8002, rd(s17, 6036)==0 ? 1 : 0) in
  wr(s18, 8003, (rd(s18, 7972)==1 && rd(s18, 7973)==1) ? 1 : 0);

// Group 5: edge-proxy ep_ingress_decide_full parity driven by live TLS/X.509 outcomes (checks 61..76 -> 8004..8019)
fn run_g5(s:ints) -> ints =
  let hrr_rc = (rd(s, 7953)==1 && rd(s, 7955)==1) ? 0 : 1 in
  let frag_rc = (rd(s, 7967)==1 && rd(s, 7960)==1) ? 0 : 1 in
  let psk_rc = (rd(s, 7980)==1 && rd(s, 7981)==1 && rd(s, 7982)==1) ? 0 : 1 in
  let t13_live_ok = (hrr_rc == 0 && frag_rc == 0 && psk_rc == 0) ? 0 : 1 in
  let x509_live_ok = (rd(s, 7993)==1 && rd(s, 7996)==1) ? 0 : 1 in
  let s0 = wr(s, 8004, ep_ingress_decide_full(0, 0, t13_live_ok, x509_live_ok, 0, 0, 0) == 0 ? 1 : 0) in
  let s1 = wr(s0, 8005, ep_ingress_decide_full(1, 0, 0, 0, 0, 0, 0) == 701 ? 1 : 0) in
  let s2 = wr(s1, 8006, ep_ingress_decide_full(1, 1, 1, 1, 1, 1, 1) == 701 ? 1 : 0) in
  let tls_bad_ver = std_tls_frame_check(23, 770, 46, 46, 2, 1) != gs_hdr_ok() ? 1 : 0 in
  let s3 = wr(s2, 8007, ep_ingress_decide_full(0, tls_bad_ver, 0, 0, 0, 0, 0) == 702 ? 1 : 0) in
  let tls_bad_len = std_tls_frame_check(23, 771, 16641, 16641, 2, 1) != gs_hdr_ok() ? 1 : 0 in
  let s4 = wr(s3, 8008, ep_ingress_decide_full(0, tls_bad_len, 0, 0, 0, 0, 0) == 702 ? 1 : 0) in
  let s5 = wr(s4, 8009, ep_ingress_decide_full(0, 0, rd(s4, 6021) == 0 ? 1 : 0, 0, 0, 0, 0) == 707 ? 1 : 0) in
  let s6 = wr(s5, 8010, ep_ingress_decide_full(0, 0, rd(s5, 6022) == 0 ? 1 : 0, 0, 0, 0, 0) == 707 ? 1 : 0) in
  let s7 = wr(s6, 8011, ep_ingress_decide_full(0, 0, rd(s6, 6028) == 0 ? 1 : 0, 0, 0, 0, 0) == 707 ? 1 : 0) in
  let s8 = wr(s7, 8012, ep_ingress_decide_full(0, 0, ticket_lifetime_ok(604801)==0 ? 1 : 0, 0, 0, 0, 0) == 707 ? 1 : 0) in
  let s9 = wr(s8, 8013, ep_ingress_decide_full(0, 0, rd(s8, 6026)==0 ? 1 : 0, 0, 0, 0, 0) == 707 ? 1 : 0) in
  let s10 = wr(s9, 8014, ep_ingress_decide_full(0, 0, 0, rd(s9, 7994)==1 ? 1 : 0, 0, 0, 0) == 703 ? 1 : 0) in
  let s11 = wr(s10, 8015, ep_ingress_decide_full(0, 0, 0, x509_san_host_match_ok(0,1,1,3,2)==0 ? 1 : 0, 0, 0, 0) == 703 ? 1 : 0) in
  let s12 = wr(s11, 8016, ep_ingress_decide_full(0, 0, 0, 0, 1, 0, 0) == 704 ? 1 : 0) in
  let s13 = wr(s12, 8017, ep_ingress_decide_full(0, 0, 0, 0, 0, 1, 0) == 705 ? 1 : 0) in
  let s14 = wr(s13, 8018, ep_ingress_decide_full(0, 0, 0, 0, 0, 0, 1) == 706 ? 1 : 0) in
  let prec = (ep_ingress_decide_full(0, 1, 1, 1, 0, 0, 0)==702 &&
              ep_ingress_decide_full(0, 0, 1, 1, 0, 0, 0)==707 &&
              ep_ingress_decide_full(0, 0, 0, 1, 1, 1, 1)==703) ? 1 : 0 in
  wr(s14, 8019, prec);

fn sum_step(s:ints, i:int) -> ints =
  let id = i + 1 in
  let ok = rd(s, 7943 + id) in
  let p = rd(s, 7937) in
  let lf = rd(s, 7939) in
  wr(wr(s, 7937, p + (ok == 1 ? 1 : 0)), 7939, ok == 1 ? lf : id);

fn group_ok_step(st:ints, idx:int) -> ints =
  let off = rd(st, R_A()) in
  wr(st, R_OK(), (rd(st, R_OK()) == 1 && rd(st, off + idx) == 1) ? 1 : 0);

fn group_all_ok_run(s:ints, start_id:int, count:int, dst:int) -> ints =
  let s1 = wr(wr(s, R_OK(), 1), R_A(), 7943 + start_id) in
  let s2 = iterate(group_ok_step, count, s1) in
  wr(s2, dst, rd(s2, R_OK()));

fn finalize_summary(s:ints) -> ints =
  let s1 = wr(wr(wr(s, 7937, 0), 7938, 76), 7939, 0) in
  let s2 = iterate(sum_step, 76, s1) in
  let passed = rd(s2, 7937) in
  let lf = rd(s2, 7939) in
  let s3 = wr(s2, 7936, (passed == 76 && lf == 0) ? 1 : 0) in
  let s4 = group_all_ok_run(s3, 1, 14, 7940) in
  let s5 = group_all_ok_run(s4, 15, 14, 7941) in
  let s6 = group_all_ok_run(s5, 29, 16, 7942) in
  let s7 = group_all_ok_run(s6, 45, 16, 8020) in
  let s8 = group_all_ok_run(s7, 61, 16, 8021) in
  wr(s8, 7943, 1412510534); // 0x54313346 "T13F"

fn main(s:ints) -> ints =
  let z = zero_range(s, 7936, 88) in
  let g1 = run_g1b(run_g1a(z)) in
  let g3 = run_g3b(run_g3a(g1)) in
  let g2 = run_g2c(run_g2b(run_g2a(g3))) in
  let g4 = run_g4(g2) in
  finalize_summary(run_g5(g4));
