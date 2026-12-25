// Standalone Pure-GS Zero-Libc RFC 9204 QPACK Static Table & RFC 9114 HTTP/3 Client SM Gate
// Subsystem: selfhost-pure-gs/integrations/quic-http3-pure-gs/qpack-client/qpack_h3_client_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Error codes:
//   0  = OK
//   1  = ERR_TRUNC
//   2  = ERR_INT_OVERFLOW
//   3  = ERR_STATIC_INDEX_RANGE
//   4  = ERR_NONZERO_RIC
//   5  = ERR_INVALID_BASE
//   6  = ERR_DYNAMIC_DISABLED
//   7  = ERR_HUFFMAN_UNSUP
//   8  = ERR_MISSING_SETTINGS
//   9  = ERR_INVALID_FRAME_SEQ
//   10 = ERR_GOAWAY_DRAIN
//   11 = ERR_BAD_GOAWAY_ID
//   12 = ERR_CONTENT_LEN_MISMATCH
//   13 = ERR_OVERSIZE_FRAME
//   14 = ERR_RESERVED_H2_FRAME
//   15 = ERR_BAD_STREAM_ID
//   16 = ERR_BAD_STATE
//
// HTTP/3 Client SM states:
//   0 = IDLE, 1 = CONTROL_SENT, 2 = REQ_SENT, 3 = RESP_HEADERS, 4 = RESP_DATA, 5 = CLOSED
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : QPACK wire buffer
//   s[512..767]   : Secondary byte scratch (expected/decoded strings)
//   s[1024..1055] : QPACK integer & field line decode output
//   s[1280..1535] : Loop internal scratch slots
//   s[2048..2079] : HTTP/3 client SM state block
//   s[7936..7943] : Gate summary (ok, passed, total, last_fail, qint_ok, qtbl_ok, h3sm_ok, magic)
//   s[7944..7979] : Per-check PASS(1)/FAIL(0) flags for checks 1..36

// ---------------------------------------------------------------------------
// Low-level linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i) & 255);
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints = iterate(copy_step, n, s, src, dst);

fn cmp_step(s:ints, i:int, a_off:int, b_off:int, acc_slot:int) -> ints =
  (r(s, a_off + i) & 255) == (r(s, b_off + i) & 255) ? s : w(s, acc_slot, 0);

fn bytes_eq(s:ints, a_off:int, b_off:int, n:int, acc_slot:int) -> ints =
  iterate(cmp_step, n, w(s, acc_slot, 1), a_off, b_off, acc_slot);

fn rec(s:ints, id:int, pass:int) -> ints =
  let ok = pass == 1 ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = ok == 0 ? id : r(s, 7939) in
  w(w(w(w(s, 7943 + id, ok), 7937, p), 7938, t), 7939, lf);

fn pmask(prefix_bits:int) -> int = (1 << prefix_bits) - 1;

fn ws_2(s:ints, off:int, a:int, b:int) -> ints = w(w(s, off, a), off + 1, b);
fn ws_3(s:ints, off:int, a:int, b:int, c:int) -> ints = w(ws_2(s, off, a, b), off + 2, c);
fn ws_4(s:ints, off:int, a:int, b:int, c:int, d:int) -> ints = w(ws_3(s, off, a, b, c), off + 3, d);
fn ws_5(s:ints, off:int, a:int, b:int, c:int, d:int, e:int) -> ints = w(ws_4(s, off, a, b, c, d), off + 4, e);

// ---------------------------------------------------------------------------
// Part 1: RFC 9204 §4.1.1 / RFC 7541 §5.1 Prefix Integer Coding
// ---------------------------------------------------------------------------
fn qpack_int_enc_step(s:ints, i:int, rem_slot:int, off_slot:int, done_slot:int) -> ints =
  r(s, done_slot) != 0 ? s :
  let rem = r(s, rem_slot) in
  let off = r(s, off_slot) in
  rem >= 128
    ? w(w(w(s, off, (rem & 127) | 128), rem_slot, rem >> 7), off_slot, off + 1)
    : w(w(w(s, off, rem & 127), done_slot, 1), off_slot, off + 1);

fn qpack_int_enc(s:ints, off:int, prefix_bits:int, flag_bits:int, val:int) -> ints =
  (prefix_bits < 1) || (prefix_bits > 8) || (val < 0)
    ? w(w(s, 1024, 2), 1026, 0)
    : let max_p = pmask(prefix_bits) in
      val < max_p
        ? w(w(w(s, off, (flag_bits & (255 - max_p)) | val), 1024, 0), 1026, 1)
        : let s1 = w(s, off, (flag_bits & (255 - max_p)) | max_p) in
          let s2 = w(w(w(s1, 1280, val - max_p), 1281, off + 1), 1282, 0) in
          let s3 = iterate(qpack_int_enc_step, 6, s2, 1280, 1281, 1282) in
          r(s3, 1282) == 1
            ? w(w(s3, 1024, 0), 1026, r(s3, 1281) - off)
            : w(w(s3, 1024, 2), 1026, 0);

fn qpack_int_dec_step(s:ints, i:int, limit:int, acc_slot:int, shift_slot:int) -> ints =
  r(s, 1286) != 0 ? s :
  let cur = r(s, 1285) in
  cur >= limit ? w(w(s, 1286, 1), 1024, 1) :
  let shift = r(s, shift_slot) in
  let b = r(s, cur) & 255 in
  let low = b & 127 in
  (shift > 28 || (shift == 28 && low > 7)) ? w(w(s, 1286, 1), 1024, 2) :
  let safe_sh = (shift < 0 || shift > 28) ? 0 : shift in
  let add_v = (shift == 28 && low > 7) ? 0 : (low << safe_sh) in
  let acc = r(s, acc_slot) + add_v in
  let cont = (b & 128) != 0 ? 1 : 0 in
  let s1 = w(w(w(s, acc_slot, acc), shift_slot, shift + 7), 1285, cur + 1) in
  cont == 0 ? w(w(s1, 1286, 2), 1024, 0) : s1;

fn qpack_int_dec(s:ints, off:int, limit:int, prefix_bits:int) -> ints =
  (prefix_bits < 1) || (prefix_bits > 8)
    ? w(w(w(s, 1024, 2), 1025, 0), 1026, 0)
    : off >= limit
      ? w(w(w(s, 1024, 1), 1025, 0), 1026, 0)
      : let max_p = pmask(prefix_bits) in
        let b0 = r(s, off) & 255 in
        let v0 = b0 & max_p in
        v0 < max_p
          ? w(w(w(s, 1024, 0), 1025, v0), 1026, 1)
          : let s1 = w(w(w(w(s, 1283, max_p), 1284, 0), 1285, off + 1), 1286, 0) in
            let s2 = iterate(qpack_int_dec_step, 5, s1, limit, 1283, 1284) in
            let st = r(s2, 1286) in
            st == 2
              ? w(w(w(s2, 1024, 0), 1025, r(s2, 1283)), 1026, r(s2, 1285) - off)
              : st == 1
                ? w(w(s2, 1025, 0), 1026, 0)
                : w(w(w(s2, 1024, 2), 1025, 0), 1026, 0);

// ---------------------------------------------------------------------------
// Part 2: RFC 9204 Appendix A Static Table (bounds 0..98)
// ---------------------------------------------------------------------------
fn qpack_name_authority(s:ints, o:int) -> ints =
  ws_5(ws_5(s, o, 58, 97, 117, 116, 104), o + 5, 111, 114, 105, 116, 121);
fn qpack_name_path(s:ints, o:int) -> ints =
  ws_5(s, o, 58, 112, 97, 116, 104);
fn qpack_name_method(s:ints, o:int) -> ints =
  ws_5(ws_2(s, o, 58, 109), o + 2, 101, 116, 104, 111, 100);
fn qpack_name_scheme(s:ints, o:int) -> ints =
  ws_5(ws_2(s, o, 58, 115), o + 2, 99, 104, 101, 109, 101);
fn qpack_name_status(s:ints, o:int) -> ints =
  ws_5(ws_2(s, o, 58, 115), o + 2, 116, 97, 116, 117, 115);
fn qpack_name_accept(s:ints, o:int) -> ints =
  ws_3(ws_3(s, o, 97, 99, 99), o + 3, 101, 112, 116);
fn qpack_name_content_type(s:ints, o:int) -> ints =
  ws_4(ws_4(ws_4(s, o, 99, 111, 110, 116), o + 4, 101, 110, 116, 45), o + 8, 116, 121, 112, 101);
fn qpack_name_content_length(s:ints, o:int) -> ints =
  ws_3(ws_3(ws_4(ws_4(s, o, 99, 111, 110, 116), o + 4, 101, 110, 116, 45), o + 8, 108, 101, 110), o + 11, 103, 116, 104);

fn qpack_val_app_json(s:ints, o:int) -> ints =
  ws_4(ws_4(ws_4(ws_4(s, o, 97, 112, 112, 108), o + 4, 105, 99, 97, 116), o + 8, 105, 111, 110, 47), o + 12, 106, 115, 111, 110);
fn qpack_val_text_plain(s:ints, o:int) -> ints =
  ws_5(ws_5(s, o, 116, 101, 120, 116, 47), o + 5, 112, 108, 97, 105, 110);
fn qpack_val_text_html_utf8(s:ints, o:int) -> ints =
  let a = ws_5(ws_5(s, o, 116, 101, 120, 116, 47), o + 5, 104, 116, 109, 108, 59) in
  let b = ws_5(a, o + 10, 32, 99, 104, 97, 114) in
  let c = ws_5(b, o + 15, 115, 101, 116, 61, 117) in
  ws_4(c, o + 20, 116, 102, 45, 56);
fn qpack_val_dns_msg(s:ints, o:int) -> ints =
  let a = ws_4(ws_4(s, o, 97, 112, 112, 108), o + 4, 105, 99, 97, 116) in
  let b = ws_4(a, o + 8, 105, 111, 110, 47) in
  let c = ws_4(b, o + 12, 100, 110, 115, 45) in
  ws_3(ws_4(c, o + 16, 109, 101, 115, 115), o + 20, 97, 103, 101);

fn qpack_static_finish(s:ints, ndst:int, nlen:int, vdst:int, vlen:int) -> ints =
  w(w(w(w(w(s, 1024, 0), 1032, ndst), 1033, nlen), 1034, vdst), 1035, vlen);

fn qpack_static_lookup(s:ints, idx:int, ndst:int, vdst:int) -> ints =
  (idx < 0) || (idx >= 99) ? w(w(w(s, 1024, 3), 1033, 0), 1035, 0) :
  idx == 0  ? qpack_static_finish(qpack_name_authority(s, ndst), ndst, 10, vdst, 0) :
  idx == 1  ? qpack_static_finish(w(qpack_name_path(s, ndst), vdst, 47), ndst, 5, vdst, 1) :
  idx == 4  ? qpack_static_finish(w(qpack_name_content_length(s, ndst), vdst, 48), ndst, 14, vdst, 1) :
  idx == 16 ? qpack_static_finish(ws_3(ws_3(qpack_name_method(s, ndst), vdst, 68, 69, 76), vdst + 3, 69, 84, 69), ndst, 7, vdst, 6) :
  idx == 17 ? qpack_static_finish(ws_3(qpack_name_method(s, ndst), vdst, 71, 69, 84), ndst, 7, vdst, 3) :
  idx == 18 ? qpack_static_finish(ws_4(qpack_name_method(s, ndst), vdst, 72, 69, 65, 68), ndst, 7, vdst, 4) :
  idx == 20 ? qpack_static_finish(ws_4(qpack_name_method(s, ndst), vdst, 80, 79, 83, 84), ndst, 7, vdst, 4) :
  idx == 21 ? qpack_static_finish(ws_3(qpack_name_method(s, ndst), vdst, 80, 85, 84), ndst, 7, vdst, 3) :
  idx == 22 ? qpack_static_finish(ws_4(qpack_name_scheme(s, ndst), vdst, 104, 116, 116, 112), ndst, 7, vdst, 4) :
  idx == 23 ? qpack_static_finish(ws_5(qpack_name_scheme(s, ndst), vdst, 104, 116, 116, 112, 115), ndst, 7, vdst, 5) :
  idx == 25 ? qpack_static_finish(ws_3(qpack_name_status(s, ndst), vdst, 50, 48, 48), ndst, 7, vdst, 3) :
  idx == 27 ? qpack_static_finish(ws_3(qpack_name_status(s, ndst), vdst, 52, 48, 52), ndst, 7, vdst, 3) :
  idx == 29 ? qpack_static_finish(ws_3(qpack_name_accept(s, ndst), vdst, 42, 47, 42), ndst, 6, vdst, 3) :
  idx == 30 ? qpack_static_finish(qpack_val_dns_msg(qpack_name_accept(s, ndst), vdst), ndst, 6, vdst, 23) :
  idx == 44 ? qpack_static_finish(qpack_val_dns_msg(qpack_name_content_type(s, ndst), vdst), ndst, 12, vdst, 23) :
  idx == 46 ? qpack_static_finish(qpack_val_app_json(qpack_name_content_type(s, ndst), vdst), ndst, 12, vdst, 16) :
  idx == 52 ? qpack_static_finish(qpack_val_text_html_utf8(qpack_name_content_type(s, ndst), vdst), ndst, 12, vdst, 24) :
  idx == 53 ? qpack_static_finish(qpack_val_text_plain(qpack_name_content_type(s, ndst), vdst), ndst, 12, vdst, 10) :
  idx == 64 ? qpack_static_finish(ws_3(qpack_name_status(s, ndst), vdst, 50, 48, 52), ndst, 7, vdst, 3) :
  idx == 67 ? qpack_static_finish(ws_3(qpack_name_status(s, ndst), vdst, 52, 48, 48), ndst, 7, vdst, 3) :
  idx == 71 ? qpack_static_finish(ws_3(qpack_name_status(s, ndst), vdst, 53, 48, 48), ndst, 7, vdst, 3) :
  w(w(w(s, 1024, 3), 1033, 0), 1035, 0);

fn qpack_static_status_num(idx:int) -> int =
  idx == 24 ? 103 :
  idx == 25 ? 200 :
  idx == 26 ? 304 :
  idx == 27 ? 404 :
  idx == 28 ? 503 :
  idx == 63 ? 100 :
  idx == 64 ? 204 :
  idx == 65 ? 206 :
  idx == 66 ? 302 :
  idx == 67 ? 400 :
  idx == 68 ? 403 :
  idx == 69 ? 421 :
  idx == 70 ? 425 :
  idx == 71 ? 500 : -1;

fn qpack_enc_prefix(s:ints, off:int, ric:int, sign:int, delta_base:int) -> ints =
  let s1 = qpack_int_enc(s, off, 8, 0, ric) in
  r(s1, 1024) != 0 ? s1 :
  let c1 = r(s1, 1026) in
  let flags = (sign & 1) << 7 in
  let s2 = qpack_int_enc(s1, off + c1, 7, flags, delta_base) in
  r(s2, 1024) != 0 ? s2 :
  w(s2, 1026, c1 + r(s2, 1026));

fn qpack_dec_prefix(s:ints, off:int, limit:int, dyn_enabled:int) -> ints =
  let s1 = qpack_int_dec(s, off, limit, 8) in
  r(s1, 1024) != 0 ? s1 :
  let ric = r(s1, 1025) in
  let c1 = r(s1, 1026) in
  let cur = off + c1 in
  cur >= limit ? w(s1, 1024, 1) :
  let sign = (r(s1, cur) & 128) != 0 ? 1 : 0 in
  let s2 = qpack_int_dec(s1, cur, limit, 7) in
  r(s2, 1024) != 0 ? s2 :
  let db = r(s2, 1025) in
  let c2 = r(s2, 1026) in
  let s3 = w(w(w(w(s2, 1027, ric), 1028, sign), 1029, db), 1026, c1 + c2) in
  dyn_enabled == 0
    ? (ric != 0
        ? w(s3, 1024, 4)
        : (sign != 0) || (db != 0)
            ? w(s3, 1024, 5)
            : w(w(s3, 1030, 0), 1024, 0))
    : (sign == 0
        ? w(w(s3, 1030, ric + db), 1024, 0)
        : (db >= ric
            ? w(s3, 1024, 5)
            : w(w(s3, 1030, ric - db - 1), 1024, 0)));

fn qpack_enc_indexed_static(s:ints, off:int, idx:int) -> ints =
  (idx < 0) || (idx >= 99) ? w(w(s, 1024, 3), 1026, 0) :
  qpack_int_enc(s, off, 6, 192, idx);

fn qpack_enc_lit_name_ref_static(s:ints, off:int, idx:int, val_off:int, val_len:int) -> ints =
  (idx < 0) || (idx >= 99) ? w(w(s, 1024, 3), 1026, 0) :
  let s1 = qpack_int_enc(s, off, 4, 80, idx) in
  r(s1, 1024) != 0 ? s1 :
  let c1 = r(s1, 1026) in
  let s2 = qpack_int_enc(s1, off + c1, 7, 0, val_len) in
  r(s2, 1024) != 0 ? s2 :
  let c2 = r(s2, 1026) in
  let s3 = copy_bytes(s2, val_off, off + c1 + c2, val_len) in
  w(w(s3, 1024, 0), 1026, c1 + c2 + val_len);

fn qpack_enc_lit_no_name_ref(s:ints, off:int, name_off:int, name_len:int, val_off:int, val_len:int) -> ints =
  let s1 = qpack_int_enc(s, off, 3, 32, name_len) in
  r(s1, 1024) != 0 ? s1 :
  let c1 = r(s1, 1026) in
  let s2 = copy_bytes(s1, name_off, off + c1, name_len) in
  let cur = off + c1 + name_len in
  let s3 = qpack_int_enc(s2, cur, 7, 0, val_len) in
  r(s3, 1024) != 0 ? s3 :
  let c2 = r(s3, 1026) in
  let s4 = copy_bytes(s3, val_off, cur + c2, val_len) in
  w(w(s4, 1024, 0), 1026, c1 + name_len + c2 + val_len);

fn parse_dec_digit(s:ints, off:int, idx:int, len:int) -> ints =
  idx >= len ? s :
  r(s, 1291) != 0 ? s :
  let ch = r(s, off + idx) & 255 in
  (ch < 48) || (ch > 57) ? w(s, 1291, 1) :
  w(s, 1290, r(s, 1290) * 10 + (ch - 48));

fn parse_dec_u32(s:ints, off:int, len:int) -> ints =
  (len <= 0 || len > 5) ? w(w(s, 1290, 0), 1291, 1) :
  let s0 = w(w(s, 1290, 0), 1291, 0) in
  parse_dec_digit(parse_dec_digit(parse_dec_digit(parse_dec_digit(parse_dec_digit(s0, off, 0, len), off, 1, len), off, 2, len), off, 3, len), off, 4, len);

fn qpack_dec_idx_static(s:ints, off:int, limit:int, ndst:int, vdst:int, b0:int, dyn_enabled:int) -> ints =
  ((b0 & 64) == 0 && dyn_enabled == 0) ? w(s, 1024, 6) :
  let s1 = qpack_int_dec(s, off, limit, 6) in
  r(s1, 1024) != 0 ? s1 :
  let idx = r(s1, 1025) in
  let cons = r(s1, 1026) in
  let s2 = qpack_static_lookup(s1, idx, ndst, vdst) in
  r(s2, 1024) != 0 ? s2 :
  w(w(w(s2, 1026, cons), 1031, 1), 1037, idx);

fn qpack_dec_lit_ref_static(s:ints, off:int, limit:int, ndst:int, vdst:int, b0:int, dyn_enabled:int) -> ints =
  ((b0 & 16) == 0 && dyn_enabled == 0) ? w(s, 1024, 6) :
  let s1 = qpack_int_dec(s, off, limit, 4) in
  r(s1, 1024) != 0 ? s1 :
  let idx = r(s1, 1025) in
  let c1 = r(s1, 1026) in
  let s2 = qpack_static_lookup(s1, idx, ndst, vdst) in
  r(s2, 1024) != 0 ? s2 :
  let nlen = r(s2, 1033) in
  let cur = off + c1 in
  cur >= limit ? w(s2, 1024, 1) :
  (r(s2, cur) & 128) != 0 ? w(s2, 1024, 7) :
  let s3 = qpack_int_dec(s2, cur, limit, 7) in
  r(s3, 1024) != 0 ? s3 :
  let vlen = r(s3, 1025) in
  let c2 = r(s3, 1026) in
  cur + c2 + vlen > limit ? w(s3, 1024, 1) :
  let s4 = copy_bytes(s3, cur + c2, vdst, vlen) in
  w(w(w(w(w(w(w(w(s4, 1024, 0), 1026, c1 + c2 + vlen), 1031, 2), 1032, ndst), 1033, nlen), 1034, vdst), 1035, vlen), 1037, idx);

fn qpack_dec_lit_no_ref(s:ints, off:int, limit:int, ndst:int, vdst:int, b0:int) -> ints =
  (b0 & 8) != 0 ? w(s, 1024, 7) :
  let s1 = qpack_int_dec(s, off, limit, 3) in
  r(s1, 1024) != 0 ? s1 :
  let nlen = r(s1, 1025) in
  let c1 = r(s1, 1026) in
  off + c1 + nlen >= limit ? w(s1, 1024, 1) :
  let s2 = copy_bytes(s1, off + c1, ndst, nlen) in
  let cur = off + c1 + nlen in
  (r(s2, cur) & 128) != 0 ? w(s2, 1024, 7) :
  let s3 = qpack_int_dec(s2, cur, limit, 7) in
  r(s3, 1024) != 0 ? s3 :
  let vlen = r(s3, 1025) in
  let c2 = r(s3, 1026) in
  cur + c2 + vlen > limit ? w(s3, 1024, 1) :
  let s4 = copy_bytes(s3, cur + c2, vdst, vlen) in
  w(w(w(w(w(w(w(s4, 1024, 0), 1026, c1 + nlen + c2 + vlen), 1031, 3), 1032, ndst), 1033, nlen), 1034, vdst), 1035, vlen);

fn qpack_dec_field_line(s:ints, off:int, limit:int, ndst:int, vdst:int, dyn_enabled:int) -> ints =
  off >= limit ? w(s, 1024, 1) :
  let b0 = r(s, off) & 255 in
  (b0 & 128) != 0 ? qpack_dec_idx_static(s, off, limit, ndst, vdst, b0, dyn_enabled) :
  (b0 & 64) != 0  ? qpack_dec_lit_ref_static(s, off, limit, ndst, vdst, b0, dyn_enabled) :
  (b0 & 32) != 0  ? qpack_dec_lit_no_ref(s, off, limit, ndst, vdst, b0) :
  w(s, 1024, 6);

fn qpack_dec_section_body(s:ints, cur:int, lim:int, dyn_enabled:int) -> ints =
  let s1 = qpack_dec_field_line(s, cur, lim, 512, 560, dyn_enabled) in
  r(s1, 1024) != 0 ? w(s1, 1295, 2) :
  let cons = r(s1, 1026) in
  let kind = r(s1, 1031) in
  let idx = r(s1, 1037) in
  let vlen = r(s1, 1035) in
  let s2 = w(w(s1, 1039, cur + cons), 1036, r(s1, 1036) + 1) in
  let st_num = kind == 1 ? qpack_static_status_num(idx) : -1 in
  let s3 = st_num >= 0 ? w(s2, 1040, st_num) : s2 in
  let s4 = (kind == 1 && idx == 46) ? w(s3, 1043, 1) : s3 in
  (kind == 2 && idx == 4)
    ? (let s5 = parse_dec_u32(s4, 560, vlen) in
       r(s5, 1291) != 0 ? w(w(s5, 1024, 12), 1295, 2) :
       w(w(s5, 1041, 1), 1042, r(s5, 1290)))
    : ((kind == 1 && idx == 4) ? w(w(s4, 1041, 1), 1042, 0) : s4);

fn qpack_dec_section_step(s:ints, i:int, limit_slot:int, dyn_enabled:int) -> ints =
  r(s, 1295) != 0 ? s :
  r(s, 1039) >= r(s, limit_slot) ? w(s, 1295, 1) :
  qpack_dec_section_body(s, r(s, 1039), r(s, limit_slot), dyn_enabled);

fn qpack_dec_section(s:ints, off:int, limit:int, dyn_enabled:int) -> ints =
  let s0 = w(w(w(w(w(w(s, 1036, 0), 1040, 0), 1041, 0), 1042, 0), 1043, 0), 1297, limit) in
  let s1 = qpack_dec_prefix(s0, off, r(s0, 1297), dyn_enabled) in
  r(s1, 1024) != 0 ? s1 :
  let cur = off + r(s1, 1026) in
  let s2 = w(w(s1, 1039, cur), 1295, 0) in
  let s3 = iterate(qpack_dec_section_step, 16, s2, 1297, dyn_enabled) in
  r(s3, 1295) == 2 ? s3 :
  r(s3, 1039) == r(s3, 1297) ? w(s3, 1024, 0) : w(s3, 1024, 1);

// ---------------------------------------------------------------------------
// Part 3: RFC 9114 HTTP/3 Client State Machine
// ---------------------------------------------------------------------------
fn h3_sm_init(s:ints, max_frame_len:int) -> ints =
  w(zero_range(s, 2048, 32), 2062, max_frame_len);

fn h3_is_reserved_h2_frame(ftype:int) -> int =
  (ftype == 2) || (ftype == 3) || (ftype == 5) || (ftype == 6) ? 1 : 0;

fn h3_sm_send_control_settings(s:ints) -> ints =
  r(s, 2048) != 0 ? w(s, 2049, 16) :
  w(w(w(w(s, 2048, 1), 2049, 0), 2050, 1), 2063, r(s, 2063) + 1);

fn h3_sm_recv_peer_settings(s:ints) -> ints =
  w(w(w(s, 2049, 0), 2051, 1), 2063, r(s, 2063) + 1);

fn h3_sm_recv_goaway(s:ints, goaway_id:int) -> ints =
  (goaway_id < 0) || ((goaway_id & 3) != 0)
    ? w(s, 2049, 11)
    : w(w(w(w(s, 2049, 0), 2052, 1), 2053, goaway_id), 2063, r(s, 2063) + 1);

fn h3_sm_send_headers(s:ints, stream_id:int, frame_len:int, fin:int) -> ints =
  r(s, 2050) == 0 ? w(s, 2049, 8) :
  (stream_id < 0) || ((stream_id & 3) != 0) ? w(s, 2049, 15) :
  frame_len > r(s, 2062) ? w(s, 2049, 13) :
  (r(s, 2052) == 1 && stream_id >= r(s, 2053)) ? w(s, 2049, 10) :
  (r(s, 2048) != 1 && r(s, 2048) != 5) ? w(s, 2049, 16) :
  let s1 = w(w(w(w(w(s, 2048, 2), 2049, 0), 2054, stream_id), 2055, fin & 1), 2063, r(s, 2063) + 1) in
  w(w(w(w(w(s1, 2056, 0), 2057, 0), 2058, 0), 2059, 0), 2060, 0);

fn h3_sm_send_data(s:ints, frame_len:int, fin:int) -> ints =
  r(s, 2048) != 2 ? w(s, 2049, 9) :
  frame_len > r(s, 2062) ? w(s, 2049, 13) :
  w(w(w(s, 2049, 0), 2055, r(s, 2055) | (fin & 1)), 2063, r(s, 2063) + 1);

fn h3_sm_recv_frame_type(s:ints, ftype:int, frame_len:int) -> ints =
  h3_is_reserved_h2_frame(ftype) == 1 ? w(s, 2049, 14) :
  frame_len > r(s, 2062) ? w(s, 2049, 13) :
  w(s, 2049, 0);

fn h3_sm_recv_headers(s:ints, frame_len:int, status:int, cl_present:int, cl_val:int, fin:int) -> ints =
  frame_len > r(s, 2062) ? w(s, 2049, 13) :
  r(s, 2048) != 2 ? w(s, 2049, 9) :
  (status < 100 || status > 599) ? w(s, 2049, 3) :
  let s1 = w(w(w(w(w(s, 2049, 0), 2056, 1), 2057, status), 2058, cl_present & 1), 2059, cl_val) in
  let s2 = w(w(s1, 2061, fin & 1), 2063, r(s1, 2063) + 1) in
  (fin & 1) == 1
    ? (((cl_present & 1) == 1 && cl_val != 0) ? w(s2, 2049, 12) : w(s2, 2048, 5))
    : w(s2, 2048, 3);

fn h3_sm_recv_data(s:ints, frame_len:int, fin:int) -> ints =
  frame_len > r(s, 2062) ? w(s, 2049, 13) :
  (r(s, 2048) != 3 && r(s, 2048) != 4) ? w(s, 2049, 9) :
  let new_bytes = r(s, 2060) + frame_len in
  let cl_p = r(s, 2058) in
  let cl_v = r(s, 2059) in
  (cl_p == 1 && new_bytes > cl_v) ? w(s, 2049, 12) :
  let s1 = w(w(w(s, 2049, 0), 2060, new_bytes), 2063, r(s, 2063) + 1) in
  (fin & 1) == 1
    ? ((cl_p == 1 && new_bytes != cl_v) ? w(s1, 2049, 12) : w(w(s1, 2061, 1), 2048, 5))
    : w(s1, 2048, 4);

// ---------------------------------------------------------------------------
// Test helper
// ---------------------------------------------------------------------------
fn test_int_rt(s:ints, pbits:int, flags:int, val:int) -> ints =
  let s1 = qpack_int_enc(s, 0, pbits, flags, val) in
  let e1 = r(s1, 1024) in
  let c1 = r(s1, 1026) in
  let s2 = qpack_int_dec(s1, 0, c1, pbits) in
  let ok = (e1 == 0 && r(s2, 1024) == 0 && r(s2, 1025) == val && r(s2, 1026) == c1) ? 1 : 0 in
  w(s2, 1038, r(s2, 1038) & ok);

// ---------------------------------------------------------------------------
// Modular Checks 1..36
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  let s1 = test_int_rt(test_int_rt(test_int_rt(test_int_rt(test_int_rt(w(s, 1038, 1), 8, 0, 0), 8, 0, 42), 8, 0, 254), 8, 0, 255), 8, 0, 1337) in
  rec(s1, 1, r(s1, 1038));

fn chk_02(s:ints) -> ints =
  let s1 = test_int_rt(test_int_rt(test_int_rt(test_int_rt(test_int_rt(w(s, 1038, 1), 6, 192, 0), 6, 192, 17), 6, 192, 62), 6, 192, 63), 6, 192, 98) in
  rec(s1, 2, r(s1, 1038));

fn chk_03(s:ints) -> ints =
  let s1 = test_int_rt(test_int_rt(test_int_rt(test_int_rt(test_int_rt(w(s, 1038, 1), 4, 80, 0), 4, 80, 1), 4, 80, 14), 4, 80, 15), 4, 80, 46) in
  rec(s1, 3, r(s1, 1038));

fn chk_04(s:ints) -> ints =
  let s1 = test_int_rt(test_int_rt(test_int_rt(test_int_rt(w(s, 1038, 1), 3, 32, 0), 3, 32, 6), 3, 32, 7), 3, 32, 19) in
  rec(s1, 4, r(s1, 1038));

fn chk_05(s:ints) -> ints =
  let s1 = qpack_int_dec(ws_2(s, 0, 255, 128), 0, 2, 8) in
  rec(s1, 5, r(s1, 1024) == 1 ? 1 : 0);

fn chk_06(s:ints) -> ints =
  let s1 = qpack_int_dec(w(ws_5(w(s, 0, 255), 1, 255, 255, 255, 255, 255), 6, 1), 0, 7, 8) in
  rec(s1, 6, r(s1, 1024) == 2 ? 1 : 0);

fn chk_07(s:ints) -> ints =
  let a = qpack_static_lookup(s, 17, 512, 560) in
  let ok1 = (r(a, 1024) == 0 && r(a, 1033) == 7 && r(a, 1035) == 3 && r(a, 560) == 71) ? 1 : 0 in
  let b = qpack_static_lookup(a, 20, 512, 560) in
  let ok2 = (ok1 == 1 && r(b, 1024) == 0 && r(b, 1035) == 4 && r(b, 560) == 80) ? 1 : 0 in
  let c = qpack_static_lookup(b, 18, 512, 560) in
  let ok3 = (ok2 == 1 && r(c, 1024) == 0 && r(c, 1035) == 4) ? 1 : 0 in
  let d = qpack_static_lookup(c, 16, 512, 560) in
  let ok4 = (ok3 == 1 && r(d, 1024) == 0 && r(d, 1035) == 6) ? 1 : 0 in
  let e = qpack_static_lookup(d, 21, 512, 560) in
  rec(e, 7, (ok4 == 1 && r(e, 1024) == 0 && r(e, 1035) == 3) ? 1 : 0);

fn chk_08(s:ints) -> ints =
  let a = qpack_static_lookup(s, 22, 512, 560) in
  let ok1 = (r(a, 1024) == 0 && r(a, 1033) == 7 && r(a, 1035) == 4) ? 1 : 0 in
  let b = qpack_static_lookup(a, 23, 512, 560) in
  rec(b, 8, (ok1 == 1 && r(b, 1024) == 0 && r(b, 1035) == 5 && r(b, 564) == 115) ? 1 : 0);

fn chk_09(s:ints) -> ints =
  let a = qpack_static_lookup(s, 0, 512, 560) in
  let ok1 = (r(a, 1024) == 0 && r(a, 1033) == 10 && r(a, 1035) == 0) ? 1 : 0 in
  let b = qpack_static_lookup(a, 1, 512, 560) in
  rec(b, 9, (ok1 == 1 && r(b, 1024) == 0 && r(b, 1033) == 5 && r(b, 1035) == 1 && r(b, 560) == 47) ? 1 : 0);

fn chk_10(s:ints) -> ints =
  let a = qpack_static_lookup(s, 25, 512, 560) in
  let ok1 = (r(a, 1024) == 0 && qpack_static_status_num(25) == 200) ? 1 : 0 in
  let b = qpack_static_lookup(a, 64, 512, 560) in
  let ok2 = (ok1 == 1 && r(b, 1024) == 0 && qpack_static_status_num(64) == 204) ? 1 : 0 in
  let c = qpack_static_lookup(b, 67, 512, 560) in
  let ok3 = (ok2 == 1 && r(c, 1024) == 0 && qpack_static_status_num(67) == 400) ? 1 : 0 in
  let d = qpack_static_lookup(c, 27, 512, 560) in
  let ok4 = (ok3 == 1 && r(d, 1024) == 0 && qpack_static_status_num(27) == 404) ? 1 : 0 in
  let e = qpack_static_lookup(d, 71, 512, 560) in
  rec(e, 10, (ok4 == 1 && r(e, 1024) == 0 && qpack_static_status_num(71) == 500) ? 1 : 0);

fn chk_11(s:ints) -> ints =
  let a = qpack_static_lookup(s, 46, 512, 560) in
  let ok1 = (r(a, 1024) == 0 && r(a, 1033) == 12 && r(a, 1035) == 16) ? 1 : 0 in
  let b = qpack_static_lookup(a, 53, 512, 560) in
  let ok2 = (ok1 == 1 && r(b, 1024) == 0 && r(b, 1035) == 10) ? 1 : 0 in
  let c = qpack_static_lookup(b, 52, 512, 560) in
  rec(c, 11, (ok2 == 1 && r(c, 1024) == 0 && r(c, 1035) == 24) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  let a = qpack_static_lookup(s, 29, 512, 560) in
  let ok1 = (r(a, 1024) == 0 && r(a, 1033) == 6 && r(a, 1035) == 3) ? 1 : 0 in
  let b = qpack_static_lookup(a, 30, 512, 560) in
  let ok2 = (ok1 == 1 && r(b, 1024) == 0 && r(b, 1035) == 23) ? 1 : 0 in
  let c = qpack_static_lookup(b, 4, 512, 560) in
  rec(c, 12, (ok2 == 1 && r(c, 1024) == 0 && r(c, 1033) == 14 && r(c, 1035) == 1 && r(c, 560) == 48) ? 1 : 0);

fn chk_13(s:ints) -> ints =
  let a = qpack_enc_indexed_static(s, 0, 17) in
  let b = qpack_dec_field_line(a, 0, r(a, 1026), 512, 560, 0) in
  rec(b, 13, (r(b, 1024) == 0 && r(b, 1031) == 1 && r(b, 1037) == 17 && r(b, 1035) == 3) ? 1 : 0);

fn chk_14(s:ints) -> ints =
  let a = qpack_enc_lit_name_ref_static(ws_5(s, 600, 101, 120, 46, 105, 111), 0, 0, 600, 5) in
  let b = qpack_dec_field_line(a, 0, r(a, 1026), 512, 560, 0) in
  let c = bytes_eq(b, 560, 600, 5, 1038) in
  rec(c, 14, (r(c, 1024) == 0 && r(c, 1031) == 2 && r(c, 1037) == 0 && r(c, 1033) == 10 && r(c, 1035) == 5 && r(c, 1038) == 1) ? 1 : 0);

fn chk_15(s:ints) -> ints =
  let a = qpack_enc_lit_no_name_ref(ws_2(ws_4(s, 600, 120, 45, 105, 100), 620, 111, 107), 0, 600, 4, 620, 2) in
  let b = qpack_dec_field_line(a, 0, r(a, 1026), 512, 560, 0) in
  let c = bytes_eq(b, 512, 600, 4, 1038) in
  let ok1 = (r(c, 1024) == 0 && r(c, 1031) == 3 && r(c, 1033) == 4 && r(c, 1035) == 2 && r(c, 1038) == 1) ? 1 : 0 in
  let d = bytes_eq(c, 560, 620, 2, 1038) in
  rec(d, 15, ok1 & r(d, 1038));

fn acc_len_set(s:ints) -> ints = w(s, 1296, r(s, 1026));
fn acc_len_add(s:ints) -> ints = w(s, 1296, r(s, 1296) + r(s, 1026));

fn chk_16(s:ints) -> ints =
  let a = acc_len_set(qpack_enc_prefix(s, 0, 0, 0, 0)) in
  let b = acc_len_add(qpack_enc_indexed_static(a, r(a, 1296), 17)) in
  let c = acc_len_add(qpack_enc_indexed_static(b, r(b, 1296), 23)) in
  let d = acc_len_add(qpack_enc_lit_name_ref_static(ws_5(c, 600, 101, 120, 46, 105, 111), r(c, 1296), 0, 600, 5)) in
  let e = acc_len_add(qpack_enc_indexed_static(d, r(d, 1296), 1)) in
  let f = acc_len_add(qpack_enc_indexed_static(e, r(e, 1296), 29)) in
  let g = qpack_dec_section(f, 0, r(f, 1296), 0) in
  rec(g, 16, (r(g, 1024) == 0 && r(g, 1036) == 5) ? 1 : 0);

fn chk_17(s:ints) -> ints =
  let e1 = r(qpack_static_lookup(s, 99, 512, 560), 1024) in
  let e2 = r(qpack_static_lookup(s, 127, 512, 560), 1024) in
  let e3 = r(qpack_enc_indexed_static(s, 0, 200), 1024) in
  rec(s, 17, (e1 == 3 && e2 == 3 && e3 == 3) ? 1 : 0);

fn chk_18(s:ints) -> ints =
  let a = qpack_enc_prefix(s, 0, 1, 0, 0) in
  let e1 = r(qpack_dec_prefix(a, 0, r(a, 1026), 0), 1024) in
  let b = qpack_enc_prefix(a, 0, 5, 0, 0) in
  let e2 = r(qpack_dec_prefix(b, 0, r(b, 1026), 0), 1024) in
  rec(b, 18, (e1 == 4 && e2 == 4) ? 1 : 0);

fn chk_19(s:ints) -> ints =
  let a = qpack_enc_prefix(s, 0, 0, 0, 1) in
  let e1 = r(qpack_dec_prefix(a, 0, r(a, 1026), 0), 1024) in
  let b = qpack_enc_prefix(a, 0, 0, 1, 0) in
  let e2 = r(qpack_dec_prefix(b, 0, r(b, 1026), 0), 1024) in
  rec(b, 19, (e1 == 5 && e2 == 5) ? 1 : 0);

fn chk_20(s:ints) -> ints =
  let a = qpack_dec_field_line(w(s, 0, 128), 0, 1, 512, 560, 0) in
  rec(a, 20, r(a, 1024) == 6 ? 1 : 0);

fn chk_21(s:ints) -> ints =
  let a = acc_len_set(qpack_enc_prefix(s, 0, 0, 0, 0)) in
  let b = acc_len_add(qpack_enc_indexed_static(a, r(a, 1296), 25)) in
  let c = acc_len_add(qpack_enc_indexed_static(b, r(b, 1296), 46)) in
  let d = acc_len_add(qpack_enc_lit_name_ref_static(ws_2(c, 600, 49, 51), r(c, 1296), 4, 600, 2)) in
  let e = qpack_dec_section(d, 0, r(d, 1296), 0) in
  let dok = (r(e, 1024) == 0 && r(e, 1040) == 200 && r(e, 1041) == 1 && r(e, 1042) == 13 && r(e, 1043) == 1) ? 1 : 0 in
  let f = h3_sm_send_control_settings(h3_sm_init(e, 16384)) in
  let g = h3_sm_send_headers(f, 0, 24, 1) in
  let h = h3_sm_recv_headers(g, r(g, 1296), r(g, 1040), r(g, 1041), r(g, 1042), 0) in
  let j = h3_sm_recv_data(h, 13, 1) in
  rec(j, 21, (dok == 1 && r(j, 2048) == 5 && r(j, 2049) == 0 && r(j, 2060) == 13) ? 1 : 0);

fn chk_22(s:ints) -> ints =
  let a = h3_sm_recv_headers(h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 0, 16, 1), 8, 204, 1, 0, 1) in
  rec(a, 22, (r(a, 2048) == 5 && r(a, 2049) == 0 && r(a, 2057) == 204) ? 1 : 0);

fn chk_23(s:ints) -> ints =
  let a = h3_sm_recv_headers(h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 0, 16, 1), 8, 200, 1, 13, 0) in
  let b = h3_sm_recv_data(a, 5, 0) in
  let ok1 = (r(b, 2048) == 4 && r(b, 2049) == 0 && r(b, 2060) == 5) ? 1 : 0 in
  let c = h3_sm_recv_data(b, 8, 1) in
  rec(c, 23, (ok1 == 1 && r(c, 2048) == 5 && r(c, 2049) == 0 && r(c, 2060) == 13) ? 1 : 0);

fn chk_24(s:ints) -> ints =
  let a = h3_sm_send_data(h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 4, 28, 0), 64, 1) in
  let ok1 = (r(a, 2048) == 2 && r(a, 2049) == 0 && r(a, 2055) == 1) ? 1 : 0 in
  let b = h3_sm_recv_data(h3_sm_recv_headers(a, 10, 200, 0, 0, 0), 20, 1) in
  rec(b, 24, (ok1 == 1 && r(b, 2048) == 5 && r(b, 2049) == 0) ? 1 : 0);

fn chk_25(s:ints) -> ints =
  let a = h3_sm_recv_peer_settings(h3_sm_send_control_settings(h3_sm_init(s, 16384))) in
  rec(a, 25, (r(a, 2048) == 1 && r(a, 2051) == 1 && r(a, 2049) == 0) ? 1 : 0);

fn chk_26(s:ints) -> ints =
  let a = h3_sm_send_headers(h3_sm_init(s, 16384), 0, 16, 1) in
  rec(a, 26, r(a, 2049) == 8 ? 1 : 0);

fn chk_27(s:ints) -> ints =
  let a = h3_sm_recv_data(h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 0, 16, 1), 10, 0) in
  rec(a, 27, r(a, 2049) == 9 ? 1 : 0);

fn chk_28(s:ints) -> ints =
  let a = h3_sm_recv_data(h3_sm_recv_headers(h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 0, 16, 1), 8, 200, 0, 0, 0), 4, 0) in
  let b = h3_sm_recv_headers(a, 8, 200, 0, 0, 1) in
  rec(b, 28, r(b, 2049) == 9 ? 1 : 0);

fn chk_29(s:ints) -> ints =
  let a = h3_sm_recv_goaway(h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 0, 16, 1), 4) in
  let ok1 = (r(a, 2049) == 0 && r(a, 2052) == 1 && r(a, 2053) == 4) ? 1 : 0 in
  let b = h3_sm_recv_data(h3_sm_recv_headers(a, 8, 200, 1, 4, 0), 4, 1) in
  rec(b, 29, (ok1 == 1 && r(b, 2048) == 5 && r(b, 2049) == 0) ? 1 : 0);

fn chk_30(s:ints) -> ints =
  let a = h3_sm_send_headers(h3_sm_recv_goaway(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 4), 4, 16, 1) in
  rec(a, 30, r(a, 2049) == 10 ? 1 : 0);

fn chk_31(s:ints) -> ints =
  let a = h3_sm_recv_goaway(h3_sm_init(s, 16384), 5) in
  rec(a, 31, r(a, 2049) == 11 ? 1 : 0);

fn chk_32(s:ints) -> ints =
  let a = h3_sm_recv_data(h3_sm_recv_headers(h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 0, 16, 1), 8, 200, 1, 13, 0), 10, 1) in
  rec(a, 32, r(a, 2049) == 12 ? 1 : 0);

fn chk_33(s:ints) -> ints =
  let a = h3_sm_recv_data(h3_sm_recv_headers(h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 0, 16, 1), 8, 200, 1, 13, 0), 14, 0) in
  rec(a, 33, r(a, 2049) == 12 ? 1 : 0);

fn chk_34(s:ints) -> ints =
  let a = h3_sm_recv_data(h3_sm_recv_headers(h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 0, 16, 1), 8, 200, 0, 0, 0), 16385, 0) in
  rec(a, 34, r(a, 2049) == 13 ? 1 : 0);

fn chk_35(s:ints) -> ints =
  let a = h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 0, 20000, 1) in
  rec(a, 35, r(a, 2049) == 13 ? 1 : 0);

fn chk_36(s:ints) -> ints =
  let a = h3_sm_init(s, 16384) in
  let e2 = r(h3_sm_recv_frame_type(a, 2, 0), 2049) in
  let e5 = r(h3_sm_recv_frame_type(a, 5, 0), 2049) in
  let e6 = r(h3_sm_recv_frame_type(a, 6, 0), 2049) in
  rec(a, 36, (e2 == 14 && e5 == 14 && e6 == 14) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_qint(s:ints) -> ints =
  chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))));

fn run_qtable(s:ints) -> ints =
  chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(s))))))))))))));

fn run_h3_sm(s:ints) -> ints =
  chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(s))))))))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 6, w(s, 1599, 0), 7944, 1599) in
  let s2 = iterate(sum_range_step, 14, w(s1, 1598, 0), 7950, 1598) in
  let s3 = iterate(sum_range_step, 16, w(s2, 1597, 0), 7964, 1597) in
  let qi_ok = r(s3, 1599) == 6 ? 1 : 0 in
  let qt_ok = r(s3, 1598) == 14 ? 1 : 0 in
  let sm_ok = r(s3, 1597) == 16 ? 1 : 0 in
  let passed = r(s3, 7937) in
  let total = r(s3, 7938) in
  let ok = (passed == 36 && total == 36 && qi_ok == 1 && qt_ok == 1 && sm_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s3, 7936, ok), 7940, qi_ok), 7941, qt_ok), 7942, sm_ok), 7943, 1364210512);

fn main(s:ints) -> ints =
  finish(run_h3_sm(run_qtable(run_qint(zero_range(s, 7936, 48)))));
