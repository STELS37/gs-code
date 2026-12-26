// Pure-GS zero-libc Pillar-5 Semantic Lowering & Static Verification Pass
// Replaces awk analyzer in scripts/gs-semantic-lower.sh.
// CLI: gs_semantic_lower.elf <lower|check|check-topology> <in_file> [schema1 ...]
// Memory: 16 MB anonymous mmap arena (0 libc, 0 malloc, 0 /tmp).

// --- Low-level byte & integer helpers (uses builtin buf_byte / buf_set_byte) ---
fn rd_u16(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256;

fn wr_u16(b:int, off:int, v:int) -> int =
  let r0 = buf_set_byte(b, off, v % 256) in
  let r1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  r0 + r1;

fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn rd_i32(b:int, off:int) -> int =
  let u = rd_u32(b, off) in
  u >= 2147483648 ? (u - 4294967296) : u;

fn wr_u32(b:int, off:int, v:int) -> int =
  let r0 = buf_set_byte(b, off, v & 255) in
  let r1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let r2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let r3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  r0 + r1 + r2 + r3;

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + rd_u32(b, off + 4) * 4294967296;

fn wr_u64(b:int, off:int, v:int) -> int =
  let lo = v % 4294967296 in
  let hi = (v / 4294967296) % 4294967296 in
  wr_u32(b, off, lo) + wr_u32(b, off + 4, hi);

fn copy_bb_step(acc:int, i:int, b:int) -> int =
  let d = rd_u32(b, 180) in
  let s = rd_u32(b, 184) in
  acc + buf_set_byte(b, d + i, buf_byte(b, s + i));

fn copy_bb(b:int, dst:int, src:int, len:int) -> int =
  len <= 0 ? 0 :
  let u0 = wr_u32(b, 180, dst) in
  let u1 = wr_u32(b, 184, src) in
  iterate(copy_bb_step, len + (u0 + u1) * 0, 0, b);

fn copy_ptr_step(acc:int, i:int, b:int) -> int =
  let d = rd_u32(b, 180) in
  let p = rd_u64(b, 1040) in
  let c = buf_byte(p, i) in
  acc + buf_set_byte(b, d + i, c);

fn copy_ptr(b:int, dst:int, ptr:int, len:int) -> int =
  len <= 0 ? 0 :
  let u0 = wr_u32(b, 180, dst) in
  let u1 = wr_u64(b, 1040, ptr) in
  iterate(copy_ptr_step, len + (u0 + u1) * 0, 0, b);

fn cstr_len_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let p = rd_u64(b, 1040) in
  let c = buf_byte(p, i) in
  c == 0 ? i : -1;

fn cstr_len(b:int, ptr:int) -> int =
  let u = wr_u64(b, 1040, ptr) in
  let r = iterate(cstr_len_step, 4096 + u * 0, -1, b) in
  r < 0 ? 4096 : r;

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ident(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;

// --- Output helpers ---
effect(write)
fn wr_slice(fd:int, b:int, off:int, len:int) -> int =
  len <= 0 ? 0 : sys_write(fd, b + off, len);

fn i64_digits_step(acc:int, i:int, b:int) -> int =
  let v = rd_u64(b, 1048) in
  v == 0 ? acc :
  let d = v % 10 in
  let q = v / 10 in
  let u0 = wr_u64(b, 1048, q) in
  let u1 = buf_set_byte(b, 1024 + (23 - i), 48 + d) in
  acc + 1 + (u0 + u1) * 0;

effect(write)
fn wr_int(fd:int, b:int, val:int) -> int =
  val == 0 ? sys_write(fd, "0", 1) :
  let neg = val < 0 ? 1 : 0 in
  let mag = neg == 1 ? (0 - val) : val in
  let u0 = wr_u64(b, 1048, mag) in
  let n = iterate(i64_digits_step, 24 + u0 * 0, 0, b) in
  let w0 = neg == 1 ? sys_write(fd, "-", 1) : 0 in
  let w1 = sys_write(fd, b + 1024 + (24 - n), n) in
  w0 + w1;

// Append decimal int to buffer @ out_pos (stored at 68)
fn buf_app_byte(b:int, cur_slot:int, ch:int) -> int =
  let p = rd_u32(b, cur_slot) in
  let r0 = buf_set_byte(b, p, ch) in
  let r1 = wr_u32(b, cur_slot, p + 1 + r0 * 0) in
  p + 1 + r1 * 0;

fn buf_app_slice(b:int, cur_slot:int, src:int, len:int) -> int =
  len <= 0 ? rd_u32(b, cur_slot) :
  let p = rd_u32(b, cur_slot) in
  let c = copy_bb(b, p, src, len) in
  let u = wr_u32(b, cur_slot, p + len + c * 0) in
  p + len + u * 0;

fn buf_app_ptr(b:int, cur_slot:int, ptr:int, len:int) -> int =
  len <= 0 ? rd_u32(b, cur_slot) :
  let p = rd_u32(b, cur_slot) in
  let c = copy_ptr(b, p, ptr, len) in
  let u = wr_u32(b, cur_slot, p + len + c * 0) in
  p + len + u * 0;

fn buf_app_int(b:int, cur_slot:int, val:int) -> int =
  val == 0 ? buf_app_byte(b, cur_slot, 48) :
  let neg = val < 0 ? 1 : 0 in
  let mag = neg == 1 ? (0 - val) : val in
  let u0 = wr_u64(b, 1048, mag) in
  let n = iterate(i64_digits_step, 24 + u0 * 0, 0, b) in
  let w0 = neg == 1 ? buf_app_byte(b, cur_slot, 45) : 0 in
  let w1 = buf_app_slice(b, cur_slot, 1024 + (24 - n), n) in
  w0 + w1;

// --- Generated literal helpers ---
fn eq_l0(b:int, a:int, al:int) -> int =
  (al == 7 && buf_byte(b, a + 0) == 105 && buf_byte(b, a + 1) == 116 && buf_byte(b, a + 2) == 101 && buf_byte(b, a + 3) == 114 && buf_byte(b, a + 4) == 97 && buf_byte(b, a + 5) == 116 && buf_byte(b, a + 6) == 101) ? 1 : 0;

fn eq_l1(b:int, a:int, al:int) -> int =
  (al == 4 && buf_byte(b, a + 0) == 102 && buf_byte(b, a + 1) == 111 && buf_byte(b, a + 2) == 108 && buf_byte(b, a + 3) == 100) ? 1 : 0;

fn eq_l2(b:int, a:int, al:int) -> int =
  (al == 3 && buf_byte(b, a + 0) == 109 && buf_byte(b, a + 1) == 97 && buf_byte(b, a + 2) == 112) ? 1 : 0;

fn eq_l3(b:int, a:int, al:int) -> int =
  (al == 6 && buf_byte(b, a + 0) == 102 && buf_byte(b, a + 1) == 105 && buf_byte(b, a + 2) == 108 && buf_byte(b, a + 3) == 116 && buf_byte(b, a + 4) == 101 && buf_byte(b, a + 5) == 114) ? 1 : 0;

fn eq_l4(b:int, a:int, al:int) -> int =
  (al == 6 && buf_byte(b, a + 0) == 114 && buf_byte(b, a + 1) == 101 && buf_byte(b, a + 2) == 100 && buf_byte(b, a + 3) == 117 && buf_byte(b, a + 4) == 99 && buf_byte(b, a + 5) == 101) ? 1 : 0;

fn eq_l5(b:int, a:int, al:int) -> int =
  (al == 16 && buf_byte(b, a + 0) == 58 && buf_byte(b, a + 1) == 58 && buf_byte(b, a + 2) == 99 && buf_byte(b, a + 3) == 97 && buf_byte(b, a + 4) == 110 && buf_byte(b, a + 5) == 95 && buf_byte(b, a + 6) == 116 && buf_byte(b, a + 7) == 114 && buf_byte(b, a + 8) == 97 && buf_byte(b, a + 9) == 110 && buf_byte(b, a + 10) == 115 && buf_byte(b, a + 11) == 105 && buf_byte(b, a + 12) == 116 && buf_byte(b, a + 13) == 105 && buf_byte(b, a + 14) == 111 && buf_byte(b, a + 15) == 110) ? 1 : 0;

fn eq_l6(b:int, a:int, al:int) -> int =
  (al == 5 && buf_byte(b, a + 0) == 109 && buf_byte(b, a + 1) == 97 && buf_byte(b, a + 2) == 116 && buf_byte(b, a + 3) == 99 && buf_byte(b, a + 4) == 104) ? 1 : 0;

fn st_l7(b:int, a:int, al:int) -> int =
  (al >= 6 && buf_byte(b, a + 0) == 115 && buf_byte(b, a + 1) == 116 && buf_byte(b, a + 2) == 97 && buf_byte(b, a + 3) == 116 && buf_byte(b, a + 4) == 101 && buf_byte(b, a + 5) == 32) ? 1 : 0;

fn st_l8(b:int, a:int, al:int) -> int =
  (al >= 6 && buf_byte(b, a + 0) == 115 && buf_byte(b, a + 1) == 116 && buf_byte(b, a + 2) == 97 && buf_byte(b, a + 3) == 116 && buf_byte(b, a + 4) == 101 && buf_byte(b, a + 5) == 9) ? 1 : 0;

fn st_l9(b:int, a:int, al:int) -> int =
  (al >= 8 && buf_byte(b, a + 0) == 105 && buf_byte(b, a + 1) == 110 && buf_byte(b, a + 2) == 105 && buf_byte(b, a + 3) == 116 && buf_byte(b, a + 4) == 105 && buf_byte(b, a + 5) == 97 && buf_byte(b, a + 6) == 108 && buf_byte(b, a + 7) == 32) ? 1 : 0;

fn st_l10(b:int, a:int, al:int) -> int =
  (al >= 8 && buf_byte(b, a + 0) == 105 && buf_byte(b, a + 1) == 110 && buf_byte(b, a + 2) == 105 && buf_byte(b, a + 3) == 116 && buf_byte(b, a + 4) == 105 && buf_byte(b, a + 5) == 97 && buf_byte(b, a + 6) == 108 && buf_byte(b, a + 7) == 9) ? 1 : 0;

fn st_l11(b:int, a:int, al:int) -> int =
  (al >= 9 && buf_byte(b, a + 0) == 116 && buf_byte(b, a + 1) == 101 && buf_byte(b, a + 2) == 114 && buf_byte(b, a + 3) == 109 && buf_byte(b, a + 4) == 105 && buf_byte(b, a + 5) == 110 && buf_byte(b, a + 6) == 97 && buf_byte(b, a + 7) == 108 && buf_byte(b, a + 8) == 32) ? 1 : 0;

fn st_l12(b:int, a:int, al:int) -> int =
  (al >= 9 && buf_byte(b, a + 0) == 116 && buf_byte(b, a + 1) == 101 && buf_byte(b, a + 2) == 114 && buf_byte(b, a + 3) == 109 && buf_byte(b, a + 4) == 105 && buf_byte(b, a + 5) == 110 && buf_byte(b, a + 6) == 97 && buf_byte(b, a + 7) == 108 && buf_byte(b, a + 8) == 9) ? 1 : 0;

fn st_l13(b:int, a:int, al:int) -> int =
  (al >= 11 && buf_byte(b, a + 0) == 116 && buf_byte(b, a + 1) == 114 && buf_byte(b, a + 2) == 97 && buf_byte(b, a + 3) == 110 && buf_byte(b, a + 4) == 115 && buf_byte(b, a + 5) == 105 && buf_byte(b, a + 6) == 116 && buf_byte(b, a + 7) == 105 && buf_byte(b, a + 8) == 111 && buf_byte(b, a + 9) == 110 && buf_byte(b, a + 10) == 32) ? 1 : 0;

fn st_l14(b:int, a:int, al:int) -> int =
  (al >= 11 && buf_byte(b, a + 0) == 116 && buf_byte(b, a + 1) == 114 && buf_byte(b, a + 2) == 97 && buf_byte(b, a + 3) == 110 && buf_byte(b, a + 4) == 115 && buf_byte(b, a + 5) == 105 && buf_byte(b, a + 6) == 116 && buf_byte(b, a + 7) == 105 && buf_byte(b, a + 8) == 111 && buf_byte(b, a + 9) == 110 && buf_byte(b, a + 10) == 9) ? 1 : 0;

fn st_l15(b:int, a:int, al:int) -> int =
  (al >= 5 && buf_byte(b, a + 0) == 110 && buf_byte(b, a + 1) == 111 && buf_byte(b, a + 2) == 100 && buf_byte(b, a + 3) == 101 && buf_byte(b, a + 4) == 32) ? 1 : 0;

fn st_l16(b:int, a:int, al:int) -> int =
  (al >= 5 && buf_byte(b, a + 0) == 110 && buf_byte(b, a + 1) == 111 && buf_byte(b, a + 2) == 100 && buf_byte(b, a + 3) == 101 && buf_byte(b, a + 4) == 9) ? 1 : 0;

fn st_l17(b:int, a:int, al:int) -> int =
  (al >= 5 && buf_byte(b, a + 0) == 101 && buf_byte(b, a + 1) == 100 && buf_byte(b, a + 2) == 103 && buf_byte(b, a + 3) == 101 && buf_byte(b, a + 4) == 32) ? 1 : 0;

fn st_l18(b:int, a:int, al:int) -> int =
  (al >= 5 && buf_byte(b, a + 0) == 101 && buf_byte(b, a + 1) == 100 && buf_byte(b, a + 2) == 103 && buf_byte(b, a + 3) == 101 && buf_byte(b, a + 4) == 9) ? 1 : 0;

fn st_l19(b:int, a:int, al:int) -> int =
  (al >= 7 && buf_byte(b, a + 0) == 102 && buf_byte(b, a + 1) == 111 && buf_byte(b, a + 2) == 114 && buf_byte(b, a + 3) == 98 && buf_byte(b, a + 4) == 105 && buf_byte(b, a + 5) == 100 && buf_byte(b, a + 6) == 32) ? 1 : 0;

fn st_l20(b:int, a:int, al:int) -> int =
  (al >= 7 && buf_byte(b, a + 0) == 102 && buf_byte(b, a + 1) == 111 && buf_byte(b, a + 2) == 114 && buf_byte(b, a + 3) == 98 && buf_byte(b, a + 4) == 105 && buf_byte(b, a + 5) == 100 && buf_byte(b, a + 6) == 9) ? 1 : 0;

fn st_l21(b:int, a:int, al:int) -> int =
  (al >= 5 && buf_byte(b, a + 0) == 101 && buf_byte(b, a + 1) == 110 && buf_byte(b, a + 2) == 117 && buf_byte(b, a + 3) == 109 && buf_byte(b, a + 4) == 32) ? 1 : 0;

fn st_l22(b:int, a:int, al:int) -> int =
  (al >= 5 && buf_byte(b, a + 0) == 101 && buf_byte(b, a + 1) == 110 && buf_byte(b, a + 2) == 117 && buf_byte(b, a + 3) == 109 && buf_byte(b, a + 4) == 9) ? 1 : 0;

fn st_l23(b:int, a:int, al:int) -> int =
  (al >= 8 && buf_byte(b, a + 0) == 109 && buf_byte(b, a + 1) == 97 && buf_byte(b, a + 2) == 99 && buf_byte(b, a + 3) == 104 && buf_byte(b, a + 4) == 105 && buf_byte(b, a + 5) == 110 && buf_byte(b, a + 6) == 101 && buf_byte(b, a + 7) == 32) ? 1 : 0;

fn st_l24(b:int, a:int, al:int) -> int =
  (al >= 8 && buf_byte(b, a + 0) == 109 && buf_byte(b, a + 1) == 97 && buf_byte(b, a + 2) == 99 && buf_byte(b, a + 3) == 104 && buf_byte(b, a + 4) == 105 && buf_byte(b, a + 5) == 110 && buf_byte(b, a + 6) == 101 && buf_byte(b, a + 7) == 9) ? 1 : 0;

fn st_l25(b:int, a:int, al:int) -> int =
  (al >= 9 && buf_byte(b, a + 0) == 116 && buf_byte(b, a + 1) == 111 && buf_byte(b, a + 2) == 112 && buf_byte(b, a + 3) == 111 && buf_byte(b, a + 4) == 108 && buf_byte(b, a + 5) == 111 && buf_byte(b, a + 6) == 103 && buf_byte(b, a + 7) == 121 && buf_byte(b, a + 8) == 32) ? 1 : 0;

fn st_l26(b:int, a:int, al:int) -> int =
  (al >= 9 && buf_byte(b, a + 0) == 116 && buf_byte(b, a + 1) == 111 && buf_byte(b, a + 2) == 112 && buf_byte(b, a + 3) == 111 && buf_byte(b, a + 4) == 108 && buf_byte(b, a + 5) == 111 && buf_byte(b, a + 6) == 103 && buf_byte(b, a + 7) == 121 && buf_byte(b, a + 8) == 9) ? 1 : 0;

fn st_l27(b:int, a:int, al:int) -> int =
  (al >= 4 && buf_byte(b, a + 0) == 108 && buf_byte(b, a + 1) == 97 && buf_byte(b, a + 2) == 119 && buf_byte(b, a + 3) == 32) ? 1 : 0;

fn st_l28(b:int, a:int, al:int) -> int =
  (al >= 4 && buf_byte(b, a + 0) == 108 && buf_byte(b, a + 1) == 97 && buf_byte(b, a + 2) == 119 && buf_byte(b, a + 3) == 9) ? 1 : 0;

fn st_l29(b:int, a:int, al:int) -> int =
  (al >= 5 && buf_byte(b, a + 0) == 110 && buf_byte(b, a + 1) == 111 && buf_byte(b, a + 2) == 100 && buf_byte(b, a + 3) == 101 && buf_byte(b, a + 4) == 40) ? 1 : 0;

fn st_l30(b:int, a:int, al:int) -> int =
  (al >= 7 && buf_byte(b, a + 0) == 101 && buf_byte(b, a + 1) == 102 && buf_byte(b, a + 2) == 102 && buf_byte(b, a + 3) == 101 && buf_byte(b, a + 4) == 99 && buf_byte(b, a + 5) == 116 && buf_byte(b, a + 6) == 40) ? 1 : 0;

fn st_l31(b:int, a:int, al:int) -> int =
  (al >= 3 && buf_byte(b, a + 0) == 102 && buf_byte(b, a + 1) == 110 && buf_byte(b, a + 2) == 32) ? 1 : 0;

fn st_l32(b:int, a:int, al:int) -> int =
  (al >= 3 && buf_byte(b, a + 0) == 102 && buf_byte(b, a + 1) == 110 && buf_byte(b, a + 2) == 9) ? 1 : 0;

fn app_kw_enum(b:int, s:int) -> int =
  let x0 = buf_app_byte(b, s, 101) in let x1 = buf_app_byte(b, s, 110) in let x2 = buf_app_byte(b, s, 117) in let x3 = buf_app_byte(b, s, 109) in buf_app_byte(b, s, 32) + (x0 + x1 + x2 + x3) * 0;
fn app_kw_mach(b:int, s:int) -> int =
  let x0 = buf_app_byte(b, s, 109) in let x1 = buf_app_byte(b, s, 97) in let x2 = buf_app_byte(b, s, 99) in let x3 = buf_app_byte(b, s, 104) in
  let x4 = buf_app_byte(b, s, 105) in let x5 = buf_app_byte(b, s, 110) in let x6 = buf_app_byte(b, s, 101) in buf_app_byte(b, s, 32) + (x0 + x1 + x2 + x3 + x4 + x5 + x6) * 0;
fn app_kw_topo(b:int, s:int) -> int =
  let x0 = buf_app_byte(b, s, 116) in let x1 = buf_app_byte(b, s, 111) in let x2 = buf_app_byte(b, s, 112) in let x3 = buf_app_byte(b, s, 111) in
  let x4 = buf_app_byte(b, s, 108) in let x5 = buf_app_byte(b, s, 111) in let x6 = buf_app_byte(b, s, 103) in let x7 = buf_app_byte(b, s, 121) in buf_app_byte(b, s, 32) + (x0 + x1 + x2 + x3 + x4 + x5 + x6 + x7) * 0;
fn app_kw_law(b:int, s:int) -> int =
  let x0 = buf_app_byte(b, s, 108) in let x1 = buf_app_byte(b, s, 97) in let x2 = buf_app_byte(b, s, 119) in buf_app_byte(b, s, 32) + (x0 + x1 + x2) * 0;
fn app_l0(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 47) in
  let x1 = buf_app_byte(b, cur_slot, 47) in
  let x2 = buf_app_byte(b, cur_slot, 32) in
  let x3 = buf_app_byte(b, cur_slot, 91) in
  let x4 = buf_app_byte(b, cur_slot, 108) in
  let x5 = buf_app_byte(b, cur_slot, 111) in
  let x6 = buf_app_byte(b, cur_slot, 119) in
  let x7 = buf_app_byte(b, cur_slot, 101) in
  let x8 = buf_app_byte(b, cur_slot, 114) in
  let x9 = buf_app_byte(b, cur_slot, 101) in
  let x10 = buf_app_byte(b, cur_slot, 100) in
  buf_app_byte(b, cur_slot, 32) + (x0 + x1 + x2 + x3 + x4 + x5 + x6 + x7 + x8 + x9 + x10) * 0;

fn app_l1(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 93) in
  buf_app_byte(b, cur_slot, 10) + (x0) * 0;

fn app_l2(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 47) in
  let x1 = buf_app_byte(b, cur_slot, 47) in
  let x2 = buf_app_byte(b, cur_slot, 32) in
  let x3 = buf_app_byte(b, cur_slot, 91) in
  let x4 = buf_app_byte(b, cur_slot, 110) in
  let x5 = buf_app_byte(b, cur_slot, 111) in
  let x6 = buf_app_byte(b, cur_slot, 100) in
  let x7 = buf_app_byte(b, cur_slot, 101) in
  buf_app_byte(b, cur_slot, 32) + (x0 + x1 + x2 + x3 + x4 + x5 + x6 + x7) * 0;

fn app_l3(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 32) in
  let x1 = buf_app_byte(b, cur_slot, 124) in
  let x2 = buf_app_byte(b, cur_slot, 124) in
  buf_app_byte(b, cur_slot, 32) + (x0 + x1 + x2) * 0;

fn app_l4(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 40) in
  buf_app_byte(b, cur_slot, 40) + (x0) * 0;

fn app_l5(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 41) in
  let x1 = buf_app_byte(b, cur_slot, 32) in
  let x2 = buf_app_byte(b, cur_slot, 61) in
  let x3 = buf_app_byte(b, cur_slot, 61) in
  buf_app_byte(b, cur_slot, 32) + (x0 + x1 + x2 + x3) * 0;

fn app_l6(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 32) in
  let x1 = buf_app_byte(b, cur_slot, 38) in
  let x2 = buf_app_byte(b, cur_slot, 38) in
  let x3 = buf_app_byte(b, cur_slot, 32) in
  buf_app_byte(b, cur_slot, 40) + (x0 + x1 + x2 + x3) * 0;

fn app_l7(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 41) in
  let x1 = buf_app_byte(b, cur_slot, 32) in
  let x2 = buf_app_byte(b, cur_slot, 63) in
  let x3 = buf_app_byte(b, cur_slot, 32) in
  let x4 = buf_app_byte(b, cur_slot, 49) in
  let x5 = buf_app_byte(b, cur_slot, 32) in
  let x6 = buf_app_byte(b, cur_slot, 58) in
  let x7 = buf_app_byte(b, cur_slot, 32) in
  let x8 = buf_app_byte(b, cur_slot, 48) in
  buf_app_byte(b, cur_slot, 41) + (x0 + x1 + x2 + x3 + x4 + x5 + x6 + x7 + x8) * 0;

fn app_l8(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 40) in
  let x1 = buf_app_byte(b, cur_slot, 95) in
  let x2 = buf_app_byte(b, cur_slot, 95) in
  buf_app_byte(b, cur_slot, 109) + (x0 + x1 + x2) * 0;

fn app_l9(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 32) in
  let x1 = buf_app_byte(b, cur_slot, 61) in
  let x2 = buf_app_byte(b, cur_slot, 61) in
  buf_app_byte(b, cur_slot, 32) + (x0 + x1 + x2) * 0;

fn app_l10(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 32) in
  let x1 = buf_app_byte(b, cur_slot, 63) in
  let x2 = buf_app_byte(b, cur_slot, 32) in
  buf_app_byte(b, cur_slot, 40) + (x0 + x1 + x2) * 0;

fn app_l11(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 41) in
  let x1 = buf_app_byte(b, cur_slot, 32) in
  let x2 = buf_app_byte(b, cur_slot, 58) in
  buf_app_byte(b, cur_slot, 32) + (x0 + x1 + x2) * 0;

fn app_l12(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 40) in
  let x1 = buf_app_byte(b, cur_slot, 108) in
  let x2 = buf_app_byte(b, cur_slot, 101) in
  let x3 = buf_app_byte(b, cur_slot, 116) in
  let x4 = buf_app_byte(b, cur_slot, 32) in
  let x5 = buf_app_byte(b, cur_slot, 95) in
  let x6 = buf_app_byte(b, cur_slot, 95) in
  buf_app_byte(b, cur_slot, 109) + (x0 + x1 + x2 + x3 + x4 + x5 + x6) * 0;

fn app_l13(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 32) in
  let x1 = buf_app_byte(b, cur_slot, 61) in
  let x2 = buf_app_byte(b, cur_slot, 32) in
  buf_app_byte(b, cur_slot, 40) + (x0 + x1 + x2) * 0;

fn app_l14(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 41) in
  let x1 = buf_app_byte(b, cur_slot, 32) in
  let x2 = buf_app_byte(b, cur_slot, 105) in
  let x3 = buf_app_byte(b, cur_slot, 110) in
  buf_app_byte(b, cur_slot, 32) + (x0 + x1 + x2 + x3) * 0;

effect(write, exit_group)
fn die_s0(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "duplicate enum variant: ", 24) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s1(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "invalid enum value: ", 20) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s2(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "invalid enum variant name: ", 27) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s3(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "invalid machine state: ", 23) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s4(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "duplicate state: ", 17) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s5(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "malformed transition: ", 22) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s6(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "unknown statement in machine: ", 30) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_t7(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_TOPOLOGY_ERROR: ", 19) in
  let w1 = sys_write(2, "invalid node name: ", 19) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_t8(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_TOPOLOGY_ERROR: ", 19) in
  let w1 = sys_write(2, "malformed edge: ", 16) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_t9(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_TOPOLOGY_ERROR: ", 19) in
  let w1 = sys_write(2, "malformed forbid: ", 18) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_t10(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_TOPOLOGY_ERROR: ", 19) in
  let w1 = sys_write(2, "unknown statement in topology: ", 31) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s11(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "machine transition source undeclared: ", 38) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s12(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "machine transition target undeclared: ", 38) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s13(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "machine has unreachable state: ", 31) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s14(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "machine has deadlock non-terminal state: ", 41) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s15(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "machine missing initial state: ", 31) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s16(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "machine initial state undeclared: ", 34) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_t17(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_TOPOLOGY_ERROR: ", 19) in
  let w1 = sys_write(2, "fn assigned to undeclared node: ", 32) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s18(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "duplicate enum: ", 16) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s19(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "duplicate machine: ", 19) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s20(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "unknown machine in can_transition: ", 35) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s21(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "malformed can_transition args: ", 31) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s22(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "unknown enum variant: ", 22) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s23(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "non-exhaustive match missing variant: ", 38) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s24(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "malformed match arm (missing =>): ", 34) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s25(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "duplicate wildcard _ in match", 29) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s26(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "unknown enum in match: ", 23) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s27(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "unknown enum variant in match: ", 31) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s28(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "mixed enums in match: ", 22) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s29(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "unsupported match pattern: ", 27) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s30(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "non-exhaustive match on enum, missing: ", 39) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s31(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "unterminated match scrutinee", 28) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s32(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "expected { after match scrutinee", 32) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s33(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "unterminated match { ... } block", 32) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s34(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "empty match block", 17) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

effect(write, exit_group)
fn die_s35(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(2, "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(2, "non-exhaustive integer match without _", 38) in
  let w2 = wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(2, "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

// --- String compare helpers ---
fn eq_bb_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let a = rd_u32(b, 172) in
  let c = rd_u32(b, 176) in
  buf_byte(b, a + i) == buf_byte(b, c + i) ? 1 : 0;

fn eq_bb(b:int, a:int, al:int, c:int, cl:int) -> int =
  al != cl ? 0 :
  al == 0 ? 1 :
  let u0 = wr_u32(b, 172, a) in
  let u1 = wr_u32(b, 176, c) in
  iterate(eq_bb_step, al + (u0 + u1) * 0, 1, b);

fn eq_lit_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let a = rd_u32(b, 172) in
  let p = rd_u64(b, 1040) in
  let c = buf_byte(p, i) in
  buf_byte(b, a + i) == c ? 1 : 0;

fn eq_lit(b:int, a:int, al:int, lit:int, ll:int) -> int =
  al != ll ? 0 :
  let u0 = wr_u32(b, 172, a) in
  let u1 = wr_u64(b, 1040, lit) in
  iterate(eq_lit_step, ll + (u0 + u1) * 0, 1, b);

fn starts_lit(b:int, a:int, al:int, lit:int, ll:int) -> int =
  al < ll ? 0 : eq_lit(b, a, ll, lit, ll);

fn find_char_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let s = rd_u32(b, 172) in
  let ch = rd_u32(b, 176) in
  buf_byte(b, s + i) == ch ? i : -1;

fn find_char(b:int, off:int, len:int, ch:int) -> int =
  len <= 0 ? -1 :
  let u0 = wr_u32(b, 172, off) in
  let u1 = wr_u32(b, 176, ch) in
  iterate(find_char_step, len + (u0 + u1) * 0, -1, b);

fn find_two_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let s = rd_u32(b, 172) in
  let c1 = rd_u32(b, 176) in
  let c2 = rd_u32(b, 188) in
  (buf_byte(b, s + i) == c1 && buf_byte(b, s + i + 1) == c2) ? i : -1;

fn find_two(b:int, off:int, len:int, c1:int, c2:int) -> int =
  len < 2 ? -1 :
  let u0 = wr_u32(b, 172, off) in
  let u1 = wr_u32(b, 176, c1) in
  let u2 = wr_u32(b, 188, c2) in
  iterate(find_two_step, (len - 1) + (u0 + u1 + u2) * 0, -1, b);

fn trim_l_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let s = rd_u32(b, 172) in
  is_ws(buf_byte(b, s + i)) == 0 ? i : -1;

fn trim_l(b:int, off:int, len:int) -> int =
  len <= 0 ? 0 :
  let u = wr_u32(b, 172, off) in
  let r = iterate(trim_l_step, len + u * 0, -1, b) in
  r < 0 ? len : r;

fn trim_r_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let e = rd_u32(b, 172) in
  is_ws(buf_byte(b, e - 1 - i)) == 0 ? (e - i) : -1;

fn trim_r(b:int, off:int, len:int) -> int =
  len <= 0 ? off :
  let u = wr_u32(b, 172, off + len) in
  let r = iterate(trim_r_step, len + u * 0, -1, b) in
  r < 0 ? off : r;

fn is_valid_ident_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let s = rd_u32(b, 172) in
  let c = buf_byte(b, s + i) in
  is_ident(c) == 1 ? 1 : 0;

fn is_valid_ident(b:int, off:int, len:int) -> int =
  len <= 0 ? 0 :
  is_alpha(buf_byte(b, off)) == 0 ? 0 :
  let u = wr_u32(b, 172, off) in
  iterate(is_valid_ident_step, len + u * 0, 1, b);

fn is_int_lit_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let s = rd_u32(b, 172) in
  is_digit(buf_byte(b, s + i)) == 1 ? 1 : 0;

fn is_int_lit(b:int, off:int, len:int) -> int =
  len <= 0 ? 0 :
  let neg = buf_byte(b, off) == 45 ? 1 : 0 in
  let st = off + neg in
  let sl = len - neg in
  sl <= 0 ? 0 :
  let u = wr_u32(b, 172, st) in
  iterate(is_int_lit_step, sl + u * 0, 1, b);

fn parse_int_step(acc:int, i:int, b:int) -> int =
  let s = rd_u32(b, 172) in
  acc * 10 + (buf_byte(b, s + i) - 48);

fn parse_int(b:int, off:int, len:int) -> int =
  let neg = buf_byte(b, off) == 45 ? 1 : 0 in
  let st = off + neg in
  let sl = len - neg in
  let u = wr_u32(b, 172, st) in
  let m = iterate(parse_int_step, sl + u * 0, 0, b) in
  neg == 1 ? (0 - m) : m;

fn str_intern(b:int, src:int, len:int) -> int =
  let pos = rd_u32(b, 64) in
  let dst = 262144 + pos in
  let c = copy_bb(b, dst, src, len) in
  let z = buf_set_byte(b, dst + len, 0) in
  let u = wr_u32(b, 64, pos + len + 1 + (c + z) * 0) in
  dst + u * 0;



// --- Table accessors ---
fn enum_addr(i:int) -> int = 4096 + i * 24;
fn evar_addr(i:int) -> int = 8192 + i * 20;
fn mach_addr(i:int) -> int = 32768 + i * 28;
fn mstate_addr(i:int) -> int = 36864 + i * 24;
fn mtrans_addr(i:int) -> int = 53248 + i * 20;
fn tnode_addr(i:int) -> int = 65536 + i * 8;
fn tedge_addr(i:int) -> int = 66560 + i * 16;
fn tforb_addr(i:int) -> int = 70656 + i * 16;
fn fn_addr(i:int) -> int = 81920 + i * 24;

// --- Lookup helpers ---
fn find_enum_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let a = enum_addr(i) in
  eq_bb(b, rd_u32(b, a), rd_u32(b, a + 4), rd_u32(b, 216), rd_u32(b, 220)) == 1 ? i : -1;

fn find_enum(b:int, off:int, len:int) -> int =
  let u0 = wr_u32(b, 216, off) in
  let u1 = wr_u32(b, 220, len) in
  iterate(find_enum_step, rd_u32(b, 16) + (u0 + u1) * 0, -1, b);

fn find_evar_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let a = evar_addr(i) in
  rd_u32(b, a) != rd_u32(b, 164) ? -1 :
  eq_bb(b, rd_u32(b, a + 4), rd_u32(b, a + 8), rd_u32(b, 216), rd_u32(b, 220)) == 1 ? i : -1;

fn find_evar(b:int, ei:int, off:int, len:int) -> int =
  let u0 = wr_u32(b, 164, ei) in
  let u1 = wr_u32(b, 216, off) in
  let u2 = wr_u32(b, 220, len) in
  iterate(find_evar_step, rd_u32(b, 36) + (u0 + u1 + u2) * 0, -1, b);

fn find_mach_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let a = mach_addr(i) in
  eq_bb(b, rd_u32(b, a), rd_u32(b, a + 4), rd_u32(b, 216), rd_u32(b, 220)) == 1 ? i : -1;

fn find_mach(b:int, off:int, len:int) -> int =
  let u0 = wr_u32(b, 216, off) in
  let u1 = wr_u32(b, 220, len) in
  iterate(find_mach_step, rd_u32(b, 20) + (u0 + u1) * 0, -1, b);

fn find_mstate_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let a = mstate_addr(i) in
  rd_u32(b, a) != rd_u32(b, 164) ? -1 :
  eq_bb(b, rd_u32(b, a + 4), rd_u32(b, a + 8), rd_u32(b, 216), rd_u32(b, 220)) == 1 ? i : -1;

fn find_mstate(b:int, mi:int, off:int, len:int) -> int =
  let u0 = wr_u32(b, 164, mi) in
  let u1 = wr_u32(b, 216, off) in
  let u2 = wr_u32(b, 220, len) in
  iterate(find_mstate_step, rd_u32(b, 40) + (u0 + u1 + u2) * 0, -1, b);

fn find_tnode_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let a = tnode_addr(i) in
  eq_bb(b, rd_u32(b, a), rd_u32(b, a + 4), rd_u32(b, 216), rd_u32(b, 220)) == 1 ? i : -1;

fn find_tnode(b:int, off:int, len:int) -> int =
  let u0 = wr_u32(b, 216, off) in
  let u1 = wr_u32(b, 220, len) in
  iterate(find_tnode_step, rd_u32(b, 48) + (u0 + u1) * 0, -1, b);

fn has_tedge_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  let a = tedge_addr(i) in
  (eq_bb(b, rd_u32(b, a), rd_u32(b, a + 4), rd_u32(b, 216), rd_u32(b, 220)) == 1 &&
   eq_bb(b, rd_u32(b, a + 8), rd_u32(b, a + 12), rd_u32(b, 164), rd_u32(b, 168)) == 1) ? 1 : 0;

fn has_tedge(b:int, lo:int, ll:int, ro:int, rl:int) -> int =
  let u0 = wr_u32(b, 216, lo) in
  let u1 = wr_u32(b, 220, ll) in
  let u2 = wr_u32(b, 164, ro) in
  let u3 = wr_u32(b, 168, rl) in
  iterate(has_tedge_step, rd_u32(b, 52) + (u0 + u1 + u2 + u3) * 0, 0, b);

fn has_tforb_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  let a = tforb_addr(i) in
  (eq_bb(b, rd_u32(b, a), rd_u32(b, a + 4), rd_u32(b, 216), rd_u32(b, 220)) == 1 &&
   eq_bb(b, rd_u32(b, a + 8), rd_u32(b, a + 12), rd_u32(b, 164), rd_u32(b, 168)) == 1) ? 1 : 0;

fn has_tforb(b:int, lo:int, ll:int, ro:int, rl:int) -> int =
  let u0 = wr_u32(b, 216, lo) in
  let u1 = wr_u32(b, 220, ll) in
  let u2 = wr_u32(b, 164, ro) in
  let u3 = wr_u32(b, 168, rl) in
  iterate(has_tforb_step, rd_u32(b, 56) + (u0 + u1 + u2 + u3) * 0, 0, b);

fn find_fn_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let a = fn_addr(i) in
  let fl = rd_u32(b, a + 4) in
  let ql = rd_u32(b, 220) in
  fl != ql ? -1 :
  let fo = rd_u32(b, a) in
  let qo = rd_u32(b, 216) in
  (fl > 0 && buf_byte(b, fo) != buf_byte(b, qo)) ? -1 :
  eq_bb(b, fo, fl, qo, ql) == 1 ? i : -1;

fn find_fn(b:int, off:int, len:int) -> int =
  let u0 = wr_u32(b, 216, off) in
  let u1 = wr_u32(b, 220, len) in
  iterate(find_fn_step, rd_u32(b, 60) + (u0 + u1) * 0, -1, b);

// --- Add helpers ---
fn add_enum(b:int, off:int, len:int) -> int =
  let idx = rd_u32(b, 16) in
  let io = str_intern(b, off, len) in
  let a = enum_addr(idx) in
  let r0 = wr_u32(b, a, io) in
  let r1 = wr_u32(b, a + 4, len) in
  let r2 = wr_u32(b, a + 8, 0) in
  let r3 = wr_u32(b, a + 12, 0) in
  let r4 = wr_u32(b, 16, idx + 1) in
  idx + (r0 + r1 + r2 + r3 + r4) * 0;

effect(write, exit_group)
fn add_evar(b:int, ei:int, off:int, len:int, val:int) -> int =
  let dup = find_evar(b, ei, off, len) in
  dup >= 0 ? die_s0(b, off, len) :
  let vi = rd_u32(b, 36) in
  let io = str_intern(b, off, len) in
  let a = evar_addr(vi) in
  let r0 = wr_u32(b, a, ei) in
  let r1 = wr_u32(b, a + 4, io) in
  let r2 = wr_u32(b, a + 8, len) in
  let r3 = wr_u32(b, a + 12, val) in
  let ea = enum_addr(ei) in
  let r4 = wr_u32(b, ea + 12, rd_u32(b, ea + 12) + 1) in
  let r5 = wr_u32(b, 36, vi + 1) in
  vi + (r0 + r1 + r2 + r3 + r4 + r5) * 0;

fn ensure_tnode(b:int, off:int, len:int) -> int =
  let f = find_tnode(b, off, len) in
  f >= 0 ? f :
  let idx = rd_u32(b, 48) in
  let io = str_intern(b, off, len) in
  let a = tnode_addr(idx) in
  let r0 = wr_u32(b, a, io) in
  let r1 = wr_u32(b, a + 4, len) in
  let r2 = wr_u32(b, 48, idx + 1) in
  idx + (r0 + r1 + r2) * 0;

fn add_tedge(b:int, lo:int, ll:int, ro:int, rl:int) -> int =
  let n0 = ensure_tnode(b, lo, ll) in
  let n1 = ensure_tnode(b, ro, rl) in
  has_tedge(b, lo, ll, ro, rl) == 1 ? 0 :
  let idx = rd_u32(b, 52) in
  let lio = str_intern(b, lo, ll) in
  let rio = str_intern(b, ro, rl) in
  let a = tedge_addr(idx) in
  let r0 = wr_u32(b, a, lio) in
  let r1 = wr_u32(b, a + 4, ll) in
  let r2 = wr_u32(b, a + 8, rio) in
  let r3 = wr_u32(b, a + 12, rl) in
  let r4 = wr_u32(b, 52, idx + 1) in
  n0 + n1 + r0 + r1 + r2 + r3 + r4;

fn add_tforb(b:int, lo:int, ll:int, ro:int, rl:int) -> int =
  has_tforb(b, lo, ll, ro, rl) == 1 ? 0 :
  let idx = rd_u32(b, 56) in
  let lio = str_intern(b, lo, ll) in
  let rio = str_intern(b, ro, rl) in
  let a = tforb_addr(idx) in
  let r0 = wr_u32(b, a, lio) in
  let r1 = wr_u32(b, a + 4, ll) in
  let r2 = wr_u32(b, a + 8, rio) in
  let r3 = wr_u32(b, a + 12, rl) in
  let r4 = wr_u32(b, 56, idx + 1) in
  r0 + r1 + r2 + r3 + r4;

fn add_fn_edge_dup_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  (rd_u16(b, 114688 + i * 2) == rd_u32(b, 164) && rd_u16(b, 147456 + i * 2) == rd_u32(b, 168)) ? 1 : 0;

fn add_fn_edge(b:int, u:int, v:int) -> int =
  u == v ? 0 :
  let ec = rd_u32(b, 76) in
  let s0 = wr_u32(b, 164, u) in
  let s1 = wr_u32(b, 168, v) in
  let dup = iterate(add_fn_edge_dup_step, ec + (s0 + s1) * 0, 0, b) in
  dup == 1 ? 0 :
  ec >= 16384 ? 0 :
  let r0 = wr_u16(b, 114688 + ec * 2, u) in
  let r1 = wr_u16(b, 147456 + ec * 2, v) in
  let r2 = wr_u32(b, 76, ec + 1) in
  r0 + r1 + r2;

// --- Block body parsers ---
effect(write, exit_group)
fn parse_enum_item(b:int, ei:int, off:int, len:int) -> int =
  let l0 = trim_l(b, off, len) in
  let s = off + l0 in
  let e = trim_r(b, s, len - l0) in
  let l = e - s in
  l <= 0 ? 0 :
  let eq = find_char(b, s, l, 61) in
  let ea = enum_addr(ei) in
  eq >= 0 ? (
    let nl0 = trim_l(b, s, eq) in
    let ns = s + nl0 in
    let ne = trim_r(b, ns, eq - nl0) in
    let nl = ne - ns in
    let vs0 = s + eq + 1 in
    let vl0 = l - eq - 1 in
    let vl1 = trim_l(b, vs0, vl0) in
    let vs = vs0 + vl1 in
    let ve = trim_r(b, vs, vl0 - vl1) in
    let vl = ve - vs in
    is_int_lit(b, vs, vl) == 0 ? die_s1(b, vs, vl) :
    is_valid_ident(b, ns, nl) == 0 ? die_s2(b, ns, nl) :
    let val = parse_int(b, vs, vl) in
    let r0 = add_evar(b, ei, ns, nl, val) in
    let r1 = wr_u32(b, ea + 8, val + 1) in
    r0 + r1
  ) : (
    is_valid_ident(b, s, l) == 0 ? die_s2(b, s, l) :
    let val = rd_i32(b, ea + 8) in
    let r0 = add_evar(b, ei, s, l, val) in
    let r1 = wr_u32(b, ea + 8, val + 1) in
    r0 + r1
  );

// Split on ',' or ';' iterating through body
effect(write, exit_group)
fn parse_enum_body_step(pos:int, i:int, b:int) -> int =
  let base = rd_u32(b, 204) in
  let blen = rd_u32(b, 208) in
  let ei = rd_u32(b, 156) in
  i == blen ? (parse_enum_item(b, ei, base + pos, i - pos) * 0 + blen) :
  let c = buf_byte(b, base + i) in
  (c == 44 || c == 59) ? (let r = parse_enum_item(b, ei, base + pos, i - pos) in i + 1 + r * 0) : pos;

effect(write, exit_group)
fn parse_enum_body(b:int, ei:int, off:int, len:int) -> int =
  len <= 0 ? 0 :
  let u0 = wr_u32(b, 204, off) in
  let u1 = wr_u32(b, 208, len) in
  let u2 = wr_u32(b, 156, ei) in
  iterate(parse_enum_body_step, len + 1 + (u0 + u1 + u2) * 0, 0, b);

// Machine state list parser (comma separated)
effect(write, exit_group)
fn parse_mstate_item(b:int, mi:int, off:int, len:int) -> int =
  let l0 = trim_l(b, off, len) in
  let s = off + l0 in
  let e = trim_r(b, s, len - l0) in
  let l = e - s in
  l <= 0 ? 0 :
  is_valid_ident(b, s, l) == 0 ? die_s3(b, s, l) :
  find_mstate(b, mi, s, l) >= 0 ? die_s4(b, s, l) :
  let ma = mach_addr(mi) in
  let sid = rd_u32(b, ma + 16) in
  let si = rd_u32(b, 40) in
  let io = str_intern(b, s, l) in
  let sa = mstate_addr(si) in
  let r0 = wr_u32(b, sa, mi) in
  let r1 = wr_u32(b, sa + 4, io) in
  let r2 = wr_u32(b, sa + 8, l) in
  let r3 = wr_u32(b, sa + 12, sid) in
  let r4 = wr_u32(b, sa + 16, 0) in
  let r5 = wr_u32(b, ma + 16, sid + 1) in
  let r6 = wr_u32(b, 40, si + 1) in
  // Also register as enum variant Name::State
  let mno = rd_u32(b, ma) in
  let mnl = rd_u32(b, ma + 4) in
  let ei0 = find_enum(b, mno, mnl) in
  let ei = ei0 >= 0 ? ei0 : add_enum(b, mno, mnl) in
  let r7 = add_evar(b, ei, s, l, sid) in
  r0 + r1 + r2 + r3 + r4 + r5 + r6 + r7;

fn parse_mterm_item(b:int, mi:int, off:int, len:int) -> int =
  let l0 = trim_l(b, off, len) in
  let s = off + l0 in
  let e = trim_r(b, s, len - l0) in
  let l = e - s in
  l <= 0 ? 0 :
  let si = find_mstate(b, mi, s, l) in
  si < 0 ? 0 : wr_u32(b, mstate_addr(si) + 16, 1);

effect(write, exit_group)
fn parse_mlist_step(pos:int, i:int, b:int) -> int =
  let base = rd_u32(b, 300) in
  let blen = rd_u32(b, 304) in
  let mi = rd_u32(b, 156) in
  let kind = rd_u32(b, 308) in
  i == blen ? (
    (kind == 0 ? parse_mstate_item(b, mi, base + pos, i - pos) : parse_mterm_item(b, mi, base + pos, i - pos)) * 0 + blen
  ) :
  buf_byte(b, base + i) == 44 ? (
    let r = kind == 0 ? parse_mstate_item(b, mi, base + pos, i - pos) : parse_mterm_item(b, mi, base + pos, i - pos) in
    i + 1 + r * 0
  ) : pos;

effect(write, exit_group)
fn parse_mach_stmt(b:int, mi:int, off:int, len:int) -> int =
  let l0 = trim_l(b, off, len) in
  let s = off + l0 in
  let e = trim_r(b, s, len - l0) in
  let l = e - s in
  l <= 0 ? 0 :
  (st_l7(b, s, l) == 1 || st_l8(b, s, l) == 1) ? (
    let u0 = wr_u32(b, 300, s + 6) in
    let u1 = wr_u32(b, 304, l - 6) in
    let u2 = wr_u32(b, 156, mi) in
    let u3 = wr_u32(b, 308, 0) in
    iterate(parse_mlist_step, (l - 6) + 1 + (u0 + u1 + u2 + u3) * 0, 0, b)
  ) :
  (st_l9(b, s, l) == 1 || st_l10(b, s, l) == 1) ? (
    let rs0 = s + 8 in let rl0 = l - 8 in
    let rl1 = trim_l(b, rs0, rl0) in
    let rs = rs0 + rl1 in
    let re = trim_r(b, rs, rl0 - rl1) in
    let rl = re - rs in
    let io = str_intern(b, rs, rl) in
    let ma = mach_addr(mi) in
    wr_u32(b, ma + 8, io) + wr_u32(b, ma + 12, rl)
  ) :
  (st_l11(b, s, l) == 1 || st_l12(b, s, l) == 1) ? (
    let u0 = wr_u32(b, 300, s + 9) in
    let u1 = wr_u32(b, 304, l - 9) in
    let u2 = wr_u32(b, 156, mi) in
    let u3 = wr_u32(b, 308, 1) in
    iterate(parse_mlist_step, (l - 9) + 1 + (u0 + u1 + u2 + u3) * 0, 0, b)
  ) :
  (st_l13(b, s, l) == 1 || st_l14(b, s, l) == 1) ? (
    let rs0 = s + 11 in let rl0 = l - 11 in
    let ar = find_two(b, rs0, rl0, 45, 62) in
    ar < 0 ? die_s5(b, s, l) :
    let ll0 = trim_l(b, rs0, ar) in
    let ls = rs0 + ll0 in
    let le = trim_r(b, ls, ar - ll0) in
    let ll = le - ls in
    let rbase = rs0 + ar + 2 in
    let rmax = rl0 - ar - 2 in
    let onp = find_two(b, rbase, rmax, 111, 110) in
    let rcut = (onp > 0 && buf_byte(b, rbase + onp - 1) == 32 && (onp + 2 < rmax && buf_byte(b, rbase + onp + 2) == 32)) ? (onp - 1) : rmax in
    let rl1 = trim_l(b, rbase, rcut) in
    let rs = rbase + rl1 in
    let re = trim_r(b, rs, rcut - rl1) in
    let rl = re - rs in
    let ti = rd_u32(b, 44) in
    let lio = str_intern(b, ls, ll) in
    let rio = str_intern(b, rs, rl) in
    let ta = mtrans_addr(ti) in
    let r0 = wr_u32(b, ta, mi) in
    let r1 = wr_u32(b, ta + 4, lio) in
    let r2 = wr_u32(b, ta + 8, ll) in
    let r3 = wr_u32(b, ta + 12, rio) in
    let r4 = wr_u32(b, ta + 16, rl) in
    let ma = mach_addr(mi) in
    let r5 = wr_u32(b, ma + 20, rd_u32(b, ma + 20) + 1) in
    let r6 = wr_u32(b, 44, ti + 1) in
    r0 + r1 + r2 + r3 + r4 + r5 + r6
  ) : die_s6(b, s, l);

effect(write, exit_group)
fn parse_mach_body_step(pos:int, i:int, b:int) -> int =
  let base = rd_u32(b, 204) in
  let blen = rd_u32(b, 208) in
  let mi = rd_u32(b, 156) in
  i == blen ? (parse_mach_stmt(b, mi, base + pos, i - pos) * 0 + blen) :
  buf_byte(b, base + i) == 59 ? (let r = parse_mach_stmt(b, mi, base + pos, i - pos) in i + 1 + r * 0) : pos;

effect(write, exit_group)
fn parse_mach_body(b:int, mi:int, off:int, len:int) -> int =
  len <= 0 ? 0 :
  let u0 = wr_u32(b, 204, off) in
  let u1 = wr_u32(b, 208, len) in
  let u2 = wr_u32(b, 156, mi) in
  iterate(parse_mach_body_step, len + 1 + (u0 + u1 + u2) * 0, 0, b);

// Topology statements parser
effect(write, exit_group)
fn parse_topo_stmt(b:int, off:int, len:int) -> int =
  let l0 = trim_l(b, off, len) in
  let s = off + l0 in
  let e = trim_r(b, s, len - l0) in
  let l = e - s in
  l <= 0 ? 0 :
  (st_l15(b, s, l) == 1 || st_l16(b, s, l) == 1) ? (
    let rs0 = s + 5 in let rl0 = l - 5 in
    let brk = find_char(b, rs0, rl0, 91) in
    let rcut = brk >= 0 ? brk : rl0 in
    let rl1 = trim_l(b, rs0, rcut) in
    let rs = rs0 + rl1 in
    let re = trim_r(b, rs, rcut - rl1) in
    let rl = re - rs in
    is_valid_ident(b, rs, rl) == 0 ? die_t7(b, rs, rl) :
    ensure_tnode(b, rs, rl)
  ) :
  (st_l17(b, s, l) == 1 || st_l18(b, s, l) == 1) ? (
    let rs0 = s + 5 in let rl0 = l - 5 in
    let brk = find_char(b, rs0, rl0, 91) in
    let rcut = brk >= 0 ? brk : rl0 in
    let ar = find_two(b, rs0, rcut, 45, 62) in
    ar < 0 ? die_t8(b, s, l) :
    let ll0 = trim_l(b, rs0, ar) in
    let ls = rs0 + ll0 in let le = trim_r(b, ls, ar - ll0) in let ll = le - ls in
    let rb = rs0 + ar + 2 in let rm = rcut - ar - 2 in
    let rl1 = trim_l(b, rb, rm) in
    let rs = rb + rl1 in let re = trim_r(b, rs, rm - rl1) in let rl = re - rs in
    add_tedge(b, ls, ll, rs, rl)
  ) :
  (st_l19(b, s, l) == 1 || st_l20(b, s, l) == 1) ? (
    let rs0 = s + 7 in let rl0 = l - 7 in
    let ar = find_two(b, rs0, rl0, 45, 62) in
    ar < 0 ? die_t9(b, s, l) :
    let ll0 = trim_l(b, rs0, ar) in
    let ls = rs0 + ll0 in let le = trim_r(b, ls, ar - ll0) in let ll = le - ls in
    let rb = rs0 + ar + 2 in let rm = rl0 - ar - 2 in
    let rl1 = trim_l(b, rb, rm) in
    let rs = rb + rl1 in let re = trim_r(b, rs, rm - rl1) in let rl = re - rs in
    add_tforb(b, ls, ll, rs, rl)
  ) : die_t10(b, s, l);

effect(write, exit_group)
fn parse_topo_body_step(pos:int, i:int, b:int) -> int =
  let base = rd_u32(b, 204) in
  let blen = rd_u32(b, 208) in
  i == blen ? (parse_topo_stmt(b, base + pos, i - pos) * 0 + blen) :
  buf_byte(b, base + i) == 59 ? (let r = parse_topo_stmt(b, base + pos, i - pos) in i + 1 + r * 0) : pos;

effect(write, exit_group)
fn parse_topo_body(b:int, off:int, len:int) -> int =
  len <= 0 ? 0 :
  let u0 = wr_u32(b, 204, off) in
  let u1 = wr_u32(b, 208, len) in
  iterate(parse_topo_body_step, len + 1 + (u0 + u1) * 0, 0, b);

// Dispatch body according to block_kind (1=enum, 2=machine, 3=topology, 4=law)
effect(write, exit_group)
fn parse_block_body(b:int, kind:int, bidx:int, off:int, len:int) -> int =
  kind == 1 ? parse_enum_body(b, bidx, off, len) :
  kind == 2 ? parse_mach_body(b, bidx, off, len) :
  kind == 3 ? parse_topo_body(b, off, len) : 0;

// --- Verify machines ---
fn vm_clear_step(acc:int, i:int, b:int) -> int =
  acc + buf_set_byte(b, 49152 + i, 0) + wr_u16(b, 50176 + i * 2, 0);

effect(write, exit_group)
fn vm_check_trans_step(acc:int, ti:int, b:int) -> int =
  let mi = rd_u32(b, 156) in
  let ta = mtrans_addr(ti) in
  rd_u32(b, ta) != mi ? acc :
  let fo = rd_u32(b, ta + 4) in let fl = rd_u32(b, ta + 8) in
  let to = rd_u32(b, ta + 12) in let tl = rd_u32(b, ta + 16) in
  let fs = find_mstate(b, mi, fo, fl) in
  let ts = find_mstate(b, mi, to, tl) in
  fs < 0 ? die_s11(b, fo, fl) :
  ts < 0 ? die_s12(b, to, tl) :
  let fid = rd_u32(b, mstate_addr(fs) + 12) in
  acc + wr_u16(b, 50176 + fid * 2, rd_u16(b, 50176 + fid * 2) + 1);

fn vm_relax_step(acc:int, ti:int, b:int) -> int =
  let mi = rd_u32(b, 156) in
  let ta = mtrans_addr(ti) in
  rd_u32(b, ta) != mi ? acc :
  let fs = find_mstate(b, mi, rd_u32(b, ta + 4), rd_u32(b, ta + 8)) in
  let ts = find_mstate(b, mi, rd_u32(b, ta + 12), rd_u32(b, ta + 16)) in
  let fid = rd_u32(b, mstate_addr(fs) + 12) in
  let tid = rd_u32(b, mstate_addr(ts) + 12) in
  (buf_byte(b, 49152 + fid) == 1 && buf_byte(b, 49152 + tid) == 0) ? (buf_set_byte(b, 49152 + tid, 1) * 0 + acc + 1) : acc;

fn vm_reach_iter(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 : iterate(vm_relax_step, rd_u32(b, 44), 0, b);

effect(write, exit_group)
fn vm_check_state_step(acc:int, si:int, b:int) -> int =
  let mi = rd_u32(b, 156) in
  let sa = mstate_addr(si) in
  rd_u32(b, sa) != mi ? acc :
  let sid = rd_u32(b, sa + 12) in
  let no = rd_u32(b, sa + 4) in
  let nl = rd_u32(b, sa + 8) in
  buf_byte(b, 49152 + sid) == 0 ? die_s13(b, no, nl) :
  (rd_u16(b, 50176 + sid * 2) == 0 && rd_u32(b, sa + 16) == 0) ? die_s14(b, no, nl) : acc;

effect(write, exit_group)
fn verify_one_mach(acc:int, mi:int, b:int) -> int =
  let ma = mach_addr(mi) in
  let il = rd_u32(b, ma + 12) in
  let io = rd_u32(b, ma + 8) in
  il <= 0 ? die_s15(b, rd_u32(b, ma), rd_u32(b, ma + 4)) :
  let isi = find_mstate(b, mi, io, il) in
  isi < 0 ? die_s16(b, io, il) :
  let u0 = wr_u32(b, 156, mi) in
  let r0 = iterate(vm_clear_step, 256 + u0 * 0, 0, b) in
  let r1 = iterate(vm_check_trans_step, rd_u32(b, 44) + r0 * 0, 0, b) in
  let isid = rd_u32(b, mstate_addr(isi) + 12) in
  let r2 = buf_set_byte(b, 49152 + isid, 1) in
  let r3 = iterate(vm_reach_iter, 64 + (r1 + r2) * 0, 1, b) in
  let r4 = iterate(vm_check_state_step, rd_u32(b, 40) + r3 * 0, 0, b) in
  acc + r4;

effect(write, exit_group)
fn verify_machines(b:int) -> int =
  iterate(verify_one_mach, rd_u32(b, 20), 0, b);

// --- Verify topology ---
effect(write, exit_group)
fn topo_check_node_step(acc:int, fi:int, b:int) -> int =
  let fa = fn_addr(fi) in
  let nl = rd_u32(b, fa + 12) in
  nl <= 0 ? acc :
  find_tnode(b, rd_u32(b, fa + 8), nl) < 0 ? die_t17(b, rd_u32(b, fa + 8), nl) : acc;

fn find_body_eq_step(acc:int, p:int, b:int) -> int =
  acc >= 0 ? acc :
  let off = rd_u32(b, 172) in
  buf_byte(b, off + p) != 61 ? -1 :
  let prev = p > 0 ? buf_byte(b, off + p - 1) : 0 in
  let nxt = buf_byte(b, off + p + 1) in
  (prev != 60 && prev != 62 && prev != 61 && prev != 33 && nxt != 61) ? p : -1;

fn scan_calls_step(pos:int, i:int, b:int) -> int =
  let off = rd_u32(b, 204) in
  let blen = rd_u32(b, 208) in
  let fi = rd_u32(b, 156) in
  i < pos ? pos :
  let c = buf_byte(b, off + i) in
  is_alpha(c) == 0 ? pos :
  // Find end of ident starting at i
  let j = i in
  let e = (i + 1 < blen && is_ident(buf_byte(b, off + i + 1)) == 1) ? (i + 1) : i in
  // Use inner helper via iterate
  pos;

fn ident_end_step(acc:int, k:int, b:int) -> int =
  acc >= 0 ? acc :
  let off = rd_u32(b, 172) in
  let maxl = rd_u32(b, 176) in
  k >= maxl ? k :
  is_ident(buf_byte(b, off + k)) == 0 ? k : -1;

fn ident_end(b:int, off:int, maxl:int) -> int =
  let u0 = wr_u32(b, 172, off) in
  let u1 = wr_u32(b, 176, maxl) in
  let cap = maxl < 64 ? (maxl + 1) : 64 in
  let r0 = iterate(ident_end_step, cap + (u0 + u1) * 0, -1, b) in
  r0 >= 0 ? r0 :
  maxl + 1 <= cap ? maxl :
  let r = iterate(ident_end_step, maxl + 1, -1, b) in
  r < 0 ? maxl : r;

fn skip_ws_step(acc:int, k:int, b:int) -> int =
  acc >= 0 ? acc :
  let off = rd_u32(b, 172) in
  let maxl = rd_u32(b, 176) in
  k >= maxl ? k :
  is_ws(buf_byte(b, off + k)) == 0 ? k : -1;

fn skip_ws(b:int, off:int, maxl:int) -> int =
  let u0 = wr_u32(b, 172, off) in
  let u1 = wr_u32(b, 176, maxl) in
  let cap = maxl < 32 ? (maxl + 1) : 32 in
  let r0 = iterate(skip_ws_step, cap + (u0 + u1) * 0, -1, b) in
  r0 >= 0 ? r0 :
  maxl + 1 <= cap ? maxl :
  let r = iterate(skip_ws_step, maxl + 1, -1, b) in
  r < 0 ? maxl : r;

fn is_hof_name(b:int, off:int, len:int) -> int =
  (eq_l0(b, off, len) == 1 ||
   eq_l1(b, off, len) == 1 ||
   eq_l2(b, off, len) == 1 ||
   eq_l3(b, off, len) == 1 ||
   eq_l4(b, off, len) == 1) ? 1 : 0;

fn build_edges_tok_step(pos:int, k:int, b:int) -> int =
  let base = rd_u32(b, 204) in
  let blen = rd_u32(b, 208) in
  let fi = rd_u32(b, 156) in
  pos >= blen ? blen :
  let c = buf_byte(b, base + pos) in
  is_alpha(c) == 0 ? (pos + 1) :
  let elen = ident_end(b, base + pos, blen - pos) in
  let after = pos + elen in
  let ws = skip_ws(b, base + after, blen - after) in
  let ppos = after + ws in
  (ppos < blen && buf_byte(b, base + ppos) == 40) ? (
    let tf = find_fn(b, base + pos, elen) in
    let r0 = tf >= 0 ? add_fn_edge(b, fi, tf) : 0 in
    let r1 = is_hof_name(b, base + pos, elen) == 1 ? (
      let a0 = ppos + 1 + skip_ws(b, base + ppos + 1, blen - ppos - 1) in
      (a0 < blen && is_alpha(buf_byte(b, base + a0)) == 1) ? (
        let cbl = ident_end(b, base + a0, blen - a0) in
        let cbf = find_fn(b, base + a0, cbl) in
        cbf >= 0 ? add_fn_edge(b, fi, cbf) : 0
      ) : 0
    ) : 0 in
    after + (r0 + r1) * 0
  ) : (after);

fn build_edges_one_fn(acc:int, fi:int, b:int) -> int =
  let fa = fn_addr(fi) in
  let bo = rd_u32(b, fa + 16) in
  let bl = rd_u32(b, fa + 20) in
  bl <= 0 ? acc :
  let u0 = wr_u32(b, 172, bo) in
  let eq = iterate(find_body_eq_step, bl + u0 * 0, -1, b) in
  eq < 0 ? acc :
  let u1 = wr_u32(b, 204, bo + eq + 1) in
  let u2 = wr_u32(b, 208, bl - eq - 1) in
  let u3 = wr_u32(b, 156, fi) in
  let r = iterate(build_edges_tok_step, (bl - eq) + (u1 + u2 + u3) * 0, 0, b) in
  acc + r * 0;

fn bfs_clear_step(acc:int, i:int, b:int) -> int =
  acc + buf_set_byte(b, 180224 + i, 0) + wr_u16(b, 181248 + i * 2, 65535);

fn bfs_push_init_step(acc:int, ei:int, b:int) -> int =
  let src = rd_u32(b, 136) in
  rd_u16(b, 114688 + ei * 2) != src ? acc :
  let nxt = rd_u16(b, 147456 + ei * 2) in
  buf_byte(b, 180224 + nxt) != 0 ? acc :
  let qt = rd_u32(b, 148) in
  let r0 = buf_set_byte(b, 180224 + nxt, 1) in
  let r1 = wr_u16(b, 181248 + nxt * 2, src) in
  let r2 = wr_u16(b, 183296 + qt * 2, nxt) in
  let r3 = wr_u32(b, 148, qt + 1) in
  acc + (r0 + r1 + r2 + r3) * 0;

fn bfs_push_cur_step(acc:int, ei:int, b:int) -> int =
  let cur = rd_u32(b, 152) in
  rd_u16(b, 114688 + ei * 2) != cur ? acc :
  let nxt = rd_u16(b, 147456 + ei * 2) in
  buf_byte(b, 180224 + nxt) != 0 ? acc :
  let qt = rd_u32(b, 148) in
  let r0 = buf_set_byte(b, 180224 + nxt, 1) in
  let r1 = wr_u16(b, 181248 + nxt * 2, cur) in
  let r2 = wr_u16(b, 183296 + qt * 2, nxt) in
  let r3 = wr_u32(b, 148, qt + 1) in
  acc + (r0 + r1 + r2 + r3) * 0;

effect(write, exit_group)
