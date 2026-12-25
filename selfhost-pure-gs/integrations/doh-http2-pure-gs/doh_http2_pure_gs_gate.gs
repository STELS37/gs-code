// Standalone Pure-GS Zero-Libc RFC 8484 DNS-over-HTTPS over RFC 9113 HTTP/2 Gate
// Subsystem: selfhost-pure-gs/integrations/doh-http2-pure-gs/doh_http2_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
// Reuses std/{dns_hdr_flags,dns_rr_parse,http2_frame,http2_hpack_static} without modifying std/.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : DNS wire query/response buffer (RFC 1035)
//   s[512..1023]  : DNS name ASCII scratch
//   s[1024..1279] : Base64url (RFC 4648 S5 unpadded) scratch
//   s[1280..1535] : HTTP/2 header block TLV scratch (name_len, name..., val_len, val...)
//   s[1536..1589] : DNS decoded output slots
//   s[1590..1609] : DNS encoder/decoder internal state slots
//   s[1610..1631] : Base64url internal state slots
//   s[1632..1663] : DoH header parser & FSM state slots
//                     1632=state (0=IDLE,1=REQ_HDR_SENT,2=REQ_SENT,3=RESP_HDR_RECV,4=RESP_OK,5=HTTP_ERR,6=CLOSED_ERR)
//                     1633=err, 1634=req_stream_id, 1635=http_status, 1636=ctype_ok,
//                     1637=accept_ok, 1638=has_clen, 1639=clen, 1640=body_len,
//                     1641=method_ok, 1642=scheme_ok, 1643=path_ok, 1644=auth_ok,
//                     1645=got_end_stream, 1646=hdr_cur, 1647=hdr_end, 1648=hdr_done,
//                     1649=tx_len, 1650=tmp_idx, 1651=tmp_ok, 1652=b64_ok,
//                     1653=rx_cur, 1654=rx_done, 1655=last_goaway_err, 1656=last_rst_err
//   s[2048..2111] : HTTP/2 parsed header & frame parameters
//   s[2112..2559] : HTTP/2 secondary / HPACK static output buffer
//   s[2560..2815] : HTTP/2 connection preface scratch
//   s[3072..4607] : DoH TX HTTP/2 wire frame buffer
//   s[4608..6143] : DoH RX HTTP/2 wire frame buffer
//   s[6144..6655] : Reassembled DoH DNS response body buffer
//   s[6656..6911] : Literal comparison scratch
//   s[7936..7943] : Gate summary (ok, passed, total, last_fail, pos_ok, neg_ok, abi_ok, magic=0x444F4832)
//   s[7944..7975] : Per-check PASS(1)/FAIL(0) flags for checks 1..32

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
// 0  = OK
// DNS: 1=BAD_HDR, 2=TRUNC, 3=PTR_LOOP, 4=BAD_LABEL, 5=NAME_TOO_LONG, 6=BAD_RR
// H2 : 1=BAD_PREFACE, 2=BAD_FRAME_HDR, 3=BAD_SETTINGS, 4=BAD_PING, 5=BAD_GOAWAY,
//      6=ZERO_INC, 7=WIN_OVERFLOW, 8=BAD_RST, 9=BAD_HPACK_IDX
// DoH: 10=BAD_B64URL, 11=BAD_CTYPE, 12=LEN_MISMATCH, 13=TRUNC_DATA,
//      14=RST_STREAM, 15=GOAWAY, 16=BAD_HDRS, 17=STREAM_MISMATCH,
//      18=BAD_STATUS, 19=HTTP_ERROR

// ---------------------------------------------------------------------------
// Part A: RFC 1035 DNS Wire Codec (linear, zero-recursion)
// ---------------------------------------------------------------------------
fn dns_enc_step(s:ints, i:int, src_off:int, src_len:int) -> ints =
  r(s, 1590) != 0 ? s :
  (i == src_len ?
    let cur = r(s, 1595) in
    let lpos = r(s, 1594) in
    let dpos = r(s, 1593) in
    (cur == 0 || cur > 63 ?
      w(w(s, 1590, 1), 1591, 4) :
      w(w(w(w(s, lpos, cur), dpos, 0), 1593, dpos + 1), 1590, 1)) :
    let ch = r(s, src_off + i) in
    (ch == 46 ?
      let cur = r(s, 1595) in
      let lpos = r(s, 1594) in
      let dpos = r(s, 1593) in
      (cur == 0 || cur > 63 ?
        w(w(s, 1590, 1), 1591, 4) :
        w(w(w(w(s, lpos, cur), 1594, dpos), 1593, dpos + 1), 1595, 0)) :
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
    let jumped = r(s, 1605) in
    let eoff = jumped == 0 ? (cur + 1) : r(s, 1606) in
    w(w(s, 1600, 1), 1606, eoff) :
  ((b & 192) == 192 ?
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
    w(w(s, 1600, 1), 1601, 4) :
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
  dns_decode_rr_tail(dns_decode_name(s, pkt_off, pkt_len, start_off, 512), pkt_off, pkt_len);

// ---------------------------------------------------------------------------
// Part B: RFC 4648 Section 5 Base64url (unpadded, strict)
// ---------------------------------------------------------------------------
fn b64u_enc_char(v:int) -> int =
  v < 26 ? (65 + v) :
  (v < 52 ? (97 + v - 26) :
  (v < 62 ? (48 + v - 52) :
  (v == 62 ? 45 : 95)));

fn b64u_dec_val(ch:int) -> int =
  ch >= 65 && ch <= 90 ? (ch - 65) :
  (ch >= 97 && ch <= 122 ? (ch - 97 + 26) :
  (ch >= 48 && ch <= 57 ? (ch - 48 + 52) :
  (ch == 45 ? 62 :
  (ch == 95 ? 63 : -1))));

fn b64u_enc_step(s:ints, i:int, src_off:int, src_len:int, dst_off:int) -> ints =
  let p = i * 3 in
  p >= src_len ? s :
  let rem = src_len - p in
  let b0 = r(s, src_off + p) & 255 in
  let b1 = rem > 1 ? (r(s, src_off + p + 1) & 255) : 0 in
  let b2 = rem > 2 ? (r(s, src_off + p + 2) & 255) : 0 in
  let t = (b0 << 16) | (b1 << 8) | b2 in
  let op = r(s, 1611) in
  let s1 = w(w(s, dst_off + op, b64u_enc_char((t >> 18) & 63)), dst_off + op + 1, b64u_enc_char((t >> 12) & 63)) in
  rem == 1 ?
    w(s1, 1611, op + 2) :
  (rem == 2 ?
    w(w(s1, dst_off + op + 2, b64u_enc_char((t >> 6) & 63)), 1611, op + 3) :
    w(w(w(s1, dst_off + op + 2, b64u_enc_char((t >> 6) & 63)), dst_off + op + 3, b64u_enc_char(t & 63)), 1611, op + 4));

// Encodes src[src_off..src_off+src_len] -> dst[dst_off..]; writes out_len -> 1611, err -> 1610
fn b64u_encode(s:ints, src_off:int, src_len:int, dst_off:int) -> ints =
  src_len < 0 || src_len > 180 ? w(w(s, 1610, 10), 1611, 0) :
  let groups = (src_len + 2) / 3 in
  iterate(b64u_enc_step, groups, w(w(s, 1610, 0), 1611, 0), src_off, src_len, dst_off);

fn b64u_dec_step(s:ints, i:int, src_off:int, src_len:int, dst_off:int) -> ints =
  r(s, 1610) != 0 ? s :
  let p = i * 4 in
  p >= src_len ? s :
  let rem = src_len - p in
  let v0 = b64u_dec_val(r(s, src_off + p) & 255) in
  let v1 = rem > 1 ? b64u_dec_val(r(s, src_off + p + 1) & 255) : -1 in
  let v2 = rem > 2 ? b64u_dec_val(r(s, src_off + p + 2) & 255) : 0 in
  let v3 = rem > 3 ? b64u_dec_val(r(s, src_off + p + 3) & 255) : 0 in
  (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) ? w(s, 1610, 10) :
  let t = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3 in
  let op = r(s, 1611) in
  rem == 2 ?
    ((v1 & 15) != 0 ? w(s, 1610, 10) :
      w(w(s, dst_off + op, (t >> 16) & 255), 1611, op + 1)) :
  (rem == 3 ?
    ((v2 & 3) != 0 ? w(s, 1610, 10) :
      w(w(w(s, dst_off + op, (t >> 16) & 255), dst_off + op + 1, (t >> 8) & 255), 1611, op + 2)) :
    w(w(w(w(s, dst_off + op, (t >> 16) & 255), dst_off + op + 1, (t >> 8) & 255), dst_off + op + 2, t & 255), 1611, op + 3));

// Strictly decodes unpadded base64url; writes out_len -> 1611, err -> 1610 (0=OK, 10=BAD_B64URL)
fn b64u_decode(s:ints, src_off:int, src_len:int, dst_off:int) -> ints =
  src_len < 0 || (src_len % 4) == 1 ? w(w(s, 1610, 10), 1611, 0) :
  let groups = (src_len + 3) / 4 in
  iterate(b64u_dec_step, groups, w(w(s, 1610, 0), 1611, 0), src_off, src_len, dst_off);

// ---------------------------------------------------------------------------
// Part C: RFC 9113 HTTP/2 Binary Frame Codec
// ---------------------------------------------------------------------------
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

fn h2_encode_settings_ack(s:ints, off:int) -> ints =
  h2_encode_header(s, off, 0, 4, 1, 0);

fn h2_ping_echo(s:ints, in_off:int, in_len:int, out_off:int) -> ints =
  let s1 = h2_decode_header(s, in_off, in_len) in
  r(s1, 2052) != 0 || r(s1, 2049) != 6 || r(s1, 2048) != 8 || in_len < 17 ? w(s1, 2052, 4) :
  w(copy_bytes(h2_encode_header(s1, out_off, 8, 6, 1, 0), in_off + 9, out_off + 9, 8), 2053, 17);

fn h2_encode_goaway(s:ints, off:int, last_stream_id:int, err_code:int) -> ints =
  (last_stream_id < 0 || last_stream_id > 2147483647) ? w(s, 2052, 5) :
  w(wr_u32be(wr_u32be(h2_encode_header(s, off, 8, 7, 0, 0), off + 9, last_stream_id), off + 13, err_code), 2053, 17);

fn h2_decode_goaway(s:ints, off:int, avail:int) -> ints =
  avail < 17 ? w(s, 2052, 5) :
  let s1 = h2_decode_header(s, off, avail) in
  r(s1, 2052) != 0 || r(s1, 2049) != 7 || r(s1, 2048) < 8 ? w(s1, 2052, 5) :
  w(w(w(s1, 2054, rd_u32be(s1, off + 9) & 2147483647), 2055, rd_u32be(s1, off + 13)), 2052, 0);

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

fn h2_encode_rst_stream(s:ints, off:int, stream_id:int, err_code:int) -> ints =
  stream_id <= 0 ? w(s, 2052, 8) :
  w(wr_u32be(h2_encode_header(s, off, 4, 3, 0, stream_id), off + 9, err_code), 2053, 13);

fn h2_decode_rst_stream(s:ints, off:int, avail:int) -> ints =
  avail < 13 ? w(s, 2052, 8) :
  let s1 = h2_decode_header(s, off, avail) in
  r(s1, 2052) != 0 || r(s1, 2049) != 3 || r(s1, 2048) != 4 ? w(s1, 2052, 8) :
  w(w(s1, 2054, rd_u32be(s1, off + 9)), 2052, 0);

// ---------------------------------------------------------------------------
// Part D: RFC 8484 DoH Header Block Codec & Decimal Helpers
// TLV format: [name_len (1B), name bytes..., val_len (1B), val bytes...]
// ---------------------------------------------------------------------------
fn wr_lit_method(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(s, o+0, 58), o+1, 109), o+2, 101), o+3, 116), o+4, 104), o+5, 111), o+6, 100);
fn wr_lit_scheme(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(s, o+0, 58), o+1, 115), o+2, 99), o+3, 104), o+4, 101), o+5, 109), o+6, 101);
fn wr_lit_authority(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(s, o+0, 58), o+1, 97), o+2, 117), o+3, 116), o+4, 104), o+5, 111), o+6, 114), o+7, 105), o+8, 116), o+9, 121);
fn wr_lit_path(s:ints, o:int) -> ints =
  w(w(w(w(w(s, o+0, 58), o+1, 112), o+2, 97), o+3, 116), o+4, 104);
fn wr_lit_status(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(s, o+0, 58), o+1, 115), o+2, 116), o+3, 97), o+4, 116), o+5, 117), o+6, 115);
fn wr_lit_ctype(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(s, o+0, 99), o+1, 111), o+2, 110), o+3, 116), o+4, 101), o+5, 110), o+6, 116), o+7, 45), o+8, 116), o+9, 121), o+10, 112), o+11, 101);
fn wr_lit_accept(s:ints, o:int) -> ints =
  w(w(w(w(w(w(s, o+0, 97), o+1, 99), o+2, 99), o+3, 101), o+4, 112), o+5, 116);
fn wr_lit_clen(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, o+0, 99), o+1, 111), o+2, 110), o+3, 116), o+4, 101), o+5, 110), o+6, 116), o+7, 45), o+8, 108), o+9, 101), o+10, 110), o+11, 103), o+12, 116), o+13, 104);

fn wr_lit_dns_msg(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(
    w(w(w(w(w(w(w(w(w(w(w(s,
      o+0, 97), o+1, 112), o+2, 112), o+3, 108), o+4, 105), o+5, 99), o+6, 97), o+7, 116), o+8, 105), o+9, 111), o+10, 110),
    o+11, 47), o+12, 100), o+13, 110), o+14, 115), o+15, 45), o+16, 109), o+17, 101), o+18, 115), o+19, 115), o+20, 97), o+21, 103), o+22, 101);

fn wr_lit_https(s:ints, o:int) -> ints =
  w(w(w(w(w(s, o+0, 104), o+1, 116), o+2, 116), o+3, 112), o+4, 115);
fn wr_lit_post(s:ints, o:int) -> ints =
  w(w(w(w(s, o+0, 80), o+1, 79), o+2, 83), o+3, 84);
fn wr_lit_get(s:ints, o:int) -> ints =
  w(w(w(s, o+0, 71), o+1, 69), o+2, 84);
fn wr_lit_dns_query(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(s, o+0, 47), o+1, 100), o+2, 110), o+3, 115), o+4, 45), o+5, 113), o+6, 117), o+7, 101), o+8, 114), o+9, 121);
fn wr_lit_dns_query_q(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    o+0, 47), o+1, 100), o+2, 110), o+3, 115), o+4, 45), o+5, 113), o+6, 117), o+7, 101), o+8, 114), o+9, 121),
    o+10, 63), o+11, 100), o+12, 110), o+13, 115), o+14, 61);
fn wr_lit_authority_val(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(s, o+0, 100), o+1, 110), o+2, 115), o+3, 46), o+4, 101), o+5, 120), o+6, 97), o+7, 109), o+8, 112), o+9, 108), o+10, 101);
fn wr_lit_text_plain(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(s, o+0, 116), o+1, 101), o+2, 120), o+3, 116), o+4, 47), o+5, 112), o+6, 108), o+7, 97), o+8, 105), o+9, 110);

// Write unsigned decimal integer at off; returns digit count in s[1650]
fn wr_dec_u(s:ints, off:int, v:int) -> ints =
  v < 10 ? w(w(s, off, 48 + v), 1650, 1) :
  (v < 100 ? w(w(w(s, off, 48 + (v / 10)), off + 1, 48 + (v % 10)), 1650, 2) :
  (v < 1000 ?
    w(w(w(w(s, off, 48 + (v / 100)), off + 1, 48 + ((v / 10) % 10)), off + 2, 48 + (v % 10)), 1650, 3) :
    w(w(w(w(w(s, off, 48 + (v / 1000)), off + 1, 48 + ((v / 100) % 10)), off + 2, 48 + ((v / 10) % 10)), off + 3, 48 + (v % 10)), 1650, 4)));

// Strict decimal parse of s[off..off+n]; writes value -> 1650, err -> 1651 (0=OK, 1=BAD)
fn parse_dec_step(s:ints, i:int, off:int) -> ints =
  r(s, 1651) != 0 ? s :
  let ch = r(s, off + i) & 255 in
  (ch < 48 || ch > 57) ? w(s, 1651, 1) :
  w(s, 1650, r(s, 1650) * 10 + (ch - 48));

fn parse_dec_u(s:ints, off:int, n:int) -> ints =
  n <= 0 || n > 6 ? w(w(s, 1650, 0), 1651, 1) :
  iterate(parse_dec_step, n, w(w(s, 1650, 0), 1651, 0), off);

// Check helper: does s[off..off+n] match literal of length lit_len written at 6656?
fn lit_eq(s:ints, off:int, n:int, lit_len:int) -> ints =
  n != lit_len ? w(s, 1651, 0) :
  bytes_eq(s, off, 6656, lit_len, 1651);

// ---------------------------------------------------------------------------
// Part E: DoH Request Builders (RFC 8484 POST & GET)
// ---------------------------------------------------------------------------
fn doh_fsm_reset(s:ints) -> ints = zero_range(s, 1632, 32);

// Build RFC 8484 POST request into TX buffer s[3072..]
// Stream ID must be positive odd (RFC 9113 client-initiated).
// Produces HEADERS (END_HEADERS=0x04) + DATA (END_STREAM=0x01) containing dns_wire[0..dns_len].
fn doh_wr_post_hdrs_a(s:ints) -> ints =
  let s1 = wr_lit_post(wr_lit_method(w(s, 1280, 7), 1281), 1289) in
  let s2 = wr_lit_https(wr_lit_scheme(w(w(s1, 1288, 4), 1293, 7), 1294), 1302) in
  let s3 = wr_lit_authority_val(wr_lit_authority(w(w(s2, 1301, 5), 1307, 10), 1308), 1319) in
  let s4 = wr_lit_dns_query(wr_lit_path(w(w(s3, 1318, 11), 1330, 5), 1331), 1337) in
  w(s4, 1336, 10);

fn doh_wr_post_hdrs_b(s:ints, dns_len:int) -> ints =
  let s1 = wr_lit_dns_msg(wr_lit_ctype(w(s, 1347, 12), 1348), 1361) in
  let s2 = wr_lit_dns_msg(wr_lit_accept(w(w(s1, 1360, 23), 1384, 6), 1385), 1392) in
  let s3 = wr_dec_u(wr_lit_clen(w(w(s2, 1391, 23), 1415, 14), 1416), 1431, dns_len) in
  w(w(s3, 1430, r(s3, 1650)), 1658, (1431 + r(s3, 1650)) - 1280);

fn doh_build_post_frames(s:ints, stream_id:int, dns_off:int, dns_len:int) -> ints =
  let s1 = doh_wr_post_hdrs_b(doh_wr_post_hdrs_a(doh_fsm_reset(s)), dns_len) in
  let hblock_len = r(s1, 1658) in
  let s2 = copy_bytes(h2_encode_header(s1, 3072, hblock_len, 1, 4, stream_id), 1280, 3072 + 9, hblock_len) in
  let off2 = 3072 + 9 + hblock_len in
  let s3 = copy_bytes(h2_encode_header(s2, off2, dns_len, 0, 1, stream_id), dns_off, off2 + 9, dns_len) in
  let total_tx = (off2 - 3072) + 9 + dns_len in
  w(w(w(w(s3, 1632, 2), 1633, 0), 1634, stream_id), 1649, total_tx);

fn doh_build_post_req(s:ints, stream_id:int, dns_off:int, dns_len:int) -> ints =
  (stream_id <= 0 || (stream_id & 1) == 0 || dns_len <= 0 || dns_len > 512) ?
    w(w(s, 1632, 6), 1633, 17) :
    doh_build_post_frames(s, stream_id, dns_off, dns_len);

fn doh_wr_get_hdrs(s:ints, blen:int) -> ints =
  let s1 = wr_lit_get(wr_lit_method(w(s, 1280, 7), 1281), 1289) in
  let s2 = wr_lit_https(wr_lit_scheme(w(w(s1, 1288, 3), 1292, 7), 1293), 1301) in
  let s3 = wr_lit_authority_val(wr_lit_authority(w(w(s2, 1300, 5), 1306, 10), 1307), 1318) in
  let s4 = copy_bytes(wr_lit_dns_query_q(wr_lit_path(w(w(s3, 1317, 11), 1329, 5), 1330), 1336), 1024, 1351, blen) in
  let s5 = wr_lit_dns_msg(wr_lit_accept(w(w(s4, 1335, 15 + blen), 1351 + blen, 6), 1352 + blen), 1359 + blen) in
  w(w(s5, 1358 + blen, 23), 1658, (1382 + blen) - 1280);

fn doh_build_get_frames(s:ints, stream_id:int) -> ints =
  let blen = r(s, 1611) in
  r(s, 1610) != 0 ? w(w(s, 1632, 6), 1633, 10) :
  let s1 = doh_wr_get_hdrs(s, blen) in
  let hblock_len = r(s1, 1658) in
  let s2 = copy_bytes(h2_encode_header(s1, 3072, hblock_len, 1, 5, stream_id), 1280, 3072 + 9, hblock_len) in
  w(w(w(w(s2, 1632, 2), 1633, 0), 1634, stream_id), 1649, 9 + hblock_len);

fn doh_build_get_req(s:ints, stream_id:int, dns_off:int, dns_len:int) -> ints =
  (stream_id <= 0 || (stream_id & 1) == 0 || dns_len <= 0 || dns_len > 160) ?
    w(w(s, 1632, 6), 1633, 17) :
    doh_build_get_frames(b64u_encode(doh_fsm_reset(s), dns_off, dns_len, 1024), stream_id);

// ---------------------------------------------------------------------------
// Part F: DoH Response Header Parser & HTTP/2 Frame Receiver FSM
// ---------------------------------------------------------------------------
fn doh_hdr_status_val(s:ints, voff:int, vlen:int) -> ints =
  let s1 = parse_dec_u(s, voff, vlen) in
  r(s1, 1651) != 0 ? w(w(s1, 1648, 1), 1633, 18) : w(s1, 1635, r(s1, 1650));

fn doh_hdr_ctype_val(s:ints, voff:int, vlen:int) -> ints =
  let s1 = lit_eq(wr_lit_dns_msg(s, 6656), voff, vlen, 23) in
  r(s1, 1651) == 1 ? w(s1, 1636, 1) : w(w(s1, 1648, 1), 1633, 11);

fn doh_hdr_clen_val(s:ints, voff:int, vlen:int) -> ints =
  let s1 = parse_dec_u(s, voff, vlen) in
  r(s1, 1651) != 0 ? w(w(s1, 1648, 1), 1633, 12) : w(w(s1, 1638, 1), 1639, r(s1, 1650));

fn doh_hdr_try_clen(s:ints, noff:int, nlen:int, voff:int, vlen:int) -> ints =
  let s1 = lit_eq(wr_lit_clen(s, 6656), noff, nlen, 14) in
  r(s1, 1651) == 1 ? doh_hdr_clen_val(s1, voff, vlen) : s1;

fn doh_hdr_try_ctype(s:ints, noff:int, nlen:int, voff:int, vlen:int) -> ints =
  let s1 = lit_eq(wr_lit_ctype(s, 6656), noff, nlen, 12) in
  r(s1, 1651) == 1 ? doh_hdr_ctype_val(s1, voff, vlen) : doh_hdr_try_clen(s1, noff, nlen, voff, vlen);

fn doh_parse_resp_hdr_item(s:ints, noff:int, nlen:int, voff:int, vlen:int) -> ints =
  let s1 = lit_eq(wr_lit_status(s, 6656), noff, nlen, 7) in
  r(s1, 1651) == 1 ? doh_hdr_status_val(s1, voff, vlen) : doh_hdr_try_ctype(s1, noff, nlen, voff, vlen);

fn doh_parse_hdr_step(s:ints, _i:int) -> ints =
  r(s, 1648) != 0 ? s :
  let cur = r(s, 1646) in
  let end = r(s, 1647) in
  cur == end ? w(s, 1648, 1) :
  (cur + 1 > end ? w(w(s, 1648, 1), 1633, 16) :
    let nlen = r(s, cur) & 255 in
    let noff = cur + 1 in
    (noff + nlen + 1 > end ? w(w(s, 1648, 1), 1633, 16) :
      let vlen = r(s, noff + nlen) & 255 in
      let voff = noff + nlen + 1 in
      (voff + vlen > end ? w(w(s, 1648, 1), 1633, 16) :
        doh_parse_resp_hdr_item(w(s, 1646, voff + vlen), noff, nlen, voff, vlen))));

fn doh_parse_resp_headers(s:ints, h_off:int, h_len:int) -> ints =
  let s1 = iterate(
    doh_parse_hdr_step, 16,
    w(w(w(w(w(w(w(w(s,
      1646, h_off), 1647, h_off + h_len), 1648, 0),
      1635, 0), 1636, 0), 1638, 0), 1639, 0), 1633, 0)) in
  r(s1, 1633) != 0 ? w(s1, 1632, 6) :
  let st = r(s1, 1635) in
  st == 0 ? w(w(s1, 1632, 6), 1633, 18) :
  (st >= 400 ? w(w(s1, 1632, 5), 1633, 19) :
  (st != 200 ? w(w(s1, 1632, 6), 1633, 18) :
  (r(s1, 1636) != 1 ? w(w(s1, 1632, 6), 1633, 11) :
    w(s1, 1632, 3))));

fn doh_rx_eof(s:ints) -> ints =
  let st = r(s, 1632) in
  st == 4 || st == 5 ? w(s, 1654, 1) : w(w(w(s, 1632, 6), 1633, 13), 1654, 1);

fn doh_rx_rst(s:ints, base:int, avail:int) -> ints =
  let s1 = h2_decode_rst_stream(s, base, avail) in
  w(w(w(w(s1, 1632, 6), 1633, 14), 1656, r(s1, 2054)), 1654, 1);

fn doh_rx_goaway(s:ints, base:int, avail:int) -> ints =
  let s1 = h2_decode_goaway(s, base, avail) in
  w(w(w(w(s1, 1632, 6), 1633, 15), 1655, r(s1, 2055)), 1654, 1);

fn doh_rx_headers(s:ints, cur:int, base:int, flen:int, flags:int) -> ints =
  (flags & 4) == 0 ?
    w(w(w(s, 1632, 6), 1633, 16), 1654, 1) :
    let s1 = doh_parse_resp_headers(w(s, 1653, cur + 9 + flen), base + 9, flen) in
    let st = r(s1, 1632) in
    st == 5 || st == 6 ? w(s1, 1654, 1) : s1;

fn doh_rx_data_end(s:ints, nlen:int) -> ints =
  (r(s, 1638) == 1 && r(s, 1639) != nlen) ?
    w(w(w(s, 1632, 6), 1633, 12), 1654, 1) :
    let s1 = dns_decode_header(s, 6144, nlen) in
    r(s1, 1549) != 0 ?
      w(w(w(s1, 1632, 6), 1633, r(s1, 1549)), 1654, 1) :
      w(w(w(s1, 1632, 4), 1633, 0), 1654, 1);

fn doh_rx_data_ok(s:ints, cur:int, base:int, flen:int, flags:int) -> ints =
  let blen = r(s, 1640) in
  let nlen = blen + flen in
  let end_s = (flags & 1) != 0 ? 1 : 0 in
  let s1 = w(w(w(copy_bytes(s, base + 9, 6144 + blen, flen), 1640, nlen), 1645, end_s), 1653, cur + 9 + flen) in
  end_s == 0 ? s1 : doh_rx_data_end(s1, nlen);

fn doh_rx_data(s:ints, cur:int, base:int, flen:int, flags:int) -> ints =
  r(s, 1632) != 3 ? w(w(w(s, 1632, 6), 1633, 16), 1654, 1) :
  (r(s, 1640) + flen > 512 ? w(w(w(s, 1632, 6), 1633, 2), 1654, 1) :
    doh_rx_data_ok(s, cur, base, flen, flags));

fn doh_rx_stream_frame(s:ints, cur:int, base:int, flen:int, ftype:int, flags:int) -> ints =
  ftype == 1 ? doh_rx_headers(s, cur, base, flen, flags) :
  (ftype == 0 ? doh_rx_data(s, cur, base, flen, flags) :
    w(w(w(s, 1632, 6), 1633, 2), 1654, 1));

fn doh_rx_dispatch(s:ints, cur:int, base:int, avail:int, expected_stream:int) -> ints =
  let flen = r(s, 2048) in
  let ftype = r(s, 2049) in
  let flags = r(s, 2050) in
  let sid = r(s, 2051) in
  ftype == 3 ? doh_rx_rst(s, base, avail) :
  (ftype == 7 ? doh_rx_goaway(s, base, avail) :
  (avail < 9 + flen ? w(w(w(s, 1632, 6), 1633, 13), 1654, 1) :
  (sid != expected_stream ? w(w(w(s, 1632, 6), 1633, 17), 1654, 1) :
    doh_rx_stream_frame(s, cur, base, flen, ftype, flags))));

// Process one HTTP/2 frame in RX buffer s[4608..4608+rx_len] starting at r(s, 1653)
fn doh_rx_frame_step(s:ints, _i:int, rx_len:int, expected_stream:int) -> ints =
  r(s, 1654) != 0 ? s :
  let cur = r(s, 1653) in
  cur == rx_len ? doh_rx_eof(s) :
  let avail = rx_len - cur in
  let base = 4608 + cur in
  let s1 = h2_decode_header(s, base, avail) in
  r(s1, 2052) != 0 ? w(w(w(s1, 1632, 6), 1633, 2), 1654, 1) :
    doh_rx_dispatch(s1, cur, base, avail, expected_stream);

// Receive and validate a complete DoH HTTP/2 response from s[4608..4608+rx_len]
fn doh_recv_response(s:ints, rx_len:int, expected_stream:int) -> ints =
  iterate(
    doh_rx_frame_step, 16,
    w(w(w(w(w(s, 1632, 2), 1633, 0), 1640, 0), 1645, 0), 1653, 0),
    rx_len, expected_stream);

// Helper to write a DoH response HEADERS frame at s[off..], returning new end offset in s[1649]
// ctype_mode: 0=application/dns-message, 1=text/plain, 2=omit content-type
fn doh_wr_hdr_ctype(s:ints, h1:int, ctype_mode:int) -> ints =
  ctype_mode == 0 ?
    w(w(wr_lit_dns_msg(wr_lit_ctype(w(s, h1, 12), h1 + 1), h1 + 14), h1 + 13, 23), 1657, h1 + 37) :
  (ctype_mode == 1 ?
    w(w(wr_lit_text_plain(wr_lit_ctype(w(s, h1, 12), h1 + 1), h1 + 14), h1 + 13, 10), 1657, h1 + 24) :
    w(s, 1657, h1));

fn doh_wr_hdr_clen(s:ints, h2:int, h0:int, clen:int) -> ints =
  clen < 0 ? w(s, 1658, h2 - h0) :
  let s1 = wr_dec_u(wr_lit_clen(w(s, h2, 14), h2 + 1), h2 + 16, clen) in
  let dl = r(s1, 1650) in
  w(w(s1, h2 + 15, dl), 1658, (h2 + 16 + dl) - h0);

fn doh_write_resp_hdrs(s:ints, off:int, stream_id:int, flags:int, status:int, ctype_mode:int, clen:int) -> ints =
  let h0 = 1280 in
  let s1 = wr_dec_u(wr_lit_status(w(s, h0, 7), h0 + 1), h0 + 9, status) in
  let sd = r(s1, 1650) in
  let s2 = doh_wr_hdr_ctype(w(s1, h0 + 8, sd), h0 + 9 + sd, ctype_mode) in
  let h2 = r(s2, 1657) in
  let s3 = doh_wr_hdr_clen(s2, h2, h0, clen) in
  let hlen = r(s3, 1658) in
  let s4 = copy_bytes(h2_encode_header(s3, off, hlen, 1, flags, stream_id), h0, off + 9, hlen) in
  w(s4, 1649, off + 9 + hlen);

// ---------------------------------------------------------------------------
// Test Fixtures
// ---------------------------------------------------------------------------
fn load_example_com(s:ints, off:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(s,
    off+0, 101), off+1, 120), off+2, 97), off+3, 109),
    off+4, 112), off+5, 108), off+6, 101), off+7, 46),
    off+8, 99), off+9, 111), off+10, 109);

fn load_a_resp_dns(s:ints) -> ints =
  let s1 = dns_encode_query(load_example_com(s, 512), 4660, 512, 11, 1, 1) in
  // Set QR=1, RD=1, RA=1 (0x8180), ANCOUNT=1
  let s2 = wr_u16be(wr_u16be(s1, 2, 33152), 6, 1) in
  // A RR: ptr 12, type=1, class=1, ttl=300, rdlen=4, 93.184.216.34 (total 45B)
  w(w(w(w(wr_u16be(wr_u32be(wr_u16be(wr_u16be(w(w(s2, 29, 192), 30, 12), 31, 1), 33, 1), 35, 300), 39, 4),
    41, 93), 42, 184), 43, 216), 44, 34);

fn load_aaaa_resp_dns(s:ints) -> ints =
  let s1 = dns_encode_query(load_example_com(s, 512), 4660, 512, 11, 28, 1) in
  let s2 = wr_u16be(wr_u16be(s1, 2, 33152), 6, 1) in
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(
    wr_u16be(wr_u32be(wr_u16be(wr_u16be(w(w(s2, 29, 192), 30, 12), 31, 28), 33, 1), 35, 600), 39, 16),
    41, 38), 42, 6), 43, 40), 44, 0), 45, 2), 46, 32), 47, 0), 48, 1),
    49, 2), 50, 72), 51, 24), 52, 147), 53, 37), 54, 200), 55, 25), 56, 70);

fn load_txt_resp_dns(s:ints) -> ints =
  let s1 = dns_encode_query(load_example_com(s, 512), 4660, 512, 11, 16, 1) in
  let s2 = wr_u16be(wr_u16be(s1, 2, 33152), 6, 1) in
  w(w(w(w(w(w(w(w(w(w(w(w(
    wr_u16be(wr_u32be(wr_u16be(wr_u16be(w(w(s2, 29, 192), 30, 12), 31, 16), 33, 1), 35, 120), 39, 12),
    41, 11), 42, 118), 43, 61), 44, 115), 45, 112), 46, 102), 47, 49), 48, 32), 49, 45), 50, 97), 51, 108), 52, 108);

fn load_cname_resp_dns(s:ints) -> ints =
  let s1 = dns_encode_query(load_example_com(s, 512), 4660, 512, 11, 5, 1) in
  let s2 = wr_u16be(wr_u16be(s1, 2, 33152), 6, 1) in
  // CNAME rdata: 3 "www" ptr->12 (6B)
  w(w(w(w(w(w(
    wr_u16be(wr_u32be(wr_u16be(wr_u16be(w(w(s2, 29, 192), 30, 12), 31, 5), 33, 1), 35, 300), 39, 6),
    41, 3), 42, 119), 43, 119), 44, 119), 45, 192), 46, 12);

// ---------------------------------------------------------------------------
// Positive & Protocol Checks (1..16) — one check per tiny linear function
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  let s1 = dns_encode_query(load_example_com(s, 512), 4660, 512, 11, 1, 1) in
  rec(s1, 1, (r(s1, 1549) == 0 && r(s1, 1548) == 29 && rd_u16be(s1, 2) == 256) ? 1 : 0);

fn chk_02(s:ints) -> ints =
  let s1 = b64u_encode(s, 0, 29, 1024) in
  rec(s1, 2, (r(s1, 1610) == 0 && r(s1, 1611) == 39 && r(s1, 1024 + 38) != 61) ? 1 : 0);

fn chk_03(s:ints) -> ints =
  let s1 = bytes_eq(b64u_decode(s, 1024, 39, 1152), 0, 1152, 29, 1652) in
  rec(s1, 3, (r(s1, 1610) == 0 && r(s1, 1611) == 29 && r(s1, 1652) == 1) ? 1 : 0);

fn chk_04(s:ints) -> ints =
  let s1 = h2_check_preface(h2_load_preface(s, 2560), 2560, 24) in
  rec(s1, 4, r(s1, 2052) == 0 ? 1 : 0);

fn chk_05(s:ints) -> ints =
  let s1 = h2_decode_header(doh_build_post_req(s, 1, 0, 29), 3072, 164) in
  rec(s1, 5, (r(s1, 1632) == 2 && r(s1, 1633) == 0 && r(s1, 2049) == 1 && r(s1, 2050) == 4 && r(s1, 2051) == 1) ? 1 : 0);

fn chk_06(s:ints) -> ints =
  let s1 = h2_decode_header(s, 3072 + 9 + r(s, 2048), 40) in
  rec(s1, 6, (r(s1, 2049) == 0 && r(s1, 2050) == 1 && r(s1, 2051) == 1 && r(s1, 2048) == 29) ? 1 : 0);

fn chk_07(s:ints) -> ints =
  let s1 = doh_build_get_req(s, 3, 0, 29) in
  let s2 = h2_decode_header(s1, 3072, r(s1, 1649)) in
  rec(s2, 7, (r(s2, 1632) == 2 && r(s2, 1633) == 0 && r(s2, 2049) == 1 && r(s2, 2050) == 5 && r(s2, 2051) == 3) ? 1 : 0);

fn chk_08(s:ints) -> ints =
  let s1 = doh_write_resp_hdrs(s, 4608, 1, 4, 200, 0, 45) in
  let s2 = doh_parse_resp_headers(s1, 4617, r(s1, 1649) - 4617) in
  rec(s2, 8, (r(s2, 1632) == 3 && r(s2, 1635) == 200 && r(s2, 1636) == 1 && r(s2, 1638) == 1 && r(s2, 1639) == 45) ? 1 : 0);

// Helper: append one DATA frame after response HEADERS and call doh_recv_response
fn rx_hdr_and_data(s:ints, dns_len:int, flags:int, clen:int, wire_len:int) -> ints =
  let s1 = doh_write_resp_hdrs(s, 4608, 1, 4, 200, 0, clen) in
  let d0 = r(s1, 1649) in
  let s2 = copy_bytes(h2_encode_header(s1, d0, dns_len, 0, flags, 1), 0, d0 + 9, wire_len) in
  doh_recv_response(w(s2, 1654, 0), (d0 + 9 + wire_len) - 4608, 1);

fn chk_09(s:ints) -> ints =
  let s1 = dns_decode_rr(rx_hdr_and_data(load_a_resp_dns(s), 45, 1, 45, 45), 6144, 45, 29) in
  rec(s1, 9, (r(s1, 1632) == 4 && r(s1, 1633) == 0 && r(s1, 1549) == 0 &&
              r(s1, 1543) == 1 && r(s1, 1545) == 300 && r(s1, 1552) == 93 && r(s1, 1555) == 34) ? 1 : 0);

fn chk_10_frames(s:ints, p1:int) -> ints =
  let s1 = copy_bytes(h2_encode_header(s, p1, 20, 0, 0, 1), 0, p1 + 9, 20) in
  let s2 = copy_bytes(h2_encode_header(s1, p1 + 29, 25, 0, 1, 1), 20, p1 + 38, 25) in
  doh_recv_response(w(s2, 1654, 0), (p1 + 63) - 4608, 1);

fn chk_10(s:ints) -> ints =
  let s1 = doh_write_resp_hdrs(s, 4608, 1, 4, 200, 0, 45) in
  let s2 = dns_decode_rr(chk_10_frames(s1, r(s1, 1649)), 6144, 45, 29) in
  rec(s2, 10, (r(s2, 1632) == 4 && r(s2, 1640) == 45 && r(s2, 1549) == 0 && r(s2, 1552) == 93 && r(s2, 1555) == 34) ? 1 : 0);

fn chk_11(s:ints) -> ints =
  let s1 = dns_decode_rr(rx_hdr_and_data(load_aaaa_resp_dns(s), 57, 1, 57, 57), 6144, 57, 29) in
  rec(s1, 11, (r(s1, 1632) == 4 && r(s1, 1549) == 0 && r(s1, 1543) == 28 && r(s1, 1547) == 16 && r(s1, 1552) == 38 && r(s1, 1567) == 70) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  let s1 = dns_decode_rr(rx_hdr_and_data(load_txt_resp_dns(s), 53, 1, 53, 53), 6144, 53, 29) in
  rec(s1, 12, (r(s1, 1632) == 4 && r(s1, 1549) == 0 && r(s1, 1543) == 16 && r(s1, 1547) == 11 && r(s1, 1568) == 118) ? 1 : 0);

fn chk_13(s:ints) -> ints =
  let s1 = dns_decode_rr(rx_hdr_and_data(load_cname_resp_dns(s), 47, 1, 47, 47), 6144, 47, 29) in
  rec(s1, 13, (r(s1, 1632) == 4 && r(s1, 1549) == 0 && r(s1, 1543) == 5 && r(s1, 1547) == 15 && r(s1, 1568) == 119) ? 1 : 0);

fn chk_14_ping(s:ints) -> ints =
  let s1 = h2_ping_echo(w(w(h2_encode_header(s, 3100, 8, 6, 0, 0), 3109, 171), 3116, 205), 3100, 17, 3120) in
  w(s1, 1660, (r(s1, 2052) == 0 && r(s1, 2053) == 17 && r(s1, 3129) == 171 && r(s1, 3136) == 205) ? 1 : 0);

fn chk_14(s:ints) -> ints =
  let s1 = h2_encode_settings_ack(s, 3072) in
  let s2 = w(s1, 1659, (r(s1, 2052) == 0 && r(s1, 2053) == 9) ? 1 : 0) in
  let s3 = chk_14_ping(s2) in
  let s4 = h2_apply_window_update(h2_encode_window_update(s3, 3150, 0, 1024), 3150, 13, 65535) in
  rec(s4, 14, (r(s4, 1659) == 1 && r(s4, 1660) == 1 && r(s4, 2052) == 0 && r(s4, 2055) == 66559) ? 1 : 0);

fn rx_hdr_only(s:ints, sid:int, flags:int, status:int, ctype_mode:int, clen:int) -> ints =
  let s1 = doh_write_resp_hdrs(s, 4608, sid, flags, status, ctype_mode, clen) in
  doh_recv_response(w(s1, 1654, 0), r(s1, 1649) - 4608, 1);

fn chk_15(s:ints) -> ints =
  let s1 = rx_hdr_only(s, 1, 5, 400, 0, 0) in
  rec(s1, 15, (r(s1, 1632) == 5 && r(s1, 1633) == 19 && r(s1, 1635) == 400) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  let s1 = rx_hdr_only(s, 1, 5, 415, 0, 0) in
  let s2 = w(s1, 1659, (r(s1, 1632) == 5 && r(s1, 1635) == 415) ? 1 : 0) in
  let s3 = rx_hdr_only(s2, 1, 5, 500, 0, 0) in
  rec(s3, 16, (r(s3, 1659) == 1 && r(s3, 1632) == 5 && r(s3, 1635) == 500) ? 1 : 0);

// ---------------------------------------------------------------------------
// Negative Fail-Closed Checks (17..32)
// ---------------------------------------------------------------------------
fn chk_17(s:ints) -> ints =
  let s1 = rx_hdr_only(s, 1, 4, 200, 1, 45) in
  rec(s1, 17, (r(s1, 1632) == 6 && r(s1, 1633) == 11) ? 1 : 0);

fn chk_18(s:ints) -> ints =
  let s1 = rx_hdr_only(s, 1, 4, 200, 2, 45) in
  rec(s1, 18, (r(s1, 1632) == 6 && r(s1, 1633) == 11) ? 1 : 0);

fn chk_19(s:ints) -> ints =
  let s1 = rx_hdr_and_data(load_a_resp_dns(s), 45, 1, 46, 45) in
  rec(s1, 19, (r(s1, 1632) == 6 && r(s1, 1633) == 12) ? 1 : 0);

fn chk_20(s:ints) -> ints =
  let s1 = rx_hdr_and_data(s, 45, 1, 40, 45) in
  rec(s1, 20, (r(s1, 1632) == 6 && r(s1, 1633) == 12) ? 1 : 0);

fn chk_21(s:ints) -> ints =
  let s1 = rx_hdr_and_data(s, 45, 1, 45, 30) in
  rec(s1, 21, (r(s1, 1632) == 6 && r(s1, 1633) == 13) ? 1 : 0);

fn chk_22(s:ints) -> ints =
  let s1 = rx_hdr_and_data(s, 20, 0, 45, 20) in
  rec(s1, 22, (r(s1, 1632) == 6 && r(s1, 1633) == 13) ? 1 : 0);

fn chk_23(s:ints) -> ints =
  let s1 = rx_hdr_and_data(w(w(s, 12, 192), 13, 12), 16, 1, 16, 16) in
  let s2 = dns_decode_name(s1, 6144, 16, 12, 512) in
  rec(s2, 23, (r(s2, 1632) == 4 && r(s2, 1549) == 3 && r(s2, 1542) == 16) ? 1 : 0);

fn chk_24(s:ints) -> ints =
  let s1 = dns_decode_name(w(w(w(w(s, 12, 192), 13, 14), 14, 192), 15, 12), 0, 16, 12, 512) in
  rec(s1, 24, (r(s1, 1549) == 3 && r(s1, 1542) == 16) ? 1 : 0);

fn chk_25(s:ints) -> ints =
  let s1 = doh_recv_response(w(h2_encode_rst_stream(s, 4608, 1, 8), 1654, 0), 13, 1) in
  rec(s1, 25, (r(s1, 1632) == 6 && r(s1, 1633) == 14 && r(s1, 1656) == 8) ? 1 : 0);

fn chk_26(s:ints) -> ints =
  let s1 = h2_decode_rst_stream(w(wr_u32be(w(w(wr_u24be(s, 4608, 3), 4611, 3), 4612, 0), 4613, 1), 4617, 0), 4608, 12) in
  rec(s1, 26, r(s1, 2052) == 8 ? 1 : 0);

fn chk_27(s:ints) -> ints =
  let s1 = doh_recv_response(w(h2_encode_goaway(s, 4608, 0, 0), 1654, 0), 17, 1) in
  rec(s1, 27, (r(s1, 1632) == 6 && r(s1, 1633) == 15 && r(s1, 1655) == 0) ? 1 : 0);

fn chk_28(s:ints) -> ints =
  let s1 = h2_decode_goaway(w(w(wr_u24be(s, 4608, 7), 4611, 7), 4612, 0), 4608, 16) in
  rec(s1, 28, r(s1, 2052) == 5 ? 1 : 0);

fn chk_29(s:ints) -> ints =
  let s1 = h2_decode_header(wr_u32be(w(w(wr_u24be(s, 4608, 16385), 4611, 0), 4612, 0), 4613, 1), 4608, 9) in
  rec(s1, 29, r(s1, 2052) == 2 ? 1 : 0);

fn chk_30(s:ints) -> ints =
  let s1 = rx_hdr_only(s, 1, 0, 200, 0, 45) in
  rec(s1, 30, (r(s1, 1632) == 6 && r(s1, 1633) == 16) ? 1 : 0);

fn chk_31(s:ints) -> ints =
  let s1 = rx_hdr_only(s, 3, 4, 200, 0, 45) in
  let ok_sm = (r(s1, 1632) == 6 && r(s1, 1633) == 17) ? 1 : 0 in
  let s2 = doh_build_post_req(s1, 2, 0, 29) in
  rec(s2, 31, (ok_sm == 1 && r(s2, 1632) == 6 && r(s2, 1633) == 17) ? 1 : 0);

fn chk_32(s:ints) -> ints =
  let e_pad = r(b64u_decode(w(w(w(w(s, 1024, 65), 1025, 66), 1026, 61), 1027, 61), 1024, 4, 1152), 1610) in
  let e_pls = r(b64u_decode(w(w(w(w(s, 1024, 65), 1025, 43), 1026, 66), 1027, 67), 1024, 4, 1152), 1610) in
  let e_len = r(b64u_decode(w(s, 1024, 65), 1024, 1, 1152), 1610) in
  let s1 = rx_hdr_and_data(s, 8, 1, 8, 8) in
  rec(s1, 32, (e_pad == 10 && e_pls == 10 && e_len == 10 && r(s1, 1632) == 6 && r(s1, 1633) == 2) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 16, w(s, 1599, 0), 7944, 1599) in
  let s2 = iterate(sum_range_step, 16, w(s1, 1598, 0), 7960, 1598) in
  let pos_ok = r(s2, 1599) == 16 ? 1 : 0 in
  let neg_ok = r(s2, 1598) == 16 ? 1 : 0 in
  let passed = r(s2, 7937) in
  let total = r(s2, 7938) in
  let ok = (passed == 32 && total == 32 && pos_ok == 1 && neg_ok == 1) ? 1 : 0 in
  // magic = 0x444F4832 ("DOH2") = 1146046514
  w(w(w(w(w(s2, 7936, ok), 7940, pos_ok), 7941, neg_ok), 7942, 1), 7943, 1146046514);

fn run_pos_a(s:ints) -> ints = chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))));
fn run_pos_b(s:ints) -> ints = chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(s))))))));
fn run_neg_a(s:ints) -> ints = chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(s))))))));
fn run_neg_b(s:ints) -> ints = chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(s))))))));

fn main(s:ints) -> ints =
  finish(run_neg_b(run_neg_a(run_pos_b(run_pos_a(zero_range(s, 7936, 40))))));
