// Pure-GS zero-libc Acorn RISC OS DrawFile ("Draw") header & object stream validator
// Header (40 bytes, little-endian):
//   0x00..0x03 : ASCII "Draw" (68, 114, 97, 119)
//   0x04..0x07 : LE32 major_version == 201
//   0x08..0x0B : LE32 minor_version == 0
//   0x0C..0x17 : 12-byte space-padded printable ASCII creator_id (0x20..0x7E)
//   0x18..0x27 : signed LE32 bbox (min_x, min_y, max_x >= min_x, max_y >= min_y)
// Object stream (starting at offset 40):
//   LE32 obj_type in {0, 1, 2, 5, 6, 7, 11, 12, 13}
//   LE32 obj_size >= 8, obj_size % 4 == 0, offset + obj_size <= buf_len
// Memory map (geo 4096, --region-result):
//   0..4     : [magic=0x44524157 ("DRAW"), pass_count, err_count, ok_flag, total_tests=44]
//   50..53   : [walk_off, walk_err, walk_cnt, creator_err]
//   100..255 : 156-byte scratch DrawFile buffer
//   300..343 : per-test result flags (1=PASS, 0=FAIL)

fn r(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn w(s:ints, idx:int, val:int) -> ints = ints_set(s, idx, val);

fn rd_u32_nn_le(s:ints, off:int) -> int =
  let b3 = r(s, off + 3) in
  (b3 >= 128) ? -1 : r(s, off) + r(s, off + 1) * 256 + r(s, off + 2) * 65536 + b3 * 16777216;

fn s_hi(b3:int) -> int = (b3 >= 128) ? (b3 - 256) : b3;
fn u24_lo(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256 + r(s, off + 2) * 65536;

// Signed LE32 comparison: a >= b without bit-31 shift
fn sle32_ge(s:ints, off_a:int, off_b:int) -> int =
  let ha = s_hi(r(s, off_a + 3)) in
  let hb = s_hi(r(s, off_b + 3)) in
  let la = u24_lo(s, off_a) in
  let lb = u24_lo(s, off_b) in
  ((ha > hb) || ((ha == hb) && (la >= lb))) ? 1 : 0;

fn is_valid_obj_type(t:int) -> int =
  ((t == 0) || (t == 1) || (t == 2) || (t == 5) || (t == 6) ||
   (t == 7) || (t == 11) || (t == 12) || (t == 13)) ? 1 : 0;

fn creator_step(s:ints, i:int, base:int) -> ints =
  let ch = r(s, base + 12 + i) in
  let bad = ((ch < 32) || (ch > 126)) ? 1 : 0 in
  let prev = r(s, 53) in
  w(s, 53, (bad != 0) ? 1 : prev);

fn check_creator(s:ints, base:int) -> ints =
  let s1 = w(s, 53, 0) in
  iterate(creator_step, 12, s1, base);

fn walk_step(s:ints, i:int, buf_len:int) -> ints =
  let off = r(s, 50) in
  let err = r(s, 51) in
  let cnt = r(s, 52) in
  let active = ((err == 0) && (off < buf_len)) ? 1 : 0 in
  let hdr_ok = ((active != 0) && (off + 8 <= buf_len)) ? 1 : 0 in
  let otype = (hdr_ok != 0) ? rd_u32_nn_le(s, 100 + off) : -1 in
  let osize = (hdr_ok != 0) ? rd_u32_nn_le(s, 100 + off + 4) : -1 in
  let step_ok = ((hdr_ok != 0) && (is_valid_obj_type(otype) != 0) && (osize >= 8) && ((osize & 3) == 0) && (off + osize <= buf_len)) ? 1 : 0 in
  let s1 = w(s, 50, (active != 0) ? ((step_ok != 0) ? (off + osize) : off) : off) in
  let s2 = w(s1, 51, (active != 0) ? ((step_ok != 0) ? 0 : 1) : err) in
  w(s2, 52, (active != 0) ? ((step_ok != 0) ? (cnt + 1) : cnt) : cnt);

fn run_walk(s:ints, buf_len:int) -> ints =
  let s1 = w(w(w(s, 50, 40), 51, 0), 52, 0) in
  iterate(walk_step, 16, s1, buf_len);

fn validate_drawfile(s:ints, base:int, buf_len:int) -> ints =
  let sc = check_creator(s, base) in
  let sw = (buf_len >= 40) ? run_walk(sc, buf_len) : w(sc, 51, 1) in
  let magic_ok = ((r(sw, base) == 68) && (r(sw, base + 1) == 114) && (r(sw, base + 2) == 97) && (r(sw, base + 3) == 119)) ? 1 : 0 in
  let maj_ok = (rd_u32_nn_le(sw, base + 4) == 201) ? 1 : 0 in
  let min_ok = (rd_u32_nn_le(sw, base + 8) == 0) ? 1 : 0 in
  let cr_ok = (r(sw, 53) == 0) ? 1 : 0 in
  let bx_ok = sle32_ge(sw, base + 32, base + 24) in
  let by_ok = sle32_ge(sw, base + 36, base + 28) in
  let walk_ok = ((r(sw, 51) == 0) && (r(sw, 50) == buf_len)) ? 1 : 0 in
  let ok = ((buf_len >= 40) && (magic_ok != 0) && (maj_ok != 0) && (min_ok != 0) && (cr_ok != 0) && (bx_ok != 0) && (by_ok != 0) && (walk_ok != 0)) ? 1 : 0 in
  w(sw, 54, ok);

// Buffer builder helpers (base=100)
fn clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_step, 156, s, 100);

fn wr_u32_le(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, off, v & 255) in
  let s2 = w(s1, off + 1, (v / 256) & 255) in
  let s3 = w(s2, off + 2, (v / 65536) & 255) in
  w(s3, off + 3, (v / 16777216) & 255);

fn wr_raw_u32(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn fill_sp_step(s:ints, i:int, base:int) -> ints = w(s, base + 12 + i, 32);

fn build_hdr(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w(w(w(w(s0, 100, 68), 101, 114), 102, 97), 103, 119) in
  let s2 = wr_u32_le(s1, 104, 201) in
  let s3 = wr_u32_le(s2, 108, 0) in
  let s4 = iterate(fill_sp_step, 12, s3, 100) in
  let s5 = wr_u32_le(s4, 132, 100) in
  wr_u32_le(s5, 136, 100);

fn add_obj(s:ints, off:int, otype:int, osize:int) -> ints =
  let s1 = wr_u32_le(s, 100 + off, otype) in
  wr_u32_le(s1, 100 + off + 4, osize);

fn check_vec(s:ints, idx:int, buf_len:int, want:int) -> ints =
  let sv = validate_drawfile(s, 100, buf_len) in
  let got = r(sv, 54) in
  let pass = (got == want) ? 1 : 0 in
  let ok = r(sv, 1) in
  let err = r(sv, 2) in
  let s1 = w(sv, 300 + idx, pass) in
  let s2 = w(s1, 1, (pass != 0) ? ok + 1 : ok) in
  w(s2, 2, (pass != 0) ? err : err + 1);

fn fill_tilde_step(s:ints, i:int, base:int) -> ints = w(s, base + 12 + i, 126);

fn run_b1(s:ints) -> ints =
  // 0..10: valid empty + all 9 valid object types + multi-obj stream
  let s0  = check_vec(build_hdr(s), 0, 40, 1) in
  let s1  = check_vec(add_obj(build_hdr(s0), 40, 0, 8), 1, 48, 1) in
  let s2  = check_vec(add_obj(build_hdr(s1), 40, 1, 12), 2, 52, 1) in
  let s3  = check_vec(add_obj(build_hdr(s2), 40, 2, 16), 3, 56, 1) in
  let s4  = check_vec(add_obj(build_hdr(s3), 40, 5, 20), 4, 60, 1) in
  let s5  = check_vec(add_obj(build_hdr(s4), 40, 6, 8), 5, 48, 1) in
  let s6  = check_vec(add_obj(build_hdr(s5), 40, 7, 12), 6, 52, 1) in
  let s7  = check_vec(add_obj(build_hdr(s6), 40, 11, 24), 7, 64, 1) in
  let s8  = check_vec(add_obj(build_hdr(s7), 40, 12, 8), 8, 48, 1) in
  let s9  = check_vec(add_obj(build_hdr(s8), 40, 13, 8), 9, 48, 1) in
  let m1  = add_obj(add_obj(add_obj(add_obj(build_hdr(s9), 40, 0, 8), 48, 2, 16), 64, 1, 12), 76, 6, 8) in
  check_vec(m1, 10, 84, 1);

fn run_b2(s:ints) -> ints =
  // 11..17: multi-obj + bbox + creator boundary valid cases; 18..21: trunc/magic
  let m2  = add_obj(add_obj(add_obj(add_obj(add_obj(build_hdr(s), 40, 5, 12), 52, 7, 8), 60, 11, 16), 76, 12, 8), 84, 13, 8) in
  let s11 = check_vec(m2, 11, 92, 1) in
  let zbb = wr_u32_le(wr_u32_le(build_hdr(s11), 132, 0), 136, 0) in
  let s12 = check_vec(zbb, 12, 40, 1) in
  let nbb = wr_raw_u32(wr_raw_u32(build_hdr(s12), 124, 24, 252, 255, 255), 128, 12, 254, 255, 255) in
  let s13 = check_vec(nbb, 13, 40, 1) in
  let bnb = wr_raw_u32(wr_raw_u32(wr_raw_u32(wr_raw_u32(build_hdr(s13), 124, 0, 248, 255, 255), 128, 0, 250, 255, 255), 132, 100, 255, 255, 255), 136, 200, 255, 255, 255) in
  let s14 = check_vec(bnb, 14, 40, 1) in
  let ext = wr_raw_u32(wr_raw_u32(wr_raw_u32(wr_raw_u32(build_hdr(s14), 124, 0, 0, 0, 128), 128, 0, 0, 0, 128), 132, 255, 255, 255, 127), 136, 255, 255, 255, 127) in
  let s15 = check_vec(ext, 15, 40, 1) in
  let s16 = check_vec(build_hdr(s15), 16, 40, 1) in
  let s17 = check_vec(iterate(fill_tilde_step, 12, build_hdr(s16), 100), 17, 40, 1) in
  let s18 = check_vec(build_hdr(s17), 18, 0, 0) in
  let s19 = check_vec(build_hdr(s18), 19, 39, 0) in
  let s20 = check_vec(w(build_hdr(s19), 100, 100), 20, 40, 0) in
  check_vec(w(w(w(w(build_hdr(s20), 100, 68), 101, 82), 102, 65), 103, 87), 21, 40, 0);

fn run_b3(s:ints) -> ints =
  // 22..32: bad magic, bad versions, non-printable creator
  let s22 = check_vec(w(build_hdr(s), 103, 88), 22, 40, 0) in
  let s23 = check_vec(w(build_hdr(s22), 100, 0), 23, 40, 0) in
  let s24 = check_vec(wr_u32_le(build_hdr(s23), 104, 200), 24, 40, 0) in
  let s25 = check_vec(wr_u32_le(build_hdr(s24), 104, 202), 25, 40, 0) in
  let s26 = check_vec(w(build_hdr(s25), 107, 128), 26, 40, 0) in
  let s27 = check_vec(wr_u32_le(build_hdr(s26), 108, 1), 27, 40, 0) in
  let s28 = check_vec(wr_u32_le(build_hdr(s27), 108, 256), 28, 40, 0) in
  let s29 = check_vec(w(build_hdr(s28), 112, 31), 29, 40, 0) in
  let s30 = check_vec(w(build_hdr(s29), 123, 127), 30, 40, 0) in
  let s31 = check_vec(w(build_hdr(s30), 116, 0), 31, 40, 0) in
  check_vec(wr_u32_le(wr_u32_le(build_hdr(s31), 124, 100), 132, 99), 32, 40, 0);

fn run_b4(s:ints) -> ints =
  // 33..43: inverted bbox + invalid/unaligned/OOB objects
  let s33 = check_vec(wr_u32_le(wr_u32_le(build_hdr(s), 128, 100), 136, 99), 33, 40, 0) in
  let s34 = check_vec(wr_raw_u32(wr_raw_u32(build_hdr(s33), 124, 251, 255, 255, 255), 132, 246, 255, 255, 255), 34, 40, 0) in
  let s35 = check_vec(wr_raw_u32(wr_raw_u32(build_hdr(s34), 128, 1, 0, 0, 0), 136, 255, 255, 255, 255), 35, 40, 0) in
  let s36 = check_vec(build_hdr(s35), 36, 44, 0) in
  let s37 = check_vec(add_obj(build_hdr(s36), 40, 3, 8), 37, 48, 0) in
  let s38 = check_vec(add_obj(build_hdr(s37), 40, 4, 8), 38, 48, 0) in
  let s39 = check_vec(add_obj(build_hdr(s38), 40, 10, 8), 39, 48, 0) in
  let s40 = check_vec(add_obj(build_hdr(s39), 40, 14, 8), 40, 48, 0) in
  let s41 = check_vec(add_obj(build_hdr(s40), 40, 0, 4), 41, 48, 0) in
  let s42 = check_vec(add_obj(build_hdr(s41), 40, 0, 10), 42, 50, 0) in
  check_vec(add_obj(build_hdr(s42), 40, 0, 16), 43, 52, 0);

fn main(s:ints) -> ints =
  let s0 = w(w(w(w(w(s, 0, 1146241367), 1, 0), 2, 0), 3, 0), 4, 44) in
  let s1 = run_b1(s0) in
  let s2 = run_b2(s1) in
  let s3 = run_b3(s2) in
  let s4 = run_b4(s3) in
  let ok = r(s4, 1) in
  let err = r(s4, 2) in
  w(s4, 3, ((ok == 44) && (err == 0)) ? 1 : 0);
