// ===========================================================================
// ARM ASTC Texture Container Header Pure-GS Zero-Libc Guard
// Strict linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// ===========================================================================
// Layout:
//   s[512..543] : ASTC 16-byte header buffer (1 byte per slot)
//   s[10..159]  : 50 test entries (3 ints each: ok, got, exp)
//   s[0..7]     : summary (1, total, pass_cnt, fail_cnt, det, zero_libc, ok, tag)
//
// Return codes:
//   0  OK
//   1  ERR_TRUNC_HDR (buf_len < 16)
//   2  ERR_BAD_MAGIC (not LE 0x5CA1AB13: 0x13 0xAB 0xA1 0x5C)
//   3  ERR_BAD_FOOTPRINT (not in official 2D/3D ASTC allowlist)
//   4  ERR_BAD_DIM_X (dim_x < 1 or dim_x > 16384)
//   5  ERR_BAD_DIM_Y (dim_y < 1 or dim_y > 16384)
//   6  ERR_BAD_DIM_Z (dim_z < 1 or dim_z > 1024)
//   7  ERR_OVERFLOW (block_count * 16 + 16 overflows safe i32 bound)
//   8  ERR_TRUNC_PAYLOAD (buf_len < 16 + block_count * 16)
//   9  ERR_TRAILING_BYTES (buf_len > 16 + block_count * 16)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn b_at(s:ints, off:int) -> int = r(s, 512 + off);
fn u24_le(s:ints, off:int) -> int =
  b_at(s, off) + b_at(s, off + 1) * 256 + b_at(s, off + 2) * 65536;

fn is_magic_astc(s:ints) -> int =
  (b_at(s, 0) == 19 && b_at(s, 1) == 171 && b_at(s, 2) == 161 && b_at(s, 3) == 92) ? 1 : 0;

fn is_fp_2d(bx:int, by:int) -> int =
  (bx == 4 && (by == 4)) ? 1 :
  (bx == 5 && (by == 4 || by == 5)) ? 1 :
  (bx == 6 && (by == 5 || by == 6)) ? 1 :
  (bx == 8 && (by == 5 || by == 6 || by == 8)) ? 1 :
  (bx == 10 && (by == 5 || by == 6 || by == 8 || by == 10)) ? 1 :
  (bx == 12 && (by == 10 || by == 12)) ? 1 : 0;

fn is_fp_3d(bx:int, by:int, bz:int) -> int =
  (bz == 3 && ((bx == 3 && by == 3) || (bx == 4 && by == 3) || (bx == 4 && by == 4))) ? 1 :
  (bz == 4 && ((bx == 4 && by == 4) || (bx == 5 && by == 4) || (bx == 5 && by == 5))) ? 1 :
  (bz == 5 && ((bx == 5 && by == 5) || (bx == 6 && by == 5) || (bx == 6 && by == 6))) ? 1 :
  (bz == 6 && (bx == 6 && by == 6)) ? 1 : 0;

fn is_fp_valid(bx:int, by:int, bz:int) -> int =
  bz == 1 ? is_fp_2d(bx, by) : is_fp_3d(bx, by, bz);

fn check_payload(bc_x:int, bc_y:int, bc_z:int, buf_len:int) -> int =
  let max_bc = 134217726 in
  bc_x > max_bc / bc_y ? 7 :
  let xy = bc_x * bc_y in
  xy > max_bc / bc_z ? 7 :
  let bc = xy * bc_z in
  let exp_len = 16 + bc * 16 in
  buf_len < exp_len ? 8 :
  buf_len > exp_len ? 9 : 0;

fn validate_astc(s:ints, buf_len:int) -> int =
  buf_len < 16 ? 1 :
  is_magic_astc(s) == 0 ? 2 :
  let bx = b_at(s, 4) in
  let by = b_at(s, 5) in
  let bz = b_at(s, 6) in
  is_fp_valid(bx, by, bz) == 0 ? 3 :
  let dx = u24_le(s, 7) in
  let dy = u24_le(s, 10) in
  let dz = u24_le(s, 13) in
  (dx < 1 || dx > 16384) ? 4 :
  (dy < 1 || dy > 16384) ? 5 :
  (dz < 1 || dz > 1024) ? 6 :
  let bc_x = (dx + bx - 1) / bx in
  let bc_y = (dy + by - 1) / by in
  let bc_z = (dz + bz - 1) / bz in
  check_payload(bc_x, bc_y, bc_z, buf_len);

fn wr_u24_le(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, 512 + off, v % 256) in
  let s2 = w(s1, 512 + off + 1, (v / 256) % 256) in
  w(s2, 512 + off + 2, (v / 65536) % 256);

fn wr_magic(s:ints, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = w(s, 512, b0) in
  let s2 = w(s1, 513, b1) in
  let s3 = w(s2, 514, b2) in
  w(s3, 515, b3);

fn wr_hdr(s:ints, bx:int, by:int, bz:int, dx:int, dy:int, dz:int) -> ints =
  let s1 = wr_magic(s, 19, 171, 161, 92) in
  let s2 = w(s1, 516, bx) in
  let s3 = w(s2, 517, by) in
  let s4 = w(s3, 518, bz) in
  let s5 = wr_u24_le(s4, 7, dx) in
  let s6 = wr_u24_le(s5, 10, dy) in
  wr_u24_le(s6, 13, dz);

fn save_res(s:ints, idx:int, got:int, exp:int) -> ints =
  let ok = (got == exp) ? 1 : 0 in
  let bad = (got == exp) ? 0 : 1 in
  let base = 10 + idx * 3 in
  let p0 = r(s, 2) in
  let f0 = r(s, 3) in
  let s1 = w(s, base, ok) in
  let s2 = w(s1, base + 1, got) in
  let s3 = w(s2, base + 2, exp) in
  let s4 = w(s3, 2, p0 + ok) in
  w(s4, 3, f0 + bad);

fn chk_a(s:ints, idx:int, buf_len:int, exp:int) -> ints =
  let got = validate_astc(s, buf_len) in
  save_res(s, idx, got, exp);

fn chk_fp(s:ints, idx:int, bx:int, by:int, bz:int, dx:int, dy:int, dz:int, exp_len:int, exp:int) -> ints =
  let s1 = wr_hdr(s, bx, by, bz, dx, dy, dz) in
  chk_a(s1, idx, exp_len, exp);

// 2D footprints (0..13): all 14 official ASTC 2D block sizes
fn run_b1(s:ints) -> ints =
  let s1 = chk_fp(s,  0,  4,  4, 1,  4,  4, 1, 32, 0) in
  let s2 = chk_fp(s1, 1,  5,  4, 1,  5,  4, 1, 32, 0) in
  let s3 = chk_fp(s2, 2,  5,  5, 1,  5,  5, 1, 32, 0) in
  let s4 = chk_fp(s3, 3,  6,  5, 1,  6,  5, 1, 32, 0) in
  let s5 = chk_fp(s4, 4,  6,  6, 1,  6,  6, 1, 32, 0) in
  let s6 = chk_fp(s5, 5,  8,  5, 1,  8,  5, 1, 32, 0) in
  let s7 = chk_fp(s6, 6,  8,  6, 1,  8,  6, 1, 32, 0) in
  chk_fp(s7, 7, 10, 5, 1, 10, 5, 1, 32, 0);

fn run_b2(s:ints) -> ints =
  let s1 = chk_fp(s,  8, 10,  6, 1, 10,  6, 1, 32, 0) in
  let s2 = chk_fp(s1, 9,  8,  8, 1,  8,  8, 1, 32, 0) in
  let s3 = chk_fp(s2, 10, 10, 8, 1, 10,  8, 1, 32, 0) in
  let s4 = chk_fp(s3, 11, 10, 10, 1, 10, 10, 1, 32, 0) in
  let s5 = chk_fp(s4, 12, 12, 10, 1, 12, 10, 1, 32, 0) in
  let s6 = chk_fp(s5, 13, 12, 12, 1, 12, 12, 1, 32, 0) in
  // 3D footprints (14..15)
  let s7 = chk_fp(s6, 14, 3, 3, 3, 3, 3, 3, 32, 0) in
  chk_fp(s7, 15, 4, 3, 3, 4, 3, 3, 32, 0);

// 3D footprints (16..23)
fn run_b3(s:ints) -> ints =
  let s1 = chk_fp(s,  16, 4, 4, 3, 4, 4, 3, 32, 0) in
  let s2 = chk_fp(s1, 17, 4, 4, 4, 4, 4, 4, 32, 0) in
  let s3 = chk_fp(s2, 18, 5, 4, 4, 5, 4, 4, 32, 0) in
  let s4 = chk_fp(s3, 19, 5, 5, 4, 5, 5, 4, 32, 0) in
  let s5 = chk_fp(s4, 20, 5, 5, 5, 5, 5, 5, 32, 0) in
  let s6 = chk_fp(s5, 21, 6, 5, 5, 6, 5, 5, 32, 0) in
  let s7 = chk_fp(s6, 22, 6, 6, 5, 6, 6, 5, 32, 0) in
  chk_fp(s7, 23, 6, 6, 6, 6, 6, 6, 32, 0);

// Ceil rounding, boundary dims, truncation & magic (24..33)
fn run_b4(s:ints) -> ints =
  let s1 = chk_fp(s,  24, 4, 4, 1, 1, 1, 1, 32, 0) in
  let s2 = chk_fp(s1, 25, 4, 4, 1, 5, 5, 1, 80, 0) in
  let s3 = chk_fp(s2, 26, 4, 4, 3, 9, 7, 3, 112, 0) in
  let s4 = chk_fp(s3, 27, 12, 12, 1, 16384, 16384, 1, 29855312, 0) in
  let s5 = chk_a(s4, 28, 0, 1) in
  let s6 = chk_a(s5, 29, 4, 1) in
  let s7 = chk_a(s6, 30, 15, 1) in
  let s8 = chk_a(wr_magic(wr_hdr(s7, 4, 4, 1, 4, 4, 1), 20, 171, 161, 92), 31, 32, 2) in
  let s9 = chk_a(wr_magic(s8, 19, 171, 161, 93), 32, 32, 2) in
  chk_a(wr_magic(s9, 92, 161, 171, 19), 33, 32, 2);

// Invalid footprints (34..40)
fn run_b5(s:ints) -> ints =
  let s1 = chk_fp(s,  34, 3, 3, 1, 4, 4, 1, 32, 3) in
  let s2 = chk_fp(s1, 35, 4, 5, 1, 4, 5, 1, 32, 3) in
  let s3 = chk_fp(s2, 36, 8, 8, 2, 8, 8, 2, 32, 3) in
  let s4 = chk_fp(s3, 37, 16, 16, 1, 16, 16, 1, 32, 3) in
  let s5 = chk_fp(s4, 38, 0, 4, 1, 4, 4, 1, 32, 3) in
  let s6 = chk_fp(s5, 39, 4, 4, 2, 4, 4, 2, 32, 3) in
  chk_fp(s6, 40, 3, 3, 4, 3, 3, 4, 32, 3);

// Invalid dims, payload mismatch & overflow (41..49)
fn run_b6(s:ints) -> ints =
  let s1 = chk_fp(s,  41, 4, 4, 1, 0, 4, 1, 32, 4) in
  let s2 = chk_fp(s1, 42, 4, 4, 1, 16385, 4, 1, 32, 4) in
  let s3 = chk_fp(s2, 43, 4, 4, 1, 4, 0, 1, 32, 5) in
  let s4 = chk_fp(s3, 44, 4, 4, 1, 4, 16385, 1, 32, 5) in
  let s5 = chk_fp(s4, 45, 4, 4, 4, 4, 4, 0, 32, 6) in
  let s6 = chk_fp(s5, 46, 4, 4, 4, 4, 4, 1025, 32, 6) in
  let s7 = chk_fp(s6, 47, 4, 4, 1, 16, 16, 1, 271, 8) in
  let s8 = chk_fp(s7, 48, 4, 4, 1, 16, 16, 1, 273, 9) in
  chk_fp(s8, 49, 4, 4, 4, 16384, 16384, 1024, 32, 7);

fn finalize_summary(s:ints, total:int) -> ints =
  let pass = r(s, 2) in
  let fail = r(s, 3) in
  let ok_all = (pass == total && fail == 0) ? 1 : 0 in
  let s0 = w(s, 0, 1) in
  let s1 = w(s0, 1, total) in
  let s2 = w(s1, 4, 1) in
  let s3 = w(s2, 5, 1) in
  let s4 = w(s3, 6, ok_all) in
  w(s4, 7, 1554098963);

fn main(s:ints) -> ints =
  let s1 = run_b1(s) in
  let s2 = run_b2(s1) in
  let s3 = run_b3(s2) in
  let s4 = run_b4(s3) in
  let s5 = run_b5(s4) in
  let s6 = run_b6(s5) in
  finalize_summary(s6, 50);
