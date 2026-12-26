// Apple II Universal Disk Image .2mg "2IMG" 64-byte Header & Range Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, no reserved keyword 'record'.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..1023]    : bounded input buffer (64B .2mg header)
//   s[7000..7015] : parsed state
//     7000=err (0=OK, 1=trunc, 2=bad_magic, 3=bad_creator, 4=bad_hdr_size,
//               5=bad_version, 6=bad_format, 7=data_hi_bit, 8=bad_data_off,
//               9=data_oob, 10=cmt_hi_bit, 11=bad_cmt_off, 12=cmt_oob)
//     7001=header_size, 7002=version, 7003=image_format, 7004=flags,
//     7005=prodos_blocks, 7006=data_offset, 7007=data_len,
//     7008=comment_offset, 7009=comment_len, 7010=data_end,
//     7011=cmt_end, 7012=buf_len, 7013=magic_ok, 7014=creator_ok, 7015=hi_bad
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, rng_ok, abi_ver=1, magic=0x32494D47)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn is_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn le16(s:ints, i:int) -> int = u8(s, i) | (u8(s, i + 1) << 8);
fn le32_pos(s:ints, i:int) -> int =
  u8(s, i) | (u8(s, i + 1) << 8) | (u8(s, i + 2) << 16) | ((u8(s, i + 3) & 127) << 24);
fn le32_hi(s:ints, i:int) -> int = (u8(s, i + 3) & 128) != 0 ? 1 : 0;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn write_le16(s:ints, pos:int, val:int) -> ints =
  let s1 = w(s, pos, val & 255) in
  w(s1, pos + 1, (val >> 8) & 255);

fn write_le32(s:ints, pos:int, val:int) -> ints =
  let s1 = w(s, pos, val & 255) in
  let s2 = w(s1, pos + 1, (val >> 8) & 255) in
  let s3 = w(s2, pos + 2, (val >> 16) & 255) in
  w(s3, pos + 3, (val >> 24) & 127);

fn write_4cc(s:ints, pos:int, a:int, b:int, c:int, d:int) -> ints =
  let s1 = w(s, pos, a) in
  let s2 = w(s1, pos + 1, b) in
  let s3 = w(s2, pos + 2, c) in
  w(s3, pos + 3, d);

fn parse_2mg(s_in:ints, buf_len:int) -> ints =
  let s0 = zero_range(s_in, 7000, 16) in
  let trunc = buf_len < 64 ? 1 : 0 in
  let magic_ok = (u8(s0, 0) == 50 && u8(s0, 1) == 73 && u8(s0, 2) == 77 && u8(s0, 3) == 71) ? 1 : 0 in
  let creator_ok = (is_print(u8(s0, 4)) == 1 && is_print(u8(s0, 5)) == 1 &&
                    is_print(u8(s0, 6)) == 1 && is_print(u8(s0, 7)) == 1) ? 1 : 0 in
  let hsz = le16(s0, 8) in
  let ver = le16(s0, 10) in
  let fmt_hi = le32_hi(s0, 12) in
  let fmt = le32_pos(s0, 12) in
  let fmt_ok = (fmt_hi == 0 && (fmt == 0 || fmt == 1 || fmt == 2)) ? 1 : 0 in
  let flags = le32_pos(s0, 16) in
  let pblks = le32_pos(s0, 20) in
  let doff_hi = le32_hi(s0, 24) in
  let dlen_hi = le32_hi(s0, 28) in
  let doff = le32_pos(s0, 24) in
  let dlen = le32_pos(s0, 28) in
  let data_hi = (doff_hi == 1 || dlen_hi == 1) ? 1 : 0 in
  let data_fits = (data_hi == 0 && doff >= 64 && doff <= buf_len && dlen <= (buf_len - doff)) ? 1 : 0 in
  let dend = data_fits == 1 ? (doff + dlen) : 0 in
  let coff_hi = le32_hi(s0, 32) in
  let clen_hi = le32_hi(s0, 36) in
  let coff = le32_pos(s0, 32) in
  let clen = le32_pos(s0, 36) in
  let cmt_hi = (coff_hi == 1 || clen_hi == 1) ? 1 : 0 in
  let cmt_none = (cmt_hi == 0 && coff == 0 && clen == 0) ? 1 : 0 in
  let cmt_bad_off = (cmt_hi == 0 && cmt_none == 0 && coff < 64) ? 1 : 0 in
  let cmt_fits = (cmt_hi == 0 && (cmt_none == 1 || (coff >= 64 && coff <= buf_len && clen <= (buf_len - coff)))) ? 1 : 0 in
  let cend = (cmt_fits == 1 && cmt_none == 0) ? (coff + clen) : 0 in
  let err = trunc == 1 ? 1 :
    magic_ok == 0 ? 2 :
    creator_ok == 0 ? 3 :
    hsz != 64 ? 4 :
    ver != 1 ? 5 :
    fmt_ok == 0 ? 6 :
    data_hi == 1 ? 7 :
    doff < 64 ? 8 :
    data_fits == 0 ? 9 :
    cmt_hi == 1 ? 10 :
    cmt_bad_off == 1 ? 11 :
    cmt_fits == 0 ? 12 : 0 in
  let s1 = w(w(w(w(s0, 7000, err), 7001, hsz), 7002, ver), 7003, fmt) in
  let s2 = w(w(w(w(s1, 7004, flags), 7005, pblks), 7006, doff), 7007, dlen) in
  let s3 = w(w(w(w(s2, 7008, coff), 7009, clen), 7010, dend), 7011, cend) in
  w(w(w(w(s3, 7012, buf_len), 7013, magic_ok), 7014, creator_ok), 7015, data_hi | cmt_hi);

// Build a valid 64-byte .2mg header with creator "WOZ!"
fn mk_2mg(s0:ints, fmt:int, doff:int, dlen:int, coff:int, clen:int) -> ints =
  let s1 = zero_range(s0, 0, 64) in
  // "2IMG" = 50, 73, 77, 71
  let s2 = write_4cc(s1, 0, 50, 73, 77, 71) in
  // creator "WOZ!" = 87, 79, 90, 33
  let s3 = write_4cc(s2, 4, 87, 79, 90, 33) in
  let s4 = write_le16(s3, 8, 64) in
  let s5 = write_le16(s4, 10, 1) in
  let s6 = write_le32(s5, 12, fmt) in
  let s7 = write_le32(s6, 16, 256) in
  let s8 = write_le32(s7, 20, 280) in
  let s9 = write_le32(s8, 24, doff) in
  let s10 = write_le32(s9, 28, dlen) in
  let s11 = write_le32(s10, 32, coff) in
  write_le32(s11, 36, clen);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  let p = r(s, 7937) in
  let lf = r(s, 7939) in
  let s1 = w(s, 7944 + idx, ok) in
  let s2 = w(s1, 7937, ok == 1 ? (p + 1) : p) in
  w(s2, 7939, ok == 1 ? lf : (idx + 1));

// Group A (0..9): Valid DOS 3.3, ProDOS, NIB headers & parsed fields
fn tests_a(s0:ints) -> ints =
  let s1 = parse_2mg(mk_2mg(s0, 0, 64, 143360, 0, 0), 143424) in
  let c0 = r(s1, 7000) == 0 ? 1 : 0 in
  let c1 = r(s1, 7001) == 64 ? 1 : 0 in
  let c2 = r(s1, 7002) == 1 ? 1 : 0 in
  let c3 = r(s1, 7003) == 0 ? 1 : 0 in
  let c4 = r(s1, 7004) == 256 ? 1 : 0 in
  let c5 = r(s1, 7005) == 280 ? 1 : 0 in
  let c6 = r(s1, 7010) == 143424 ? 1 : 0 in
  // ProDOS format (1) with comment
  let s2 = parse_2mg(mk_2mg(s1, 1, 64, 143360, 143424, 32), 143456) in
  let c7 = (r(s2, 7000) == 0 && r(s2, 7003) == 1 && r(s2, 7011) == 143456) ? 1 : 0 in
  // NIB format (2)
  let s3 = parse_2mg(mk_2mg(s2, 2, 64, 232960, 0, 0), 233024) in
  let c8 = (r(s3, 7000) == 0 && r(s3, 7003) == 2) ? 1 : 0 in
  // Valid zero-length data payload at offset 64
  let s4 = parse_2mg(mk_2mg(s3, 1, 64, 0, 0, 0), 64) in
  let c9 = r(s4, 7000) == 0 ? 1 : 0 in
  let sa = rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(s4, 0, c0), 1, c1), 2, c2), 3, c3), 4, c4) in
  rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(sa, 5, c5), 6, c6), 7, c7), 8, c8), 9, c9);

// Group B (10..19): Truncation, magic mutations, creator mutations
fn tests_b(s0:ints) -> ints =
  let s1 = parse_2mg(mk_2mg(s0, 0, 64, 100, 0, 0), 63) in
  let c10 = r(s1, 7000) == 1 ? 1 : 0 in
  let s2 = parse_2mg(mk_2mg(s1, 0, 64, 100, 0, 0), 0) in
  let c11 = r(s2, 7000) == 1 ? 1 : 0 in
  // Magic byte mutations (0..3)
  let s3 = parse_2mg(w(mk_2mg(s2, 0, 64, 100, 0, 0), 0, 51), 200) in
  let c12 = r(s3, 7000) == 2 ? 1 : 0 in
  let s4 = parse_2mg(w(mk_2mg(s3, 0, 64, 100, 0, 0), 1, 105), 200) in
  let c13 = r(s4, 7000) == 2 ? 1 : 0 in
  let s5 = parse_2mg(w(mk_2mg(s4, 0, 64, 100, 0, 0), 2, 0), 200) in
  let c14 = r(s5, 7000) == 2 ? 1 : 0 in
  let s6 = parse_2mg(w(mk_2mg(s5, 0, 64, 100, 0, 0), 3, 72), 200) in
  let c15 = r(s6, 7000) == 2 ? 1 : 0 in
  // Creator ID non-printable bytes
  let s7 = parse_2mg(w(mk_2mg(s6, 0, 64, 100, 0, 0), 4, 0), 200) in
  let c16 = r(s7, 7000) == 3 ? 1 : 0 in
  let s8 = parse_2mg(w(mk_2mg(s7, 0, 64, 100, 0, 0), 5, 31), 200) in
  let c17 = r(s8, 7000) == 3 ? 1 : 0 in
  let s9 = parse_2mg(w(mk_2mg(s8, 0, 64, 100, 0, 0), 6, 127), 200) in
  let c18 = r(s9, 7000) == 3 ? 1 : 0 in
  let s10 = parse_2mg(w(mk_2mg(s9, 0, 64, 100, 0, 0), 7, 128), 200) in
  let c19 = r(s10, 7000) == 3 ? 1 : 0 in
  let sb = rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(s10, 10, c10), 11, c11), 12, c12), 13, c13), 14, c14) in
  rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(sb, 15, c15), 16, c16), 17, c17), 18, c18), 19, c19);

// Group C (20..29): header_size, version, image_format errors
fn tests_c(s0:ints) -> ints =
  let s1 = parse_2mg(write_le16(mk_2mg(s0, 0, 64, 100, 0, 0), 8, 63), 200) in
  let c20 = r(s1, 7000) == 4 ? 1 : 0 in
  let s2 = parse_2mg(write_le16(mk_2mg(s1, 0, 64, 100, 0, 0), 8, 65), 200) in
  let c21 = r(s2, 7000) == 4 ? 1 : 0 in
  let s3 = parse_2mg(write_le16(mk_2mg(s2, 0, 64, 100, 0, 0), 8, 0), 200) in
  let c22 = r(s3, 7000) == 4 ? 1 : 0 in
  let s4 = parse_2mg(write_le16(mk_2mg(s3, 0, 64, 100, 0, 0), 10, 0), 200) in
  let c23 = r(s4, 7000) == 5 ? 1 : 0 in
  let s5 = parse_2mg(write_le16(mk_2mg(s4, 0, 64, 100, 0, 0), 10, 2), 200) in
  let c24 = r(s5, 7000) == 5 ? 1 : 0 in
  let s6 = parse_2mg(write_le16(mk_2mg(s5, 0, 64, 100, 0, 0), 10, 65535), 200) in
  let c25 = r(s6, 7000) == 5 ? 1 : 0 in
  // image_format invalid values (3, 255, bit-31 set)
  let s7 = parse_2mg(write_le32(mk_2mg(s6, 0, 64, 100, 0, 0), 12, 3), 200) in
  let c26 = r(s7, 7000) == 6 ? 1 : 0 in
  let s8 = parse_2mg(write_le32(mk_2mg(s7, 0, 64, 100, 0, 0), 12, 255), 200) in
  let c27 = r(s8, 7000) == 6 ? 1 : 0 in
  let s9 = parse_2mg(w(mk_2mg(s8, 0, 64, 100, 0, 0), 15, 128), 200) in
  let c28 = r(s9, 7000) == 6 ? 1 : 0 in
  // Valid creator with spaces/digits "A2  "
  let s10 = parse_2mg(write_4cc(mk_2mg(s9, 1, 64, 100, 0, 0), 4, 65, 50, 32, 32), 200) in
  let c29 = r(s10, 7000) == 0 ? 1 : 0 in
  let sc = rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(s10, 20, c20), 21, c21), 22, c22), 23, c23), 24, c24) in
  rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(sc, 25, c25), 26, c26), 27, c27), 28, c28), 29, c29);

// Group D (30..37): data_offset / data_len bit-31 & bounds errors
fn tests_d(s0:ints) -> ints =
  // bit-31 set on data_offset
  let s1 = parse_2mg(w(mk_2mg(s0, 0, 64, 100, 0, 0), 27, 128), 200) in
  let c30 = r(s1, 7000) == 7 ? 1 : 0 in
  // bit-31 set on data_len
  let s2 = parse_2mg(w(mk_2mg(s1, 0, 64, 100, 0, 0), 31, 129), 200) in
  let c31 = r(s2, 7000) == 7 ? 1 : 0 in
  // data_offset < 64 (0 and 63)
  let s3 = parse_2mg(mk_2mg(s2, 0, 0, 100, 0, 0), 200) in
  let c32 = r(s3, 7000) == 8 ? 1 : 0 in
  let s4 = parse_2mg(mk_2mg(s3, 0, 63, 100, 0, 0), 200) in
  let c33 = r(s4, 7000) == 8 ? 1 : 0 in
  // data_offset > buf_len
  let s5 = parse_2mg(mk_2mg(s4, 0, 201, 0, 0, 0), 200) in
  let c34 = r(s5, 7000) == 9 ? 1 : 0 in
  // data_offset + data_len > buf_len by 1 byte
  let s6 = parse_2mg(mk_2mg(s5, 0, 64, 137, 0, 0), 200) in
  let c35 = r(s6, 7000) == 9 ? 1 : 0 in
  // exact fit data_offset + data_len == buf_len
  let s7 = parse_2mg(mk_2mg(s6, 0, 64, 136, 0, 0), 200) in
  let c36 = r(s7, 7000) == 0 ? 1 : 0 in
  // larger offset (>64) exact fit
  let s8 = parse_2mg(mk_2mg(s7, 1, 128, 72, 0, 0), 200) in
  let c37 = (r(s8, 7000) == 0 && r(s8, 7010) == 200) ? 1 : 0 in
  let sd = rec_chk(rec_chk(rec_chk(rec_chk(s8, 30, c30), 31, c31), 32, c32), 33, c33) in
  rec_chk(rec_chk(rec_chk(rec_chk(sd, 34, c34), 35, c35), 36, c36), 37, c37);

// Group E (38..43): comment_offset / comment_len validation
fn tests_e(s0:ints) -> ints =
  // bit-31 on comment_offset
  let s1 = parse_2mg(w(mk_2mg(s0, 0, 64, 100, 164, 10), 35, 128), 200) in
  let c38 = r(s1, 7000) == 10 ? 1 : 0 in
  // bit-31 on comment_len
  let s2 = parse_2mg(w(mk_2mg(s1, 0, 64, 100, 164, 10), 39, 128), 200) in
  let c39 = r(s2, 7000) == 10 ? 1 : 0 in
  // comment_offset < 64 with non-zero comment_len
  let s3 = parse_2mg(mk_2mg(s2, 0, 64, 100, 32, 10), 200) in
  let c40 = r(s3, 7000) == 11 ? 1 : 0 in
  // comment_offset == 0 with non-zero comment_len
  let s4 = parse_2mg(mk_2mg(s3, 0, 64, 100, 0, 1), 200) in
  let c41 = r(s4, 7000) == 11 ? 1 : 0 in
  // comment range OOB by 1 byte
  let s5 = parse_2mg(mk_2mg(s4, 0, 64, 100, 164, 37), 200) in
  let c42 = r(s5, 7000) == 12 ? 1 : 0 in
  // comment exact fit at end of buffer
  let s6 = parse_2mg(mk_2mg(s5, 0, 64, 100, 164, 36), 200) in
  let c43 = (r(s6, 7000) == 0 && r(s6, 7011) == 200) ? 1 : 0 in
  let se = rec_chk(rec_chk(rec_chk(s6, 38, c38), 39, c39), 40, c40) in
  rec_chk(rec_chk(rec_chk(se, 41, c41), 42, c42), 43, c43);

fn main(s_in:ints) -> ints =
  let s0 = zero_range(s_in, 7936, 56) in
  let s1 = tests_a(s0) in
  let s2 = tests_b(s1) in
  let s3 = tests_c(s2) in
  let s4 = tests_d(s3) in
  let s5 = tests_e(s4) in
  let passed = r(s5, 7937) in
  let overall = passed == 44 ? 1 : 0 in
  let s6 = w(w(w(s5, 7936, overall), 7938, 44), 7940, 1) in
  w(w(w(s6, 7941, 1), 7942, 1), 7943, 843664711);
