// tls13_core_p25d_gate.gs — Phase 2.5d TLS 1.3 End-to-End Handshake & Record Transport Gate
// Reuses std/{hkdf,hmac,sha256,chacha20,poly1305,tls_record,x509_tbs} read-only.
// 60 deterministic checks, zero libc, MAGIC=0x54313345 ("T13E"), geo=10240,0,0,0,0,0,0,0.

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
  wr(wr(p, off+6, 105), off+7, 118);

fn label_full_len(tag:int) -> int =
  tag == 1 ? 13 : tag == 2 ? 18 : tag == 3 ? 18 : tag == 4 ? 14 :
  tag == 5 ? 18 : tag == 6 ? 18 : tag == 7 ? 17 : tag == 8 ? 9 : 8;

fn expand_label_run(s:ints, sec_off:int, out_len:int, tag:int, ctx_off:int, ctx_len:int, out_off:int) -> ints =
  let fl = label_full_len(tag) in
  let s1 = wr(wr(wr(s, 3300, 0), 3301, out_len), 3302, fl) in
  let s2 = write_label(s1, 3303, tag) in
  let ctx_pos = 3303 + fl in
  let s3 = wr(s2, ctx_pos, ctx_len) in
  let s4 = ctx_len > 0 ? copy_n(s3, ctx_off, ctx_pos + 1, ctx_len) : s3 in
  let info_len = 3 + fl + 1 + ctx_len in
  std_hkdf_expand_run(s4, sec_off, 32, 3300, info_len, out_off, out_len);

fn build_mac_data(s:ints, aad_off:int, ct_off:int) -> ints =
  let s1 = zero_range(s, 3152, 48) in
  let s2 = copy_n(s1, aad_off, 3152, 5) in
  let s3 = copy_n(s2, ct_off, 3168, 14) in
  wr(wr(s3, 3184, 5), 3192, 14);

fn derive_nonce(s:ints, iv_off:int, seq:int, out_off:int) -> ints =
  let s1 = copy_n(s, iv_off, out_off, 12) in
  wr(s1, out_off + 11, rd(s1, out_off + 11) ^ (seq & 255));

// Pure classifiers
fn is_downgrade_sentinel(b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> int =
  (b0 == 68 && b1 == 79 && b2 == 87 && b3 == 78 && b4 == 71 && b5 == 82 && b6 == 68 && (b7 == 0 || b7 == 1)) ? 1 : 0;

fn state_step_ok(cur:int, nxt:int) -> int =
  (cur == 0 && nxt == 1) ? 1 :
  (cur == 1 && nxt == 2) ? 1 :
  (cur == 2 && nxt == 3) ? 1 :
  (cur == 3 && nxt == 4) ? 1 :
  (cur == 4 && nxt == 5) ? 1 :
  (cur == 5 && (nxt == 6 || nxt == 7)) ? 1 :
  (cur == 6 && (nxt == 5 || nxt == 7)) ? 1 : 0;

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

// 0-RTT cache s[5200..5203], count=5204
fn z0_reset(s:ints) -> ints = wr(zero_range(s, 5200, 4), 5204, 0);
fn z0_seen(s:ints, tid:int) -> int =
  (rd(s, 5200) == tid || rd(s, 5201) == tid || rd(s, 5202) == tid || rd(s, 5203) == tid) ? 1 : 0;
fn z0_check(s:ints, allow:int, age:int, max_age:int, tid:int, dst_ok:int) -> ints =
  (allow != 1 || age < 0 || age > max_age || tid <= 0 || z0_seen(s, tid) == 1) ? wr(s, dst_ok, 0) :
  let cnt = rd(s, 5204) in
  wr(wr(wr(s, 5200 + (cnt & 3), tid), 5204, cnt + 1), dst_ok, 1);

fn put_dhe(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 74, 93, 157, 91) in
  let p1 = w4(p0, d + 4, 164, 206, 45, 225) in
  let p2 = w4(p1, d + 8, 114, 142, 59, 244) in
  let p3 = w4(p2, d + 12, 128, 53, 15, 37) in
  let p4 = w4(p3, d + 16, 224, 126, 33, 201) in
  let p5 = w4(p4, d + 20, 71, 209, 158, 51) in
  let p6 = w4(p5, d + 24, 118, 240, 155, 60) in
  w4(p6, d + 28, 30, 22, 23, 66);
fn put_exp_derived_hs(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 180, 124, 139, 210) in
  let p1 = w4(p0, d + 4, 76, 119, 162, 169) in
  let p2 = w4(p1, d + 8, 251, 245, 1, 185) in
  let p3 = w4(p2, d + 12, 181, 146, 175, 168) in
  let p4 = w4(p3, d + 16, 254, 124, 36, 139) in
  let p5 = w4(p4, d + 20, 22, 182, 219, 134) in
  let p6 = w4(p5, d + 24, 242, 9, 244, 122) in
  w4(p6, d + 28, 162, 222, 100, 212);
fn put_exp_master(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 52, 246, 235, 102) in
  let p1 = w4(p0, d + 4, 15, 175, 229, 71) in
  let p2 = w4(p1, d + 8, 26, 72, 12, 40) in
  let p3 = w4(p2, d + 12, 127, 41, 236, 111) in
  let p4 = w4(p3, d + 16, 104, 129, 83, 66) in
  let p5 = w4(p4, d + 20, 58, 140, 53, 173) in
  let p6 = w4(p5, d + 24, 76, 21, 224, 114) in
  w4(p6, d + 28, 197, 118, 135, 90);
fn put_exp_tr_ch_sh(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 38, 252, 145, 212) in
  let p1 = w4(p0, d + 4, 118, 119, 174, 11) in
  let p2 = w4(p1, d + 8, 16, 216, 51, 144) in
  let p3 = w4(p2, d + 12, 206, 229, 81, 202) in
  let p4 = w4(p3, d + 16, 35, 30, 57, 205) in
  let p5 = w4(p4, d + 20, 229, 32, 73, 173) in
  let p6 = w4(p5, d + 24, 86, 16, 133, 160) in
  w4(p6, d + 28, 84, 162, 62, 57);
fn put_exp_tr_to_cv(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 42, 159, 117, 227) in
  let p1 = w4(p0, d + 4, 79, 196, 63, 206) in
  let p2 = w4(p1, d + 8, 204, 167, 99, 246) in
  let p3 = w4(p2, d + 12, 5, 217, 8, 29) in
  let p4 = w4(p3, d + 16, 9, 38, 246, 86) in
  let p5 = w4(p4, d + 20, 139, 81, 17, 9) in
  let p6 = w4(p5, d + 24, 108, 34, 225, 115) in
  w4(p6, d + 28, 212, 15, 170, 230);
fn put_exp_s_hs(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 99, 136, 240, 60) in
  let p1 = w4(p0, d + 4, 224, 9, 184, 40) in
  let p2 = w4(p1, d + 8, 3, 91, 240, 124) in
  let p3 = w4(p2, d + 12, 35, 168, 165, 211) in
  let p4 = w4(p3, d + 16, 113, 120, 123, 183) in
  let p5 = w4(p4, d + 20, 146, 239, 212, 83) in
  let p6 = w4(p5, d + 24, 203, 244, 32, 1) in
  w4(p6, d + 28, 131, 154, 245, 60);
fn put_exp_c_hs(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 24, 167, 247, 188) in
  let p1 = w4(p0, d + 4, 61, 254, 33, 82) in
  let p2 = w4(p1, d + 8, 216, 36, 175, 102) in
  let p3 = w4(p2, d + 12, 148, 94, 216, 173) in
  let p4 = w4(p3, d + 16, 89, 29, 185, 148) in
  let p5 = w4(p4, d + 20, 100, 227, 67, 192) in
  let p6 = w4(p5, d + 24, 136, 58, 109, 116) in
  w4(p6, d + 28, 223, 187, 246, 157);
fn put_exp_s_fin_key(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 228, 182, 210, 52) in
  let p1 = w4(p0, d + 4, 135, 208, 135, 62) in
  let p2 = w4(p1, d + 8, 130, 76, 141, 62) in
  let p3 = w4(p2, d + 12, 244, 39, 23, 101) in
  let p4 = w4(p3, d + 16, 187, 141, 169, 39) in
  let p5 = w4(p4, d + 20, 214, 198, 102, 208) in
  let p6 = w4(p5, d + 24, 210, 255, 244, 255) in
  w4(p6, d + 28, 147, 173, 71, 114);
fn put_exp_c_fin_key(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 159, 165, 105, 194) in
  let p1 = w4(p0, d + 4, 183, 230, 235, 91) in
  let p2 = w4(p1, d + 8, 8, 65, 150, 15) in
  let p3 = w4(p2, d + 12, 3, 43, 87, 204) in
  let p4 = w4(p3, d + 16, 159, 99, 67, 55) in
  let p5 = w4(p4, d + 20, 228, 97, 169, 109) in
  let p6 = w4(p5, d + 24, 131, 173, 114, 227) in
  w4(p6, d + 28, 119, 46, 130, 36);
fn put_exp_s_verify(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 193, 8, 139, 174) in
  let p1 = w4(p0, d + 4, 110, 30, 177, 156) in
  let p2 = w4(p1, d + 8, 178, 45, 199, 175) in
  let p3 = w4(p2, d + 12, 75, 240, 139, 178) in
  let p4 = w4(p3, d + 16, 238, 65, 32, 19) in
  let p5 = w4(p4, d + 20, 135, 221, 46, 202) in
  let p6 = w4(p5, d + 24, 52, 164, 208, 188) in
  w4(p6, d + 28, 154, 30, 30, 175);
fn put_exp_c_verify(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 36, 105, 126, 14) in
  let p1 = w4(p0, d + 4, 29, 179, 196, 193) in
  let p2 = w4(p1, d + 8, 244, 170, 66, 154) in
  let p3 = w4(p2, d + 12, 236, 36, 213, 9) in
  let p4 = w4(p3, d + 16, 219, 187, 90, 29) in
  let p5 = w4(p4, d + 20, 212, 97, 41, 123) in
  let p6 = w4(p5, d + 24, 168, 183, 104, 171) in
  w4(p6, d + 28, 43, 170, 149, 192);
fn put_exp_tr_to_sfin(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 119, 26, 87, 167) in
  let p1 = w4(p0, d + 4, 244, 209, 88, 109) in
  let p2 = w4(p1, d + 8, 136, 82, 26, 148) in
  let p3 = w4(p2, d + 12, 67, 52, 185, 68) in
  let p4 = w4(p3, d + 16, 169, 68, 87, 51) in
  let p5 = w4(p4, d + 20, 39, 3, 26, 39) in
  let p6 = w4(p5, d + 24, 186, 1, 130, 106) in
  w4(p6, d + 28, 127, 11, 235, 28);
fn put_exp_s_ap_0(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 153, 29, 219, 64) in
  let p1 = w4(p0, d + 4, 164, 242, 68, 29) in
  let p2 = w4(p1, d + 8, 250, 155, 218, 57) in
  let p3 = w4(p2, d + 12, 181, 105, 108, 228) in
  let p4 = w4(p3, d + 16, 191, 117, 179, 233) in
  let p5 = w4(p4, d + 20, 221, 212, 161, 87) in
  let p6 = w4(p5, d + 24, 160, 138, 136, 126) in
  w4(p6, d + 28, 95, 120, 41, 3);
fn put_exp_c_ap_0(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 242, 229, 203, 126) in
  let p1 = w4(p0, d + 4, 252, 190, 250, 11) in
  let p2 = w4(p1, d + 8, 254, 127, 238, 224) in
  let p3 = w4(p2, d + 12, 114, 249, 15, 192) in
  let p4 = w4(p3, d + 16, 127, 69, 166, 223) in
  let p5 = w4(p4, d + 20, 18, 177, 24, 172) in
  let p6 = w4(p5, d + 24, 145, 213, 11, 42) in
  w4(p6, d + 28, 23, 156, 53, 123);
fn put_exp_tr_full(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 240, 98, 66, 26) in
  let p1 = w4(p0, d + 4, 9, 134, 241, 176) in
  let p2 = w4(p1, d + 8, 136, 183, 103, 16) in
  let p3 = w4(p2, d + 12, 90, 88, 159, 184) in
  let p4 = w4(p3, d + 16, 22, 221, 153, 128) in
  let p5 = w4(p4, d + 20, 219, 124, 141, 141) in
  let p6 = w4(p5, d + 24, 40, 92, 138, 251) in
  w4(p6, d + 28, 34, 186, 233, 188);
fn put_exp_c_ap_1(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 178, 13, 173, 204) in
  let p1 = w4(p0, d + 4, 161, 153, 210, 133) in
  let p2 = w4(p1, d + 8, 128, 123, 238, 119) in
  let p3 = w4(p2, d + 12, 24, 40, 88, 208) in
  let p4 = w4(p3, d + 16, 126, 245, 247, 123) in
  let p5 = w4(p4, d + 20, 27, 54, 190, 135) in
  let p6 = w4(p5, d + 24, 168, 191, 101, 251) in
  w4(p6, d + 28, 141, 226, 225, 216);
fn put_exp_c_ap_k1(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 223, 100, 185, 180) in
  let p1 = w4(p0, d + 4, 90, 152, 169, 5) in
  let p2 = w4(p1, d + 8, 132, 127, 248, 80) in
  let p3 = w4(p2, d + 12, 169, 99, 174, 36) in
  let p4 = w4(p3, d + 16, 193, 114, 238, 244) in
  let p5 = w4(p4, d + 20, 209, 42, 159, 210) in
  let p6 = w4(p5, d + 24, 121, 164, 83, 43) in
  w4(p6, d + 28, 26, 239, 164, 236);
fn put_exp_c_ap_iv1(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 170, 202, 46, 178) in
  let p1 = w4(p0, d + 4, 78, 108, 113, 199) in
  w4(p1, d + 8, 126, 86, 72, 9);
fn put_exp_cs0_ct(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 166, 40, 36, 41) in
  let p1 = w4(p0, d + 4, 192, 58, 90, 164) in
  let p2 = w4(p1, d + 8, 30, 21, 132, 228) in
  let p3 = wr(p2, d + 12, 62) in
  wr(p3, d + 13, 140);
fn put_exp_cs0_tag(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 95, 89, 57, 176) in
  let p1 = w4(p0, d + 4, 34, 43, 239, 37) in
  let p2 = w4(p1, d + 8, 108, 237, 155, 2) in
  w4(p2, d + 12, 162, 78, 104, 210);
fn put_exp_sc0_ct(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 251, 14, 97, 7) in
  let p1 = w4(p0, d + 4, 97, 150, 36, 166) in
  let p2 = w4(p1, d + 8, 247, 103, 104, 188) in
  let p3 = wr(p2, d + 12, 66) in
  wr(p3, d + 13, 90);
fn put_exp_sc0_tag(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 21, 192, 111, 22) in
  let p1 = w4(p0, d + 4, 255, 72, 14, 218) in
  let p2 = w4(p1, d + 8, 203, 244, 140, 136) in
  w4(p2, d + 12, 146, 123, 88, 83);
fn put_exp_cs1_ct(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 167, 1, 165, 149) in
  let p1 = w4(p0, d + 4, 191, 186, 150, 154) in
  let p2 = w4(p1, d + 8, 51, 13, 14, 18) in
  let p3 = wr(p2, d + 12, 211) in
  wr(p3, d + 13, 15);
fn put_exp_cs1_tag(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 12, 90, 236, 252) in
  let p1 = w4(p0, d + 4, 155, 134, 236, 65) in
  let p2 = w4(p1, d + 8, 108, 103, 145, 231) in
  w4(p2, d + 12, 109, 89, 242, 250);
fn put_ch(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 1, 0, 0, 4) in
  w4(p0, d + 4, 67, 72, 48, 49);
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
fn put_pt_c(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 71, 69, 84, 32) in
  let p1 = w4(p0, d + 4, 47, 101, 100, 103) in
  let p2 = w4(p1, d + 8, 101, 0, 0, 0) in
  let p3 = wr(p2, d + 12, 0) in
  wr(p3, d + 13, 23);
fn put_pt_s(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 50, 48, 48, 32) in
  let p1 = w4(p0, d + 4, 79, 75, 0, 0) in
  let p2 = w4(p1, d + 8, 0, 0, 0, 0) in
  let p3 = wr(p2, d + 12, 0) in
  wr(p3, d + 13, 23);
fn put_pt_alert(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 1, 0, 0, 0) in
  let p1 = w4(p0, d + 4, 0, 0, 0, 0) in
  let p2 = w4(p1, d + 8, 0, 0, 0, 0) in
  let p3 = wr(p2, d + 12, 0) in
  wr(p3, d + 13, 21);

// Group 1: Handshake framing, record layer & downgrade (checks 1..14 -> 7944..7957)
fn run_g1(s:ints) -> ints =
  let ok = gs_hdr_ok() in
  let s1 = wr(s, 7944, std_tls_frame_check(22, 771, 128, 133, 0, 0) == ok ? 1 : 0) in
  let s2 = wr(s1, 7945, std_tls_frame_check(23, 771, 46, 51, 2, 1) == ok ? 1 : 0) in
  let s3 = wr(s2, 7946, std_tls_frame_check(23, 770, 46, 46, 2, 1) != ok ? 1 : 0) in
  let s4 = wr(s3, 7947, std_tls_frame_check(23, 771, 16641, 16641, 2, 1) != ok ? 1 : 0) in
  let s5 = wr(s4, 7948, std_tls_frame_check(23, 771, 46, 45, 2, 1) != ok ? 1 : 0) in
  let s6 = wr(s5, 7949, std_tls_frame_check(23, 771, 46, 46, 4, 1) != ok ? 1 : 0) in
  let s7 = wr(s6, 7950, std_tls_frame_check(23, 771, 46, 46, 2, std_tls_rec_max_seq()) != ok ? 1 : 0) in
  let s8 = wr(s7, 7951, (std_tls_epoch_transition_ok(0,1)==1 && std_tls_epoch_transition_ok(0,2)==1 && std_tls_epoch_transition_ok(1,2)==1 && std_tls_epoch_transition_ok(2,3)==1) ? 1 : 0) in
  let s9 = wr(s8, 7952, (std_tls_epoch_transition_ok(2,1)==0 && std_tls_epoch_transition_ok(3,2)==0 && std_tls_epoch_transition_ok(1,0)==0 && std_tls_epoch_transition_ok(1,3)==0) ? 1 : 0) in
  let s10 = wr(s9, 7953, (std_tls_seq_next(0)==1 && std_tls_seq_next(41)==42 && std_tls_seq_next(std_tls_rec_max_seq())==(0-1)) ? 1 : 0) in
  let s11 = wr(s10, 7954, (rd(s10, 3000) == 1 && rd(s10, 3008) == 2) ? 1 : 0) in
  let s12 = wr(s11, 7955, (is_downgrade_sentinel(68,79,87,78,71,82,68,1)==1 && is_downgrade_sentinel(68,79,87,78,71,82,68,0)==1 && is_downgrade_sentinel(68,79,87,78,71,82,68,2)==0) ? 1 : 0) in
  let s13 = wr(s12, 7956, (rd(s12, 3016) == 8 && rd(s12, 3032) == 15) ? 1 : 0) in
  let aok = (std_tls_alert_class(1,0)==0 && std_tls_alert_class(2,20)==2 && std_tls_alert_class(2,22)==3 && std_tls_alert_class(2,42)==4 && std_tls_alert_class(2,45)==4 && std_tls_alert_class(2,40)==5 && std_tls_alert_class(2,70)==5) ? 1 : 0 in
  wr(s13, 7957, aok);

// Group 2: X.509 TBS & SAN hostname verification (checks 15..26 -> 7958..7969)
fn run_g2(s:ints) -> ints =
  let ok = gs_hdr_ok() in
  let now = x509_ymdhms_to_unix(2026, 12, 26, 0, 0, 0) in
  let nb = x509_ymdhms_to_unix(2025, 1, 1, 0, 0, 0) in
  let na = x509_ymdhms_to_unix(2027, 1, 1, 0, 0, 0) in
  let s1 = wr(s, 7958, x509_tbs_check(2, 16, nb, na, 65, 1, 48, 2, 100) == ok ? 1 : 0) in
  let s2 = wr(s1, 7959, (x509_tbs_check(0, 16, nb, na, 65, 1, 48, 2, 100) != ok && x509_tbs_check(3, 16, nb, na, 65, 1, 48, 2, 100) != ok) ? 1 : 0) in
  let s3 = wr(s2, 7960, x509_tbs_check(2, 16, na, nb, 65, 1, 48, 2, 100) != ok ? 1 : 0) in
  let s4 = wr(s3, 7961, x509_tbs_check(2, 16, nb, na, 65, 1, 48, 2, 66) != ok ? 1 : 0) in
  let s5 = wr(s4, 7962, (x509_der_hdr_len(127, 200)==2 && x509_der_hdr_len(130, 200)==4 && x509_der_hdr_len(128, 200)==(0-1) && x509_der_hdr_len(133, 200)==(0-1)) ? 1 : 0) in
  let s6 = wr(s5, 7963, (x509_der_time_tag_ok(23, 13, 90)==1 && x509_der_time_tag_ok(24, 15, 90)==1 && x509_der_time_tag_ok(23, 13, 88)==0 && x509_der_time_tag_ok(22, 13, 90)==0) ? 1 : 0) in
  let s7 = wr(s6, 7964, (x509_utctime_expand_year(26)==2026 && x509_utctime_expand_year(49)==2049 && x509_utctime_expand_year(50)==1950 && x509_utctime_expand_year(99)==1999) ? 1 : 0) in
  let s8 = wr(s7, 7965, (now > nb && now < na) ? 1 : 0) in
  let s9 = wr(s8, 7966, (na < (now + 86400 * 365) && x509_ymdhms_to_unix(2024,1,1,0,0,0) < now) ? 1 : 0) in
  let s10 = wr(s9, 7967, (x509_ymdhms_to_unix(2028,1,1,0,0,0) > now) ? 1 : 0) in
  let s11 = wr(s10, 7968, (x509_san_wildcard_ok(1,1,2,1)==1 && x509_san_host_match_ok(1,0,0,2,2)==1 && x509_san_host_match_ok(0,1,1,2,2)==1) ? 1 : 0) in
  wr(s11, 7969, (x509_san_wildcard_ok(1,0,2,1)==0 && x509_san_wildcard_ok(1,1,1,1)==0 && x509_san_host_match_ok(0,1,1,3,2)==0) ? 1 : 0);

// Group 3a: Transcript & key schedule (checks 27..31 -> 7970..7974)
fn run_g3a(s:ints) -> ints =
  let z = zero_range(s, 2048, 32) in
  let s1 = std_sha256_digest_bytes_run(z, 3000, 16) in
  let s2 = copy_n(s1, 96, 2240, 32) in
  let s3 = put_exp_tr_ch_sh(s2, 3400) in
  let s4 = ct_eq_n_run(s3, 2240, 3400, 32, 7970) in
  let s5 = std_sha256_digest_bytes_run(s4, 3000, 40) in
  let s6 = copy_n(s5, 96, 2272, 32) in
  let s7 = put_exp_tr_to_cv(s6, 3400) in
  let s8 = ct_eq_n_run(s7, 2272, 3400, 32, 7971) in
  let s9 = std_hkdf_extract_run(s8, 2048, 32, 2048, 32) in
  let s10 = copy_n(s9, 96, 2080, 32) in
  let s11 = std_sha256_digest_bytes_run(s10, 2048, 0) in
  let s12 = copy_n(s11, 96, 3432, 32) in
  let s13 = expand_label_run(s12, 2080, 32, 1, 3432, 32, 2112) in
  let s14 = put_dhe(s13, 3400) in
  let s15 = std_hkdf_extract_run(s14, 2112, 32, 3400, 32) in
  let s16 = copy_n(s15, 96, 2144, 32) in
  let s17 = expand_label_run(s16, 2144, 32, 1, 3432, 32, 2176) in
  let s18 = std_hkdf_extract_run(s17, 2176, 32, 2048, 32) in
  let s19 = copy_n(s18, 96, 2208, 32) in
  let s20 = put_exp_master(s19, 3400) in
  ct_eq_n_run(s20, 2208, 3400, 32, 7972);

fn run_g3b(s:ints) -> ints =
  let s1 = expand_label_run(s, 2144, 32, 2, 2240, 32, 2368) in
  let s2 = expand_label_run(s1, 2144, 32, 3, 2240, 32, 2400) in
  let s3 = put_exp_s_hs(s2, 3400) in
  let s4 = ct_eq_n_run(s3, 2368, 3400, 32, 6020) in
  let s5 = put_exp_c_hs(s4, 3400) in
  let s6 = ct_eq_n_run(s5, 2400, 3400, 32, 6021) in
  let s7 = wr(s6, 7973, (rd(s6, 6020)==1 && rd(s6, 6021)==1) ? 1 : 0) in
  let s8 = expand_label_run(s7, 2368, 32, 4, 2048, 0, 2432) in
  let s9 = expand_label_run(s8, 2400, 32, 4, 2048, 0, 2464) in
  let s10 = put_exp_s_fin_key(s9, 3400) in
  let s11 = ct_eq_n_run(s10, 2432, 3400, 32, 6022) in
  let s12 = put_exp_c_fin_key(s11, 3400) in
  let s13 = ct_eq_n_run(s12, 2464, 3400, 32, 6023) in
  wr(s13, 7974, (rd(s13, 6022)==1 && rd(s13, 6023)==1) ? 1 : 0);

// Group 3c: Finished & Full Transcript (checks 32..36 -> 7975..7979)
fn run_g3c(s:ints) -> ints =
  let s1 = std_hmac_sha256_run(s, 2432, 32, 2272, 32) in
  let s2 = copy_n(s1, 96, 2496, 32) in
  let s3 = put_exp_s_verify(s2, 3400) in
  let s4 = ct_eq_n_run(s3, 2496, 3400, 32, 7975) in
  let s5 = w4(s4, 3040, 20, 0, 0, 32) in
  let s6 = copy_n(s5, 2496, 3044, 32) in
  let s7 = std_sha256_digest_bytes_run(s6, 3000, 76) in
  let s8 = copy_n(s7, 96, 2304, 32) in
  let s9 = expand_label_run(s8, 2208, 32, 5, 2304, 32, 2560) in
  let s10 = expand_label_run(s9, 2208, 32, 6, 2304, 32, 2592) in
  let s11 = put_exp_c_ap_0(s10, 3400) in
  let s12 = ct_eq_n_run(s11, 2592, 3400, 32, 7976) in
  let s13 = std_hmac_sha256_run(s12, 2464, 32, 2304, 32) in
  let s14 = copy_n(s13, 96, 2528, 32) in
  let s15 = w4(s14, 3076, 20, 0, 0, 32) in
  let s16 = copy_n(s15, 2528, 3080, 32) in
  let s17 = std_sha256_digest_bytes_run(s16, 3000, 112) in
  let s18 = copy_n(s17, 96, 2336, 32) in
  let s19 = put_exp_tr_full(s18, 3400) in
  let s20 = ct_eq_n_run(s19, 2336, 3400, 32, 7977) in
  // 35: tamper 1-bit in s_verify fails
  let s21 = copy_n(s20, 2496, 3400, 32) in
  let s22 = wr(s21, 3400, rd(s21, 3400) ^ 1) in
  let s23 = ct_eq_n_run(s22, 2496, 3400, 32, 6024) in
  let s24 = wr(s23, 7978, rd(s23, 6024) == 0 ? 1 : 0) in
  // 36: wrong key fails c_verify
  let s25 = std_hmac_sha256_run(s24, 2432, 32, 2304, 32) in
  let s26 = ct_eq_n_run(s25, 96, 2528, 32, 6025) in
  wr(s26, 7979, rd(s26, 6025) == 0 ? 1 : 0);

// Group 4a: Bidirectional AppData epoch 0 (checks 37..42 -> 7980..7985)
fn run_g4a(s:ints) -> ints =
  let s1 = expand_label_run(s, 2592, 32, 8, 2048, 0, 2624) in
  let s2 = expand_label_run(s1, 2592, 12, 9, 2048, 0, 2656) in
  let s3 = expand_label_run(s2, 2560, 32, 8, 2048, 0, 2704) in
  let s4 = expand_label_run(s3, 2560, 12, 9, 2048, 0, 2736) in
  let s5 = put_pt_c(put_pt_s(s4, 3520), 3500) in
  let s6 = wr(w4(s5, 3540, 23, 3, 3, 0), 3544, 30) in
  // 37: C->S seal e0 seq=0
  let s7 = derive_nonce(s6, 2656, 0, 3552) in
  let s8 = copy_n(std_chacha20_block_run(s7, 2624, 32, 0, 3552, 12), 32, 3568, 32) in
  let s9 = std_chacha20_xor_run(s8, 2624, 32, 1, 3552, 12, 3500, 14, 3600) in
  let s10 = copy_n(std_poly1305_mac_run(build_mac_data(s9, 3540, 3600), 3568, 32, 3152, 48), 96, 3616, 16) in
  let s11 = ct_eq_n_run(put_exp_cs0_ct(s10, 3400), 3600, 3400, 14, 6026) in
  let s12 = ct_eq_n_run(put_exp_cs0_tag(s11, 3400), 3616, 3400, 16, 6027) in
  let s13 = wr(s12, 7980, (rd(s12, 6026)==1 && rd(s12, 6027)==1) ? 1 : 0) in
  // 38: Server opens C->S e0 seq=0
  let s14 = std_chacha20_xor_run(s13, 2624, 32, 1, 3552, 12, 3600, 14, 3640) in
  let s15 = ct_eq_n_run(s14, 3640, 3500, 14, 6028) in
  wr(s15, 7981, (rd(s15, 6028)==1 && rd(s15, 3653)==23) ? 1 : 0);

fn run_g4b(s:ints) -> ints =
  // 39: S->C seal e0 seq=0
  let s1 = derive_nonce(s, 2736, 0, 3552) in
  let s2 = copy_n(std_chacha20_block_run(s1, 2704, 32, 0, 3552, 12), 32, 3568, 32) in
  let s3 = std_chacha20_xor_run(s2, 2704, 32, 1, 3552, 12, 3520, 14, 3660) in
  let s4 = copy_n(std_poly1305_mac_run(build_mac_data(s3, 3540, 3660), 3568, 32, 3152, 48), 96, 3676, 16) in
  let s5 = ct_eq_n_run(put_exp_sc0_ct(s4, 3400), 3660, 3400, 14, 6029) in
  let s6 = ct_eq_n_run(put_exp_sc0_tag(s5, 3400), 3676, 3400, 16, 6030) in
  let s7 = wr(s6, 7982, (rd(s6, 6029)==1 && rd(s6, 6030)==1) ? 1 : 0) in
  // 40: Client opens S->C e0 seq=0
  let s8 = std_chacha20_xor_run(s7, 2704, 32, 1, 3552, 12, 3660, 14, 3700) in
  let s9 = ct_eq_n_run(s8, 3700, 3520, 14, 6031) in
  let s10 = wr(s9, 7983, (rd(s9, 6031)==1 && rd(s9, 3713)==23) ? 1 : 0) in
  // 41: C->S e0 seq=1 distinct from seq=0
  let s11 = derive_nonce(s10, 2656, 1, 3552) in
  let s12 = std_chacha20_xor_run(s11, 2624, 32, 1, 3552, 12, 3500, 14, 3720) in
  let s13 = ct_eq_n_run(s12, 3600, 3720, 14, 6032) in
  let s14 = wr(s13, 7984, rd(s13, 6032)==0 ? 1 : 0) in
  // 42: Wrong direction S key fails C->S tag
  let s15 = derive_nonce(s14, 2736, 0, 3552) in
  let s16 = copy_n(std_chacha20_block_run(s15, 2704, 32, 0, 3552, 12), 32, 3568, 32) in
  let s17 = std_poly1305_mac_run(build_mac_data(s16, 3540, 3600), 3568, 32, 3152, 48) in
  let s18 = ct_eq_n_run(s17, 96, 3616, 16, 6033) in
  wr(s18, 7985, rd(s18, 6033)==0 ? 1 : 0);

// Group 4c: Tampers, KeyUpdate epoch 1 & close_notify (checks 43..50 -> 7986..7993)
fn run_g4c(s:ints) -> ints =
  // 43: 1-bit CT tamper fails
  let s1 = derive_nonce(s, 2656, 0, 3552) in
  let s2 = copy_n(std_chacha20_block_run(s1, 2624, 32, 0, 3552, 12), 32, 3568, 32) in
  let s3 = wr(copy_n(s2, 3600, 3740, 14), 3740, rd(s2, 3600) ^ 1) in
  let s4 = ct_eq_n_run(std_poly1305_mac_run(build_mac_data(s3, 3540, 3740), 3568, 32, 3152, 48), 96, 3616, 16, 6034) in
  let s5 = wr(s4, 7986, rd(s4, 6034)==0 ? 1 : 0) in
  // 44: 1-bit AAD tamper fails
  let s6 = wr(w4(s5, 3760, 23, 3, 2, 0), 3764, 30) in
  let s7 = ct_eq_n_run(std_poly1305_mac_run(build_mac_data(s6, 3760, 3600), 3568, 32, 3152, 48), 96, 3616, 16, 6035) in
  let s8 = wr(s7, 7987, rd(s7, 6035)==0 ? 1 : 0) in
  // 45: KeyUpdate epoch 0->1
  let s9 = expand_label_run(s8, 2592, 32, 7, 2048, 0, 2752) in
  let s10 = expand_label_run(s9, 2752, 32, 8, 2048, 0, 2784) in
  let s11 = expand_label_run(s10, 2752, 12, 9, 2048, 0, 2816) in
  let s12 = ct_eq_n_run(put_exp_c_ap_1(s11, 3400), 2752, 3400, 32, 6036) in
  let s13 = ct_eq_n_run(put_exp_c_ap_k1(s12, 3400), 2784, 3400, 32, 6037) in
  let s14 = ct_eq_n_run(put_exp_c_ap_iv1(s13, 3400), 2816, 3400, 12, 6038) in
  wr(s14, 7988, (rd(s14, 6036)==1 && rd(s14, 6037)==1 && rd(s14, 6038)==1) ? 1 : 0);

fn run_g4d(s:ints) -> ints =
  // 46: C->S e1 seq=0 seal/open (reload pt_c after hkdf expand scratch)
  let s0 = wr(w4(put_pt_c(s, 3500), 3540, 23, 3, 3, 0), 3544, 30) in
  let s1 = derive_nonce(s0, 2816, 0, 3552) in
  let s2 = copy_n(std_chacha20_block_run(s1, 2784, 32, 0, 3552, 12), 32, 3568, 32) in
  let s3 = std_chacha20_xor_run(s2, 2784, 32, 1, 3552, 12, 3500, 14, 3780) in
  let s4 = copy_n(std_poly1305_mac_run(build_mac_data(s3, 3540, 3780), 3568, 32, 3152, 48), 96, 3796, 16) in
  let s5 = ct_eq_n_run(put_exp_cs1_ct(s4, 3400), 3780, 3400, 14, 6039) in
  let s6 = ct_eq_n_run(put_exp_cs1_tag(s5, 3400), 3796, 3400, 16, 6040) in
  let s7 = wr(s6, 7989, (rd(s6, 6039)==1 && rd(s6, 6040)==1) ? 1 : 0) in
  // 47: Cross-epoch e0 key fails e1 tag
  let s8 = derive_nonce(s7, 2656, 0, 3552) in
  let s9 = copy_n(std_chacha20_block_run(s8, 2624, 32, 0, 3552, 12), 32, 3568, 32) in
  let s10 = ct_eq_n_run(std_poly1305_mac_run(build_mac_data(s9, 3540, 3780), 3568, 32, 3152, 48), 96, 3796, 16, 6041) in
  let s11 = wr(s10, 7990, rd(s10, 6041)==0 ? 1 : 0) in
  // 48: Encrypted close_notify alert e1 seq=1 round-trip
  let s12 = put_pt_alert(s11, 3820) in
  let s13 = derive_nonce(s12, 2816, 1, 3552) in
  let s14 = std_chacha20_xor_run(s13, 2784, 32, 1, 3552, 12, 3820, 14, 3840) in
  let s15 = std_chacha20_xor_run(s14, 2784, 32, 1, 3552, 12, 3840, 14, 3860) in
  let s16 = wr(s15, 7991, (rd(s15, 3860)==1 && rd(s15, 3861)==0 && rd(s15, 3873)==21) ? 1 : 0) in
  // 49: close_notify alert class -> 0 & CLOSED state
  let s17 = wr(s16, 7992, (std_tls_alert_class(rd(s16, 3860), rd(s16, 3861))==0 && state_step_ok(6,7)==1) ? 1 : 0) in
  // 50: post-close_notify AppData rejected
  wr(s17, 7993, state_step_ok(7,5)==0 ? 1 : 0);

// Group 5: Replay window, 0-RTT & state machine (checks 51..60 -> 7994..8003)
fn run_g5(s:ints) -> ints =
  let s0 = ar_reset(s) in
  let s1 = ar_check(s0, 0, 6042) in
  let s2 = ar_check(s1, 0, 6043) in
  let s3 = wr(s2, 7994, (rd(s2, 6042)==1 && rd(s2, 6043)==0) ? 1 : 0) in
  let s4 = ar_check(ar_check(ar_check(ar_check(s3, 1, 6044), 5, 6045), 10, 6046), 3, 6047) in
  let s5 = wr(s4, 7995, (rd(s4,6044)==1 && rd(s4,6045)==1 && rd(s4,6046)==1 && rd(s4,6047)==1) ? 1 : 0) in
  let s6 = ar_check(s5, 3, 6048) in
  let s7 = wr(s6, 7996, rd(s6, 6048)==0 ? 1 : 0) in
  let s8 = ar_check(ar_check(ar_check(s7, 64, 6049), 4, 6050), 0, 6051) in
  wr(s8, 7997, (rd(s8,6049)==1 && rd(s8,6050)==1 && rd(s8,6051)==0) ? 1 : 0);

fn run_g5b(s9:ints) -> ints =
  let s10 = ar_check(s9, 0 - 1, 6052) in
  let s11 = wr(s10, 7998, rd(s10, 6052)==0 ? 1 : 0) in
  let s12 = ar_check(ar_reset(s11), 0, 7999) in
  let s13 = z0_check(z0_check(z0_reset(s12), 1, 100, 10000, 9001, 6053), 1, 10001, 10000, 9002, 6054) in
  let s14 = wr(s13, 8000, (rd(s13,6053)==1 && rd(s13,6054)==0) ? 1 : 0) in
  let s15 = z0_check(z0_check(s14, 1, 120, 10000, 9001, 6055), 1, 150, 10000, 9003, 6056) in
  let s16 = wr(s15, 8001, (rd(s15,6055)==0 && rd(s15,6056)==1) ? 1 : 0) in
  let s17 = z0_check(s16, 0, 50, 10000, 9004, 6057) in
  let s18 = wr(s17, 8002, rd(s17, 6057)==0 ? 1 : 0) in
  let sm = (state_step_ok(0,1)==1 && state_step_ok(1,2)==1 && state_step_ok(2,3)==1 && state_step_ok(3,4)==1 && state_step_ok(4,5)==1 && state_step_ok(5,6)==1 && state_step_ok(6,7)==1 && state_step_ok(0,5)==0 && state_step_ok(2,5)==0) ? 1 : 0 in
  wr(s18, 8003, sm);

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
  let s1 = wr(wr(wr(s, 7937, 0), 7938, 60), 7939, 0) in
  let s2 = iterate(sum_step, 60, s1) in
  let passed = rd(s2, 7937) in
  let lf = rd(s2, 7939) in
  let s3 = wr(s2, 7936, (passed == 60 && lf == 0) ? 1 : 0) in
  let s4 = group_all_ok_run(s3, 1, 26, 7940) in
  let s5 = group_all_ok_run(s4, 27, 10, 7941) in
  let s6 = group_all_ok_run(s5, 37, 24, 7942) in
  wr(s6, 7943, 1412510533); // 0x54313345 "T13E"

fn init_msgs(s:ints) -> ints =
  put_cv(put_ctm(put_ee(put_sh(put_ch(s, 3000), 3008), 3016), 3024), 3032);

fn main(s:ints) -> ints =
  let z = init_msgs(zero_range(s, 7936, 68)) in
  let a = run_g2(run_g1(z)) in
  let b = run_g3c(run_g3b(run_g3a(a))) in
  let c = run_g4d(run_g4c(run_g4b(run_g4a(b)))) in
  finalize_summary(run_g5b(run_g5(c)));
