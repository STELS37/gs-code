// Standalone Pure-GS Zero-Libc AMQP 0-9-1 Wire Frame Codec, Field Table Codec,
// Connection/Channel State Machine & seccomp-BPF Contract Gate.
// Zero libc, deterministic, fail-closed, compiled via gs_driver_p3.elf --det-compile.
// All `ints`-returning `let` bindings are strictly linear (single-use) per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md. All loops use `iterate` (zero recursion).
// Seccomp-BPF contract: EF_NET_TCP | EF_TIME = 64 | 8 = 72 (77 BPF insns, 4f712df7).
// Region ABI: --regions 1 --scalars 0 --geo 8192,0,0 --region-result

fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

// AMQP 0-9-1 constants
fn amqp_frame_end() -> int = 206;
fn amqp_default_frame_max() -> int = 4096;
fn amqp_eff_mask() -> int = 72;
fn amqp_max_tbl_depth() -> int = 4;
fn amqp_max_out() -> int = 1024;

// Error codes (fail-closed)
fn e_trunc() -> int = -1;
fn e_frame_end() -> int = -2;
fn e_frame_type() -> int = -3;
fn e_frame_max() -> int = -4;
fn e_heartbeat() -> int = -5;
fn e_proto_hdr() -> int = -6;
fn e_class_method() -> int = -7;
fn e_sm_order() -> int = -8;
fn e_table() -> int = -9;
fn e_out_ovf() -> int = -10;
fn e_hdr_mismatch() -> int = -11;
fn e_trailing() -> int = -12;

// Gate helpers
fn g_rec(s:ints, id:int, cond:int) -> ints =
  let tot = ints_get(s, 7938, 0) + 1 in
  let pas = ints_get(s, 7937, 0) + cond in
  let ff  = ints_get(s, 7939, 0) in
  let nff = (cond == 1 || ff != 0) ? ff : id in
  w(w(w(s, 7938, tot), 7937, pas), 7939, nff);

fn g_mark(s:ints, slot:int, expected_total:int) -> ints =
  let ok = (ints_get(s, 7937, 0) == ints_get(s, 7938, 0) &&
            ints_get(s, 7938, 0) == expected_total) ? 1 : 0 in
  w(s, slot, ok);

fn set_ok(s:ints) -> ints = w(w(s, 4, 1), 5, 0);
fn set_err(s:ints, code:int) -> ints = w(w(s, 4, 0), 5, code);

// Unified 4f712df7 effect -> seccomp-BPF contract (read-only mirror of effect_seccomp_plan.gs 7ec15ad)
fn eff_has(mask:int, bit:int) -> int =
  ((mask & bit) != 0) ? 1 : 0;

fn eff_allowed(mask:int, nr:int) -> int =
  (nr == 60 || nr == 231 || nr == 0 || nr == 1 || nr == 9) ? 1 :
  (nr == 228 ? eff_has(mask, 8) :
  ((nr == 3 || nr == 257) ? (((mask & 48) != 0) ? 1 : 0) :
  ((nr == 41 || nr == 232) ? eff_has(mask, 64) :
  (nr == 11 ? eff_has(mask, 128) :
  ((nr == 58 || nr == 59 || nr == 61 || nr == 293) ? eff_has(mask, 256) : 0)))));

fn eff_bpf_insns(mask:int) -> int =
  let t  = eff_has(mask, 8) in
  let ro = eff_has(mask, 16) in
  let rw = eff_has(mask, 32) in
  let nt = eff_has(mask, 64) in
  let mm = eff_has(mask, 128) in
  let pr = eff_has(mask, 256) in
  let any_rd = (ro == 1 || rw == 1 || nt == 1) ? 1 : 0 in
  let any_wr = (rw == 1 || nt == 1) ? 1 : 0 in
  let any_fs = (ro == 1 || rw == 1) ? 1 : 0 in
  57 + (2 * any_rd) - (3 * any_wr) + (9 * t) + (6 * any_fs) + (12 * nt) + (2 * mm) + (12 * pr);

fn eff_openat_bad(mask:int, flags:int) -> int =
  let ro_only = ((mask & 16) != 0 && (mask & 32) == 0) ? 1 : 0 in
  ((flags & 131072) == 0) ? 1 :
  ((ro_only == 1 && (flags & 132675) != 131072) ? 1 : 0);

fn eff_seccomp_plan(mask:int, req_nr:int, flags:int) -> int =
  (mask < 0 || mask > 504 || (mask & 7) != 0) ? -103 :
  ((req_nr >= 0 && eff_allowed(mask, req_nr) == 0) ? -101 :
  ((req_nr == 257 && eff_openat_bad(mask, flags) == 1) ? -102 :
  ((req_nr == 293 && (flags & (0 - 526337)) != 0) ? -104 :
  ((req_nr == 41 && flags != 0 && (flags % 256) != 1) ? -105 :
  eff_bpf_insns(mask)))));

// Big-endian integer helpers (unsigned byte extraction 0..255)
fn u8(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;

fn rd_u16_be(s:ints, off:int) -> int =
  (u8(s, off) * 256) + u8(s, off + 1);

fn rd_u32_be(s:ints, off:int) -> int =
  (((u8(s, off) * 256 + u8(s, off + 1)) * 256 + u8(s, off + 2)) * 256) + u8(s, off + 3);

fn wr_u16_be(s:ints, off:int, v:int) -> ints =
  let b0 = (v >> 8) & 255 in
  let b1 = v & 255 in
  w(w(s, off, b0), off + 1, b1);

fn wr_u32_be(s:ints, off:int, v:int) -> ints =
  let b0 = (v >> 24) & 255 in
  let b1 = (v >> 16) & 255 in
  let b2 = (v >> 8) & 255 in
  let b3 = v & 255 in
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn copy_step(s:ints, i:int, dst:int, src:int) -> ints =
  w(s, dst + i, u8(s, src + i));

fn copy_bytes(s:ints, dst:int, src:int, n:int) -> ints =
  n <= 0 ? s : iterate(copy_step, n, s, dst, src);

// =========================================================================
// 1. AMQP 0-9-1 Protocol Header: "AMQP\0\0\9\1" (8 bytes)
// =========================================================================
fn enc_proto_hdr(s:ints, out_off:int) -> ints =
  w(w(w(w(w(w(w(w(w(s,
    out_off,     65),
    out_off + 1, 77),
    out_off + 2, 81),
    out_off + 3, 80),
    out_off + 4, 0),
    out_off + 5, 0),
    out_off + 6, 9),
    out_off + 7, 1),
    12, 8);

fn dec_proto_hdr(s:ints, off:int, avail:int) -> ints =
  avail < 8 ? set_err(s, e_trunc()) :
  (avail > 8 ? set_err(s, e_trailing()) :
  ((u8(s, off) == 65 && u8(s, off + 1) == 77 && u8(s, off + 2) == 81 && u8(s, off + 3) == 80 &&
    u8(s, off + 4) == 0 && u8(s, off + 5) == 0 && u8(s, off + 6) == 9 && u8(s, off + 7) == 1)
    ? set_ok(s) : set_err(s, e_proto_hdr())));

// =========================================================================
// 2. AMQP 0-9-1 Frame Encoder & Decoder
//    [type:1][channel:2 BE][len:4 BE][payload:len][0xCE:1]
// =========================================================================
fn is_valid_frame_type(ft:int) -> int =
  (ft == 1 || ft == 2 || ft == 3 || ft == 8) ? 1 : 0;

fn enc_frame(s:ints, out_off:int, ft:int, ch:int, pay_off:int, pay_len:int) -> ints =
  let fmax = ints_get(s, 3, amqp_default_frame_max()) in
  let total = pay_len + 8 in
  is_valid_frame_type(ft) == 0 ? set_err(s, e_frame_type()) :
  ((ft == 8 && (ch != 0 || pay_len != 0)) ? set_err(s, e_heartbeat()) :
  ((pay_len < 0 || total > fmax) ? set_err(s, e_frame_max()) :
  (total > amqp_max_out() ? set_err(s, e_out_ovf()) :
  let s1 = w(s, out_off, ft) in
  let s2 = wr_u16_be(s1, out_off + 1, ch) in
  let s3 = wr_u32_be(s2, out_off + 3, pay_len) in
  let s4 = copy_bytes(s3, out_off + 7, pay_off, pay_len) in
  let s5 = w(s4, out_off + 7 + pay_len, amqp_frame_end()) in
  set_ok(w(w(s5, 12, total), 31, total)))));

fn enc_heartbeat(s:ints, out_off:int) -> ints =
  enc_frame(s, out_off, 8, 0, 3072, 0);

fn dec_frame(s:ints, off:int, avail:int) -> ints =
  avail < 8 ? set_err(s, e_trunc()) :
  let ft = u8(s, off) in
  let ch = rd_u16_be(s, off + 1) in
  let plen = rd_u32_be(s, off + 3) in
  let fmax = ints_get(s, 3, amqp_default_frame_max()) in
  let total = plen + 8 in
  is_valid_frame_type(ft) == 0 ? set_err(s, e_frame_type()) :
  ((plen < 0 || total > fmax) ? set_err(s, e_frame_max()) :
  ((ft == 8 && (ch != 0 || plen != 0)) ? set_err(s, e_heartbeat()) :
  (avail < total ? set_err(s, e_trunc()) :
  (avail > total ? set_err(s, e_trailing()) :
  let fend = u8(s, off + 7 + plen) in
  fend != amqp_frame_end() ? set_err(w(s, 30, fend), e_frame_end()) :
  let s1 = w(w(w(w(w(w(s,
    6, ft),
    7, ch),
    8, plen),
    9, off + 7),
    30, fend),
    31, total) in
  set_ok(s1)))));

// =========================================================================
// 3. AMQP 0-9-1 Class/Method ID Validation & Method Frame Encoder/Decoder
// =========================================================================
fn is_valid_class_method(cid:int, mid:int) -> int =
  (cid == 10 && (mid == 10 || mid == 11 || mid == 30 || mid == 31 || mid == 40 || mid == 41 || mid == 50 || mid == 51)) ? 1 :
  ((cid == 20 && (mid == 10 || mid == 11 || mid == 40 || mid == 41)) ? 1 :
  ((cid == 50 && (mid == 10 || mid == 11)) ? 1 :
  ((cid == 60 && (mid == 20 || mid == 21 || mid == 40 || mid == 80 || mid == 90)) ? 1 : 0)));

fn enc_method_frame(s:ints, out_off:int, ch:int, cid:int, mid:int, arg_off:int, arg_len:int) -> ints =
  is_valid_class_method(cid, mid) == 0 ? set_err(s, e_class_method()) :
  let s1 = wr_u16_be(s, 3072, cid) in
  let s2 = wr_u16_be(s1, 3074, mid) in
  let s3 = (arg_len > 0) ? copy_bytes(s2, 3076, arg_off, arg_len) : s2 in
  enc_frame(s3, out_off, 1, ch, 3072, 4 + arg_len);

fn dec_method_payload(s:ints) -> ints =
  let ft = ints_get(s, 6, 0) in
  let plen = ints_get(s, 8, 0) in
  let poff = ints_get(s, 9, 0) in
  ft != 1 ? set_err(s, e_frame_type()) :
  (plen < 4 ? set_err(s, e_trunc()) :
  let cid = rd_u16_be(s, poff) in
  let mid = rd_u16_be(s, poff + 2) in
  is_valid_class_method(cid, mid) == 0 ? set_err(s, e_class_method()) :
  set_ok(w(w(s, 10, cid), 11, mid)));

// ContentHeader frame (type=2): [class_id:2][weight:2][body_size:8 BE (hi:4, lo:4)][props:2]
fn enc_content_header(s:ints, out_off:int, ch:int, cid:int, weight:int, body_size:int) -> ints =
  let s1 = wr_u16_be(s, 3072, cid) in
  let s2 = wr_u16_be(s1, 3074, weight) in
  let s3 = wr_u32_be(s2, 3076, 0) in
  let s4 = wr_u32_be(s3, 3080, body_size) in
  let s5 = wr_u16_be(s4, 3084, 0) in
  enc_frame(s5, out_off, 2, ch, 3072, 14);

fn dec_content_header(s:ints) -> ints =
  let ft = ints_get(s, 6, 0) in
  let plen = ints_get(s, 8, 0) in
  let poff = ints_get(s, 9, 0) in
  ft != 2 ? set_err(s, e_frame_type()) :
  (plen < 14 ? set_err(s, e_trunc()) :
  let cid = rd_u16_be(s, poff) in
  let wt  = rd_u16_be(s, poff + 2) in
  let bsz_hi = rd_u32_be(s, poff + 4) in
  let bsz_lo = rd_u32_be(s, poff + 8) in
  (cid != 60 || wt != 0 || bsz_hi != 0 || bsz_lo < 0) ? set_err(s, e_hdr_mismatch()) :
  set_ok(w(w(w(w(s, 10, cid), 22, wt), 23, bsz_lo), 24, bsz_lo)));

// =========================================================================
// 4. AMQP 0-9-1 Field Table Encoder & Decoder (bounded depth, iterate-based)
//    Tags: 'S'(83)=longstr, 'I'(73)=i32, 't'(116)=bool, 'F'(70)=table, 'V'(86)=void
// =========================================================================
fn tbl_enc_kv_int(s:ints, pos:int, key_off:int, key_len:int, ival:int) -> ints =
  let s1 = w(s, pos, key_len) in
  let s2 = copy_bytes(s1, pos + 1, key_off, key_len) in
  let s3 = w(s2, pos + 1 + key_len, 73) in
  let s4 = wr_u32_be(s3, pos + 2 + key_len, ival) in
  w(s4, 14, pos + 6 + key_len);

fn tbl_enc_kv_bool(s:ints, pos:int, key_off:int, key_len:int, bval:int) -> ints =
  (bval != 0 && bval != 1) ? set_err(s, e_table()) :
  let s1 = w(s, pos, key_len) in
  let s2 = copy_bytes(s1, pos + 1, key_off, key_len) in
  let s3 = w(s2, pos + 1 + key_len, 116) in
  let s4 = w(s3, pos + 2 + key_len, bval) in
  set_ok(w(s4, 14, pos + 3 + key_len));

fn tbl_enc_kv_str(s:ints, pos:int, key_off:int, key_len:int, val_off:int, val_len:int) -> ints =
  let s1 = w(s, pos, key_len) in
  let s2 = copy_bytes(s1, pos + 1, key_off, key_len) in
  let s3 = w(s2, pos + 1 + key_len, 83) in
  let s4 = wr_u32_be(s3, pos + 2 + key_len, val_len) in
  let s5 = copy_bytes(s4, pos + 6 + key_len, val_off, val_len) in
  set_ok(w(s5, 14, pos + 6 + key_len + val_len));

fn tbl_enc_kv_void(s:ints, pos:int, key_off:int, key_len:int) -> ints =
  let s1 = w(s, pos, key_len) in
  let s2 = copy_bytes(s1, pos + 1, key_off, key_len) in
  let s3 = w(s2, pos + 1 + key_len, 86) in
  set_ok(w(s3, 14, pos + 2 + key_len));

fn tbl_finalize(s:ints, hdr_off:int) -> ints =
  let end_pos = ints_get(s, 14, hdr_off + 4) in
  let body_len = end_pos - (hdr_off + 4) in
  body_len < 0 ? set_err(s, e_table()) :
  set_ok(w(wr_u32_be(s, hdr_off, body_len), 12, body_len + 4));

fn tbl_dec_val(s:ints, cur:int, end_pos:int, tag:int) -> ints =
  tag == 73 ? (
    (cur + 4 > end_pos) ? set_err(s, e_table()) :
    let v = rd_u32_be(s, cur) in
    w(w(w(s, 18, 73), 19, v), 14, cur + 4)
  ) :
  (tag == 116 ? (
    (cur + 1 > end_pos) ? set_err(s, e_table()) :
    let b = u8(s, cur) in
    (b != 0 && b != 1) ? set_err(s, e_table()) :
    w(w(w(s, 18, 116), 19, b), 14, cur + 1)
  ) :
  (tag == 83 ? (
    (cur + 4 > end_pos) ? set_err(s, e_table()) :
    let slen = rd_u32_be(s, cur) in
    (slen < 0 || cur + 4 + slen > end_pos) ? set_err(s, e_table()) :
    w(w(w(w(s, 18, 83), 20, cur + 4), 21, slen), 14, cur + 4 + slen)
  ) :
  (tag == 86 ? (
    w(w(s, 18, 86), 14, cur)
  ) :
  (tag == 70 ? (
    let depth = ints_get(s, 16, 0) + 1 in
    depth > amqp_max_tbl_depth() ? set_err(s, e_table()) :
    (cur + 4 > end_pos) ? set_err(s, e_table()) :
    let nlen = rd_u32_be(s, cur) in
    (nlen < 0 || cur + 4 + nlen > end_pos) ? set_err(s, e_table()) :
    w(w(w(s, 16, depth), 18, 70), 14, cur + 4 + nlen)
  ) : set_err(s, e_table())))));

fn tbl_dec_step(s:ints, i:int) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  let cur = ints_get(s, 14, 0) in
  let end_pos = ints_get(s, 15, 0) in
  cur == end_pos ? s :
  (cur > end_pos ? set_err(s, e_table()) :
  let klen = u8(s, cur) in
  let tag_pos = cur + 1 + klen in
  tag_pos >= end_pos ? set_err(s, e_table()) :
  let tag = u8(s, tag_pos) in
  let s1 = w(w(s, 17, klen), 13, ints_get(s, 13, 0) + 1) in
  tbl_dec_val(s1, tag_pos + 1, end_pos, tag));

fn tbl_decode(s:ints, off:int, avail:int) -> ints =
  avail < 4 ? set_err(s, e_table()) :
  let tlen = rd_u32_be(s, off) in
  (tlen < 0 || tlen + 4 > avail) ? set_err(s, e_table()) :
  (tlen + 4 != avail ? set_err(s, e_trailing()) :
  let s0 = set_ok(w(w(w(w(s, 13, 0), 14, off + 4), 15, off + 4 + tlen), 16, 0)) in
  let s1 = iterate(tbl_dec_step, 32, s0) in
  ints_get(s1, 4, 0) == 0 ? s1 :
  (ints_get(s1, 14, 0) == ints_get(s1, 15, 0) ? s1 : set_err(s1, e_table())));

// =========================================================================
// 5. AMQP 0-9-1 Connection & Channel State Machine
// =========================================================================
fn conn_sm_step(s:ints, cid:int, mid:int, ch:int) -> ints =
  let cs = ints_get(s, 0, 0) in
  ch != 0 ? set_err(s, e_sm_order()) :
  is_valid_class_method(cid, mid) == 0 ? set_err(s, e_class_method()) :
  ((cid == 10 && mid == 10 && cs == 1) ? set_ok(w(s, 0, 2)) :
  ((cid == 10 && mid == 11 && cs == 2) ? set_ok(w(s, 0, 3)) :
  ((cid == 10 && mid == 30 && cs == 3) ? set_ok(w(s, 0, 4)) :
  ((cid == 10 && mid == 31 && cs == 4) ? set_ok(w(s, 0, 5)) :
  ((cid == 10 && mid == 40 && cs == 5) ? set_ok(w(s, 0, 6)) :
  ((cid == 10 && mid == 41 && cs == 6) ? set_ok(w(s, 0, 7)) :
  ((cid == 10 && mid == 50 && cs == 7) ? set_ok(w(s, 0, 8)) :
  ((cid == 10 && mid == 51 && cs == 8) ? set_ok(w(s, 0, 9)) :
  set_err(s, e_sm_order())))))))));

fn ch_is_open(chs:int) -> int =
  (chs == 2 || chs == 4 || chs == 5 || chs == 6) ? 1 : 0;

fn ch_sm_step(s:ints, cid:int, mid:int, ch:int) -> ints =
  let cs = ints_get(s, 0, 0) in
  let chs = ints_get(s, 1, 0) in
  cs != 7 ? set_err(s, e_sm_order()) :
  (ch <= 0 ? set_err(s, e_sm_order()) :
  is_valid_class_method(cid, mid) == 0 ? set_err(s, e_class_method()) :
  ((cid == 20 && mid == 10 && chs == 0) ? set_ok(w(w(s, 1, 1), 2, ch)) :
  ((cid == 20 && mid == 11 && chs == 1) ? set_ok(w(s, 1, 2)) :
  ((cid == 50 && mid == 10 && chs == 2) ? set_ok(w(s, 1, 3)) :
  ((cid == 50 && mid == 11 && chs == 3) ? set_ok(w(s, 1, 4)) :
  ((cid == 60 && mid == 20 && (chs == 2 || chs == 4)) ? set_ok(w(s, 1, 5)) :
  ((cid == 60 && mid == 21 && chs == 5) ? set_ok(w(s, 1, 6)) :
  ((cid == 60 && mid == 40 && ch_is_open(chs) == 1) ? set_ok(w(s, 25, ints_get(s, 25, 0) + 1)) :
  ((cid == 60 && mid == 80 && ch_is_open(chs) == 1) ? set_ok(w(s, 26, ints_get(s, 26, 0) + 1)) :
  ((cid == 60 && mid == 90 && ch_is_open(chs) == 1) ? set_ok(w(s, 27, ints_get(s, 27, 0) + 1)) :
  ((cid == 20 && mid == 40 && ch_is_open(chs) == 1) ? set_ok(w(s, 1, 7)) :
  ((cid == 20 && mid == 41 && chs == 7) ? set_ok(w(s, 1, 0)) :
  set_err(s, e_sm_order())))))))))))));

// Test helpers (strictly linear single-use `s:ints`)
fn c_err(s:ints, id:int, code:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 0 && ints_get(s, 5, 0) == code) ? 1 : 0);

fn reset_fmax(s:ints) -> ints = w(s, 3, amqp_default_frame_max());
fn write_test_key_k1(s:ints, off:int) -> ints = w(w(s, off, 107), off + 1, 49);
fn write_test_val_hi(s:ints, off:int) -> ints = w(w(s, off, 104), off + 1, 105);

// Tests 1..6: Protocol Header & Basic Frame Codec
fn c_t1(s:ints) -> ints =
  g_rec(s, 1, (ints_get(s, 4, 0) == 1 && u8(s, 2048) == 65 && u8(s, 2051) == 80 && u8(s, 2054) == 9 && u8(s, 2055) == 1) ? 1 : 0);
fn c_t4(s:ints) -> ints =
  g_rec(s, 4, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 8 && ints_get(s, 7, 0) == 0 && ints_get(s, 8, 0) == 0 && ints_get(s, 30, 0) == 206) ? 1 : 0);
fn c_t5(s:ints) -> ints =
  g_rec(s, 5, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 3 && ints_get(s, 7, 0) == 1 && ints_get(s, 8, 0) == 2 && u8(s, 1031) == 104 && u8(s, 1032) == 105) ? 1 : 0);
fn c_t6(s:ints) -> ints =
  g_rec(s, 6, (ints_get(s, 4, 0) == 1 && ints_get(s, 10, 0) == 60 && ints_get(s, 22, 0) == 0 && ints_get(s, 23, 0) == 42) ? 1 : 0);

fn g_t1_6(s:ints) -> ints =
  let c1 = c_t1(dec_proto_hdr(copy_bytes(enc_proto_hdr(reset_fmax(s), 2048), 1024, 2048, 8), 1024, 8)) in
  let c2 = c_err(dec_proto_hdr(w(c1, 1030, 8), 1024, 8), 2, e_proto_hdr()) in
  let c3 = c_err(dec_proto_hdr(c2, 1024, 5), 3, e_trunc()) in
  let c4 = c_t4(dec_frame(copy_bytes(enc_heartbeat(c3, 2048), 1024, 2048, 8), 1024, 8)) in
  let c5 = c_t5(dec_frame(copy_bytes(enc_frame(write_test_val_hi(c4, 3072), 2048, 3, 1, 3072, 2), 1024, 2048, 10), 1024, 10)) in
  let c6 = c_t6(dec_content_header(dec_frame(copy_bytes(enc_content_header(c5, 2048, 1, 60, 0, 42), 1024, 2048, 22), 1024, 22))) in
  g_mark(c6, 7940, 6);

// Tests 7..13: Negative Frame Tamper Checks
fn g_t7_13(s:ints) -> ints =
  let c7  = c_err(dec_frame(w(copy_bytes(enc_heartbeat(s, 2048), 1024, 2048, 8), 1031, 207), 1024, 8), 7, e_frame_end()) in
  let c8  = c_err(dec_frame(w(w(copy_bytes(c7, 1024, 2048, 8), 1025, 0), 1026, 1), 1024, 8), 8, e_heartbeat()) in
  let c9  = c_err(dec_frame(w(w(w(w(w(w(w(w(w(c8,
    1024, 8), 1025, 0), 1026, 0), 1027, 0), 1028, 0), 1029, 0), 1030, 1), 1031, 0), 1032, 206), 1024, 9), 9, e_heartbeat()) in
  let c10 = c_err(dec_frame(w(w(copy_bytes(c9, 1024, 2048, 8), 1024, 7), 1031, 206), 1024, 8), 10, e_frame_type()) in
  let c11 = reset_fmax(c_err(enc_frame(w(c10, 3, 16), 2048, 3, 1, 3072, 10), 11, e_frame_max())) in
  let c12 = c_err(dec_frame(c11, 1024, 7), 12, e_trunc()) in
  let c13 = c_err(dec_frame(w(copy_bytes(enc_heartbeat(c12, 2048), 1024, 2048, 8), 1032, 0), 1024, 9), 13, e_trailing()) in
  g_mark(c13, 7941, 13);

// Tests 14..19: Field Table Codec (Positive & Negative)
fn tbl_enc_bool_cur(s:ints, key_off:int, key_len:int, bval:int) -> ints =
  tbl_enc_kv_bool(s, ints_get(s, 14, 0), key_off, key_len, bval);
fn tbl_enc_str_cur(s:ints, key_off:int, key_len:int, val_off:int, val_len:int) -> ints =
  tbl_enc_kv_str(s, ints_get(s, 14, 0), key_off, key_len, val_off, val_len);
fn tbl_enc_void_cur(s:ints, key_off:int, key_len:int) -> ints =
  tbl_enc_kv_void(s, ints_get(s, 14, 0), key_off, key_len);
fn tbl_decode_cur(s:ints, off:int) -> ints =
  tbl_decode(s, off, ints_get(s, 12, 0));

fn c_t14(s:ints) -> ints =
  g_rec(s, 14, (ints_get(s, 4, 0) == 1 && ints_get(s, 13, 0) == 4 && ints_get(s, 18, 0) == 86) ? 1 : 0);
fn c_t15(s:ints) -> ints =
  g_rec(s, 15, (ints_get(s, 4, 0) == 1 && ints_get(s, 13, 0) == 1 && ints_get(s, 18, 0) == 73 && ints_get(s, 19, 0) == 65537) ? 1 : 0);

fn g_t14_19(s:ints) -> ints =
  let p0  = write_test_val_hi(write_test_key_k1(s, 3200), 3204) in
  let p1  = tbl_enc_kv_int(p0, 3076, 3200, 2, 321) in
  let p2  = tbl_enc_bool_cur(p1, 3200, 2, 1) in
  let p3  = tbl_enc_str_cur(p2, 3200, 2, 3204, 2) in
  let p4  = tbl_enc_void_cur(p3, 3200, 2) in
  let c14 = c_t14(tbl_decode_cur(tbl_finalize(p4, 3072), 3072)) in
  let c15 = c_t15(tbl_decode_cur(tbl_finalize(tbl_enc_kv_int(c14, 3076, 3200, 2, 65537), 3072), 3072)) in
  let c16 = c_err(tbl_enc_kv_bool(c15, 3076, 3200, 2, 2), 16, e_table()) in
  let b17 = w(w(w(w(w(w(w(w(c16,
    3072, 0), 3073, 0), 3074, 0), 3075, 4),
    3076, 2), 3077, 107), 3078, 49), 3079, 90) in
  let c17 = c_err(tbl_decode(b17, 3072, 8), 17, e_table()) in
  let c18 = c_err(tbl_decode(c17, 3072, 3), 18, e_table()) in
  let b19 = w(w(w(w(w(w(w(w(w(w(w(w(c18,
    3072, 0), 3073, 0), 3074, 0), 3075, 8),
    3076, 2), 3077, 107), 3078, 49),
    3079, 83),
    3080, 0), 3081, 0), 3082, 0), 3083, 10) in
  let c19 = c_err(tbl_decode(b19, 3072, 12), 19, e_table()) in
  g_mark(c19, 7942, 19);

// Tests 20..24: Method Frame Codec & ContentHeader Negative Guards
fn c_t20(s:ints) -> ints =
  g_rec(s, 20, (ints_get(s, 4, 0) == 1 && ints_get(s, 10, 0) == 10 && ints_get(s, 11, 0) == 10 && ints_get(s, 7, 0) == 0) ? 1 : 0);
fn c_t21(s:ints) -> ints =
  g_rec(s, 21, (ints_get(s, 4, 0) == 1 && ints_get(s, 10, 0) == 50 && ints_get(s, 11, 0) == 10 && ints_get(s, 7, 0) == 1) ? 1 : 0);

fn g_t20_24(s:ints) -> ints =
  let c20 = c_t20(dec_method_payload(dec_frame(copy_bytes(enc_method_frame(s, 2048, 0, 10, 10, 3072, 0), 1024, 2048, 12), 1024, 12))) in
  let c21 = c_t21(dec_method_payload(dec_frame(copy_bytes(enc_method_frame(c20, 2048, 1, 50, 10, 3072, 0), 1024, 2048, 12), 1024, 12))) in
  let c22 = c_err(enc_method_frame(c21, 2048, 1, 99, 1, 3072, 0), 22, e_class_method()) in
  let c23 = c_err(dec_method_payload(dec_frame(copy_bytes(enc_frame(wr_u16_be(wr_u16_be(c22, 3072, 10), 3074, 99), 2048, 1, 0, 3072, 4), 1024, 2048, 12), 1024, 12)), 23, e_class_method()) in
  let c24 = c_err(dec_content_header(dec_frame(copy_bytes(enc_content_header(c23, 2048, 1, 60, 1, 10), 1024, 2048, 22), 1024, 22)), 24, e_hdr_mismatch()) in
  g_mark(c24, 7943, 24);

// Tests 25..32: Connection/Channel SM + Fail-Closed + seccomp-BPF (72 -> 77)
fn c_t25(s:ints) -> ints =
  g_rec(s, 25, (ints_get(s, 4, 0) == 1 && ints_get(s, 0, 0) == 7) ? 1 : 0);
fn c_t28(s:ints) -> ints =
  g_rec(s, 28, (ints_get(s, 4, 0) == 1 && ints_get(s, 1, 0) == 6 && ints_get(s, 2, 0) == 1) ? 1 : 0);
fn c_t29(s:ints) -> ints =
  g_rec(s, 29, (ints_get(s, 4, 0) == 1 && ints_get(s, 25, 0) == 1 && ints_get(s, 26, 0) == 1 && ints_get(s, 27, 0) == 1) ? 1 : 0);
fn c_t31(s:ints) -> ints =
  g_rec(s, 31, (ints_get(s, 4, 0) == 1 && ints_get(s, 1, 0) == 0 && ints_get(s, 0, 0) == 9) ? 1 : 0);

fn g_t25_32(s:ints) -> ints =
  let c25 = c_t25(conn_sm_step(conn_sm_step(conn_sm_step(conn_sm_step(conn_sm_step(conn_sm_step(
              w(w(s, 0, 1), 1, 0), 10, 10, 0), 10, 11, 0), 10, 30, 0), 10, 31, 0), 10, 40, 0), 10, 41, 0)) in
  let c26 = c_err(conn_sm_step(w(c25, 0, 2), 10, 40, 0), 26, e_sm_order()) in
  let c27 = c_err(conn_sm_step(w(c26, 0, 1), 10, 10, 1), 27, e_sm_order()) in
  let c28 = c_t28(ch_sm_step(ch_sm_step(ch_sm_step(ch_sm_step(ch_sm_step(ch_sm_step(
              w(w(w(w(w(c27, 0, 7), 1, 0), 25, 0), 26, 0), 27, 0), 20, 10, 1), 20, 11, 1), 50, 10, 1), 50, 11, 1), 60, 20, 1), 60, 21, 1)) in
  let c29 = c_t29(ch_sm_step(ch_sm_step(ch_sm_step(c28, 60, 40, 1), 60, 80, 1), 60, 90, 1)) in
  let c30 = c_err(ch_sm_step(w(c29, 1, 0), 60, 40, 1), 30, e_sm_order()) in
  let c31 = c_t31(conn_sm_step(conn_sm_step(ch_sm_step(ch_sm_step(
              w(w(c30, 0, 7), 1, 6), 20, 40, 1), 20, 41, 1), 10, 50, 0), 10, 51, 0)) in
  let ins = eff_seccomp_plan(72, 41, 1) in
  let ok_allow = (ins == 77 &&
                  eff_seccomp_plan(72, 0, 0) == 77 &&
                  eff_seccomp_plan(72, 1, 0) == 77 &&
                  eff_seccomp_plan(72, 9, 0) == 77 &&
                  eff_seccomp_plan(72, 60, 0) == 77 &&
                  eff_seccomp_plan(72, 228, 0) == 77 &&
                  eff_seccomp_plan(72, 231, 0) == 77 &&
                  eff_seccomp_plan(72, 232, 0) == 77) ? 1 : 0 in
  let ok_deny  = (eff_seccomp_plan(72, 257, 131072) == -101 &&
                  eff_seccomp_plan(72, 59, 0) == -101 &&
                  eff_seccomp_plan(72, 58, 0) == -101 &&
                  eff_seccomp_plan(72, 11, 0) == -101 &&
                  eff_seccomp_plan(72, 41, 2) == -105) ? 1 : 0 in
  let c32 = g_rec(w(w(w(c31, 7945, 72), 7946, ins), 7947, amqp_default_frame_max()), 32, (ok_allow & ok_deny)) in
  g_mark(c32, 7944, 32);

fn g_finish(s:ints) -> ints =
  let passed = ints_get(s, 7937, 0) in
  let total  = ints_get(s, 7938, 0) in
  let ok     = (passed == total && total == 32) ? 1 : 0 in
  w(s, 7936, ok);

fn main(s:ints) -> ints =
  g_finish(g_t25_32(g_t20_24(g_t14_19(g_t7_13(g_t1_6(
    w(w(w(w(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0)))))));
