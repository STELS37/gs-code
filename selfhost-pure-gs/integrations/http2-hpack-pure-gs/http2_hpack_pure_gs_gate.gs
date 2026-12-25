// Standalone Pure-GS Zero-Libc HTTP/2 (RFC 9113) Binary Framing & HPACK (RFC 7541) Codec Gate
// Subsystem: selfhost-pure-gs/integrations/http2-hpack-pure-gs/http2_hpack_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : HTTP/2 wire buffer (1 byte per word, & 255)
//   s[512..543]   : HTTP/2 parsed output area
//     512 = h2_err (0=OK, 1=TRUNC, 2=BAD_PREFACE, 3=OVERSIZED, 4=BAD_STREAM,
//                   5=BAD_PAD, 6=BAD_LEN, 7=BAD_SETTING, 8=FLOW_OVERFLOW,
//                   9=FLOW_NEGATIVE, 10=RESERVED_RBIT, 11=BAD_ODDITY)
//     513 = h2_len (24-bit BE payload length)
//     514 = h2_type (0=DATA,1=HEADERS,3=RST,4=SETTINGS,6=PING,7=GOAWAY,8=WIN_UPD)
//     515 = h2_flags
//     516 = h2_rbit (0 or 1)
//     517 = h2_stream_id (31-bit)
//     518 = h2_payload_off
//     519 = h2_payload_len
//     520 = h2_pad_len
//     521 = h2_aux0 (error_code / increment / last_stream_id / settings_count / prio_dep)
//     522 = h2_aux1 (prio_weight / last_setting_val / window_after)
//     523 = h2_consumed (9 + length)
//   s[544..567]   : HTTP/2 connection preface golden bytes (24 bytes)
//   s[600..699]   : HTTP/2 payload scratch
//   s[1024..1535] : HPACK wire buffer (1 byte per word, & 255)
//   s[1536..1567] : HPACK parsed output area
//     1536 = hp_err (0=OK, 1=TRUNC, 2=OVERFLOW, 3=BAD_INDEX, 4=DYN_LIMIT,
//                    5=HUFF_BAD_PAD, 6=HUFF_EOS, 7=BAD_PREFIX, 8=BAD_STRING)
//     1537 = hp_val
//     1538 = hp_consumed
//     1539 = hp_kind (1=INDEXED,2=LIT_INC,3=LIT_NOIDX,4=LIT_NEVER,5=SIZE_UPD)
//     1540 = hp_name_off
//     1541 = hp_name_len
//     1542 = hp_val_off
//     1543 = hp_val_len
//     1544 = hp_huff
//     1545 = hp_cursor
//     1546 = hp_name_idx
//   s[1600..1631] : HPACK dynamic table state & loop scratch
//     1600 = dyn_size, 1601 = dyn_max_size, 1602 = dyn_proto_limit,
//     1603 = dyn_count (max 16), 1604 = dyn_evictions
//   s[2048..2559] : HPACK dynamic table entries (16 slots x 32 words)
//   s[2600..2799] : HPACK string scratch
//   s[7936..7943] : Summary (overall_ok, passed, total, last_fail, h2_ok, hpack_ok, abi_ver, magic)
//   s[7944..7979] : Per-check PASS(1)/FAIL(0) flags (checks 1..36)

// ---------------------------------------------------------------------------
// Low-level strict-linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i) & 255);
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints = iterate(copy_step, n, s, src, dst);

fn cmp_step(s:ints, i:int, a_off:int, b_off:int, acc:int) -> ints =
  (r(s, a_off + i) & 255) == (r(s, b_off + i) & 255) ? s : w(s, acc, 0);
fn bytes_eq(s:ints, a_off:int, b_off:int, n:int, acc:int) -> ints =
  iterate(cmp_step, n, w(s, acc, 1), a_off, b_off, acc);

fn wr_u24be(s:ints, off:int, v:int) -> ints =
  w(w(w(s, off, (v >> 16) & 255), off + 1, (v >> 8) & 255), off + 2, v & 255);

fn rd_u24be(s:ints, off:int) -> int =
  ((r(s, off) & 255) << 16) | ((r(s, off + 1) & 255) << 8) | (r(s, off + 2) & 255);

fn wr_u16be(s:ints, off:int, v:int) -> ints =
  w(w(s, off, (v >> 8) & 255), off + 1, v & 255);

fn rd_u16be(s:ints, off:int) -> int =
  ((r(s, off) & 255) << 8) | (r(s, off + 1) & 255);

fn wr_u32be(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, (v >> 24) & 255), off + 1, (v >> 16) & 255), off + 2, (v >> 8) & 255), off + 3, v & 255);

fn rd_u31be(s:ints, off:int) -> int =
  ((r(s, off) & 127) << 24) | ((r(s, off + 1) & 255) << 16) | ((r(s, off + 2) & 255) << 8) | (r(s, off + 3) & 255);

fn rd_rbit(s:ints, off:int) -> int = ((r(s, off) & 128) != 0) ? 1 : 0;

// Record gate result: slot 7944 + (id - 1) (strict single-use linear bindings)
fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  let s1 = w(s, 7943 + id, pass) in
  let s2 = w(s1, 7938, total + 1) in
  let s3 = w(s2, 7937, passed + pass) in
  w(s3, 7939, pass == 1 ? last_fail : id);

// ---------------------------------------------------------------------------
// HTTP/2 (RFC 9113) Connection Preface
// "PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n" (24 bytes)
// ---------------------------------------------------------------------------
fn h2_write_preface(s:ints, off:int) -> ints =
  let s1  = w(w(w(w(s,   off + 0,  80), off + 1,  82), off + 2,  73), off + 3,  32) in // PRI 
  let s2  = w(w(w(w(s1,  off + 4,  42), off + 5,  32), off + 6,  72), off + 7,  84) in // * HT
  let s3  = w(w(w(w(s2,  off + 8,  84), off + 9,  80), off + 10, 47), off + 11, 50) in // TP/2
  let s4  = w(w(w(w(s3,  off + 12, 46), off + 13, 48), off + 14, 13), off + 15, 10) in // .0\r\n
  let s5  = w(w(w(w(s4,  off + 16, 13), off + 17, 10), off + 18, 83), off + 19, 77) in // \r\nSM
  w(w(w(w(s5, off + 20, 13), off + 21, 10), off + 22, 13), off + 23, 10);               // \r\n\r\n

fn h2_verify_preface(s:ints, off:int, avail:int) -> ints =
  avail < 24 ? w(s, 512, 1) :
  let s1 = h2_write_preface(s, 544) in
  let s2 = bytes_eq(s1, off, 544, 24, 523) in
  r(s2, 523) == 1 ? w(w(s2, 512, 0), 523, 24) : w(w(s2, 512, 2), 523, 0);

// ---------------------------------------------------------------------------
// HTTP/2 9-byte Frame Header Encode / Decode
// ---------------------------------------------------------------------------
fn h2_enc_hdr(s:ints, off:int, flen:int, ftype:int, fflags:int, rbit:int, sid:int, max_frame:int) -> ints =
  (flen < 0 || flen > max_frame || max_frame < 16384 || max_frame > 16777215) ? w(s, 512, 3) :
  (sid < 0) ? w(s, 512, 4) :
  let s1 = wr_u24be(s, off, flen) in
  let s2 = w(w(s1, off + 3, ftype & 255), off + 4, fflags & 255) in
  let rb = (rbit == 1) ? 128 : 0 in
  let s3 = w(w(w(w(s2, off + 5, ((sid >> 24) & 127) | rb), off + 6, (sid >> 16) & 255), off + 7, (sid >> 8) & 255), off + 8, sid & 255) in
  w(w(s3, 512, 0), 523, 9 + flen);

fn h2_dec_hdr(s:ints, off:int, avail:int, max_frame:int, strict_rbit:int) -> ints =
  avail < 9 ? w(s, 512, 1) :
  let flen = rd_u24be(s, off) in
  let ftype = r(s, off + 3) & 255 in
  let fflags = r(s, off + 4) & 255 in
  let rbit = rd_rbit(s, off + 5) in
  let sid = rd_u31be(s, off + 5) in
  let s1 = w(w(w(w(w(w(s, 513, flen), 514, ftype), 515, fflags), 516, rbit), 517, sid), 523, 9 + flen) in
  (strict_rbit == 1 && rbit != 0) ? w(s1, 512, 10) :
  flen > max_frame ? w(s1, 512, 3) :
  avail < (9 + flen) ? w(s1, 512, 1) :
  w(w(w(w(s1, 512, 0), 518, off + 9), 519, flen), 520, 0);

// Validate stream-0 / stream-oddity (role: 0=any, 1=client_odd, 2=server_even)
fn h2_check_stream_id(s:ints, ftype:int, sid:int, role:int) -> ints =
  (ftype == 4 || ftype == 6 || ftype == 7) ? (sid == 0 ? w(s, 512, 0) : w(s, 512, 4)) :
  (ftype == 0 || ftype == 1 || ftype == 3) ?
    (sid <= 0 ? w(s, 512, 4) :
     (role == 1 && (sid & 1) == 0) ? w(s, 512, 11) :
     (role == 2 && (sid & 1) == 1) ? w(s, 512, 11) :
     w(s, 512, 0)) :
  (sid < 0 ? w(s, 512, 4) : w(s, 512, 0));

// Decode DATA frame (with optional PADDED flag 0x08)
fn h2_dec_data(s:ints, off:int, avail:int, max_frame:int, role:int) -> ints =
  let s1 = h2_dec_hdr(s, off, avail, max_frame, 0) in
  r(s1, 512) != 0 ? s1 :
  let ftype = r(s1, 514) in
  let sid = r(s1, 517) in
  let fflags = r(s1, 515) in
  let flen = r(s1, 513) in
  let poff = r(s1, 518) in
  ftype != 0 ? w(s1, 512, 4) :
  let s2 = h2_check_stream_id(s1, 0, sid, role) in
  r(s2, 512) != 0 ? s2 :
  ((fflags & 8) == 0) ? w(w(w(s2, 518, poff), 519, flen), 520, 0) :
  flen < 1 ? w(s2, 512, 5) :
  let plen = r(s2, poff) & 255 in
  plen >= flen ? w(s2, 512, 5) :
  w(w(w(w(s2, 512, 0), 518, poff + 1), 519, flen - 1 - plen), 520, plen);

// Decode HEADERS frame (optional PADDED 0x08, PRIORITY 0x20)
fn h2_dec_headers(s:ints, off:int, avail:int, max_frame:int, role:int) -> ints =
  let s1 = h2_dec_hdr(s, off, avail, max_frame, 0) in
  r(s1, 512) != 0 ? s1 :
  let ftype = r(s1, 514) in
  let sid = r(s1, 517) in
  let fflags = r(s1, 515) in
  let flen = r(s1, 513) in
  let poff = r(s1, 518) in
  ftype != 1 ? w(s1, 512, 4) :
  let s2 = h2_check_stream_id(s1, 1, sid, role) in
  r(s2, 512) != 0 ? s2 :
  let has_pad = ((fflags & 8) != 0) ? 1 : 0 in
  let has_prio = ((fflags & 32) != 0) ? 1 : 0 in
  let pad_hdr = has_pad in
  flen < pad_hdr ? w(s2, 512, 5) :
  let plen = has_pad == 1 ? (r(s2, poff) & 255) : 0 in
  let body_off0 = poff + pad_hdr in
  let body_len0 = flen - pad_hdr - plen in
  body_len0 < 0 ? w(s2, 512, 5) :
  has_prio == 0 ? w(w(w(w(s2, 512, 0), 518, body_off0), 519, body_len0), 520, plen) :
  body_len0 < 5 ? w(s2, 512, 6) :
  let pdep = rd_u31be(s2, body_off0) in
  let pwt = (r(s2, body_off0 + 4) & 255) + 1 in
  w(w(w(w(w(w(s2, 512, 0), 518, body_off0 + 5), 519, body_len0 - 5), 520, plen), 521, pdep), 522, pwt);

// Decode RST_STREAM (type 3, sid > 0, len == 4)
fn h2_dec_rst_stream(s:ints, off:int, avail:int, max_frame:int) -> ints =
  let s1 = h2_dec_hdr(s, off, avail, max_frame, 0) in
  r(s1, 512) != 0 ? s1 :
  let ftype = r(s1, 514) in
  let sid = r(s1, 517) in
  let flen = r(s1, 513) in
  let poff = r(s1, 518) in
  ftype != 3 ? w(s1, 512, 4) :
  sid <= 0 ? w(s1, 512, 4) :
  flen != 4 ? w(s1, 512, 6) :
  w(w(s1, 512, 0), 521, rd_u31be(s1, poff));

// Validate individual SETTINGS entry
fn h2_val_setting_step(s:ints, i:int, poff:int) -> ints =
  r(s, 512) != 0 ? s :
  let eoff = poff + i * 6 in
  let id = rd_u16be(s, eoff) in
  let b0 = r(s, eoff + 2) & 255 in
  let val = rd_u31be(s, eoff + 2) in
  let high = (b0 & 128) != 0 ? 1 : 0 in
  (id == 2 && (high == 1 || val > 1)) ? w(s, 512, 7) :
  (id == 4 && high == 1) ? w(s, 512, 7) :
  (id == 5 && (high == 1 || val < 16384 || val > 16777215)) ? w(s, 512, 7) :
  w(s, 522, val);

// Decode SETTINGS (type 4, sid == 0, len % 6 == 0, ACK => len == 0)
fn h2_dec_settings(s:ints, off:int, avail:int, max_frame:int) -> ints =
  let s1 = h2_dec_hdr(s, off, avail, max_frame, 0) in
  r(s1, 512) != 0 ? s1 :
  let ftype = r(s1, 514) in
  let sid = r(s1, 517) in
  let fflags = r(s1, 515) in
  let flen = r(s1, 513) in
  let poff = r(s1, 518) in
  ftype != 4 ? w(s1, 512, 4) :
  sid != 0 ? w(s1, 512, 4) :
  ((fflags & 1) != 0 && flen != 0) ? w(s1, 512, 6) :
  (flen % 6) != 0 ? w(s1, 512, 6) :
  let cnt = flen / 6 in
  let s2 = w(w(s1, 521, cnt), 512, 0) in
  cnt == 0 ? s2 : iterate(h2_val_setting_step, cnt, s2, poff);

// Decode PING (type 6, sid == 0, len == 8)
fn h2_dec_ping(s:ints, off:int, avail:int, max_frame:int) -> ints =
  let s1 = h2_dec_hdr(s, off, avail, max_frame, 0) in
  r(s1, 512) != 0 ? s1 :
  let ftype = r(s1, 514) in
  let sid = r(s1, 517) in
  let flen = r(s1, 513) in
  ftype != 6 ? w(s1, 512, 4) :
  sid != 0 ? w(s1, 512, 4) :
  flen != 8 ? w(s1, 512, 6) :
  w(s1, 512, 0);

// Decode GOAWAY (type 7, sid == 0, len >= 8)
fn h2_dec_goaway(s:ints, off:int, avail:int, max_frame:int) -> ints =
  let s1 = h2_dec_hdr(s, off, avail, max_frame, 0) in
  r(s1, 512) != 0 ? s1 :
  let ftype = r(s1, 514) in
  let sid = r(s1, 517) in
  let flen = r(s1, 513) in
  let poff = r(s1, 518) in
  ftype != 7 ? w(s1, 512, 4) :
  sid != 0 ? w(s1, 512, 4) :
  flen < 8 ? w(s1, 512, 6) :
  let last_sid = rd_u31be(s1, poff) in
  let ecode = rd_u31be(s1, poff + 4) in
  w(w(w(s1, 512, 0), 521, last_sid), 522, ecode);

// Decode WINDOW_UPDATE (type 8, len == 4, inc 1..2147483647)
fn h2_dec_window_update(s:ints, off:int, avail:int, max_frame:int) -> ints =
  let s1 = h2_dec_hdr(s, off, avail, max_frame, 0) in
  r(s1, 512) != 0 ? s1 :
  let ftype = r(s1, 514) in
  let flen = r(s1, 513) in
  let poff = r(s1, 518) in
  ftype != 8 ? w(s1, 512, 4) :
  flen != 4 ? w(s1, 512, 6) :
  let inc = rd_u31be(s1, poff) in
  inc == 0 ? w(s1, 512, 8) :
  w(w(s1, 512, 0), 521, inc);

// Flow-control window arithmetic (safe signed 31-bit, max 2147483647)
fn h2_fc_add(s:ints, win:int, inc:int) -> ints =
  (inc <= 0) ? w(s, 512, 8) :
  (win < 0) ? w(s, 512, 9) :
  (inc > (2147483647 - win)) ? w(s, 512, 8) :
  w(w(s, 512, 0), 522, win + inc);

fn h2_fc_sub(s:ints, win:int, sent:int) -> ints =
  (sent < 0) ? w(s, 512, 9) :
  (sent > win) ? w(s, 512, 9) :
  w(w(s, 512, 0), 522, win - sent);

// ---------------------------------------------------------------------------
// HPACK (RFC 7541) Integer Prefix Encoding & Decoding (§5.1)
// ---------------------------------------------------------------------------
fn prefix_mask(n:int) -> int =
  n == 1 ? 1 : n == 2 ? 3 : n == 3 ? 7 : n == 4 ? 15 :
  n == 5 ? 31 : n == 6 ? 63 : n == 7 ? 127 : 255;

fn hp_enc_int_step(s:ints, i:int, max_iters:int) -> ints =
  let done = r(s, 1605) in
  done == 1 ? s :
  let rem = r(s, 1606) in
  let pos = r(s, 1607) in
  rem >= 128 ?
    w(w(w(s, pos, (rem & 127) | 128), 1606, rem >> 7), 1607, pos + 1) :
    w(w(w(s, pos, rem & 127), 1605, 1), 1607, pos + 1);

fn hp_enc_int(s:ints, off:int, val:int, nbits:int, hi_bits:int) -> ints =
  (nbits < 1 || nbits > 8) ? w(s, 1536, 7) :
  (val < 0) ? w(s, 1536, 2) :
  let mask = prefix_mask(nbits) in
  let hi = hi_bits & (255 ^ mask) in
  val < mask ?
    w(w(w(s, off, hi | val), 1536, 0), 1538, 1) :
    let s1 = w(s, off, hi | mask) in
    let s2 = w(w(w(s1, 1605, 0), 1606, val - mask), 1607, off + 1) in
    let s3 = iterate(hp_enc_int_step, 5, s2, 5) in
    r(s3, 1605) == 0 ? w(s3, 1536, 2) :
    w(w(s3, 1536, 0), 1538, r(s3, 1607) - off);

fn hp_dec_int_step(s:ints, i:int, avail_end:int) -> ints =
  let done = r(s, 1605) in
  let err = r(s, 1536) in
  (done == 1 || err != 0) ? s :
  let pos = r(s, 1607) in
  pos >= avail_end ? w(s, 1536, 1) :
  let b = r(s, pos) & 255 in
  let m = r(s, 1608) in
  let val = r(s, 1606) in
  let chunk = b & 127 in
  (m >= 28 && chunk > 0) ? w(s, 1536, 2) :
  let add = chunk << m in
  (add > (1073741823 - val)) ? w(s, 1536, 2) :
  let nval = val + add in
  let npos = pos + 1 in
  (b & 128) == 0 ?
    w(w(w(s, 1606, nval), 1607, npos), 1605, 1) :
    w(w(w(s, 1606, nval), 1607, npos), 1608, m + 7);

fn hp_dec_int(s:ints, off:int, avail:int, nbits:int) -> ints =
  (nbits < 1 || nbits > 8) ? w(s, 1536, 7) :
  avail < 1 ? w(s, 1536, 1) :
  let mask = prefix_mask(nbits) in
  let v0 = r(s, off) & mask in
  v0 < mask ?
    w(w(w(s, 1536, 0), 1537, v0), 1538, 1) :
    let s1 = w(w(w(w(w(s, 1536, 0), 1605, 0), 1606, v0), 1607, off + 1), 1608, 0) in
    let s2 = iterate(hp_dec_int_step, 5, s1, off + avail) in
    r(s2, 1536) != 0 ? s2 :
    r(s2, 1605) == 0 ? w(s2, 1536, 2) :
    w(w(w(s2, 1536, 0), 1537, r(s2, 1606)), 1538, r(s2, 1607) - off);

// ---------------------------------------------------------------------------
// HPACK String Literal Decode & Huffman Padding/EOS Validation (§5.2)
// ---------------------------------------------------------------------------
fn hp_val_huff_padding(s:ints, off:int, slen:int, pad_bits:int) -> ints =
  slen < 0 ? w(s, 1536, 8) :
  slen == 0 ? (pad_bits == 0 ? w(s, 1536, 0) : w(s, 1536, 5)) :
  pad_bits < 0 || pad_bits >= 8 ? w(s, 1536, 6) :
  let last = r(s, off + slen - 1) & 255 in
  let pmask = pad_bits == 0 ? 0 : (1 << pad_bits) - 1 in
  (last & pmask) != pmask ? w(s, 1536, 5) :
  (slen >= 4 && (r(s, off + slen - 1) & 255) == 255 && (r(s, off + slen - 2) & 255) == 255 &&
   (r(s, off + slen - 3) & 255) == 255 && ((r(s, off + slen - 4) & 63) == 63)) ?
    w(s, 1536, 6) :
    w(s, 1536, 0);

fn hp_dec_string(s:ints, off:int, avail:int) -> ints =
  avail < 1 ? w(s, 1536, 1) :
  let huff = ((r(s, off) & 128) != 0) ? 1 : 0 in
  let s1 = hp_dec_int(s, off, avail, 7) in
  r(s1, 1536) != 0 ? s1 :
  let slen = r(s1, 1537) in
  let hlen = r(s1, 1538) in
  (hlen + slen) > avail ? w(s1, 1536, 1) :
  w(w(w(w(w(s1, 1536, 0), 1544, huff), 1540, off + hlen), 1541, slen), 1538, hlen + slen);

// ---------------------------------------------------------------------------
// HPACK Static Table (key RFC 7541 Appendix A entries, 1..61)
// ---------------------------------------------------------------------------
fn hp_static_lookup(s:ints, idx:int) -> ints =
  (idx < 1 || idx > 61) ? w(s, 1536, 3) :
  idx == 1 ?
    w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2600, 58), 2601, 97), 2602, 117), 2603, 116), 2604, 104),
      2605, 111), 2606, 114), 2607, 105), 2608, 116), 2609, 121), 1541, 10), 1543, 0), 1536, 0) :
  idx == 2 ?
    w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2600, 58), 2601, 109), 2602, 101), 2603, 116), 2604, 104),
      2605, 111), 2606, 100), 2632, 71), 2633, 69), 2634, 84), 1541, 7), 1543, 3), 1536, 0) :
  idx == 3 ?
    w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2600, 58), 2601, 109), 2602, 101), 2603, 116), 2604, 104),
      2605, 111), 2606, 100), 2632, 80), 2633, 79), 2634, 83), 2635, 84), 1541, 7), 1543, 4), 1536, 0) :
  idx == 4 ?
    w(w(w(w(w(w(w(w(w(s, 2600, 58), 2601, 112), 2602, 97), 2603, 116), 2604, 104),
      2632, 47), 1541, 5), 1543, 1), 1536, 0) :
  idx == 7 ?
    w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2600, 58), 2601, 115), 2602, 99), 2603, 104), 2604, 101),
      2605, 109), 2606, 101), 2632, 104), 2633, 116), 2634, 116), 2635, 112), 2636, 115), 1541, 7), 1543, 5), 1536, 0) :
  idx == 8 ?
    w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2600, 58), 2601, 115), 2602, 116), 2603, 97), 2604, 116),
      2605, 117), 2606, 115), 2632, 50), 2633, 48), 2634, 48), 1541, 7), 1543, 3), 1536, 0) :
  idx == 38 ?
    w(w(w(w(w(w(w(s, 2600, 104), 2601, 111), 2602, 115), 2603, 116), 1541, 4), 1543, 0), 1536, 0) :
  idx == 61 ?
    w(w(w(s, 1541, 16), 1543, 0), 1536, 0) :
  w(w(w(s, 1541, 0), 1543, 0), 1536, 0);

// ---------------------------------------------------------------------------
// HPACK Dynamic Table with FIFO Eviction & Max Size Update (§4.1 / §4.2)
// 16 slots at s[2048 + k*32], slot 0 is newest.
// ---------------------------------------------------------------------------
fn hp_dyn_init(s:ints, max_size:int, proto_limit:int) -> ints =
  let s1 = zero_range(s, 2048, 512) in
  w(w(w(w(w(s1, 1600, 0), 1601, max_size), 1602, proto_limit), 1603, 0), 1604, 0);

fn hp_dyn_evict_one(s:ints) -> ints =
  let cnt = r(s, 1603) in
  let cur_sz = r(s, 1600) in
  let ev = r(s, 1604) in
  let last = cnt - 1 in
  let esz = r(s, 2048 + last * 32 + 2) in
  cnt <= 0 ? s :
  let s1 = zero_range(s, 2048 + last * 32, 32) in
  let s2 = w(s1, 1600, cur_sz - esz) in
  let s3 = w(s2, 1603, last) in
  w(s3, 1604, ev + 1);

fn hp_dyn_evict_step(s:ints, i:int, target_max:int) -> ints =
  (r(s, 1603) > 0 && r(s, 1600) > target_max) ? hp_dyn_evict_one(s) : s;

fn copy_word_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i));
fn copy_bytes_words(s:ints, src:int, dst:int, n:int) -> ints = iterate(copy_word_step, n, s, src, dst);

fn hp_dyn_shift_step(s:ints, i:int, start_cnt:int) -> ints =
  let dst = start_cnt - i in
  let src = dst - 1 in
  src < 0 ? s : copy_bytes_words(s, 2048 + src * 32, 2048 + dst * 32, 32);

fn hp_dyn_insert(s:ints, n_off:int, n_len:int, v_off:int, v_len:int) -> ints =
  let esz = n_len + v_len + 32 in
  let max_sz = r(s, 1601) in
  esz > max_sz ?
    let s1 = iterate(hp_dyn_evict_step, 16, s, 0) in
    w(s1, 1536, 0) :
    let need = max_sz - esz in
    let s1 = iterate(hp_dyn_evict_step, 16, s, need) in
    let cnt0 = r(s1, 1603) in
    let s2 = (cnt0 >= 16) ? hp_dyn_evict_one(s1) : s1 in
    let cnt = r(s2, 1603) in
    let s3 = cnt > 0 ? iterate(hp_dyn_shift_step, cnt, s2, cnt) : s2 in
    let cur_sz = r(s3, 1600) in
    let s4 = zero_range(s3, 2048, 32) in
    let s5 = w(w(w(s4, 2048, n_len), 2049, v_len), 2050, esz) in
    let s6 = n_len > 0 ? copy_bytes(s5, n_off, 2051, n_len) : s5 in
    let s7 = v_len > 0 ? copy_bytes(s6, v_off, 2064, v_len) : s6 in
    let s8 = w(s7, 1600, cur_sz + esz) in
    let s9 = w(s8, 1603, cnt + 1) in
    w(s9, 1536, 0);

fn hp_dyn_update_max(s:ints, new_max:int) -> ints =
  let lim = r(s, 1602) in
  (new_max < 0 || new_max > lim) ? w(s, 1536, 4) :
  let s1 = iterate(hp_dyn_evict_step, 16, s, new_max) in
  w(w(s1, 1601, new_max), 1536, 0);

// ---------------------------------------------------------------------------
// HPACK Header Field Representation Decoder (§6.1, §6.2, §6.3)
// ---------------------------------------------------------------------------
fn hp_dec_repr(s:ints, off:int, avail:int) -> ints =
  avail < 1 ? w(s, 1536, 1) :
  let b0 = r(s, off) & 255 in
  (b0 & 128) != 0 ?
    let s1 = hp_dec_int(s, off, avail, 7) in
    r(s1, 1536) != 0 ? s1 :
    let idx = r(s1, 1537) in
    idx == 0 ? w(s1, 1536, 3) :
    let max_idx = 61 + r(s1, 1603) in
    idx > max_idx ? w(s1, 1536, 3) :
    w(w(w(s1, 1536, 0), 1539, 1), 1545, off + r(s1, 1538)) :
  (b0 & 64) != 0 ?
    let s1 = hp_dec_int(s, off, avail, 6) in
    r(s1, 1536) != 0 ? s1 :
    let nidx = r(s1, 1537) in
    let c0 = off + r(s1, 1538) in
    let s2 = w(w(s1, 1539, 2), 1546, nidx) in
    let s3 = nidx == 0 ?
      let t = hp_dec_string(s2, c0, off + avail - c0) in
      t :
      w(w(w(s2, 1536, 0), 1538, 0), 1541, 0) in
    r(s3, 1536) != 0 ? s3 :
    let c1 = c0 + r(s3, 1538) in
    let s4 = hp_dec_string(s3, c1, off + avail - c1) in
    r(s4, 1536) != 0 ? s4 :
    w(w(w(w(s4, 1542, r(s4, 1540)), 1543, r(s4, 1541)), 1545, c1 + r(s4, 1538)), 1536, 0) :
  (b0 & 32) != 0 ?
    let s1 = hp_dec_int(s, off, avail, 5) in
    r(s1, 1536) != 0 ? s1 :
    let nsz = r(s1, 1537) in
    let c0 = off + r(s1, 1538) in
    let s2 = hp_dyn_update_max(s1, nsz) in
    r(s2, 1536) != 0 ? s2 :
    w(w(w(s2, 1539, 5), 1545, c0), 1536, 0) :
  let kind = ((b0 & 16) != 0) ? 4 : 3 in
  let s1 = hp_dec_int(s, off, avail, 4) in
  r(s1, 1536) != 0 ? s1 :
  let nidx = r(s1, 1537) in
  let c0 = off + r(s1, 1538) in
  let s2 = w(w(s1, 1539, kind), 1546, nidx) in
  let s3 = nidx == 0 ?
    hp_dec_string(s2, c0, off + avail - c0) :
    w(w(w(s2, 1536, 0), 1538, 0), 1541, 0) in
  r(s3, 1536) != 0 ? s3 :
  let c1 = c0 + r(s3, 1538) in
  let s4 = hp_dec_string(s3, c1, off + avail - c1) in
  r(s4, 1536) != 0 ? s4 :
  w(w(w(w(s4, 1542, r(s4, 1540)), 1543, r(s4, 1541)), 1545, c1 + r(s4, 1538)), 1536, 0);

// ---------------------------------------------------------------------------
// 18 HTTP/2 Checks (1..18)
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  let s1 = h2_write_preface(s, 0) in
  let s2 = h2_verify_preface(s1, 0, 24) in
  rec(s2, 1, (r(s2, 512) == 0 && r(s2, 523) == 24) ? 1 : 0);

fn chk_02(s:ints) -> ints =
  let s1 = h2_write_preface(s, 0) in
  let s2 = h2_verify_preface(w(s1, 23, 99), 0, 24) in
  let e1 = r(s2, 512) in
  let s3 = h2_verify_preface(s2, 0, 20) in
  let e2 = r(s3, 512) in
  rec(s3, 2, (e1 == 2 && e2 == 1) ? 1 : 0);

fn chk_03(s:ints) -> ints =
  let s1 = h2_enc_hdr(s, 0, 5, 0, 1, 0, 7, 16384) in
  let s2 = h2_dec_hdr(s1, 0, 14, 16384, 0) in
  let ok = (r(s2, 512) == 0 && r(s2, 513) == 5 && r(s2, 514) == 0 &&
            r(s2, 515) == 1 && r(s2, 516) == 0 && r(s2, 517) == 7 && r(s2, 523) == 14) ? 1 : 0 in
  rec(s2, 3, ok);

fn chk_04(s:ints) -> ints =
  let s1 = h2_enc_hdr(s, 0, 0, 4, 1, 1, 0, 16384) in
  let s2 = h2_dec_hdr(s1, 0, 9, 16384, 0) in
  let ok0 = (r(s2, 512) == 0 && r(s2, 516) == 1 && r(s2, 517) == 0) ? 1 : 0 in
  let s3 = h2_dec_hdr(s2, 0, 9, 16384, 1) in
  let e1 = r(s3, 512) in
  rec(s3, 4, (ok0 == 1 && e1 == 10) ? 1 : 0);

fn chk_05(s:ints) -> ints =
  let s1 = h2_enc_hdr(s, 0, 16385, 0, 0, 0, 1, 16384) in
  let e1 = r(s1, 512) in
  let s2 = wr_u24be(s1, 0, 16385) in
  let s3 = h2_dec_hdr(s2, 0, 20000, 16384, 0) in
  let e2 = r(s3, 512) in
  rec(s3, 5, (e1 == 3 && e2 == 3) ? 1 : 0);

fn chk_06(s:ints) -> ints =
  let s1 = h2_dec_hdr(s, 0, 8, 16384, 0) in
  let e1 = r(s1, 512) in
  let s2 = h2_enc_hdr(s1, 0, 10, 0, 0, 0, 1, 16384) in
  let s3 = h2_dec_hdr(s2, 0, 15, 16384, 0) in
  let e2 = r(s3, 512) in
  rec(s3, 6, (e1 == 1 && e2 == 1) ? 1 : 0);

fn chk_07(s:ints) -> ints =
  let s1 = h2_enc_hdr(s, 0, 9, 0, 9, 0, 3, 16384) in
  let s2 = w(w(w(w(w(s1, 9, 3), 10, 104), 11, 101), 12, 108), 13, 108) in
  let s3 = w(s2, 14, 111) in
  let s4 = h2_dec_data(s3, 0, 18, 16384, 1) in
  let ok = (r(s4, 512) == 0 && r(s4, 518) == 10 && r(s4, 519) == 5 && r(s4, 520) == 3) ? 1 : 0 in
  rec(s4, 7, ok);

fn chk_08(s:ints) -> ints =
  let s1 = h2_enc_hdr(s, 0, 4, 0, 8, 0, 1, 16384) in
  let s2 = h2_dec_data(w(s1, 9, 4), 0, 13, 16384, 1) in
  let e1 = r(s2, 512) in
  let s3 = h2_enc_hdr(s2, 0, 0, 0, 8, 0, 1, 16384) in
  let s4 = h2_dec_data(s3, 0, 9, 16384, 1) in
  let e2 = r(s4, 512) in
  rec(s4, 8, (e1 == 5 && e2 == 5) ? 1 : 0);

fn chk_09(s:ints) -> ints =
  let s1 = h2_enc_hdr(s, 0, 10, 1, 44, 0, 5, 16384) in
  let s2 = w(s1, 9, 2) in
  let s3 = wr_u32be(s2, 10, 3) in
  let s4 = w(s3, 14, 15) in
  let s5 = h2_dec_headers(s4, 0, 19, 16384, 1) in
  let ok = (r(s5, 512) == 0 && r(s5, 518) == 15 && r(s5, 519) == 2 && r(s5, 520) == 2 &&
            r(s5, 521) == 3 && r(s5, 522) == 16) ? 1 : 0 in
  rec(s5, 9, ok);

fn chk_10(s:ints) -> ints =
  let s1 = h2_enc_hdr(s, 0, 1, 0, 0, 0, 0, 16384) in
  let s2 = h2_dec_data(s1, 0, 10, 16384, 1) in
  let e1 = r(s2, 512) in
  let s3 = h2_enc_hdr(s2, 0, 1, 1, 4, 0, 2, 16384) in
  let s4 = h2_dec_headers(s3, 0, 10, 16384, 1) in
  let e2 = r(s4, 512) in
  rec(s4, 10, (e1 == 4 && e2 == 11) ? 1 : 0);

fn chk_11(s:ints) -> ints =
  let s1 = h2_enc_hdr(s, 0, 12, 4, 0, 0, 0, 16384) in
  let s2 = wr_u32be(wr_u16be(s1, 9, 3), 11, 100) in
  let s3 = wr_u32be(wr_u16be(s2, 15, 5), 17, 32768) in
  let s4 = h2_dec_settings(s3, 0, 21, 16384) in
  let ok = (r(s4, 512) == 0 && r(s4, 521) == 2 && r(s4, 522) == 32768) ? 1 : 0 in
  rec(s4, 11, ok);

fn chk_12(s:ints) -> ints =
  let s1 = h2_enc_hdr(s, 0, 0, 4, 1, 0, 1, 16384) in
  let e1 = r(h2_dec_settings(s1, 0, 9, 16384), 512) in
  let s2 = h2_enc_hdr(s1, 0, 6, 4, 1, 0, 0, 16384) in
  let e2 = r(h2_dec_settings(s2, 0, 15, 16384), 512) in
  let s3 = h2_enc_hdr(s2, 0, 5, 4, 0, 0, 0, 16384) in
  let e3 = r(h2_dec_settings(s3, 0, 14, 16384), 512) in
  let s4 = wr_u32be(wr_u16be(h2_enc_hdr(s3, 0, 6, 4, 0, 0, 0, 16384), 9, 2), 11, 2) in
  let e4 = r(h2_dec_settings(s4, 0, 15, 16384), 512) in
  let s5 = wr_u32be(wr_u16be(s4, 9, 5), 11, 100) in
  let e5 = r(h2_dec_settings(s5, 0, 15, 16384), 512) in
  rec(s5, 12, (e1 == 4 && e2 == 6 && e3 == 6 && e4 == 7 && e5 == 7) ? 1 : 0);

fn chk_13(s:ints) -> ints =
  let s1 = h2_enc_hdr(s, 0, 8, 6, 0, 0, 0, 16384) in
  let ok0 = r(h2_dec_ping(s1, 0, 17, 16384), 512) == 0 ? 1 : 0 in
  let s2 = h2_enc_hdr(s1, 0, 7, 6, 0, 0, 0, 16384) in
  let e1 = r(h2_dec_ping(s2, 0, 16, 16384), 512) in
  let s3 = h2_enc_hdr(s2, 0, 8, 6, 0, 0, 2, 16384) in
  let e2 = r(h2_dec_ping(s3, 0, 17, 16384), 512) in
  rec(s3, 13, (ok0 == 1 && e1 == 6 && e2 == 4) ? 1 : 0);

fn chk_14(s:ints) -> ints =
  let s1 = wr_u32be(h2_enc_hdr(s, 0, 4, 3, 0, 0, 3, 16384), 9, 8) in
  let s2 = h2_dec_rst_stream(s1, 0, 13, 16384) in
  let ok0 = (r(s2, 512) == 0 && r(s2, 521) == 8) ? 1 : 0 in
  let s3 = h2_enc_hdr(s2, 0, 4, 3, 0, 0, 0, 16384) in
  let e1 = r(h2_dec_rst_stream(s3, 0, 13, 16384), 512) in
  let s4 = h2_enc_hdr(s3, 0, 2, 3, 0, 0, 3, 16384) in
  let e2 = r(h2_dec_rst_stream(s4, 0, 11, 16384), 512) in
  rec(s4, 14, (ok0 == 1 && e1 == 4 && e2 == 6) ? 1 : 0);

fn chk_15(s:ints) -> ints =
  let s1 = wr_u32be(wr_u32be(h2_enc_hdr(s, 0, 12, 7, 0, 0, 0, 16384), 9, 9), 13, 1) in
  let s2 = h2_dec_goaway(s1, 0, 21, 16384) in
  let ok0 = (r(s2, 512) == 0 && r(s2, 521) == 9 && r(s2, 522) == 1) ? 1 : 0 in
  let s3 = h2_enc_hdr(s2, 0, 4, 7, 0, 0, 0, 16384) in
  let e1 = r(h2_dec_goaway(s3, 0, 13, 16384), 512) in
  rec(s3, 15, (ok0 == 1 && e1 == 6) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  let s1 = wr_u32be(h2_enc_hdr(s, 0, 4, 8, 0, 0, 0, 16384), 9, 65535) in
  let s2 = h2_dec_window_update(s1, 0, 13, 16384) in
  let ok0 = (r(s2, 512) == 0 && r(s2, 521) == 65535) ? 1 : 0 in
  let s3 = wr_u32be(s2, 9, 0) in
  let s4 = h2_dec_window_update(s3, 0, 13, 16384) in
  let e1 = r(s4, 512) in
  rec(s4, 16, (ok0 == 1 && e1 == 8) ? 1 : 0);

fn chk_17(s:ints) -> ints =
  let s1 = h2_fc_add(s, 65535, 1000) in
  let ok0 = (r(s1, 512) == 0 && r(s1, 522) == 66535) ? 1 : 0 in
  let s2 = h2_fc_add(s1, 2147483640, 10) in
  let e1 = r(s2, 512) in
  let s3 = h2_fc_sub(s2, 100, 101) in
  let e2 = r(s3, 512) in
  let s4 = h2_fc_sub(s3, 100, 100) in
  let ok1 = (r(s4, 512) == 0 && r(s4, 522) == 0) ? 1 : 0 in
  rec(s4, 17, (ok0 == 1 && ok1 == 1 && e1 == 8 && e2 == 9) ? 1 : 0);

fn chk_18(s:ints) -> ints =
  let s1 = h2_enc_hdr(s, 0, 16777215, 0, 0, 0, 2147483647, 16777215) in
  let ok = (r(s1, 512) == 0 && rd_u24be(s1, 0) == 16777215 && rd_u31be(s1, 5) == 2147483647) ? 1 : 0 in
  rec(s1, 18, ok);

// ---------------------------------------------------------------------------
// 18 HPACK Checks (19..36)
// ---------------------------------------------------------------------------
fn chk_19(s:ints) -> ints =
  let s1 = hp_enc_int(s, 1024, 10, 5, 0) in
  let ok0 = (r(s1, 1536) == 0 && r(s1, 1538) == 1 && r(s1, 1024) == 10) ? 1 : 0 in
  let s2 = hp_dec_int(s1, 1024, 1, 5) in
  let ok1 = (r(s2, 1536) == 0 && r(s2, 1537) == 10 && r(s2, 1538) == 1) ? 1 : 0 in
  rec(s2, 19, (ok0 == 1 && ok1 == 1) ? 1 : 0);

fn chk_20(s:ints) -> ints =
  let s1 = hp_enc_int(s, 1024, 1337, 5, 0) in
  let ok0 = (r(s1, 1536) == 0 && r(s1, 1538) == 3 &&
             r(s1, 1024) == 31 && r(s1, 1025) == 154 && r(s1, 1026) == 10) ? 1 : 0 in
  let s2 = hp_dec_int(s1, 1024, 3, 5) in
  let ok1 = (r(s2, 1536) == 0 && r(s2, 1537) == 1337 && r(s2, 1538) == 3) ? 1 : 0 in
  rec(s2, 20, (ok0 == 1 && ok1 == 1) ? 1 : 0);

fn chk_21(s:ints) -> ints =
  let s1 = hp_enc_int(s, 1024, 42, 8, 0) in
  let s2 = hp_dec_int(s1, 1024, 1, 8) in
  rec(s2, 21, (r(s2, 1536) == 0 && r(s2, 1537) == 42 && r(s2, 1538) == 1) ? 1 : 0);

fn chk_22(s:ints) -> ints =
  let s1 = w(w(s, 1024, 31), 1025, 154) in
  let s2 = hp_dec_int(s1, 1024, 2, 5) in
  rec(s2, 22, r(s2, 1536) == 1 ? 1 : 0);

fn chk_23(s:ints) -> ints =
  let s1 = w(w(w(w(w(w(s, 1024, 31), 1025, 255), 1026, 255), 1027, 255), 1028, 255), 1029, 255) in
  let s2 = hp_dec_int(s1, 1024, 6, 5) in
  rec(s2, 23, r(s2, 1536) == 2 ? 1 : 0);

fn chk_24(s:ints) -> ints =
  let e1 = r(hp_enc_int(s, 1024, 5, 0, 0), 1536) in
  let e2 = r(hp_dec_int(s, 1024, 1, 9), 1536) in
  rec(s, 24, (e1 == 7 && e2 == 7) ? 1 : 0);

fn chk_25(s:ints) -> ints =
  let s1 = hp_static_lookup(s, 2) in
  let ok0 = (r(s1, 1536) == 0 && r(s1, 1541) == 7 && r(s1, 1543) == 3 && r(s1, 2632) == 71) ? 1 : 0 in
  let s2 = hp_static_lookup(s1, 8) in
  let ok1 = (r(s2, 1536) == 0 && r(s2, 1543) == 3 && r(s2, 2632) == 50) ? 1 : 0 in
  let e1 = r(hp_static_lookup(s2, 0), 1536) in
  let e2 = r(hp_static_lookup(s2, 62), 1536) in
  rec(s2, 25, (ok0 == 1 && ok1 == 1 && e1 == 3 && e2 == 3) ? 1 : 0);

fn chk_26(s:ints) -> ints =
  let s1 = hp_dyn_init(s, 128, 4096) in
  let s2 = w(w(w(w(s1, 2700, 104), 2701, 111), 2702, 115), 2703, 116) in
  let s3 = w(w(w(s2, 2710, 97), 2711, 46), 2712, 98) in
  let s4 = hp_dyn_insert(s3, 2700, 4, 2710, 3) in
  let ok = (r(s4, 1536) == 0 && r(s4, 1600) == 39 && r(s4, 1603) == 1 && r(s4, 1604) == 0) ? 1 : 0 in
  rec(s4, 26, ok);

fn chk_27(s:ints) -> ints =
  let s1 = hp_dyn_init(s, 80, 4096) in
  let s2 = hp_dyn_insert(s1, 2700, 4, 2710, 4) in
  let s3 = hp_dyn_insert(s2, 2700, 4, 2710, 4) in
  let s4 = hp_dyn_insert(s3, 2700, 4, 2710, 4) in
  let ok = (r(s4, 1600) == 80 && r(s4, 1603) == 2 && r(s4, 1604) == 1) ? 1 : 0 in
  rec(s4, 27, ok);

fn chk_28(s:ints) -> ints =
  let s1 = hp_dyn_init(s, 40, 4096) in
  let s2 = hp_dyn_insert(s1, 2700, 4, 2710, 4) in
  let s3 = hp_dyn_insert(s2, 2700, 10, 2710, 10) in
  let ok = (r(s3, 1536) == 0 && r(s3, 1600) == 0 && r(s3, 1603) == 0 && r(s3, 1604) == 1) ? 1 : 0 in
  rec(s3, 28, ok);

fn chk_29(s:ints) -> ints =
  let s1 = hp_dyn_init(s, 128, 256) in
  let s2 = hp_dyn_insert(s1, 2700, 4, 2710, 4) in
  let s3 = hp_dyn_insert(s2, 2700, 4, 2710, 4) in
  let s4 = hp_dyn_update_max(s3, 40) in
  let ok0 = (r(s4, 1536) == 0 && r(s4, 1601) == 40 && r(s4, 1603) == 1 && r(s4, 1600) == 40) ? 1 : 0 in
  let s5 = hp_dyn_update_max(s4, 257) in
  let e1 = r(s5, 1536) in
  rec(s5, 29, (ok0 == 1 && e1 == 4) ? 1 : 0);

fn chk_30(s:ints) -> ints =
  let s1 = hp_dyn_init(s, 4096, 4096) in
  let s2 = hp_dec_repr(w(s1, 1024, 130), 1024, 1) in
  let ok0 = (r(s2, 1536) == 0 && r(s2, 1539) == 1 && r(s2, 1537) == 2 && r(s2, 1545) == 1025) ? 1 : 0 in
  let e1 = r(hp_dec_repr(w(s2, 1024, 128), 1024, 1), 1536) in
  let e2 = r(hp_dec_repr(w(w(s2, 1024, 255), 1025, 0), 1024, 2), 1536) in
  rec(s2, 30, (ok0 == 1 && e1 == 3 && e2 == 3) ? 1 : 0);

fn chk_31(s:ints) -> ints =
  let s1 = hp_dyn_init(s, 4096, 4096) in
  let s2 = w(w(w(w(s1, 1024, 65), 1025, 2), 1026, 101), 1027, 120) in
  let s3 = hp_dec_repr(s2, 1024, 4) in
  let ok = (r(s3, 1536) == 0 && r(s3, 1539) == 2 && r(s3, 1546) == 1 &&
            r(s3, 1542) == 1026 && r(s3, 1543) == 2 && r(s3, 1545) == 1028) ? 1 : 0 in
  rec(s3, 31, ok);

fn chk_32(s:ints) -> ints =
  let s1 = w(w(w(w(w(s, 1024, 16), 1025, 1), 1026, 107), 1027, 1), 1028, 118) in
  let s2 = hp_dec_repr(s1, 1024, 5) in
  let ok = (r(s2, 1536) == 0 && r(s2, 1539) == 4 && r(s2, 1546) == 0 &&
            r(s2, 1542) == 1028 && r(s2, 1543) == 1 && r(s2, 1545) == 1029) ? 1 : 0 in
  rec(s2, 32, ok);

fn chk_33(s:ints) -> ints =
  let s1 = hp_dyn_init(s, 128, 64) in
  let s2 = hp_dec_repr(w(s1, 1024, 62), 1024, 1) in
  let ok0 = (r(s2, 1536) == 0 && r(s2, 1539) == 5 && r(s2, 1601) == 30) ? 1 : 0 in
  let s3 = hp_dec_repr(w(w(s2, 1024, 63), 1025, 69), 1024, 2) in
  let e1 = r(s3, 1536) in
  rec(s3, 33, (ok0 == 1 && e1 == 4) ? 1 : 0);

fn chk_34(s:ints) -> ints =
  let s1 = w(w(w(s, 1024, 5), 1025, 97), 1026, 98) in
  let s2 = hp_dec_string(s1, 1024, 3) in
  rec(s2, 34, r(s2, 1536) == 1 ? 1 : 0);

fn chk_35(s:ints) -> ints =
  let s1 = w(w(s, 1024, 129), 1025, 7) in
  let s2 = hp_dec_string(s1, 1024, 2) in
  let ok0 = (r(s2, 1536) == 0 && r(s2, 1544) == 1 && r(s2, 1541) == 1) ? 1 : 0 in
  let s3 = hp_val_huff_padding(s2, 1025, 1, 3) in
  let ok1 = r(s3, 1536) == 0 ? 1 : 0 in
  rec(s3, 35, (ok0 == 1 && ok1 == 1) ? 1 : 0);

fn chk_36(s:ints) -> ints =
  let s1 = w(s, 1024, 5) in
  let e1 = r(hp_val_huff_padding(s1, 1024, 1, 3), 1536) in
  let e2 = r(hp_val_huff_padding(s1, 1024, 1, 8), 1536) in
  let s2 = w(w(w(w(s1, 1024, 255), 1025, 255), 1026, 255), 1027, 255) in
  let e3 = r(hp_val_huff_padding(s2, 1024, 4, 0), 1536) in
  rec(s2, 36, (e1 == 5 && e2 == 6 && e3 == 6) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_h2_a(s:ints) -> ints =
  chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s)))))))));

fn run_h2_b(s:ints) -> ints =
  chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(s)))))))));

fn run_hp_a(s:ints) -> ints =
  chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(s)))))))));

fn run_hp_b(s:ints) -> ints =
  chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(s)))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_step, 18, w(s, 1615, 0), 7944, 1615) in
  let s2 = iterate(sum_step, 18, w(s1, 1614, 0), 7962, 1614) in
  let h2_ok = r(s2, 1615) == 18 ? 1 : 0 in
  let hp_ok = r(s2, 1614) == 18 ? 1 : 0 in
  let passed = r(s2, 7937) in
  let total = r(s2, 7938) in
  let ok = (passed == 36 && total == 36 && h2_ok == 1 && hp_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s2, 7936, ok), 7940, h2_ok), 7941, hp_ok), 7942, 1), 7943, 1211254864);

fn main(s:ints) -> ints =
  finish(run_hp_b(run_hp_a(run_h2_b(run_h2_a(zero_range(s, 7936, 48))))));
