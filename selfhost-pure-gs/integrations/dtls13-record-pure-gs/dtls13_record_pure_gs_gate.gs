// Autonomous deterministic Pure-GS zero-libc RFC 9147 DTLS 1.3 record framing & anti-replay guard.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
// No signed i32 bit-31 shifts; unsigned byte checks throughout.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..511]     : scratch input record bytes (0..255)
//   s[1000]       : ok (1/0)
//   s[1001]       : err_code (0=OK)
//   s[1002]       : record_kind (1=DTLSPlaintext, 2=DTLSCiphertext)
//   s[1003]       : content_type (plaintext) or unified_b0 (ciphertext)
//   s[1004]       : epoch
//   s[1005]       : seq_lo
//   s[1006]       : payload_len
//   s[1007]       : cid_len
//   s[1008]       : hdr_len
//   s[1009]       : c_bit
//   s[1010]       : s_bit
//   s[1011]       : l_bit
//   s[1012]       : version
//   s[2100..2103] : replay_init[epoch 0..3]
//   s[2110..2113] : replay_max[epoch 0..3]
//   s[2200..2455] : replay_win[epoch*64 + (seq % 64)] = seq + 1
//   s[2500..2543] : per-check diagnostic err_code (checks 0..43)
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: pt_ok (0..14), 7941: uf_ok (15..29), 7942: rp_ok (30..43)
//     7943: magic (0x44544C33 = 1146375219 "DTL3")
//   s[7944..7987] : per-check PASS flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, code:int) -> ints = w(w(s, 1000, 0), 1001, code);

fn reset_res(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    1000, 0), 1001, 0), 1002, 0), 1003, 0),
    1004, 0), 1005, 0), 1006, 0), 1007, 0),
    1008, 0), 1009, 0), 1010, 0), 1011, 0), 1012, 0);

fn clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_buf(s:ints, n:int) -> ints = iterate(clr_step, n, s, 0);
fn clr_replay(s:ints) -> ints =
  iterate(clr_step, 256, iterate(clr_step, 4, iterate(clr_step, 4, s, 2100), 2110), 2200);

fn is_valid_pt_ct(ct:int) -> int =
  (ct == 20 || ct == 21 || ct == 22 || ct == 24 || ct == 25) ? 1 : 0;

// === Record check result (0-based idx 0..43) ===
fn __l_rec3(s:ints, idx:int, ok:int, err:int, cur_passed:int, cur_total:int, cur_ff:int) -> ints =
  w(w(w(w(w(s,
    7944 + idx, ok),
    2500 + idx, err),
    7937, cur_passed + ok),
    7938, cur_total + 1),
    7939, (ok == 0 && cur_ff == -1) ? idx : cur_ff);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec3(s, idx, ok, r(s, 1001), r(s, 7937), r(s, 7938), r(s, 7939));

fn chk_err(s:ints, idx:int, exp_err:int) -> ints =
  rec(s, idx, (r(s, 1000) == 0 && r(s, 1001) == exp_err) ? 1 : 0);

fn chk_ok(s:ints, idx:int) -> ints =
  rec(s, idx, r(s, 1000) == 1 ? 1 : 0);

fn chk_pt(s:ints, idx:int, ct:int, ep:int, seq:int, plen:int) -> ints =
  rec(s, idx, (r(s, 1000) == 1 && r(s, 1002) == 1 && r(s, 1003) == ct && r(s, 1004) == ep && r(s, 1005) == seq && r(s, 1006) == plen) ? 1 : 0);

fn chk_uf(s:ints, idx:int, ep:int, seq:int, plen:int, cid_len:int, hdr_len:int, c_bit:int, s_bit:int, l_bit:int) -> ints =
  rec(s, idx, (r(s, 1000) == 1 && r(s, 1002) == 2 && r(s, 1004) == ep && r(s, 1005) == seq && r(s, 1006) == plen && r(s, 1007) == cid_len && r(s, 1008) == hdr_len && r(s, 1009) == c_bit && r(s, 1010) == s_bit && r(s, 1011) == l_bit) ? 1 : 0);

// === DTLSPlaintext (RFC 9147 §4) ===
fn __l_pt_ok(s:ints, ct:int, ver:int, epoch:int, seq_lo:int, plen:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(s,
    1000, 1), 1001, 0), 1002, 1), 1003, ct),
    1004, epoch), 1005, seq_lo), 1006, plen),
    1007, 0), 1008, 13), 1012, ver);

fn __l_pt_check(s:ints, total_len:int, ct:int, ver:int, epoch:int, seq_hi:int, seq_mid:int, seq_bot:int, plen:int) -> ints =
  is_valid_pt_ct(ct) == 0 ? set_err(s, 102) :
  ver != 65277 ? set_err(s, 103) :
  plen > 16384 ? set_err(s, 104) :
  total_len != 13 + plen ? set_err(s, 105) :
  (seq_hi > 0 || seq_mid >= 32768) ? set_err(s, 107) :
  __l_pt_ok(s, ct, ver, epoch, (seq_mid * 65536) + seq_bot, plen);

fn __l_parse_pt(s:ints, total_len:int) -> ints =
  total_len < 13 ? set_err(s, 101) :
  __l_pt_check(s, total_len,
    r(s, 0),
    (r(s, 1) * 256) + r(s, 2),
    (r(s, 3) * 256) + r(s, 4),
    (r(s, 5) * 256) + r(s, 6),
    (r(s, 7) * 256) + r(s, 8),
    (r(s, 9) * 256) + r(s, 10),
    (r(s, 11) * 256) + r(s, 12));

fn parse_pt(s:ints, total_len:int) -> ints =
  __l_parse_pt(reset_res(s), total_len);

// === DTLSCiphertext Unified Header 001CSLEE (RFC 9147 §4) ===
fn __l_uf_ok(s:ints, b0:int, epoch:int, seq_lo:int, plen:int, cid_len:int, hdr_len:int, c_bit:int, s_bit:int, l_bit:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(s,
    1000, 1), 1001, 0), 1002, 2), 1003, b0),
    1004, epoch), 1005, seq_lo), 1006, plen),
    1007, cid_len), 1008, hdr_len),
    1009, c_bit), 1010, s_bit), 1011, l_bit);

fn __l_uf_body(s:ints, total_len:int, b0:int, epoch:int, cid_len:int, c_bit:int, s_bit:int, l_bit:int, hdr_len:int, seq_lo:int, plen:int) -> ints =
  plen > 16384 ? set_err(s, 205) :
  plen == 0 ? set_err(s, 207) :
  total_len != hdr_len + plen ? set_err(s, 206) :
  __l_uf_ok(s, b0, epoch, seq_lo, plen, cid_len, hdr_len, c_bit, s_bit, l_bit);

fn __l_uf_hdr2(s:ints, total_len:int, b0:int, epoch:int, cid_len:int, c_bit:int, s_bit:int, l_bit:int, hdr_len:int, seq_off:int, seq_bytes:int) -> ints =
  total_len < hdr_len ? set_err(s, 204) :
  __l_uf_body(s, total_len, b0, epoch, cid_len, c_bit, s_bit, l_bit, hdr_len,
    s_bit == 1 ? ((r(s, seq_off) * 256) + r(s, seq_off + 1)) : r(s, seq_off),
    l_bit == 1 ? ((r(s, seq_off + seq_bytes) * 256) + r(s, seq_off + seq_bytes + 1)) : (total_len - hdr_len));

fn __l_uf_hdr(s:ints, total_len:int, b0:int, epoch:int, cid_len:int, c_bit:int, s_bit:int, l_bit:int) -> ints =
  __l_uf_hdr2(s, total_len, b0, epoch, cid_len, c_bit, s_bit, l_bit,
    1 + cid_len + (s_bit == 1 ? 2 : 1) + (l_bit == 1 ? 2 : 0),
    1 + cid_len,
    s_bit == 1 ? 2 : 1);

fn __l_uf_check2(s:ints, total_len:int, b0:int, epoch:int, cid_len:int, c_bit:int, s_bit:int, l_bit:int) -> ints =
  (cid_len < 0 || cid_len > 20) ? set_err(s, 203) :
  __l_uf_hdr(s, total_len, b0, epoch, cid_len, c_bit, s_bit, l_bit);

fn __l_uf_check(s:ints, total_len:int, cfg_cid_len:int, b0:int) -> ints =
  (b0 < 32 || b0 > 63) ? set_err(s, 202) :
  __l_uf_check2(s, total_len, b0, b0 & 3, ((b0 >> 4) & 1) == 1 ? cfg_cid_len : 0, (b0 >> 4) & 1, (b0 >> 3) & 1, (b0 >> 2) & 1);

fn __l_parse_uf(s:ints, total_len:int, cfg_cid_len:int) -> ints =
  total_len < 1 ? set_err(s, 201) : __l_uf_check(s, total_len, cfg_cid_len, r(s, 0));

fn parse_uf(s:ints, total_len:int, cfg_cid_len:int) -> ints =
  __l_parse_uf(reset_res(s), total_len, cfg_cid_len);

// === O(1) 64-packet sliding window anti-replay per epoch (0..3) ===
fn __l_rp_accept(s:ints, slot:int, seq:int) -> ints =
  w(w(w(s, slot, seq + 1), 1000, 1), 1001, 0);

fn __l_rp_adv(s:ints, epoch:int, slot:int, seq:int) -> ints =
  __l_rp_accept(w(w(s, 2100 + epoch, 1), 2110 + epoch, seq), slot, seq);

fn __l_rp_eval(s:ints, epoch:int, seq:int, init:int, cur_max:int, slot:int, stored:int) -> ints =
  init == 0 ? __l_rp_adv(s, epoch, slot, seq) :
  seq > cur_max ? __l_rp_adv(s, epoch, slot, seq) :
  (cur_max - seq) >= 64 ? set_err(s, 303) :
  stored == (seq + 1) ? set_err(s, 304) :
  __l_rp_accept(s, slot, seq);

fn replay_check(s:ints, epoch:int, seq:int) -> ints =
  (epoch < 0 || epoch > 3) ? set_err(s, 301) :
  seq < 0 ? set_err(s, 302) :
  __l_rp_eval(s, epoch, seq,
    r(s, 2100 + epoch),
    r(s, 2110 + epoch),
    2200 + (epoch * 64) + (seq % 64),
    r(s, 2200 + (epoch * 64) + (seq % 64)));

// === Header writer helper ===
fn wr_pt(s:ints, ct:int, ver:int, epoch:int, seq_lo:int, plen:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    0, ct),
    1, (ver >> 8) & 255),
    2, ver & 255),
    3, (epoch >> 8) & 255),
    4, epoch & 255),
    5, 0),
    6, 0),
    7, (seq_lo >> 24) & 255),
    8, (seq_lo >> 16) & 255),
    9, (seq_lo >> 8) & 255),
    10, seq_lo & 255),
    11, (plen >> 8) & 255),
    12, plen & 255);

// === Test Group 1: DTLSPlaintext (checks 0..14) ===
fn test_pt_0_to_4(s:ints) -> ints =
  let r0 = chk_pt(parse_pt(wr_pt(clr_buf(s, 32), 22, 65277, 0, 1, 4), 17), 0, 22, 0, 1, 4) in
  let r1 = chk_pt(parse_pt(wr_pt(r0, 20, 65277, 0, 2, 1), 14), 1, 20, 0, 2, 1) in
  let r2 = chk_pt(parse_pt(wr_pt(r1, 21, 65277, 0, 3, 2), 15), 2, 21, 0, 3, 2) in
  let r3 = chk_pt(parse_pt(wr_pt(r2, 24, 65277, 0, 4, 8), 21), 3, 24, 0, 4, 8) in
  chk_pt(parse_pt(wr_pt(r3, 25, 65277, 0, 5, 10), 23), 4, 25, 0, 5, 10);

fn test_pt_5_to_9(s:ints) -> ints =
  let r5 = chk_err(parse_pt(wr_pt(s, 23, 65277, 0, 6, 4), 17), 5, 102) in
  let r6 = chk_err(parse_pt(wr_pt(r5, 26, 65277, 0, 6, 4), 17), 6, 102) in
  let r7 = chk_err(parse_pt(wr_pt(r6, 0, 65277, 0, 6, 4), 17), 7, 102) in
  let r8 = chk_err(parse_pt(wr_pt(r7, 22, 65279, 0, 1, 4), 17), 8, 103) in
  chk_err(parse_pt(wr_pt(r8, 22, 771, 0, 1, 4), 17), 9, 103);

fn test_pt_10_to_14(s:ints) -> ints =
  let r10 = chk_err(parse_pt(wr_pt(s, 22, 65277, 0, 1, 0), 12), 10, 101) in
  let r11 = chk_err(parse_pt(wr_pt(r10, 22, 65277, 0, 1, 16385), 16398), 11, 104) in
  let r12 = chk_pt(parse_pt(wr_pt(r11, 22, 65277, 0, 1, 16384), 16397), 12, 22, 0, 1, 16384) in
  let r13 = chk_err(parse_pt(wr_pt(r12, 22, 65277, 0, 1, 10), 22), 13, 105) in
  chk_err(parse_pt(wr_pt(r13, 22, 65277, 0, 1, 4), 18), 14, 105);

// === Test Group 2: DTLSCiphertext Unified Header (checks 15..29) ===
fn test_uf_15_to_19(s:ints) -> ints =
  let r15 = chk_uf(parse_uf(w(w(clr_buf(s, 64), 0, 33), 1, 7), 7, 0), 15, 1, 7, 5, 0, 2, 0, 0, 0) in
  let r16 = chk_uf(parse_uf(w(w(w(w(w(r15, 0, 46), 1, 1), 2, 2), 3, 0), 4, 8), 13, 0), 16, 2, 258, 8, 0, 5, 0, 1, 1) in
  let r17 = chk_uf(parse_uf(w(w(w(w(r16, 0, 55), 9, 42), 10, 0), 11, 4), 16, 8), 17, 3, 42, 4, 8, 12, 1, 0, 1) in
  let r18 = chk_uf(parse_uf(w(w(w(w(w(r17, 0, 60), 21, 0), 22, 99), 23, 0), 24, 1), 26, 20), 18, 0, 99, 1, 20, 25, 1, 1, 1) in
  chk_uf(parse_uf(w(w(w(r18, 0, 57), 5, 18), 6, 52), 15, 4), 19, 1, 4660, 8, 4, 7, 1, 1, 0);

fn test_uf_20_to_24(s:ints) -> ints =
  let r20 = chk_err(parse_uf(s, 0, 0), 20, 201) in
  let r21 = chk_err(parse_uf(w(r20, 0, 31), 10, 0), 21, 202) in
  let r22 = chk_err(parse_uf(w(r21, 0, 64), 10, 0), 22, 202) in
  let r23 = chk_err(parse_uf(w(r22, 0, 160), 10, 0), 23, 202) in
  chk_err(parse_uf(w(r23, 0, 48), 30, 21), 24, 203);

fn test_uf_25_to_29(s:ints) -> ints =
  let r25 = chk_err(parse_uf(w(s, 0, 60), 12, 8), 25, 204) in
  let r26 = chk_err(parse_uf(w(w(w(w(r25, 0, 36), 1, 1), 2, 64), 3, 1), 16389, 0), 26, 205) in
  let r27 = chk_err(parse_uf(w(w(w(w(r26, 0, 36), 1, 1), 2, 0), 3, 4), 9, 0), 27, 206) in
  let r28 = chk_err(parse_uf(w(w(w(r27, 0, 36), 2, 0), 3, 10), 13, 0), 28, 206) in
  chk_err(parse_uf(w(r28, 0, 32), 2, 0), 29, 207);

// === Test Group 3: Anti-Replay Sliding Window (checks 30..43) ===
fn test_rp_30_to_36(s:ints) -> ints =
  let r30 = chk_ok(replay_check(clr_replay(s), 0, 0), 30) in
  let r31 = chk_err(replay_check(r30, 0, 0), 31, 304) in
  let r32 = chk_ok(replay_check(r31, 0, 10), 32) in
  let r33 = chk_ok(replay_check(r32, 0, 5), 33) in
  let r34 = chk_err(replay_check(r33, 0, 5), 34, 304) in
  let r35 = chk_ok(replay_check(r34, 1, 0), 35) in
  chk_err(replay_check(r35, 1, 0), 36, 304);

fn test_rp_37_to_43(s:ints) -> ints =
  let r37 = chk_ok(replay_check(s, 0, 100), 37) in
  let r38 = chk_ok(replay_check(r37, 0, 37), 38) in
  let r39 = chk_err(replay_check(r38, 0, 36), 39, 303) in
  let r40 = chk_err(replay_check(r39, 0, 37), 40, 304) in
  let r41 = chk_ok(replay_check(r40, 0, 64), 41) in
  let r42 = chk_err(replay_check(r41, 4, 0), 42, 301) in
  chk_err(replay_check(r42, 2, -1), 43, 302);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1146375219);

fn __l_end(s:ints) -> ints = __l_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = w(w(w(s, 7937, 0), 7938, 0), 7939, -1) in
  let s1 = test_pt_10_to_14(test_pt_5_to_9(test_pt_0_to_4(s0))) in
  let s2 = test_uf_25_to_29(test_uf_20_to_24(test_uf_15_to_19(s1))) in
  let s3 = test_rp_37_to_43(test_rp_30_to_36(s2)) in
  let s4 = iterate(group_ok_step, 15, w(s3, 7940, 1), 7944, 7940) in
  let s5 = iterate(group_ok_step, 15, w(s4, 7941, 1), 7959, 7941) in
  let s6 = iterate(group_ok_step, 14, w(s5, 7942, 1), 7974, 7942) in
  __l_end(s6);
