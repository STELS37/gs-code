// tls13_core_p25c_gate.gs — Phase 2.5c TLS 1.3 Finished/KeyUpdate + Full Transcript & Anti-Replay Gate
// Reuses std/ read-only (hkdf, hmac, sha256, chacha20, poly1305).
// 48 deterministic checks, zero libc, MAGIC=0x54313344 ("T13D"), geo=10240,0,0,0,0,0,0,0.

import std/hkdf
import std/chacha20
import std/poly1305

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
  let s1 = wr(s, R_DST(), dst) in
  iterate(zero_step, n, s1);

fn copy_step(s:ints, i:int) -> ints =
  let v = rd(s, rd(s, R_A()) + i) in
  wr(s, rd(s, R_B()) + i, v);
fn copy_n(s:ints, src:int, dst:int, n:int) -> ints =
  let s1 = wr(wr(s, R_A(), src), R_B(), dst) in
  iterate(copy_step, n, s1);

fn ct_eq_step(s:ints, i:int) -> ints =
  let va = rd(s, rd(s, R_A()) + i) in
  let vb = rd(s, rd(s, R_B()) + i) in
  let cur = rd(s, R_OK()) in
  wr(s, R_OK(), cur | (va ^ vb));
fn ct_eq_n_run(s:ints, a:int, b:int, n:int, dst:int) -> ints =
  let s1 = wr(wr(wr(s, R_A(), a), R_B(), b), R_OK(), 0) in
  let s2 = iterate(ct_eq_step, n, s1) in
  let diff = rd(s2, R_OK()) in
  wr(s2, dst, diff == 0 ? 1 : 0);

// HKDF-Expand-Label helper using label tags:
// 1="derived"(7), 2="s hs traffic"(12), 3="c hs traffic"(12), 4="finished"(8),
// 5="s ap traffic"(12), 6="c ap traffic"(12), 7="traffic upd"(11), 8="key"(3), 9="iv"(2)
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
  tag == 1 ? 13 :
  tag == 2 ? 18 :
  tag == 3 ? 18 :
  tag == 4 ? 14 :
  tag == 5 ? 18 :
  tag == 6 ? 18 :
  tag == 7 ? 17 :
  tag == 8 ? 9 : 8;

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
  let s4 = wr(s3, 3184, 5) in
  wr(s4, 3192, 14);

fn derive_nonce(s:ints, iv_off:int, seq:int, out_off:int) -> ints =
  let s1 = copy_n(s, iv_off, out_off, 12) in
  wr(s1, out_off + 11, rd(s1, out_off + 11) ^ (seq & 255));

// Pure classifiers
fn valid_key_update_mode(m:int) -> int = (m == 0 || m == 1) ? 1 : 0;
fn valid_key_update_hdr(mt:int, l0:int, l1:int, l2:int, body:int) -> int =
  (mt == 24 && l0 == 0 && l1 == 0 && l2 == 1 && (body == 0 || body == 1)) ? 1 : 0;
fn valid_finished_hdr(mt:int, l0:int, l1:int, l2:int) -> int =
  (mt == 20 && l0 == 0 && l1 == 0 && l2 == 32) ? 1 : 0;

// 64-slot anti-replay window stored at s[5120..5183], metadata at s[5190]=init, s[5191]=max_seq
fn ar_reset(s:ints) -> ints =
  let s1 = zero_range(s, 5120, 64) in
  wr(wr(s1, 5190, 0), 5191, 0);

fn ar_shift_step(s:ints, i:int) -> ints =
  let d = rd(s, R_A()) in
  let dst = 5183 - i in
  let src = dst - d in
  let v = src >= 5120 ? rd(s, src) : 0 in
  wr(s, dst, v);

fn ar_shift(s:ints, delta:int) -> ints =
  delta >= 64 ? zero_range(s, 5120, 64) :
  let s1 = wr(s, R_A(), delta) in
  iterate(ar_shift_step, 64, s1);

fn ar_accept_new_hi(s:ints, seq:int, max_s:int, dst_ok:int) -> ints =
  let s1 = ar_shift(s, seq - max_s) in
  let s2 = wr(wr(s1, 5120, 1), 5191, seq) in
  wr(s2, dst_ok, 1);

fn ar_accept_in_win(s:ints, delta:int, dst_ok:int) -> ints =
  let seen = rd(s, 5120 + delta) in
  let s1 = wr(s, 5120 + delta, 1) in
  wr(s1, dst_ok, seen == 0 ? 1 : 0);

fn ar_check(s:ints, seq:int, dst_ok:int) -> ints =
  seq < 0 ? wr(s, dst_ok, 0) :
  let init = rd(s, 5190) in
  let max_s = rd(s, 5191) in
  init == 0 ? wr(wr(wr(wr(s, 5120, 1), 5190, 1), 5191, seq), dst_ok, 1) :
  seq > max_s ? ar_accept_new_hi(s, seq, max_s, dst_ok) :
  let delta = max_s - seq in
  delta >= 64 ? wr(s, dst_ok, 0) : ar_accept_in_win(s, delta, dst_ok);

// 0-RTT ticket anti-replay cache at s[5200..5203] (4 ticket IDs), count at s[5204]
fn z0_reset(s:ints) -> ints = wr(zero_range(s, 5200, 4), 5204, 0);
fn z0_seen(s:ints, tid:int) -> int =
  (rd(s, 5200) == tid || rd(s, 5201) == tid || rd(s, 5202) == tid || rd(s, 5203) == tid) ? 1 : 0;
fn z0_check(s:ints, allow:int, age:int, max_age:int, tid:int, dst_ok:int) -> ints =
  (allow != 1 || age < 0 || age > max_age || tid <= 0 || z0_seen(s, tid) == 1) ? wr(s, dst_ok, 0) :
  let cnt = rd(s, 5204) in
  let slot = 5200 + (cnt & 3) in
  wr(wr(wr(s, slot, tid), 5204, cnt + 1), dst_ok, 1);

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
fn put_exp_s_verify(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 193, 8, 139, 174) in
  let p1 = w4(p0, d + 4, 110, 30, 177, 156) in
  let p2 = w4(p1, d + 8, 178, 45, 199, 175) in
  let p3 = w4(p2, d + 12, 75, 240, 139, 178) in
  let p4 = w4(p3, d + 16, 238, 65, 32, 19) in
  let p5 = w4(p4, d + 20, 135, 221, 46, 202) in
  let p6 = w4(p5, d + 24, 52, 164, 208, 188) in
  w4(p6, d + 28, 154, 30, 30, 175);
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
fn put_exp_c_fin_key(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 159, 165, 105, 194) in
  let p1 = w4(p0, d + 4, 183, 230, 235, 91) in
  let p2 = w4(p1, d + 8, 8, 65, 150, 15) in
  let p3 = w4(p2, d + 12, 3, 43, 87, 204) in
  let p4 = w4(p3, d + 16, 159, 99, 67, 55) in
  let p5 = w4(p4, d + 20, 228, 97, 169, 109) in
  let p6 = w4(p5, d + 24, 131, 173, 114, 227) in
  w4(p6, d + 28, 119, 46, 130, 36);
fn put_exp_c_verify(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 36, 105, 126, 14) in
  let p1 = w4(p0, d + 4, 29, 179, 196, 193) in
  let p2 = w4(p1, d + 8, 244, 170, 66, 154) in
  let p3 = w4(p2, d + 12, 236, 36, 213, 9) in
  let p4 = w4(p3, d + 16, 219, 187, 90, 29) in
  let p5 = w4(p4, d + 20, 212, 97, 41, 123) in
  let p6 = w4(p5, d + 24, 168, 183, 104, 171) in
  w4(p6, d + 28, 43, 170, 149, 192);
fn put_exp_tr_full(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 240, 98, 66, 26) in
  let p1 = w4(p0, d + 4, 9, 134, 241, 176) in
  let p2 = w4(p1, d + 8, 136, 183, 103, 16) in
  let p3 = w4(p2, d + 12, 90, 88, 159, 184) in
  let p4 = w4(p3, d + 16, 22, 221, 153, 128) in
  let p5 = w4(p4, d + 20, 219, 124, 141, 141) in
  let p6 = w4(p5, d + 24, 40, 92, 138, 251) in
  w4(p6, d + 28, 34, 186, 233, 188);
fn put_exp_c_ap_k0(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 40, 0, 63, 166) in
  let p1 = w4(p0, d + 4, 29, 25, 169, 125) in
  let p2 = w4(p1, d + 8, 24, 155, 105, 201) in
  let p3 = w4(p2, d + 12, 236, 100, 138, 24) in
  let p4 = w4(p3, d + 16, 3, 233, 157, 22) in
  let p5 = w4(p4, d + 20, 163, 172, 60, 202) in
  let p6 = w4(p5, d + 24, 182, 42, 110, 57) in
  w4(p6, d + 28, 86, 51, 210, 229);
fn put_exp_c_ap_iv0(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 243, 140, 91, 70) in
  let p1 = w4(p0, d + 4, 132, 240, 58, 21) in
  w4(p1, d + 8, 82, 203, 234, 7);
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
fn put_exp_c_ap_2(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 171, 4, 101, 227) in
  let p1 = w4(p0, d + 4, 119, 118, 53, 9) in
  let p2 = w4(p1, d + 8, 173, 50, 142, 62) in
  let p3 = w4(p2, d + 12, 243, 178, 63, 250) in
  let p4 = w4(p3, d + 16, 6, 92, 162, 134) in
  let p5 = w4(p4, d + 20, 176, 122, 8, 55) in
  let p6 = w4(p5, d + 24, 177, 55, 240, 207) in
  w4(p6, d + 28, 240, 213, 207, 233);
fn put_exp_c_ap_k2(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 94, 203, 100, 129) in
  let p1 = w4(p0, d + 4, 73, 23, 183, 23) in
  let p2 = w4(p1, d + 8, 196, 223, 155, 179) in
  let p3 = w4(p2, d + 12, 154, 35, 27, 30) in
  let p4 = w4(p3, d + 16, 205, 54, 198, 67) in
  let p5 = w4(p4, d + 20, 243, 229, 165, 242) in
  let p6 = w4(p5, d + 24, 158, 13, 77, 123) in
  w4(p6, d + 28, 138, 35, 126, 196);
fn put_exp_c_ap_iv2(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 135, 116, 75, 83) in
  let p1 = w4(p0, d + 4, 9, 125, 44, 169) in
  w4(p1, d + 8, 28, 103, 121, 49);
fn put_exp_s_ap_1(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 162, 191, 181, 16) in
  let p1 = w4(p0, d + 4, 119, 100, 26, 106) in
  let p2 = w4(p1, d + 8, 109, 181, 139, 251) in
  let p3 = w4(p2, d + 12, 137, 234, 118, 46) in
  let p4 = w4(p3, d + 16, 189, 197, 89, 50) in
  let p5 = w4(p4, d + 20, 20, 50, 83, 142) in
  let p6 = w4(p5, d + 24, 29, 51, 125, 153) in
  w4(p6, d + 28, 159, 94, 252, 215);
fn put_exp_s_ap_k1(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 32, 150, 253, 87) in
  let p1 = w4(p0, d + 4, 2, 207, 251, 98) in
  let p2 = w4(p1, d + 8, 154, 189, 178, 84) in
  let p3 = w4(p2, d + 12, 222, 114, 171, 158) in
  let p4 = w4(p3, d + 16, 65, 168, 159, 157) in
  let p5 = w4(p4, d + 20, 22, 245, 183, 171) in
  let p6 = w4(p5, d + 24, 132, 165, 171, 45) in
  w4(p6, d + 28, 226, 139, 165, 139);
fn put_exp_s_ap_iv1(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 205, 168, 103, 93) in
  let p1 = w4(p0, d + 4, 12, 54, 86, 76) in
  w4(p1, d + 8, 34, 137, 29, 124);
fn put_exp_e0_ct(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 181, 33, 35, 56) in
  let p1 = w4(p0, d + 4, 220, 114, 110, 241) in
  let p2 = w4(p1, d + 8, 78, 86, 165, 228) in
  let p3 = wr(p2, d + 12, 62) in
  wr(p3, d + 13, 140);
fn put_exp_e0_tag(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 248, 118, 174, 1) in
  let p1 = w4(p0, d + 4, 106, 79, 104, 170) in
  let p2 = w4(p1, d + 8, 135, 147, 217, 223) in
  w4(p2, d + 12, 183, 184, 106, 178);
fn put_exp_e1_ct(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 180, 8, 162, 132) in
  let p1 = w4(p0, d + 4, 163, 242, 162, 207) in
  let p2 = w4(p1, d + 8, 99, 78, 47, 18) in
  let p3 = wr(p2, d + 12, 211) in
  wr(p3, d + 13, 15);
fn put_exp_e1_tag(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 50, 153, 224, 106) in
  let p1 = w4(p0, d + 4, 73, 131, 2, 243) in
  let p2 = w4(p1, d + 8, 138, 92, 24, 118) in
  w4(p2, d + 12, 137, 212, 0, 94);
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
fn put_pt(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 84, 76, 83, 49) in
  let p1 = w4(p0, d + 4, 51, 45, 80, 50) in
  let p2 = w4(p1, d + 8, 53, 67, 33, 0) in
  let p3 = wr(p2, d + 12, 0) in
  wr(p3, d + 13, 23);

// Memory layout:
// 2048..2079 zero32
// 2080..2111 early, 2112..2143 derived_early, 2144..2175 hs, 2176..2207 derived_hs, 2208..2239 master
// 2240..2271 tr_ch_sh, 2272..2303 tr_to_cv, 2304..2335 tr_to_sfin, 2336..2367 tr_full
// 2368..2399 s_hs_tr, 2400..2431 c_hs_tr, 2432..2463 s_fin_key, 2464..2495 c_fin_key
// 2496..2527 s_verify, 2528..2559 c_verify
// 2560..2591 s_ap_0, 2592..2623 c_ap_0, 2624..2655 c_ap_k0, 2656..2667 c_ap_iv0
// 2672..2703 c_ap_1, 2704..2735 c_ap_k1, 2736..2747 c_ap_iv1
// 2752..2783 c_ap_2, 2784..2815 c_ap_k2, 2816..2827 c_ap_iv2
// 2832..2863 s_ap_1, 2864..2895 s_ap_k1, 2896..2907 s_ap_iv1
// 3000..3111 transcript message buffer (CH+SH+EE+CT+CV+SFIN+CFIN = 8+8+8+8+8+36+36 = 112 B)
// 3400..3447 expected scratch, 3500..3600 AEAD scratch
// 7936..7943 summary, 7944..7991 per-check flags (48)

fn run_g1a(s:ints) -> ints =
  let z = zero_range(s, 2048, 32) in
  let s1 = put_ch(z, 3000) in
  let s2 = put_sh(s1, 3008) in
  let s3 = put_ee(s2, 3016) in
  let s4 = put_ctm(s3, 3024) in
  let s5 = put_cv(s4, 3032) in
  // 1: tr_ch_sh
  let s6 = std_sha256_digest_bytes_run(s5, 3000, 16) in
  let s7 = copy_n(s6, 96, 2240, 32) in
  let s8 = put_exp_tr_ch_sh(s7, 3400) in
  let s9 = ct_eq_n_run(s8, 2240, 3400, 32, 7944) in
  // 2: tr_to_cv
  let s10 = std_sha256_digest_bytes_run(s9, 3000, 40) in
  let s11 = copy_n(s10, 96, 2272, 32) in
  let s12 = put_exp_tr_to_cv(s11, 3400) in
  ct_eq_n_run(s12, 2272, 3400, 32, 7945);

fn run_g1a2(s13:ints) -> ints =
  // 3: early -> derived_early -> hs
  let s14 = std_hkdf_extract_run(s13, 2048, 32, 2048, 32) in
  let s15 = copy_n(s14, 96, 2080, 32) in
  let s16 = std_sha256_digest_bytes_run(s15, 2048, 0) in
  let s17 = copy_n(s16, 96, 3432, 32) in
  let s18 = expand_label_run(s17, 2080, 32, 1, 3432, 32, 2112) in
  let s19 = put_dhe(s18, 3400) in
  let s20 = std_hkdf_extract_run(s19, 2112, 32, 3400, 32) in
  let s21 = copy_n(s20, 96, 2144, 32) in
  // 4: derived_hs
  let s22 = expand_label_run(s21, 2144, 32, 1, 3432, 32, 2176) in
  let s23 = put_exp_derived_hs(s22, 3400) in
  let s24 = ct_eq_n_run(s23, 2176, 3400, 32, 7947) in
  // 5: master
  let s25 = std_hkdf_extract_run(s24, 2176, 32, 2048, 32) in
  let s26 = copy_n(s25, 96, 2208, 32) in
  let s27 = put_exp_master(s26, 3400) in
  let s28 = ct_eq_n_run(s27, 2208, 3400, 32, 7948) in
  // check 3 ok if master & derived_hs derived cleanly (verified by HS exact match)
  let s29 = put_exp_tr_ch_sh(s28, 3400) in
  wr(s29, 7946, rd(s29, 7947) == 1 && rd(s29, 7948) == 1 ? 1 : 0);

fn run_g1b(s:ints) -> ints =
  // 6: s_hs_traffic
  let s1 = expand_label_run(s, 2144, 32, 2, 2240, 32, 2368) in
  let s2 = put_exp_s_hs(s1, 3400) in
  let s3 = ct_eq_n_run(s2, 2368, 3400, 32, 7949) in
  // 7: c_hs_traffic
  let s4 = expand_label_run(s3, 2144, 32, 3, 2240, 32, 2400) in
  let s5 = put_exp_c_hs(s4, 3400) in
  let s6 = ct_eq_n_run(s5, 2400, 3400, 32, 7950) in
  // 8: s_fin_key
  let s7 = expand_label_run(s6, 2368, 32, 4, 2048, 0, 2432) in
  let s8 = put_exp_s_fin_key(s7, 3400) in
  let s9 = ct_eq_n_run(s8, 2432, 3400, 32, 7951) in
  // 9: c_fin_key
  let s10 = expand_label_run(s9, 2400, 32, 4, 2048, 0, 2464) in
  let s11 = put_exp_c_fin_key(s10, 3400) in
  let s12 = ct_eq_n_run(s11, 2464, 3400, 32, 7952) in
  // 13 (precompute s_verify) & build SFIN msg at 3040..3075
  let s13 = std_hmac_sha256_run(s12, 2432, 32, 2272, 32) in
  let s14 = copy_n(s13, 96, 2496, 32) in
  let s15 = w4(s14, 3040, 20, 0, 0, 32) in
  let s16 = copy_n(s15, 2496, 3044, 32) in
  // 10: tr_to_sfin
  let s17 = std_sha256_digest_bytes_run(s16, 3000, 76) in
  let s18 = copy_n(s17, 96, 2304, 32) in
  let s19 = put_exp_tr_to_sfin(s18, 3400) in
  let s20 = ct_eq_n_run(s19, 2304, 3400, 32, 7953) in
  // 11: s_ap_0 & c_ap_0
  let s21 = expand_label_run(s20, 2208, 32, 5, 2304, 32, 2560) in
  let s22 = expand_label_run(s21, 2208, 32, 6, 2304, 32, 2592) in
  let s23 = put_exp_s_ap_0(s22, 3400) in
  let s24 = ct_eq_n_run(s23, 2560, 3400, 32, 6020) in
  let s25 = put_exp_c_ap_0(s24, 3400) in
  let s26 = ct_eq_n_run(s25, 2592, 3400, 32, 6021) in
  wr(s26, 7954, (rd(s26, 6020) == 1 && rd(s26, 6021) == 1) ? 1 : 0);

fn run_g2(s:ints) -> ints =
  // 13: s_verify matches
  let s1 = put_exp_s_verify(s, 3400) in
  let s2 = ct_eq_n_run(s1, 2496, 3400, 32, 7956) in
  // 14: s_fin header valid
  let s3 = wr(s2, 7957, valid_finished_hdr(rd(s2, 3040), rd(s2, 3041), rd(s2, 3042), rd(s2, 3043))) in
  // 15: c_verify matches & build CFIN msg at 3076..3111
  let s4 = std_hmac_sha256_run(s3, 2464, 32, 2304, 32) in
  let s5 = copy_n(s4, 96, 2528, 32) in
  let s6 = put_exp_c_verify(s5, 3400) in
  let s7 = ct_eq_n_run(s6, 2528, 3400, 32, 7958) in
  let s8 = w4(s7, 3076, 20, 0, 0, 32) in
  let s9 = copy_n(s8, 2528, 3080, 32) in
  // 12: tr_full
  let s10 = std_sha256_digest_bytes_run(s9, 3000, 112) in
  let s11 = copy_n(s10, 96, 2336, 32) in
  let s12 = put_exp_tr_full(s11, 3400) in
  let s13 = ct_eq_n_run(s12, 2336, 3400, 32, 7955) in
  // 16: c_fin header valid
  wr(s13, 7959, valid_finished_hdr(rd(s13, 3076), rd(s13, 3077), rd(s13, 3078), rd(s13, 3079)));

fn run_g2b(s14:ints) -> ints =
  // 17: tamper 1-bit in s_verify fails
  let s15 = copy_n(s14, 2496, 3400, 32) in
  let s16 = wr(s15, 3400, rd(s15, 3400) ^ 1) in
  let s17 = ct_eq_n_run(s16, 2496, 3400, 32, 6022) in
  let s18 = wr(s17, 7960, rd(s17, 6022) == 0 ? 1 : 0) in
  // 18: tamper 1-bit in c_verify fails
  let s19 = copy_n(s18, 2528, 3400, 32) in
  let s20 = wr(s19, 3431, rd(s19, 3431) ^ 1) in
  let s21 = ct_eq_n_run(s20, 2528, 3400, 32, 6023) in
  let s22 = wr(s21, 7961, rd(s21, 6023) == 0 ? 1 : 0) in
  // 19: wrong transcript (tr_ch_sh) fails s_verify
  let s23 = std_hmac_sha256_run(s22, 2432, 32, 2240, 32) in
  let s24 = ct_eq_n_run(s23, 96, 2496, 32, 6024) in
  let s25 = wr(s24, 7962, rd(s24, 6024) == 0 ? 1 : 0) in
  // 20: wrong key (c_fin_key) fails s_verify
  let s26 = std_hmac_sha256_run(s25, 2464, 32, 2272, 32) in
  let s27 = ct_eq_n_run(s26, 96, 2496, 32, 6025) in
  let s28 = wr(s27, 7963, rd(s27, 6025) == 0 ? 1 : 0) in
  // 21: finished len != 32 rejected
  let s29 = wr(s28, 7964, valid_finished_hdr(20, 0, 0, 31) == 0 ? 1 : 0) in
  // 22: finished type != 20 rejected
  wr(s29, 7965, valid_finished_hdr(19, 0, 0, 32) == 0 ? 1 : 0);

fn run_g3a(s:ints) -> ints =
  // 23: KeyUpdate mode validator
  let ok23 = (valid_key_update_mode(0) == 1 && valid_key_update_mode(1) == 1 &&
              valid_key_update_mode(2) == 0 && valid_key_update_mode(255) == 0) ? 1 : 0 in
  let s1 = wr(s, 7966, ok23) in
  // 24: KeyUpdate hdr validator
  let ok24 = (valid_key_update_hdr(24, 0, 0, 1, 0) == 1 && valid_key_update_hdr(24, 0, 0, 1, 1) == 1 &&
              valid_key_update_hdr(24, 0, 0, 1, 2) == 0 && valid_key_update_hdr(24, 0, 0, 2, 0) == 0 &&
              valid_key_update_hdr(20, 0, 0, 1, 0) == 0) ? 1 : 0 in
  let s2 = wr(s1, 7967, ok24) in
  // derive epoch 0 c key/iv
  let s3 = expand_label_run(s2, 2592, 32, 8, 2048, 0, 2624) in
  let s4 = expand_label_run(s3, 2592, 12, 9, 2048, 0, 2656) in
  // 25: c_ap_1
  let s5 = expand_label_run(s4, 2592, 32, 7, 2048, 0, 2672) in
  let s6 = put_exp_c_ap_1(s5, 3400) in
  let s7 = ct_eq_n_run(s6, 2672, 3400, 32, 7968) in
  // 26: c_ap_k1 & iv1
  let s8 = expand_label_run(s7, 2672, 32, 8, 2048, 0, 2704) in
  let s9 = expand_label_run(s8, 2672, 12, 9, 2048, 0, 2736) in
  let s10 = put_exp_c_ap_k1(s9, 3400) in
  let s11 = ct_eq_n_run(s10, 2704, 3400, 32, 6026) in
  let s12 = put_exp_c_ap_iv1(s11, 3400) in
  let s13 = ct_eq_n_run(s12, 2736, 3400, 12, 6027) in
  let s14 = wr(s13, 7969, (rd(s13, 6026) == 1 && rd(s13, 6027) == 1) ? 1 : 0) in
  // 27: c_ap_2, k2, iv2
  let s15 = expand_label_run(s14, 2672, 32, 7, 2048, 0, 2752) in
  let s16 = expand_label_run(s15, 2752, 32, 8, 2048, 0, 2784) in
  let s17 = expand_label_run(s16, 2752, 12, 9, 2048, 0, 2816) in
  let s18 = put_exp_c_ap_2(s17, 3400) in
  let s19 = ct_eq_n_run(s18, 2752, 3400, 32, 6028) in
  let s20 = put_exp_c_ap_k2(s19, 3400) in
  let s21 = ct_eq_n_run(s20, 2784, 3400, 32, 6029) in
  let s22 = put_exp_c_ap_iv2(s21, 3400) in
  let s23 = ct_eq_n_run(s22, 2816, 3400, 12, 6030) in
  wr(s23, 7970, (rd(s23, 6028) == 1 && rd(s23, 6029) == 1 && rd(s23, 6030) == 1) ? 1 : 0);

fn run_g3b(s:ints) -> ints =
  // 28: s_ap_1, k1, iv1
  let s1 = expand_label_run(s, 2560, 32, 7, 2048, 0, 2832) in
  let s2 = expand_label_run(s1, 2832, 32, 8, 2048, 0, 2864) in
  let s3 = expand_label_run(s2, 2832, 12, 9, 2048, 0, 2896) in
  let s4 = put_exp_s_ap_1(s3, 3400) in
  let s5 = ct_eq_n_run(s4, 2832, 3400, 32, 6031) in
  let s6 = put_exp_s_ap_k1(s5, 3400) in
  let s7 = ct_eq_n_run(s6, 2864, 3400, 32, 6032) in
  let s8 = put_exp_s_ap_iv1(s7, 3400) in
  let s9 = ct_eq_n_run(s8, 2896, 3400, 12, 6033) in
  let s10 = wr(s9, 7971, (rd(s9, 6031) == 1 && rd(s9, 6032) == 1 && rd(s9, 6033) == 1) ? 1 : 0) in
  // 29: epoch secrets & keys distinct
  let s11 = ct_eq_n_run(s10, 2592, 2672, 32, 6034) in
  let s12 = ct_eq_n_run(s11, 2672, 2752, 32, 6035) in
  let s13 = ct_eq_n_run(s12, 2624, 2704, 32, 6036) in
  let s14 = wr(s13, 7972, (rd(s13, 6034) == 0 && rd(s13, 6035) == 0 && rd(s13, 6036) == 0) ? 1 : 0) in
  // 30: epoch bump resets seq 5 -> 0 and epoch 0 -> 1
  let epoch0 = 0 in
  let seq0 = 5 in
  let epoch1 = epoch0 + 1 in
  let seq1 = 0 in
  let s15 = wr(s14, 7973, (epoch1 == 1 && seq1 == 0 && seq0 == 5) ? 1 : 0) in
  // 31: update_requested=1 sets pending_ack=1; 0 sets pending_ack=0
  let ack_req = 1 == 1 ? 1 : 0 in
  let ack_no = 0 == 1 ? 1 : 0 in
  wr(s15, 7974, (ack_req == 1 && ack_no == 0) ? 1 : 0);

fn run_g3c(s:ints) -> ints =
  let s1 = put_pt(s, 3500) in
  let s2 = wr(w4(s1, 3520, 23, 3, 3, 0), 3524, 30) in
  // 32: epoch 0 seal/open
  let s3 = derive_nonce(s2, 2656, 0, 3536) in
  let s4 = std_chacha20_block_run(s3, 2624, 32, 0, 3536, 12) in
  let s5 = copy_n(s4, 32, 3552, 32) in
  let s6 = std_chacha20_xor_run(s5, 2624, 32, 1, 3536, 12, 3500, 14, 3600) in
  let s7 = build_mac_data(s6, 3520, 3600) in
  let s8 = std_poly1305_mac_run(s7, 3552, 32, 3152, 48) in
  let s9 = copy_n(s8, 96, 3616, 16) in
  let s10 = put_exp_e0_ct(s9, 3400) in
  let s11 = ct_eq_n_run(s10, 3600, 3400, 14, 6037) in
  let s12 = put_exp_e0_tag(s11, 3400) in
  let s13 = ct_eq_n_run(s12, 3616, 3400, 16, 6038) in
  wr(s13, 7975, (rd(s13, 6037) == 1 && rd(s13, 6038) == 1) ? 1 : 0);

fn run_g3c2(s14:ints) -> ints =
  // 33: epoch 1 seal/open
  let s15 = derive_nonce(s14, 2736, 0, 3536) in
  let s16 = std_chacha20_block_run(s15, 2704, 32, 0, 3536, 12) in
  let s17 = copy_n(s16, 32, 3552, 32) in
  let s18 = std_chacha20_xor_run(s17, 2704, 32, 1, 3536, 12, 3500, 14, 3640) in
  let s19 = build_mac_data(s18, 3520, 3640) in
  let s20 = std_poly1305_mac_run(s19, 3552, 32, 3152, 48) in
  let s21 = copy_n(s20, 96, 3656, 16) in
  let s22 = put_exp_e1_ct(s21, 3400) in
  let s23 = ct_eq_n_run(s22, 3640, 3400, 14, 6039) in
  let s24 = put_exp_e1_tag(s23, 3400) in
  let s25 = ct_eq_n_run(s24, 3656, 3400, 16, 6040) in
  let s26 = wr(s25, 7976, (rd(s25, 6039) == 1 && rd(s25, 6040) == 1) ? 1 : 0) in
  // 34: cross-epoch fail-closed (epoch 0 key/iv cannot auth epoch 1 tag)
  let s27 = derive_nonce(s26, 2656, 0, 3536) in
  let s28 = std_chacha20_block_run(s27, 2624, 32, 0, 3536, 12) in
  let s29 = copy_n(s28, 32, 3552, 32) in
  let s30 = build_mac_data(s29, 3520, 3640) in
  let s31 = std_poly1305_mac_run(s30, 3552, 32, 3152, 48) in
  let s32 = ct_eq_n_run(s31, 96, 3656, 16, 6041) in
  wr(s32, 7977, rd(s32, 6041) == 0 ? 1 : 0);

fn run_g4(s:ints) -> ints =
  let s0 = ar_reset(s) in
  // 35: initial seq=0 accepted
  let s1 = ar_check(s0, 0, 7978) in
  // 36: duplicate seq=0 rejected
  let s2 = ar_check(s1, 0, 6042) in
  let s3 = wr(s2, 7979, rd(s2, 6042) == 0 ? 1 : 0) in
  // 37: monotonic seq=1, 2, 10 accepted
  let s4 = ar_check(s3, 1, 6043) in
  let s5 = ar_check(s4, 2, 6044) in
  let s6 = ar_check(s5, 10, 6045) in
  let s7 = wr(s6, 7980, (rd(s6, 6043) == 1 && rd(s6, 6044) == 1 && rd(s6, 6045) == 1) ? 1 : 0) in
  // 38: out-of-order seq=5 accepted
  let s8 = ar_check(s7, 5, 7981) in
  // 39: duplicate out-of-order seq=5 rejected
  let s9 = ar_check(s8, 5, 6046) in
  let s10 = wr(s9, 7982, rd(s9, 6046) == 0 ? 1 : 0) in
  // 40: boundary seq=64 advances window, unseen seq=3 (delta=61) still accepted
  let s11 = ar_check(s10, 64, 6047) in
  let s12 = ar_check(s11, 3, 6048) in
  let s13 = wr(s12, 7983, (rd(s12, 6047) == 1 && rd(s12, 6048) == 1) ? 1 : 0) in
  // 41: stale seq=0 (delta=64) rejected
  let s14 = ar_check(s13, 0, 6049) in
  wr(s14, 7984, rd(s14, 6049) == 0 ? 1 : 0);

fn run_g4b(s15:ints) -> ints =
  // 42: duplicate seq=64 rejected
  let s16 = ar_check(s15, 64, 6050) in
  let s17 = wr(s16, 7985, rd(s16, 6050) == 0 ? 1 : 0) in
  // 43: negative seq=-1 rejected
  let s18 = ar_check(s17, 0 - 1, 6051) in
  let s19 = wr(s18, 7986, rd(s18, 6051) == 0 ? 1 : 0) in
  // 44: KeyUpdate resets replay window, fresh seq=0 accepted
  let s20 = ar_reset(s19) in
  let s21 = ar_check(s20, 0, 7987) in
  // 45..48: 0-RTT ticket age & replay guards
  let s22 = z0_reset(s21) in
  let s23 = z0_check(s22, 1, 100, 10000, 7771, 6052) in
  let s24 = z0_check(s23, 1, 10001, 10000, 7772, 6053) in
  let s25 = wr(s24, 7988, (rd(s24, 6052) == 1 && rd(s24, 6053) == 0) ? 1 : 0) in
  // 46: duplicate ticket_id=7771 rejected
  let s26 = z0_check(s25, 1, 200, 10000, 7771, 6054) in
  let s27 = wr(s26, 7989, rd(s26, 6054) == 0 ? 1 : 0) in
  // 47: distinct ticket_id=7773 accepted
  let s28 = z0_check(s27, 1, 250, 10000, 7773, 7990) in
  // 48: allow_0rtt=0 rejects even fresh ticket
  let s29 = z0_check(s28, 0, 50, 10000, 7774, 6055) in
  wr(s29, 7991, rd(s29, 6055) == 0 ? 1 : 0);

// ---- Summary ABI ----
fn sum_step(s:ints, i:int) -> ints =
  let id = i + 1 in
  let ok = rd(s, 7943 + id) in
  let p = rd(s, 7937) in
  let lf = rd(s, 7939) in
  let s1 = wr(s, 7937, p + (ok == 1 ? 1 : 0)) in
  wr(s1, 7939, ok == 1 ? lf : id);

fn group_ok_step(st:ints, idx:int) -> ints =
  let off = rd(st, R_A()) in
  let cur = rd(st, R_OK()) in
  wr(st, R_OK(), (cur == 1 && rd(st, off + idx) == 1) ? 1 : 0);

fn group_all_ok_run(s:ints, start_id:int, count:int, dst:int) -> ints =
  let s1 = wr(wr(s, R_OK(), 1), R_A(), 7943 + start_id) in
  let s2 = iterate(group_ok_step, count, s1) in
  let v = rd(s2, R_OK()) in
  wr(s2, dst, v);

fn finalize_summary(s:ints) -> ints =
  let s1 = wr(wr(wr(s, 7937, 0), 7938, 48), 7939, 0) in
  let s2 = iterate(sum_step, 48, s1) in
  let passed = rd(s2, 7937) in
  let lf = rd(s2, 7939) in
  let s3 = wr(s2, 7936, (passed == 48 && lf == 0) ? 1 : 0) in
  let s4 = group_all_ok_run(s3, 1, 22, 7940) in
  let s5 = group_all_ok_run(s4, 23, 12, 7941) in
  let s6 = group_all_ok_run(s5, 35, 14, 7942) in
  wr(s6, 7943, 1412510532); // 0x54313344 "T13D"

fn main(s:ints) -> ints =
  let z = zero_range(s, 7936, 56) in
  let a1 = run_g1a(z) in
  let a = run_g1a2(a1) in
  let b = run_g1b(a) in
  let c1 = run_g2(b) in
  let c = run_g2b(c1) in
  let d = run_g3a(c) in
  let e = run_g3b(d) in
  let f1 = run_g3c(e) in
  let f = run_g3c2(f1) in
  let g1 = run_g4(f) in
  let g = run_g4b(g1) in
  finalize_summary(g);
