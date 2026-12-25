// Standalone Pure-GS Zero-Libc RFC 1035 DNS Wire & RFC 9113 HTTP/2 Frame Codec Gate
// Subsystem: selfhost-pure-gs/integrations/dns-http2-pure-gs/dns_http2_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..1023]    : DNS wire packet buffer
//   s[1024..1535] : DNS name input/output scratch
//   s[1536..1823] : DNS parsed header / name / RR output area
//   s[2048..2111] : HTTP/2 parsed header & frame parameters
//   s[2112..2559] : HTTP/2 secondary / HPACK static output buffer
//   s[2560..2815] : HTTP/2 connection preface scratch
//   s[3072..7679] : HTTP/2 wire frame buffer
//   s[7936..7943] : Gate summary (ok, passed, total, last_fail, dns_ok, h2_ok, abi_ok, magic)
//   s[7944..7979] : Per-check PASS(1)/FAIL(0) flags for checks 1..36

import std/dns_hdr_flags
import std/dns_rr_parse
import std/http2_frame
import std/http2_hpack_static

// ---------------------------------------------------------------------------
// Low-level linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i));
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints = iterate(copy_step, n, s, src, dst);

fn wr_u16be(s:ints, off:int, v:int) -> ints =
  w(w(s, off, (v >> 8) & 255), off + 1, v & 255);

fn rd_u16be(s:ints, off:int) -> int =
  ((r(s, off) & 255) << 8) | (r(s, off + 1) & 255);

fn wr_u24be(s:ints, off:int, v:int) -> ints =
  w(w(w(s, off, (v >> 16) & 255), off + 1, (v >> 8) & 255), off + 2, v & 255);

fn rd_u24be(s:ints, off:int) -> int =
  ((r(s, off) & 255) << 16) | ((r(s, off + 1) & 255) << 8) | (r(s, off + 2) & 255);

fn wr_u32be(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, (v >> 24) & 255), off + 1, (v >> 16) & 255), off + 2, (v >> 8) & 255), off + 3, v & 255);

fn rd_u32be(s:ints, off:int) -> int =
  ((r(s, off) & 255) << 24) | ((r(s, off + 1) & 255) << 16) | ((r(s, off + 2) & 255) << 8) | (r(s, off + 3) & 255);

fn cmp_bytes_step(s:ints, i:int, a_off:int, b_off:int, acc_slot:int) -> ints =
  r(s, a_off + i) == r(s, b_off + i) ? s : w(s, acc_slot, 0);

fn bytes_eq(s:ints, a_off:int, b_off:int, n:int, acc_slot:int) -> ints =
  iterate(cmp_bytes_step, n, w(s, acc_slot, 1), a_off, b_off, acc_slot);

// Check recorder: stores result at 7943+id, updates 7937(passed), 7938(total), 7939(last_fail)
fn rec(s:ints, id:int, pass:int) -> ints =
  let ok = pass == 1 ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = ok == 0 ? id : r(s, 7939) in
  w(w(w(w(s, 7943 + id, ok), 7937, p), 7938, t), 7939, lf);

// ---------------------------------------------------------------------------
// Error codes
// ---------------------------------------------------------------------------
// DNS: 0=OK, 1=BAD_HDR, 2=TRUNC, 3=PTR_LOOP, 4=BAD_LABEL, 5=NAME_TOO_LONG, 6=BAD_RR
// H2 : 0=OK, 1=BAD_PREFACE, 2=BAD_FRAME_HDR, 3=BAD_SETTINGS, 4=BAD_PING, 5=BAD_GOAWAY,
//      6=ZERO_INC, 7=WIN_OVERFLOW, 8=BAD_RST, 9=BAD_HPACK_IDX

// ---------------------------------------------------------------------------
// Part A: RFC 1035 DNS Wire Encode / Decode
// ---------------------------------------------------------------------------
// Internal scratch for DNS encoder (slots 1590..1599):
//   1590 = done, 1591 = err, 1592 = src_pos, 1593 = dst_pos, 1594 = label_len_pos, 1595 = cur_label_len
fn dns_enc_step(s:ints, i:int, src_off:int, src_len:int) -> ints =
  r(s, 1590) != 0 ? s :
  (i == src_len ?
    // Flush final label
    let cur = r(s, 1595) in
    let lpos = r(s, 1594) in
    let dpos = r(s, 1593) in
    (cur == 0 || cur > 63 ?
      w(w(s, 1590, 1), 1591, 4) :
      w(w(w(w(s, lpos, cur), dpos, 0), 1593, dpos + 1), 1590, 1)) :
    let ch = r(s, src_off + i) in
    (ch == 46 ?
      // '.' label separator
      let cur = r(s, 1595) in
      let lpos = r(s, 1594) in
      let dpos = r(s, 1593) in
      (cur == 0 || cur > 63 ?
        w(w(s, 1590, 1), 1591, 4) :
        w(w(w(w(s, lpos, cur), 1594, dpos), 1593, dpos + 1), 1595, 0)) :
      // regular character
      let cur = r(s, 1595) + 1 in
      let dpos = r(s, 1593) in
      (cur > 63 || dpos >= 510 ?
        w(w(s, 1590, 1), 1591, 4) :
        w(w(w(s, dpos, ch), 1593, dpos + 1), 1595, cur))));

fn dns_encode_query_tail(s:ints, qtype:int, qclass:int) -> ints =
  let err = r(s, 1591) in
  let dpos = r(s, 1593) in
  err != 0 ? w(w(s, 1549, err), 1548, 0) :
  (dpos - 12 > 255 ? w(w(s, 1549, 5), 1548, 0) :
    w(w(wr_u16be(wr_u16be(s, dpos, qtype), dpos + 2, qclass), 1548, dpos + 4), 1549, 0));

// Encodes standard query (RD=1, 0x0100) into s[0..], reading ASCII name at src_off..src_off+src_len
// Result: s[1549] = err (0=OK), s[1548] = wire length
fn dns_encode_query(s:ints, id:int, src_off:int, src_len:int, qtype:int, qclass:int) -> ints =
  src_len <= 0 || src_len > 253 ? w(w(s, 1549, 5), 1548, 0) :
  dns_encode_query_tail(
    iterate(
      dns_enc_step, src_len + 1,
      w(w(w(w(w(
        wr_u16be(wr_u16be(wr_u16be(wr_u16be(wr_u16be(wr_u16be(s, 0, id), 2, 256), 4, 1), 6, 0), 8, 0), 10, 0),
        1590, 0), 1591, 0), 1593, 13), 1594, 12), 1595, 0),
      src_off, src_len),
    qtype, qclass);

// DNS Name Decoder with compression pointer bounds & loop protection (max_jumps=16)
// State slots (1600..1609):
//   1600 = done, 1601 = err, 1602 = cur_off, 1603 = out_len, 1604 = jumps,
//   1605 = jumped, 1606 = end_off, 1607 = pending_label_rem
fn dns_dec_label_byte(s:ints, pkt_off:int, pkt_len:int, dst_off:int) -> ints =
  let cur = r(s, 1602) in
  let outl = r(s, 1603) in
  let rem = r(s, 1607) in
  cur >= pkt_len ? w(w(s, 1600, 1), 1601, 2) :
  (outl >= 253 ? w(w(s, 1600, 1), 1601, 5) :
    let b = r(s, pkt_off + cur) & 255 in
    w(w(w(w(s, dst_off + outl, b), 1603, outl + 1), 1602, cur + 1), 1607, rem - 1));

fn dns_dec_tag_byte(s:ints, pkt_off:int, pkt_len:int, dst_off:int) -> ints =
  let cur = r(s, 1602) in
  cur >= pkt_len ? w(w(s, 1600, 1), 1601, 2) :
  let b = r(s, pkt_off + cur) & 255 in
  b == 0 ?
    // end of name
    let jumped = r(s, 1605) in
    let eoff = jumped == 0 ? (cur + 1) : r(s, 1606) in
    w(w(s, 1600, 1), 1606, eoff) :
  ((b & 192) == 192 ?
    // compression pointer (0xC0..0xFF)
    (cur + 1 >= pkt_len ? w(w(s, 1600, 1), 1601, 2) :
      let jumps = r(s, 1604) in
      (jumps >= 16 ? w(w(s, 1600, 1), 1601, 3) :
        let b2 = r(s, pkt_off + cur + 1) & 255 in
        let ptr = ((b & 63) << 8) | b2 in
        (ptr >= pkt_len ? w(w(s, 1600, 1), 1601, 2) :
          let jumped = r(s, 1605) in
          let eoff = jumped == 0 ? (cur + 2) : r(s, 1606) in
          w(w(w(w(s, 1602, ptr), 1604, jumps + 1), 1605, 1), 1606, eoff)))) :
  (b > 63 ?
    // reserved label type (0x40..0xBF)
    w(w(s, 1600, 1), 1601, 4) :
    // normal label of length b (1..63)
    let outl = r(s, 1603) in
    (outl > 0 ?
      (outl >= 253 ? w(w(s, 1600, 1), 1601, 5) :
        w(w(w(w(s, dst_off + outl, 46), 1603, outl + 1), 1602, cur + 1), 1607, b)) :
      w(w(s, 1602, cur + 1), 1607, b))));

fn dns_dec_step(s:ints, _i:int, pkt_off:int, pkt_len:int, dst_off:int) -> ints =
  r(s, 1600) != 0 ? s :
  (r(s, 1607) > 0 ? dns_dec_label_byte(s, pkt_off, pkt_len, dst_off) :
    dns_dec_tag_byte(s, pkt_off, pkt_len, dst_off));

fn dns_dec_finish(s:ints) -> ints =
  let done = r(s, 1600) in
  let err = done == 0 ? 3 : r(s, 1601) in
  w(w(w(w(s, 1549, err), 1540, r(s, 1603)), 1541, r(s, 1606)), 1542, r(s, 1604));

fn dns_decode_name(s:ints, pkt_off:int, pkt_len:int, start_off:int, dst_off:int) -> ints =
  start_off < 0 || start_off >= pkt_len ? w(w(s, 1549, 2), 1540, 0) :
  dns_dec_finish(
    iterate(
      dns_dec_step, 320,
      w(w(w(w(w(w(w(w(s, 1600, 0), 1601, 0), 1602, start_off), 1603, 0), 1604, 0), 1605, 0), 1606, 0), 1607, 0),
      pkt_off, pkt_len, dst_off));

// DNS Header Decode (uses std/dns_hdr_flags: dns_flags_validate)
fn dns_decode_header(s:ints, pkt_off:int, pkt_len:int) -> ints =
  pkt_len < 12 ? w(s, 1549, 2) :
  let flags = rd_u16be(s, pkt_off + 2) in
  let v = dns_flags_validate(flags, pkt_len) in
  v != 0 ? w(s, 1549, 1) :
  w(w(w(w(w(s,
    1536, rd_u16be(s, pkt_off)),
    1537, flags),
    1538, rd_u16be(s, pkt_off + 4)),
    1539, rd_u16be(s, pkt_off + 6)),
    1549, 0);

// DNS Resource Record Decode: A(1), AAAA(28), TXT(16), CNAME(5)
fn dns_decode_rr_rdata(s:ints, pkt_off:int, pkt_len:int, rtype:int, rdlen:int, rdata_off:int) -> ints =
  rtype == 1 ?
    (rdlen != 4 || rdata_off + 4 > pkt_len ? w(s, 1549, 2) :
      w(w(w(copy_bytes(s, pkt_off + rdata_off, 1552, 4), 1547, 4), 1548, rdata_off + 4), 1549, 0)) :
  (rtype == 28 ?
    (rdlen != 16 || rdata_off + 16 > pkt_len ? w(s, 1549, 2) :
      w(w(w(copy_bytes(s, pkt_off + rdata_off, 1552, 16), 1547, 16), 1548, rdata_off + 16), 1549, 0)) :
  (rtype == 16 ?
    (rdlen < 1 || rdata_off + rdlen > pkt_len ? w(s, 1549, 2) :
      let tlen = r(s, pkt_off + rdata_off) & 255 in
      (1 + tlen > rdlen ? w(s, 1549, 2) :
        w(w(w(copy_bytes(s, pkt_off + rdata_off + 1, 1568, tlen), 1547, tlen), 1548, rdata_off + rdlen), 1549, 0))) :
  (rtype == 5 ?
    (rdata_off + rdlen > pkt_len ? w(s, 1549, 2) :
      let s1 = dns_decode_name(s, pkt_off, pkt_len, rdata_off, 1568) in
      r(s1, 1549) != 0 ? s1 :
      w(w(w(s1, 1547, r(s1, 1540)), 1548, rdata_off + rdlen), 1549, 0)) :
    w(w(w(s, 1547, rdlen), 1548, rdata_off + rdlen), 1549, 0))));

fn dns_decode_rr_tail(s:ints, pkt_off:int, pkt_len:int) -> ints =
  r(s, 1549) != 0 ? s :
  let tail = r(s, 1541) in
  tail + 10 > pkt_len ? w(s, 1549, 2) :
  let rtype = rd_u16be(s, pkt_off + tail) in
  let rclass = rd_u16be(s, pkt_off + tail + 2) in
  let ttl = rd_u32be(s, pkt_off + tail + 4) in
  let rdlen = rd_u16be(s, pkt_off + tail + 8) in
  let avail = pkt_len - tail in
  avail < 10 + rdlen ? w(s, 1549, 2) :
  let v = dnsrr_validate(rtype, rclass, ttl, rdlen, avail) in
  v != 0 ? w(s, 1549, 6) :
  dns_decode_rr_rdata(
    w(w(w(w(s, 1543, rtype), 1544, rclass), 1545, ttl), 1546, rdlen),
    pkt_off, pkt_len, rtype, rdlen, tail + 10);

fn dns_decode_rr(s:ints, pkt_off:int, pkt_len:int, start_off:int) -> ints =
  pkt_len < 12 ? w(s, 1549, 2) :
  dns_decode_rr_tail(dns_decode_name(s, pkt_off, pkt_len, start_off, 1024), pkt_off, pkt_len);

// ---------------------------------------------------------------------------
// Part B: RFC 9113 HTTP/2 Binary Frame Codec & Static HPACK Table Lookup
// ---------------------------------------------------------------------------
// RFC 9113 connection preface: "PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n" (24 bytes)
fn h2_load_preface(s:ints, off:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(
    w(w(w(w(w(w(w(w(w(w(w(w(s,
      off + 0, 80), off + 1, 82), off + 2, 73), off + 3, 32),
      off + 4, 42), off + 5, 32), off + 6, 72), off + 7, 84),
      off + 8, 84), off + 9, 80), off + 10, 47), off + 11, 50),
    off + 12, 46), off + 13, 48), off + 14, 13), off + 15, 10),
    off + 16, 13), off + 17, 10), off + 18, 83), off + 19, 77),
    off + 20, 13), off + 21, 10), off + 22, 13), off + 23, 10);

fn h2_check_preface(s:ints, off:int, len:int) -> ints =
  len < 24 ? w(s, 2052, 1) :
  let s1 = bytes_eq(h2_load_preface(s, 2560), 2560, off, 24, 2057) in
  r(s1, 2057) == 1 ? w(s1, 2052, 0) : w(s1, 2052, 1);

// 9-byte Frame Header Encode / Decode (strict max_frame_size=16384)
fn h2_hdr_validate_strict(len:int, ftype:int, flags:int, stream_raw:int) -> int =
  let base = h2f_validate_header(len, ftype, flags, stream_raw, 16384) in
  base != 0 ? base :
  (ftype == 4 && (len % 6) != 0 ? 3 :
  (ftype == 7 && len < 8 ? 5 :
  (ftype == 3 && len != 4 ? 8 : 0)));

fn h2_encode_header(s:ints, off:int, len:int, ftype:int, flags:int, stream_id:int) -> ints =
  let v = h2_hdr_validate_strict(len, ftype, flags, stream_id) in
  v != 0 ? w(w(s, 2052, 2), 2053, 0) :
  w(w(wr_u32be(w(w(wr_u24be(s, off, len), off + 3, ftype & 255), off + 4, flags & 255), off + 5, stream_id & 2147483647), 2052, 0), 2053, 9);

fn h2_decode_header(s:ints, off:int, avail:int) -> ints =
  avail < 9 ? w(s, 2052, 2) :
  let len = rd_u24be(s, off) in
  let ftype = r(s, off + 3) & 255 in
  let flags = r(s, off + 4) & 255 in
  let stream_raw = rd_u32be(s, off + 5) in
  let v = h2_hdr_validate_strict(len, ftype, flags, stream_raw) in
  v != 0 ? w(s, 2052, 2) :
  w(w(w(w(w(s,
    2048, len),
    2049, ftype),
    2050, flags),
    2051, stream_raw & 2147483647),
    2052, 0);

// SETTINGS ACK frame (len=0, type=4, flags=1, stream=0)
fn h2_encode_settings_ack(s:ints, off:int) -> ints =
  h2_encode_header(s, off, 0, 4, 1, 0);

// SETTINGS single-param frame (len=6, type=4, flags=0, stream=0)
fn h2_encode_settings_param(s:ints, off:int, sid:int, sval:int) -> ints =
  w(wr_u32be(wr_u16be(h2_encode_header(s, off, 6, 4, 0, 0), off + 9, sid), off + 11, sval), 2053, 15);

// PING echo ACK: reads 8-byte opaque payload at in_off+9, writes ACK at out_off
fn h2_ping_echo(s:ints, in_off:int, in_len:int, out_off:int) -> ints =
  let s1 = h2_decode_header(s, in_off, in_len) in
  r(s1, 2052) != 0 || r(s1, 2049) != 6 || r(s1, 2048) != 8 || in_len < 17 ? w(s1, 2052, 4) :
  w(copy_bytes(h2_encode_header(s1, out_off, 8, 6, 1, 0), in_off + 9, out_off + 9, 8), 2053, 17);

// GOAWAY encode/decode (len=8, type=7, flags=0, stream=0)
fn h2_encode_goaway(s:ints, off:int, last_stream_id:int, err_code:int) -> ints =
  (last_stream_id < 0 || last_stream_id > 2147483647) ? w(s, 2052, 5) :
  w(wr_u32be(wr_u32be(h2_encode_header(s, off, 8, 7, 0, 0), off + 9, last_stream_id), off + 13, err_code), 2053, 17);

fn h2_decode_goaway(s:ints, off:int, avail:int) -> ints =
  avail < 17 ? w(s, 2052, 5) :
  let s1 = h2_decode_header(s, off, avail) in
  r(s1, 2052) != 0 || r(s1, 2049) != 7 || r(s1, 2048) < 8 ? w(s1, 2052, 5) :
  w(w(s1, 2054, rd_u32be(s1, off + 9) & 2147483647), 2055, rd_u32be(s1, off + 13));

// WINDOW_UPDATE encode/decode with overflow check
fn h2_encode_window_update(s:ints, off:int, stream_id:int, inc:int) -> ints =
  inc <= 0 || inc > 2147483647 ? w(s, 2052, 6) :
  w(wr_u32be(h2_encode_header(s, off, 4, 8, 0, stream_id), off + 9, inc), 2053, 13);

fn h2_apply_window_update(s:ints, off:int, avail:int, cur_win:int) -> ints =
  avail < 13 ? w(s, 2052, 6) :
  let s1 = h2_decode_header(s, off, avail) in
  r(s1, 2052) != 0 || r(s1, 2049) != 8 || r(s1, 2048) != 4 ? w(s1, 2052, 6) :
  let inc = rd_u32be(s1, off + 9) & 2147483647 in
  inc == 0 ? w(s1, 2052, 6) :
  (cur_win > 2147483647 - inc ? w(s1, 2052, 7) :
    w(w(w(s1, 2054, inc), 2055, cur_win + inc), 2052, 0));

// RST_STREAM encode/decode (len=4, type=3, stream_id > 0)
fn h2_encode_rst_stream(s:ints, off:int, stream_id:int, err_code:int) -> ints =
  stream_id <= 0 ? w(s, 2052, 8) :
  w(wr_u32be(h2_encode_header(s, off, 4, 3, 0, stream_id), off + 9, err_code), 2053, 13);

fn h2_decode_rst_stream(s:ints, off:int, avail:int) -> ints =
  avail < 13 ? w(s, 2052, 8) :
  let s1 = h2_decode_header(s, off, avail) in
  r(s1, 2052) != 0 || r(s1, 2049) != 3 || r(s1, 2048) != 4 ? w(s1, 2052, 8) :
  w(w(s1, 2054, rd_u32be(s1, off + 9)), 2052, 0);

// Static HPACK Table Lookup (RFC 7541 Appendix A, validated 1..61 via std/http2_hpack_static)
// Writes name_len -> 2054, val_len -> 2055, err -> 2052, name -> 2112.., val -> 2176..
fn hpack_wr_authority(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(s, 2112, 58), 2113, 97), 2114, 117), 2115, 116), 2116, 104), 2117, 111), 2118, 114), 2119, 105), 2120, 116), 2121, 121);

fn hpack_wr_method(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 2112, 58), 2113, 109), 2114, 101), 2115, 116), 2116, 104), 2117, 111), 2118, 100);

fn hpack_wr_path(s:ints) -> ints =
  w(w(w(w(w(s, 2112, 58), 2113, 112), 2114, 97), 2115, 116), 2116, 104);

fn hpack_wr_scheme(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 2112, 58), 2113, 115), 2114, 99), 2115, 104), 2116, 101), 2117, 109), 2118, 101);

fn hpack_wr_status(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 2112, 58), 2113, 115), 2114, 116), 2115, 97), 2116, 116), 2117, 117), 2118, 115);

fn hpack_static_lookup(s:ints, idx:int) -> ints =
  let v = hpack_validate_static_index(idx) in
  v != 0 ? w(w(w(s, 2052, 9), 2054, 0), 2055, 0) :
  (idx == 1 ? w(w(w(hpack_wr_authority(s), 2054, 10), 2055, 0), 2052, 0) :
  (idx == 2 ? w(w(w(w(w(w(hpack_wr_method(s), 2176, 71), 2177, 69), 2178, 84), 2054, 7), 2055, 3), 2052, 0) :
  (idx == 3 ? w(w(w(w(w(w(w(hpack_wr_method(s), 2176, 80), 2177, 79), 2178, 83), 2179, 84), 2054, 7), 2055, 4), 2052, 0) :
  (idx == 4 ? w(w(w(w(hpack_wr_path(s), 2176, 47), 2054, 5), 2055, 1), 2052, 0) :
  (idx == 5 ? w(w(w(w(w(w(w(w(w(w(w(w(w(w(hpack_wr_path(s), 2176, 47), 2177, 105), 2178, 110), 2179, 100), 2180, 101), 2181, 120), 2182, 46), 2183, 104), 2184, 116), 2185, 109), 2186, 108), 2054, 5), 2055, 11), 2052, 0) :
  (idx == 6 ? w(w(w(w(w(w(w(hpack_wr_scheme(s), 2176, 104), 2177, 116), 2178, 116), 2179, 112), 2054, 7), 2055, 4), 2052, 0) :
  (idx == 7 ? w(w(w(w(w(w(w(w(hpack_wr_scheme(s), 2176, 104), 2177, 116), 2178, 116), 2179, 112), 2180, 115), 2054, 7), 2055, 5), 2052, 0) :
  (idx == 8 ? w(w(w(w(w(w(hpack_wr_status(s), 2176, 50), 2177, 48), 2178, 48), 2054, 7), 2055, 3), 2052, 0) :
    w(w(w(s, 2052, 0), 2054, 0), 2055, 0)))))))));

// ---------------------------------------------------------------------------
// Self-test fixtures & checks (1..16 DNS, 17..36 HTTP/2)
// ---------------------------------------------------------------------------
fn load_example_com(s:ints, off:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(s,
    off + 0, 101), off + 1, 120), off + 2, 97), off + 3, 109),
    off + 4, 112), off + 5, 108), off + 6, 101), off + 7, 46),
    off + 8, 99), off + 9, 111), off + 10, 109);

fn load_a_b_c(s:ints, off:int) -> ints =
  w(w(w(w(w(s, off + 0, 97), off + 1, 46), off + 2, 98), off + 3, 46), off + 4, 99);

fn load_double_dot(s:ints, off:int) -> ints =
  w(w(w(w(s, off + 0, 97), off + 1, 46), off + 2, 46), off + 3, 98);

fn load_64a_step(s:ints, i:int, off:int) -> ints = w(s, off + i, 97);

// Check 1: dns_encode_query("example.com", A) -> 29 bytes
fn chk_d1(s:ints) -> ints =
  let ok = (r(s, 1549) == 0 && r(s, 1548) == 29 &&
            r(s, 0) == 18 && r(s, 1) == 52 && r(s, 2) == 1 && r(s, 3) == 0 &&
            r(s, 12) == 7 && r(s, 13) == 101 && r(s, 20) == 3 && r(s, 21) == 99 &&
            r(s, 24) == 0 && r(s, 26) == 1 && r(s, 28) == 1) ? 1 : 0 in
  rec(s, 1, ok);

// Check 2: dns_encode_query("a.b.c", AAAA) -> 23 bytes
fn chk_d2(s:ints) -> ints =
  let ok = (r(s, 1549) == 0 && r(s, 1548) == 23 &&
            r(s, 12) == 1 && r(s, 13) == 97 && r(s, 14) == 1 && r(s, 15) == 98 &&
            r(s, 16) == 1 && r(s, 17) == 99 && r(s, 18) == 0 && r(s, 20) == 28 && r(s, 22) == 1) ? 1 : 0 in
  rec(s, 2, ok);

// Check 3: overlong label (64 chars) rejected
fn chk_d3(s:ints) -> ints = rec(s, 3, r(s, 1549) == 4 ? 1 : 0);

// Check 4: empty label "a..b" rejected
fn chk_d4(s:ints) -> ints = rec(s, 4, r(s, 1549) == 4 ? 1 : 0);

// Check 5: uncompressed name decode "example.com"
fn chk_d5(s:ints) -> ints =
  let ok = (r(s, 1549) == 0 && r(s, 1540) == 11 && r(s, 1542) == 0 && r(s, 1541) == 25 &&
            r(s, 1024) == 101 && r(s, 1031) == 46 && r(s, 1034) == 109) ? 1 : 0 in
  rec(s, 5, ok);

// Check 6: single compression pointer at offset 29 -> 12 ("example.com")
fn chk_d6(s:ints) -> ints =
  let ok = (r(s, 1549) == 0 && r(s, 1540) == 11 && r(s, 1542) == 1 && r(s, 1541) == 31 &&
            r(s, 1024) == 101 && r(s, 1034) == 109) ? 1 : 0 in
  rec(s, 6, ok);

// Check 7: chained compression pointers (3 hops: 35->33->31->12)
fn chk_d7(s:ints) -> ints =
  let ok = (r(s, 1549) == 0 && r(s, 1540) == 11 && r(s, 1542) == 3 && r(s, 1541) == 37) ? 1 : 0 in
  rec(s, 7, ok);

// Check 8: self-loop compression pointer (12 -> 12) rejected with ERR_DNS_PTR_LOOP (3)
fn chk_d8(s:ints) -> ints = rec(s, 8, (r(s, 1549) == 3 && r(s, 1542) == 16) ? 1 : 0);

// Check 9: 2-node mutual loop (12 -> 14 -> 12) rejected with ERR_DNS_PTR_LOOP (3)
fn chk_d9(s:ints) -> ints = rec(s, 9, (r(s, 1549) == 3 && r(s, 1542) == 16) ? 1 : 0);

// Check 10: out-of-bounds compression pointer rejected
fn chk_d10(s:ints) -> ints = rec(s, 10, r(s, 1549) == 2 ? 1 : 0);

// Check 11: reserved label byte (0x80) rejected
fn chk_d11(s:ints) -> ints = rec(s, 11, r(s, 1549) == 4 ? 1 : 0);

// Check 12: A record decode (93.184.216.34, TTL=300)
fn chk_d12(s:ints) -> ints =
  let ok = (r(s, 1549) == 0 && r(s, 1543) == 1 && r(s, 1544) == 1 && r(s, 1545) == 300 &&
            r(s, 1547) == 4 && r(s, 1552) == 93 && r(s, 1553) == 184 && r(s, 1554) == 216 && r(s, 1555) == 34) ? 1 : 0 in
  rec(s, 12, ok);

// Check 13: AAAA record decode (16 bytes, TTL=600)
fn chk_d13(s:ints) -> ints =
  let ok = (r(s, 1549) == 0 && r(s, 1543) == 28 && r(s, 1545) == 600 &&
            r(s, 1547) == 16 && r(s, 1552) == 38 && r(s, 1553) == 6 && r(s, 1567) == 70) ? 1 : 0 in
  rec(s, 13, ok);

// Check 14: TXT record decode ("v=spf1 -all", len=11)
fn chk_d14(s:ints) -> ints =
  let ok = (r(s, 1549) == 0 && r(s, 1543) == 16 && r(s, 1547) == 11 &&
            r(s, 1568) == 118 && r(s, 1569) == 61 && r(s, 1578) == 108) ? 1 : 0 in
  rec(s, 14, ok);

// Check 15: CNAME record decode (compressed -> "www.example.com", len=15)
fn chk_d15(s:ints) -> ints =
  let ok = (r(s, 1549) == 0 && r(s, 1543) == 5 && r(s, 1547) == 15 &&
            r(s, 1568) == 119 && r(s, 1571) == 46 && r(s, 1572) == 101 && r(s, 1582) == 109) ? 1 : 0 in
  rec(s, 15, ok);

// Check 16: truncated packet fail-closed rejections (header <12, truncated RR tail, truncated A rdata)
fn chk_d16(s:ints) -> ints =
  let e1 = r(dns_decode_header(s, 0, 10), 1549) in
  let e2 = r(dns_decode_rr(s, 0, 38, 29), 1549) in
  let e3 = r(dns_decode_rr(s, 0, 44, 29), 1549) in
  rec(s, 16, (e1 == 2 && e2 == 2 && e3 == 2) ? 1 : 0);

// Setup & run DNS tests 1..16
fn run_dns_tests_1(s:ints) -> ints =
  chk_d4(dns_encode_query(load_double_dot(s, 1024), 4660, 1024, 4, 1, 1));

fn run_dns_tests_a(s:ints) -> ints =
  run_dns_tests_1(
    chk_d3(dns_encode_query(iterate(load_64a_step, 64, s, 1024), 4660, 1024, 64, 1, 1)));

fn run_dns_tests_b(s:ints) -> ints =
  run_dns_tests_a(
    chk_d2(dns_encode_query(load_a_b_c(s, 1024), 4660, 1024, 5, 28, 1)));

fn run_dns_tests_c(s:ints) -> ints =
  run_dns_tests_b(
    chk_d1(dns_encode_query(load_example_com(s, 1024), 4660, 1024, 11, 1, 1)));

fn run_dns_tests_d(s:ints) -> ints =
  // Base packet has "example.com" query at 0..28
  let s1 = dns_encode_query(load_example_com(s, 1024), 4660, 1024, 11, 1, 1) in
  // Check 5: uncompressed at 12
  let s2 = chk_d5(dns_decode_name(s1, 0, 29, 12, 1024)) in
  // Check 6: single ptr at 29 -> 12
  let s3 = chk_d6(dns_decode_name(w(w(s2, 29, 192), 30, 12), 0, 31, 29, 1024)) in
  // Check 7: 3-hop chain 35->33->31->12
  chk_d7(dns_decode_name(w(w(w(w(w(w(s3, 31, 192), 32, 12), 33, 192), 34, 31), 35, 192), 36, 33), 0, 37, 35, 1024));

fn run_dns_tests_e(s:ints) -> ints =
  // Check 8: self-loop 12->12
  let s1 = chk_d8(dns_decode_name(w(w(s, 12, 192), 13, 12), 0, 16, 12, 1024)) in
  // Check 9: 2-node loop 12->14->12
  let s2 = chk_d9(dns_decode_name(w(w(w(w(s1, 12, 192), 13, 14), 14, 192), 15, 12), 0, 16, 12, 1024)) in
  // Check 10: OOB ptr 12->500 (pkt_len=16)
  let s3 = chk_d10(dns_decode_name(w(w(s2, 12, 193), 13, 244), 0, 16, 12, 1024)) in
  // Check 11: invalid label byte 0x80
  chk_d11(dns_decode_name(w(s3, 12, 128), 0, 16, 12, 1024));

fn load_a_rr(s:ints) -> ints =
  w(w(w(w(wr_u16be(wr_u32be(wr_u16be(wr_u16be(w(w(s, 29, 192), 30, 12), 31, 1), 33, 1), 35, 300), 39, 4),
    41, 93), 42, 184), 43, 216), 44, 34);

fn load_aaaa_rr(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(
    wr_u16be(wr_u32be(wr_u16be(wr_u16be(w(w(s, 29, 192), 30, 12), 31, 28), 33, 1), 35, 600), 39, 16),
    41, 38), 42, 6), 43, 40), 44, 0), 45, 2), 46, 32), 47, 0), 48, 1),
    49, 2), 50, 72), 51, 24), 52, 147), 53, 37), 54, 200), 55, 25), 56, 70);

fn load_txt_rr(s:ints) -> ints =
  // "v=spf1 -all" (11 bytes) => rdlen=12, byte[41]=11
  w(w(w(w(w(w(w(w(w(w(w(w(
    wr_u16be(wr_u32be(wr_u16be(wr_u16be(w(w(s, 29, 192), 30, 12), 31, 16), 33, 1), 35, 120), 39, 12),
    41, 11), 42, 118), 43, 61), 44, 115), 45, 112), 46, 102), 47, 49), 48, 32), 49, 45), 50, 97), 51, 108), 52, 108);

fn load_cname_rr(s:ints) -> ints =
  // target: [3]"www"[0xC0, 12] -> "www.example.com" (6 bytes rdata)
  w(w(w(w(w(w(
    wr_u16be(wr_u32be(wr_u16be(wr_u16be(w(w(s, 29, 192), 30, 12), 31, 5), 33, 1), 35, 300), 39, 6),
    41, 3), 42, 119), 43, 119), 44, 119), 45, 192), 46, 12);

fn run_dns_tests_f(s:ints) -> ints =
  let s1 = dns_encode_query(load_example_com(s, 1024), 4660, 1024, 11, 1, 1) in
  let s2 = chk_d12(dns_decode_rr(load_a_rr(s1), 0, 45, 29)) in
  let s3 = chk_d16(load_a_rr(s2)) in
  let s4 = chk_d13(dns_decode_rr(load_aaaa_rr(s3), 0, 57, 29)) in
  let s5 = chk_d14(dns_decode_rr(load_txt_rr(s4), 0, 53, 29)) in
  chk_d15(dns_decode_rr(load_cname_rr(s5), 0, 47, 29));

fn test_dns(s:ints) -> ints =
  run_dns_tests_f(run_dns_tests_e(run_dns_tests_d(run_dns_tests_c(s))));

// ---------------------------------------------------------------------------
// HTTP/2 tests 17..36
// ---------------------------------------------------------------------------
fn chk_h17(s:ints) -> ints =
  let s1 = h2_check_preface(h2_load_preface(s, 3072), 3072, 24) in
  rec(s1, 17, r(s1, 2052) == 0 ? 1 : 0);

fn chk_h18(s:ints) -> ints =
  let s1 = h2_check_preface(w(h2_load_preface(s, 3072), 3095, 65), 3072, 24) in
  rec(s1, 18, r(s1, 2052) == 1 ? 1 : 0);

fn chk_h19(s:ints) -> ints =
  let s1 = h2_decode_header(h2_encode_header(s, 3072, 1234, 0, 1, 5), 3072, 9) in
  let ok = (r(s1, 2052) == 0 && r(s1, 2048) == 1234 && r(s1, 2049) == 0 && r(s1, 2050) == 1 && r(s1, 2051) == 5) ? 1 : 0 in
  rec(s1, 19, ok);

fn chk_h20(s:ints) -> ints =
  let e1 = r(h2_encode_header(s, 3072, 16385, 0, 0, 1), 2052) in
  let e2 = r(h2_decode_header(w(w(wr_u24be(s, 3072, 16385), 3075, 0), 3076, 0), 3072, 9), 2052) in
  rec(s, 20, (e1 == 2 && e2 == 2) ? 1 : 0);

fn chk_h21(s:ints) -> ints =
  // Reserved bit R=1 (0x80000001)
  let s1 = h2_decode_header(wr_u32be(w(w(wr_u24be(s, 3072, 0), 3075, 0), 3076, 0), 3077, -2147483647), 3072, 9) in
  rec(s1, 21, r(s1, 2052) == 2 ? 1 : 0);

fn chk_h22(s:ints) -> ints =
  // DATA frame stream=1, END_STREAM=1, payload="hello" (5 bytes)
  let s1 = h2_decode_header(
    w(w(w(w(w(h2_encode_header(s, 3072, 5, 0, 1, 1), 3081, 104), 3082, 101), 3083, 108), 3084, 108), 3085, 111),
    3072, 14) in
  let ok = (r(s1, 2052) == 0 && r(s1, 2048) == 5 && r(s1, 2049) == 0 && r(s1, 2050) == 1 && r(s1, 2051) == 1 && r(s1, 3081) == 104) ? 1 : 0 in
  rec(s1, 22, ok);

fn chk_h23(s:ints) -> ints =
  // HEADERS stream=3 flags=END_HEADERS|END_STREAM(5); negative stream=0 rejected
  let s1 = h2_decode_header(h2_encode_header(s, 3072, 12, 1, 5, 3), 3072, 9) in
  let ok1 = (r(s1, 2052) == 0 && r(s1, 2049) == 1 && r(s1, 2050) == 5 && r(s1, 2051) == 3) ? 1 : 0 in
  let e0 = r(h2_encode_header(s1, 3072, 12, 1, 5, 0), 2052) in
  rec(s1, 23, (ok1 == 1 && e0 == 2) ? 1 : 0);

fn chk_h24(s:ints) -> ints =
  // SETTINGS MAX_CONCURRENT_STREAMS(3) = 100
  let s1 = h2_decode_header(h2_encode_settings_param(s, 3072, 3, 100), 3072, 15) in
  let ok = (r(s1, 2052) == 0 && r(s1, 2049) == 4 && r(s1, 2048) == 6 && r(s1, 2051) == 0 &&
            rd_u16be(s1, 3081) == 3 && rd_u32be(s1, 3083) == 100) ? 1 : 0 in
  rec(s1, 24, ok);

fn chk_h25(s:ints) -> ints =
  let s1 = h2_decode_header(h2_encode_settings_ack(s, 3072), 3072, 9) in
  let ok = (r(s1, 2052) == 0 && r(s1, 2049) == 4 && r(s1, 2050) == 1 && r(s1, 2048) == 0 && r(s1, 2051) == 0) ? 1 : 0 in
  rec(s1, 25, ok);

fn chk_h26(s:ints) -> ints =
  let e1 = r(h2_encode_header(s, 3072, 6, 4, 1, 0), 2052) in // ACK with non-zero len
  let e2 = r(h2_encode_header(s, 3072, 5, 4, 0, 0), 2052) in // non-multiple of 6
  let e3 = r(h2_encode_header(s, 3072, 0, 4, 0, 1), 2052) in // non-zero stream
  rec(s, 26, (e1 == 2 && e2 == 2 && e3 == 2) ? 1 : 0);

fn chk_h27(s:ints) -> ints =
  // PING echo ACK preserving 8-byte opaque payload
  let s1 = h2_ping_echo(
    wr_u32be(wr_u32be(h2_encode_header(s, 3072, 8, 6, 0, 0), 3081, 305419896), 3085, -1737075662),
    3072, 17, 2112) in
  let ok = (r(s1, 2052) == 0 && r(s1, 2053) == 17 && r(s1, 2115) == 6 && r(s1, 2116) == 1 &&
            rd_u32be(s1, 2121) == rd_u32be(s1, 3081) && rd_u32be(s1, 2125) == rd_u32be(s1, 3085) &&
            rd_u32be(s1, 2121) == 305419896) ? 1 : 0 in
  rec(s1, 27, ok);

fn chk_h28(s:ints) -> ints =
  let e1 = r(h2_encode_header(s, 3072, 7, 6, 0, 0), 2052) in
  let e2 = r(h2_encode_header(s, 3072, 8, 6, 0, 1), 2052) in
  rec(s, 28, (e1 == 2 && e2 == 2) ? 1 : 0);

fn chk_h29(s:ints) -> ints =
  let s1 = h2_decode_goaway(h2_encode_goaway(s, 3072, 7, 0), 3072, 17) in
  let ok = (r(s1, 2052) == 0 && r(s1, 2049) == 7 && r(s1, 2054) == 7 && r(s1, 2055) == 0) ? 1 : 0 in
  rec(s1, 29, ok);

fn chk_h30(s:ints) -> ints =
  let e1 = r(h2_encode_header(s, 3072, 7, 7, 0, 0), 2052) in
  let e2 = r(h2_encode_header(s, 3072, 8, 7, 0, 1), 2052) in
  rec(s, 30, (e1 == 2 && e2 == 2) ? 1 : 0);

fn chk_h31(s:ints) -> ints =
  let s1 = h2_apply_window_update(h2_encode_window_update(s, 3072, 1, 16384), 3072, 13, 65535) in
  rec(s1, 31, (r(s1, 2052) == 0 && r(s1, 2054) == 16384 && r(s1, 2055) == 81919) ? 1 : 0);

fn chk_h32(s:ints) -> ints =
  // inc=0 rejected (6), overflow rejected (7)
  let s1 = wr_u32be(h2_encode_header(s, 3072, 4, 8, 0, 1), 3081, 0) in
  let e1 = r(h2_apply_window_update(s1, 3072, 13, 65535), 2052) in
  let e2 = r(h2_apply_window_update(h2_encode_window_update(s1, 3072, 1, 1000), 3072, 13, 2147483000), 2052) in
  rec(s1, 32, (e1 == 6 && e2 == 7) ? 1 : 0);

fn chk_h33(s:ints) -> ints =
  // RST_STREAM stream=5, error=8(CANCEL); negative stream=0 and len=3 rejected
  let s1 = h2_decode_rst_stream(h2_encode_rst_stream(s, 3072, 5, 8), 3072, 13) in
  let ok1 = (r(s1, 2052) == 0 && r(s1, 2049) == 3 && r(s1, 2051) == 5 && r(s1, 2054) == 8) ? 1 : 0 in
  let e1 = r(h2_encode_header(s1, 3072, 4, 3, 0, 0), 2052) in
  let e2 = r(h2_encode_header(s1, 3072, 3, 3, 0, 1), 2052) in
  rec(s1, 33, (ok1 == 1 && e1 == 2 && e2 == 2) ? 1 : 0);

fn chk_h34(s:ints) -> ints =
  let a = hpack_static_lookup(s, 2) in
  let ok2 = (r(a, 2052) == 0 && r(a, 2054) == 7 && r(a, 2055) == 3 && r(a, 2176) == 71 && r(a, 2178) == 84) ? 1 : 0 in
  let b = hpack_static_lookup(a, 3) in
  let ok3 = (r(b, 2052) == 0 && r(b, 2055) == 4 && r(b, 2176) == 80 && r(b, 2179) == 84) ? 1 : 0 in
  let c = hpack_static_lookup(b, 7) in
  let ok7 = (r(c, 2052) == 0 && r(c, 2055) == 5 && r(c, 2180) == 115) ? 1 : 0 in
  let d = hpack_static_lookup(c, 8) in
  let ok8 = (r(d, 2052) == 0 && r(d, 2055) == 3 && r(d, 2176) == 50 && r(d, 2178) == 48) ? 1 : 0 in
  rec(d, 34, (ok2 == 1 && ok3 == 1 && ok7 == 1 && ok8 == 1) ? 1 : 0);

fn chk_h35(s:ints) -> ints =
  let a = hpack_static_lookup(s, 1) in
  let ok1 = (r(a, 2052) == 0 && r(a, 2054) == 10 && r(a, 2055) == 0 && r(a, 2112) == 58 && r(a, 2113) == 97) ? 1 : 0 in
  let b = hpack_static_lookup(a, 4) in
  let ok4 = (r(b, 2052) == 0 && r(b, 2054) == 5 && r(b, 2055) == 1 && r(b, 2176) == 47) ? 1 : 0 in
  let c = hpack_static_lookup(b, 5) in
  let ok5 = (r(c, 2052) == 0 && r(c, 2055) == 11 && r(c, 2176) == 47 && r(c, 2186) == 108) ? 1 : 0 in
  rec(c, 35, (ok1 == 1 && ok4 == 1 && ok5 == 1) ? 1 : 0);

fn chk_h36(s:ints) -> ints =
  let e0 = r(hpack_static_lookup(s, 0), 2052) in
  let e62 = r(hpack_static_lookup(s, 62), 2052) in
  let fit = hpack_fits_table(10, 20, 62) ? 1 : 0 in
  let nofit = hpack_fits_table(10, 20, 61) ? 1 : 0 in
  rec(s, 36, (e0 == 9 && e62 == 9 && fit == 1 && nofit == 0) ? 1 : 0);

fn test_h2(s:ints) -> ints =
  chk_h36(chk_h35(chk_h34(chk_h33(chk_h32(chk_h31(chk_h30(chk_h29(chk_h28(chk_h27(
    chk_h26(chk_h25(chk_h24(chk_h23(chk_h22(chk_h21(chk_h20(chk_h19(chk_h18(chk_h17(s))))))))))))))))))));

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 16, w(s, 1599, 0), 7944, 1599) in
  let s2 = iterate(sum_range_step, 20, w(s1, 1598, 0), 7960, 1598) in
  let dns_ok = r(s2, 1599) == 16 ? 1 : 0 in
  let h2_ok = r(s2, 1598) == 20 ? 1 : 0 in
  let passed = r(s2, 7937) in
  let total = r(s2, 7938) in
  let ok = (passed == 36 && total == 36 && dns_ok == 1 && h2_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s2, 7936, ok), 7940, dns_ok), 7941, h2_ok), 7942, 1), 7943, 1145984050);

fn main(s:ints) -> ints =
  finish(test_h2(test_dns(zero_range(s, 7936, 48))));
