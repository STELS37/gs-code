// Standalone Pure-GS Zero-Libc RFC 3550 RTP/RTCP & RFC 3711 SRTP Guard Gate
// Subsystem: selfhost-pure-gs/integrations/rtp-srtp-pure-gs/rtp_srtp_pure_gs_gate.{gs,elf}
// Compiler: selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input packet byte buffer (1 byte per i32 word, masked & 255)
//   s[512..543]   : Expected auth tag buffer (up to 32 bytes)
//   s[544..575]   : Received auth tag buffer (up to 32 bytes)
//   s[1024..1055] : Metadata & error codes
//     1024 = err_code (0=OK, 1=TRUNCATED, 2=BAD_VERSION, 3=CSRC_OVERFLOW,
//                      4=EXT_OVERFLOW, 5=BAD_PADDING, 6=BAD_PT, 7=RTCP_ALIGN,
//                      8=RTCP_BAD_PT, 9=REPLAY_DUP, 10=REPLAY_TOO_OLD,
//                      11=AUTH_FAIL, 12=BAD_TAG_LEN)
//     1025 = rtp_pt, 1026 = rtp_cc, 1027 = rtp_ext, 1028 = rtp_pad
//     1029 = rtp_seq, 1030 = rtp_hdr_len, 1031 = rtp_payload_len
//     1032 = rtcp_pkt_count
//     1033 = srtp_roc, 1034 = srtp_s_l, 1035 = srtp_v
//     1037 = win_head_bit, 1038 = win_count_nonzero, 1039 = replay_allow
//     1040 = auth_diff, 1041 = auth_ok, 1042 = win_init, 1044 = highest_idx
//   s[2048..2111] : 64-packet anti-replay sliding window (1 word per slot, diff 0..63)
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, rtp_ok, srtp_ok, abi_ver, magic)
//     magic = 1381257299 (0x52545053 "RTPS"), abi_ver = 1
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn u16be(s:ints, i:int) -> int = (b(s, i) * 256) + b(s, i + 1);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_state(s:ints) -> ints =
  zero_range(zero_range(zero_range(zero_range(s, 0, 96), 512, 64), 1024, 32), 2048, 64);

// ---------------------------------------------------------------------------
// 1. RFC 3550 RTP Packet Parser & Security Validator
// ---------------------------------------------------------------------------
fn rtp_finish_payload(s:ints, len:int, hdr_len:int, pad:int) -> ints =
  let rem = len - hdr_len in
  pad == 0 ?
    w(w(s, 1030, hdr_len), 1031, rem) :
  rem <= 0 ? set_err(s, 5) :
  let pad_len = b(s, len - 1) in
  (pad_len == 0 || pad_len > rem) ? set_err(s, 5) :
    w(w(s, 1030, hdr_len), 1031, rem - pad_len);

fn rtp_parse_ext(s:ints, len:int, base_hdr:int, ext:int, pad:int) -> ints =
  ext == 0 ? rtp_finish_payload(s, len, base_hdr, pad) :
  (base_hdr + 4 > len) ? set_err(s, 4) :
  let ext_words = u16be(s, base_hdr + 2) in
  let ext_bytes = 4 + (ext_words * 4) in
  (base_hdr + ext_bytes > len) ? set_err(s, 4) :
  rtp_finish_payload(s, len, base_hdr + ext_bytes, pad);

fn rtp_parse(s:ints, len:int) -> ints =
  len < 12 ? set_err(s, 1) :
  let b0 = b(s, 0) in
  let b1 = b(s, 1) in
  let ver = (b0 / 64) & 3 in
  let pad = (b0 / 32) & 1 in
  let ext = (b0 / 16) & 1 in
  let cc = b0 & 15 in
  let pt = b1 & 127 in
  let seq = u16be(s, 2) in
  let s1 = w(w(w(w(w(s, 1025, pt), 1026, cc), 1027, ext), 1028, pad), 1029, seq) in
  ver != 2 ? set_err(s1, 2) :
  (pt >= 72 && pt <= 76) ? set_err(s1, 6) :
  let base_hdr = 12 + (cc * 4) in
  base_hdr > len ? set_err(s1, 3) :
  rtp_parse_ext(s1, len, base_hdr, ext, pad);

// ---------------------------------------------------------------------------
// 2. RFC 3550 RTCP Compound Packet Parser
//    1043 = current offset in compound packet
// ---------------------------------------------------------------------------
fn rtcp_step(s:ints, i:int, total_len:int) -> ints =
  let off = r(s, 1043) in
  r(s, 1024) != 0 ? s :
  off >= total_len ? s :
  (off + 4 > total_len) ? set_err(s, 1) :
  let b0 = b(s, off) in
  let ver = (b0 / 64) & 3 in
  let pad = (b0 / 32) & 1 in
  let pt = b(s, off + 1) in
  let pkt_len = (u16be(s, off + 2) + 1) * 4 in
  ver != 2 ? set_err(s, 2) :
  (pt < 192 || pt > 213) ? set_err(s, 8) :
  (off + pkt_len > total_len) ? set_err(s, 1) :
  (pad == 1 && (b(s, off + pkt_len - 1) == 0 || b(s, off + pkt_len - 1) > (pkt_len - 4))) ?
    set_err(s, 5) :
  w(w(s, 1043, off + pkt_len), 1032, r(s, 1032) + 1);

fn rtcp_parse_compound(s:ints, total_len:int) -> ints =
  total_len < 4 ? set_err(s, 1) :
  (total_len & 3) != 0 ? set_err(s, 7) :
  iterate(rtcp_step, 16, w(w(s, 1043, 0), 1032, 0), total_len);

// ---------------------------------------------------------------------------
// 3. RFC 3711 §3.3.1 SRTP Packet Index (ROC, SEQ) Rollover Estimator
// ---------------------------------------------------------------------------
fn srtp_estimate_roc(s:ints, roc:int, s_l:int, seq:int) -> ints =
  let v =
    s_l < 32768 ?
      ((seq - s_l > 32768) ? (roc > 0 ? roc - 1 : 0) : roc) :
      ((s_l - 32768 > seq) ? (roc + 1) : roc)
  in
  w(w(w(s, 1033, roc), 1034, s_l), 1035, v);

// ---------------------------------------------------------------------------
// 4. SRTP 64-Packet Anti-Replay Sliding Window (s[2048..2111])
//    1042 = initialized (0/1), 1044 = highest_idx
//    1037 = window head slot (s[2048]), 1038 = total marked slots in window
// ---------------------------------------------------------------------------
fn win_shift_right1(s:ints, i:int, dummy:int) -> ints =
  let dst = 63 - i in
  w(s, 2048 + dst, r(s, 2048 + dst - 1));

fn win_shift_one(s:ints, i:int, dummy:int) -> ints =
  w(iterate(win_shift_right1, 63, s, 0), 2048, 0);

fn win_sum_step(s:ints, i:int, dummy:int) -> ints =
  w(s, 1038, r(s, 1038) + r(s, 2048 + i));

fn win_sync_meta(s:ints) -> ints =
  let s1 = iterate(win_sum_step, 64, w(s, 1038, 0), 0) in
  w(s1, 1037, r(s1, 2048));

fn replay_advance(s:ints, idx:int, hi_idx:int) -> ints =
  let diff = idx - hi_idx in
  diff >= 64 ?
    win_sync_meta(w(w(w(zero_range(s, 2048, 64), 2048, 1), 1044, idx), 1039, 1)) :
    let s1 = iterate(win_shift_one, diff, s, 0) in
    win_sync_meta(w(w(w(s1, 2048, 1), 1044, idx), 1039, 1));

fn replay_check(s:ints, idx:int) -> ints =
  r(s, 1042) == 0 ?
    win_sync_meta(w(w(w(w(zero_range(s, 2048, 64), 2048, 1), 1042, 1), 1044, idx), 1039, 1)) :
  let hi_idx = r(s, 1044) in
  idx > hi_idx ? replay_advance(s, idx, hi_idx) :
  let diff = hi_idx - idx in
  diff >= 64 ? w(set_err(s, 10), 1039, 0) :
  r(s, 2048 + diff) == 1 ? w(set_err(s, 9), 1039, 0) :
  win_sync_meta(w(w(s, 2048 + diff, 1), 1039, 1));

// ---------------------------------------------------------------------------
// 5. Constant-Time Auth Tag Verification (no early exit)
// ---------------------------------------------------------------------------
fn ct_auth_step(s:ints, i:int, dummy:int) -> ints =
  let d = b(s, 512 + i) - b(s, 544 + i) in
  let ad = d < 0 ? (0 - d) : d in
  w(s, 1040, r(s, 1040) + ad);

fn auth_tag_verify(s:ints, tag_len:int) -> ints =
  (tag_len <= 0 || tag_len > 32) ? w(set_err(s, 12), 1041, 0) :
  let s1 = iterate(ct_auth_step, tag_len, w(s, 1040, 0), 0) in
  r(s1, 1040) == 0 ? w(s1, 1041, 1) : w(set_err(s1, 11), 1041, 0);

// ---------------------------------------------------------------------------
// Buffer writers & check helpers
// ---------------------------------------------------------------------------
fn wb1(s:ints, i:int, v:int) -> ints = w(s, i, v);
fn wb4(s:ints, i:int, a:int, b1:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a), i+1, b1), i+2, c), i+3, d);

fn chk_eq(s:ints, id:int, slot:int, want:int) -> ints =
  w(s, 7943 + id, r(s, slot) == want ? 1 : 0);

fn chk_eq2(s:ints, id:int, sl1:int, w1:int, sl2:int, w2:int) -> ints =
  w(s, 7943 + id, (r(s, sl1) == w1 && r(s, sl2) == w2) ? 1 : 0);

fn chk_eq3(s:ints, id:int, sl1:int, w1:int, sl2:int, w2:int, sl3:int, w3:int) -> ints =
  w(s, 7943 + id, (r(s, sl1) == w1 && r(s, sl2) == w2 && r(s, sl3) == w3) ? 1 : 0);

fn put_rtp_hdr(s:ints, b0:int, b1:int, seq_hi:int, seq_lo:int) -> ints =
  wb4(reset_state(s), 0, b0, b1, seq_hi, seq_lo);

// ---------------------------------------------------------------------------
// Checks 1..12: RFC 3550 RTP
// ---------------------------------------------------------------------------
fn run_c1_c12(s:ints) -> ints =
  let s1 = chk_eq3(rtp_parse(put_rtp_hdr(s, 128, 96, 18, 52), 12), 1, 1024, 0, 1025, 96, 1029, 4660) in
  let s2 = chk_eq3(rtp_parse(put_rtp_hdr(s1, 128, 96, 0, 1), 20), 2, 1024, 0, 1030, 12, 1031, 8) in
  let s3 = chk_eq3(rtp_parse(put_rtp_hdr(s2, 130, 96, 0, 2), 24), 3, 1024, 0, 1026, 2, 1030, 20) in
  let s4 = chk_eq3(rtp_parse(wb4(put_rtp_hdr(s3, 144, 96, 0, 3), 12, 0, 1, 0, 2), 24), 4, 1024, 0, 1027, 1, 1030, 24) in
  let s5 = chk_eq3(rtp_parse(wb1(put_rtp_hdr(s4, 160, 96, 0, 4), 19, 4), 20), 5, 1024, 0, 1028, 1, 1031, 4) in
  let s6 = chk_eq(rtp_parse(put_rtp_hdr(s5, 128, 96, 0, 5), 11), 6, 1024, 1) in
  let s7 = chk_eq(rtp_parse(put_rtp_hdr(s6, 64, 96, 0, 6), 12), 7, 1024, 2) in
  let s8 = chk_eq(rtp_parse(put_rtp_hdr(s7, 192, 96, 0, 7), 12), 8, 1024, 2) in
  let s9 = chk_eq(rtp_parse(put_rtp_hdr(s8, 130, 96, 0, 8), 16), 9, 1024, 3) in
  let s10 = chk_eq(rtp_parse(wb4(put_rtp_hdr(s9, 144, 96, 0, 9), 12, 0, 1, 0, 4), 20), 10, 1024, 4) in
  let s11 = chk_eq(rtp_parse(wb1(put_rtp_hdr(s10, 160, 96, 0, 10), 19, 0), 20), 11, 1024, 5) in
  chk_eq(rtp_parse(put_rtp_hdr(s11, 128, 72, 0, 11), 12), 12, 1024, 6);

// ---------------------------------------------------------------------------
// Checks 13..20: RFC 3550 RTCP Compound
// ---------------------------------------------------------------------------
fn run_c13_c20(s:ints) -> ints =
  let s1 = chk_eq2(rtcp_parse_compound(wb4(reset_state(s), 0, 128, 200, 0, 6), 28), 13, 1024, 0, 1032, 1) in
  let s2 = chk_eq2(rtcp_parse_compound(wb4(wb4(reset_state(s1), 0, 128, 200, 0, 6), 28, 129, 202, 0, 1), 36), 14, 1024, 0, 1032, 2) in
  let s3 = chk_eq(rtcp_parse_compound(wb4(reset_state(s2), 0, 128, 200, 0, 0), 3), 15, 1024, 1) in
  let s4 = chk_eq(rtcp_parse_compound(wb4(reset_state(s3), 0, 128, 200, 0, 6), 29), 16, 1024, 7) in
  let s5 = chk_eq(rtcp_parse_compound(wb4(reset_state(s4), 0, 64, 200, 0, 6), 28), 17, 1024, 2) in
  let s6 = chk_eq(rtcp_parse_compound(wb4(reset_state(s5), 0, 128, 200, 0, 10), 28), 18, 1024, 1) in
  let s7 = chk_eq(rtcp_parse_compound(wb4(reset_state(s6), 0, 128, 100, 0, 6), 28), 19, 1024, 8) in
  chk_eq(rtcp_parse_compound(wb1(wb4(reset_state(s7), 0, 160, 200, 0, 6), 27, 0), 28), 20, 1024, 5);

// ---------------------------------------------------------------------------
// Checks 21..28: RFC 3711 §3.3.1 SRTP Packet Index / ROC Rollover
// ---------------------------------------------------------------------------
fn run_c21_c28(s:ints) -> ints =
  let s1 = chk_eq(srtp_estimate_roc(reset_state(s), 0, 100, 105), 21, 1035, 0) in
  let s2 = chk_eq(srtp_estimate_roc(reset_state(s1), 0, 100, 90), 22, 1035, 0) in
  let s3 = chk_eq(srtp_estimate_roc(reset_state(s2), 0, 65530, 5), 23, 1035, 1) in
  let s4 = chk_eq(srtp_estimate_roc(reset_state(s3), 5, 65500, 10), 24, 1035, 6) in
  let s5 = chk_eq(srtp_estimate_roc(reset_state(s4), 1, 5, 65530), 25, 1035, 0) in
  let s6 = chk_eq(srtp_estimate_roc(reset_state(s5), 3, 10, 65500), 26, 1035, 2) in
  let s7 = chk_eq(srtp_estimate_roc(reset_state(s6), 0, 0, 32768), 27, 1035, 0) in
  chk_eq(srtp_estimate_roc(reset_state(s7), 2, 32768, 0), 28, 1035, 2);

// ---------------------------------------------------------------------------
// Checks 29..35: 64-Packet Anti-Replay Sliding Window
// ---------------------------------------------------------------------------
fn run_c29_c35(s:ints) -> ints =
  let s1 = chk_eq(replay_check(reset_state(s), 100), 29, 1039, 1) in
  let s2 = chk_eq2(replay_check(w(s1, 1024, 0), 100), 30, 1039, 0, 1024, 9) in
  let s3 = chk_eq(replay_check(w(s2, 1024, 0), 99), 31, 1039, 1) in
  let s4 = chk_eq2(replay_check(w(s3, 1024, 0), 99), 32, 1039, 0, 1024, 9) in
  let s5 = chk_eq(replay_check(w(s4, 1024, 0), 37), 33, 1039, 1) in
  let s6 = chk_eq2(replay_check(w(s5, 1024, 0), 36), 34, 1039, 0, 1024, 10) in
  chk_eq3(replay_check(w(s6, 1024, 0), 200), 35, 1039, 1, 1037, 1, 1038, 1);

// ---------------------------------------------------------------------------
// Checks 36..40: Constant-Time Auth Tag Verification
// ---------------------------------------------------------------------------
fn fill_tag_step(s:ints, i:int, base:int) -> ints = w(s, base + i, (i * 13 + 7) & 255);

fn run_c36_c40(s:ints) -> ints =
  let s1 = chk_eq2(auth_tag_verify(iterate(fill_tag_step, 10, iterate(fill_tag_step, 10, reset_state(s), 512), 544), 10), 36, 1041, 1, 1040, 0) in
  let s2 = chk_eq2(auth_tag_verify(wb1(iterate(fill_tag_step, 10, iterate(fill_tag_step, 10, reset_state(s1), 512), 544), 544, 6), 10), 37, 1041, 0, 1024, 11) in
  let s3 = chk_eq2(auth_tag_verify(wb1(iterate(fill_tag_step, 10, iterate(fill_tag_step, 10, reset_state(s2), 512), 544), 553, 125), 10), 38, 1041, 0, 1024, 11) in
  let s4 = chk_eq2(auth_tag_verify(iterate(fill_tag_step, 16, iterate(fill_tag_step, 16, reset_state(s3), 512), 544), 16), 39, 1041, 1, 1040, 0) in
  chk_eq2(auth_tag_verify(reset_state(s4), 0), 40, 1041, 0, 1024, 12);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7983]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1381257299);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c36_c40(run_c29_c35(run_c21_c28(run_c13_c20(run_c1_c12(zero_range(s, 7936, 48)))))), 0));
