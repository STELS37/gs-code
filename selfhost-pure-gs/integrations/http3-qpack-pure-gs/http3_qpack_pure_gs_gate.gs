// Pure-GS zero-libc RFC 9114 HTTP/3 & RFC 9204 QPACK Security Guard
// Strict linear s:ints, zero recursion, zero nested iterate, zero libc.
// ABI: region=8192 int32s (32768 B), summary at s[7936..7943] (offset 31744)
// Summary: (err=0, total, passed, failed, max_err_code=15, abi_ver=1, magic=0x48335150 "H3QP", det_ok)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b_at(s:ints, base:int, off:int) -> int = r(s, base + off);

// RFC 9000 QUIC varint (1/2/4-byte, rejecting 8-byte & non-canonical).
// Returns: >=0 value, -1 truncated, -2 non-canonical, -3 8-byte/overflow
fn qv_len(s:ints, base:int, pos:int, end:int) -> int =
  (pos >= end) ? 0 :
  ((b_at(s, base, pos) / 64 == 0) ? 1 :
  (b_at(s, base, pos) / 64 == 1 ? 2 :
  (b_at(s, base, pos) / 64 == 2 ? 4 : 8)));

fn qv_2(s:ints, base:int, pos:int) -> int =
  (b_at(s, base, pos) % 64) * 256 + b_at(s, base, pos + 1);

fn qv_4(s:ints, base:int, pos:int) -> int =
  (b_at(s, base, pos) % 64) * 16777216 + b_at(s, base, pos + 1) * 65536 + b_at(s, base, pos + 2) * 256 + b_at(s, base, pos + 3);

fn qv_val(s:ints, base:int, pos:int, end:int) -> int =
  (pos >= end) ? -1 :
  ((b_at(s, base, pos) / 64 == 0) ? b_at(s, base, pos) :
  (b_at(s, base, pos) / 64 == 1 ?
    ((pos + 2 > end) ? -1 : (qv_2(s, base, pos) < 64 ? -2 : qv_2(s, base, pos))) :
  (b_at(s, base, pos) / 64 == 2 ?
    ((pos + 4 > end) ? -1 : (qv_4(s, base, pos) < 16384 ? -2 : qv_4(s, base, pos))) :
  -3)));

fn varint_err_code(v:int) -> int =
  (v == -1) ? 1 : (v == -2 ? 2 : 3);

fn is_h2_forbidden_frame(t:int) -> int =
  (t == 2 || t == 6 || t == 8 || t == 9) ? 1 : 0;

fn is_h3_frame_ok(t:int) -> int =
  (t == 0 || t == 1 || t == 3 || t == 4 || t == 5 || t == 7 || t == 13) ? 1 : 0;

fn is_h2_reserved_setting(id:int) -> int =
  (id == 2 || id == 3 || id == 4 || id == 5) ? 1 : 0;

// ASCII control / CRLF smuggling guard
fn ascii_hdr_ok(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

fn span_ok_1(s:ints, base:int, p:int, end:int, i:int, ln:int) -> int =
  (i >= ln) ? 1 : ((p + i >= end) ? 0 : ascii_hdr_ok(b_at(s, base, p + i)));

fn span_ok8_0(s:ints, base:int, p:int, end:int, ln:int) -> int = (span_ok_1(s, base, p, end, 0, ln) == 1 && span_ok_1(s, base, p, end, 1, ln) == 1 && span_ok_1(s, base, p, end, 2, ln) == 1 && span_ok_1(s, base, p, end, 3, ln) == 1 && span_ok_1(s, base, p, end, 4, ln) == 1 && span_ok_1(s, base, p, end, 5, ln) == 1 && span_ok_1(s, base, p, end, 6, ln) == 1 && span_ok_1(s, base, p, end, 7, ln) == 1) ? 1 : 0;
fn span_ok8_1(s:ints, base:int, p:int, end:int, ln:int) -> int = (span_ok_1(s, base, p, end, 8, ln) == 1 && span_ok_1(s, base, p, end, 9, ln) == 1 && span_ok_1(s, base, p, end, 10, ln) == 1 && span_ok_1(s, base, p, end, 11, ln) == 1 && span_ok_1(s, base, p, end, 12, ln) == 1 && span_ok_1(s, base, p, end, 13, ln) == 1 && span_ok_1(s, base, p, end, 14, ln) == 1 && span_ok_1(s, base, p, end, 15, ln) == 1) ? 1 : 0;
fn span_ok8_2(s:ints, base:int, p:int, end:int, ln:int) -> int = (span_ok_1(s, base, p, end, 16, ln) == 1 && span_ok_1(s, base, p, end, 17, ln) == 1 && span_ok_1(s, base, p, end, 18, ln) == 1 && span_ok_1(s, base, p, end, 19, ln) == 1 && span_ok_1(s, base, p, end, 20, ln) == 1 && span_ok_1(s, base, p, end, 21, ln) == 1 && span_ok_1(s, base, p, end, 22, ln) == 1 && span_ok_1(s, base, p, end, 23, ln) == 1) ? 1 : 0;
fn span_ok8_3(s:ints, base:int, p:int, end:int, ln:int) -> int = (span_ok_1(s, base, p, end, 24, ln) == 1 && span_ok_1(s, base, p, end, 25, ln) == 1 && span_ok_1(s, base, p, end, 26, ln) == 1 && span_ok_1(s, base, p, end, 27, ln) == 1 && span_ok_1(s, base, p, end, 28, ln) == 1 && span_ok_1(s, base, p, end, 29, ln) == 1 && span_ok_1(s, base, p, end, 30, ln) == 1 && span_ok_1(s, base, p, end, 31, ln) == 1) ? 1 : 0;
fn span_ok8_4(s:ints, base:int, p:int, end:int, ln:int) -> int = (span_ok_1(s, base, p, end, 32, ln) == 1 && span_ok_1(s, base, p, end, 33, ln) == 1 && span_ok_1(s, base, p, end, 34, ln) == 1 && span_ok_1(s, base, p, end, 35, ln) == 1 && span_ok_1(s, base, p, end, 36, ln) == 1 && span_ok_1(s, base, p, end, 37, ln) == 1 && span_ok_1(s, base, p, end, 38, ln) == 1 && span_ok_1(s, base, p, end, 39, ln) == 1) ? 1 : 0;
fn span_ok8_5(s:ints, base:int, p:int, end:int, ln:int) -> int = (span_ok_1(s, base, p, end, 40, ln) == 1 && span_ok_1(s, base, p, end, 41, ln) == 1 && span_ok_1(s, base, p, end, 42, ln) == 1 && span_ok_1(s, base, p, end, 43, ln) == 1 && span_ok_1(s, base, p, end, 44, ln) == 1 && span_ok_1(s, base, p, end, 45, ln) == 1 && span_ok_1(s, base, p, end, 46, ln) == 1 && span_ok_1(s, base, p, end, 47, ln) == 1) ? 1 : 0;
fn span_ok8_6(s:ints, base:int, p:int, end:int, ln:int) -> int = (span_ok_1(s, base, p, end, 48, ln) == 1 && span_ok_1(s, base, p, end, 49, ln) == 1 && span_ok_1(s, base, p, end, 50, ln) == 1 && span_ok_1(s, base, p, end, 51, ln) == 1 && span_ok_1(s, base, p, end, 52, ln) == 1 && span_ok_1(s, base, p, end, 53, ln) == 1 && span_ok_1(s, base, p, end, 54, ln) == 1 && span_ok_1(s, base, p, end, 55, ln) == 1) ? 1 : 0;
fn span_ok8_7(s:ints, base:int, p:int, end:int, ln:int) -> int = (span_ok_1(s, base, p, end, 56, ln) == 1 && span_ok_1(s, base, p, end, 57, ln) == 1 && span_ok_1(s, base, p, end, 58, ln) == 1 && span_ok_1(s, base, p, end, 59, ln) == 1 && span_ok_1(s, base, p, end, 60, ln) == 1 && span_ok_1(s, base, p, end, 61, ln) == 1 && span_ok_1(s, base, p, end, 62, ln) == 1 && span_ok_1(s, base, p, end, 63, ln) == 1) ? 1 : 0;
fn span_ok_64(s:ints, base:int, p:int, end:int, ln:int) -> int = (span_ok8_0(s, base, p, end, ln) == 1 && span_ok8_1(s, base, p, end, ln) == 1 && span_ok8_2(s, base, p, end, ln) == 1 && span_ok8_3(s, base, p, end, ln) == 1 && span_ok8_4(s, base, p, end, ln) == 1 && span_ok8_5(s, base, p, end, ln) == 1 && span_ok8_6(s, base, p, end, ln) == 1 && span_ok8_7(s, base, p, end, ln) == 1) ? 1 : 0;

// QPACK string literal (7-bit prefix + optional 1-byte continuation)
fn qstr_huff(s:ints, base:int, pos:int) -> int = b_at(s, base, pos) / 128;
fn qstr_len_raw(s:ints, base:int, pos:int, end:int) -> int =
  (pos >= end) ? -1 :
  ((b_at(s, base, pos) % 128 < 127) ? (b_at(s, base, pos) % 128) :
  (pos + 1 >= end ? -1 : 127 + b_at(s, base, pos + 1)));
fn qstr_hdr_len(s:ints, base:int, pos:int) -> int =
  (b_at(s, base, pos) % 128 < 127) ? 1 : 2;

fn qstr_check_b(s:ints, base:int, data_off:int, end:int, slen:int, huff:int) -> int =
  (slen < 0 || data_off + slen > end) ? 7 :
  ((huff == 0 && span_ok_64(s, base, data_off, end, slen) == 0) ? 13 : 0);

fn qstr_check(s:ints, base:int, pos:int, end:int) -> int =
  (pos >= end) ? 7 :
  qstr_check_b(s, base, pos + qstr_hdr_len(s, base, pos), end, qstr_len_raw(s, base, pos, end), qstr_huff(s, base, pos));

fn qstr_next(s:ints, base:int, pos:int, end:int) -> int =
  pos + qstr_hdr_len(s, base, pos) + qstr_len_raw(s, base, pos, end);

// QPACK 3-bit name literal (001NHxxx)
fn qname3_huff(s:ints, base:int, pos:int) -> int = (b_at(s, base, pos) / 8) % 2;
fn qname3_len(s:ints, base:int, pos:int, end:int) -> int =
  (pos >= end) ? -1 :
  ((b_at(s, base, pos) % 8 < 7) ? (b_at(s, base, pos) % 8) :
  (pos + 1 >= end ? -1 : 7 + b_at(s, base, pos + 1)));
fn qname3_hdr_len(s:ints, base:int, pos:int) -> int =
  (b_at(s, base, pos) % 8 < 7) ? 1 : 2;

fn qname3_check_val(s:ints, base:int, vpos:int, end:int) -> int =
  qstr_check(s, base, vpos, end);

fn qname3_check_b(s:ints, base:int, doff:int, end:int, nlen:int, huff:int) -> int =
  (nlen < 0 || doff + nlen > end) ? 7 :
  ((huff == 0 && span_ok_64(s, base, doff, end, nlen) == 0) ? 13 :
  qname3_check_val(s, base, doff + nlen, end));

fn qname3_check(s:ints, base:int, pos:int, end:int) -> int =
  qname3_check_b(s, base, pos + qname3_hdr_len(s, base, pos), end, qname3_len(s, base, pos, end), qname3_huff(s, base, pos));

fn qname3_next(s:ints, base:int, pos:int, end:int) -> int =
  qstr_next(s, base, pos + qname3_hdr_len(s, base, pos) + qname3_len(s, base, pos, end), end);

// QPACK indexed field line (1Txxxxxx)
fn qidx_val(s:ints, base:int, pos:int, end:int) -> int =
  (b_at(s, base, pos) % 64 < 63) ? (b_at(s, base, pos) % 64) :
  ((pos + 1 >= end) ? -1 : (b_at(s, base, pos + 1) >= 128 ? -2 : 63 + b_at(s, base, pos + 1)));
fn qidx_len(s:ints, base:int, pos:int) -> int = (b_at(s, base, pos) % 64 < 63) ? 1 : 2;
fn qidx_err(s:ints, base:int, pos:int, end:int) -> int =
  (qidx_val(s, base, pos, end) < 0) ? 7 :
  (((b_at(s, base, pos) / 64) % 2 == 1 && qidx_val(s, base, pos, end) > 98) ? 12 : 0);

// QPACK literal with name reference (01NTxxxx)
fn qnref_val(s:ints, base:int, pos:int, end:int) -> int =
  (b_at(s, base, pos) % 16 < 15) ? (b_at(s, base, pos) % 16) :
  ((pos + 1 >= end) ? -1 : (b_at(s, base, pos + 1) >= 128 ? -2 : 15 + b_at(s, base, pos + 1)));
fn qnref_hdr_len(s:ints, base:int, pos:int) -> int = (b_at(s, base, pos) % 16 < 15) ? 1 : 2;
fn qnref_err(s:ints, base:int, pos:int, end:int) -> int =
  (qnref_val(s, base, pos, end) < 0) ? 7 :
  (((b_at(s, base, pos) / 16) % 2 == 1 && qnref_val(s, base, pos, end) > 98) ? 12 :
  qstr_check(s, base, pos + qnref_hdr_len(s, base, pos), end));
fn qnref_next(s:ints, base:int, pos:int, end:int) -> int =
  qstr_next(s, base, pos + qnref_hdr_len(s, base, pos), end);

fn qfld_err(s:ints, base:int, pos:int, end:int) -> int =
  (b_at(s, base, pos) >= 128) ? qidx_err(s, base, pos, end) :
  ((b_at(s, base, pos) >= 64) ? qnref_err(s, base, pos, end) :
  ((b_at(s, base, pos) >= 32) ? qname3_check(s, base, pos, end) : 14));

fn qfld_next(s:ints, base:int, pos:int, end:int) -> int =
  (b_at(s, base, pos) >= 128) ? (pos + qidx_len(s, base, pos)) :
  ((b_at(s, base, pos) >= 64) ? qnref_next(s, base, pos, end) :
  qname3_next(s, base, pos, end));

fn qwalk_32(s:ints, base:int, pos:int, end:int) -> int = (pos == end) ? 0 : 15;

fn qwalk_31(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_32(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_30(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_31(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_29(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_30(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_28(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_29(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_27(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_28(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_26(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_27(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_25(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_26(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_24(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_25(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_23(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_24(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_22(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_23(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_21(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_22(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_20(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_21(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_19(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_20(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_18(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_19(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_17(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_18(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_16(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_17(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_15(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_16(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_14(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_15(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_13(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_14(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_12(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_13(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_11(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_12(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_10(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_11(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_9(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_10(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_8(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_9(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_7(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_8(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_6(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_7(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_5(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_6(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_4(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_5(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_3(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_4(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_2(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_3(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_1(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_2(s, base, qfld_next(s, base, pos, end), end));
fn qwalk_0(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (qfld_err(s, base, pos, end) != 0 ? qfld_err(s, base, pos, end) :
  qwalk_1(s, base, qfld_next(s, base, pos, end), end));

fn check_qpack_prefix(s:ints, base:int, pos:int, end:int) -> int =
  (pos + 2 > end) ? 11 :
  ((b_at(s, base, pos) > 64) ? 11 :
  ((b_at(s, base, pos) == 0 && b_at(s, base, pos + 1) != 0) ? 11 :
  qwalk_0(s, base, pos + 2, end)));


fn set_pair_next(s:ints, base:int, pos:int, end:int) -> int =
  pos + qv_len(s, base, pos, end) + qv_len(s, base, pos + qv_len(s, base, pos, end), end);

fn set_pair_err(s:ints, base:int, pos:int, end:int) -> int =
  (qv_val(s, base, pos, end) < 0) ? varint_err_code(qv_val(s, base, pos, end)) :
  ((is_h2_reserved_setting(qv_val(s, base, pos, end)) == 1) ? 9 :
  ((qv_val(s, base, pos + qv_len(s, base, pos, end), end) < 0) ? varint_err_code(qv_val(s, base, pos + qv_len(s, base, pos, end), end)) : 0));

// Walk prefix from start..stop checking if any pair has ID == target_id
fn set_dup_16(s:ints, base:int, pos:int, stop:int, target:int) -> int = 0;

fn set_dup_15(s:ints, base:int, pos:int, stop:int, target:int) -> int =
  (pos >= stop) ? 0 :
  (qv_val(s, base, pos, stop) == target ? 1 : set_dup_16(s, base, set_pair_next(s, base, pos, stop), stop, target));
fn set_dup_14(s:ints, base:int, pos:int, stop:int, target:int) -> int =
  (pos >= stop) ? 0 :
  (qv_val(s, base, pos, stop) == target ? 1 : set_dup_15(s, base, set_pair_next(s, base, pos, stop), stop, target));
fn set_dup_13(s:ints, base:int, pos:int, stop:int, target:int) -> int =
  (pos >= stop) ? 0 :
  (qv_val(s, base, pos, stop) == target ? 1 : set_dup_14(s, base, set_pair_next(s, base, pos, stop), stop, target));
fn set_dup_12(s:ints, base:int, pos:int, stop:int, target:int) -> int =
  (pos >= stop) ? 0 :
  (qv_val(s, base, pos, stop) == target ? 1 : set_dup_13(s, base, set_pair_next(s, base, pos, stop), stop, target));
fn set_dup_11(s:ints, base:int, pos:int, stop:int, target:int) -> int =
  (pos >= stop) ? 0 :
  (qv_val(s, base, pos, stop) == target ? 1 : set_dup_12(s, base, set_pair_next(s, base, pos, stop), stop, target));
fn set_dup_10(s:ints, base:int, pos:int, stop:int, target:int) -> int =
  (pos >= stop) ? 0 :
  (qv_val(s, base, pos, stop) == target ? 1 : set_dup_11(s, base, set_pair_next(s, base, pos, stop), stop, target));
fn set_dup_9(s:ints, base:int, pos:int, stop:int, target:int) -> int =
  (pos >= stop) ? 0 :
  (qv_val(s, base, pos, stop) == target ? 1 : set_dup_10(s, base, set_pair_next(s, base, pos, stop), stop, target));
fn set_dup_8(s:ints, base:int, pos:int, stop:int, target:int) -> int =
  (pos >= stop) ? 0 :
  (qv_val(s, base, pos, stop) == target ? 1 : set_dup_9(s, base, set_pair_next(s, base, pos, stop), stop, target));
fn set_dup_7(s:ints, base:int, pos:int, stop:int, target:int) -> int =
  (pos >= stop) ? 0 :
  (qv_val(s, base, pos, stop) == target ? 1 : set_dup_8(s, base, set_pair_next(s, base, pos, stop), stop, target));
fn set_dup_6(s:ints, base:int, pos:int, stop:int, target:int) -> int =
  (pos >= stop) ? 0 :
  (qv_val(s, base, pos, stop) == target ? 1 : set_dup_7(s, base, set_pair_next(s, base, pos, stop), stop, target));
fn set_dup_5(s:ints, base:int, pos:int, stop:int, target:int) -> int =
  (pos >= stop) ? 0 :
  (qv_val(s, base, pos, stop) == target ? 1 : set_dup_6(s, base, set_pair_next(s, base, pos, stop), stop, target));
fn set_dup_4(s:ints, base:int, pos:int, stop:int, target:int) -> int =
  (pos >= stop) ? 0 :
  (qv_val(s, base, pos, stop) == target ? 1 : set_dup_5(s, base, set_pair_next(s, base, pos, stop), stop, target));
fn set_dup_3(s:ints, base:int, pos:int, stop:int, target:int) -> int =
  (pos >= stop) ? 0 :
  (qv_val(s, base, pos, stop) == target ? 1 : set_dup_4(s, base, set_pair_next(s, base, pos, stop), stop, target));
fn set_dup_2(s:ints, base:int, pos:int, stop:int, target:int) -> int =
  (pos >= stop) ? 0 :
  (qv_val(s, base, pos, stop) == target ? 1 : set_dup_3(s, base, set_pair_next(s, base, pos, stop), stop, target));
fn set_dup_1(s:ints, base:int, pos:int, stop:int, target:int) -> int =
  (pos >= stop) ? 0 :
  (qv_val(s, base, pos, stop) == target ? 1 : set_dup_2(s, base, set_pair_next(s, base, pos, stop), stop, target));
fn set_dup_0(s:ints, base:int, pos:int, stop:int, target:int) -> int =
  (pos >= stop) ? 0 :
  (qv_val(s, base, pos, stop) == target ? 1 : set_dup_1(s, base, set_pair_next(s, base, pos, stop), stop, target));
fn swalk_16(s:ints, base:int, start:int, pos:int, end:int) -> int = (pos == end) ? 0 : 7;
fn swalk_15(s:ints, base:int, start:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (set_pair_err(s, base, pos, end) != 0 ? set_pair_err(s, base, pos, end) :
  (set_dup_0(s, base, start, pos, qv_val(s, base, pos, end)) == 1 ? 10 :
  swalk_16(s, base, start, set_pair_next(s, base, pos, end), end)));
fn swalk_14(s:ints, base:int, start:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (set_pair_err(s, base, pos, end) != 0 ? set_pair_err(s, base, pos, end) :
  (set_dup_0(s, base, start, pos, qv_val(s, base, pos, end)) == 1 ? 10 :
  swalk_15(s, base, start, set_pair_next(s, base, pos, end), end)));
fn swalk_13(s:ints, base:int, start:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (set_pair_err(s, base, pos, end) != 0 ? set_pair_err(s, base, pos, end) :
  (set_dup_0(s, base, start, pos, qv_val(s, base, pos, end)) == 1 ? 10 :
  swalk_14(s, base, start, set_pair_next(s, base, pos, end), end)));
fn swalk_12(s:ints, base:int, start:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (set_pair_err(s, base, pos, end) != 0 ? set_pair_err(s, base, pos, end) :
  (set_dup_0(s, base, start, pos, qv_val(s, base, pos, end)) == 1 ? 10 :
  swalk_13(s, base, start, set_pair_next(s, base, pos, end), end)));
fn swalk_11(s:ints, base:int, start:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (set_pair_err(s, base, pos, end) != 0 ? set_pair_err(s, base, pos, end) :
  (set_dup_0(s, base, start, pos, qv_val(s, base, pos, end)) == 1 ? 10 :
  swalk_12(s, base, start, set_pair_next(s, base, pos, end), end)));
fn swalk_10(s:ints, base:int, start:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (set_pair_err(s, base, pos, end) != 0 ? set_pair_err(s, base, pos, end) :
  (set_dup_0(s, base, start, pos, qv_val(s, base, pos, end)) == 1 ? 10 :
  swalk_11(s, base, start, set_pair_next(s, base, pos, end), end)));
fn swalk_9(s:ints, base:int, start:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (set_pair_err(s, base, pos, end) != 0 ? set_pair_err(s, base, pos, end) :
  (set_dup_0(s, base, start, pos, qv_val(s, base, pos, end)) == 1 ? 10 :
  swalk_10(s, base, start, set_pair_next(s, base, pos, end), end)));
fn swalk_8(s:ints, base:int, start:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (set_pair_err(s, base, pos, end) != 0 ? set_pair_err(s, base, pos, end) :
  (set_dup_0(s, base, start, pos, qv_val(s, base, pos, end)) == 1 ? 10 :
  swalk_9(s, base, start, set_pair_next(s, base, pos, end), end)));
fn swalk_7(s:ints, base:int, start:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (set_pair_err(s, base, pos, end) != 0 ? set_pair_err(s, base, pos, end) :
  (set_dup_0(s, base, start, pos, qv_val(s, base, pos, end)) == 1 ? 10 :
  swalk_8(s, base, start, set_pair_next(s, base, pos, end), end)));
fn swalk_6(s:ints, base:int, start:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (set_pair_err(s, base, pos, end) != 0 ? set_pair_err(s, base, pos, end) :
  (set_dup_0(s, base, start, pos, qv_val(s, base, pos, end)) == 1 ? 10 :
  swalk_7(s, base, start, set_pair_next(s, base, pos, end), end)));
fn swalk_5(s:ints, base:int, start:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (set_pair_err(s, base, pos, end) != 0 ? set_pair_err(s, base, pos, end) :
  (set_dup_0(s, base, start, pos, qv_val(s, base, pos, end)) == 1 ? 10 :
  swalk_6(s, base, start, set_pair_next(s, base, pos, end), end)));
fn swalk_4(s:ints, base:int, start:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (set_pair_err(s, base, pos, end) != 0 ? set_pair_err(s, base, pos, end) :
  (set_dup_0(s, base, start, pos, qv_val(s, base, pos, end)) == 1 ? 10 :
  swalk_5(s, base, start, set_pair_next(s, base, pos, end), end)));
fn swalk_3(s:ints, base:int, start:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (set_pair_err(s, base, pos, end) != 0 ? set_pair_err(s, base, pos, end) :
  (set_dup_0(s, base, start, pos, qv_val(s, base, pos, end)) == 1 ? 10 :
  swalk_4(s, base, start, set_pair_next(s, base, pos, end), end)));
fn swalk_2(s:ints, base:int, start:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (set_pair_err(s, base, pos, end) != 0 ? set_pair_err(s, base, pos, end) :
  (set_dup_0(s, base, start, pos, qv_val(s, base, pos, end)) == 1 ? 10 :
  swalk_3(s, base, start, set_pair_next(s, base, pos, end), end)));
fn swalk_1(s:ints, base:int, start:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (set_pair_err(s, base, pos, end) != 0 ? set_pair_err(s, base, pos, end) :
  (set_dup_0(s, base, start, pos, qv_val(s, base, pos, end)) == 1 ? 10 :
  swalk_2(s, base, start, set_pair_next(s, base, pos, end), end)));
fn swalk_0(s:ints, base:int, start:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (set_pair_err(s, base, pos, end) != 0 ? set_pair_err(s, base, pos, end) :
  (set_dup_0(s, base, start, pos, qv_val(s, base, pos, end)) == 1 ? 10 :
  swalk_1(s, base, start, set_pair_next(s, base, pos, end), end)));

fn h3_payload_chk(s:ints, base:int, ftype:int, poff:int, pend:int) -> int =
  (ftype == 4) ? swalk_0(s, base, poff, poff, pend) :
  ((ftype == 1) ? check_qpack_prefix(s, base, poff, pend) : 0);

fn h3_step_err_b(s:ints, base:int, ftype:int, flen:int, poff:int, end:int) -> int =
  (ftype < 0) ? varint_err_code(ftype) :
  ((is_h2_forbidden_frame(ftype) == 1) ? 5 :
  ((is_h3_frame_ok(ftype) == 0) ? 6 :
  ((flen < 0) ? varint_err_code(flen) :
  ((poff + flen > end) ? 7 : h3_payload_chk(s, base, ftype, poff, poff + flen)))));

fn h3_step_err(s:ints, base:int, pos:int, end:int) -> int =
  h3_step_err_b(
    s, base,
    qv_val(s, base, pos, end),
    qv_val(s, base, pos + qv_len(s, base, pos, end), end),
    pos + qv_len(s, base, pos, end) + qv_len(s, base, pos + qv_len(s, base, pos, end), end),
    end
  );

fn h3_next_pos(s:ints, base:int, pos:int, end:int) -> int =
  pos + qv_len(s, base, pos, end)
      + qv_len(s, base, pos + qv_len(s, base, pos, end), end)
      + qv_val(s, base, pos + qv_len(s, base, pos, end), end);

fn fwalk_24(s:ints, base:int, pos:int, end:int) -> int = (pos == end) ? 0 : 8;

fn fwalk_23(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_24(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_22(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_23(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_21(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_22(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_20(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_21(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_19(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_20(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_18(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_19(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_17(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_18(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_16(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_17(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_15(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_16(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_14(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_15(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_13(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_14(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_12(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_13(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_11(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_12(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_10(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_11(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_9(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_10(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_8(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_9(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_7(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_8(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_6(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_7(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_5(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_6(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_4(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_5(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_3(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_4(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_2(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_3(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_1(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_2(s, base, h3_next_pos(s, base, pos, end), end));
fn fwalk_0(s:ints, base:int, pos:int, end:int) -> int =
  (pos == end) ? 0 :
  (h3_step_err(s, base, pos, end) != 0 ? h3_step_err(s, base, pos, end) :
  fwalk_1(s, base, h3_next_pos(s, base, pos, end), end));

fn verify_http3(s:ints, base:int, length:int) -> int = fwalk_0(s, base, 0, length);

fn record_res_b(s:ints, i:int, ok:int) -> ints =
  w(w(w(s, 7700 + i, ok), 7938, r(s, 7938) + ok), 7939, r(s, 7939) + (1 - ok));

fn record_res(s:ints, i:int, got:int, exp:int) -> ints =
  record_res_b(w(s, 7600 + i, got), i, (got == exp) ? 1 : 0);

fn wr_c1(s:ints) -> ints = s;
fn run_c1(s:ints) -> ints = record_res(s, 0, verify_http3(s, 0, 0), 0);
fn step_1(s:ints) -> ints = run_c1(wr_c1(s));
fn wr_c2(s:ints) -> ints = w(w(w(w(w(w(s, 0, 0), 1, 4), 2, 1), 3, 2), 4, 3), 5, 4);
fn run_c2(s:ints) -> ints = record_res(s, 1, verify_http3(s, 0, 6), 0);
fn step_2(s:ints) -> ints = run_c2(wr_c2(s));
fn wr_c3(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 1), 1, 5), 2, 0), 3, 0), 4, 192), 5, 255), 6, 35);
fn run_c3(s:ints) -> ints = record_res(s, 2, verify_http3(s, 0, 7), 0);
fn step_3(s:ints) -> ints = run_c3(wr_c3(s));
fn wr_c4(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 11), 2, 0), 3, 0), 4, 36), 5, 120), 6, 45), 7, 111), 8, 107), 9, 3), 10, 121), 11, 101), 12, 115);
fn run_c4(s:ints) -> ints = record_res(s, 3, verify_http3(s, 0, 13), 0);
fn step_4(s:ints) -> ints = run_c4(wr_c4(s));
fn wr_c5(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 8), 2, 0), 3, 0), 4, 95), 5, 0), 6, 3), 7, 71), 8, 69), 9, 84);
fn run_c5(s:ints) -> ints = record_res(s, 4, verify_http3(s, 0, 10), 0);
fn step_5(s:ints) -> ints = run_c5(wr_c5(s));
fn wr_c6(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 8), 2, 0), 3, 0), 4, 42), 5, 1), 6, 2), 7, 130), 8, 3), 9, 4);
fn run_c6(s:ints) -> ints = record_res(s, 5, verify_http3(s, 0, 10), 0);
fn step_6(s:ints) -> ints = run_c6(wr_c6(s));
fn wr_c7(s:ints) -> ints = w(w(w(s, 0, 3), 1, 1), 2, 7);
fn run_c7(s:ints) -> ints = record_res(s, 6, verify_http3(s, 0, 3), 0);
fn step_7(s:ints) -> ints = run_c7(wr_c7(s));
fn wr_c8(s:ints) -> ints = w(w(s, 0, 4), 1, 0);
fn run_c8(s:ints) -> ints = record_res(s, 7, verify_http3(s, 0, 2), 0);
fn step_8(s:ints) -> ints = run_c8(wr_c8(s));
fn wr_c9(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 4), 1, 11), 2, 1), 3, 80), 4, 0), 5, 6), 6, 128), 7, 0), 8, 64), 9, 0), 10, 7), 11, 64), 12, 100);
fn run_c9(s:ints) -> ints = record_res(s, 8, verify_http3(s, 0, 13), 0);
fn step_9(s:ints) -> ints = run_c9(wr_c9(s));
fn wr_c10(s:ints) -> ints = w(w(w(w(w(s, 0, 5), 1, 3), 2, 1), 3, 0), 4, 0);
fn run_c10(s:ints) -> ints = record_res(s, 9, verify_http3(s, 0, 5), 0);
fn step_10(s:ints) -> ints = run_c10(wr_c10(s));
fn wr_c11(s:ints) -> ints = w(w(w(s, 0, 7), 1, 1), 2, 4);
fn run_c11(s:ints) -> ints = record_res(s, 10, verify_http3(s, 0, 3), 0);
fn step_11(s:ints) -> ints = run_c11(wr_c11(s));
fn wr_c12(s:ints) -> ints = w(w(w(s, 0, 13), 1, 1), 2, 8);
fn run_c12(s:ints) -> ints = record_res(s, 11, verify_http3(s, 0, 3), 0);
fn step_12(s:ints) -> ints = run_c12(wr_c12(s));
fn wr_c13(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 64), 2, 64), 3, 0), 4, 0), 5, 0), 6, 0), 7, 0), 8, 0), 9, 0), 10, 0), 11, 0), 12, 0), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0), 28, 0), 29, 0), 30, 0), 31, 0), 32, 0), 33, 0), 34, 0), 35, 0), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 0), 44, 0), 45, 0), 46, 0), 47, 0), 48, 0), 49, 0), 50, 0), 51, 0), 52, 0), 53, 0), 54, 0), 55, 0), 56, 0), 57, 0), 58, 0), 59, 0), 60, 0), 61, 0), 62, 0), 63, 0), 64, 0), 65, 0), 66, 0);
fn run_c13(s:ints) -> ints = record_res(s, 12, verify_http3(s, 0, 67), 0);
fn step_13(s:ints) -> ints = run_c13(wr_c13(s));
fn wr_c14(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 0), 8, 0), 9, 0), 10, 0), 11, 0), 12, 0), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0), 28, 0), 29, 0), 30, 0), 31, 0), 32, 0), 33, 0), 34, 0), 35, 0), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 0), 44, 0), 45, 0), 46, 0), 47, 0);
fn run_c14(s:ints) -> ints = record_res(s, 13, verify_http3(s, 0, 48), 0);
fn step_14(s:ints) -> ints = run_c14(wr_c14(s));
fn wr_c15(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 34), 2, 0), 3, 0), 4, 192), 5, 192), 6, 192), 7, 192), 8, 192), 9, 192), 10, 192), 11, 192), 12, 192), 13, 192), 14, 192), 15, 192), 16, 192), 17, 192), 18, 192), 19, 192), 20, 192), 21, 192), 22, 192), 23, 192), 24, 192), 25, 192), 26, 192), 27, 192), 28, 192), 29, 192), 30, 192), 31, 192), 32, 192), 33, 192), 34, 192), 35, 192);
fn run_c15(s:ints) -> ints = record_res(s, 14, verify_http3(s, 0, 36), 0);
fn step_15(s:ints) -> ints = run_c15(wr_c15(s));
fn wr_c16(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 4), 1, 3), 2, 6), 3, 96), 4, 0), 5, 1), 6, 3), 7, 0), 8, 0), 9, 209), 10, 0), 11, 2), 12, 65), 13, 66), 14, 7), 15, 1), 16, 0);
fn run_c16(s:ints) -> ints = record_res(s, 15, verify_http3(s, 0, 17), 0);
fn step_16(s:ints) -> ints = run_c16(wr_c16(s));
fn wr_c17(s:ints) -> ints = w(s, 0, 64);
fn run_c17(s:ints) -> ints = record_res(s, 16, verify_http3(s, 0, 1), 1);
fn step_17(s:ints) -> ints = run_c17(wr_c17(s));
fn wr_c18(s:ints) -> ints = w(w(w(s, 0, 0), 1, 128), 2, 0);
fn run_c18(s:ints) -> ints = record_res(s, 17, verify_http3(s, 0, 3), 1);
fn step_18(s:ints) -> ints = run_c18(wr_c18(s));
fn wr_c19(s:ints) -> ints = w(w(w(s, 0, 64), 1, 5), 2, 0);
fn run_c19(s:ints) -> ints = record_res(s, 18, verify_http3(s, 0, 3), 2);
fn step_19(s:ints) -> ints = run_c19(wr_c19(s));
fn wr_c20(s:ints) -> ints = w(w(w(w(w(s, 0, 128), 1, 0), 2, 0), 3, 64), 4, 0);
fn run_c20(s:ints) -> ints = record_res(s, 19, verify_http3(s, 0, 5), 2);
fn step_20(s:ints) -> ints = run_c20(wr_c20(s));
fn wr_c21(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 192), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 0);
fn run_c21(s:ints) -> ints = record_res(s, 20, verify_http3(s, 0, 8), 3);
fn step_21(s:ints) -> ints = run_c21(wr_c21(s));
fn wr_c22(s:ints) -> ints = w(w(s, 0, 2), 1, 0);
fn run_c22(s:ints) -> ints = record_res(s, 21, verify_http3(s, 0, 2), 5);
fn step_22(s:ints) -> ints = run_c22(wr_c22(s));
fn wr_c23(s:ints) -> ints = w(w(s, 0, 6), 1, 0);
fn run_c23(s:ints) -> ints = record_res(s, 22, verify_http3(s, 0, 2), 5);
fn step_23(s:ints) -> ints = run_c23(wr_c23(s));
fn wr_c24(s:ints) -> ints = w(w(s, 0, 8), 1, 0);
fn run_c24(s:ints) -> ints = record_res(s, 23, verify_http3(s, 0, 2), 5);
fn step_24(s:ints) -> ints = run_c24(wr_c24(s));
fn wr_c25(s:ints) -> ints = w(w(s, 0, 9), 1, 0);
fn run_c25(s:ints) -> ints = record_res(s, 24, verify_http3(s, 0, 2), 5);
fn step_25(s:ints) -> ints = run_c25(wr_c25(s));
fn wr_c26(s:ints) -> ints = w(w(s, 0, 14), 1, 0);
fn run_c26(s:ints) -> ints = record_res(s, 25, verify_http3(s, 0, 2), 6);
fn step_26(s:ints) -> ints = run_c26(wr_c26(s));
fn wr_c27(s:ints) -> ints = w(w(s, 0, 31), 1, 0);
fn run_c27(s:ints) -> ints = record_res(s, 26, verify_http3(s, 0, 2), 6);
fn step_27(s:ints) -> ints = run_c27(wr_c27(s));
fn wr_c28(s:ints) -> ints = w(w(w(w(s, 0, 0), 1, 5), 2, 1), 3, 2);
fn run_c28(s:ints) -> ints = record_res(s, 27, verify_http3(s, 0, 4), 7);
fn step_28(s:ints) -> ints = run_c28(wr_c28(s));
fn wr_c29(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 0), 8, 0), 9, 0), 10, 0), 11, 0), 12, 0), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0), 28, 0), 29, 0), 30, 0), 31, 0), 32, 0), 33, 0), 34, 0), 35, 0), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 0), 44, 0), 45, 0), 46, 0), 47, 0), 48, 0), 49, 0);
fn run_c29(s:ints) -> ints = record_res(s, 28, verify_http3(s, 0, 50), 8);
fn step_29(s:ints) -> ints = run_c29(wr_c29(s));
fn wr_c30(s:ints) -> ints = w(w(w(w(s, 0, 4), 1, 2), 2, 2), 3, 1);
fn run_c30(s:ints) -> ints = record_res(s, 29, verify_http3(s, 0, 4), 9);
fn step_30(s:ints) -> ints = run_c30(wr_c30(s));
fn wr_c31(s:ints) -> ints = w(w(w(w(w(s, 0, 4), 1, 3), 2, 3), 3, 64), 4, 100);
fn run_c31(s:ints) -> ints = record_res(s, 30, verify_http3(s, 0, 5), 9);
fn step_31(s:ints) -> ints = run_c31(wr_c31(s));
fn wr_c32(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 4), 1, 5), 2, 4), 3, 128), 4, 0), 5, 255), 6, 255);
fn run_c32(s:ints) -> ints = record_res(s, 31, verify_http3(s, 0, 7), 9);
fn step_32(s:ints) -> ints = run_c32(wr_c32(s));
fn wr_c33(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 4), 1, 5), 2, 5), 3, 128), 4, 0), 5, 64), 6, 0);
fn run_c33(s:ints) -> ints = record_res(s, 32, verify_http3(s, 0, 7), 9);
fn step_33(s:ints) -> ints = run_c33(wr_c33(s));
fn wr_c34(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 4), 1, 6), 2, 1), 3, 80), 4, 0), 5, 1), 6, 96), 7, 0);
fn run_c34(s:ints) -> ints = record_res(s, 33, verify_http3(s, 0, 8), 10);
fn step_34(s:ints) -> ints = run_c34(wr_c34(s));
fn wr_c35(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 4), 1, 8), 2, 6), 3, 67), 4, 232), 5, 7), 6, 10), 7, 6), 8, 71), 9, 208);
fn run_c35(s:ints) -> ints = record_res(s, 34, verify_http3(s, 0, 10), 10);
fn step_35(s:ints) -> ints = run_c35(wr_c35(s));
fn wr_c36(s:ints) -> ints = w(w(w(s, 0, 4), 1, 1), 2, 1);
fn run_c36(s:ints) -> ints = record_res(s, 35, verify_http3(s, 0, 3), 1);
fn step_36(s:ints) -> ints = run_c36(wr_c36(s));
fn wr_c37(s:ints) -> ints = w(w(w(s, 0, 1), 1, 1), 2, 0);
fn run_c37(s:ints) -> ints = record_res(s, 36, verify_http3(s, 0, 3), 11);
fn step_37(s:ints) -> ints = run_c37(wr_c37(s));
fn wr_c38(s:ints) -> ints = w(w(w(w(s, 0, 1), 1, 2), 2, 0), 3, 1);
fn run_c38(s:ints) -> ints = record_res(s, 37, verify_http3(s, 0, 4), 11);
fn step_38(s:ints) -> ints = run_c38(wr_c38(s));
fn wr_c39(s:ints) -> ints = w(w(w(w(s, 0, 1), 1, 2), 2, 0), 3, 128);
fn run_c39(s:ints) -> ints = record_res(s, 38, verify_http3(s, 0, 4), 11);
fn step_39(s:ints) -> ints = run_c39(wr_c39(s));
fn wr_c40(s:ints) -> ints = w(w(w(w(s, 0, 1), 1, 2), 2, 65), 3, 0);
fn run_c40(s:ints) -> ints = record_res(s, 39, verify_http3(s, 0, 4), 11);
fn step_40(s:ints) -> ints = run_c40(wr_c40(s));
fn wr_c41(s:ints) -> ints = w(w(w(w(w(w(s, 0, 1), 1, 4), 2, 0), 3, 0), 4, 255), 5, 36);
fn run_c41(s:ints) -> ints = record_res(s, 40, verify_http3(s, 0, 6), 12);
fn step_41(s:ints) -> ints = run_c41(wr_c41(s));
fn wr_c42(s:ints) -> ints = w(w(w(w(w(w(s, 0, 1), 1, 4), 2, 0), 3, 0), 4, 255), 5, 57);
fn run_c42(s:ints) -> ints = record_res(s, 41, verify_http3(s, 0, 6), 12);
fn step_42(s:ints) -> ints = run_c42(wr_c42(s));
fn wr_c43(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 6), 2, 0), 3, 0), 4, 95), 5, 84), 6, 1), 7, 120);
fn run_c43(s:ints) -> ints = record_res(s, 42, verify_http3(s, 0, 8), 12);
fn step_43(s:ints) -> ints = run_c43(wr_c43(s));
fn wr_c44(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 8), 2, 0), 3, 0), 4, 35), 5, 97), 6, 13), 7, 98), 8, 1), 9, 118);
fn run_c44(s:ints) -> ints = record_res(s, 43, verify_http3(s, 0, 10), 13);
fn step_44(s:ints) -> ints = run_c44(wr_c44(s));
fn wr_c45(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 15), 2, 0), 3, 0), 4, 33), 5, 107), 6, 10), 7, 118), 8, 10), 9, 73), 10, 110), 11, 106), 12, 101), 13, 99), 14, 116), 15, 101), 16, 100);
fn run_c45(s:ints) -> ints = record_res(s, 44, verify_http3(s, 0, 17), 13);
fn step_45(s:ints) -> ints = run_c45(wr_c45(s));
fn wr_c46(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 7), 2, 0), 3, 0), 4, 33), 5, 107), 6, 2), 7, 118), 8, 0);
fn run_c46(s:ints) -> ints = record_res(s, 45, verify_http3(s, 0, 9), 13);
fn step_46(s:ints) -> ints = run_c46(wr_c46(s));
fn wr_c47(s:ints) -> ints = w(w(w(w(w(s, 0, 1), 1, 3), 2, 0), 3, 0), 4, 16);
fn run_c47(s:ints) -> ints = record_res(s, 46, verify_http3(s, 0, 5), 14);
fn step_47(s:ints) -> ints = run_c47(wr_c47(s));
fn wr_c48(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 35), 2, 0), 3, 0), 4, 192), 5, 192), 6, 192), 7, 192), 8, 192), 9, 192), 10, 192), 11, 192), 12, 192), 13, 192), 14, 192), 15, 192), 16, 192), 17, 192), 18, 192), 19, 192), 20, 192), 21, 192), 22, 192), 23, 192), 24, 192), 25, 192), 26, 192), 27, 192), 28, 192), 29, 192), 30, 192), 31, 192), 32, 192), 33, 192), 34, 192), 35, 192), 36, 192);
fn run_c48(s:ints) -> ints = record_res(s, 47, verify_http3(s, 0, 37), 15);
fn step_48(s:ints) -> ints = run_c48(wr_c48(s));
fn grp_0(s:ints) -> ints = step_10(step_9(step_8(step_7(step_6(step_5(step_4(step_3(step_2(step_1(s))))))))));
fn grp_1(s:ints) -> ints = step_20(step_19(step_18(step_17(step_16(step_15(step_14(step_13(step_12(step_11(s))))))))));
fn grp_2(s:ints) -> ints = step_30(step_29(step_28(step_27(step_26(step_25(step_24(step_23(step_22(step_21(s))))))))));
fn grp_3(s:ints) -> ints = step_40(step_39(step_38(step_37(step_36(step_35(step_34(step_33(step_32(step_31(s))))))))));
fn grp_4(s:ints) -> ints = step_48(step_47(step_46(step_45(step_44(step_43(step_42(step_41(s))))))));

fn finalize(s:ints) -> ints =
  w(w(w(w(w(w(s, 7936, r(s, 7939) == 0 ? 0 : 1), 7937, 48), 7940, 15), 7941, 1), 7942, 1211322704), 7943, 1);

fn run_all(s:ints) -> ints = finalize(grp_4(grp_3(grp_2(grp_1(grp_0(s))))));

fn main(s:ints) -> ints = run_all(w(w(s, 7938, 0), 7939, 0));
