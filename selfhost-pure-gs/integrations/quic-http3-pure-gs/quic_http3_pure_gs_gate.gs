// Standalone Pure-GS Zero-Libc RFC 9000 QUIC & RFC 9114 HTTP/3 Framing Gate
// Subsystem: selfhost-pure-gs/integrations/quic-http3-pure-gs/quic_http3_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..1023]    : QUIC wire buffer (varints, headers, frames)
//   s[1024..1055] : QUIC parsed header / varint / frame output area
//     1024 = err (0=OK, 1=TRUNC, 2=NON_CANONICAL, 3=RANGE, 4=BAD_FIXED_BIT,
//                 5=BAD_DCID_LEN, 6=BAD_SCID_LEN, 7=BAD_PN_LEN, 8=BAD_FRAME_TYPE,
//                 9=BAD_FRAME_LEN)
//     1025 = varint_lo (low 32 bits)
//     1026 = varint_hi (high 30 bits)
//     1027 = varint_len (1/2/4/8)
//     1028 = hdr_form (1=Long, 0=Short)
//     1029 = hdr_fixed_bit
//     1030 = hdr_long_type (0=Initial, 1=0-RTT, 2=Handshake, 3=Retry)
//     1031 = hdr_version (u32 BE)
//     1032 = hdr_dcid_len
//     1033 = hdr_scid_len
//     1034 = hdr_len (bytes consumed)
//     1035 = hdr_spin
//     1036 = hdr_key_phase
//     1037 = hdr_pn_len (1..4)
//     1038 = hdr_dcid_off
//     1039 = hdr_scid_off
//     1040 = frame_type
//     1041 = frame_consumed
//     1042 = frame_f1 (ack_largest / stream_id_lo / crypto_off_lo / max_data_lo / close_err_lo / ping)
//     1043 = frame_f2 (ack_delay / stream_off_lo / crypto_len / max_data_hi / close_frame_type)
//     1044 = frame_f3 (ack_range_cnt / stream_len / padding_cnt / close_reason_len)
//     1045 = frame_f4 (ack_first_range / stream_fin / close_is_app)
//     1046 = frame_payload_off
//     1047 = frame_flags
//   s[1536..1791] : Secondary scratch (temp DCID/SCID/payload/loop state)
//   s[2048..2079] : HTTP/3 parsed output area
//     2048 = h3_err (0=OK, 1=TRUNC, 2=NON_CANONICAL, 9=BAD_FRAME_LEN,
//                    20=RESERVED_H2_FRAME, 21=BAD_SETTINGS, 22=BAD_UNIDIR_TYPE)
//     2049 = h3_frame_type
//     2050 = h3_frame_len_lo
//     2051 = h3_frame_len_hi
//     2052 = h3_hdr_len
//     2053 = h3_payload_off
//     2054 = h3_consumed
//     2055 = h3_settings_count
//     2056 = h3_id_lo (GOAWAY stream_id / MAX_PUSH_ID push_id)
//     2057 = h3_id_hi
//     2058 = h3_unidir_type (0x00 control, 0x02 QPACK enc, 0x03 QPACK dec)
//     2059 = h3_unidir_known (1 if recognized)
//     2060..2065 = up to 3 decoded (setting_id, setting_val) pairs
//   s[3072..4095] : HTTP/3 wire buffer
//   s[7936..7943] : Gate summary (ok, passed, total, last_fail, varint_ok, quic_ok, h3_ok, magic)
//   s[7944..7975] : Per-check PASS(1)/FAIL(0) flags for checks 1..32

// ---------------------------------------------------------------------------
// Low-level linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i) & 255);
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints = iterate(copy_step, n, s, src, dst);

fn fill_seq_step(s:ints, i:int, base:int, seed:int) -> ints = w(s, base + i, (seed + i) & 255);
fn fill_seq(s:ints, base:int, n:int, seed:int) -> ints = iterate(fill_seq_step, n, s, base, seed);

fn cmp_bytes_step(s:ints, i:int, a_off:int, b_off:int, acc_slot:int) -> ints =
  (r(s, a_off + i) & 255) == (r(s, b_off + i) & 255) ? s : w(s, acc_slot, 0);

fn bytes_eq(s:ints, a_off:int, b_off:int, n:int, acc_slot:int) -> ints =
  iterate(cmp_bytes_step, n, w(s, acc_slot, 1), a_off, b_off, acc_slot);

fn wr_u32be(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, (v >> 24) & 255), off + 1, (v >> 16) & 255), off + 2, (v >> 8) & 255), off + 3, v & 255);

fn pack_u32be(b0:int, b1:int, b2:int, b3:int) -> int =
  let base = ((b0 & 127) << 24) | ((b1 & 255) << 16) | ((b2 & 255) << 8) | (b3 & 255) in
  (b0 & 128) != 0 ? (base - 2147483647 - 1) : base;

fn rd_u32be(s:ints, off:int) -> int =
  pack_u32be(r(s, off) & 255, r(s, off + 1) & 255, r(s, off + 2) & 255, r(s, off + 3) & 255);

// Record check result at 7943+id, update passed(7937), total(7938), last_fail(7939)
fn rec(s:ints, id:int, pass:int) -> ints =
  let ok = pass == 1 ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = ok == 0 ? id : r(s, 7939) in
  w(w(w(w(s, 7943 + id, ok), 7937, p), 7938, t), 7939, lf);

// ---------------------------------------------------------------------------
// Part A: RFC 9000 §16 Variable-Length Integers (1/2/4/8 bytes, 62-bit unsigned)
// ---------------------------------------------------------------------------
// Unsigned comparison helpers for 32-bit values represented as i32
fn u32_lt_u(a:int, b:int) -> int =
  let ah = (a >> 16) & 65535 in
  let bh = (b >> 16) & 65535 in
  ah < bh ? 1 : (ah > bh ? 0 : ((a & 65535) < (b & 65535) ? 1 : 0));

fn q_varint_len_for(hi:int, lo:int) -> int =
  hi < 0 ? 0 :
  (hi > 1073741823 ? 0 :
  (hi != 0 ? 8 :
  (u32_lt_u(lo, 64) == 1 ? 1 :
  (u32_lt_u(lo, 16384) == 1 ? 2 :
  (u32_lt_u(lo, 1073741824) == 1 ? 4 : 8)))));

// Encode (hi, lo) at s[off..], writes err(1024), len(1027).
fn q_varint_enc(s:ints, off:int, hi:int, lo:int) -> ints =
  let vlen = q_varint_len_for(hi, lo) in
  vlen == 0 ? w(w(s, 1024, 3), 1027, 0) :
  (vlen == 1 ? w(w(w(s, off, lo & 63), 1024, 0), 1027, 1) :
  (vlen == 2 ?
    w(w(w(w(s, off, 64 | ((lo >> 8) & 63)), off + 1, lo & 255), 1024, 0), 1027, 2) :
  (vlen == 4 ?
    w(w(w(w(w(w(s, off, 128 | ((lo >> 24) & 63)), off + 1, (lo >> 16) & 255),
      off + 2, (lo >> 8) & 255), off + 3, lo & 255), 1024, 0), 1027, 4) :
    w(w(w(w(w(w(w(w(w(w(s,
      off, 192 | ((hi >> 24) & 63)),
      off + 1, (hi >> 16) & 255),
      off + 2, (hi >> 8) & 255),
      off + 3, hi & 255),
      off + 4, (lo >> 24) & 255),
      off + 5, (lo >> 16) & 255),
      off + 6, (lo >> 8) & 255),
      off + 7, lo & 255), 1024, 0), 1027, 8))));

// Decode RFC 9000 varint from s[off..off+avail). Strict canonical length check.
// Outputs: 1024=err, 1025=lo, 1026=hi, 1027=len
fn q_varint_dec(s:ints, off:int, avail:int) -> ints =
  avail < 1 ? w(w(w(w(s, 1024, 1), 1025, 0), 1026, 0), 1027, 0) :
  let b0 = r(s, off) & 255 in
  let tag = (b0 >> 6) & 3 in
  let vlen = 1 << tag in
  avail < vlen ? w(w(w(w(s, 1024, 1), 1025, 0), 1026, 0), 1027, 0) :
  (vlen == 1 ?
    w(w(w(w(s, 1024, 0), 1025, b0 & 63), 1026, 0), 1027, 1) :
  (vlen == 2 ?
    let lo = ((b0 & 63) << 8) | (r(s, off + 1) & 255) in
    lo < 64 ? w(w(w(w(s, 1024, 2), 1025, 0), 1026, 0), 1027, 0) :
    w(w(w(w(s, 1024, 0), 1025, lo), 1026, 0), 1027, 2) :
  (vlen == 4 ?
    let lo = ((b0 & 63) << 24) | ((r(s, off + 1) & 255) << 16) |
             ((r(s, off + 2) & 255) << 8) | (r(s, off + 3) & 255) in
    u32_lt_u(lo, 16384) == 1 ? w(w(w(w(s, 1024, 2), 1025, 0), 1026, 0), 1027, 0) :
    w(w(w(w(s, 1024, 0), 1025, lo), 1026, 0), 1027, 4) :
    let hi = ((b0 & 63) << 24) | ((r(s, off + 1) & 255) << 16) |
             ((r(s, off + 2) & 255) << 8) | (r(s, off + 3) & 255) in
    let lo = pack_u32be(r(s, off + 4) & 255, r(s, off + 5) & 255, r(s, off + 6) & 255, r(s, off + 7) & 255) in
    (hi == 0 && u32_lt_u(lo, 1073741824) == 1) ?
      w(w(w(w(s, 1024, 2), 1025, 0), 1026, 0), 1027, 0) :
      w(w(w(w(s, 1024, 0), 1025, lo), 1026, hi), 1027, 8))));

// ---------------------------------------------------------------------------
// Part B: RFC 9000 §17 Long & Short Packet Headers
// ---------------------------------------------------------------------------
// Encode Long Header at s[off..]: type(0..3), version, dcid_src/len, scid_src/len.
// Returns s with 1024=err, 1034=hdr_len.
fn q_hdr_long_enc(s:ints, off:int, ptype:int, ver:int, dcid_src:int, dcid_len:int, scid_src:int, scid_len:int) -> ints =
  (ptype < 0 || ptype > 3) ? w(w(s, 1024, 8), 1034, 0) :
  (dcid_len < 0 || dcid_len > 20) ? w(w(s, 1024, 5), 1034, 0) :
  (scid_len < 0 || scid_len > 20) ? w(w(s, 1024, 6), 1034, 0) :
  let b0 = 192 | ((ptype & 3) << 4) in // 0xC0 | type<<4 (form=1, fixed=1)
  let s1 = wr_u32be(w(s, off, b0), off + 1, ver) in
  let s2 = copy_bytes(w(s1, off + 5, dcid_len), dcid_src, off + 6, dcid_len) in
  let scid_len_pos = off + 6 + dcid_len in
  let s3 = copy_bytes(w(s2, scid_len_pos, scid_len), scid_src, scid_len_pos + 1, scid_len) in
  w(w(s3, 1024, 0), 1034, 7 + dcid_len + scid_len);

// Decode Long Header from s[off..off+avail).
fn q_hdr_long_dec(s:ints, off:int, avail:int) -> ints =
  avail < 7 ? w(s, 1024, 1) :
  let b0 = r(s, off) & 255 in
  ((b0 & 128) == 0) ? w(s, 1024, 4) :
  ((b0 & 64) == 0) ? w(s, 1024, 4) :
  let ptype = (b0 >> 4) & 3 in
  let ver = rd_u32be(s, off + 1) in
  let dcid_len = r(s, off + 5) & 255 in
  dcid_len > 20 ? w(s, 1024, 5) :
  avail < (7 + dcid_len) ? w(s, 1024, 1) :
  let scid_len_pos = off + 6 + dcid_len in
  let scid_len = r(s, scid_len_pos) & 255 in
  scid_len > 20 ? w(s, 1024, 6) :
  let total = 7 + dcid_len + scid_len in
  avail < total ? w(s, 1024, 1) :
  w(w(w(w(w(w(w(w(w(s,
    1024, 0),
    1028, 1),
    1029, 1),
    1030, ptype),
    1031, ver),
    1032, dcid_len),
    1033, scid_len),
    1034, total),
    1038, off + 6);

// Encode Short Header (1-RTT) at s[off..]: spin(0/1), kp(0/1), pn_len(1..4), dcid_src/len
fn q_hdr_short_enc(s:ints, off:int, spin:int, kp:int, pn_len:int, dcid_src:int, dcid_len:int) -> ints =
  (pn_len < 1 || pn_len > 4) ? w(w(s, 1024, 7), 1034, 0) :
  (dcid_len < 0 || dcid_len > 20) ? w(w(s, 1024, 5), 1034, 0) :
  let b0 = 64 | ((spin & 1) << 5) | ((kp & 1) << 2) | ((pn_len - 1) & 3) in
  let s1 = copy_bytes(w(s, off, b0), dcid_src, off + 1, dcid_len) in
  w(w(s1, 1024, 0), 1034, 1 + dcid_len);

// Decode Short Header (1-RTT) from s[off..off+avail) with known expected dcid_len
fn q_hdr_short_dec(s:ints, off:int, avail:int, exp_dcid_len:int) -> ints =
  (exp_dcid_len < 0 || exp_dcid_len > 20) ? w(s, 1024, 5) :
  avail < (1 + exp_dcid_len) ? w(s, 1024, 1) :
  let b0 = r(s, off) & 255 in
  ((b0 & 128) != 0) ? w(s, 1024, 4) :
  ((b0 & 64) == 0) ? w(s, 1024, 4) :
  let spin = (b0 >> 5) & 1 in
  let kp = (b0 >> 2) & 1 in
  let pn_len = (b0 & 3) + 1 in
  let total = 1 + exp_dcid_len in
  avail < (total + pn_len) ? w(s, 1024, 1) :
  w(w(w(w(w(w(w(w(w(s,
    1024, 0),
    1028, 0),
    1029, 1),
    1032, exp_dcid_len),
    1034, total),
    1035, spin),
    1036, kp),
    1037, pn_len),
    1038, off + 1);

// ---------------------------------------------------------------------------
// Part C: RFC 9000 §19 QUIC Frame Codecs
// ---------------------------------------------------------------------------
// PADDING (0x00) run decoder. Scratch: 1590=done, 1591=count
fn q_pad_step(s:ints, i:int, off:int, avail:int) -> ints =
  r(s, 1590) == 1 ? s :
  i >= avail ? w(s, 1590, 1) :
  ((r(s, off + i) & 255) == 0 ? w(s, 1591, r(s, 1591) + 1) : w(s, 1590, 1));

fn q_frame_padding_dec(s:ints, off:int, avail:int) -> ints =
  let s1 = iterate(q_pad_step, avail, w(w(s, 1590, 0), 1591, 0), off, avail) in
  let cnt = r(s1, 1591) in
  w(w(w(w(s1, 1024, cnt == 0 ? 9 : 0), 1040, 0), 1041, cnt), 1044, cnt);

// PING (0x01)
fn q_frame_ping_enc(s:ints, off:int) -> ints =
  w(w(w(s, off, 1), 1024, 0), 1041, 1);

fn q_frame_ping_dec(s:ints, off:int, avail:int) -> ints =
  avail < 1 ? w(s, 1024, 1) :
  ((r(s, off) & 255) != 1 ? w(s, 1024, 8) :
  w(w(w(s, 1024, 0), 1040, 1), 1041, 1));

// ACK (0x02) encode (with ack_range_count = 0)
fn q_frame_ack_enc(s:ints, off:int, largest:int, delay:int, first_range:int) -> ints =
  let s1 = q_varint_enc(w(s, off, 2), off + 1, 0, largest) in
  let p1 = off + 1 + r(s1, 1027) in
  let s2 = q_varint_enc(s1, p1, 0, delay) in
  let p2 = p1 + r(s2, 1027) in
  let s3 = q_varint_enc(s2, p2, 0, 0) in // range_count = 0
  let p3 = p2 + r(s3, 1027) in
  let s4 = q_varint_enc(s3, p3, 0, first_range) in
  let p4 = p3 + r(s4, 1027) in
  w(w(s4, 1024, 0), 1041, p4 - off);

// ACK (0x02) decode: reads largest, delay, range_count, first_range; skips extra ranges fail-closed.
// Scratch: 1592=pos, 1593=err
fn q_ack_extra_step(s:ints, i:int, end_off:int) -> ints =
  r(s, 1593) != 0 ? s :
  let pos = r(s, 1592) in
  let s1 = q_varint_dec(s, pos, end_off - pos) in
  r(s1, 1024) != 0 ? w(s1, 1593, r(s1, 1024)) :
  let pos2 = pos + r(s1, 1027) in
  let s2 = q_varint_dec(s1, pos2, end_off - pos2) in
  r(s2, 1024) != 0 ? w(s2, 1593, r(s2, 1024)) :
  w(s2, 1592, pos2 + r(s2, 1027));

fn q_frame_ack_dec(s:ints, off:int, avail:int) -> ints =
  avail < 5 ? w(s, 1024, 1) :
  let ftype = r(s, off) & 255 in
  ftype != 2 ? w(s, 1024, 8) :
  let end_off = off + avail in
  let s1 = q_varint_dec(s, off + 1, end_off - (off + 1)) in
  r(s1, 1024) != 0 ? s1 :
  let largest = r(s1, 1025) in
  let p1 = off + 1 + r(s1, 1027) in
  let s2 = q_varint_dec(s1, p1, end_off - p1) in
  r(s2, 1024) != 0 ? s2 :
  let delay = r(s2, 1025) in
  let p2 = p1 + r(s2, 1027) in
  let s3 = q_varint_dec(s2, p2, end_off - p2) in
  r(s3, 1024) != 0 ? s3 :
  let rcnt = r(s3, 1025) in
  let p3 = p2 + r(s3, 1027) in
  let s4 = q_varint_dec(s3, p3, end_off - p3) in
  r(s4, 1024) != 0 ? s4 :
  let first_rng = r(s4, 1025) in
  let p4 = p3 + r(s4, 1027) in
  let s5 = iterate(q_ack_extra_step, rcnt, w(w(s4, 1592, p4), 1593, 0), end_off) in
  r(s5, 1593) != 0 ? w(s5, 1024, r(s5, 1593)) :
  w(w(w(w(w(w(w(s5, 1024, 0), 1040, 2), 1041, r(s5, 1592) - off),
    1042, largest), 1043, delay), 1044, rcnt), 1045, first_rng);

// CRYPTO (0x06) encode/decode
fn q_frame_crypto_enc(s:ints, off:int, c_off:int, src:int, len:int) -> ints =
  (len < 0 || len > 512) ? w(s, 1024, 9) :
  let s1 = q_varint_enc(w(s, off, 6), off + 1, 0, c_off) in
  let p1 = off + 1 + r(s1, 1027) in
  let s2 = q_varint_enc(s1, p1, 0, len) in
  let p2 = p1 + r(s2, 1027) in
  let s3 = copy_bytes(s2, src, p2, len) in
  w(w(s3, 1024, 0), 1041, (p2 + len) - off);

fn q_frame_crypto_dec(s:ints, off:int, avail:int) -> ints =
  avail < 3 ? w(s, 1024, 1) :
  ((r(s, off) & 255) != 6 ? w(s, 1024, 8) :
  let end_off = off + avail in
  let s1 = q_varint_dec(s, off + 1, end_off - (off + 1)) in
  r(s1, 1024) != 0 ? s1 :
  let c_off = r(s1, 1025) in
  let p1 = off + 1 + r(s1, 1027) in
  let s2 = q_varint_dec(s1, p1, end_off - p1) in
  r(s2, 1024) != 0 ? s2 :
  let len_hi = r(s2, 1026) in
  let len = r(s2, 1025) in
  let p2 = p1 + r(s2, 1027) in
  (len_hi != 0 || len < 0 || len > 512 || (p2 + len) > end_off) ? w(s2, 1024, 9) :
  w(w(w(w(w(w(s2, 1024, 0), 1040, 6), 1041, (p2 + len) - off),
    1042, c_off), 1044, len), 1046, p2));

// STREAM (0x08..0x0f): OFF=0x04, LEN=0x02, FIN=0x01
fn q_frame_stream_enc(s:ints, off:int, flags:int, sid:int, s_off:int, src:int, len:int) -> ints =
  (len < 0 || len > 512) ? w(s, 1024, 9) :
  let ftype = 8 | (flags & 7) in
  let has_off = (flags & 4) != 0 ? 1 : 0 in
  let has_len = (flags & 2) != 0 ? 1 : 0 in
  let s1 = q_varint_enc(w(s, off, ftype), off + 1, 0, sid) in
  let p1 = off + 1 + r(s1, 1027) in
  let s2 = has_off == 1 ? q_varint_enc(s1, p1, 0, s_off) : s1 in
  let p2 = has_off == 1 ? (p1 + r(s2, 1027)) : p1 in
  let s3 = has_len == 1 ? q_varint_enc(s2, p2, 0, len) : s2 in
  let p3 = has_len == 1 ? (p2 + r(s3, 1027)) : p2 in
  let s4 = copy_bytes(s3, src, p3, len) in
  w(w(s4, 1024, 0), 1041, (p3 + len) - off);

fn q_frame_stream_dec(s:ints, off:int, avail:int) -> ints =
  avail < 2 ? w(s, 1024, 1) :
  let ftype = r(s, off) & 255 in
  (ftype < 8 || ftype > 15) ? w(s, 1024, 8) :
  let has_off = (ftype & 4) != 0 ? 1 : 0 in
  let has_len = (ftype & 2) != 0 ? 1 : 0 in
  let fin = (ftype & 1) != 0 ? 1 : 0 in
  let end_off = off + avail in
  let s1 = q_varint_dec(s, off + 1, end_off - (off + 1)) in
  r(s1, 1024) != 0 ? s1 :
  let sid = r(s1, 1025) in
  let p1 = off + 1 + r(s1, 1027) in
  let s2 = has_off == 1 ? q_varint_dec(s1, p1, end_off - p1) : s1 in
  (has_off == 1 && r(s2, 1024) != 0) ? s2 :
  let s_off = has_off == 1 ? r(s2, 1025) : 0 in
  let p2 = has_off == 1 ? (p1 + r(s2, 1027)) : p1 in
  let s3 = has_len == 1 ? q_varint_dec(s2, p2, end_off - p2) : s2 in
  (has_len == 1 && r(s3, 1024) != 0) ? s3 :
  let len_hi = has_len == 1 ? r(s3, 1026) : 0 in
  let p3 = has_len == 1 ? (p2 + r(s3, 1027)) : p2 in
  let len = has_len == 1 ? r(s3, 1025) : (end_off - p3) in
  (len_hi != 0 || len < 0 || len > 512 || (p3 + len) > end_off) ? w(s3, 1024, 9) :
  w(w(w(w(w(w(w(w(w(s3,
    1024, 0), 1040, ftype), 1041, (p3 + len) - off),
    1042, sid), 1043, s_off), 1044, len),
    1045, fin), 1046, p3), 1047, ftype & 7);

// MAX_DATA (0x10)
fn q_frame_max_data_enc(s:ints, off:int, hi:int, lo:int) -> ints =
  let s1 = q_varint_enc(w(s, off, 16), off + 1, hi, lo) in
  r(s1, 1024) != 0 ? s1 : w(w(s1, 1024, 0), 1041, 1 + r(s1, 1027));

fn q_frame_max_data_dec(s:ints, off:int, avail:int) -> ints =
  avail < 2 ? w(s, 1024, 1) :
  ((r(s, off) & 255) != 16 ? w(s, 1024, 8) :
  let s1 = q_varint_dec(s, off + 1, avail - 1) in
  r(s1, 1024) != 0 ? s1 :
  w(w(w(w(w(s1, 1024, 0), 1040, 16), 1041, 1 + r(s1, 1027)),
    1042, r(s1, 1025)), 1043, r(s1, 1026)));

// CONNECTION_CLOSE (0x1c transport, 0x1d application)
fn q_frame_close_enc(s:ints, off:int, is_app:int, err_code:int, bad_ft:int, r_src:int, r_len:int) -> ints =
  (r_len < 0 || r_len > 256) ? w(s, 1024, 9) :
  let ftype = is_app == 1 ? 29 : 28 in
  let s1 = q_varint_enc(w(s, off, ftype), off + 1, 0, err_code) in
  let p1 = off + 1 + r(s1, 1027) in
  let s2 = is_app == 0 ? q_varint_enc(s1, p1, 0, bad_ft) : s1 in
  let p2 = is_app == 0 ? (p1 + r(s2, 1027)) : p1 in
  let s3 = q_varint_enc(s2, p2, 0, r_len) in
  let p3 = p2 + r(s3, 1027) in
  let s4 = copy_bytes(s3, r_src, p3, r_len) in
  w(w(s4, 1024, 0), 1041, (p3 + r_len) - off);

fn q_frame_close_dec(s:ints, off:int, avail:int) -> ints =
  avail < 3 ? w(s, 1024, 1) :
  let ftype = r(s, off) & 255 in
  (ftype != 28 && ftype != 29) ? w(s, 1024, 8) :
  let is_app = ftype == 29 ? 1 : 0 in
  let end_off = off + avail in
  let s1 = q_varint_dec(s, off + 1, end_off - (off + 1)) in
  r(s1, 1024) != 0 ? s1 :
  let err_code = r(s1, 1025) in
  let p1 = off + 1 + r(s1, 1027) in
  let s2 = is_app == 0 ? q_varint_dec(s1, p1, end_off - p1) : s1 in
  (is_app == 0 && r(s2, 1024) != 0) ? s2 :
  let bad_ft = is_app == 0 ? r(s2, 1025) : 0 in
  let p2 = is_app == 0 ? (p1 + r(s2, 1027)) : p1 in
  let s3 = q_varint_dec(s2, p2, end_off - p2) in
  r(s3, 1024) != 0 ? s3 :
  let r_len_hi = r(s3, 1026) in
  let r_len = r(s3, 1025) in
  let p3 = p2 + r(s3, 1027) in
  (r_len_hi != 0 || r_len < 0 || r_len > 256 || (p3 + r_len) > end_off) ? w(s3, 1024, 9) :
  w(w(w(w(w(w(w(w(s3,
    1024, 0), 1040, ftype), 1041, (p3 + r_len) - off),
    1042, err_code), 1043, bad_ft), 1044, r_len),
    1045, is_app), 1046, p3);

// Strict dispatch checker: rejects unknown frame types
fn q_frame_dispatch(s:ints, off:int, avail:int) -> ints =
  avail < 1 ? w(s, 1024, 1) :
  let t = r(s, off) & 255 in
  t == 0 ? q_frame_padding_dec(s, off, avail) :
  (t == 1 ? q_frame_ping_dec(s, off, avail) :
  (t == 2 ? q_frame_ack_dec(s, off, avail) :
  (t == 6 ? q_frame_crypto_dec(s, off, avail) :
  ((t >= 8 && t <= 15) ? q_frame_stream_dec(s, off, avail) :
  (t == 16 ? q_frame_max_data_dec(s, off, avail) :
  ((t == 28 || t == 29) ? q_frame_close_dec(s, off, avail) :
  w(s, 1024, 8)))))));

// ---------------------------------------------------------------------------
// Part D: RFC 9114 HTTP/3 Framing & Unidirectional Stream Types
// ---------------------------------------------------------------------------
// Check reserved HTTP/2 frame types 0x02, 0x03, 0x05, 0x06
fn h3_is_reserved_h2(ft_hi:int, ft_lo:int) -> int =
  (ft_hi == 0 && (ft_lo == 2 || ft_lo == 3 || ft_lo == 5 || ft_lo == 6)) ? 1 : 0;

// Encode generic HTTP/3 frame header + payload at s[off..].
// Rejects reserved H2 frame types (err=20) and oversize payload > 1024 (err=9).
fn h3_frame_enc(s:ints, off:int, ftype:int, src:int, len:int) -> ints =
  h3_is_reserved_h2(0, ftype) == 1 ? w(s, 2048, 20) :
  (len < 0 || len > 1024) ? w(s, 2048, 9) :
  let s1 = q_varint_enc(s, off, 0, ftype) in
  r(s1, 1024) != 0 ? w(s1, 2048, r(s1, 1024)) :
  let l1 = r(s1, 1027) in
  let s2 = q_varint_enc(s1, off + l1, 0, len) in
  r(s2, 1024) != 0 ? w(s2, 2048, r(s2, 1024)) :
  let l2 = r(s2, 1027) in
  let hdr_len = l1 + l2 in
  let s3 = copy_bytes(s2, src, off + hdr_len, len) in
  w(w(w(w(s3, 2048, 0), 2052, hdr_len), 2053, off + hdr_len), 2054, hdr_len + len);

// Decode generic HTTP/3 frame header from s[off..off+avail).
fn h3_frame_dec(s:ints, off:int, avail:int) -> ints =
  avail < 2 ? w(s, 2048, 1) :
  let s1 = q_varint_dec(s, off, avail) in
  r(s1, 1024) != 0 ? w(s1, 2048, r(s1, 1024)) :
  let ft_lo = r(s1, 1025) in
  let ft_hi = r(s1, 1026) in
  let l1 = r(s1, 1027) in
  h3_is_reserved_h2(ft_hi, ft_lo) == 1 ? w(s1, 2048, 20) :
  let s2 = q_varint_dec(s1, off + l1, avail - l1) in
  r(s2, 1024) != 0 ? w(s2, 2048, r(s2, 1024)) :
  let len_lo = r(s2, 1025) in
  let len_hi = r(s2, 1026) in
  let l2 = r(s2, 1027) in
  let hdr_len = l1 + l2 in
  (len_hi != 0 || len_lo < 0 || len_lo > 1024 || (hdr_len + len_lo) > avail) ?
    w(s2, 2048, 9) :
    w(w(w(w(w(w(w(s2,
      2048, 0), 2049, ft_lo), 2050, len_lo), 2051, len_hi),
      2052, hdr_len), 2053, off + hdr_len), 2054, hdr_len + len_lo);

// SETTINGS (0x04) encode with 3 pairs (id, val)
fn h3_settings_enc3(s:ints, off:int, id0:int, v0:int, id1:int, v1:int, id2:int, v2:int) -> ints =
  // Encode payload into scratch 1560..
  let s1 = q_varint_enc(s, 1560, 0, id0) in
  let p1 = 1560 + r(s1, 1027) in
  let s2 = q_varint_enc(s1, p1, 0, v0) in
  let p2 = p1 + r(s2, 1027) in
  let s3 = q_varint_enc(s2, p2, 0, id1) in
  let p3 = p2 + r(s3, 1027) in
  let s4 = q_varint_enc(s3, p3, 0, v1) in
  let p4 = p3 + r(s4, 1027) in
  let s5 = q_varint_enc(s4, p4, 0, id2) in
  let p5 = p4 + r(s5, 1027) in
  let s6 = q_varint_enc(s5, p5, 0, v2) in
  let p6 = p5 + r(s6, 1027) in
  h3_frame_enc(s6, off, 4, 1560, p6 - 1560);

// SETTINGS (0x04) decode loop (up to 16 pairs; stores first 3 in 2060..2065)
// Scratch: 1590=pos, 1591=err, 1592=count
fn h3_set_step(s:ints, i:int, end_off:int) -> ints =
  r(s, 1591) != 0 ? s :
  let pos = r(s, 1590) in
  pos >= end_off ? s :
  let s1 = q_varint_dec(s, pos, end_off - pos) in
  r(s1, 1024) != 0 ? w(s1, 1591, 21) :
  let sid = r(s1, 1025) in
  let p1 = pos + r(s1, 1027) in
  let s2 = q_varint_dec(s1, p1, end_off - p1) in
  r(s2, 1024) != 0 ? w(s2, 1591, 21) :
  let sval = r(s2, 1025) in
  let p2 = p1 + r(s2, 1027) in
  let cnt = r(s2, 1592) in
  let s3 = cnt < 3 ? w(w(s2, 2060 + cnt * 2, sid), 2061 + cnt * 2, sval) : s2 in
  w(w(s3, 1590, p2), 1592, cnt + 1);

fn h3_settings_dec(s:ints, off:int, avail:int) -> ints =
  let s1 = h3_frame_dec(s, off, avail) in
  r(s1, 2048) != 0 ? s1 :
  r(s1, 2049) != 4 ? w(s1, 2048, 21) :
  let pay_off = r(s1, 2053) in
  let pay_len = r(s1, 2050) in
  let end_off = pay_off + pay_len in
  let s2 = iterate(h3_set_step, 16, w(w(w(s1, 1590, pay_off), 1591, 0), 1592, 0), end_off) in
  r(s2, 1591) != 0 ? w(s2, 2048, 21) :
  r(s2, 1590) != end_off ? w(s2, 2048, 21) :
  w(w(s2, 2048, 0), 2055, r(s2, 1592));

// GOAWAY (0x07) & MAX_PUSH_ID (0x0d): single varint payload, exact length check
fn h3_single_id_enc(s:ints, off:int, ftype:int, id_hi:int, id_lo:int) -> ints =
  let s1 = q_varint_enc(s, 1560, id_hi, id_lo) in
  r(s1, 1024) != 0 ? w(s1, 2048, r(s1, 1024)) :
  let plen = r(s1, 1027) in
  h3_frame_enc(s1, off, ftype, 1560, plen);

fn h3_single_id_dec(s:ints, off:int, avail:int, exp_ftype:int) -> ints =
  let s1 = h3_frame_dec(s, off, avail) in
  r(s1, 2048) != 0 ? s1 :
  r(s1, 2049) != exp_ftype ? w(s1, 2048, 9) :
  let pay_off = r(s1, 2053) in
  let pay_len = r(s1, 2050) in
  let s2 = q_varint_dec(s1, pay_off, pay_len) in
  r(s2, 1024) != 0 ? w(s2, 2048, 9) :
  r(s2, 1027) != pay_len ? w(s2, 2048, 9) :
  w(w(w(s2, 2048, 0), 2056, r(s2, 1025)), 2057, r(s2, 1026));

// RFC 9114 §6.2 Unidirectional stream types: 0x00 Control, 0x02 QPACK Enc, 0x03 QPACK Dec
fn h3_unidir_type_dec(s:ints, off:int, avail:int) -> ints =
  let s1 = q_varint_dec(s, off, avail) in
  r(s1, 1024) != 0 ? w(w(s1, 2048, 22), 2059, 0) :
  let t_hi = r(s1, 1026) in
  let t_lo = r(s1, 1025) in
  let known = (t_hi == 0 && (t_lo == 0 || t_lo == 2 || t_lo == 3)) ? 1 : 0 in
  known == 0 ? w(w(w(s1, 2048, 22), 2058, t_lo), 2059, 0) :
  w(w(w(s1, 2048, 0), 2058, t_lo), 2059, 1);

// ---------------------------------------------------------------------------
// Gate Checks 1..8: RFC 9000 §16 Varint
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  // 1-byte varint: 0, 37 (0x25 RFC 9000 §A.1), 63
  let a = q_varint_dec(q_varint_enc(s, 0, 0, 37), 0, 1) in
  let ok1 = (r(a, 1024) == 0 && r(a, 0) == 37 && r(a, 1025) == 37 && r(a, 1026) == 0 && r(a, 1027) == 1) ? 1 : 0 in
  let b = q_varint_dec(q_varint_enc(a, 0, 0, 0), 0, 1) in
  let ok2 = (r(b, 1024) == 0 && r(b, 0) == 0 && r(b, 1025) == 0 && r(b, 1027) == 1) ? 1 : 0 in
  let c = q_varint_dec(q_varint_enc(b, 0, 0, 63), 0, 1) in
  let ok3 = (r(c, 1024) == 0 && r(c, 0) == 63 && r(c, 1025) == 63 && r(c, 1027) == 1) ? 1 : 0 in
  rec(c, 1, (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

fn chk_02(s:ints) -> ints =
  // 2-byte varint: 15293 -> 0x7bbd (123, 189)
  let a = q_varint_dec(q_varint_enc(s, 0, 0, 15293), 0, 2) in
  let ok1 = (r(a, 1024) == 0 && r(a, 0) == 123 && r(a, 1) == 189 && r(a, 1025) == 15293 && r(a, 1027) == 2) ? 1 : 0 in
  let b = q_varint_dec(q_varint_enc(a, 0, 0, 64), 0, 2) in
  let ok2 = (r(b, 1024) == 0 && r(b, 1025) == 64 && r(b, 1027) == 2) ? 1 : 0 in
  let c = q_varint_dec(q_varint_enc(b, 0, 0, 16383), 0, 2) in
  let ok3 = (r(c, 1024) == 0 && r(c, 1025) == 16383 && r(c, 1027) == 2) ? 1 : 0 in
  rec(c, 2, (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

fn chk_03(s:ints) -> ints =
  // 4-byte varint: 494878333 -> 0x9d7f3e7d (157, 127, 62, 125)
  let a = q_varint_dec(q_varint_enc(s, 0, 0, 494878333), 0, 4) in
  let ok1 = (r(a, 1024) == 0 && r(a, 0) == 157 && r(a, 1) == 127 && r(a, 2) == 62 && r(a, 3) == 125 &&
             r(a, 1025) == 494878333 && r(a, 1027) == 4) ? 1 : 0 in
  let b = q_varint_dec(q_varint_enc(a, 0, 0, 16384), 0, 4) in
  let ok2 = (r(b, 1024) == 0 && r(b, 1025) == 16384 && r(b, 1027) == 4) ? 1 : 0 in
  rec(b, 3, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_04(s:ints) -> ints =
  // 8-byte varint: 151288809941952652 -> 0xc2197c5eff14e88c
  // hi = 0x02197c5e = 35224670, lo = 0xff14e88c = -15406964
  let a = q_varint_dec(q_varint_enc(s, 0, 35224670, -15406964), 0, 8) in
  let ok1 = (r(a, 1024) == 0 && r(a, 0) == 194 && r(a, 1) == 25 && r(a, 2) == 124 && r(a, 3) == 94 &&
             r(a, 4) == 255 && r(a, 5) == 20 && r(a, 6) == 232 && r(a, 7) == 140 &&
             r(a, 1026) == 35224670 && r(a, 1025) == -15406964 && r(a, 1027) == 8) ? 1 : 0 in
  // Max 62-bit: hi = 0x3fffffff = 1073741823, lo = -1
  let b = q_varint_dec(q_varint_enc(a, 0, 1073741823, -1), 0, 8) in
  let ok2 = (r(b, 1024) == 0 && r(b, 1026) == 1073741823 && r(b, 1025) == -1 && r(b, 1027) == 8) ? 1 : 0 in
  rec(b, 4, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_05(s:ints) -> ints =
  // Non-canonical 2-byte encoding of 37: 0x40 0x25 -> err=2
  let s1 = w(w(s, 0, 64), 1, 37) in
  let s2 = q_varint_dec(s1, 0, 2) in
  rec(s2, 5, r(s2, 1024) == 2 ? 1 : 0);

fn chk_06(s:ints) -> ints =
  // Non-canonical 4-byte (0x80 0x00 0x00 0x01) and 8-byte (0xc0 0x00..0x01) -> err=2
  let a = q_varint_dec(w(w(w(w(s, 0, 128), 1, 0), 2, 0), 3, 1), 0, 4) in
  let e1 = r(a, 1024) in
  let b = q_varint_dec(w(zero_range(a, 0, 8), 0, 192), 0, 8) in
  let e2 = r(b, 1024) in
  rec(b, 6, (e1 == 2 && e2 == 2) ? 1 : 0);

fn chk_07(s:ints) -> ints =
  // Truncated varints: empty, 2-byte with avail=1, 4-byte with avail=3, 8-byte with avail=7
  let e1 = r(q_varint_dec(s, 0, 0), 1024) in
  let e2 = r(q_varint_dec(w(s, 0, 64), 0, 1), 1024) in
  let e3 = r(q_varint_dec(w(s, 0, 128), 0, 3), 1024) in
  let e4 = r(q_varint_dec(w(s, 0, 192), 0, 7), 1024) in
  rec(s, 7, (e1 == 1 && e2 == 1 && e3 == 1 && e4 == 1) ? 1 : 0);

fn chk_08(s:ints) -> ints =
  // Out-of-range varint encode (hi > 0x3fffffff or hi < 0)
  let e1 = r(q_varint_enc(s, 0, 1073741824, 0), 1024) in
  let e2 = r(q_varint_enc(s, 0, -1, 0), 1024) in
  rec(s, 8, (e1 == 3 && e2 == 3) ? 1 : 0);

// ---------------------------------------------------------------------------
// Gate Checks 9..14: RFC 9000 Long & Short Headers
// ---------------------------------------------------------------------------
fn chk_09(s:ints) -> ints =
  let s1 = fill_seq(fill_seq(s, 1536, 8, 16), 1560, 4, 160) in
  let s2 = q_hdr_long_enc(s1, 0, 0, 1, 1536, 8, 1560, 4) in
  let hlen = r(s2, 1034) in
  let s3 = q_hdr_long_dec(s2, 0, hlen) in
  let s4 = bytes_eq(s3, 1536, r(s3, 1038), 8, 1599) in
  let ok = (r(s4, 1024) == 0 && r(s4, 1028) == 1 && r(s4, 1030) == 0 &&
            r(s4, 1031) == 1 && r(s4, 1032) == 8 && r(s4, 1033) == 4 &&
            r(s4, 1034) == 19 && r(s4, 1599) == 1) ? 1 : 0 in
  rec(s4, 9, ok);

fn chk_10(s:ints) -> ints =
  let s1 = q_hdr_long_dec(q_hdr_long_enc(s, 0, 1, 1, 1536, 0, 1560, 0), 0, 7) in
  let t1 = r(s1, 1030) in
  let s2 = q_hdr_long_dec(q_hdr_long_enc(s1, 0, 2, 1, 1536, 0, 1560, 0), 0, 7) in
  let t2 = r(s2, 1030) in
  let s3 = q_hdr_long_dec(q_hdr_long_enc(s2, 0, 3, 1, 1536, 0, 1560, 0), 0, 7) in
  let t3 = r(s3, 1030) in
  rec(s3, 10, (t1 == 1 && t2 == 2 && t3 == 3) ? 1 : 0);

fn chk_11(s:ints) -> ints =
  // Reject DCID len > 20 (both encode and decode)
  let e1 = r(q_hdr_long_enc(s, 0, 0, 1, 1536, 21, 1560, 4), 1024) in
  let s1 = w(wr_u32be(w(s, 0, 192), 1, 1), 5, 21) in
  let e2 = r(q_hdr_long_dec(s1, 0, 40), 1024) in
  rec(s1, 11, (e1 == 5 && e2 == 5) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  // Reject SCID len > 20, bad fixed bit (0x80), and truncated long header
  let e1 = r(q_hdr_long_enc(s, 0, 0, 1, 1536, 4, 1560, 21), 1024) in
  let s1 = w(w(wr_u32be(w(s, 0, 192), 1, 1), 5, 4), 10, 21) in
  let e2 = r(q_hdr_long_dec(s1, 0, 40), 1024) in
  let e3 = r(q_hdr_long_dec(w(s1, 0, 128), 0, 40), 1024) in
  let e4 = r(q_hdr_long_dec(s1, 0, 5), 1024) in
  rec(s1, 12, (e1 == 6 && e2 == 6 && e3 == 4 && e4 == 1) ? 1 : 0);

fn chk_13(s:ints) -> ints =
  let s1 = fill_seq(s, 1536, 8, 90) in
  let s2 = q_hdr_short_enc(s1, 0, 1, 1, 4, 1536, 8) in
  let s3 = q_hdr_short_dec(s2, 0, 13, 8) in
  let s4 = bytes_eq(s3, 1536, r(s3, 1038), 8, 1599) in
  let ok = (r(s4, 1024) == 0 && r(s4, 1028) == 0 && r(s4, 1029) == 1 &&
            r(s4, 1035) == 1 && r(s4, 1036) == 1 && r(s4, 1037) == 4 &&
            r(s4, 1034) == 9 && r(s4, 1599) == 1) ? 1 : 0 in
  rec(s4, 13, ok);

fn chk_14(s:ints) -> ints =
  let e1 = r(q_hdr_short_dec(w(s, 0, 0), 0, 16, 8), 1024) in // fixed bit 0
  let e2 = r(q_hdr_short_dec(w(s, 0, 64), 0, 30, 21), 1024) in // dcid > 20
  let e3 = r(q_hdr_short_dec(w(s, 0, 67), 0, 10, 8), 1024) in // pn_len=4 needs 13 bytes
  rec(s, 14, (e1 == 4 && e2 == 5 && e3 == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// Gate Checks 15..22: RFC 9000 Frames
// ---------------------------------------------------------------------------
fn chk_15(s:ints) -> ints =
  // PADDING (5 zeros followed by PING)
  let s1 = w(zero_range(s, 0, 5), 5, 1) in
  let s2 = q_frame_padding_dec(s1, 0, 6) in
  let ok1 = (r(s2, 1024) == 0 && r(s2, 1040) == 0 && r(s2, 1044) == 5) ? 1 : 0 in
  let s3 = q_frame_ping_dec(q_frame_ping_enc(s2, 10), 10, 1) in
  let ok2 = (r(s3, 1024) == 0 && r(s3, 1040) == 1 && r(s3, 1041) == 1) ? 1 : 0 in
  rec(s3, 15, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  // ACK largest=100, delay=25, first_range=5
  let s1 = q_frame_ack_enc(s, 0, 100, 25, 5) in
  let flen = r(s1, 1041) in
  let s2 = q_frame_ack_dec(s1, 0, flen) in
  let ok = (r(s2, 1024) == 0 && r(s2, 1040) == 2 && r(s2, 1042) == 100 &&
            r(s2, 1043) == 25 && r(s2, 1044) == 0 && r(s2, 1045) == 5) ? 1 : 0 in
  rec(s2, 16, ok);

fn chk_17(s:ints) -> ints =
  // CRYPTO off=0, len=16
  let s1 = fill_seq(s, 1536, 16, 65) in
  let s2 = q_frame_crypto_enc(s1, 0, 0, 1536, 16) in
  let flen = r(s2, 1041) in
  let s3 = q_frame_crypto_dec(s2, 0, flen) in
  let s4 = bytes_eq(s3, 1536, r(s3, 1046), 16, 1599) in
  let ok = (r(s4, 1024) == 0 && r(s4, 1040) == 6 && r(s4, 1042) == 0 &&
            r(s4, 1044) == 16 && r(s4, 1599) == 1) ? 1 : 0 in
  rec(s4, 17, ok);

fn chk_18(s:ints) -> ints =
  // STREAM flags=OFF|LEN|FIN (7), sid=4, offset=10, len=8
  let s1 = fill_seq(s, 1536, 8, 120) in
  let s2 = q_frame_stream_enc(s1, 0, 7, 4, 10, 1536, 8) in
  let flen = r(s2, 1041) in
  let s3 = q_frame_stream_dec(s2, 0, flen) in
  let s4 = bytes_eq(s3, 1536, r(s3, 1046), 8, 1599) in
  let ok = (r(s4, 1024) == 0 && r(s4, 1040) == 15 && r(s4, 1042) == 4 &&
            r(s4, 1043) == 10 && r(s4, 1044) == 8 && r(s4, 1045) == 1 &&
            r(s4, 1599) == 1) ? 1 : 0 in
  rec(s4, 18, ok);

fn chk_19(s:ints) -> ints =
  // MAX_DATA 62-bit: hi=1, lo=1048576
  let s1 = q_frame_max_data_enc(s, 0, 1, 1048576) in
  let flen = r(s1, 1041) in
  let s2 = q_frame_max_data_dec(s1, 0, flen) in
  let ok = (r(s2, 1024) == 0 && r(s2, 1040) == 16 && r(s2, 1042) == 1048576 && r(s2, 1043) == 1) ? 1 : 0 in
  rec(s2, 19, ok);

fn chk_20(s:ints) -> ints =
  // CONNECTION_CLOSE transport (0x1c) and application (0x1d)
  let s1 = fill_seq(s, 1536, 6, 80) in
  let s2 = q_frame_close_enc(s1, 0, 0, 10, 6, 1536, 6) in
  let flen1 = r(s2, 1041) in
  let s3 = q_frame_close_dec(s2, 0, flen1) in
  let ok1 = (r(s3, 1024) == 0 && r(s3, 1040) == 28 && r(s3, 1042) == 10 &&
             r(s3, 1043) == 6 && r(s3, 1044) == 6 && r(s3, 1045) == 0) ? 1 : 0 in
  let s4 = q_frame_close_enc(s3, 64, 1, 256, 0, 1536, 4) in
  let flen2 = r(s4, 1041) in
  let s5 = q_frame_close_dec(s4, 64, flen2) in
  let ok2 = (r(s5, 1024) == 0 && r(s5, 1040) == 29 && r(s5, 1042) == 256 &&
             r(s5, 1044) == 4 && r(s5, 1045) == 1) ? 1 : 0 in
  rec(s5, 20, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_21(s:ints) -> ints =
  // Negative: truncated ACK, oversize CRYPTO, truncated STREAM
  let e1 = r(q_frame_ack_dec(q_frame_ack_enc(s, 0, 100, 25, 5), 0, 3), 1024) in
  let s1 = w(w(w(s, 0, 6), 1, 0), 2, 50) in // CRYPTO off=0, len=50 with avail=10
  let e2 = r(q_frame_crypto_dec(s1, 0, 10), 1024) in
  let s2 = w(w(w(s1, 0, 15), 1, 4), 2, 10) in // STREAM truncated
  let e3 = r(q_frame_stream_dec(s2, 0, 3), 1024) in
  rec(s2, 21, (e1 == 1 && e2 == 9 && e3 == 1) ? 1 : 0);

fn chk_22(s:ints) -> ints =
  // Negative: oversize CONNECTION_CLOSE reason (300 > 256), unknown frame type 0x1f
  let e1 = r(q_frame_close_enc(s, 0, 1, 1, 0, 1536, 300), 1024) in
  let e2 = r(q_frame_dispatch(w(s, 0, 31), 0, 4), 1024) in
  rec(s, 22, (e1 == 9 && e2 == 8) ? 1 : 0);

// ---------------------------------------------------------------------------
// Gate Checks 23..32: RFC 9114 HTTP/3 Framing & Unidir Stream Types
// ---------------------------------------------------------------------------
fn chk_23(s:ints) -> ints =
  // DATA (0x00) frame roundtrip
  let s1 = fill_seq(s, 1536, 12, 48) in
  let s2 = h3_frame_enc(s1, 3072, 0, 1536, 12) in
  let clen = r(s2, 2054) in
  let s3 = h3_frame_dec(s2, 3072, clen) in
  let s4 = bytes_eq(s3, 1536, r(s3, 2053), 12, 1599) in
  let ok = (r(s4, 2048) == 0 && r(s4, 2049) == 0 && r(s4, 2050) == 12 && r(s4, 1599) == 1) ? 1 : 0 in
  rec(s4, 23, ok);

fn chk_24(s:ints) -> ints =
  // HEADERS (0x01) frame roundtrip
  let s1 = fill_seq(s, 1536, 20, 100) in
  let s2 = h3_frame_enc(s1, 3072, 1, 1536, 20) in
  let clen = r(s2, 2054) in
  let s3 = h3_frame_dec(s2, 3072, clen) in
  let s4 = bytes_eq(s3, 1536, r(s3, 2053), 20, 1599) in
  let ok = (r(s4, 2048) == 0 && r(s4, 2049) == 1 && r(s4, 2050) == 20 && r(s4, 1599) == 1) ? 1 : 0 in
  rec(s4, 24, ok);

fn chk_25(s:ints) -> ints =
  // SETTINGS (0x04) frame roundtrip: (0x01, 4096), (0x06, 16384), (0x07, 100)
  let s1 = h3_settings_enc3(s, 3072, 1, 4096, 6, 16384, 7, 100) in
  let clen = r(s1, 2054) in
  let s2 = h3_settings_dec(s1, 3072, clen) in
  let ok = (r(s2, 2048) == 0 && r(s2, 2049) == 4 && r(s2, 2055) == 3 &&
            r(s2, 2060) == 1 && r(s2, 2061) == 4096 &&
            r(s2, 2062) == 6 && r(s2, 2063) == 16384 &&
            r(s2, 2064) == 7 && r(s2, 2065) == 100) ? 1 : 0 in
  rec(s2, 25, ok);

fn chk_26(s:ints) -> ints =
  // GOAWAY (0x07) frame roundtrip (stream_id = 4)
  let s1 = h3_single_id_enc(s, 3072, 7, 0, 4) in
  let clen = r(s1, 2054) in
  let s2 = h3_single_id_dec(s1, 3072, clen, 7) in
  let ok = (r(s2, 2048) == 0 && r(s2, 2049) == 7 && r(s2, 2056) == 4 && r(s2, 2057) == 0) ? 1 : 0 in
  rec(s2, 26, ok);

fn chk_27(s:ints) -> ints =
  // MAX_PUSH_ID (0x0d) frame roundtrip (push_id = 12)
  let s1 = h3_single_id_enc(s, 3072, 13, 0, 12) in
  let clen = r(s1, 2054) in
  let s2 = h3_single_id_dec(s1, 3072, clen, 13) in
  let ok = (r(s2, 2048) == 0 && r(s2, 2049) == 13 && r(s2, 2056) == 12 && r(s2, 2057) == 0) ? 1 : 0 in
  rec(s2, 27, ok);

fn chk_28(s:ints) -> ints =
  // Reject reserved HTTP/2 frame types 0x02, 0x03, 0x05, 0x06 (err=20)
  let e2 = r(h3_frame_dec(w(w(s, 3072, 2), 3073, 0), 3072, 2), 2048) in
  let e3 = r(h3_frame_dec(w(w(s, 3072, 3), 3073, 0), 3072, 2), 2048) in
  let e5 = r(h3_frame_dec(w(w(s, 3072, 5), 3073, 0), 3072, 2), 2048) in
  let e6 = r(h3_frame_dec(w(w(s, 3072, 6), 3073, 0), 3072, 2), 2048) in
  let ee = r(h3_frame_enc(s, 3072, 2, 1536, 0), 2048) in
  rec(s, 28, (e2 == 20 && e3 == 20 && e5 == 20 && e6 == 20 && ee == 20) ? 1 : 0);

fn chk_29(s:ints) -> ints =
  // Reject truncated H3 frame header and oversize payload length (>1024 or >avail)
  let e1 = r(h3_frame_dec(w(s, 3072, 0), 3072, 1), 2048) in
  let s1 = q_varint_enc(w(s, 3072, 0), 3073, 0, 2000) in
  let e2 = r(h3_frame_dec(s1, 3072, 16), 2048) in
  let s2 = w(w(s1, 3072, 1), 3073, 20) in
  let e3 = r(h3_frame_dec(s2, 3072, 10), 2048) in
  rec(s2, 29, (e1 == 1 && e2 == 9 && e3 == 9) ? 1 : 0);

fn chk_30(s:ints) -> ints =
  // Malformed SETTINGS (odd/truncated value) & GOAWAY trailing byte
  let s1 = w(w(w(s, 3072, 4), 3073, 1), 3074, 1) in // SETTINGS len=1 (missing val)
  let e1 = r(h3_settings_dec(s1, 3072, 3), 2048) in
  let s2 = w(w(w(w(s1, 3072, 7), 3073, 2), 3074, 4), 3075, 0) in // GOAWAY trailing byte
  let e2 = r(h3_single_id_dec(s2, 3072, 4, 7), 2048) in
  rec(s2, 30, (e1 == 21 && e2 == 9) ? 1 : 0);

fn chk_31(s:ints) -> ints =
  // Unidirectional stream types: 0x00 Control, 0x02 QPACK Enc, 0x03 QPACK Dec
  let a = h3_unidir_type_dec(w(s, 3072, 0), 3072, 1) in
  let ok0 = (r(a, 2048) == 0 && r(a, 2058) == 0 && r(a, 2059) == 1) ? 1 : 0 in
  let b = h3_unidir_type_dec(w(a, 3072, 2), 3072, 1) in
  let ok2 = (r(b, 2048) == 0 && r(b, 2058) == 2 && r(b, 2059) == 1) ? 1 : 0 in
  let c = h3_unidir_type_dec(w(b, 3072, 3), 3072, 1) in
  let ok3 = (r(c, 2048) == 0 && r(c, 2058) == 3 && r(c, 2059) == 1) ? 1 : 0 in
  rec(c, 31, (ok0 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

fn chk_32(s:ints) -> ints =
  // Reject unknown (0x01 push unused/filtered, 0x04 unknown) and empty unidir stream type
  let e1 = r(h3_unidir_type_dec(w(s, 3072, 1), 3072, 1), 2048) in
  let e2 = r(h3_unidir_type_dec(w(s, 3072, 4), 3072, 1), 2048) in
  let e3 = r(h3_unidir_type_dec(s, 3072, 0), 2048) in
  rec(s, 32, (e1 == 22 && e2 == 22 && e3 == 22) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_varint(s:ints) -> ints =
  chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))));

fn run_quic(s:ints) -> ints =
  chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(s))))))))))))));

fn run_h3(s:ints) -> ints =
  chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(s))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 8, w(s, 1599, 0), 7944, 1599) in
  let s2 = iterate(sum_range_step, 14, w(s1, 1598, 0), 7952, 1598) in
  let s3 = iterate(sum_range_step, 10, w(s2, 1597, 0), 7966, 1597) in
  let v_ok = r(s3, 1599) == 8 ? 1 : 0 in
  let q_ok = r(s3, 1598) == 14 ? 1 : 0 in
  let h_ok = r(s3, 1597) == 10 ? 1 : 0 in
  let passed = r(s3, 7937) in
  let total = r(s3, 7938) in
  let ok = (passed == 32 && total == 32 && v_ok == 1 && q_ok == 1 && h_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s3, 7936, ok), 7940, v_ok), 7941, q_ok), 7942, h_ok), 7943, 1364543795);

fn main(s:ints) -> ints =
  finish(run_h3(run_quic(run_varint(zero_range(s, 7936, 48)))));
