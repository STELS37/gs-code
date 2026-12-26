// Standalone Pure-GS Zero-Libc RFC 3550 RTP/RTCP & RFC 3711 SRTP Header Guard
// Subsystem: selfhost-pure-gs/integrations/rtcp-srtp-pure-gs/rtcp_srtp_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Strict single-use linear `s:ints`,
// zero recursion, zero ternaries returning `ints`, zero signed i32 bit-31 shifts.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Packet bytes (1 byte per i32 word & 255)
//   s[1024..1045] : Validator state & error code
//     1024 = err_code (0=OK):
//       1=ERR_TRUNCATED, 2=ERR_BAD_VERSION, 3=ERR_CC_OVERRUN,
//       4=ERR_EXT_TRUNCATED, 5=ERR_EXT_OVERRUN, 6=ERR_BAD_PT,
//       7=ERR_BAD_PADDING, 8=ERR_SSRC_ZERO, 9=ERR_RTCP_EMPTY,
//       10=ERR_RTCP_BAD_PT, 11=ERR_RTCP_LEN_OVERRUN, 12=ERR_RTCP_TRAILING,
//       13=ERR_SRTP_TAG_WEAK, 14=ERR_SRTP_BOUNDS, 15=ERR_SRTP_MKI_BAD,
//       16=ERR_REPLAY_AHEAD, 17=ERR_REPLAY_STALE
//     1025 = cursor (RTCP compound)
//     1026 = pkt_len
//     1027 = hdr_len (RTP header + CSRC + ext)
//     1028 = rtcp_count
//     1029 = rtcp_done
//     1030 = strict_ssrc
//     1031 = last_pt
//     1032 = last_seq
//     1033 = last_cc
//     1034 = srtp_mki_len
//     1035 = srtp_tag_len
//     1036 = srtp_strict
//   s[7936..7943] : Summary (overall_ok, passed, total, last_fail, rtp_ok, rtcp_srtp_ok, abi_ver, magic)
//     magic = 1381254000 (0x52544350 "RTCP"), abi_ver = 1
//   s[7944..7985] : Per-check PASS(1)/FAIL(0) flags for checks 1..42

// ---------------------------------------------------------------------------
// 1. Low-level helpers (unsigned byte reads, no bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn u16be(s:ints, off:int) -> int = (b(s, off) * 256) + b(s, off + 1);

fn is_zero4(s:ints, off:int) -> int =
  (b(s, off) == 0 && b(s, off + 1) == 0 && b(s, off + 2) == 0 && b(s, off + 3) == 0) ? 1 : 0;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn reset_state(s:ints) -> ints =
  iterate(zero_step, 32, iterate(zero_step, 160, s, 0), 1024);

fn set2(s:ints, a:int, v0:int, v1:int) -> ints = w(w(s, a, v0), a + 1, v1);
fn set4(s:ints, a:int, v0:int, v1:int, v2:int, v3:int) -> ints =
  w(w(w(w(s, a, v0), a + 1, v1), a + 2, v2), a + 3, v3);
fn set8(s:ints, a:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> ints =
  set4(set4(s, a, v0, v1, v2, v3), a + 4, v4, v5, v6, v7);

// ---------------------------------------------------------------------------
// 2. RTP / RTCP payload type allowlists
// ---------------------------------------------------------------------------
// Valid RTP PT: static audio/video {0, 8, 9, 14, 18, 26, 31, 32, 33, 34} or dynamic {96..127}
// Explicitly separate from RTCP PTs (200..204).
fn is_rtp_pt_ok(pt:int) -> int =
  (pt == 0 || pt == 8 || pt == 9 || pt == 14 || pt == 18 ||
   pt == 26 || pt == 31 || pt == 32 || pt == 33 || pt == 34 ||
   (pt >= 96 && pt <= 127)) ? 1 : 0;

// Valid RTCP PT: 200=SR, 201=RR, 202=SDES, 203=BYE, 204=APP
fn is_rtcp_pt_ok(pt:int) -> int = (pt >= 200 && pt <= 204) ? 1 : 0;

// ---------------------------------------------------------------------------
// 3. RFC 3550 RTP Header & Bounds Validator
// ---------------------------------------------------------------------------
// tail_reserve = MKI + auth_tag bytes reserved at end of packet (0 for plain RTP)
fn rtp_validate(s:ints, pkt_len:int, strict_ssrc:int, tail_reserve:int) -> ints =
  let b0 = b(s, 0) in
  let b1 = b(s, 1) in
  let seq = u16be(s, 2) in
  let ssrc0 = is_zero4(s, 8) in
  let ver = (b0 / 64) & 3 in
  let pad_flag = (b0 / 32) & 1 in
  let ext_flag = (b0 / 16) & 1 in
  let cc = b0 & 15 in
  let pt = b1 & 127 in
  let base_hdr = 12 + (cc * 4) in
  let ext_off = (base_hdr + 4 <= pkt_len && base_hdr + 3 < 512) ? (base_hdr + 2) : 0 in
  let ext_raw = u16be(s, ext_off) in
  let body_end = pkt_len - tail_reserve in
  let pad_off = (body_end > 0 && body_end <= 512) ? (body_end - 1) : 0 in
  let pad_len = b(s, pad_off) in
  let e_tr = pkt_len < 12 ? 1 : 0 in
  let e_ver = (e_tr == 0 && ver != 2) ? 2 : 0 in
  let e_pt = (e_tr == 0 && e_ver == 0 && is_rtp_pt_ok(pt) == 0) ? 6 : 0 in
  let e_ssrc = (e_tr == 0 && e_ver == 0 && e_pt == 0 && strict_ssrc == 1 && ssrc0 == 1) ? 8 : 0 in
  let e_cc = (e_tr == 0 && e_ver == 0 && e_pt == 0 && e_ssrc == 0 && base_hdr > pkt_len) ? 3 : 0 in
  let e_pre = e_tr != 0 ? e_tr : (e_ver != 0 ? e_ver : (e_pt != 0 ? e_pt : (e_ssrc != 0 ? e_ssrc : e_cc))) in
  let e_xtr = (e_pre == 0 && ext_flag == 1 && (base_hdr + 4) > pkt_len) ? 4 : 0 in
  let ext_words = (e_pre == 0 && ext_flag == 1 && e_xtr == 0) ? ext_raw : 0 in
  let hdr_len = (ext_flag == 1 && e_pre == 0 && e_xtr == 0) ? (base_hdr + 4 + (ext_words * 4)) : base_hdr in
  let e_xov = (e_pre == 0 && ext_flag == 1 && e_xtr == 0 && hdr_len > pkt_len) ? 5 : 0 in
  let e_ext = e_pre != 0 ? e_pre : (e_xtr != 0 ? e_xtr : e_xov) in
  let e_tail = (e_ext == 0 && (hdr_len + tail_reserve) > pkt_len) ? 14 : 0 in
  let payload_avail = body_end - hdr_len in
  let e_pad = (e_ext == 0 && e_tail == 0 && pad_flag == 1 && (pad_len == 0 || pad_len > payload_avail)) ? 7 : 0 in
  let nerr = e_ext != 0 ? e_ext : (e_tail != 0 ? e_tail : e_pad) in
  w(w(w(w(w(w(s, 1024, nerr), 1026, pkt_len), 1027, hdr_len), 1031, pt), 1032, seq), 1033, cc);

// ---------------------------------------------------------------------------
// 4. RFC 3550 RTCP Compound Packet Validator (iterative, zero recursion)
// ---------------------------------------------------------------------------
fn rtcp_step(s:ints, i:int, dummy:int) -> ints =
  let err0 = r(s, 1024) in
  let done0 = r(s, 1029) in
  let off = r(s, 1025) in
  let total = r(s, 1026) in
  let cnt = r(s, 1028) in
  let strict = r(s, 1030) in
  let act = (err0 == 0 && done0 == 0 && off < total) ? 1 : 0 in
  let e_tr = (act == 1 && (off + 4) > total) ? 12 : 0 in
  let safe_off = (off >= 0 && off + 4 <= 512) ? off : 0 in
  let b0 = b(s, safe_off) in
  let pt = b(s, safe_off + 1) in
  let words = u16be(s, safe_off + 2) in
  let ver = (b0 / 64) & 3 in
  let pad_flag = (b0 / 32) & 1 in
  let sub_len = (words + 1) * 4 in
  let pad_off = (off + sub_len > 0 && off + sub_len <= total && off + sub_len <= 512) ? (off + sub_len - 1) : 0 in
  let pad_len = b(s, pad_off) in
  let ssrc_off = (off + 8 <= total && off + 8 <= 512) ? (off + 4) : 0 in
  let ssrc0 = is_zero4(s, ssrc_off) in
  let e_ver = (act == 1 && e_tr == 0 && ver != 2) ? 2 : 0 in
  let e_pt = (act == 1 && e_tr == 0 && e_ver == 0 && is_rtcp_pt_ok(pt) == 0) ? 10 : 0 in
  let e_ov = (act == 1 && e_tr == 0 && e_ver == 0 && e_pt == 0 && (off + sub_len) > total) ? 11 : 0 in
  let e_pad = (act == 1 && e_tr == 0 && e_ver == 0 && e_pt == 0 && e_ov == 0 && pad_flag == 1 && (pad_len == 0 || pad_len > (sub_len - 4))) ? 7 : 0 in
  let needs_ssrc = (pt == 200 || pt == 201 || pt == 203) ? 1 : 0 in
  let e_ssrc = (act == 1 && e_tr == 0 && e_ver == 0 && e_pt == 0 && e_ov == 0 && e_pad == 0 &&
                strict == 1 && needs_ssrc == 1 && (sub_len < 8 || ssrc0 == 1)) ? 8 : 0 in
  let enew = e_tr != 0 ? e_tr : (e_ver != 0 ? e_ver : (e_pt != 0 ? e_pt : (e_ov != 0 ? e_ov : (e_pad != 0 ? e_pad : e_ssrc)))) in
  let nerr = (act == 1 && err0 == 0 && enew != 0) ? enew : err0 in
  let noff = (act == 1 && enew == 0) ? (off + sub_len) : off in
  let ncnt = (act == 1 && enew == 0) ? (cnt + 1) : cnt in
  let ndone = (done0 == 1 || act == 0 || enew != 0 || noff >= total) ? 1 : 0 in
  w(w(w(w(s, 1024, nerr), 1025, noff), 1028, ncnt), 1029, ndone);

fn rtcp_finalize(s:ints) -> ints =
  let err0 = r(s, 1024) in
  let off = r(s, 1025) in
  let total = r(s, 1026) in
  let cnt = r(s, 1028) in
  let e_emp = (err0 == 0 && (total == 0 || cnt == 0)) ? 9 : 0 in
  let e_trl = (err0 == 0 && e_emp == 0 && off != total) ? 12 : 0 in
  let nerr = err0 != 0 ? err0 : (e_emp != 0 ? e_emp : e_trl) in
  w(s, 1024, nerr);

fn rtcp_compound_validate(s:ints, total_len:int, strict_ssrc:int) -> ints =
  let e_pre = total_len < 4 ? (total_len == 0 ? 9 : 1) : 0 in
  rtcp_finalize(
    iterate(rtcp_step, 16,
      w(w(w(w(w(w(s, 1024, e_pre), 1025, 0), 1026, total_len), 1028, 0), 1029, e_pre != 0 ? 1 : 0), 1030, strict_ssrc),
      0));

// ---------------------------------------------------------------------------
// 5. RFC 3711 SRTP Bounds & Anti-Replay Delta Validator
// ---------------------------------------------------------------------------
fn srtp_fin(s:ints, e_pre:int, e_rep:int, mki_len:int, tag_len:int) -> ints =
  let err_rtp = r(s, 1024) in
  let nerr = e_pre != 0 ? e_pre : (err_rtp != 0 ? err_rtp : e_rep) in
  w(w(w(s, 1024, nerr), 1034, mki_len), 1035, tag_len);

fn srtp_validate(s:ints, pkt_len:int, mki_len:int, tag_len:int, strict_mode:int,
                 est_max_idx:int, pkt_idx:int) -> ints =
  let e_mki = (mki_len < 0 || mki_len > 128) ? 15 : 0 in
  let e_tag = (e_mki == 0 && strict_mode == 1 && tag_len < 10) ? 13 : ((e_mki == 0 && tag_len < 0) ? 13 : 0) in
  let e_pre = e_mki != 0 ? e_mki : e_tag in
  let tail = e_pre == 0 ? (mki_len + tag_len) : 0 in
  let e_ahead = (pkt_idx > (est_max_idx + 64)) ? 16 : 0 in
  let e_stale = (e_ahead == 0 && est_max_idx > pkt_idx && (est_max_idx - pkt_idx) > 64) ? 17 : 0 in
  let e_rep = e_ahead != 0 ? e_ahead : e_stale in
  srtp_fin(rtp_validate(s, pkt_len, strict_mode, tail), e_pre, e_rep, mki_len, tag_len);

// ---------------------------------------------------------------------------
// 6. Test vector helpers & 42 checks
// ---------------------------------------------------------------------------
fn chk_err(s:ints, idx:int, exp_err:int) -> ints =
  w(s, 7943 + idx, r(s, 1024) == exp_err ? 1 : 0);

// Minimal valid RTP: V=2,P=0,X=0,CC=0 (0x80=128), M=0,PT=96, seq=1, ts=0, ssrc=0x01020304
fn ld_rtp_min(s:ints) -> ints =
  set4(set8(reset_state(s),
    0, 128, 96, 0, 1, 0, 0, 0, 0),
    8, 1, 2, 3, 4);

// Minimal valid RTCP SR (200), len=1 (8 bytes total), ssrc=0x01020304
fn ld_rtcp_sr(s:ints, off:int) -> ints =
  set8(s, off, 128, 200, 0, 1, 1, 2, 3, 4);

// Minimal valid RTCP RR (201), len=1 (8 bytes total), ssrc=0x05060708
fn ld_rtcp_rr(s:ints, off:int) -> ints =
  set8(s, off, 128, 201, 0, 1, 5, 6, 7, 8);

// Minimal valid RTCP SDES (202), len=1 (8 bytes total)
fn ld_rtcp_sdes(s:ints, off:int) -> ints =
  set8(s, off, 129, 202, 0, 1, 1, 2, 3, 4);

// Minimal valid RTCP BYE (203), len=1 (8 bytes total), ssrc=0x05060708
fn ld_rtcp_bye(s:ints, off:int) -> ints =
  set8(s, off, 129, 203, 0, 1, 5, 6, 7, 8);

// Checks 1..14: Valid RTP + header framing cases
fn run_c1_c14(s:ints) -> ints =
  // 1: minimal 12B RTP dynamic PT=96 -> 0
  let s1 = chk_err(rtp_validate(ld_rtp_min(s), 12, 1, 0), 1, 0) in
  // 2: RTP with static PT=0 (PCMU) -> 0
  let s2 = chk_err(rtp_validate(w(ld_rtp_min(s1), 1, 0), 12, 1, 0), 2, 0) in
  // 3: RTP with static PT=8 (PCMA) -> 0
  let s3 = chk_err(rtp_validate(w(ld_rtp_min(s2), 1, 8), 16, 1, 0), 3, 0) in
  // 4: RTP with static PT=9 (G722) -> 0
  let s4 = chk_err(rtp_validate(w(ld_rtp_min(s3), 1, 9), 20, 1, 0), 4, 0) in
  // 5: RTP with dynamic PT=127 (marker set: 128+127=255) -> 0
  let s5 = chk_err(rtp_validate(w(ld_rtp_min(s4), 1, 255), 16, 1, 0), 5, 0) in
  // 6: RTP CC=1 (16B hdr, 20B pkt) -> 0
  let s6 = chk_err(rtp_validate(w(ld_rtp_min(s5), 0, 129), 20, 1, 0), 6, 0) in
  // 7: RTP CC=15 (72B hdr, 72B pkt) -> 0
  let s7 = chk_err(rtp_validate(w(ld_rtp_min(s6), 0, 143), 72, 1, 0), 7, 0) in
  // 8: RTP X=1 ext header 1 word (12+4+4=20B) -> 0
  let s8 = chk_err(rtp_validate(set4(w(ld_rtp_min(s7), 0, 144), 12, 190, 222, 0, 1), 20, 1, 0), 8, 0) in
  // 9: RTP P=1 padding=4 on 20B pkt (8B payload) -> 0
  let s9 = chk_err(rtp_validate(w(w(ld_rtp_min(s8), 0, 160), 19, 4), 20, 1, 0), 9, 0) in
  // 10: RTP P=1 padding=1 on 13B pkt (1B payload) -> 0
  let s10 = chk_err(rtp_validate(w(w(ld_rtp_min(s9), 0, 160), 12, 1), 13, 1, 0), 10, 0) in
  // 11: RTP SSRC=0 allowed when strict_ssrc=0 -> 0
  let s11 = chk_err(rtp_validate(set4(ld_rtp_min(s10), 8, 0, 0, 0, 0), 12, 0, 0), 11, 0) in
  // 12: RTP X=1 ext 0 words (12+4=16B) -> 0
  let s12 = chk_err(rtp_validate(set4(w(ld_rtp_min(s11), 0, 144), 12, 190, 222, 0, 0), 16, 1, 0), 12, 0) in
  // 13: RTP CC=2 + X=1 (12+8+4+4=28B) -> 0
  let s13 = chk_err(rtp_validate(set4(w(ld_rtp_min(s12), 0, 146), 20, 190, 222, 0, 1), 28, 1, 0), 13, 0) in
  // 14: RTP static PT=34 (H263) -> 0
  chk_err(rtp_validate(w(ld_rtp_min(s13), 1, 34), 12, 1, 0), 14, 0);

// Checks 15..26: Invalid RTP rejects
fn run_c15_c26(s:ints) -> ints =
  // 15: truncated 11B -> ERR_TRUNCATED (1)
  let s15 = chk_err(rtp_validate(ld_rtp_min(s), 11, 1, 0), 15, 1) in
  // 16: V=0 -> ERR_BAD_VERSION (2)
  let s16 = chk_err(rtp_validate(w(ld_rtp_min(s15), 0, 0), 12, 1, 0), 16, 2) in
  // 17: V=1 -> ERR_BAD_VERSION (2)
  let s17 = chk_err(rtp_validate(w(ld_rtp_min(s16), 0, 64), 12, 1, 0), 17, 2) in
  // 18: V=3 -> ERR_BAD_VERSION (2)
  let s18 = chk_err(rtp_validate(w(ld_rtp_min(s17), 0, 192), 12, 1, 0), 18, 2) in
  // 19: CC=2 overrun on 16B pkt (needs 20B) -> ERR_CC_OVERRUN (3)
  let s19 = chk_err(rtp_validate(w(ld_rtp_min(s18), 0, 130), 16, 1, 0), 19, 3) in
  // 20: X=1 ext hdr truncated (14B pkt) -> ERR_EXT_TRUNCATED (4)
  let s20 = chk_err(rtp_validate(w(ld_rtp_min(s19), 0, 144), 14, 1, 0), 20, 4) in
  // 21: X=1 ext body overrun (words=2 => needs 24B, have 20B) -> ERR_EXT_OVERRUN (5)
  let s21 = chk_err(rtp_validate(set4(w(ld_rtp_min(s20), 0, 144), 12, 190, 222, 0, 2), 20, 1, 0), 21, 5) in
  // 22: PT=72 (reserved/disallowed, 200&127=72!) -> ERR_BAD_PT (6)
  let s22 = chk_err(rtp_validate(w(ld_rtp_min(s21), 1, 72), 12, 1, 0), 22, 6) in
  // 23: PT=1 (disallowed) -> ERR_BAD_PT (6)
  let s23 = chk_err(rtp_validate(w(ld_rtp_min(s22), 1, 1), 12, 1, 0), 23, 6) in
  // 24: P=1 pad_len=0 -> ERR_BAD_PADDING (7)
  let s24 = chk_err(rtp_validate(w(w(ld_rtp_min(s23), 0, 160), 15, 0), 16, 1, 0), 24, 7) in
  // 25: P=1 pad_len=5 > payload_avail=4 -> ERR_BAD_PADDING (7)
  let s25 = chk_err(rtp_validate(w(w(ld_rtp_min(s24), 0, 160), 15, 5), 16, 1, 0), 25, 7) in
  // 26: SSRC=0 in strict mode -> ERR_SSRC_ZERO (8)
  chk_err(rtp_validate(set4(ld_rtp_min(s25), 8, 0, 0, 0, 0), 12, 1, 0), 26, 8);

// Checks 27..35: RTCP compound valid & invalid
fn run_c27_c35(s:ints) -> ints =
  // 27: valid single SR (8B) -> 0
  let s27 = chk_err(rtcp_compound_validate(ld_rtcp_sr(reset_state(s), 0), 8, 1), 27, 0) in
  // 28: valid SR + SDES (16B) -> 0
  let s28 = chk_err(rtcp_compound_validate(ld_rtcp_sdes(ld_rtcp_sr(reset_state(s27), 0), 8), 16, 1), 28, 0) in
  // 29: valid RR + BYE (16B) -> 0
  let s29 = chk_err(rtcp_compound_validate(ld_rtcp_bye(ld_rtcp_rr(reset_state(s28), 0), 8), 16, 1), 29, 0) in
  // 30: valid SR with padding=4 on 12B SR (len=2 => 12B) -> 0
  let s30 = chk_err(rtcp_compound_validate(w(set8(reset_state(s29), 0, 160, 200, 0, 2, 1, 2, 3, 4), 11, 4), 12, 1), 30, 0) in
  // 31: empty RTCP (0B) -> ERR_RTCP_EMPTY (9)
  let s31 = chk_err(rtcp_compound_validate(reset_state(s30), 0, 1), 31, 9) in
  // 32: RTCP < 4B (3B) -> ERR_TRUNCATED (1)
  let s32 = chk_err(rtcp_compound_validate(reset_state(s31), 3, 1), 32, 1) in
  // 33: RTCP unknown PT=205 -> ERR_RTCP_BAD_PT (10)
  let s33 = chk_err(rtcp_compound_validate(w(ld_rtcp_sr(reset_state(s32), 0), 1, 205), 8, 1), 33, 10) in
  // 34: RTCP length overrun (len=2 => 12B, total=8B) -> ERR_RTCP_LEN_OVERRUN (11)
  let s34 = chk_err(rtcp_compound_validate(w(ld_rtcp_sr(reset_state(s33), 0), 3, 2), 8, 1), 34, 11) in
  // 35: RTCP trailing 2B garbage after valid SR -> ERR_RTCP_TRAILING (12)
  chk_err(rtcp_compound_validate(ld_rtcp_sr(reset_state(s34), 0), 10, 1), 35, 12);

// Checks 36..42: SRTP bounds, tag policy, MKI, SSRC, anti-replay index delta
fn run_c36_c42(s:ints) -> ints =
  // 36: valid SRTP HMAC-SHA1-80 (tag=10) + MKI=4 on 32B pkt -> 0
  let s36 = chk_err(srtp_validate(ld_rtp_min(s), 32, 4, 10, 1, 100, 101), 36, 0) in
  // 37: valid SRTP no MKI, tag=10, exact fit (12+0+10=22B) -> 0
  let s37 = chk_err(srtp_validate(ld_rtp_min(s36), 22, 0, 10, 1, 50, 48), 37, 0) in
  // 38: weak tag=4 rejected in strict mode -> ERR_SRTP_TAG_WEAK (13)
  let s38 = chk_err(srtp_validate(ld_rtp_min(s37), 32, 0, 4, 1, 10, 11), 38, 13) in
  // 39: weak tag=4 allowed in non-strict mode -> 0
  let s39 = chk_err(srtp_validate(ld_rtp_min(s38), 32, 0, 4, 0, 10, 11), 39, 0) in
  // 40: MKI+tag underflow/truncation (hdr=12 + mki=4 + tag=10 = 26 > 25) -> ERR_SRTP_BOUNDS (14)
  let s40 = chk_err(srtp_validate(ld_rtp_min(s39), 25, 4, 10, 1, 10, 11), 40, 14) in
  // 41: anti-replay index too far ahead (est=10, pkt=100, max_delta=64) -> ERR_REPLAY_AHEAD (16)
  let s41 = chk_err(srtp_validate(ld_rtp_min(s40), 32, 0, 10, 1, 10, 100), 41, 16) in
  // 42: anti-replay index too old/stale (est=200, pkt=100, win=64) -> ERR_REPLAY_STALE (17)
  chk_err(srtp_validate(ld_rtp_min(s41), 32, 0, 10, 1, 200, 100), 42, 17);

fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  let passed = r(s, 7937) + ok in
  let last_f = ok == 0 ? (i + 1) : r(s, 7939) in
  let rtp_ok = (i < 26 && ok == 0) ? 0 : r(s, 7940) in
  let rs_ok = (i >= 26 && ok == 0) ? 0 : r(s, 7941) in
  w(w(w(w(s, 7937, passed), 7939, last_f), 7940, rtp_ok), 7941, rs_ok);

fn finalize_summary(s:ints) -> ints =
  let passed = r(s, 7937) in
  let overall = passed == 42 ? 1 : 0 in
  w(w(w(w(s, 7936, overall), 7938, 42), 7942, 1), 7943, 1381254000);

fn main(s0:ints) -> ints =
  let s1 = run_c36_c42(run_c27_c35(run_c15_c26(run_c1_c14(s0)))) in
  let s2 = w(w(w(w(s1, 7937, 0), 7939, 0), 7940, 1), 7941, 1) in
  finalize_summary(iterate(sum_step, 42, s2, 0));
