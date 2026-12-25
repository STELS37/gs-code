// Standalone Pure-GS Zero-Libc MQTT v5.0 Wire Codec, Wildcard Matcher & Client SM Gate
// Zero libc, deterministic, fail-closed, compiled via gs_driver_p3.elf --det-compile.
// All `ints`-returning `let` bindings are strictly linear (single-use) per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md. All loops use `iterate` (zero recursion).
// Seccomp-BPF contract: EF_NET_TCP | EF_TIME = 64 | 8 = 72 (77 BPF insns, 4f712df7).
// Region ABI: --regions 1 --scalars 0 --geo 8192,0,0 --region-result

fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn m_max_out() -> int = 1024;
fn m_eff_mask() -> int = 72;
fn m_proto_v5() -> int = 5;

// Gate check recorder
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

// Unified 4f712df7 effect -> seccomp-BPF contract (read-only parity with effect_seccomp_plan.gs 7ec15ad)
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

// Basic buffer helpers
fn copy_step(s:ints, i:int, dst:int, src:int) -> ints =
  w(s, dst + i, ints_get(s, src + i, 0));

fn copy_bytes(s:ints, dst:int, src:int, n:int) -> ints =
  n <= 0 ? s : iterate(copy_step, n, s, dst, src);

fn set_err(s:ints, code:int) -> ints =
  w(w(s, 4, 0), 5, code);

fn dec_init(s:ints, start:int, len:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    2, start), 3, start + len), 4, 1), 5, 0), 6, 0), 7, 0),
    8, 0), 9, 0), 10, 0), 11, 0), 12, 0), 13, 0), 19, 0);

fn dec_init2(s:ints, start:int, len:int) -> ints =
  w(w(w(w(w(w(w(w(dec_init(s, start, len),
    14, 0), 15, 0), 16, 0), 17, 0), 20, 0), 21, 0), 22, 0), 25, 0);

// MQTT v5.0 Variable Byte Integer (VBI): 1..4 bytes, value 0..268435455
fn vbi_enc_step(s:ints, i:int, dst:int) -> ints =
  ints_get(s, 30, 0) == 1 ? s :
  let x = ints_get(s, 31, 0) in
  let b = x % 128 in
  let nx = x / 128 in
  let nb = nx > 0 ? (b + 128) : b in
  let pos = ints_get(s, 18, 0) in
  let s1 = w(w(w(s, dst + pos, nb), 18, pos + 1), 31, nx) in
  nx == 0 ? w(s1, 30, 1) : s1;

fn vbi_encode(s:ints, dst:int, val:int) -> ints =
  (val < 0 || val > 268435455) ? set_err(s, -2) :
  iterate(vbi_enc_step, 4, w(w(w(s, 30, 0), 31, val), 18, 0), dst);

fn vbi_dec_tail(s:ints, i:int, cont:int, d:int, mult:int) -> ints =
  (cont == 1 && i == 3) ? set_err(s, -2) :
  (cont == 0 && i > 0 && d == 0) ? set_err(s, -2) :
  cont == 0 ? w(s, 30, 1) :
  w(s, 31, mult * 128);

fn vbi_dec_step(s:ints, i:int) -> ints =
  (ints_get(s, 30, 0) != 0 || ints_get(s, 4, 0) == 0) ? s :
  let cur = ints_get(s, 2, 0) in
  let end = ints_get(s, 3, 0) in
  cur >= end ? set_err(s, -1) :
  let b = ints_get(s, cur, 0) in
  (b < 0 || b > 255) ? set_err(s, -2) :
  let mult = ints_get(s, 31, 1) in
  let d = b % 128 in
  let cont = b >= 128 ? 1 : 0 in
  let nval = ints_get(s, 19, 0) + (d * mult) in
  let nlen = ints_get(s, 20, 0) + 1 in
  vbi_dec_tail(w(w(w(s, 2, cur + 1), 19, nval), 20, nlen), i, cont, d, mult);

fn vbi_dec_finish(s:ints) -> ints =
  (ints_get(s, 4, 0) == 1 && ints_get(s, 30, 0) == 0) ? set_err(s, -1) : s;

fn vbi_decode(s:ints) -> ints =
  vbi_dec_finish(iterate(vbi_dec_step, 4, w(w(w(w(s, 19, 0), 20, 0), 30, 0), 31, 1)));

// Publish topic validator: non-empty, no NUL(0), no '+'(43), no '#'(35)
fn pub_topic_step(acc:int, i:int, s:ints, off:int) -> int =
  acc == 0 ? 0 :
  let b = ints_get(s, off + i, -1) in
  (b <= 0 || b > 255 || b == 43 || b == 35) ? 0 : 1;

fn valid_pub_topic(s:ints, off:int, len:int) -> int =
  len <= 0 ? 0 : iterate(pub_topic_step, len, 1, s, off);

// Topic filter validator: non-empty, no NUL(0), valid '+' and '#' placement
fn filter_step(acc:int, i:int, s:ints, off:int, len:int) -> int =
  acc == 0 ? 0 :
  let b = ints_get(s, off + i, -1) in
  (b <= 0 || b > 255) ? 0 :
  let prev = i > 0 ? ints_get(s, off + i - 1, -1) : 47 in
  let next = (i + 1) < len ? ints_get(s, off + i + 1, -1) : 47 in
  (b == 35) ? (((prev == 47) && ((i + 1) == len)) ? 1 : 0) :
  (b == 43) ? (((prev == 47) && (next == 47)) ? 1 : 0) : 1;

fn valid_topic_filter(s:ints, off:int, len:int) -> int =
  len <= 0 ? 0 : iterate(filter_step, len, 1, s, off, len);

// Iterative MQTT v5.0 wildcard topic matcher (zero recursion)
fn match_plus(s:ints, fi:int, ti:int, t_off:int, t_len:int) -> ints =
  ti >= t_len ? w(s, 27, fi + 1) :
  ints_get(s, t_off + ti, -1) == 47 ? w(s, 27, fi + 1) : w(s, 28, ti + 1);

fn match_step(s:ints, i:int) -> ints =
  ints_get(s, 29, 0) != 0 ? s :
  let f_off = ints_get(s, 32, 0) in
  let f_len = ints_get(s, 33, 0) in
  let t_off = ints_get(s, 34, 0) in
  let t_len = ints_get(s, 35, 0) in
  let fi = ints_get(s, 27, 0) in
  let ti = ints_get(s, 28, 0) in
  (fi >= f_len && ti >= t_len) ? w(s, 29, 1) :
  (fi + 2 == f_len && ti == t_len &&
   ints_get(s, f_off + fi, 0) == 47 &&
   ints_get(s, f_off + fi + 1, 0) == 35) ? w(s, 29, 1) :
  fi >= f_len ? w(s, 29, -1) :
  let fc = ints_get(s, f_off + fi, -1) in
  fc == 35 ? w(s, 29, 1) :
  fc == 43 ? match_plus(s, fi, ti, t_off, t_len) :
  ti >= t_len ? w(s, 29, -1) :
  (fc == ints_get(s, t_off + ti, -2)) ? w(w(s, 27, fi + 1), 28, ti + 1) :
  w(s, 29, -1);

fn topic_match(s:ints, f_off:int, f_len:int, t_off:int, t_len:int) -> int =
  let vf = valid_topic_filter(s, f_off, f_len) in
  let vt = valid_pub_topic(s, t_off, t_len) in
  (vf == 0 || vt == 0) ? 0 :
  (ints_get(s, t_off, 0) == 36 && (ints_get(s, f_off, 0) == 35 || ints_get(s, f_off, 0) == 43)) ? 0 :
  let s1 = iterate(match_step, f_len + t_len + 4,
    w(w(w(w(w(w(w(s, 27, 0), 28, 0), 29, 0), 32, f_off), 33, f_len), 34, t_off), 35, t_len)) in
  ints_get(s1, 29, -1) == 1 ? 1 : 0;

// Fixed header flags validation per MQTT v5.0 section 2.1.3
fn valid_hdr_flags(ptype:int, flags:int) -> int =
  (ptype == 1 || ptype == 2 || ptype == 4 || ptype == 5 || ptype == 7 ||
   ptype == 9 || ptype == 11 || ptype == 12 || ptype == 13 || ptype == 14) ? (flags == 0 ? 1 : 0) :
  (ptype == 6 || ptype == 8 || ptype == 10) ? (flags == 2 ? 1 : 0) :
  (ptype == 3) ? ((((flags / 2) % 4) == 3) ? 0 : ((((flags / 2) % 4) == 0 && ((flags / 8) % 2) == 1) ? 0 : 1)) : 0;

fn check_rem_bounds(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  let rem = ints_get(s, 19, 0) in
  let body_start = ints_get(s, 2, 0) in
  let body_end = ints_get(s, 3, 0) in
  (body_start + rem > body_end) ? set_err(s, -4) :
  (body_start + rem < body_end) ? set_err(s, -5) :
  w(s, 8, rem);

fn decode_fixed_hdr_pub(s:ints, ptype:int, flags:int) -> ints =
  ptype == 3 ? w(w(w(s, 10, (flags / 2) % 4), 11, flags % 2), 12, (flags / 8) % 2) : s;

fn decode_fixed_hdr(s:ints) -> ints =
  let cur = ints_get(s, 2, 0) in
  let end = ints_get(s, 3, 0) in
  cur >= end ? set_err(s, -1) :
  let b0 = ints_get(s, cur, 0) in
  let ptype = b0 / 16 in
  let flags = b0 % 16 in
  (ptype < 1 || ptype > 14) ? set_err(s, -3) :
  valid_hdr_flags(ptype, flags) == 0 ? set_err(s, (ptype == 3 ? -6 : -3)) :
  check_rem_bounds(vbi_decode(decode_fixed_hdr_pub(w(w(w(s, 2, cur + 1), 6, ptype), 7, flags), ptype, flags)));

// Primitive readers
fn read_u16(s:ints, slot:int) -> ints =
  let cur = ints_get(s, 2, 0) in
  (cur + 2 > ints_get(s, 3, 0)) ? set_err(s, -4) :
  w(w(s, 2, cur + 2), slot, (ints_get(s, cur, 0) * 256) + ints_get(s, cur + 1, 0));

fn read_u8(s:ints, slot:int) -> ints =
  let cur = ints_get(s, 2, 0) in
  (cur + 1 > ints_get(s, 3, 0)) ? set_err(s, -4) :
  w(w(s, 2, cur + 1), slot, ints_get(s, cur, 0));

fn finish_utf8(s:ints, off_slot:int, len_slot:int) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  let slen = ints_get(s, len_slot, 0) in
  let cur = ints_get(s, 2, 0) in
  (cur + slen > ints_get(s, 3, 0)) ? set_err(s, -10) :
  w(w(s, off_slot, cur), 2, cur + slen);

fn read_utf8(s:ints, off_slot:int, len_slot:int) -> ints =
  finish_utf8(read_u16(s, len_slot), off_slot, len_slot);

fn finish_props(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  let plen = ints_get(s, 19, 0) in
  let cur = ints_get(s, 2, 0) in
  (cur + plen > ints_get(s, 3, 0)) ? set_err(s, -10) :
  w(s, 2, cur + plen);

fn skip_props(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s : finish_props(vbi_decode(s));

fn check_end(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  (ints_get(s, 2, 0) != ints_get(s, 3, 0) ? set_err(s, -5) : s);

fn read_u8_if_ok(s:ints, slot:int) -> ints =
  ints_get(s, 4, 0) == 0 ? s : read_u8(s, slot);

fn read_u16_if_ok(s:ints, slot:int) -> ints =
  ints_get(s, 4, 0) == 0 ? s : read_u16(s, slot);

fn read_utf8_if_ok(s:ints, off_slot:int, len_slot:int) -> ints =
  ints_get(s, 4, 0) == 0 ? s : read_utf8(s, off_slot, len_slot);

// Body decoders (strictly linear single-use chains)
fn conn_check_proto(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  let o = ints_get(s, 30, 0) in
  let n = ints_get(s, 31, 0) in
  (n == 4 && ints_get(s, o, 0) == 77 && ints_get(s, o + 1, 0) == 81 &&
   ints_get(s, o + 2, 0) == 84 && ints_get(s, o + 3, 0) == 84) ? s : set_err(s, -7);

fn conn_check_level(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  ints_get(s, 25, 0) != 5 ? set_err(s, -7) : s;

fn conn_check_flags(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  (ints_get(s, 21, 0) % 2) != 0 ? set_err(s, -8) : s;

fn decode_connect_body(s:ints) -> ints =
  check_end(read_utf8_if_ok(skip_props(read_u16_if_ok(conn_check_flags(
    read_u8_if_ok(conn_check_level(read_u8_if_ok(conn_check_proto(read_utf8(s, 30, 31)), 25)), 21)), 22)), 23, 24));

fn connack_check_flags(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  ints_get(s, 21, 0) > 1 ? set_err(s, -8) : s;

fn decode_connack_body(s:ints) -> ints =
  check_end(skip_props(read_u8_if_ok(connack_check_flags(read_u8(s, 21)), 13)));

fn pub_check_topic(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  valid_pub_topic(s, ints_get(s, 14, 0), ints_get(s, 15, 0)) == 0 ? set_err(s, -11) : s;

fn pub_read_pid(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  ints_get(s, 10, 0) > 0 ? read_u16(s, 9) : w(s, 9, 0);

fn pub_check_pid(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  (ints_get(s, 10, 0) > 0 && ints_get(s, 9, 0) == 0) ? set_err(s, -9) : s;

fn pub_set_payload(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  w(w(s, 16, ints_get(s, 2, 0)), 17, ints_get(s, 3, 0) - ints_get(s, 2, 0));

fn decode_publish_body(s:ints) -> ints =
  pub_set_payload(skip_props(pub_check_pid(pub_read_pid(pub_check_topic(read_utf8(s, 14, 15))))));

fn check_pid_nonzero(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  ints_get(s, 9, 0) == 0 ? set_err(s, -9) : s;

fn pub_ack_opt_rc(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  ints_get(s, 2, 0) == ints_get(s, 3, 0) ? w(s, 13, 0) : read_u8(s, 13);

fn pub_ack_opt_props(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  ints_get(s, 2, 0) == ints_get(s, 3, 0) ? s : check_end(skip_props(s));

fn decode_pub_ack_body(s:ints) -> ints =
  pub_ack_opt_props(pub_ack_opt_rc(check_pid_nonzero(read_u16(s, 9))));

fn check_topic_filter_ok(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  valid_topic_filter(s, ints_get(s, 14, 0), ints_get(s, 15, 0)) == 0 ? set_err(s, -12) : s;

fn check_sub_opts(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  let opts = ints_get(s, 26, 0) in
  ((opts & 192) != 0 || (opts % 4) == 3) ? set_err(s, -13) : s;

fn decode_subscribe_body(s:ints) -> ints =
  check_end(check_sub_opts(read_u8_if_ok(check_topic_filter_ok(
    read_utf8_if_ok(skip_props(check_pid_nonzero(read_u16(s, 9))), 14, 15)), 26)));

fn decode_suback_body(s:ints) -> ints =
  check_end(read_u8_if_ok(skip_props(check_pid_nonzero(read_u16(s, 9))), 13));

fn decode_unsubscribe_body(s:ints) -> ints =
  check_end(check_topic_filter_ok(read_utf8_if_ok(skip_props(check_pid_nonzero(read_u16(s, 9))), 14, 15)));

fn decode_ping_body(s:ints) -> ints =
  ints_get(s, 8, 0) != 0 ? set_err(s, -14) : s;

fn decode_disconnect_body(s:ints) -> ints =
  ints_get(s, 8, 0) == 0 ? w(s, 13, 0) : pub_ack_opt_props(read_u8(s, 13));

fn dispatch_body(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  let pt = ints_get(s, 6, 0) in
  pt == 1  ? decode_connect_body(s) :
  pt == 2  ? decode_connack_body(s) :
  pt == 3  ? decode_publish_body(s) :
  (pt >= 4 && pt <= 7) ? decode_pub_ack_body(s) :
  pt == 8  ? decode_subscribe_body(s) :
  (pt == 9 || pt == 11) ? decode_suback_body(s) :
  pt == 10 ? decode_unsubscribe_body(s) :
  (pt == 12 || pt == 13) ? decode_ping_body(s) :
  pt == 14 ? decode_disconnect_body(s) :
  set_err(s, -3);

fn decode_packet(s:ints, start:int, len:int) -> ints =
  dispatch_body(decode_fixed_hdr(dec_init2(s, start, len)));

// Encoders into output wire buffer s[2048..3071]
fn out_byte(s:ints, off:int, b:int) -> ints =
  w(s, 2048 + off, b % 256);

fn out_u16(s:ints, off:int, v:int) -> ints =
  out_byte(out_byte(s, off, v / 256), off + 1, v % 256);

fn encode_connect(s:ints, cid_off:int, cid_len:int, keepalive:int, clean_start:int) -> ints =
  let rem = 11 + 2 + cid_len in
  rem + 2 > m_max_out() ? set_err(s, -15) :
  w(copy_bytes(out_u16(out_byte(out_u16(out_byte(out_byte(
    out_byte(out_byte(out_byte(out_byte(out_u16(
      out_byte(out_byte(w(w(s, 4, 1), 5, 0), 0, 16), 1, rem),
      2, 4), 4, 77), 5, 81), 6, 84), 7, 84),
    8, 5), 9, clean_start == 1 ? 2 : 0), 10, keepalive), 12, 0), 13, cid_len),
    2048 + 15, cid_off, cid_len), 18, 2 + rem);

fn encode_publish(s:ints, qos:int, retain:int, dup:int, pid:int, t_off:int, t_len:int, p_off:int, p_len:int) -> ints =
  (qos < 0 || qos > 2) ? set_err(s, -6) :
  (qos == 0 && dup == 1) ? set_err(s, -6) :
  valid_pub_topic(s, t_off, t_len) == 0 ? set_err(s, -11) :
  (qos > 0 && pid <= 0) ? set_err(s, -9) :
  let id_len = qos > 0 ? 2 : 0 in
  let rem = 2 + t_len + id_len + 1 + p_len in
  rem + 2 > m_max_out() ? set_err(s, -15) :
  let hdr = 48 + (dup * 8) + (qos * 2) + retain in
  let off1 = 4 + t_len in
  let off2 = off1 + id_len in
  let s1 = copy_bytes(out_u16(out_byte(out_byte(w(w(s, 4, 1), 5, 0), 0, hdr), 1, rem), 2, t_len), 2048 + 4, t_off, t_len) in
  w(copy_bytes(out_byte(qos > 0 ? out_u16(s1, off1, pid) : s1, off2, 0), 2048 + off2 + 1, p_off, p_len), 18, 2 + rem);

fn encode_pub_ack(s:ints, ptype:int, pid:int, reason:int) -> ints =
  pid <= 0 ? set_err(s, -9) :
  w(out_byte(out_u16(out_byte(out_byte(w(w(s, 4, 1), 5, 0), 0, (ptype * 16) + (ptype == 6 ? 2 : 0)), 1, 3), 2, pid), 4, reason), 18, 5);

fn encode_subscribe(s:ints, pid:int, f_off:int, f_len:int, qos:int) -> ints =
  pid <= 0 ? set_err(s, -9) :
  (qos < 0 || qos > 2) ? set_err(s, -13) :
  valid_topic_filter(s, f_off, f_len) == 0 ? set_err(s, -12) :
  let rem = 2 + 1 + 2 + f_len + 1 in
  w(out_byte(copy_bytes(out_u16(out_byte(out_u16(out_byte(out_byte(w(w(s, 4, 1), 5, 0), 0, 130), 1, rem), 2, pid), 4, 0), 5, f_len), 2048 + 7, f_off, f_len), 7 + f_len, qos), 18, 2 + rem);

fn encode_unsubscribe(s:ints, pid:int, f_off:int, f_len:int) -> ints =
  pid <= 0 ? set_err(s, -9) :
  valid_topic_filter(s, f_off, f_len) == 0 ? set_err(s, -12) :
  let rem = 2 + 1 + 2 + f_len in
  w(copy_bytes(out_u16(out_byte(out_u16(out_byte(out_byte(w(w(s, 4, 1), 5, 0), 0, 162), 1, rem), 2, pid), 4, 0), 5, f_len), 2048 + 7, f_off, f_len), 18, 2 + rem);

fn encode_ping(s:ints, ptype:int) -> ints =
  w(out_byte(out_byte(w(w(s, 4, 1), 5, 0), 0, ptype * 16), 1, 0), 18, 2);

fn encode_disconnect(s:ints, reason:int) -> ints =
  w(out_byte(out_byte(out_byte(w(w(s, 4, 1), 5, 0), 0, 224), 1, 1), 2, reason), 18, 3);

// Client state machine transitions
fn sm_step(s:ints, op:int) -> ints =
  let st = ints_get(s, 0, 0) in
  let back = ints_get(s, 1, 0) == 1 ? 3 : 2 in
  (op == 1 && st == 0) ? w(w(w(s, 0, 1), 4, 1), 5, 0) :
  (op == 2 && st == 1) ? w(w(w(s, 0, 2), 4, 1), 5, 0) :
  (op == 11 && st == 1) ? set_err(w(s, 0, 7), -20) :
  (op == 3 && (st == 2 || st == 3)) ? w(w(w(w(s, 0, 3), 1, 1), 4, 1), 5, 0) :
  (op == 4 && (st == 2 || st == 3)) ? w(w(w(s, 0, 4), 4, 1), 5, 0) :
  (op == 5 && st == 4) ? w(w(w(s, 0, back), 4, 1), 5, 0) :
  (op == 6 && (st == 2 || st == 3)) ? w(w(w(s, 0, 5), 4, 1), 5, 0) :
  (op == 7 && st == 5) ? w(w(w(s, 0, 6), 4, 1), 5, 0) :
  (op == 8 && st == 6) ? w(w(w(s, 0, back), 4, 1), 5, 0) :
  (op == 9 && (st == 2 || st == 3)) ? w(w(s, 4, 1), 5, 0) :
  (op == 10 && (st == 2 || st == 3)) ? w(w(w(w(s, 0, 0), 1, 0), 4, 1), 5, 0) :
  set_err(w(s, 0, 7), -20);

// Linear single-use check helpers (prevent AST duplication!)
fn dec_out(s:ints) -> ints = decode_packet(s, 2048, ints_get(s, 18, 0));
fn c_err(s:ints, id:int, expected:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 0 && ints_get(s, 5, 0) == expected) ? 1 : 0);
fn c_save_err(s:ints, slot:int, expected:int) -> ints =
  w(s, slot, (ints_get(s, 4, 0) == 0 && ints_get(s, 5, 0) == expected) ? 1 : 0);
fn c_prev_err(s:ints, id:int, slot:int, expected:int) -> ints =
  g_rec(s, id, (ints_get(s, slot, 0) == 1 && ints_get(s, 4, 0) == 0 && ints_get(s, 5, 0) == expected) ? 1 : 0);
fn c_vbi_ok(s:ints, id:int, val:int, vlen:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 1 && ints_get(s, 19, 0) == val && ints_get(s, 20, 0) == vlen) ? 1 : 0);
fn c_vbi_save(s:ints, slot:int, val:int, vlen:int) -> ints =
  w(s, slot, (ints_get(s, 4, 0) == 1 && ints_get(s, 19, 0) == val && ints_get(s, 20, 0) == vlen) ? 1 : 0);
fn c_vbi_prev(s:ints, id:int, slot:int, val:int, vlen:int) -> ints =
  g_rec(s, id, (ints_get(s, slot, 0) == 1 && ints_get(s, 4, 0) == 1 && ints_get(s, 19, 0) == val && ints_get(s, 20, 0) == vlen) ? 1 : 0);
fn c_conn_ok(s:ints, id:int, ka:int, cid_len:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 1 && ints_get(s, 25, 0) == 5 && ints_get(s, 22, 0) == ka && ints_get(s, 24, 0) == cid_len) ? 1 : 0);
fn c_connack_ok(s:ints, id:int, fl:int, rc:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 2 && ints_get(s, 21, 0) == fl && ints_get(s, 13, 0) == rc) ? 1 : 0);
fn c_pub_ok(s:ints, id:int, qos:int, ret:int, dup:int, pid:int, plen:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 3 && ints_get(s, 10, 0) == qos && ints_get(s, 11, 0) == ret && ints_get(s, 12, 0) == dup && ints_get(s, 9, 0) == pid && ints_get(s, 17, 0) == plen) ? 1 : 0);
fn c_ack_save(s:ints, slot:int, ptype:int, flags:int, pid:int) -> ints =
  w(s, slot, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == ptype && ints_get(s, 7, 0) == flags && ints_get(s, 9, 0) == pid) ? 1 : 0);
fn c_ack_chain(s:ints, dst:int, prev:int, ptype:int, flags:int, pid:int) -> ints =
  w(s, dst, (ints_get(s, prev, 0) == 1 && ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == ptype && ints_get(s, 7, 0) == flags && ints_get(s, 9, 0) == pid) ? 1 : 0);
fn c_ack_done(s:ints, id:int, prev:int, ptype:int, flags:int, pid:int) -> ints =
  g_rec(s, id, (ints_get(s, prev, 0) == 1 && ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == ptype && ints_get(s, 7, 0) == flags && ints_get(s, 9, 0) == pid) ? 1 : 0);
fn c_sub_ok(s:ints, id:int, ptype:int, flags:int, pid:int, opts:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == ptype && ints_get(s, 7, 0) == flags && ints_get(s, 9, 0) == pid && ints_get(s, 26, 0) == opts) ? 1 : 0);
fn c_rc_ok(s:ints, id:int, ptype:int, pid:int, rc:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == ptype && ints_get(s, 9, 0) == pid && ints_get(s, 13, 0) == rc) ? 1 : 0);
fn c_ping_ok(s:ints, id:int, ptype:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == ptype && ints_get(s, 8, 0) == 0) ? 1 : 0);
fn c_disc_ok(s:ints, id:int, rc:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 1 && ints_get(s, 6, 0) == 14 && ints_get(s, 13, 0) == rc) ? 1 : 0);
fn topic_match_run(s:ints, f_off:int, f_len:int, t_off:int, t_len:int) -> ints =
  iterate(match_step, f_len + t_len + 4,
    w(w(w(w(w(w(w(s, 27, 0), 28, 0), 29, 0), 32, f_off), 33, f_len), 34, t_off), 35, t_len));

fn c_match_save(s:ints, slot:int, f_off:int, f_len:int, t_off:int, t_len:int, want:int) -> ints =
  let sys_blk = (ints_get(s, t_off, 0) == 36 && (ints_get(s, f_off, 0) == 35 || ints_get(s, f_off, 0) == 43)) ? 1 : 0 in
  let ok = (valid_topic_filter(s, f_off, f_len) == 1 && valid_pub_topic(s, t_off, t_len) == 1 && sys_blk == 0) ? 1 : 0 in
  ok == 0 ? w(s, slot, want == 0 ? 1 : 0) :
  let s1 = topic_match_run(s, f_off, f_len, t_off, t_len) in
  w(s1, slot, ((ints_get(s1, 29, -1) == 1 ? 1 : 0) == want) ? 1 : 0);

fn c_match_done(s:ints, id:int, prev:int, f_off:int, f_len:int, t_off:int, t_len:int, want:int) -> ints =
  let s1 = c_match_save(s, 7189, f_off, f_len, t_off, t_len, want) in
  g_rec(s1, id, (ints_get(s1, prev, 0) == 1 && ints_get(s1, 7189, 0) == 1) ? 1 : 0);
fn c_sm_ok(s:ints, id:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 1 && ints_get(s, 0, 0) == 0 && ints_get(s, 1, 0) == 0) ? 1 : 0);

fn write_str4(s:ints, off:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, off, a), off + 1, b), off + 2, c), off + 3, d);
fn write_str5(s:ints, off:int, a:int, b:int, c:int, d:int, e:int) -> ints =
  w(write_str4(s, off, a, b, c, d), off + 4, e);
fn write_str6(s:ints, off:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints =
  w(write_str5(s, off, a, b, c, d, e), off + 5, f);

// Tests 1..6: VBI encode/decode valid boundaries + negative malformed/overlong
fn g_t1_6(s:ints) -> ints =
  let c1 = c_vbi_ok(vbi_decode(w(w(w(vbi_encode(s, 1024, 0), 4, 1), 2, 1024), 3, 1025)), 1, 0, 1) in
  let c2a = c_vbi_save(vbi_decode(w(w(w(vbi_encode(c1, 1024, 127), 4, 1), 2, 1024), 3, 1025)), 7168, 127, 1) in
  let c2 = c_vbi_prev(vbi_decode(w(w(w(vbi_encode(c2a, 1024, 128), 4, 1), 2, 1024), 3, 1026)), 2, 7168, 128, 2) in
  let c3 = c_vbi_ok(vbi_decode(w(w(w(vbi_encode(c2, 1024, 16384), 4, 1), 2, 1024), 3, 1027)), 3, 16384, 3) in
  let c4 = c_vbi_ok(vbi_decode(w(w(w(vbi_encode(c3, 1024, 268435455), 4, 1), 2, 1024), 3, 1028)), 4, 268435455, 4) in
  let c5 = c_err(vbi_decode(w(w(w(write_str4(c4, 1024, 128, 128, 128, 128), 4, 1), 2, 1024), 3, 1028)), 5, -2) in
  let c6 = c_err(vbi_decode(w(w(w(w(w(c5, 1024, 128), 1025, 0), 4, 1), 2, 1024), 3, 1026)), 6, -2) in
  g_mark(c6, 7940, 6);

// Tests 7..13: VBI truncated, CONNECT/CONNACK, PUBLISH QoS 0/1/2 + PUBACK/PUBREC/PUBREL/PUBCOMP
fn g_t7_13(s:ints) -> ints =
  let c7 = c_err(vbi_decode(w(w(w(w(s, 1024, 129), 4, 1), 2, 1024), 3, 1025)), 7, -1) in
  let c8 = c_conn_ok(dec_out(encode_connect(write_str4(c7, 3072, 103, 115, 48, 49), 3072, 4, 60, 1)), 8, 60, 4) in
  let c9 = c_connack_ok(decode_packet(write_str5(c8, 1024, 32, 3, 0, 0, 0), 1024, 5), 9, 0, 0) in
  let c10 = c_pub_ok(dec_out(encode_publish(w(w(w(w(w(c9, 3072, 97), 3073, 47), 3074, 98), 3584, 104), 3585, 105), 0, 1, 0, 0, 3072, 3, 3584, 2)), 10, 0, 1, 0, 0, 2) in
  let c11 = c_pub_ok(dec_out(encode_publish(c10, 1, 0, 1, 42, 3072, 3, 3584, 2)), 11, 1, 0, 1, 42, 2) in
  let c12 = c_pub_ok(dec_out(encode_publish(c11, 2, 0, 0, 777, 3072, 3, 3584, 2)), 12, 2, 0, 0, 777, 2) in
  let a1 = c_ack_save(dec_out(encode_pub_ack(c12, 4, 42, 0)), 7169, 4, 0, 42) in
  let a2 = c_ack_chain(dec_out(encode_pub_ack(a1, 5, 777, 0)), 7170, 7169, 5, 0, 777) in
  let a3 = c_ack_chain(dec_out(encode_pub_ack(a2, 6, 777, 0)), 7171, 7170, 6, 2, 777) in
  let c13 = c_ack_done(dec_out(encode_pub_ack(a3, 7, 777, 0)), 13, 7171, 7, 0, 777) in
  g_mark(c13, 7941, 13);

// Tests 14..20: SUBSCRIBE/SUBACK, UNSUBSCRIBE/UNSUBACK, PINGREQ/PINGRESP, DISCONNECT
fn g_t14_20(s:ints) -> ints =
  let c14 = c_sub_ok(dec_out(encode_subscribe(write_str5(s, 3072, 97, 47, 43, 47, 98), 11, 3072, 5, 1)), 14, 8, 2, 11, 1) in
  let c15 = c_rc_ok(decode_packet(write_str6(c14, 1024, 144, 4, 0, 11, 0, 1), 1024, 6), 15, 9, 11, 1) in
  let c16 = c_sub_ok(dec_out(encode_unsubscribe(c15, 12, 3072, 5)), 16, 10, 2, 12, 1) in
  let c17 = c_rc_ok(decode_packet(write_str6(c16, 1024, 176, 4, 0, 12, 0, 0), 1024, 6), 17, 11, 12, 0) in
  let c18 = c_ping_ok(dec_out(encode_ping(c17, 12)), 18, 12) in
  let c19 = c_ping_ok(dec_out(encode_ping(c18, 13)), 19, 13) in
  let c20 = c_disc_ok(dec_out(encode_disconnect(c19, 0)), 20, 0) in
  g_mark(c20, 7942, 20);

fn c_bad_filters25(s:ints, id:int) -> ints =
  g_rec(s, id, (valid_topic_filter(s, 3072, 5) == 0 && valid_topic_filter(s, 3100, 4) == 0) ? 1 : 0);

fn c_bad_pubs26(s:ints, id:int) -> ints =
  g_rec(s, id, (valid_pub_topic(s, 3584, 0) == 0 && valid_pub_topic(s, 3584, 2) == 0 && valid_pub_topic(s, 3586, 2) == 0 && valid_pub_topic(s, 3588, 1) == 0) ? 1 : 0);

// Tests 21..26: Wildcard matcher ('+', '#', '$SYS' rule, invalid filters/publish topics)
fn g_t21_26(s:ints) -> ints =
  let b21 = w(w(w(w(w(w(s, 3072, 97), 3073, 47), 3074, 98), 3584, 97), 3585, 47), 3586, 98) in
  let c21a = c_match_save(b21, 7180, 3072, 3, 3584, 3, 1) in
  let c21 = c_match_done(w(c21a, 3586, 99), 21, 7180, 3072, 3, 3584, 3, 0) in
  let c22a = c_match_save(write_str5(write_str5(c21, 3072, 97, 47, 43, 47, 99), 3584, 97, 47, 98, 47, 99), 7181, 3072, 5, 3584, 5, 1) in
  let c22 = c_match_done(w(write_str6(c22a, 3584, 97, 47, 98, 47, 100, 47), 3590, 99), 22, 7181, 3072, 5, 3584, 7, 0) in
  let c23a = c_match_save(w(w(w(w(c22, 3072, 97), 3073, 47), 3074, 35), 3584, 97), 7182, 3072, 3, 3584, 1, 1) in
  let c23 = c_match_done(write_str5(c23a, 3584, 97, 47, 98, 47, 99), 23, 7182, 3072, 3, 3584, 5, 1) in
  let c24a = c_match_save(w(write_str4(c23, 3584, 36, 83, 89, 83), 3072, 35), 7183, 3072, 1, 3584, 4, 0) in
  let c24 = c_match_done(w(w(w(c24a, 3072, 43), 3073, 47), 3074, 97), 24, 7183, 3072, 3, 3584, 4, 0) in
  let c25 = c_bad_filters25(write_str4(write_str5(c24, 3072, 97, 47, 35, 47, 98), 3100, 97, 47, 98, 43), 25) in
  let c26 = c_bad_pubs26(write_str5(c25, 3584, 97, 0, 97, 43, 35), 26) in
  g_mark(c26, 7943, 26);

// Tests 27..33: Negative wire framing, flags, reserved bits, truncation, trailing garbage
fn g_t27_33(s:ints) -> ints =
  let c27a = c_save_err(decode_packet(w(w(s, 1024, 0), 1025, 0), 1024, 2), 7172, -3) in
  let c27 = c_prev_err(decode_packet(w(w(c27a, 1024, 240), 1025, 0), 1024, 2), 27, 7172, -3) in
  let c28 = c_err(decode_packet(w(w(c27, 1024, 96), 1025, 0), 1024, 2), 28, -3) in
  let c29 = c_err(decode_packet(w(w(c28, 1024, 128), 1025, 0), 1024, 2), 29, -3) in
  let c30 = c_err(decode_packet(w(w(c29, 1024, 54), 1025, 0), 1024, 2), 30, -6) in
  let c31 = c_err(decode_packet(w(w(c30, 1024, 56), 1025, 0), 1024, 2), 31, -6) in
  let c32 = c_err(decode_packet(w(w(c31, 1024, 192), 1025, 2), 1024, 2), 32, -4) in
  c_err(decode_packet(w(w(w(c32, 1024, 192), 1025, 0), 1026, 255), 1024, 3), 33, -5);

// Tests 34..36: Client SM valid lifecycle, invalid SM transition, seccomp-BPF (EF_NET_TCP|EF_TIME=72)
fn g_t34_36(s:ints) -> ints =
  let c34 = c_sm_ok(sm_step(sm_step(sm_step(sm_step(sm_step(sm_step(sm_step(sm_step(sm_step(sm_step(
    w(w(s, 0, 0), 1, 0), 1), 2), 3), 4), 5), 6), 7), 8), 9), 10), 34) in
  let c35 = c_err(sm_step(w(c34, 0, 0), 4), 35, -20) in
  let ins = eff_seccomp_plan(72, 41, 1) in
  let ok_allow = (ins == 77 && eff_seccomp_plan(72, 0, 0) == 77 && eff_seccomp_plan(72, 1, 0) == 77 &&
                  eff_seccomp_plan(72, 9, 0) == 77 && eff_seccomp_plan(72, 60, 0) == 77 &&
                  eff_seccomp_plan(72, 228, 0) == 77 && eff_seccomp_plan(72, 231, 0) == 77 &&
                  eff_seccomp_plan(72, 232, 0) == 77) ? 1 : 0 in
  let ok_deny = (eff_seccomp_plan(72, 257, 131072) == -101 && eff_seccomp_plan(72, 59, 0) == -101 &&
                 eff_seccomp_plan(72, 58, 0) == -101 && eff_seccomp_plan(72, 11, 0) == -101 &&
                 eff_seccomp_plan(72, 41, 2) == -105) ? 1 : 0 in
  g_mark(g_rec(w(w(w(c35, 7945, 72), 7946, ins), 7947, m_proto_v5()), 36, (ok_allow & ok_deny)), 7944, 36);

fn g_finish(s:ints) -> ints =
  let passed = ints_get(s, 7937, 0) in
  let total  = ints_get(s, 7938, 0) in
  w(s, 7936, (passed == total && total == 36) ? 1 : 0);

fn main(s:ints) -> ints =
  g_finish(g_t34_36(g_t27_33(g_t21_26(g_t14_20(g_t7_13(g_t1_6(
    w(w(w(w(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0))))))));
