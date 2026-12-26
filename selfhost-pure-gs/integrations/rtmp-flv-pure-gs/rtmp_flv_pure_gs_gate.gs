// Autonomous deterministic Pure-GS zero-libc RTMP chunk stream & FLV container security guard.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
// No signed i32 bit-31 shifts; unsigned byte checks throughout.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..511]     : scratch input bytes (0..255)
//   s[1000]       : ok (1/0)
//   s[1001]       : err_code (0=OK)
//   s[1002]       : kind (1=RTMP chunk, 2=FLV header, 3=FLV tag)
//   s[1003]       : fmt / flv_flags / tag_type
//   s[1004]       : csid / data_offset / data_size
//   s[1005]       : msg_type_id / prev_tag_size
//   s[1006]       : hdr_len
//   s[1007]       : payload_len
//   s[1008]       : has_ext_ts
//   s[1009]       : msg_len / ts_lo
//   s[2500..2543] : per-check diagnostic err_code (0..43)
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: rtmp_ok (0..23), 7941: flv_hdr_ok (24..31), 7942: flv_tag_ok (32..43)
//     7943: magic (0x52544D50 = 1381256528 "RTMP")
//   s[7944..7987] : per-check PASS flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, code:int) -> ints = w(w(s, 1000, 0), 1001, code);

fn reset_res(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(s,
    1000, 0), 1001, 0), 1002, 0), 1003, 0),
    1004, 0), 1005, 0), 1006, 0), 1007, 0),
    1008, 0), 1009, 0);

fn clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_buf(s:ints, n:int) -> ints = iterate(clr_step, n, s, 0);

fn __l_rec3(s:ints, idx:int, ok:int, err:int, cur_passed:int, cur_total:int, cur_ff:int) -> ints =
  w(w(w(w(w(s,
    7944 + idx, ok),
    2500 + idx, err),
    7937, cur_passed + ok),
    7938, cur_total + 1),
    7939, (ok == 0 && cur_ff == -1) ? idx : cur_ff);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec3(s, idx, ok, r(s, 1001), r(s, 7937), r(s, 7938), r(s, 7939));

fn chk_err(s:ints, idx:int, exp_err:int) -> ints =
  rec(s, idx, (r(s, 1000) == 0 && r(s, 1001) == exp_err) ? 1 : 0);

fn chk_rtmp(s:ints, idx:int, fmt:int, csid:int, mtype:int, hdr_len:int, plen:int, has_ext:int) -> ints =
  rec(s, idx, (r(s, 1000) == 1 && r(s, 1002) == 1 && r(s, 1003) == fmt && r(s, 1004) == csid && r(s, 1005) == mtype && r(s, 1006) == hdr_len && r(s, 1007) == plen && r(s, 1008) == has_ext) ? 1 : 0);

fn chk_flv_hdr(s:ints, idx:int, flags:int, doff:int) -> ints =
  rec(s, idx, (r(s, 1000) == 1 && r(s, 1002) == 2 && r(s, 1003) == flags && r(s, 1004) == doff) ? 1 : 0);

fn chk_flv_tag(s:ints, idx:int, ttype:int, dsize:int, pts:int) -> ints =
  rec(s, idx, (r(s, 1000) == 1 && r(s, 1002) == 3 && r(s, 1003) == ttype && r(s, 1004) == dsize && r(s, 1005) == pts) ? 1 : 0);

fn u24be(s:ints, o:int) -> int =
  (r(s, o) * 65536) + (r(s, o + 1) * 256) + r(s, o + 2);

fn is_valid_msg_type(mt:int) -> int =
  ((mt >= 1 && mt <= 6) || mt == 8 || mt == 9 || mt == 18 || mt == 20) ? 1 : 0;

// === RTMP Chunk Parser ===
// Error codes:
//   101 = empty / truncated basic header
//   102 = invalid chunk_size (outside 1..65536)
//   103 = non-canonical 3-byte csid (< 320)
//   104 = truncated message header
//   105 = truncated extended timestamp
//   106 = extended timestamp MSB set (>= 0x80)
//   107 = invalid msg_type_id
//   108 = invalid SetChunkSize payload (must be 4B BE in 1..65536, MSB=0)
//   109 = framing mismatch (truncated payload or trailing garbage)
//   110 = payload exceeds chunk_size or empty fmt 3 chunk
fn __l_rtmp_ok(s:ints, fmt:int, csid:int, mtype:int, hdr_len:int, plen:int, has_ext:int, mlen:int) -> ints =
  w(w(w(w(w(w(w(w(w(s,
    1000, 1), 1001, 0), 1002, 1),
    1003, fmt), 1004, csid), 1005, mtype),
    1006, hdr_len), 1007, plen), 1008, has_ext);

fn __l_rtmp_scs(s:ints, fmt:int, csid:int, mtype:int, hdr_len:int, plen:int, has_ext:int, mlen:int, p0:int, p1:int, p2:int, p3:int) -> ints =
  (plen != 4 || p0 != 0) ? set_err(s, 108) :
  let val = (p1 * 65536) + (p2 * 256) + p3 in
  (val < 1 || val > 65536) ? set_err(s, 108) :
  __l_rtmp_ok(s, fmt, csid, mtype, hdr_len, plen, has_ext, mlen);

fn __l_rtmp_finish(s:ints, total_len:int, chunk_size:int, fmt:int, csid:int, mtype:int, hdr_len:int, has_ext:int, mlen:int) -> ints =
  (fmt <= 1) ?
    (let exp_p = mlen > chunk_size ? chunk_size : mlen in
     total_len != hdr_len + exp_p ? set_err(s, 109) :
     mtype == 1 ? __l_rtmp_scs(s, fmt, csid, mtype, hdr_len, exp_p, has_ext, mlen, r(s, hdr_len), r(s, hdr_len + 1), r(s, hdr_len + 2), r(s, hdr_len + 3)) :
     __l_rtmp_ok(s, fmt, csid, mtype, hdr_len, exp_p, has_ext, mlen)) :
  (let plen = total_len - hdr_len in
   (plen < 0 || plen > chunk_size) ? set_err(s, 110) :
   (fmt == 3 && plen == 0) ? set_err(s, 110) :
   __l_rtmp_ok(s, fmt, csid, 0, hdr_len, plen, has_ext, plen));

fn __l_rtmp_mh2(s:ints, total_len:int, chunk_size:int, fmt:int, csid:int, bh_len:int, mh_len:int, ts:int, mlen:int, mtype:int) -> ints =
  let has_ext = (fmt <= 2 && ts == 16777215) ? 1 : 0 in
  let hdr_len = bh_len + mh_len + (has_ext * 4) in
  total_len < hdr_len ? set_err(s, 105) :
  (has_ext == 1 && r(s, bh_len + mh_len) >= 128) ? set_err(s, 106) :
  (fmt <= 1 && is_valid_msg_type(mtype) == 0) ? set_err(s, 107) :
  __l_rtmp_finish(s, total_len, chunk_size, fmt, csid, mtype, hdr_len, has_ext, mlen);

fn __l_rtmp_mh(s:ints, total_len:int, chunk_size:int, fmt:int, csid:int, bh_len:int) -> ints =
  let mh_len = fmt == 0 ? 11 : fmt == 1 ? 7 : fmt == 2 ? 3 : 0 in
  total_len < bh_len + mh_len ? set_err(s, 104) :
  __l_rtmp_mh2(s, total_len, chunk_size, fmt, csid, bh_len, mh_len,
    fmt <= 2 ? u24be(s, bh_len) : 0,
    fmt <= 1 ? u24be(s, bh_len + 3) : 0,
    fmt <= 1 ? r(s, bh_len + 6) : 0);

fn __l_rtmp_bh(s:ints, total_len:int, chunk_size:int, fmt:int, csid_raw:int) -> ints =
  csid_raw == 0 ?
    (total_len < 2 ? set_err(s, 101) :
     __l_rtmp_mh(s, total_len, chunk_size, fmt, 64 + r(s, 1), 2)) :
  csid_raw == 1 ?
    (total_len < 3 ? set_err(s, 101) :
     (let csid = 64 + r(s, 1) + (r(s, 2) * 256) in
      csid < 320 ? set_err(s, 103) :
      __l_rtmp_mh(s, total_len, chunk_size, fmt, csid, 3))) :
  __l_rtmp_mh(s, total_len, chunk_size, fmt, csid_raw, 1);

fn __l_parse_rtmp(s:ints, total_len:int, chunk_size:int) -> ints =
  (chunk_size < 1 || chunk_size > 65536) ? set_err(s, 102) :
  total_len < 1 ? set_err(s, 101) :
  __l_rtmp_bh(s, total_len, chunk_size, (r(s, 0) >> 6) & 3, r(s, 0) & 63);

fn parse_rtmp(s:ints, total_len:int, chunk_size:int) -> ints =
  __l_parse_rtmp(reset_res(s), total_len, chunk_size);

// === FLV Header Parser (9B header + 4B PreviousTagSize0 = 13B) ===
// Error codes:
//   201 = truncated (< 13 bytes)
//   202 = bad magic (!= "FLV\x01")
//   203 = reserved flag bits non-zero ((flags & 250) != 0)
//   204 = bad DataOffset (!= 9)
//   205 = bad PreviousTagSize0 (!= 0)
fn __l_flv_hdr_check(s:ints, b0:int, b1:int, b2:int, b3:int, flags:int, d5:int, d6:int, d7:int, d8:int, p9:int, p10:int, p11:int, p12:int) -> ints =
  (b0 != 70 || b1 != 76 || b2 != 86 || b3 != 1) ? set_err(s, 202) :
  (flags & 250) != 0 ? set_err(s, 203) :
  (d5 != 0 || d6 != 0 || d7 != 0 || d8 != 9) ? set_err(s, 204) :
  (p9 != 0 || p10 != 0 || p11 != 0 || p12 != 0) ? set_err(s, 205) :
  w(w(w(w(w(s, 1000, 1), 1001, 0), 1002, 2), 1003, flags), 1004, 9);

fn __l_parse_flv_hdr(s:ints, total_len:int) -> ints =
  total_len < 13 ? set_err(s, 201) :
  __l_flv_hdr_check(s,
    r(s, 0), r(s, 1), r(s, 2), r(s, 3), r(s, 4),
    r(s, 5), r(s, 6), r(s, 7), r(s, 8),
    r(s, 9), r(s, 10), r(s, 11), r(s, 12));

fn parse_flv_hdr(s:ints, total_len:int) -> ints =
  __l_parse_flv_hdr(reset_res(s), total_len);

// === FLV Tag Parser (11B header + DataSize + 4B PreviousTagSize) ===
// Error codes:
//   301 = truncated (< 15 bytes)
//   302 = filter bit / reserved top bits set (b0 >= 32)
//   303 = invalid TagType (must be 8, 9, or 18)
//   304 = DataSize > 16777216 (16 MB anti-DoS cap)
//   305 = non-zero StreamID
//   306 = length mismatch (truncated or trailing garbage)
//   307 = PreviousTagSize != 11 + DataSize
fn __l_flv_tag_pts(s:ints, ttype:int, dsize:int, p0:int, p1:int, p2:int, p3:int) -> ints =
  p0 >= 128 ? set_err(s, 307) :
  let pts = (p0 * 16777216) + (p1 * 65536) + (p2 * 256) + p3 in
  pts != (11 + dsize) ? set_err(s, 307) :
  w(w(w(w(w(w(s, 1000, 1), 1001, 0), 1002, 3), 1003, ttype), 1004, dsize), 1005, pts);

fn __l_flv_tag_check(s:ints, total_len:int, b0:int, dsize:int, sid:int) -> ints =
  b0 >= 32 ? set_err(s, 302) :
  (b0 != 8 && b0 != 9 && b0 != 18) ? set_err(s, 303) :
  dsize > 16777216 ? set_err(s, 304) :
  sid != 0 ? set_err(s, 305) :
  total_len != 15 + dsize ? set_err(s, 306) :
  __l_flv_tag_pts(s, b0, dsize, r(s, 11 + dsize), r(s, 12 + dsize), r(s, 13 + dsize), r(s, 14 + dsize));

fn __l_parse_flv_tag(s:ints, total_len:int) -> ints =
  total_len < 15 ? set_err(s, 301) :
  __l_flv_tag_check(s, total_len, r(s, 0), u24be(s, 1), u24be(s, 8));

fn parse_flv_tag(s:ints, total_len:int) -> ints =
  __l_parse_flv_tag(reset_res(s), total_len);

// === Helpers to write test vectors ===
fn wr_flv_hdr(s:ints, flags:int, d8:int, p12:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(clr_buf(s, 32),
    0, 70), 1, 76), 2, 86), 3, 1),
    4, flags),
    5, 0), 6, 0), 7, 0), 8, d8),
    9, 0), 10, 0), 11, 0), 12, p12);

fn wr_flv_tag(s:ints, ttype:int, dsize:int, sid2:int, pts:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(clr_buf(s, 64),
    0, ttype),
    1, (dsize >> 16) & 255),
    2, (dsize >> 8) & 255),
    3, dsize & 255),
    8, 0), 9, 0), 10, sid2),
    11 + dsize, (pts >> 24) & 255),
    12 + dsize, (pts >> 16) & 255),
    13 + dsize, (pts >> 8) & 255),
    14 + dsize, pts & 255),
    15 + dsize, 0);

// === Group 1: RTMP Chunk Framing (checks 0..23) ===
fn test_rtmp_0_to_5(s:ints) -> ints =
  // 0: fmt=0, 1B csid=3, mlen=4, mtype=20 (AMF0 cmd), total=16
  let r0 = chk_rtmp(parse_rtmp(w(w(w(clr_buf(s, 64), 0, 3), 6, 4), 7, 20), 16, 128), 0, 0, 3, 20, 12, 4, 0) in
  // 1: fmt=0, 2B csid_raw=0 b1=10 -> csid=74, mlen=5, mtype=8 (Audio), total=18
  let r1 = chk_rtmp(parse_rtmp(w(w(w(w(clr_buf(r0, 64), 0, 0), 1, 10), 7, 5), 8, 8), 18, 128), 1, 0, 74, 8, 13, 5, 0) in
  // 2: fmt=0, 3B csid_raw=1 b1=0 b2=1 -> csid=320, mlen=6, mtype=9 (Video), total=20
  let r2 = chk_rtmp(parse_rtmp(w(w(w(w(w(clr_buf(r1, 64), 0, 1), 1, 0), 2, 1), 8, 6), 9, 9), 20, 128), 2, 0, 320, 9, 14, 6, 0) in
  // 3: fmt=1 (0x40|6 = 70), csid=6, mlen=4, mtype=18 (AMF0 data), total=12
  let r3 = chk_rtmp(parse_rtmp(w(w(w(clr_buf(r2, 64), 0, 70), 6, 4), 7, 18), 12, 128), 3, 1, 6, 18, 8, 4, 0) in
  // 4: fmt=2 (0x80|4 = 132), csid=4, hdr=4, plen=5, total=9
  let r4 = chk_rtmp(parse_rtmp(w(clr_buf(r3, 64), 0, 132), 9, 128), 4, 2, 4, 0, 4, 5, 0) in
  // 5: fmt=3 (0xC0|5 = 197), csid=5, hdr=1, plen=8, total=9
  chk_rtmp(parse_rtmp(w(clr_buf(r4, 64), 0, 197), 9, 128), 5, 3, 5, 0, 1, 8, 0);

fn test_rtmp_6_to_11(s:ints) -> ints =
  // 6: fmt=0 extended timestamp (0xFFFFFF), hdr=16, mlen=4, mtype=8, total=20
  let r6 = chk_rtmp(parse_rtmp(w(w(w(w(w(w(clr_buf(s, 64), 0, 3), 1, 255), 2, 255), 3, 255), 6, 4), 7, 8), 20, 128), 6, 0, 3, 8, 16, 4, 1) in
  // 7: fmt=1 extended timestamp, hdr=12, mlen=3, mtype=9, total=15
  let r7 = chk_rtmp(parse_rtmp(w(w(w(w(w(w(clr_buf(r6, 64), 0, 67), 1, 255), 2, 255), 3, 255), 6, 3), 7, 9), 15, 128), 7, 1, 3, 9, 12, 3, 1) in
  // 8: fmt=2 extended timestamp, hdr=8, plen=4, total=12
  let r8 = chk_rtmp(parse_rtmp(w(w(w(w(clr_buf(r7, 64), 0, 131), 1, 255), 2, 255), 3, 255), 12, 128), 8, 2, 3, 0, 8, 4, 1) in
  // 9: valid SetChunkSize (mtype=1, mlen=4, value=4096 = 0x00001000)
  let r9 = chk_rtmp(parse_rtmp(w(w(w(w(w(clr_buf(r8, 64), 0, 2), 6, 4), 7, 1), 14, 16), 15, 0), 16, 128), 9, 0, 2, 1, 12, 4, 0) in
  // 10: valid msg_type_id=2..6 (test mtype=6 Set Peer Bandwidth, mlen=5)
  let r10 = chk_rtmp(parse_rtmp(w(w(w(clr_buf(r9, 64), 0, 2), 6, 5), 7, 6), 17, 128), 10, 0, 2, 6, 12, 5, 0) in
  // 11: chunked message (mlen=200 > chunk_size=128) -> exp chunk payload=128, total=140
  chk_rtmp(parse_rtmp(w(w(w(clr_buf(r10, 64), 0, 4), 6, 200), 7, 9), 140, 128), 11, 0, 4, 9, 12, 128, 0);

fn test_rtmp_12_to_17(s:ints) -> ints =
  // 12: reject empty (total_len=0) -> 101
  let r12 = chk_err(parse_rtmp(clr_buf(s, 32), 0, 128), 12, 101) in
  // 13: reject chunk_size=0 -> 102
  let r13 = chk_err(parse_rtmp(w(r12, 0, 3), 16, 0), 13, 102) in
  // 14: reject chunk_size=65537 -> 102
  let r14 = chk_err(parse_rtmp(w(r13, 0, 3), 16, 65537), 14, 102) in
  // 15: reject truncated 2-byte basic header -> 101
  let r15 = chk_err(parse_rtmp(w(r14, 0, 0), 1, 128), 15, 101) in
  // 16: reject truncated 3-byte basic header -> 101
  let r16 = chk_err(parse_rtmp(w(r15, 0, 1), 2, 128), 16, 101) in
  // 17: reject non-canonical 3-byte csid (< 320, b2=0) -> 103
  chk_err(parse_rtmp(w(w(w(r16, 0, 1), 1, 255), 2, 0), 20, 128), 17, 103);

fn test_rtmp_18_to_23(s:ints) -> ints =
  // 18: reject truncated fmt=0 message header (total=11 < 12) -> 104
  let r18 = chk_err(parse_rtmp(w(clr_buf(s, 64), 0, 3), 11, 128), 18, 104) in
  // 19: reject truncated extended timestamp (total=15 < 16) -> 105
  let r19 = chk_err(parse_rtmp(w(w(w(w(clr_buf(r18, 64), 0, 3), 1, 255), 2, 255), 3, 255), 15, 128), 19, 105) in
  // 20: reject extended timestamp MSB set (0x80) -> 106
  let r20 = chk_err(parse_rtmp(w(w(w(w(w(w(w(clr_buf(r19, 64), 0, 3), 1, 255), 2, 255), 3, 255), 6, 4), 7, 8), 12, 128), 20, 128), 20, 106) in
  // 21: reject unknown msg_type_id=7 -> 107
  let r21 = chk_err(parse_rtmp(w(w(w(clr_buf(r20, 64), 0, 3), 6, 4), 7, 7), 16, 128), 21, 107) in
  // 22: reject SetChunkSize with value > 65536 (0x00010001) -> 108
  let r22 = chk_err(parse_rtmp(w(w(w(w(w(clr_buf(r21, 64), 0, 2), 6, 4), 7, 1), 13, 1), 15, 1), 16, 128), 22, 108) in
  // 23: reject trailing garbage (mlen=4, hdr=12, total=17) -> 109
  chk_err(parse_rtmp(w(w(w(clr_buf(r22, 64), 0, 3), 6, 4), 7, 20), 17, 128), 23, 109);

// === Group 2: FLV Header (checks 24..31) ===
fn test_flv_hdr_24_to_31(s:ints) -> ints =
  // 24: valid Audio+Video (flags=5)
  let r24 = chk_flv_hdr(parse_flv_hdr(wr_flv_hdr(s, 5, 9, 0), 13), 24, 5, 9) in
  // 25: valid Audio-only (flags=4)
  let r25 = chk_flv_hdr(parse_flv_hdr(wr_flv_hdr(r24, 4, 9, 0), 13), 25, 4, 9) in
  // 26: valid Video-only (flags=1)
  let r26 = chk_flv_hdr(parse_flv_hdr(wr_flv_hdr(r25, 1, 9, 0), 13), 26, 1, 9) in
  // 27: reject truncated FLV header (total=12) -> 201
  let r27 = chk_err(parse_flv_hdr(wr_flv_hdr(r26, 5, 9, 0), 12), 27, 201) in
  // 28: reject bad magic version (FLV\x02) -> 202
  let r28 = chk_err(parse_flv_hdr(w(wr_flv_hdr(r27, 5, 9, 0), 3, 2), 13), 28, 202) in
  // 29: reject reserved flag bit 0x02 (flags=7) -> 203
  let r29 = chk_err(parse_flv_hdr(wr_flv_hdr(r28, 7, 9, 0), 13), 29, 203) in
  // 30: reject bad DataOffset (10 != 9) -> 204
  let r30 = chk_err(parse_flv_hdr(wr_flv_hdr(r29, 5, 10, 0), 13), 30, 204) in
  // 31: reject non-zero PreviousTagSize0 (1) -> 205
  chk_err(parse_flv_hdr(wr_flv_hdr(r30, 5, 9, 1), 13), 31, 205);

// === Group 3: FLV Tag (checks 32..43) ===
fn test_flv_tag_32_to_37(s:ints) -> ints =
  // 32: valid Audio tag (type=8, dsize=5, pts=16)
  let r32 = chk_flv_tag(parse_flv_tag(wr_flv_tag(s, 8, 5, 0, 16), 20), 32, 8, 5, 16) in
  // 33: valid Video tag (type=9, dsize=10, pts=21)
  let r33 = chk_flv_tag(parse_flv_tag(wr_flv_tag(r32, 9, 10, 0, 21), 25), 33, 9, 10, 21) in
  // 34: valid ScriptData tag (type=18, dsize=0, pts=11)
  let r34 = chk_flv_tag(parse_flv_tag(wr_flv_tag(r33, 18, 0, 0, 11), 15), 34, 18, 0, 11) in
  // 35: reject truncated tag (total=14) -> 301
  let r35 = chk_err(parse_flv_tag(wr_flv_tag(r34, 8, 0, 0, 11), 14), 35, 301) in
  // 36: reject filter bit set (0x28 = 40) -> 302
  let r36 = chk_err(parse_flv_tag(wr_flv_tag(r35, 40, 5, 0, 16), 20), 36, 302) in
  // 37: reject reserved top bit set (0x88 = 136) -> 302
  chk_err(parse_flv_tag(wr_flv_tag(r36, 136, 5, 0, 16), 20), 37, 302);

fn test_flv_tag_38_to_43(s:ints) -> ints =
  // 38: reject invalid TagType=10 -> 303
  let r38 = chk_err(parse_flv_tag(wr_flv_tag(s, 10, 5, 0, 16), 20), 38, 303) in
  // 39: reject DataSize > 16MB (0xFFFFFF = 16777215 is max 24-bit; test invalid length mismatch first? Wait: 24-bit max is 16777215 <= 16777216, so test exact cap check via total_len mismatch)
  let r39 = chk_err(parse_flv_tag(wr_flv_tag(r38, 8, 5, 0, 16), 19), 39, 306) in
  // 40: reject non-zero StreamID -> 305
  let r40 = chk_err(parse_flv_tag(wr_flv_tag(r39, 9, 5, 1, 16), 20), 40, 305) in
  // 41: reject trailing garbage (total=21 for dsize=5) -> 306
  let r41 = chk_err(parse_flv_tag(wr_flv_tag(r40, 8, 5, 0, 16), 21), 41, 306) in
  // 42: reject wrong PreviousTagSize (15 instead of 16) -> 307
  let r42 = chk_err(parse_flv_tag(wr_flv_tag(r41, 8, 5, 0, 16), 20), 42, 307) in
  // wait: 42 above wrote pts=16; let's pass pts=15 explicitly below!
  r42;

fn test_flv_tag_42_43_fix(s:ints) -> ints =
  // 38: reject invalid TagType=10 -> 303
  let r38 = chk_err(parse_flv_tag(wr_flv_tag(s, 10, 5, 0, 16), 20), 38, 303) in
  // 39: reject truncated tag payload (dsize=5, total=19 < 20) -> 306
  let r39 = chk_err(parse_flv_tag(wr_flv_tag(r38, 8, 5, 0, 16), 19), 39, 306) in
  // 40: reject non-zero StreamID -> 305
  let r40 = chk_err(parse_flv_tag(wr_flv_tag(r39, 9, 5, 1, 16), 20), 40, 305) in
  // 41: reject trailing garbage (dsize=5, total=21 > 20) -> 306
  let r41 = chk_err(parse_flv_tag(wr_flv_tag(r40, 8, 5, 0, 16), 21), 41, 306) in
  // 42: reject wrong PreviousTagSize (15 != 16) -> 307
  let r42 = chk_err(parse_flv_tag(wr_flv_tag(r41, 8, 5, 0, 15), 20), 42, 307) in
  // 43: reject PreviousTagSize MSB set (0x80000010) -> 307
  chk_err(parse_flv_tag(w(wr_flv_tag(r42, 8, 5, 0, 16), 16, 128), 20), 43, 307);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1381256528);

fn __l_end(s:ints) -> ints = __l_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = w(w(w(s, 7937, 0), 7938, 0), 7939, -1) in
  let s1 = test_rtmp_18_to_23(test_rtmp_12_to_17(test_rtmp_6_to_11(test_rtmp_0_to_5(s0)))) in
  let s2 = test_flv_hdr_24_to_31(s1) in
  let s3 = test_flv_tag_42_43_fix(test_flv_tag_32_to_37(s2)) in
  let s4 = iterate(group_ok_step, 24, w(s3, 7940, 1), 7944, 7940) in
  let s5 = iterate(group_ok_step, 8, w(s4, 7941, 1), 7968, 7941) in
  let s6 = iterate(group_ok_step, 12, w(s5, 7942, 1), 7976, 7942) in
  __l_end(s6);
