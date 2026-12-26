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

// === QPACK (RFC 9204) & H3 Client SM (RFC 9114), slots remapped +4096 ===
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
    ? w(w(s, 5120, 2), 5122, 0)
    : let max_p = pmask(prefix_bits) in
      val < max_p
        ? w(w(w(s, off, (flag_bits & (255 - max_p)) | val), 5120, 0), 5122, 1)
        : let s1 = w(s, off, (flag_bits & (255 - max_p)) | max_p) in
          let s2 = w(w(w(s1, 5376, val - max_p), 5377, off + 1), 5378, 0) in
          let s3 = iterate(qpack_int_enc_step, 6, s2, 5376, 5377, 5378) in
          r(s3, 5378) == 1
            ? w(w(s3, 5120, 0), 5122, r(s3, 5377) - off)
            : w(w(s3, 5120, 2), 5122, 0);

fn qpack_int_dec_step(s:ints, i:int, limit:int, acc_slot:int, shift_slot:int) -> ints =
  r(s, 5382) != 0 ? s :
  let cur = r(s, 5381) in
  cur >= limit ? w(w(s, 5382, 1), 5120, 1) :
  let shift = r(s, shift_slot) in
  let b = r(s, cur) & 255 in
  let low = b & 127 in
  (shift > 28 || (shift == 28 && low > 7)) ? w(w(s, 5382, 1), 5120, 2) :
  let safe_sh = (shift < 0 || shift > 28) ? 0 : shift in
  let add_v = (shift == 28 && low > 7) ? 0 : (low << safe_sh) in
  let acc = r(s, acc_slot) + add_v in
  let cont = (b & 128) != 0 ? 1 : 0 in
  let s1 = w(w(w(s, acc_slot, acc), shift_slot, shift + 7), 5381, cur + 1) in
  cont == 0 ? w(w(s1, 5382, 2), 5120, 0) : s1;

fn qpack_int_dec(s:ints, off:int, limit:int, prefix_bits:int) -> ints =
  (prefix_bits < 1) || (prefix_bits > 8)
    ? w(w(w(s, 5120, 2), 5121, 0), 5122, 0)
    : off >= limit
      ? w(w(w(s, 5120, 1), 5121, 0), 5122, 0)
      : let max_p = pmask(prefix_bits) in
        let b0 = r(s, off) & 255 in
        let v0 = b0 & max_p in
        v0 < max_p
          ? w(w(w(s, 5120, 0), 5121, v0), 5122, 1)
          : let s1 = w(w(w(w(s, 5379, max_p), 5380, 0), 5381, off + 1), 5382, 0) in
            let s2 = iterate(qpack_int_dec_step, 5, s1, limit, 5379, 5380) in
            let st = r(s2, 5382) in
            st == 2
              ? w(w(w(s2, 5120, 0), 5121, r(s2, 5379)), 5122, r(s2, 5381) - off)
              : st == 1
                ? w(w(s2, 5121, 0), 5122, 0)
                : w(w(w(s2, 5120, 2), 5121, 0), 5122, 0);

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
  w(w(w(w(w(s, 5120, 0), 5128, ndst), 5129, nlen), 5130, vdst), 5131, vlen);

fn qpack_static_lookup(s:ints, idx:int, ndst:int, vdst:int) -> ints =
  (idx < 0) || (idx >= 99) ? w(w(w(s, 5120, 3), 5129, 0), 5131, 0) :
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
  w(w(w(s, 5120, 3), 5129, 0), 5131, 0);

