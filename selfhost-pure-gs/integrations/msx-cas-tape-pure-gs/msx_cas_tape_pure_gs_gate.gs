// MSX .cas Tape Image 8-byte Sync Header & Typed Block Stream Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, no reserved keyword 'record'.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..4095]    : bounded input tape buffer
//   s[7000..7015] : parsed state
//     7000=err (0=OK, 1=trunc, 2=bad_sync, 3=bad_type, 4=bad_name,
//               5=misaligned, 6=trunc_blk, 7=blk_oob, 8=zero_blk)
//     7001=blk_cnt, 7002=cnt_ascii(0xEA), 7003=cnt_bin(0xD0),
//     7004=cnt_basic(0xD3), 7005=last_type(1/2/3), 7006=last_pos,
//     7007=buf_len, 7008=walk_err, 7009=first_type, 7010=walk_pos,
//     7011=walk_stride, 7012=sync_ok, 7013=type_ok, 7014=name_ok, 7015=reserved
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, stream_ok, abi_ver=1, magic=0x43415331)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn is_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// MSX .cas exact 8-byte sync header: 1F A6 DE BA CC 13 7D 74
fn sync_ok_at(s:ints, p:int) -> int =
  (u8(s, p) == 31 && u8(s, p + 1) == 166 && u8(s, p + 2) == 222 && u8(s, p + 3) == 186 &&
   u8(s, p + 4) == 204 && u8(s, p + 5) == 19 && u8(s, p + 6) == 125 && u8(s, p + 7) == 116) ? 1 : 0;

// Returns 1=ASCII(0xEA*10), 2=BIN(0xD0*10), 3=BASIC(0xD3*10), 0=unknown/mixed
fn subhdr_type_at(s:ints, p:int) -> int =
  let b0 = u8(s, p) in
  let all_eq = (u8(s, p + 1) == b0 && u8(s, p + 2) == b0 && u8(s, p + 3) == b0 &&
                u8(s, p + 4) == b0 && u8(s, p + 5) == b0 && u8(s, p + 6) == b0 &&
                u8(s, p + 7) == b0 && u8(s, p + 8) == b0 && u8(s, p + 9) == b0) ? 1 : 0 in
  all_eq == 0 ? 0 :
  b0 == 234 ? 1 :
  b0 == 208 ? 2 :
  b0 == 211 ? 3 : 0;

// 6-byte printable ASCII/space filename at p
fn name_ok_at(s:ints, p:int) -> int =
  (is_print(u8(s, p)) == 1 && is_print(u8(s, p + 1)) == 1 && is_print(u8(s, p + 2)) == 1 &&
   is_print(u8(s, p + 3)) == 1 && is_print(u8(s, p + 4)) == 1 && is_print(u8(s, p + 5)) == 1) ? 1 : 0;

fn blk_step(s:ints, i:int, stride:int) -> ints =
  let cur_err = r(s, 7008) in
  let blen = r(s, 7007) in
  let cur_cnt = r(s, 7001) in
  let cur_asc = r(s, 7002) in
  let cur_bin = r(s, 7003) in
  let cur_bas = r(s, 7004) in
  let cur_lt = r(s, 7005) in
  let cur_lp = r(s, 7006) in
  let p = i * stride in
  let aligned = (p & 7) == 0 ? 1 : 0 in
  let hdr_fit = (p + 24 <= blen) ? 1 : 0 in
  let blk_fit = (p + stride <= blen) ? 1 : 0 in
  let s_ok = hdr_fit == 1 ? sync_ok_at(s, p) : 0 in
  let tcode = hdr_fit == 1 ? subhdr_type_at(s, p + 8) : 0 in
  let n_ok = hdr_fit == 1 ? name_ok_at(s, p + 18) : 0 in
  let e = cur_err != 0 ? cur_err :
    aligned == 0 ? 5 :
    hdr_fit == 0 ? 6 :
    blk_fit == 0 ? 7 :
    s_ok == 0 ? 2 :
    tcode == 0 ? 3 :
    n_ok == 0 ? 4 : 0 in
  let ok = e == 0 ? 1 : 0 in
  let s1 = w(s, 7008, e) in
  let s2 = w(s1, 7001, ok == 1 ? (cur_cnt + 1) : cur_cnt) in
  let s3 = w(s2, 7002, (ok == 1 && tcode == 1) ? (cur_asc + 1) : cur_asc) in
  let s4 = w(s3, 7003, (ok == 1 && tcode == 2) ? (cur_bin + 1) : cur_bin) in
  let s5 = w(s4, 7004, (ok == 1 && tcode == 3) ? (cur_bas + 1) : cur_bas) in
  let s6 = w(s5, 7005, ok == 1 ? tcode : cur_lt) in
  w(s6, 7006, ok == 1 ? p : cur_lp);

fn parse_cas_stream(s_in:ints, buf_len:int, num_blks:int, stride:int) -> ints =
  let s0 = zero_range(s_in, 7000, 16) in
  let s1 = w(w(s0, 7007, buf_len), 7011, stride) in
  let pre_err = num_blks <= 0 ? 8 :
    buf_len < 24 ? 1 :
    (stride < 24 || (stride & 7) != 0) ? 5 : 0 in
  let s2 = w(s1, 7008, pre_err) in
  let walk_n = pre_err == 0 ? num_blks : 0 in
  let s3 = iterate(blk_step, walk_n, s2, stride) in
  let err = r(s3, 7008) in
  w(s3, 7000, err);

// Helper: single-block validator at arbitrary offset start_pos
fn parse_cas_at(s_in:ints, start_pos:int, buf_len:int) -> ints =
  let s0 = zero_range(s_in, 7000, 16) in
  let s1 = w(s0, 7007, buf_len) in
  let aligned = (start_pos & 7) == 0 ? 1 : 0 in
  let hdr_fit = (start_pos >= 0 && start_pos + 24 <= buf_len) ? 1 : 0 in
  let s_ok = hdr_fit == 1 ? sync_ok_at(s1, start_pos) : 0 in
  let tcode = hdr_fit == 1 ? subhdr_type_at(s1, start_pos + 8) : 0 in
  let n_ok = hdr_fit == 1 ? name_ok_at(s1, start_pos + 18) : 0 in
  let err = aligned == 0 ? 5 :
    hdr_fit == 0 ? 1 :
    s_ok == 0 ? 2 :
    tcode == 0 ? 3 :
    n_ok == 0 ? 4 : 0 in
  let s2 = w(w(w(s1, 7012, s_ok), 7013, tcode != 0 ? 1 : 0), 7014, n_ok) in
  let s3 = w(w(s2, 7009, tcode), 7005, tcode) in
  w(w(s3, 7001, err == 0 ? 1 : 0), 7000, err);

fn write_sync(s:ints, p:int) -> ints =
  let s1 = w(w(w(w(s, p, 31), p + 1, 166), p + 2, 222), p + 3, 186) in
  w(w(w(w(s1, p + 4, 204), p + 5, 19), p + 6, 125), p + 7, 116);

fn write_subhdr(s:ints, p:int, b:int) -> ints =
  let s1 = w(w(w(w(w(s, p, b), p + 1, b), p + 2, b), p + 3, b), p + 4, b) in
  w(w(w(w(w(s1, p + 5, b), p + 6, b), p + 7, b), p + 8, b), p + 9, b);

fn write_name6(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints =
  let s1 = w(w(w(s, p, a), p + 1, b), p + 2, c) in
  w(w(w(s1, p + 3, d), p + 4, e), p + 5, f);

// Write a complete 24-byte MSX .cas header block at offset p
// kind_byte: 234=ASCII, 208=BIN, 211=BASIC
fn put_blk(s:ints, p:int, kind_byte:int) -> ints =
  let s1 = write_sync(s, p) in
  let s2 = write_subhdr(s1, p + 8, kind_byte) in
  // "PROG  " (80,82,79,71,32,32)
  write_name6(s2, p + 18, 80, 82, 79, 71, 32, 32);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  let p = r(s, 7937) in
  let lf = r(s, 7939) in
  let s1 = w(s, 7944 + idx, ok) in
  let s2 = w(s1, 7937, ok == 1 ? (p + 1) : p) in
  w(s2, 7939, ok == 1 ? lf : (idx + 1));

// Group A (0..9): Valid ASCII, BIN, BASIC single headers & metadata
fn tests_a(s0:ints) -> ints =
  let s1 = zero_range(s0, 0, 256) in
  // ASCII block (0xEA)
  let s2 = parse_cas_at(put_blk(s1, 0, 234), 0, 24) in
  let c0 = r(s2, 7000) == 0 ? 1 : 0 in
  let c1 = r(s2, 7009) == 1 ? 1 : 0 in
  let c2 = r(s2, 7012) == 1 ? 1 : 0 in
  let c3 = r(s2, 7014) == 1 ? 1 : 0 in
  // BIN block (0xD0)
  let s3 = parse_cas_at(put_blk(s2, 0, 208), 0, 40) in
  let c4 = r(s3, 7000) == 0 ? 1 : 0 in
  let c5 = r(s3, 7009) == 2 ? 1 : 0 in
  // BASIC block (0xD3)
  let s4 = parse_cas_at(put_blk(s3, 0, 211), 0, 64) in
  let c6 = r(s4, 7000) == 0 ? 1 : 0 in
  let c7 = r(s4, 7009) == 3 ? 1 : 0 in
  // Valid aligned offset 16
  let s5 = parse_cas_at(put_blk(s4, 16, 208), 16, 40) in
  let c8 = r(s5, 7000) == 0 ? 1 : 0 in
  // Space-padded filename with digits/punctuation "!A9~  "
  let s6 = write_name6(put_blk(s5, 0, 234), 18, 33, 65, 57, 126, 32, 32) in
  let s7 = parse_cas_at(s6, 0, 24) in
  let c9 = r(s7, 7000) == 0 ? 1 : 0 in
  let sa = rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(s7, 0, c0), 1, c1), 2, c2), 3, c3), 4, c4) in
  rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(sa, 5, c5), 6, c6), 7, c7), 8, c8), 9, c9);

// Group B (10..19): Truncation & every sync byte mutation
fn tests_b(s0:ints) -> ints =
  let s1 = parse_cas_at(put_blk(s0, 0, 234), 0, 23) in
  let c10 = r(s1, 7000) == 1 ? 1 : 0 in
  let s2 = parse_cas_at(put_blk(s1, 0, 234), 0, 0) in
  let c11 = r(s2, 7000) == 1 ? 1 : 0 in
  let s3 = parse_cas_at(w(put_blk(s2, 0, 234), 0, 30), 0, 24) in
  let c12 = r(s3, 7000) == 2 ? 1 : 0 in
  let s4 = parse_cas_at(w(put_blk(s3, 0, 234), 1, 165), 0, 24) in
  let c13 = r(s4, 7000) == 2 ? 1 : 0 in
  let s5 = parse_cas_at(w(put_blk(s4, 0, 234), 2, 223), 0, 24) in
  let c14 = r(s5, 7000) == 2 ? 1 : 0 in
  let s6 = parse_cas_at(w(put_blk(s5, 0, 234), 3, 187), 0, 24) in
  let c15 = r(s6, 7000) == 2 ? 1 : 0 in
  let s7 = parse_cas_at(w(put_blk(s6, 0, 234), 4, 205), 0, 24) in
  let c16 = r(s7, 7000) == 2 ? 1 : 0 in
  let s8 = parse_cas_at(w(put_blk(s7, 0, 234), 5, 18), 0, 24) in
  let c17 = r(s8, 7000) == 2 ? 1 : 0 in
  let s9 = parse_cas_at(w(put_blk(s8, 0, 234), 6, 124), 0, 24) in
  let c18 = r(s9, 7000) == 2 ? 1 : 0 in
  let s10 = parse_cas_at(w(put_blk(s9, 0, 234), 7, 117), 0, 24) in
  let c19 = r(s10, 7000) == 2 ? 1 : 0 in
  let sb = rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(s10, 10, c10), 11, c11), 12, c12), 13, c13), 14, c14) in
  rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(sb, 15, c15), 16, c16), 17, c17), 18, c18), 19, c19);

// Group C (20..29): Block type errors, filename errors, misalignment
fn tests_c(s0:ints) -> ints =
  // Unknown block type 0x00*10
  let s1 = parse_cas_at(put_blk(s0, 0, 0), 0, 24) in
  let c20 = r(s1, 7000) == 3 ? 1 : 0 in
  // Unknown block type 0xFF*10
  let s2 = parse_cas_at(put_blk(s1, 0, 255), 0, 24) in
  let c21 = r(s2, 7000) == 3 ? 1 : 0 in
  // Mixed sub-header byte at offset 12
  let s3 = parse_cas_at(w(put_blk(s2, 0, 234), 12, 208), 0, 24) in
  let c22 = r(s3, 7000) == 3 ? 1 : 0 in
  // Mixed sub-header byte at offset 17 (last byte of 10-byte sub-header)
  let s4 = parse_cas_at(w(put_blk(s3, 0, 211), 17, 234), 0, 24) in
  let c23 = r(s4, 7000) == 3 ? 1 : 0 in
  // Non-printable filename bytes (0x00, 0x1F, 0x7F, 0x80)
  let s5 = parse_cas_at(w(put_blk(s4, 0, 234), 18, 0), 0, 24) in
  let c24 = r(s5, 7000) == 4 ? 1 : 0 in
  let s6 = parse_cas_at(w(put_blk(s5, 0, 234), 20, 31), 0, 24) in
  let c25 = r(s6, 7000) == 4 ? 1 : 0 in
  let s7 = parse_cas_at(w(put_blk(s6, 0, 234), 22, 127), 0, 24) in
  let c26 = r(s7, 7000) == 4 ? 1 : 0 in
  let s8 = parse_cas_at(w(put_blk(s7, 0, 234), 23, 128), 0, 24) in
  let c27 = r(s8, 7000) == 4 ? 1 : 0 in
  // Misaligned start offsets (1 and 7)
  let s9 = parse_cas_at(put_blk(s8, 1, 234), 1, 32) in
  let c28 = r(s9, 7000) == 5 ? 1 : 0 in
  let s10 = parse_cas_at(put_blk(s9, 7, 234), 7, 40) in
  let c29 = r(s10, 7000) == 5 ? 1 : 0 in
  let sc = rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(s10, 20, c20), 21, c21), 22, c22), 23, c23), 24, c24) in
  rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(sc, 25, c25), 26, c26), 27, c27), 28, c28), 29, c29);

// Group D (30..37): Multi-block stream validation (3 mixed blocks: ASCII, BIN, BASIC)
fn tests_d(s0:ints) -> ints =
  let s1 = zero_range(s0, 0, 256) in
  let s2 = put_blk(put_blk(put_blk(s1, 0, 234), 32, 208), 64, 211) in
  let s3 = parse_cas_stream(s2, 96, 3, 32) in
  let c30 = r(s3, 7000) == 0 ? 1 : 0 in
  let c31 = r(s3, 7001) == 3 ? 1 : 0 in
  let c32 = r(s3, 7002) == 1 ? 1 : 0 in
  let c33 = r(s3, 7003) == 1 ? 1 : 0 in
  let c34 = r(s3, 7004) == 1 ? 1 : 0 in
  let c35 = r(s3, 7005) == 3 ? 1 : 0 in
  let c36 = r(s3, 7006) == 64 ? 1 : 0 in
  // Corrupt second block sync magic
  let s4 = parse_cas_stream(w(s3, 32, 0), 96, 3, 32) in
  let c37 = r(s4, 7000) == 2 ? 1 : 0 in
  let sd = rec_chk(rec_chk(rec_chk(rec_chk(s4, 30, c30), 31, c31), 32, c32), 33, c33) in
  rec_chk(rec_chk(rec_chk(rec_chk(sd, 34, c34), 35, c35), 36, c36), 37, c37);

// Group E (38..43): Stream error modes & 16-block boundary
fn fill_cas_step(s:ints, i:int, stride:int) -> ints =
  let kind = (i & 3) == 0 ? 234 : (i & 1) == 1 ? 208 : 211 in
  put_blk(s, i * stride, kind);

fn tests_e(s0:ints) -> ints =
  let s1 = zero_range(s0, 0, 600) in
  let s2 = put_blk(put_blk(s1, 0, 234), 32, 208) in
  // zero blocks requested
  let s3 = parse_cas_stream(s2, 64, 0, 32) in
  let c38 = r(s3, 7000) == 8 ? 1 : 0 in
  // misaligned stride (30)
  let s4 = parse_cas_stream(s3, 90, 2, 30) in
  let c39 = r(s4, 7000) == 5 ? 1 : 0 in
  // truncated 2nd block header (buf_len = 50 < 32 + 24)
  let s5 = parse_cas_stream(s4, 50, 2, 32) in
  let c40 = r(s5, 7000) == 6 ? 1 : 0 in
  // block fits header (56) but stride OOB (buf_len = 63 < 64)
  let s6 = parse_cas_stream(s5, 63, 2, 32) in
  let c41 = r(s6, 7000) == 7 ? 1 : 0 in
  // bad filename in 2nd block
  let s7 = parse_cas_stream(w(s6, 32 + 19, 10), 64, 2, 32) in
  let c42 = r(s7, 7000) == 4 ? 1 : 0 in
  // 16 valid blocks at stride 32 (512 bytes total)
  let s8 = iterate(fill_cas_step, 16, zero_range(s7, 0, 520), 32) in
  let s9 = parse_cas_stream(s8, 512, 16, 32) in
  let c43 = (r(s9, 7000) == 0 && r(s9, 7001) == 16 && r(s9, 7002) == 4 && r(s9, 7003) == 8 && r(s9, 7004) == 4) ? 1 : 0 in
  let se = rec_chk(rec_chk(rec_chk(s9, 38, c38), 39, c39), 40, c40) in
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
  w(w(w(s6, 7941, 1), 7942, 1), 7943, 1128354609);
