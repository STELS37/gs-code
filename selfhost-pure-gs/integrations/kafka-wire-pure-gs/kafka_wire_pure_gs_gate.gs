// Pure-GS zero-libc strict Apache Kafka binary wire protocol parser &
// security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Byte helpers (all unsigned 0..255 in buf[2000..])
fn rb(s:ints, o:int) -> int = r(s, 2000 + o);

// Safe BE unsigned 16-bit and non-negative 31-bit BE 32-bit readers (no bit-31 shifts!)
fn be16u(s:ints, o:int) -> int = rb(s, o) * 256 + rb(s, o + 1);
fn be16s(s:ints, o:int) -> int =
  let u = be16u(s, o) in
  (u >= 32768) ? (u - 65536) : u;
fn be32_is_neg(s:ints, o:int) -> int = (rb(s, o) >= 128) ? 1 : 0;
fn be32_pos(s:ints, o:int) -> int =
  rb(s, o) * 16777216 + rb(s, o + 1) * 65536 + rb(s, o + 2) * 256 + rb(s, o + 3);

fn is_ctrl_bad(c:int) -> int = (c < 32 || c == 127) ? 1 : 0;

// Kafka api_key allowlist:
// Produce(0), Fetch(1), Metadata(3), OffsetCommit(8), OffsetFetch(9),
// JoinGroup(11), SyncGroup(14), SaslHandshake(17), ApiVersions(18)
fn is_allowed_api_key(k:int) -> int =
  (k == 0 || k == 1 || k == 3 || k == 8 || k == 9
   || k == 11 || k == 14 || k == 17 || k == 18) ? 1 : 0;

// State slots:
//  0: mode
//     0 = CHECK_FRAME
//     1 = PARSE_HEADER
//     2 = CHECK_CLIENT_ID_BYTES
//     3 = TAG_COUNT_VARINT
//     4 = TAG_LOOP_ID
//     5 = TAG_LOOP_LEN
//     6 = TAG_LOOP_SKIP
//     7 = DONE_OK
//    26 = CASE_DONE
//    27 = LOAD_CASE
//    28 = ALL_DONE
//  1: pos
//  2: end (buf_len)
//  3: kind (0=REQ_V0, 1=REQ_V1, 2=REQ_V2, 3=RESP_V0, 4=RESP_V1, 5=VARINT_TEST)
//  4: frame_end (4 + message_size)
//  5: client_id_end
//  6: tags_left
//  7: cur_tag_len
//  8: err (0=OK, 1..14)
//  9: cur_case_id
// 10: varint_val
// 11: varint_len (bytes consumed)
// 12: varint_err (0=OK, 9=overflow, 10=overlong)
// 13: varint_next_mode (which step after varint decode)
// 14: api_key
// 15: api_version

fn fail(s:ints, code:int) -> ints =
  w(w(s, 8, code), 0, 26);

// Canonical unsigned LEB128 varint decoder (max 4 data bytes + overflow check at 5)
// Writes: slot 10=val, 11=len, 12=err (0=ok, 9=overflow, 10=overlong)
fn decode_uvarint_at(s:ints, o:int, limit:int) -> ints =
  (o >= limit) ? w(s, 12, 9)
  : let b0 = rb(s, o) in
    (b0 < 128) ? w(w(w(s, 10, b0), 11, 1), 12, 0)
    : (o + 1 >= limit) ? w(s, 12, 9)
      : let b1 = rb(s, o + 1) in
        (b1 < 128) ? ((b1 == 0) ? w(s, 12, 10) : w(w(w(s, 10, (b0 - 128) + b1 * 128), 11, 2), 12, 0))
        : (o + 2 >= limit) ? w(s, 12, 9)
          : let b2 = rb(s, o + 2) in
            (b2 < 128) ? ((b2 == 0) ? w(s, 12, 10) : w(w(w(s, 10, (b0 - 128) + (b1 - 128) * 128 + b2 * 16384), 11, 3), 12, 0))
            : (o + 3 >= limit) ? w(s, 12, 9)
              : let b3 = rb(s, o + 3) in
                (b3 < 128) ? ((b3 == 0) ? w(s, 12, 10) : w(w(w(s, 10, (b0 - 128) + (b1 - 128) * 128 + (b2 - 128) * 16384 + b3 * 2097152), 11, 4), 12, 0))
                : w(s, 12, 9);

// Step 0: Check 4-byte BE message_size framing (or jump directly for VARINT_TEST)
fn step_check_frame(s:ints) -> ints =
  let kind = r(s, 3) in
  let blen = r(s, 2) in
  (kind == 5) ? w(s, 0, 3)
  : (blen < 4) ? fail(s, 4)
  : (be32_is_neg(s, 0) == 1) ? fail(s, 1)
  : let msz = be32_pos(s, 0) in
    (msz < 8) ? fail(s, 2)
    : (msz > 65536) ? fail(s, 3)
    : (4 + msz > blen) ? fail(s, 4)
    : (4 + msz < blen) ? fail(s, 5)
    : w(w(w(s, 4, 4 + msz), 1, 4), 0, 1);

// Step 1: Parse RequestHeader v0/v1/v2 or ResponseHeader v0/v1
fn step_parse_hdr(s:ints) -> ints =
  let kind = r(s, 3) in
  let p = r(s, 1) in
  let fend = r(s, 4) in
  (kind == 3) ? (
    // RESP_V0: correlation_id (4 bytes)
    (p + 4 > fend) ? fail(s, 4) : w(w(s, 1, p + 4), 0, 7)
  ) : (kind == 4) ? (
    // RESP_V1: correlation_id (4 bytes) + tag_buffer
    (p + 4 >= fend) ? fail(s, 4) : w(w(s, 1, p + 4), 0, 3)
  ) : (
    // REQ_V0/V1/V2: api_key (2) + api_version (2) + correlation_id (4)
    (p + 8 > fend) ? fail(s, 4)
    : let ak = be16s(s, p) in
      let av = be16s(s, p + 2) in
      (is_allowed_api_key(ak) == 0) ? fail(s, 6)
      : (av < 0) ? fail(s, 14)
      : (kind == 0) ? w(w(w(w(s, 14, ak), 15, av), 1, p + 8), 0, 7)
      : (p + 10 > fend) ? fail(s, 4)
        : let clen = be16s(s, p + 8) in
          (clen < -1 || clen > 128) ? fail(s, 7)
          : (clen == -1 || clen == 0) ? (
              (kind == 1) ? w(w(w(w(s, 14, ak), 15, av), 1, p + 10), 0, 7)
              : w(w(w(w(s, 14, ak), 15, av), 1, p + 10), 0, 3)
            )
          : (p + 10 + clen > fend) ? fail(s, 7)
            : w(w(w(w(w(s, 14, ak), 15, av), 5, p + 10 + clen), 1, p + 10), 0, 2)
  );

// Step 2: Validate client_id bytes (reject control/NUL)
fn step_chk_cid(s:ints) -> ints =
  let p = r(s, 1) in
  let cend = r(s, 5) in
  (p >= cend) ? ((r(s, 3) == 2) ? w(s, 0, 3) : w(s, 0, 7))
  : (is_ctrl_bad(rb(s, p)) == 1) ? fail(s, 8)
  : w(s, 1, p + 1);

// Step 3: Decode tag_buffer count varint (or standalone VARINT_TEST)
fn __l_after_tag_cnt(s:ints) -> ints =
  let ve = r(s, 12) in
  let vv = r(s, 10) in
  let vl = r(s, 11) in
  (ve != 0) ? fail(s, ve)
  : (r(s, 3) == 5) ? w(s, 0, 7)
  : (vv > 16) ? fail(s, 11)
  : (vv == 0) ? w(w(s, 1, r(s, 1) + vl), 0, 7)
  : w(w(w(s, 1, r(s, 1) + vl), 6, vv), 0, 4);

fn step_tag_cnt(s:ints) -> ints =
  let lim = (r(s, 3) == 5) ? r(s, 2) : r(s, 4) in
  __l_after_tag_cnt(decode_uvarint_at(s, r(s, 1), lim));

// Step 4: Decode tag_id varint
fn __l_after_tag_id(s:ints) -> ints =
  let ve = r(s, 12) in
  let vl = r(s, 11) in
  (ve != 0) ? fail(s, ve)
  : w(w(s, 1, r(s, 1) + vl), 0, 5);

fn step_tag_id(s:ints) -> ints =
  __l_after_tag_id(decode_uvarint_at(s, r(s, 1), r(s, 4)));

// Step 5: Decode tag_len varint
fn __l_after_tag_len(s:ints) -> ints =
  let ve = r(s, 12) in
  let vv = r(s, 10) in
  let vl = r(s, 11) in
  let np = r(s, 1) + vl in
  (ve != 0) ? fail(s, ve)
  : (np + vv > r(s, 4)) ? fail(s, 12)
  : w(w(w(s, 1, np + vv), 6, r(s, 6) - 1), 0, 6);

fn step_tag_len(s:ints) -> ints =
  __l_after_tag_len(decode_uvarint_at(s, r(s, 1), r(s, 4)));

fn step_tag_next(s:ints) -> ints =
  (r(s, 6) <= 0) ? w(s, 0, 7) : w(s, 0, 4);

// Byte writers for fixtures
fn b8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put8(s, 2000 + o, a, b, c, d, e, f, g, h);
fn b4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  put4(s, 2000 + o, a, b, c, d);
fn b1(s:ints, o:int, a:int) -> ints = w(s, 2000 + o, a);
fn b2(s:ints, o:int, a:int, b:int) -> ints = w(w(s, 2000 + o, a), 2000 + o + 1, b);
fn b3(s:ints, o:int, a:int, b:int, c:int) -> ints = w(w(w(s, 2000 + o, a), 2000 + o + 1, b), 2000 + o + 2, c);

// Helper: REQ_V0 frame (12 bytes: msz=8, api_key, api_ver=0, corr=1)
fn w_req0(s:ints, ak:int) -> ints =
  b4(b8(s, 0, 0, 0, 0, 8, 0, ak, 0, 0), 8, 0, 0, 0, 1);

// Helper: REQ_V1 frame with client_id length 4 = "app1" (18 bytes: msz=14)
fn w_req1_app1(s:ints) -> ints =
  b2(b8(b8(s, 0, 0, 0, 0, 14, 0, 3, 0, 1), 8, 0, 0, 0, 1, 0, 4, 97, 112), 16, 112, 49);

// Group 1 (0..15)
fn lc00(s:ints) -> ints = w_req0(s, 0);
fn lc01(s:ints) -> ints = w_req0(s, 1);
fn lc02(s:ints) -> ints = w_req0(s, 3);
fn lc03(s:ints) -> ints = w_req0(s, 8);
fn lc04(s:ints) -> ints = w_req0(s, 9);
fn lc05(s:ints) -> ints = w_req0(s, 11);
fn lc06(s:ints) -> ints = w_req0(s, 14);
fn lc07(s:ints) -> ints = w_req0(s, 17);
fn lc08(s:ints) -> ints = w_req0(s, 18);
fn lc09(s:ints) -> ints = b2(b4(b8(s, 0, 0, 0, 0, 10, 0, 3, 0, 1), 8, 0, 0, 0, 1), 12, 255, 255); // cid=-1 (14)
fn lc10(s:ints) -> ints = b2(b4(b8(s, 0, 0, 0, 0, 10, 0, 3, 0, 1), 8, 0, 0, 0, 1), 12, 0, 0); // cid=0 (14)
fn lc11(s:ints) -> ints = w_req1_app1(s); // cid="app1" (18)
fn lc12(s:ints) -> ints = b3(b4(b8(s, 0, 0, 0, 0, 11, 0, 18, 0, 3), 8, 0, 0, 0, 1), 12, 255, 255, 0); // REQ_V2 tags=0 (15)
fn lc13(s:ints) -> ints =
  // REQ_V2 cid=-1, num_tags=1, tag_id=1, len=2, "ok" (19B: msz=15)
  b3(b8(b8(s, 0, 0, 0, 0, 15, 0, 18, 0, 3), 8, 0, 0, 0, 1, 255, 255, 1, 1), 16, 2, 111, 107);
fn lc14(s:ints) -> ints = b4(b8(s, 0, 0, 0, 0, 8, 0, 0, 0, 7), 8, 1, 2, 3, 4); // RESP_V0 (12)
fn lc15(s:ints) -> ints = b4(b8(s, 0, 0, 0, 0, 8, 0, 0, 0, 7), 8, 0, 1, 2, 3); // RESP_V1 tags=0 (12)

// Group 2 (16..27)
fn lc16(s:ints) -> ints = b4(b8(s, 0, 255, 255, 255, 255, 0, 0, 0, 0), 8, 0, 0, 0, 1); // neg msz (12)
fn lc17(s:ints) -> ints = b4(b8(s, 0, 0, 0, 0, 0, 0, 0, 0, 0), 8, 0, 0, 0, 1); // zero msz (12)
fn lc18(s:ints) -> ints = b8(s, 0, 0, 0, 0, 4, 0, 0, 0, 1); // msz=4 < 8 (8)
fn lc19(s:ints) -> ints = b4(b8(s, 0, 0, 1, 0, 1, 0, 0, 0, 0), 8, 0, 0, 0, 1); // msz=65537 (12)
fn lc20(s:ints) -> ints = b4(b8(s, 0, 0, 0, 0, 12, 0, 0, 0, 0), 8, 0, 0, 0, 1); // truncated (12)
fn lc21(s:ints) -> ints = b1(w_req0(s, 0), 12, 99); // trailing byte (13)
fn lc22(s:ints) -> ints = w_req0(s, 2); // api_key=2 disallowed
fn lc23(s:ints) -> ints = w_req0(s, 99); // api_key=99 disallowed
fn lc24(s:ints) -> ints = b4(b8(s, 0, 0, 0, 0, 8, 0, 0, 255, 255), 8, 0, 0, 0, 1); // api_ver=-1 (12)
fn lc25(s:ints) -> ints = b2(b4(b8(s, 0, 0, 0, 0, 10, 0, 3, 0, 1), 8, 0, 0, 0, 1), 12, 255, 254); // cid=-2 (14)
fn lc26(s:ints) -> ints = b2(b4(b8(s, 0, 0, 0, 0, 10, 0, 3, 0, 1), 8, 0, 0, 0, 1), 12, 0, 129); // cid=129 (14)
fn lc27(s:ints) -> ints = b2(b4(b8(s, 0, 0, 0, 0, 10, 0, 3, 0, 1), 8, 0, 0, 0, 1), 12, 0, 10); // cid=10 > frame (14)

// Group 3 (28..41)
fn lc28(s:ints) -> ints = b1(w_req1_app1(s), 15, 0); // NUL in client_id (18)
fn lc29(s:ints) -> ints = b1(w_req1_app1(s), 15, 10); // LF in client_id (18)
fn lc30(s:ints) -> ints = b1(w_req1_app1(s), 15, 127); // DEL in client_id (18)
fn lc31(s:ints) -> ints = b4(b4(b8(s, 0, 0, 0, 0, 12, 0, 18, 0, 3), 8, 0, 0, 0, 1), 12, 255, 255, 128, 0); // overlong varint (16)
fn lc32(s:ints) -> ints = b3(b8(b8(s, 0, 0, 0, 0, 15, 0, 18, 0, 3), 8, 0, 0, 0, 1, 255, 255, 128, 128), 16, 128, 128, 128); // overflow varint (19)
fn lc33(s:ints) -> ints = b3(b4(b8(s, 0, 0, 0, 0, 11, 0, 18, 0, 3), 8, 0, 0, 0, 1), 12, 255, 255, 17); // num_tags=17 (15)
fn lc34(s:ints) -> ints =
  // REQ_V2 num_tags=1, tag_id=1, len=99 (exceeds frame) (17B: msz=13)
  b1(b8(b8(s, 0, 0, 0, 0, 13, 0, 18, 0, 3), 8, 0, 0, 0, 1, 255, 255, 1, 1), 16, 99);
fn lc35_tag_pair(s:ints, i:int) -> ints =
  b2(s, 15 + i * 2, i, 0);
fn lc35(s:ints) -> ints =
  // REQ_V2 cid=-1, num_tags=16, 16 empty tags (15 + 32 = 47B: msz=43)
  let s0 = b3(b4(b8(s, 0, 0, 0, 0, 43, 0, 18, 0, 3), 8, 0, 0, 0, 1), 12, 255, 255, 16) in
  let s1 = lc35_tag_pair(lc35_tag_pair(lc35_tag_pair(lc35_tag_pair(s0, 0), 1), 2), 3) in
  let s2 = lc35_tag_pair(lc35_tag_pair(lc35_tag_pair(lc35_tag_pair(s1, 4), 5), 6), 7) in
  let s3 = lc35_tag_pair(lc35_tag_pair(lc35_tag_pair(lc35_tag_pair(s2, 8), 9), 10), 11) in
  lc35_tag_pair(lc35_tag_pair(lc35_tag_pair(lc35_tag_pair(s3, 12), 13), 14), 15);
fn lc36(s:ints) -> ints = b4(b8(s, 0, 0, 0, 0, 8, 0, 0, 0, 7), 8, 128, 0, 0, 0); // RESP_V1 overlong (12)
fn lc37(s:ints) -> ints = b4(b8(s, 0, 0, 0, 0, 8, 0, 0, 0, 7), 8, 17, 0, 0, 0); // RESP_V1 tags=17 (12)
fn lc38(s:ints) -> ints = b4(b8(s, 0, 0, 0, 0, 8, 0, 0, 0, 7), 8, 1, 0, 1, 65); // RESP_V1 valid 1 tag (12)
fn lc39(s:ints) -> ints = b1(s, 0, 0); // VARINT_TEST 0x00 (1)
fn lc40(s:ints) -> ints = b2(s, 0, 172, 2); // VARINT_TEST 300 (2)
fn lc41(s:ints) -> ints = b2(s, 0, 129, 0); // VARINT_TEST overlong (2)

fn load_case_a(s:ints, id:int) -> ints =
  (id == 0) ? lc00(s) : (id == 1) ? lc01(s) : (id == 2) ? lc02(s) : (id == 3) ? lc03(s)
  : (id == 4) ? lc04(s) : (id == 5) ? lc05(s) : (id == 6) ? lc06(s) : (id == 7) ? lc07(s)
  : (id == 8) ? lc08(s) : (id == 9) ? lc09(s) : (id == 10) ? lc10(s) : (id == 11) ? lc11(s)
  : (id == 12) ? lc12(s) : (id == 13) ? lc13(s) : (id == 14) ? lc14(s) : lc15(s);

fn load_case_b(s:ints, id:int) -> ints =
  (id == 16) ? lc16(s) : (id == 17) ? lc17(s) : (id == 18) ? lc18(s) : (id == 19) ? lc19(s)
  : (id == 20) ? lc20(s) : (id == 21) ? lc21(s) : (id == 22) ? lc22(s) : (id == 23) ? lc23(s)
  : (id == 24) ? lc24(s) : (id == 25) ? lc25(s) : (id == 26) ? lc26(s) : lc27(s);

fn load_case_c(s:ints, id:int) -> ints =
  (id == 28) ? lc28(s) : (id == 29) ? lc29(s) : (id == 30) ? lc30(s) : (id == 31) ? lc31(s)
  : (id == 32) ? lc32(s) : (id == 33) ? lc33(s) : (id == 34) ? lc34(s) : (id == 35) ? lc35(s)
  : (id == 36) ? lc36(s) : (id == 37) ? lc37(s) : (id == 38) ? lc38(s) : (id == 39) ? lc39(s)
  : (id == 40) ? lc40(s) : lc41(s);

fn load_case(s:ints, id:int) -> ints =
  (id < 16) ? load_case_a(s, id)
  : (id < 28) ? load_case_b(s, id)
  : load_case_c(s, id);

fn case_len(id:int) -> int =
  (id <= 8) ? 12
  : (id == 9 || id == 10) ? 14 : (id == 11) ? 18 : (id == 12) ? 15 : (id == 13) ? 19
  : (id == 14 || id == 15) ? 12
  : (id == 16 || id == 17) ? 12 : (id == 18) ? 8 : (id == 19 || id == 20) ? 12 : (id == 21) ? 13
  : (id == 22 || id == 23 || id == 24) ? 12 : (id == 25 || id == 26 || id == 27) ? 14
  : (id == 28 || id == 29 || id == 30) ? 18
  : (id == 31) ? 16 : (id == 32) ? 19 : (id == 33) ? 15 : (id == 34) ? 17 : (id == 35) ? 47
  : (id == 36 || id == 37 || id == 38) ? 12 : (id == 39) ? 1 : 2;

fn case_kind(id:int) -> int =
  (id <= 8) ? 0
  : (id <= 11) ? 1 : (id == 12 || id == 13) ? 2 : (id == 14) ? 3 : (id == 15) ? 4
  : (id <= 24) ? 0 : (id <= 30) ? 1 : (id <= 35) ? 2 : (id <= 38) ? 4 : 5;

fn case_exp(id:int) -> int =
  (id <= 15) ? 0
  : (id == 16) ? 1 : (id == 17) ? 2 : (id == 18) ? 2 : (id == 19) ? 3 : (id == 20) ? 4 : (id == 21) ? 5
  : (id == 22) ? 6 : (id == 23) ? 6 : (id == 24) ? 14 : (id == 25) ? 7 : (id == 26) ? 7 : (id == 27) ? 7
  : (id == 28) ? 8 : (id == 29) ? 8 : (id == 30) ? 8
  : (id == 31) ? 10 : (id == 32) ? 9 : (id == 33) ? 11 : (id == 34) ? 12 : (id == 35) ? 0
  : (id == 36) ? 10 : (id == 37) ? 11 : (id == 38) ? 0
  : (id == 39) ? 0 : (id == 40) ? 0 : 10;

fn init_case_state(s:ints, id:int) -> ints =
  put8(put8(load_case(s, id), 0, 0, 0, case_len(id), case_kind(id), 0, 0, 0, 0), 8, 0, id, 0, 0, 0, 0, 0, 0);

fn record_and_next(s:ints) -> ints =
  let id = r(s, 9) in
  let got = r(s, 8) in
  let ok = (got == case_exp(id)) ? 1 : 0 in
  let s1 = w(w(s, 7944 + id, ok), 7986 + id, got) in
  (id + 1 >= 42) ? w(s1, 0, 28) : w(w(s1, 9, id + 1), 0, 27);

// SINGLE FLAT LOOP across all 42 test cases (zero nested iterate!)
fn harness_tick(s:ints, i:int) -> ints =
  let m = r(s, 0) in
  (m == 28) ? s
  : (m == 27) ? init_case_state(s, r(s, 9))
  : (m == 26) ? record_and_next(s)
  : (m == 7) ? w(s, 0, 26)
  : (m == 0) ? step_check_frame(s)
  : (m == 1) ? step_parse_hdr(s)
  : (m == 2) ? step_chk_cid(s)
  : (m == 3) ? step_tag_cnt(s)
  : (m == 4) ? step_tag_id(s)
  : (m == 5) ? step_tag_len(s)
  : (m == 6) ? step_tag_next(s)
  : s;

fn zero_step(s:ints, i:int, o:int) -> ints = w(s, o + i, 0);
fn sum_flag_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, 7944 + base + i));
fn first_fail_step(s:ints, i:int) -> ints =
  (r(s, 7939) == 0 && r(s, 7944 + i) == 0) ? w(s, 7939, i + 1) : s;

fn __l_emit_hdr(s:ints) -> ints =
  let passed = r(s, 7937) in
  let ff = r(s, 7939) in
  let g1 = (r(s, 7940) == 16) ? 1 : 0 in
  let g2 = (r(s, 7941) == 12) ? 1 : 0 in
  let g3 = (r(s, 7942) == 14) ? 1 : 0 in
  let all = (passed == 42 && ff == 0) ? 1 : 0 in
  put4(put4(s, 7936, all, passed, 42, ff), 7940, g1, g2, g3, 1262896715);

fn summarize(s:ints) -> ints =
  let s1 = iterate(sum_flag_step, 42, s, 0, 7937) in
  let s2 = iterate(sum_flag_step, 16, s1, 0, 7940) in
  let s3 = iterate(sum_flag_step, 12, s2, 16, 7941) in
  let s4 = iterate(sum_flag_step, 14, s3, 28, 7942) in
  __l_emit_hdr(iterate(first_fail_step, 42, s4));

fn main(s:ints) -> ints =
  let s0 = iterate(zero_step, 96, s, 7936) in
  let s1 = w(w(s0, 0, 27), 9, 0) in
  summarize(iterate(harness_tick, 800, s1));
