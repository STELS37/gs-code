// DigiBooster Pro (.dbm) IFF-Style Chunk Stream Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input DBM0 wire bytes (8-byte BE header + chunk stream)
//   s[1024..1047] : parser state & outputs
//     1024=err, 1025=ver_major, 1026=ver_minor, 1027=info_count, 1028=name_count,
//     1029=chunk_count, 1030=pos, 1031=instruments, 1032=samples, 1033=songs,
//     1034=patterns, 1035=channels, 1036=in_len, 1037=seen_nul, 1038=bad_str,
//     1039=done, 1040=known_count, 1041=name_off
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x44424D30)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rbu16(s:ints, o:int) -> int = u8(s, o) * 256 + u8(s, o + 1);
fn rbu32_hi(s:ints, o:int) -> int = u8(s, o);
fn rbu32_pos(s:ints, o:int) -> int =
  u8(s, o) * 16777216 + u8(s, o + 1) * 65536 + u8(s, o + 2) * 256 + u8(s, o + 3);

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wbu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, (v >> 8) & 255), i + 1, v & 255);
fn wbu32(s:ints, i:int, v:int) -> ints =
  w(w(w(w(s, i, (v >> 24) & 255), i + 1, (v >> 16) & 255), i + 2, (v >> 8) & 255), i + 3, v & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;
fn id_eq(s:ints, o:int, a:int, b:int, c:int, d:int) -> int =
  (u8(s, o) == a && u8(s, o + 1) == b && u8(s, o + 2) == c && u8(s, o + 3) == d) ? 1 : 0;

// ---------------------------------------------------------------------------
// DBM0 Parser & Security Verifier
// Error codes:
//   0  = OK
//   1  = truncated header (< 8 B)
//   2  = invalid magic (expected "DBM0")
//   3  = invalid ver_major (expected 2 or 3)
//   4  = invalid ver_minor (expected <= 99)
//   5  = truncated chunk header / trailing garbage (0 < rem < 8)
//   6  = invalid chunk ID (must be 4 uppercase ASCII 'A'..'Z')
//   7  = chunk size bit-31 negative-like
//   8  = chunk overflows buffer (pos + 8 + size > in_len)
//   9  = chunk count cap exceeded (> 24 chunks)
//   10 = duplicate INFO chunk
//   11 = invalid INFO size (!= 10)
//   12 = invalid INFO instruments (> 255)
//   13 = invalid INFO samples (> 255)
//   14 = invalid INFO songs (< 1)
//   15 = invalid INFO patterns (> 256)
//   16 = invalid INFO channels (outside 1..128)
//   17 = invalid NAME size (!= 44)
//   18 = invalid NAME string (non-ASCII / control / non-zero after NUL)
//   19 = missing mandatory INFO chunk
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(w(s, 1024, code), 1039, 1);

fn __l_chk_info(s:ints, pay:int, sz:int, nxt:int) -> ints =
  r(s, 1027) != 0 ? __l_fail(s, 10) :
  sz != 10 ? __l_fail(s, 11) :
  let inst = rbu16(s, pay) in
  inst > 255 ? __l_fail(s, 12) :
  let smp = rbu16(s, pay + 2) in
  smp > 255 ? __l_fail(s, 13) :
  let sng = rbu16(s, pay + 4) in
  sng < 1 ? __l_fail(s, 14) :
  let pat = rbu16(s, pay + 6) in
  pat > 256 ? __l_fail(s, 15) :
  let ch = rbu16(s, pay + 8) in
  (ch < 1 || ch > 128) ? __l_fail(s, 16) :
  w(w(w(w(w(w(w(w(w(s, 1027, 1), 1031, inst), 1032, smp), 1033, sng), 1034, pat), 1035, ch), 1030, nxt), 1029, r(s, 1029) + 1), 1040, r(s, 1040) + 1);

fn __l_chk_name(s:ints, pay:int, sz:int, nxt:int) -> ints =
  sz != 44 ? __l_fail(s, 17) :
  w(w(w(w(w(s, 1028, r(s, 1028) + 1), 1041, pay), 1030, nxt), 1029, r(s, 1029) + 1), 1040, r(s, 1040) + 1);

fn __l_chk_other(s:ints, pos:int, nxt:int) -> ints =
  let known = (id_eq(s, pos, 83, 79, 78, 71) == 1 ||
               id_eq(s, pos, 73, 78, 83, 84) == 1 ||
               id_eq(s, pos, 80, 65, 84, 84) == 1 ||
               id_eq(s, pos, 83, 77, 80, 76) == 1) ? 1 : 0 in
  w(w(w(s, 1030, nxt), 1029, r(s, 1029) + 1), 1040, r(s, 1040) + known);

fn __l_walk_chunk(s:ints, pos:int, in_len:int) -> ints =
  (is_upper(u8(s, pos)) == 0 || is_upper(u8(s, pos + 1)) == 0 ||
   is_upper(u8(s, pos + 2)) == 0 || is_upper(u8(s, pos + 3)) == 0) ? __l_fail(s, 6) :
  rbu32_hi(s, pos + 4) >= 128 ? __l_fail(s, 7) :
  let sz = rbu32_pos(s, pos + 4) in
  (in_len - pos - 8 < sz) ? __l_fail(s, 8) :
  let pay = pos + 8 in
  let nxt = pay + sz in
  id_eq(s, pos, 73, 78, 70, 79) == 1 ? __l_chk_info(s, pay, sz, nxt) :
  id_eq(s, pos, 78, 65, 77, 69) == 1 ? __l_chk_name(s, pay, sz, nxt) :
  __l_chk_other(s, pos, nxt);

fn walk_step(s:ints, _i:int, in_len:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1039) != 0) ? s :
  let pos = r(s, 1030) in
  pos == in_len ? w(s, 1039, 1) :
  (in_len - pos < 8) ? __l_fail(s, 5) :
  __l_walk_chunk(s, pos, in_len);

fn str_step(s:ints, i:int, base:int) -> ints =
  r(s, 1038) != 0 ? s :
  let ch = u8(s, base + i) in
  ch == 0 ? w(s, 1037, 1) :
  r(s, 1037) != 0 ? w(s, 1038, 1) :
  (ch >= 32 && ch <= 126) ? s : w(s, 1038, 1);

fn __l_post_walk(s:ints, in_len:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1030) != in_len ? __l_fail(s, 9) :
  r(s, 1027) != 1 ? __l_fail(s, 19) :
  r(s, 1028) == 0 ? s :
  let s1 = iterate(str_step, 44, w(w(s, 1037, 0), 1038, 0), r(s, 1041)) in
  r(s1, 1038) != 0 ? __l_fail(s1, 18) : s1;

fn __l_p0(s:ints, in_len:int) -> ints =
  in_len < 8 ? __l_fail(s, 1) :
  id_eq(s, 0, 68, 66, 77, 48) == 0 ? __l_fail(s, 2) :
  let vmaj = u8(s, 4) in
  (vmaj != 2 && vmaj != 3) ? __l_fail(s, 3) :
  let vmin = u8(s, 5) in
  vmin > 99 ? __l_fail(s, 4) :
  __l_post_walk(iterate(walk_step, 24, w(w(w(w(s, 1025, vmaj), 1026, vmin), 1030, 8), 1036, in_len), in_len), in_len);

fn parse_dbm(s:ints, in_len:int) -> ints =
  __l_p0(zero_range(s, 1024, 24), in_len);

// ---------------------------------------------------------------------------
// Fixture builders & check recorder
// ---------------------------------------------------------------------------
fn chk_eq(s:ints, cid:int, slot:int, want:int) -> ints =
  w(s, 7944 + cid, r(s, slot) == want ? 1 : 0);

fn put_hdr(s:ints, vmaj:int, vmin:int) -> ints =
  wb1(wb1(wb4(zero_range(s, 0, 480), 0, 68, 66, 77, 48), 4, vmaj), 5, vmin);

fn put_info(s:ints, off:int, inst:int, smp:int, sng:int, pat:int, ch:int) -> ints =
  let s1 = wbu32(wb4(s, off, 73, 78, 70, 79), off + 4, 10) in
  wbu16(wbu16(wbu16(wbu16(wbu16(s1, off + 8, inst), off + 10, smp), off + 12, sng), off + 14, pat), off + 16, ch);

fn put_name_chunk(s:ints, off:int) -> ints =
  let s1 = wbu32(wb4(s, off, 78, 65, 77, 69), off + 4, 44) in
  wb4(s1, off + 8, 68, 66, 77, 49);

fn put_empty_chunk(s:ints, off:int, a:int, b:int, c:int, d:int) -> ints =
  wbu32(wb4(s, off, a, b, c, d), off + 4, 0);

// Minimal valid DBM0 v2.21 with INFO chunk (total 26 B: 8 hdr + 18 INFO)
fn put_min_ok(s:ints) -> ints =
  put_info(put_hdr(s, 2, 21), 8, 12, 8, 1, 16, 8);

// Full valid DBM0 v3.01 with NAME (52 B) + INFO (18 B) + SONG/INST/PATT/SMPL (4*8=32 B) = 110 B
fn put_full_ok(s:ints) -> ints =
  let s1 = put_name_chunk(put_hdr(s, 3, 1), 8) in
  let s2 = put_info(s1, 60, 20, 15, 2, 32, 16) in
  let s3 = put_empty_chunk(s2, 78, 83, 79, 78, 71) in
  let s4 = put_empty_chunk(s3, 86, 73, 78, 83, 84) in
  let s5 = put_empty_chunk(s4, 94, 80, 65, 84, 84) in
  put_empty_chunk(s5, 102, 83, 77, 80, 76);

fn add_25_step(s:ints, i:int, _d:int) -> ints =
  put_empty_chunk(s, 26 + i * 8, 80, 65, 84, 84);

fn put_25_chunks(s:ints) -> ints =
  iterate(add_25_step, 24, put_min_ok(s), 0);

// ---------------------------------------------------------------------------
// Test groups (42 checks: 0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0..10: full valid DBM0 v3.01 with NAME + INFO + SONG/INST/PATT/SMPL
  let s0 = chk_eq(parse_dbm(put_full_ok(s), 110), 0, 1024, 0) in
  let s1 = chk_eq(s0, 1, 1025, 3) in
  let s2 = chk_eq(s1, 2, 1026, 1) in
  let s3 = chk_eq(s2, 3, 1027, 1) in
  let s4 = chk_eq(s3, 4, 1028, 1) in
  let s5 = chk_eq(s4, 5, 1029, 6) in
  let s6 = chk_eq(s5, 6, 1040, 6) in
  let s7 = chk_eq(s6, 7, 1031, 20) in
  let s8 = chk_eq(s7, 8, 1032, 15) in
  let s9 = chk_eq(s8, 9, 1033, 2) in
  chk_eq(s9, 10, 1035, 16);

fn run_h1(s:ints) -> ints =
  // 11..12: truncated header (0 B, 7 B)
  let s11 = chk_eq(parse_dbm(put_min_ok(s), 0), 11, 1024, 1) in
  let s12 = chk_eq(parse_dbm(put_min_ok(s11), 7), 12, 1024, 1) in
  // 13..15: bad magic variants
  let s13 = chk_eq(parse_dbm(wb1(put_min_ok(s12), 0, 88), 26), 13, 1024, 2) in
  let s14 = chk_eq(parse_dbm(wb1(put_min_ok(s13), 3, 49), 26), 14, 1024, 2) in
  let s15 = chk_eq(parse_dbm(wb4(put_min_ok(s14), 0, 100, 98, 109, 48), 26), 15, 1024, 2) in
  // 16..18: bad ver_major (0, 1, 4)
  let s16 = chk_eq(parse_dbm(wb1(put_min_ok(s15), 4, 0), 26), 16, 1024, 3) in
  let s17 = chk_eq(parse_dbm(wb1(put_min_ok(s16), 4, 1), 26), 17, 1024, 3) in
  let s18 = chk_eq(parse_dbm(wb1(put_min_ok(s17), 4, 4), 26), 18, 1024, 3) in
  // 19..20: bad ver_minor (100, 255)
  let s19 = chk_eq(parse_dbm(wb1(put_min_ok(s18), 5, 100), 26), 19, 1024, 4) in
  let s20 = chk_eq(parse_dbm(wb1(put_min_ok(s19), 5, 255), 26), 20, 1024, 4) in
  // 21: valid ver_minor=99, ver_major=2
  chk_eq(parse_dbm(wb1(put_min_ok(s20), 5, 99), 26), 21, 1024, 0);

fn run_s0(s:ints) -> ints =
  // 22..23: trailing garbage / truncated chunk header (1 B, 7 B)
  let s22 = chk_eq(parse_dbm(put_min_ok(s), 27), 22, 1024, 5) in
  let s23 = chk_eq(parse_dbm(put_min_ok(s22), 33), 23, 1024, 5) in
  // 24..25: invalid chunk ID (lowercase, digit)
  let s24 = chk_eq(parse_dbm(wb1(put_min_ok(s23), 8, 105), 26), 24, 1024, 6) in
  let s25 = chk_eq(parse_dbm(wb1(put_min_ok(s24), 11, 48), 26), 25, 1024, 6) in
  // 26..27: chunk size bit-31 set & overflow past in_len
  let s26 = chk_eq(parse_dbm(wb4(put_min_ok(s25), 12, 128, 0, 0, 10), 26), 26, 1024, 7) in
  let s27 = chk_eq(parse_dbm(wbu32(put_min_ok(s26), 12, 11), 26), 27, 1024, 8) in
  // 28: chunk cap exceeded (25 chunks = 26 + 24*8 = 218 B)
  let s28 = chk_eq(parse_dbm(put_25_chunks(s27), 218), 28, 1024, 9) in
  // 29: duplicate INFO chunk
  let s29 = chk_eq(parse_dbm(put_info(put_min_ok(s28), 26, 1, 1, 1, 1, 4), 44), 29, 1024, 10) in
  // 30: missing INFO chunk (header only, 8 B)
  let s30 = chk_eq(parse_dbm(put_hdr(s29, 2, 21), 8), 30, 1024, 19) in
  // 31: missing INFO chunk (only SONG chunk, 16 B)
  chk_eq(parse_dbm(put_empty_chunk(put_hdr(s30, 2, 21), 8, 83, 79, 78, 71), 16), 31, 1024, 19);

fn run_s1(s:ints) -> ints =
  // 32: invalid INFO size (9 B instead of 10)
  let s32 = chk_eq(parse_dbm(wbu32(put_min_ok(s), 12, 9), 25), 32, 1024, 11) in
  // 33: INFO instruments > 255
  let s33 = chk_eq(parse_dbm(put_info(put_hdr(s32, 2, 21), 8, 256, 8, 1, 16, 8), 26), 33, 1024, 12) in
  // 34: INFO samples > 255
  let s34 = chk_eq(parse_dbm(put_info(put_hdr(s33, 2, 21), 8, 12, 256, 1, 16, 8), 26), 34, 1024, 13) in
  // 35: INFO songs == 0
  let s35 = chk_eq(parse_dbm(put_info(put_hdr(s34, 2, 21), 8, 12, 8, 0, 16, 8), 26), 35, 1024, 14) in
  // 36: INFO patterns > 256
  let s36 = chk_eq(parse_dbm(put_info(put_hdr(s35, 2, 21), 8, 12, 8, 1, 257, 8), 26), 36, 1024, 15) in
  // 37..38: INFO channels == 0 and 129
  let s37 = chk_eq(parse_dbm(put_info(put_hdr(s36, 2, 21), 8, 12, 8, 1, 16, 0), 26), 37, 1024, 16) in
  let s38 = chk_eq(parse_dbm(put_info(put_hdr(s37, 2, 21), 8, 12, 8, 1, 16, 129), 26), 38, 1024, 16) in
  // 39: invalid NAME size (43 B instead of 44)
  let s39 = chk_eq(parse_dbm(wbu32(put_full_ok(s38), 12, 43), 109), 39, 1024, 17) in
  // 40: invalid NAME control char (0x07)
  let s40 = chk_eq(parse_dbm(wb1(put_full_ok(s39), 16, 7), 110), 40, 1024, 18) in
  // 41: invalid NAME non-zero byte after NUL
  chk_eq(parse_dbm(wb1(put_full_ok(s40), 22, 65), 110), 41, 1024, 18);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1145195824);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
