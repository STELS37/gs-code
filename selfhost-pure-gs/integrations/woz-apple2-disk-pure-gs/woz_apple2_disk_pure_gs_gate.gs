// Apple II .woz v1/v2 Flux Disk Image Header & Chunk Directory Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..1023]    : input .woz container wire bytes
//   s[1024..1039] : parsed state
//     1024=err, 1025=hdr_ver (1/2), 1026=info_ver, 1027=disk_type,
//     1028=wp, 1029=sync, 1030=cleaned, 1031=chunk_count,
//     1032=pos, 1033=buf_len, 1034=creator_bad, 1035=seen_tmap,
//     1036=seen_trks, 1037=seen_flux, 1038=seen_meta, 1039=info_size
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x574F5A31)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rlu32_hi(s:ints, o:int) -> int = u8(s, o + 3);
fn rlu32_pos(s:ints, o:int) -> int =
  u8(s, o) + u8(s, o + 1) * 256 + u8(s, o + 2) * 65536 + u8(s, o + 3) * 16777216;

fn wb1(s:ints, i:int, v:int) -> ints = w(s, i, v & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wlu32(s:ints, i:int, v:int) -> ints =
  w(w(w(w(s, i, v & 255), i + 1, (v >> 8) & 255), i + 2, (v >> 16) & 255), i + 3, (v >> 24) & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn fail(s:ints, code:int) -> ints = w(s, 1024, code);

// Check 4-byte ASCII chunk IDs
fn is_id4(s:ints, o:int, a:int, b:int, c:int, d:int) -> int =
  (u8(s, o) == a && u8(s, o + 1) == b && u8(s, o + 2) == c && u8(s, o + 3) == d) ? 1 : 0;

fn is_info(s:ints, o:int) -> int = is_id4(s, o, 73, 78, 70, 79);
fn is_tmap(s:ints, o:int) -> int = is_id4(s, o, 84, 77, 65, 80);
fn is_trks(s:ints, o:int) -> int = is_id4(s, o, 84, 82, 75, 83);
fn is_flux(s:ints, o:int) -> int = is_id4(s, o, 70, 76, 85, 88);
fn is_meta(s:ints, o:int) -> int = is_id4(s, o, 77, 69, 84, 65);

fn creator_step(s:ints, i:int, _d:int) -> ints =
  let b = u8(s, 25 + i) in
  (b < 32 || b > 126) ? w(s, 1034, 1) : s;

fn mark_chunk(s:ints, o:int) -> ints =
  is_tmap(s, o) == 1 ? w(s, 1035, 1) :
  is_trks(s, o) == 1 ? w(s, 1036, 1) :
  is_flux(s, o) == 1 ? w(s, 1037, 1) :
  is_meta(s, o) == 1 ? w(s, 1038, 1) : s;

fn chunk_step(s:ints, idx:int, _d:int) -> ints =
  let err = r(s, 1024) in
  let pos = r(s, 1032) in
  let bl = r(s, 1033) in
  (err != 0 || pos == bl) ? s :
  (pos > bl || (bl - pos) < 8) ? fail(s, 4) :
  let allowed = (is_info(s, pos) == 1 || is_tmap(s, pos) == 1 ||
                 is_trks(s, pos) == 1 || is_flux(s, pos) == 1 ||
                 is_meta(s, pos) == 1) ? 1 : 0 in
  allowed == 0 ? fail(s, 6) :
  rlu32_hi(s, pos + 4) >= 128 ? fail(s, 7) :
  let csz = rlu32_pos(s, pos + 4) in
  csz > (bl - pos - 8) ? fail(s, 8) :
  let s1 = mark_chunk(s, pos) in
  w(w(s1, 1032, pos + 8 + csz), 1031, r(s1, 1031) + 1);

fn parse_woz(s:ints, buf_len:int) -> ints =
  let s0 = zero_range(s, 1024, 16) in
  let s1 = w(s0, 1033, buf_len) in
  buf_len < 12 ? fail(s1, 1) :
  let is_w1 = is_id4(s1, 0, 87, 79, 90, 49) in
  let is_w2 = is_id4(s1, 0, 87, 79, 90, 50) in
  (is_w1 == 0 && is_w2 == 0) ? fail(s1, 2) :
  (u8(s1, 4) != 255 || u8(s1, 5) != 10 || u8(s1, 6) != 13 || u8(s1, 7) != 10) ? fail(s1, 3) :
  let hver = is_w2 == 1 ? 2 : 1 in
  let s2 = w(s1, 1025, hver) in
  (buf_len - 12) < 8 ? fail(s2, 4) :
  is_info(s2, 12) == 0 ? fail(s2, 5) :
  rlu32_hi(s2, 16) >= 128 ? fail(s2, 7) :
  let isz = rlu32_pos(s2, 16) in
  isz > (buf_len - 20) ? fail(s2, 8) :
  isz < 37 ? fail(s2, 9) :
  let iver = u8(s2, 20) in
  (iver != 1 && iver != 2) ? fail(s2, 10) :
  let dtype = u8(s2, 21) in
  (dtype != 1 && dtype != 2) ? fail(s2, 11) :
  let wp = u8(s2, 22) in
  wp > 1 ? fail(s2, 12) :
  let sync = u8(s2, 23) in
  sync > 1 ? fail(s2, 13) :
  let cln = u8(s2, 24) in
  cln > 1 ? fail(s2, 14) :
  let s3 = iterate(creator_step, 32, s2, 0) in
  r(s3, 1034) != 0 ? fail(s3, 15) :
  let s4 = w(w(w(w(w(s3, 1026, iver), 1027, dtype), 1028, wp), 1029, sync), 1030, cln) in
  let s5 = w(w(w(s4, 1039, isz), 1032, 20 + isz), 1031, 1) in
  let s6 = iterate(chunk_step, 8, s5, 0) in
  r(s6, 1024) != 0 ? s6 :
  r(s6, 1032) != buf_len ? fail(s6, 16) :
  s6;

// Fill 32-byte creator field at s[25..56] with ASCII 'A' (65)
fn fill_creator_step(s:ints, i:int, b:int) -> ints = w(s, 25 + i, b);

// Build minimal valid WOZ container with INFO chunk (size=isz) at offset 12
fn mk_woz_base(s:ints, hver:int, isz:int, iver:int, dtype:int, wp:int, sync:int, cln:int) -> ints =
  let s0 = zero_range(s, 0, 128) in
  let s1 = wb4(s0, 0, 87, 79, 90, hver == 2 ? 50 : 49) in
  let s2 = wb4(s1, 4, 255, 10, 13, 10) in
  let s3 = wb4(s2, 8, 1, 2, 3, 4) in
  let s4 = wb4(s3, 12, 73, 78, 70, 79) in
  let s5 = wlu32(s4, 16, isz) in
  let s6 = wb4(s5, 20, iver, dtype, wp, sync) in
  let s7 = wb1(s6, 24, cln) in
  iterate(fill_creator_step, 32, s7, 65);

fn put_chunk(s:ints, o:int, a:int, b:int, c:int, d:int, sz:int) -> ints =
  wlu32(wb4(s, o, a, b, c, d), o + 4, sz);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  w(s, 7944 + idx, ok != 0 ? 1 : 0);

fn check_err(s:ints, idx:int, want:int) -> ints =
  rec_chk(s, idx, r(s, 1024) == want ? 1 : 0);

fn run_t1a(s_in:ints) -> ints =
  let z0 = zero_range(s_in, 7936, 64) in
  let z1 = zero_range(z0, 1024, 16) in
  let a0 = check_err(parse_woz(mk_woz_base(z1, 1, 60, 1, 1, 0, 0, 0), 80), 0, 0) in
  let a1 = rec_chk(a0, 1, (r(a0, 1025) == 1 && r(a0, 1026) == 1 && r(a0, 1027) == 1 && r(a0, 1031) == 1) ? 1 : 0) in
  let w2a = mk_woz_base(a1, 2, 37, 2, 2, 1, 1, 1) in
  let w2b = put_chunk(w2a, 57, 84, 77, 65, 80, 4) in
  let w2c = put_chunk(w2b, 69, 84, 82, 75, 83, 8) in
  let w2d = put_chunk(w2c, 85, 70, 76, 85, 88, 4) in
  let w2e = put_chunk(w2d, 97, 77, 69, 84, 65, 4) in
  let a2 = check_err(parse_woz(w2e, 109), 2, 0) in
  let a3 = rec_chk(a2, 3, (r(a2, 1025) == 2 && r(a2, 1026) == 2 && r(a2, 1027) == 2 && r(a2, 1028) == 1 && r(a2, 1029) == 1 && r(a2, 1030) == 1) ? 1 : 0) in
  rec_chk(a3, 4, (r(a3, 1031) == 5 && r(a3, 1035) == 1 && r(a3, 1036) == 1 && r(a3, 1037) == 1 && r(a3, 1038) == 1) ? 1 : 0);

fn run_t1b(a4:ints) -> ints =
  let a5 = check_err(parse_woz(mk_woz_base(a4, 1, 37, 1, 1, 0, 1, 0), 57), 5, 0) in
  let a6 = check_err(parse_woz(put_chunk(mk_woz_base(a5, 2, 37, 2, 1, 0, 0, 1), 57, 84, 77, 65, 80, 0), 65), 6, 0) in
  let a7 = rec_chk(a6, 7, (r(a6, 1031) == 2 && r(a6, 1035) == 1 && r(a6, 1036) == 0) ? 1 : 0) in
  let a8 = check_err(parse_woz(wb1(mk_woz_base(a7, 1, 37, 1, 1, 0, 0, 0), 25, 32), 57), 8, 0) in
  let a9 = check_err(parse_woz(wb1(mk_woz_base(a8, 1, 37, 1, 1, 0, 0, 0), 56, 126), 57), 9, 0) in
  let a10 = check_err(parse_woz(put_chunk(mk_woz_base(a9, 2, 37, 2, 2, 1, 0, 0), 57, 77, 69, 84, 65, 10), 75), 10, 0) in
  rec_chk(a10, 11, (r(a10, 1039) == 37 && r(a10, 1032) == 75) ? 1 : 0);

fn run_t2(b0:ints) -> ints =
  // 12..13: truncated header (buf_len=11, 0)
  let b1 = check_err(parse_woz(mk_woz_base(b0, 1, 37, 1, 1, 0, 0, 0), 11), 12, 1) in
  let b2 = check_err(parse_woz(mk_woz_base(b1, 1, 37, 1, 1, 0, 0, 0), 0), 13, 1) in
  // 14..17: bad magic ("WOZ3", "WOZ0", "XOZ1", "WIZ2")
  let b3 = check_err(parse_woz(wb1(mk_woz_base(b2, 1, 37, 1, 1, 0, 0, 0), 3, 51), 57), 14, 2) in
  let b4 = check_err(parse_woz(wb1(mk_woz_base(b3, 1, 37, 1, 1, 0, 0, 0), 3, 48), 57), 15, 2) in
  let b5 = check_err(parse_woz(wb1(mk_woz_base(b4, 1, 37, 1, 1, 0, 0, 0), 0, 88), 57), 16, 2) in
  let b6 = check_err(parse_woz(wb1(mk_woz_base(b5, 2, 37, 2, 1, 0, 0, 0), 1, 73), 57), 17, 2) in
  // 18..21: missing terminator bytes (0xFF, 0x0A, 0x0D, 0x0A)
  let b7 = check_err(parse_woz(wb1(mk_woz_base(b6, 1, 37, 1, 1, 0, 0, 0), 4, 254), 57), 18, 3) in
  let b8 = check_err(parse_woz(wb1(mk_woz_base(b7, 1, 37, 1, 1, 0, 0, 0), 5, 11), 57), 19, 3) in
  let b9 = check_err(parse_woz(wb1(mk_woz_base(b8, 1, 37, 1, 1, 0, 0, 0), 6, 10), 57), 20, 3) in
  let b10 = check_err(parse_woz(wb1(mk_woz_base(b9, 1, 37, 1, 1, 0, 0, 0), 7, 13), 57), 21, 3) in
  // 22..23: truncated chunk header (first chunk, second chunk)
  let b11 = check_err(parse_woz(mk_woz_base(b10, 1, 37, 1, 1, 0, 0, 0), 19), 22, 4) in
  check_err(parse_woz(mk_woz_base(b11, 1, 37, 1, 1, 0, 0, 0), 64), 23, 4);

fn run_t3(c0:ints) -> ints =
  // 24..25: first chunk not INFO (TMAP, META)
  let c1 = check_err(parse_woz(wb4(mk_woz_base(c0, 1, 37, 1, 1, 0, 0, 0), 12, 84, 77, 65, 80), 57), 24, 5) in
  let c2 = check_err(parse_woz(wb4(mk_woz_base(c1, 2, 37, 2, 1, 0, 0, 0), 12, 77, 69, 84, 65), 57), 25, 5) in
  // 26..27: unknown chunk ID ("BAD!", "ZZZZ")
  let c3 = check_err(parse_woz(put_chunk(mk_woz_base(c2, 1, 37, 1, 1, 0, 0, 0), 57, 66, 65, 68, 33, 0), 65), 26, 6) in
  let c4 = check_err(parse_woz(put_chunk(mk_woz_base(c3, 2, 37, 2, 1, 0, 0, 0), 57, 90, 90, 90, 90, 4), 69), 27, 6) in
  // 28..29: bit-31 overflow on INFO size and subsequent chunk size
  let c5 = check_err(parse_woz(wb1(mk_woz_base(c4, 1, 37, 1, 1, 0, 0, 0), 19, 128), 57), 28, 7) in
  let c6 = check_err(parse_woz(wb1(put_chunk(mk_woz_base(c5, 1, 37, 1, 1, 0, 0, 0), 57, 84, 77, 65, 80, 0), 64, 128), 65), 29, 7) in
  // 30..31: chunk size OOB (INFO, TMAP)
  let c7 = check_err(parse_woz(mk_woz_base(c6, 1, 38, 1, 1, 0, 0, 0), 57), 30, 8) in
  let c8 = check_err(parse_woz(put_chunk(mk_woz_base(c7, 1, 37, 1, 1, 0, 0, 0), 57, 84, 77, 65, 80, 1), 65), 31, 8) in
  // 32: INFO chunk size < 37
  let c9 = check_err(parse_woz(mk_woz_base(c8, 1, 36, 1, 1, 0, 0, 0), 56), 32, 9) in
  // 33..34: bad INFO version (0, 3)
  let c10 = check_err(parse_woz(mk_woz_base(c9, 1, 37, 0, 1, 0, 0, 0), 57), 33, 10) in
  check_err(parse_woz(mk_woz_base(c10, 2, 37, 3, 1, 0, 0, 0), 57), 34, 10);

fn run_t4(d0:ints) -> ints =
  // 35..36: bad disk_type (0, 3)
  let d1 = check_err(parse_woz(mk_woz_base(d0, 1, 37, 1, 0, 0, 0, 0), 57), 35, 11) in
  let d2 = check_err(parse_woz(mk_woz_base(d1, 1, 37, 1, 3, 0, 0, 0), 57), 36, 11) in
  // 37: write_protected > 1
  let d3 = check_err(parse_woz(mk_woz_base(d2, 1, 37, 1, 1, 2, 0, 0), 57), 37, 12) in
  // 38: synchronized > 1
  let d4 = check_err(parse_woz(mk_woz_base(d3, 1, 37, 1, 1, 0, 2, 0), 57), 38, 13) in
  // 39: cleaned > 1
  let d5 = check_err(parse_woz(mk_woz_base(d4, 1, 37, 1, 1, 0, 0, 2), 57), 39, 14) in
  // 40..42: non-printable creator byte (0, 31, 127)
  let d6 = check_err(parse_woz(wb1(mk_woz_base(d5, 1, 37, 1, 1, 0, 0, 0), 25, 0), 57), 40, 15) in
  let d7 = check_err(parse_woz(wb1(mk_woz_base(d6, 1, 37, 1, 1, 0, 0, 0), 40, 31), 57), 41, 15) in
  let d8 = check_err(parse_woz(wb1(mk_woz_base(d7, 1, 37, 1, 1, 0, 0, 0), 56, 127), 57), 42, 15) in
  // 43: extra chunks exceeding 8-chunk walk cap (pos != buf_len) -> err 16
  let x0 = mk_woz_base(d8, 2, 37, 2, 1, 0, 0, 0) in
  let x1 = put_chunk(x0, 57, 84, 77, 65, 80, 0) in
  let x2 = put_chunk(x1, 65, 84, 77, 65, 80, 0) in
  let x3 = put_chunk(x2, 73, 84, 77, 65, 80, 0) in
  let x4 = put_chunk(x3, 81, 84, 77, 65, 80, 0) in
  let x5 = put_chunk(x4, 89, 84, 77, 65, 80, 0) in
  let x6 = put_chunk(x5, 97, 84, 77, 65, 80, 0) in
  let x7 = put_chunk(x6, 105, 84, 77, 65, 80, 0) in
  let x8 = put_chunk(x7, 113, 84, 77, 65, 80, 0) in
  let x9 = put_chunk(x8, 121, 84, 77, 65, 80, 0) in
  check_err(parse_woz(x9, 129), 43, 16);

fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1464818225);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_t4(run_t3(run_t2(run_t1b(run_t1a(s))))), 0));
