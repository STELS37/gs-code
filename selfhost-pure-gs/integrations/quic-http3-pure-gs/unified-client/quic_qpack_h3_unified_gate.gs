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
  r(s1, 5120) != 0 ? s1 :
  let c1 = r(s1, 5122) in
  let flags = (sign & 1) << 7 in
  let s2 = qpack_int_enc(s1, off + c1, 7, flags, delta_base) in
  r(s2, 5120) != 0 ? s2 :
  w(s2, 5122, c1 + r(s2, 5122));

fn qpack_dec_prefix(s:ints, off:int, limit:int, dyn_enabled:int) -> ints =
  let s1 = qpack_int_dec(s, off, limit, 8) in
  r(s1, 5120) != 0 ? s1 :
  let ric = r(s1, 5121) in
  let c1 = r(s1, 5122) in
  let cur = off + c1 in
  cur >= limit ? w(s1, 5120, 1) :
  let sign = (r(s1, cur) & 128) != 0 ? 1 : 0 in
  let s2 = qpack_int_dec(s1, cur, limit, 7) in
  r(s2, 5120) != 0 ? s2 :
  let db = r(s2, 5121) in
  let c2 = r(s2, 5122) in
  let s3 = w(w(w(w(s2, 5123, ric), 5124, sign), 5125, db), 5122, c1 + c2) in
  dyn_enabled == 0
    ? (ric != 0
        ? w(s3, 5120, 4)
        : (sign != 0) || (db != 0)
            ? w(s3, 5120, 5)
            : w(w(s3, 5126, 0), 5120, 0))
    : (sign == 0
        ? w(w(s3, 5126, ric + db), 5120, 0)
        : (db >= ric
            ? w(s3, 5120, 5)
            : w(w(s3, 5126, ric - db - 1), 5120, 0)));

fn qpack_enc_indexed_static(s:ints, off:int, idx:int) -> ints =
  (idx < 0) || (idx >= 99) ? w(w(s, 5120, 3), 5122, 0) :
  qpack_int_enc(s, off, 6, 192, idx);

fn qpack_enc_lit_name_ref_static(s:ints, off:int, idx:int, val_off:int, val_len:int) -> ints =
  (idx < 0) || (idx >= 99) ? w(w(s, 5120, 3), 5122, 0) :
  let s1 = qpack_int_enc(s, off, 4, 80, idx) in
  r(s1, 5120) != 0 ? s1 :
  let c1 = r(s1, 5122) in
  let s2 = qpack_int_enc(s1, off + c1, 7, 0, val_len) in
  r(s2, 5120) != 0 ? s2 :
  let c2 = r(s2, 5122) in
  let s3 = copy_bytes(s2, val_off, off + c1 + c2, val_len) in
  w(w(s3, 5120, 0), 5122, c1 + c2 + val_len);

fn qpack_enc_lit_no_name_ref(s:ints, off:int, name_off:int, name_len:int, val_off:int, val_len:int) -> ints =
  let s1 = qpack_int_enc(s, off, 3, 32, name_len) in
  r(s1, 5120) != 0 ? s1 :
  let c1 = r(s1, 5122) in
  let s2 = copy_bytes(s1, name_off, off + c1, name_len) in
  let cur = off + c1 + name_len in
  let s3 = qpack_int_enc(s2, cur, 7, 0, val_len) in
  r(s3, 5120) != 0 ? s3 :
  let c2 = r(s3, 5122) in
  let s4 = copy_bytes(s3, val_off, cur + c2, val_len) in
  w(w(s4, 5120, 0), 5122, c1 + name_len + c2 + val_len);

fn parse_dec_digit(s:ints, off:int, idx:int, len:int) -> ints =
  idx >= len ? s :
  r(s, 5387) != 0 ? s :
  let ch = r(s, off + idx) & 255 in
  (ch < 48) || (ch > 57) ? w(s, 5387, 1) :
  w(s, 5386, r(s, 5386) * 10 + (ch - 48));

fn parse_dec_u32(s:ints, off:int, len:int) -> ints =
  (len <= 0 || len > 5) ? w(w(s, 5386, 0), 5387, 1) :
  let s0 = w(w(s, 5386, 0), 5387, 0) in
  parse_dec_digit(parse_dec_digit(parse_dec_digit(parse_dec_digit(parse_dec_digit(s0, off, 0, len), off, 1, len), off, 2, len), off, 3, len), off, 4, len);

fn qpack_dec_idx_static(s:ints, off:int, limit:int, ndst:int, vdst:int, b0:int, dyn_enabled:int) -> ints =
  ((b0 & 64) == 0 && dyn_enabled == 0) ? w(s, 5120, 6) :
  let s1 = qpack_int_dec(s, off, limit, 6) in
  r(s1, 5120) != 0 ? s1 :
  let idx = r(s1, 5121) in
  let cons = r(s1, 5122) in
  let s2 = qpack_static_lookup(s1, idx, ndst, vdst) in
  r(s2, 5120) != 0 ? s2 :
  w(w(w(s2, 5122, cons), 5127, 1), 5133, idx);

fn qpack_dec_lit_ref_static(s:ints, off:int, limit:int, ndst:int, vdst:int, b0:int, dyn_enabled:int) -> ints =
  ((b0 & 16) == 0 && dyn_enabled == 0) ? w(s, 5120, 6) :
  let s1 = qpack_int_dec(s, off, limit, 4) in
  r(s1, 5120) != 0 ? s1 :
  let idx = r(s1, 5121) in
  let c1 = r(s1, 5122) in
  let s2 = qpack_static_lookup(s1, idx, ndst, vdst) in
  r(s2, 5120) != 0 ? s2 :
  let nlen = r(s2, 5129) in
  let cur = off + c1 in
  cur >= limit ? w(s2, 5120, 1) :
  (r(s2, cur) & 128) != 0 ? w(s2, 5120, 7) :
  let s3 = qpack_int_dec(s2, cur, limit, 7) in
  r(s3, 5120) != 0 ? s3 :
  let vlen = r(s3, 5121) in
  let c2 = r(s3, 5122) in
  cur + c2 + vlen > limit ? w(s3, 5120, 1) :
  let s4 = copy_bytes(s3, cur + c2, vdst, vlen) in
  w(w(w(w(w(w(w(w(s4, 5120, 0), 5122, c1 + c2 + vlen), 5127, 2), 5128, ndst), 5129, nlen), 5130, vdst), 5131, vlen), 5133, idx);

fn qpack_dec_lit_no_ref(s:ints, off:int, limit:int, ndst:int, vdst:int, b0:int) -> ints =
  (b0 & 8) != 0 ? w(s, 5120, 7) :
  let s1 = qpack_int_dec(s, off, limit, 3) in
  r(s1, 5120) != 0 ? s1 :
  let nlen = r(s1, 5121) in
  let c1 = r(s1, 5122) in
  off + c1 + nlen >= limit ? w(s1, 5120, 1) :
  let s2 = copy_bytes(s1, off + c1, ndst, nlen) in
  let cur = off + c1 + nlen in
  (r(s2, cur) & 128) != 0 ? w(s2, 5120, 7) :
  let s3 = qpack_int_dec(s2, cur, limit, 7) in
  r(s3, 5120) != 0 ? s3 :
  let vlen = r(s3, 5121) in
  let c2 = r(s3, 5122) in
  cur + c2 + vlen > limit ? w(s3, 5120, 1) :
  let s4 = copy_bytes(s3, cur + c2, vdst, vlen) in
  w(w(w(w(w(w(w(s4, 5120, 0), 5122, c1 + nlen + c2 + vlen), 5127, 3), 5128, ndst), 5129, nlen), 5130, vdst), 5131, vlen);

fn qpack_dec_field_line(s:ints, off:int, limit:int, ndst:int, vdst:int, dyn_enabled:int) -> ints =
  off >= limit ? w(s, 5120, 1) :
  let b0 = r(s, off) & 255 in
  (b0 & 128) != 0 ? qpack_dec_idx_static(s, off, limit, ndst, vdst, b0, dyn_enabled) :
  (b0 & 64) != 0  ? qpack_dec_lit_ref_static(s, off, limit, ndst, vdst, b0, dyn_enabled) :
  (b0 & 32) != 0  ? qpack_dec_lit_no_ref(s, off, limit, ndst, vdst, b0) :
  w(s, 5120, 6);

fn qpack_dec_section_body(s:ints, cur:int, lim:int, dyn_enabled:int) -> ints =
  let s1 = qpack_dec_field_line(s, cur, lim, 4608, 4656, dyn_enabled) in
  r(s1, 5120) != 0 ? w(s1, 5391, 2) :
  let cons = r(s1, 5122) in
  let kind = r(s1, 5127) in
  let idx = r(s1, 5133) in
  let vlen = r(s1, 5131) in
  let s2 = w(w(s1, 5135, cur + cons), 5132, r(s1, 5132) + 1) in
  let st_num = kind == 1 ? qpack_static_status_num(idx) : -1 in
  let s3 = st_num >= 0 ? w(s2, 5136, st_num) : s2 in
  let s4 = (kind == 1 && idx == 46) ? w(s3, 5139, 1) : s3 in
  (kind == 2 && idx == 4)
    ? (let s5 = parse_dec_u32(s4, 4656, vlen) in
       r(s5, 5387) != 0 ? w(w(s5, 5120, 12), 5391, 2) :
       w(w(s5, 5137, 1), 5138, r(s5, 5386)))
    : ((kind == 1 && idx == 4) ? w(w(s4, 5137, 1), 5138, 0) : s4);

fn qpack_dec_section_step(s:ints, i:int, limit_slot:int, dyn_enabled:int) -> ints =
  r(s, 5391) != 0 ? s :
  r(s, 5135) >= r(s, limit_slot) ? w(s, 5391, 1) :
  qpack_dec_section_body(s, r(s, 5135), r(s, limit_slot), dyn_enabled);

fn qpack_dec_section(s:ints, off:int, limit:int, dyn_enabled:int) -> ints =
  let s0 = w(w(w(w(w(w(s, 5132, 0), 5136, 0), 5137, 0), 5138, 0), 5139, 0), 5393, limit) in
  let s1 = qpack_dec_prefix(s0, off, r(s0, 5393), dyn_enabled) in
  r(s1, 5120) != 0 ? s1 :
  let cur = off + r(s1, 5122) in
  let s2 = w(w(s1, 5135, cur), 5391, 0) in
  let s3 = iterate(qpack_dec_section_step, 16, s2, 5393, dyn_enabled) in
  r(s3, 5391) == 2 ? s3 :
  r(s3, 5135) == r(s3, 5393) ? w(s3, 5120, 0) : w(s3, 5120, 1);

// ---------------------------------------------------------------------------
// Part 3: RFC 9114 HTTP/3 Client State Machine
// ---------------------------------------------------------------------------
fn h3_sm_init(s:ints, max_frame_len:int) -> ints =
  w(zero_range(s, 6144, 32), 6158, max_frame_len);

fn h3_is_reserved_h2_frame(ftype:int) -> int =
  (ftype == 2) || (ftype == 3) || (ftype == 5) || (ftype == 6) ? 1 : 0;

fn h3_sm_send_control_settings(s:ints) -> ints =
  r(s, 6144) != 0 ? w(s, 6145, 16) :
  w(w(w(w(s, 6144, 1), 6145, 0), 6146, 1), 6159, r(s, 6159) + 1);

fn h3_sm_recv_peer_settings(s:ints) -> ints =
  w(w(w(s, 6145, 0), 6147, 1), 6159, r(s, 6159) + 1);

fn h3_sm_recv_goaway(s:ints, goaway_id:int) -> ints =
  (goaway_id < 0) || ((goaway_id & 3) != 0)
    ? w(s, 6145, 11)
    : w(w(w(w(s, 6145, 0), 6148, 1), 6149, goaway_id), 6159, r(s, 6159) + 1);

fn h3_sm_send_headers(s:ints, stream_id:int, frame_len:int, fin:int) -> ints =
  r(s, 6146) == 0 ? w(s, 6145, 8) :
  (stream_id < 0) || ((stream_id & 3) != 0) ? w(s, 6145, 15) :
  frame_len > r(s, 6158) ? w(s, 6145, 13) :
  (r(s, 6148) == 1 && stream_id >= r(s, 6149)) ? w(s, 6145, 10) :
  (r(s, 6144) != 1 && r(s, 6144) != 5) ? w(s, 6145, 16) :
  let s1 = w(w(w(w(w(s, 6144, 2), 6145, 0), 6150, stream_id), 6151, fin & 1), 6159, r(s, 6159) + 1) in
  w(w(w(w(w(s1, 6152, 0), 6153, 0), 6154, 0), 6155, 0), 6156, 0);

fn h3_sm_send_data(s:ints, frame_len:int, fin:int) -> ints =
  r(s, 6144) != 2 ? w(s, 6145, 9) :
  frame_len > r(s, 6158) ? w(s, 6145, 13) :
  w(w(w(s, 6145, 0), 6151, r(s, 6151) | (fin & 1)), 6159, r(s, 6159) + 1);

fn h3_sm_recv_frame_type(s:ints, ftype:int, frame_len:int) -> ints =
  h3_is_reserved_h2_frame(ftype) == 1 ? w(s, 6145, 14) :
  frame_len > r(s, 6158) ? w(s, 6145, 13) :
  w(s, 6145, 0);

fn h3_sm_recv_headers(s:ints, frame_len:int, status:int, cl_present:int, cl_val:int, fin:int) -> ints =
  frame_len > r(s, 6158) ? w(s, 6145, 13) :
  r(s, 6144) != 2 ? w(s, 6145, 9) :
  (status < 100 || status > 4695) ? w(s, 6145, 3) :
  let s1 = w(w(w(w(w(s, 6145, 0), 6152, 1), 6153, status), 6154, cl_present & 1), 6155, cl_val) in
  let s2 = w(w(s1, 6157, fin & 1), 6159, r(s1, 6159) + 1) in
  (fin & 1) == 1
    ? (((cl_present & 1) == 1 && cl_val != 0) ? w(s2, 6145, 12) : w(s2, 6144, 5))
    : w(s2, 6144, 3);

fn h3_sm_recv_data(s:ints, frame_len:int, fin:int) -> ints =
  frame_len > r(s, 6158) ? w(s, 6145, 13) :
  (r(s, 6144) != 3 && r(s, 6144) != 4) ? w(s, 6145, 9) :
  let new_bytes = r(s, 6156) + frame_len in
  let cl_p = r(s, 6154) in
  let cl_v = r(s, 6155) in
  (cl_p == 1 && new_bytes > cl_v) ? w(s, 6145, 12) :
  let s1 = w(w(w(s, 6145, 0), 6156, new_bytes), 6159, r(s, 6159) + 1) in
  (fin & 1) == 1
    ? ((cl_p == 1 && new_bytes != cl_v) ? w(s1, 6145, 12) : w(w(s1, 6157, 1), 6144, 5))
    : w(s1, 6144, 4);

// ---------------------------------------------------------------------------
// Test helper
// ---------------------------------------------------------------------------

// === Effect/Seccomp Planner (4f712df7 lattice) ===
// Pure-GS Unified 4f712df7 Effect -> seccomp-BPF Planner (C-FREEZE: zero C).
// Synced with std/proc.gs, std/os-fs.gs, std/tcp_hdr.gs, gs_driver_p3.c, effect_isolation_matrix.gs:
//   EF_TIME=8, EF_FS_RO=16, EF_FS_RW=32, EF_NET_TCP=64, EF_MEM=128, EF_PROC=256 (valid subset of 504).
// Error codes:
//   -101: undeclared syscall requested
//   -102: openat(257) missing O_NOFOLLOW (0x20000) or fs_ro flag violation (mask 0x20643 / 132675)
//   -103: unknown effect bit outside {8,16,32,64,128,256} (valid mask subset of 504)
//   -104: pipe2(293) flag violation outside 0x80800 (526336 = O_CLOEXEC | O_NONBLOCK)
//   -105: socket(41) non-SOCK_STREAM type when flags != 0

fn eff_has(mask: int, bit: int) -> int =
  ((mask & bit) != 0) ? 1 : 0;

fn eff_allowed(mask: int, nr: int) -> int =
  (nr == 60 || nr == 231 || nr == 0 || nr == 1 || nr == 9) ? 1 :
  (nr == 228 ? eff_has(mask, 8) :
  ((nr == 3 || nr == 257) ? (((mask & 48) != 0) ? 1 : 0) :
  ((nr == 41 || nr == 232) ? eff_has(mask, 64) :
  (nr == 11 ? eff_has(mask, 128) :
  ((nr == 58 || nr == 59 || nr == 61 || nr == 293) ? eff_has(mask, 256) : 0)))));

fn eff_bpf_insns_4f712df7(mask: int) -> int =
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

fn eff_openat_bad(mask: int, flags: int) -> int =
  let ro_only = ((mask & 16) != 0 && (mask & 32) == 0) ? 1 : 0 in
  ((flags & 131072) == 0) ? 1 :
  ((ro_only == 1 && (flags & 132675) != 131072) ? 1 : 0);

fn effect_seccomp_plan(effect_mask: int, req_nr: int, openat_flags: int) -> int =
  (effect_mask < 0 || effect_mask > 504 || (effect_mask & 7) != 0) ? -103 :
  ((req_nr >= 0 && eff_allowed(effect_mask, req_nr) == 0) ? -101 :
  ((req_nr == 257 && eff_openat_bad(effect_mask, openat_flags) == 1) ? -102 :
  ((req_nr == 293 && (openat_flags & (0 - 526337)) != 0) ? -104 :
  ((req_nr == 41 && openat_flags != 0 && (openat_flags % 256) != 1) ? -105 :
  eff_bpf_insns_4f712df7(effect_mask)))));


// ---------------------------------------------------------------------------
// Unified E2E + Fail-Closed Negative + Effect/Seccomp Gate Checks (1..32)
// Disjoint region map:
//   QUIC wire:   0..1023      | QUIC parsed: 1024..1055 | QUIC scratch: 1536..1791
//   H3 parsed:   2048..2079   | H3 wire:     3072..4095
//   QPACK wire:  4096..4607   | QPACK str:   4608..4863 | QPACK parsed: 5120..5151
//   QPACK loop:  5376..5631   | H3 SM state: 6144..6175
//   E2E staging: 7168..7423
//   Summary:     7936..7943   | Flags 1..32: 7944..7975
// ---------------------------------------------------------------------------

fn u_put_host(s:ints, o:int) -> ints =
  ws_5(ws_5(s, o, 101, 120, 97, 109, 112), o + 5, 108, 101, 46, 99, 111); // "example.co"

fn u_put_13(s:ints, o:int) -> ints =
  ws_5(ws_5(ws_3(s, o, 123, 34, 111), o + 3, 107, 34, 58, 116, 114), o + 8, 117, 101, 125, 10, 33); // {"ok":true}\n!

fn u_put_9(s:ints, o:int) -> ints =
  ws_5(ws_4(s, o, 123, 34, 97, 34), o + 4, 58, 49, 125, 10, 33); // {"a":1}\n!

// Checks 1..14: E2E Positive Flow
fn chk_01(s:ints) -> ints =
  let s1 = q_varint_enc(s, 0, 0, 37) in
  let ok1 = r(s1, 1024) == 0 && r(s1, 1027) == 1 && (r(s1, 0) & 255) == 37 ? 1 : 0 in
  let s2 = q_varint_dec(s1, 0, 1) in
  let ok2 = r(s2, 1024) == 0 && r(s2, 1026) == 0 && r(s2, 1025) == 37 ? 1 : 0 in
  let s3 = q_varint_enc(s2, 16, 35516244, 1595205772) in // 0x02197c5eff14e88c
  let s4 = q_varint_dec(s3, 16, 8) in
  let ok3 = r(s4, 1024) == 0 && r(s4, 1027) == 8 && r(s4, 1026) == 35516244 && r(s4, 1025) == 1595205772 ? 1 : 0 in
  rec(s4, 1, (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

fn chk_02(s:ints) -> ints =
  let s0 = fill_seq(fill_seq(s, 1536, 8, 17), 1552, 4, 161) in
  let s1 = q_hdr_long_enc(s0, 0, 0, 1, 1536, 8, 1552, 4) in
  let hlen = r(s1, 1034) in
  let s2 = q_hdr_long_dec(s1, 0, hlen) in
  let ok = r(s2, 1024) == 0 && r(s2, 1028) == 1 && r(s2, 1030) == 0 && r(s2, 1031) == 1 && r(s2, 1032) == 8 && r(s2, 1033) == 4 && r(s2, 1034) == hlen ? 1 : 0 in
  rec(s2, 2, ok);

fn chk_03(s:ints) -> ints =
  let s0 = fill_seq(s, 1536, 8, 33) in
  let s1 = q_hdr_short_enc(s0, 0, 1, 1, 2, 1536, 8) in
  let hlen = r(s1, 1034) in
  let s2 = q_hdr_short_dec(s1, 0, hlen + 2, 8) in
  let ok = r(s2, 1024) == 0 && r(s2, 1028) == 0 && r(s2, 1035) == 1 && r(s2, 1036) == 1 && r(s2, 1037) == 2 && r(s2, 1032) == 8 ? 1 : 0 in
  rec(s2, 3, ok);

fn chk_04(s:ints) -> ints =
  let s1 = h3_settings_enc3(s, 3073, 1, 4096, 6, 8192, 7, 0) in
  let set_len = r(s1, 2054) in
  let s2 = w(s1, 3072, 0) in // unidir control stream type 0x00
  let s3 = q_frame_stream_enc(s2, 0, 2, 2, 0, 3072, 1 + set_len) in // LEN=1, sid=2
  let flen = r(s3, 1041) in
  let s4 = q_frame_stream_dec(s3, 0, flen) in
  let ok = r(s4, 1024) == 0 && r(s4, 1042) == 2 && r(s4, 1044) == (1 + set_len) ? 1 : 0 in
  rec(s4, 4, ok);

fn chk_05(s:ints) -> ints =
  let s1 = w(w(w(s, 3072, 0), 3073, 2), 3074, 3) in
  let s2 = h3_unidir_type_dec(s1, 3072, 1) in
  let ok0 = r(s2, 2048) == 0 && r(s2, 2058) == 0 && r(s2, 2059) == 1 ? 1 : 0 in
  let s3 = h3_unidir_type_dec(s2, 3073, 1) in
  let ok2 = r(s3, 2048) == 0 && r(s3, 2058) == 2 && r(s3, 2059) == 1 ? 1 : 0 in
  let s4 = h3_unidir_type_dec(s3, 3074, 1) in
  let ok3 = r(s4, 2048) == 0 && r(s4, 2058) == 3 && r(s4, 2059) == 1 ? 1 : 0 in
  rec(s4, 5, (ok0 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

fn chk_06(s:ints) -> ints =
  let s1 = h3_settings_enc3(s, 3072, 1, 0, 6, 16384, 7, 0) in
  let set_len = r(s1, 2054) in
  let s2 = h3_settings_dec(s1, 3072, set_len) in
  let ok_dec = r(s2, 2048) == 0 && r(s2, 2055) == 3 && r(s2, 2060) == 1 && r(s2, 2062) == 6 && r(s2, 2063) == 16384 ? 1 : 0 in
  let s3 = h3_sm_init(s2, 16384) in
  let s4 = h3_sm_send_control_settings(s3) in
  let s5 = h3_sm_recv_peer_settings(s4) in
  let ok_sm = r(s5, 6144) == 1 && r(s5, 6145) == 0 && r(s5, 6146) == 1 && r(s5, 6147) == 1 ? 1 : 0 in
  rec(s5, 6, (ok_dec == 1 && ok_sm == 1) ? 1 : 0);

fn chk_07(s:ints) -> ints =
  let s0 = u_put_host(s, 7168) in
  let s1 = qpack_enc_prefix(s0, 4096, 0, 0, 0) in
  let p1 = 4096 + r(s1, 5122) in
  let s2 = qpack_enc_indexed_static(s1, p1, 17) in // :method=GET
  let p2 = p1 + r(s2, 5122) in
  let s3 = qpack_enc_indexed_static(s2, p2, 23) in // :scheme=https
  let p3 = p2 + r(s3, 5122) in
  let s4 = qpack_enc_indexed_static(s3, p3, 1) in // :path=/
  let p4 = p3 + r(s4, 5122) in
  let s5 = qpack_enc_lit_name_ref_static(s4, p4, 0, 7168, 10) in // :authority=example.co
  let p5 = p4 + r(s5, 5122) in
  let s6 = qpack_dec_section(s5, 4096, p5, 0) in
  let ok = r(s6, 5120) == 0 && r(s6, 5132) == 4 ? 1 : 0 in
  rec(s6, 7, ok);

fn chk_08_enc(s:ints) -> ints =
  let s0 = u_put_host(s, 7168) in
  let s1 = qpack_enc_prefix(s0, 4096, 0, 0, 0) in
  let p1 = 4096 + r(s1, 5122) in
  let s2 = qpack_enc_indexed_static(s1, p1, 17) in
  let p2 = p1 + r(s2, 5122) in
  let s3 = qpack_enc_indexed_static(s2, p2, 23) in
  let p3 = p2 + r(s3, 5122) in
  let s4 = qpack_enc_indexed_static(s3, p3, 1) in
  let p4 = p3 + r(s4, 5122) in
  let s5 = qpack_enc_lit_name_ref_static(s4, p4, 0, 7168, 10) in
  let qlen = (p4 + r(s5, 5122)) - 4096 in
  let s6 = h3_frame_enc(s5, 3072, 1, 4096, qlen) in // H3 HEADERS (0x01)
  let h3len = r(s6, 2054) in
  w(w(q_frame_stream_enc(s6, 0, 3, 0, 0, 3072, h3len), 7920, qlen), 7921, h3len);

fn chk_08(s:ints) -> ints =
  // E2E GET request: QPACK -> H3 HEADERS -> QUIC STREAM(sid=0, FIN=1) -> unwrap -> QPACK decode -> SM REQ_SENT
  let s7 = chk_08_enc(s) in
  let qlen = r(s7, 7920) in
  let h3len = r(s7, 7921) in
  let sflen = r(s7, 1041) in
  let s8 = q_frame_stream_dec(s7, 0, sflen) in
  let ok_q = r(s8, 1024) == 0 && r(s8, 1042) == 0 && r(s8, 1045) == 1 && r(s8, 1044) == h3len ? 1 : 0 in
  let p_off = r(s8, 1046) in
  let p_len = r(s8, 1044) in
  let s9 = h3_frame_dec(s8, p_off, p_len) in
  let ok_h3 = r(s9, 2048) == 0 && r(s9, 2049) == 1 && r(s9, 2050) == qlen ? 1 : 0 in
  let hp_off = r(s9, 2053) in
  let hp_len = r(s9, 2050) in
  let s10 = copy_bytes(s9, hp_off, 4200, hp_len) in
  let s11 = qpack_dec_section(s10, 4200, 4200 + qlen, 0) in
  let ok_qp = r(s11, 5120) == 0 && r(s11, 5132) == 4 ? 1 : 0 in
  let s12 = h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s11, 16384)), 0, h3len, 1) in
  let ok_sm = r(s12, 6145) == 0 && r(s12, 6144) == 2 && r(s12, 6150) == 0 ? 1 : 0 in
  rec(s12, 8, (ok_q == 1 && ok_h3 == 1 && ok_qp == 1 && ok_sm == 1) ? 1 : 0);

fn chk_09_enc(s:ints) -> ints =
  let s0 = ws_2(s, 7184, 49, 51) in // "13"
  let s1 = qpack_enc_prefix(s0, 4096, 0, 0, 0) in
  let p1 = 4096 + r(s1, 5122) in
  let s2 = qpack_enc_indexed_static(s1, p1, 25) in // :status=200
  let p2 = p1 + r(s2, 5122) in
  let s3 = qpack_enc_indexed_static(s2, p2, 46) in // content-type: application/json
  let p3 = p2 + r(s3, 5122) in
  let s4 = qpack_enc_lit_name_ref_static(s3, p3, 4, 7184, 2) in // content-length: 13
  let qlen = (p3 + r(s4, 5122)) - 4096 in
  let s5 = h3_frame_enc(s4, 3072, 1, 4096, qlen) in
  let h3len = r(s5, 2054) in
  w(w(q_frame_stream_enc(s5, 0, 2, 0, 0, 3072, h3len), 7920, qlen), 7921, h3len);

fn chk_09(s:ints) -> ints =
  // E2E response HEADERS: 200 + application/json + content-length: 13
  let s6 = chk_09_enc(s) in
  let qlen = r(s6, 7920) in
  let h3len = r(s6, 7921) in
  let sflen = r(s6, 1041) in
  let s7 = q_frame_stream_dec(s6, 0, sflen) in
  let p_off = r(s7, 1046) in
  let p_len = r(s7, 1044) in
  let s8 = h3_frame_dec(s7, p_off, p_len) in
  let hp_off = r(s8, 2053) in
  let hp_len = r(s8, 2050) in
  let s9 = copy_bytes(s8, hp_off, 4200, hp_len) in
  let s10 = qpack_dec_section(s9, 4200, 4200 + qlen, 0) in
  let st_v = r(s10, 5136) in
  let cl_p = r(s10, 5137) in
  let cl_v = r(s10, 5138) in
  let ok_qp = r(s10, 5120) == 0 && st_v == 200 && r(s10, 5139) == 1 && cl_p == 1 && cl_v == 13 ? 1 : 0 in
  let s11 = h3_sm_recv_headers(s10, h3len, st_v, cl_p, cl_v, 0) in
  let ok_sm = r(s11, 6145) == 0 && r(s11, 6144) == 3 ? 1 : 0 in
  rec(s11, 9, (ok_qp == 1 && ok_sm == 1) ? 1 : 0);

fn chk_10(s:ints) -> ints =
  // E2E response DATA (13 bytes, FIN=1) -> CLOSED
  let s0 = u_put_13(s, 7200) in
  let s1 = h3_frame_enc(s0, 3072, 0, 7200, 13) in // H3 DATA (0x00)
  let h3len = r(s1, 2054) in
  let s2 = q_frame_stream_enc(s1, 0, 3, 0, 0, 3072, h3len) in // FIN=1
  let sflen = r(s2, 1041) in
  let s3 = q_frame_stream_dec(s2, 0, sflen) in
  let p_off = r(s3, 1046) in
  let p_len = r(s3, 1044) in
  let s4 = h3_frame_dec(s3, p_off, p_len) in
  let d_fin = r(s4, 1045) in
  let d_len = r(s4, 2050) in
  let ok_w = r(s4, 1024) == 0 && d_fin == 1 && r(s4, 2048) == 0 && r(s4, 2049) == 0 && d_len == 13 ? 1 : 0 in
  let s5 = h3_sm_recv_data(s4, d_len, d_fin) in
  let ok_sm = r(s5, 6145) == 0 && r(s5, 6144) == 5 && r(s5, 6156) == 13 ? 1 : 0 in
  rec(s5, 10, (ok_w == 1 && ok_sm == 1) ? 1 : 0);

fn chk_11_hdr(s:ints) -> ints =
  let s0 = u_put_9(s, 7232) in
  let s1 = qpack_enc_prefix(s0, 4096, 0, 0, 0) in
  let p1 = 4096 + r(s1, 5122) in
  let s2 = qpack_enc_indexed_static(s1, p1, 20) in // :method=POST
  let p2 = p1 + r(s2, 5122) in
  let s3 = qpack_enc_indexed_static(s2, p2, 23) in // :scheme=https
  let p3 = p2 + r(s3, 5122) in
  let s4 = qpack_enc_indexed_static(s3, p3, 1) in // :path=/
  let qlen = (p3 + r(s4, 5122)) - 4096 in
  let s5 = h3_frame_enc(s4, 3072, 1, 4096, qlen) in
  let h3len1 = r(s5, 2054) in
  h3_sm_send_headers(s5, 4, h3len1, 0);

fn chk_11(s:ints) -> ints =
  // POST E2E: QPACK POST HEADERS + DATA (9 bytes) on sid=4
  let s6 = chk_11_hdr(s) in
  let ok_h = r(s6, 6145) == 0 && r(s6, 6144) == 2 && r(s6, 6150) == 4 ? 1 : 0 in
  let s7 = h3_frame_enc(s6, 3072, 0, 7232, 9) in
  let h3len2 = r(s7, 2054) in
  let s8 = q_frame_stream_enc(s7, 0, 3, 4, 0, 3072, h3len2) in
  let sflen = r(s8, 1041) in
  let s9 = q_frame_stream_dec(s8, 0, sflen) in
  let p_off = r(s9, 1046) in
  let p_len = r(s9, 1044) in
  let s10 = h3_frame_dec(s9, p_off, p_len) in
  let d_len = r(s10, 2050) in
  let d_fin = r(s10, 1045) in
  let s11 = h3_sm_send_data(s10, d_len, d_fin) in
  let ok_d = r(s11, 6145) == 0 && r(s11, 6151) == 1 ? 1 : 0 in
  rec(s11, 11, (ok_h == 1 && ok_d == 1) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  // POST response 204 No Content (FIN=1, no DATA) -> CLOSED
  let s1 = qpack_enc_prefix(s, 4096, 0, 0, 0) in
  let p1 = 4096 + r(s1, 5122) in
  let s2 = qpack_enc_indexed_static(s1, p1, 64) in // :status=204
  let qlen = (p1 + r(s2, 5122)) - 4096 in
  let s3 = qpack_dec_section(s2, 4096, 4096 + qlen, 0) in
  let st_v = r(s3, 5136) in
  let q_err = r(s3, 5120) in
  let s4 = h3_sm_recv_headers(s3, qlen + 2, st_v, 0, 0, 1) in
  let ok = q_err == 0 && st_v == 204 && r(s4, 6145) == 0 && r(s4, 6144) == 5 ? 1 : 0 in
  rec(s4, 12, ok);

fn chk_13(s:ints) -> ints =
  // Multi-frame DATA (5 + 8 = 13 bytes matching CL=13)
  let s1 = h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 4, 10, 1) in
  let s2 = h3_sm_recv_headers(s1, 10, 200, 1, 13, 0) in
  let s3 = h3_sm_recv_data(s2, 5, 0) in
  let ok1 = r(s3, 6145) == 0 && r(s3, 6144) == 4 && r(s3, 6156) == 5 ? 1 : 0 in
  let s4 = h3_sm_recv_data(s3, 8, 1) in
  let ok2 = r(s4, 6145) == 0 && r(s4, 6144) == 5 && r(s4, 6156) == 13 ? 1 : 0 in
  rec(s4, 13, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_14(s:ints) -> ints =
  // GOAWAY graceful drain: H3 GOAWAY(8) inside QUIC STREAM -> SM drain
  let s1 = h3_single_id_enc(s, 3072, 7, 0, 8) in // H3 GOAWAY (0x07), stream_id=8
  let g_len = r(s1, 2054) in
  let s2 = q_frame_stream_enc(s1, 0, 2, 2, 0, 3072, g_len) in
  let sf_len = r(s2, 1041) in
  let s3 = q_frame_stream_dec(s2, 0, sf_len) in
  let p_off = r(s3, 1046) in
  let p_len = r(s3, 1044) in
  let s4 = h3_single_id_dec(s3, p_off, p_len, 7) in
  let go_id = r(s4, 2056) in
  let ok_g = r(s4, 2048) == 0 && go_id == 8 ? 1 : 0 in
  let s5 = h3_sm_recv_goaway(h3_sm_send_control_settings(h3_sm_init(s4, 16384)), go_id) in
  let s6 = h3_sm_send_headers(s5, 4, 12, 1) in // < 8 allowed
  let ok_old = r(s6, 6145) == 0 ? 1 : 0 in
  let s7 = h3_sm_send_headers(h3_sm_recv_headers(s6, 8, 204, 0, 0, 1), 8, 12, 1) in // >= 8 rejected
  let ok_new = r(s7, 6145) == 10 ? 1 : 0 in
  rec(s7, 14, (ok_g == 1 && ok_old == 1 && ok_new == 1) ? 1 : 0);

// Checks 15..26: Fail-Closed Negative Tests
fn chk_15(s:ints) -> ints =
  let s0 = fill_seq(fill_seq(s, 1536, 8, 17), 1552, 4, 161) in
  let s1 = q_hdr_long_enc(s0, 0, 0, 1, 1536, 8, 1552, 4) in
  let hlen = r(s1, 1034) in
  let s2 = q_hdr_long_dec(s1, 0, hlen - 2) in
  rec(s2, 15, r(s2, 1024) == 1 ? 1 : 0);

fn chk_16(s:ints) -> ints =
  let s0 = u_put_9(s, 3072) in
  let s1 = q_frame_stream_enc(s0, 0, 2, 0, 0, 3072, 9) in
  let flen = r(s1, 1041) in
  let s2 = q_frame_stream_dec(s1, 0, flen - 1) in
  rec(s2, 16, r(s2, 1024) == 9 ? 1 : 0);

fn chk_17(s:ints) -> ints =
  let s1 = ws_2(s, 0, 64, 37) in // non-canonical 2-byte varint for 0x25
  let s2 = q_varint_dec(s1, 0, 2) in
  rec(s2, 17, r(s2, 1024) == 2 ? 1 : 0);

fn chk_18(s:ints) -> ints =
  let s1 = qpack_enc_prefix(s, 4096, 1, 0, 0) in // non-zero RIC
  let plen = r(s1, 5122) in
  let s2 = qpack_dec_prefix(s1, 4096, 4096 + plen, 0) in
  rec(s2, 18, r(s2, 5120) == 4 ? 1 : 0);

fn chk_19(s:ints) -> ints =
  let s1 = qpack_enc_prefix(s, 4096, 0, 1, 0) in // invalid Base sign=1
  let plen = r(s1, 5122) in
  let s2 = qpack_dec_prefix(s1, 4096, 4096 + plen, 0) in
  rec(s2, 19, r(s2, 5120) == 5 ? 1 : 0);

fn chk_20(s:ints) -> ints =
  let s1 = w(s, 4096, 128) in // indexed dynamic (T=0)
  let s2 = qpack_dec_field_line(s1, 4096, 4097, 4608, 4656, 0) in
  rec(s2, 20, r(s2, 5120) == 6 ? 1 : 0);

fn chk_21(s:ints) -> ints =
  let s1 = qpack_static_lookup(s, 99, 4608, 4656) in
  rec(s1, 21, r(s1, 5120) == 3 ? 1 : 0);

fn chk_22(s:ints) -> ints =
  // DATA before HEADERS in REQ_SENT
  let s1 = h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 0, 10, 1) in
  let s2 = h3_sm_recv_data(s1, 5, 0) in
  rec(s2, 22, r(s2, 6145) == 9 ? 1 : 0);

fn chk_23(s:ints) -> ints =
  // HEADERS before client control SETTINGS
  let s1 = h3_sm_send_headers(h3_sm_init(s, 16384), 0, 10, 1) in
  rec(s1, 23, r(s1, 6145) == 8 ? 1 : 0);

fn chk_24(s:ints) -> ints =
  // CONTENT-LENGTH underflow mismatch (cl=13, recv 10 + FIN)
  let s1 = h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 0, 10, 1) in
  let s2 = h3_sm_recv_headers(s1, 10, 200, 1, 13, 0) in
  let s3 = h3_sm_recv_data(s2, 10, 1) in
  rec(s3, 24, r(s3, 6145) == 12 ? 1 : 0);

fn chk_25(s:ints) -> ints =
  // CONTENT-LENGTH overflow mismatch (cl=13, recv 14)
  let s1 = h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 0, 10, 1) in
  let s2 = h3_sm_recv_headers(s1, 10, 200, 1, 13, 0) in
  let s3 = h3_sm_recv_data(s2, 14, 0) in
  rec(s3, 25, r(s3, 6145) == 12 ? 1 : 0);

fn chk_26(s:ints) -> ints =
  // Oversize frame + reserved H2 frame types (0x02, 0x05, 0x06)
  let s1 = h3_sm_init(s, 1024) in
  let s2 = h3_sm_recv_frame_type(s1, 0, 1025) in
  let ok1 = r(s2, 6145) == 13 ? 1 : 0 in
  let s3 = h3_sm_recv_frame_type(s2, 2, 16) in
  let ok2 = r(s3, 6145) == 14 ? 1 : 0 in
  let s4 = h3_sm_recv_frame_type(s3, 5, 16) in
  let ok3 = r(s4, 6145) == 14 ? 1 : 0 in
  let s5 = h3_sm_recv_frame_type(s4, 6, 16) in
  let ok4 = r(s5, 6145) == 14 ? 1 : 0 in
  rec(s5, 26, (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1) ? 1 : 0);

// Checks 27..32: effect_seccomp_plan.gs (4f712df7 lattice)
fn chk_27(s:ints) -> ints =
  let a = effect_seccomp_plan(72, 228, 0) in // EF_NET_TCP|EF_TIME allows clock_gettime -> 77 BPF insns
  let b = effect_seccomp_plan(72, 41, 1) in  // socket(SOCK_STREAM) -> 77 BPF insns
  rec(s, 27, (a == 77 && b == 77) ? 1 : 0);

fn chk_28(s:ints) -> ints =
  let a = effect_seccomp_plan(72, 257, 131072) in // openat denied
  let b = effect_seccomp_plan(72, 59, 0) in       // execve denied
  rec(s, 28, (a == -101 && b == -101) ? 1 : 0);

fn chk_29(s:ints) -> ints =
  let a = effect_seccomp_plan(64, 41, 2) in // SOCK_DGRAM rejected
  rec(s, 29, a == -105 ? 1 : 0);

fn chk_30(s:ints) -> ints =
  let a = effect_seccomp_plan(7, 60, 0) in
  let b = effect_seccomp_plan(512, 60, 0) in
  let c = effect_seccomp_plan(-1, 60, 0) in
  rec(s, 30, (a == -103 && b == -103 && c == -103) ? 1 : 0);

fn chk_31(s:ints) -> ints =
  let a = effect_seccomp_plan(16, 257, 0) in      // missing O_NOFOLLOW
  let b = effect_seccomp_plan(16, 257, 131136) in // O_NOFOLLOW|O_CREAT
  let c = effect_seccomp_plan(16, 257, 131072) in // O_NOFOLLOW|O_RDONLY ok
  rec(s, 31, (a == -102 && b == -102 && c > 0) ? 1 : 0);

fn chk_32(s:ints) -> ints =
  let a = effect_seccomp_plan(256, 293, 1) in      // bad pipe2 flags
  let b = effect_seccomp_plan(256, 293, 526336) in // O_CLOEXEC|O_NONBLOCK ok
  rec(s, 32, (a == -104 && b > 0) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_e2e(s:ints) -> ints =
  chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))))));

fn run_neg(s:ints) -> ints =
  chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(s))))))))))));

fn run_sec(s:ints) -> ints =
  chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(s))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 14, w(s, 7930, 0), 7944, 7930) in
  let s2 = iterate(sum_range_step, 12, w(s1, 7931, 0), 7958, 7931) in
  let s3 = iterate(sum_range_step, 6, w(s2, 7932, 0), 7970, 7932) in
  let e_ok = r(s3, 7930) == 14 ? 1 : 0 in
  let n_ok = r(s3, 7931) == 12 ? 1 : 0 in
  let sec_ok = r(s3, 7932) == 6 ? 1 : 0 in
  let passed = r(s3, 7937) in
  let total = r(s3, 7938) in
  let ok = (passed == 32 && total == 32 && e_ok == 1 && n_ok == 1 && sec_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s3, 7936, ok), 7940, e_ok), 7941, n_ok), 7942, sec_ok), 7943, 1364341573);

fn main(s:ints) -> ints =
  finish(run_sec(run_neg(run_e2e(zero_range(s, 7930, 54)))));

