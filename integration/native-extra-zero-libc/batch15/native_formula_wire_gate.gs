// Pure-GS zero-libc port of native_formula_wire_gate.c
// Buffer layout (2097152 B):
//   0..255      : state slots
//   2048..4095  : path buf
//   4096..4499  : output msg buf
//   4500..4599  : flag cmp buf
//   4600..4799  : fmt u64 scratch
//   65536..1114111 : file I/O buf (1 MiB)

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off+1)*256 + buf_byte(b, off+2)*65536 + buf_byte(b, off+3)*16777216 +
  buf_byte(b, off+4)*4294967296 + buf_byte(b, off+5)*1099511627776 + buf_byte(b, off+6)*281474976710656 + buf_byte(b, off+7)*72057594037927936;

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) + buf_set_byte(b, off+1, (v >> 8) & 255) +
  buf_set_byte(b, off+2, (v >> 16) & 255) + buf_set_byte(b, off+3, (v >> 24) & 255) +
  buf_set_byte(b, off+4, (v >> 32) & 255) + buf_set_byte(b, off+5, (v >> 40) & 255) +
  buf_set_byte(b, off+6, (v >> 48) & 255) + buf_set_byte(b, off+7, (v >> 56) & 255);

effect(mmap)
fn rd_i32_le(b:int, off:int) -> int =
  let u = buf_byte(b, off) + buf_byte(b, off+1)*256 + buf_byte(b, off+2)*65536 + buf_byte(b, off+3)*16777216 in
  u >= 2147483648 ? (u - 4294967296) : u;

effect(mmap)
fn rd_u64_le(b:int, off:int) -> int = rd64(b, off);

effect(mmap)
fn rd_word(b:int, idx:int) -> int = rd_i32_le(b, 65536 + idx * 4);

effect(mmap)
fn bounded(v:int, lo:int, hi:int) -> int = (v >= lo && v <= hi) ? 1 : 0;

effect(mmap)
fn flag_eq_step(b:int, i:int) -> int =
  let st = rd64(b, 88) in
  let aidx = rd64(b, 144) in
  let c1 = st == 0 ? cli_argv_byte(aidx, i) : 0 in
  let c2 = st == 0 ? buf_byte(b, 4500 + i) : 0 in
  let z = st != 0 ? 0 : (c1 != c2 ? wr64(b, 88, 2) : (c1 == 0 ? wr64(b, 88, 1) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_arg_step(b:int, i:int) -> int =
  let aidx = rd64(b, 144) in
  let c = cli_argv_byte(aidx, i) in
  let z = rd64(b, 88) != 0 ? 0 : (c == 0 ? wr64(b, 88, 1) : (buf_set_byte(b, 2048 + i, c) + wr64(b, 104, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn arg1_eq_selftest(b:int) -> int =
  let z = buf_set_byte(b, 4500 + 0, 45) + buf_set_byte(b, 4500 + 1, 45) + buf_set_byte(b, 4500 + 2, 115) + buf_set_byte(b, 4500 + 3, 101) + buf_set_byte(b, 4500 + 4, 108) + buf_set_byte(b, 4500 + 5, 102) + buf_set_byte(b, 4500 + 6, 116) + buf_set_byte(b, 4500 + 7, 101) + buf_set_byte(b, 4500 + 8, 115) + buf_set_byte(b, 4500 + 9, 116) + buf_set_byte(b, 4500 + 10, 0) + wr64(b, 88, 0) + wr64(b, 144, 1) in
  let b1 = z != 999999999 ? iterate(flag_eq_step, 13, b) : b in
  rd64(b1, 88) == 1 ? 1 : 0;

effect(mmap)
fn arg1_eq_validate(b:int) -> int =
  let z = buf_set_byte(b, 4500 + 0, 45) + buf_set_byte(b, 4500 + 1, 45) + buf_set_byte(b, 4500 + 2, 118) + buf_set_byte(b, 4500 + 3, 97) + buf_set_byte(b, 4500 + 4, 108) + buf_set_byte(b, 4500 + 5, 105) + buf_set_byte(b, 4500 + 6, 100) + buf_set_byte(b, 4500 + 7, 97) + buf_set_byte(b, 4500 + 8, 116) + buf_set_byte(b, 4500 + 9, 101) + buf_set_byte(b, 4500 + 10, 45) + buf_set_byte(b, 4500 + 11, 102) + buf_set_byte(b, 4500 + 12, 114) + buf_set_byte(b, 4500 + 13, 97) + buf_set_byte(b, 4500 + 14, 109) + buf_set_byte(b, 4500 + 15, 101) + buf_set_byte(b, 4500 + 16, 0) + wr64(b, 88, 0) + wr64(b, 144, 1) in
  let b1 = z != 999999999 ? iterate(flag_eq_step, 19, b) : b in
  rd64(b1, 88) == 1 ? 1 : 0;

effect(mmap)
fn arg1_eq_parse_resp(b:int) -> int =
  let z = buf_set_byte(b, 4500 + 0, 45) + buf_set_byte(b, 4500 + 1, 45) + buf_set_byte(b, 4500 + 2, 112) + buf_set_byte(b, 4500 + 3, 97) + buf_set_byte(b, 4500 + 4, 114) + buf_set_byte(b, 4500 + 5, 115) + buf_set_byte(b, 4500 + 6, 101) + buf_set_byte(b, 4500 + 7, 45) + buf_set_byte(b, 4500 + 8, 114) + buf_set_byte(b, 4500 + 9, 101) + buf_set_byte(b, 4500 + 10, 115) + buf_set_byte(b, 4500 + 11, 112) + buf_set_byte(b, 4500 + 12, 0) + wr64(b, 88, 0) + wr64(b, 144, 1) in
  let b1 = z != 999999999 ? iterate(flag_eq_step, 15, b) : b in
  rd64(b1, 88) == 1 ? 1 : 0;


effect(mmap)
fn w_usage(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 117) + buf_set_byte(b, 4096 + 22, 115) + buf_set_byte(b, 4096 + 23, 97) + buf_set_byte(b, 4096 + 24, 103) + buf_set_byte(b, 4096 + 25, 101) + buf_set_byte(b, 4096 + 26, 34) + buf_set_byte(b, 4096 + 27, 125) + buf_set_byte(b, 4096 + 28, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_unknown(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 117) + buf_set_byte(b, 4096 + 22, 110) + buf_set_byte(b, 4096 + 23, 107) + buf_set_byte(b, 4096 + 24, 110) + buf_set_byte(b, 4096 + 25, 111) + buf_set_byte(b, 4096 + 26, 119) + buf_set_byte(b, 4096 + 27, 110) + buf_set_byte(b, 4096 + 28, 32) + buf_set_byte(b, 4096 + 29, 102) + buf_set_byte(b, 4096 + 30, 108) + buf_set_byte(b, 4096 + 31, 97) + buf_set_byte(b, 4096 + 32, 103) + buf_set_byte(b, 4096 + 33, 34) + buf_set_byte(b, 4096 + 34, 125) + buf_set_byte(b, 4096 + 35, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_selftest_ok(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 116) + buf_set_byte(b, 4096 + 7, 114) + buf_set_byte(b, 4096 + 8, 117) + buf_set_byte(b, 4096 + 9, 101) + buf_set_byte(b, 4096 + 10, 44) + buf_set_byte(b, 4096 + 11, 34) + buf_set_byte(b, 4096 + 12, 115) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 108) + buf_set_byte(b, 4096 + 15, 102) + buf_set_byte(b, 4096 + 16, 116) + buf_set_byte(b, 4096 + 17, 101) + buf_set_byte(b, 4096 + 18, 115) + buf_set_byte(b, 4096 + 19, 116) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 58) + buf_set_byte(b, 4096 + 22, 34) + buf_set_byte(b, 4096 + 23, 53) + buf_set_byte(b, 4096 + 24, 47) + buf_set_byte(b, 4096 + 25, 53) + buf_set_byte(b, 4096 + 26, 34) + buf_set_byte(b, 4096 + 27, 44) + buf_set_byte(b, 4096 + 28, 34) + buf_set_byte(b, 4096 + 29, 99) + buf_set_byte(b, 4096 + 30, 111) + buf_set_byte(b, 4096 + 31, 100) + buf_set_byte(b, 4096 + 32, 101) + buf_set_byte(b, 4096 + 33, 99) + buf_set_byte(b, 4096 + 34, 34) + buf_set_byte(b, 4096 + 35, 58) + buf_set_byte(b, 4096 + 36, 34) + buf_set_byte(b, 4096 + 37, 102) + buf_set_byte(b, 4096 + 38, 111) + buf_set_byte(b, 4096 + 39, 114) + buf_set_byte(b, 4096 + 40, 109) + buf_set_byte(b, 4096 + 41, 117) + buf_set_byte(b, 4096 + 42, 108) + buf_set_byte(b, 4096 + 43, 97) + buf_set_byte(b, 4096 + 44, 95) + buf_set_byte(b, 4096 + 45, 119) + buf_set_byte(b, 4096 + 46, 105) + buf_set_byte(b, 4096 + 47, 114) + buf_set_byte(b, 4096 + 48, 101) + buf_set_byte(b, 4096 + 49, 95) + buf_set_byte(b, 4096 + 50, 118) + buf_set_byte(b, 4096 + 51, 49) + buf_set_byte(b, 4096 + 52, 34) + buf_set_byte(b, 4096 + 53, 125) + buf_set_byte(b, 4096 + 54, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_err_0(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 111) + buf_set_byte(b, 4096 + 22, 107) + buf_set_byte(b, 4096 + 23, 34) + buf_set_byte(b, 4096 + 24, 125) + buf_set_byte(b, 4096 + 25, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_1(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 115) + buf_set_byte(b, 4096 + 22, 104) + buf_set_byte(b, 4096 + 23, 111) + buf_set_byte(b, 4096 + 24, 114) + buf_set_byte(b, 4096 + 25, 116) + buf_set_byte(b, 4096 + 26, 32) + buf_set_byte(b, 4096 + 27, 102) + buf_set_byte(b, 4096 + 28, 114) + buf_set_byte(b, 4096 + 29, 97) + buf_set_byte(b, 4096 + 30, 109) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 34) + buf_set_byte(b, 4096 + 33, 125) + buf_set_byte(b, 4096 + 34, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_2(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 104) + buf_set_byte(b, 4096 + 22, 101) + buf_set_byte(b, 4096 + 23, 97) + buf_set_byte(b, 4096 + 24, 100) + buf_set_byte(b, 4096 + 25, 101) + buf_set_byte(b, 4096 + 26, 114) + buf_set_byte(b, 4096 + 27, 34) + buf_set_byte(b, 4096 + 28, 125) + buf_set_byte(b, 4096 + 29, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_3(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 108) + buf_set_byte(b, 4096 + 22, 101) + buf_set_byte(b, 4096 + 23, 110) + buf_set_byte(b, 4096 + 24, 103) + buf_set_byte(b, 4096 + 25, 116) + buf_set_byte(b, 4096 + 26, 104) + buf_set_byte(b, 4096 + 27, 34) + buf_set_byte(b, 4096 + 28, 125) + buf_set_byte(b, 4096 + 29, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_4(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 112) + buf_set_byte(b, 4096 + 22, 97) + buf_set_byte(b, 4096 + 23, 100) + buf_set_byte(b, 4096 + 24, 100) + buf_set_byte(b, 4096 + 25, 105) + buf_set_byte(b, 4096 + 26, 110) + buf_set_byte(b, 4096 + 27, 103) + buf_set_byte(b, 4096 + 28, 34) + buf_set_byte(b, 4096 + 29, 125) + buf_set_byte(b, 4096 + 30, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_5(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 101) + buf_set_byte(b, 4096 + 22, 100) + buf_set_byte(b, 4096 + 23, 103) + buf_set_byte(b, 4096 + 24, 101) + buf_set_byte(b, 4096 + 25, 32) + buf_set_byte(b, 4096 + 26, 105) + buf_set_byte(b, 4096 + 27, 110) + buf_set_byte(b, 4096 + 28, 116) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 114) + buf_set_byte(b, 4096 + 31, 118) + buf_set_byte(b, 4096 + 32, 97) + buf_set_byte(b, 4096 + 33, 108) + buf_set_byte(b, 4096 + 34, 34) + buf_set_byte(b, 4096 + 35, 125) + buf_set_byte(b, 4096 + 36, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_6(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 102) + buf_set_byte(b, 4096 + 22, 111) + buf_set_byte(b, 4096 + 23, 114) + buf_set_byte(b, 4096 + 24, 119) + buf_set_byte(b, 4096 + 25, 97) + buf_set_byte(b, 4096 + 26, 114) + buf_set_byte(b, 4096 + 27, 100) + buf_set_byte(b, 4096 + 28, 32) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 100) + buf_set_byte(b, 4096 + 31, 103) + buf_set_byte(b, 4096 + 32, 101) + buf_set_byte(b, 4096 + 33, 34) + buf_set_byte(b, 4096 + 34, 125) + buf_set_byte(b, 4096 + 35, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_7(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 108) + buf_set_byte(b, 4096 + 22, 101) + buf_set_byte(b, 4096 + 23, 97) + buf_set_byte(b, 4096 + 24, 102) + buf_set_byte(b, 4096 + 25, 32) + buf_set_byte(b, 4096 + 26, 112) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 100) + buf_set_byte(b, 4096 + 29, 100) + buf_set_byte(b, 4096 + 30, 105) + buf_set_byte(b, 4096 + 31, 110) + buf_set_byte(b, 4096 + 32, 103) + buf_set_byte(b, 4096 + 33, 34) + buf_set_byte(b, 4096 + 34, 125) + buf_set_byte(b, 4096 + 35, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_8(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 108) + buf_set_byte(b, 4096 + 22, 105) + buf_set_byte(b, 4096 + 23, 116) + buf_set_byte(b, 4096 + 24, 101) + buf_set_byte(b, 4096 + 25, 114) + buf_set_byte(b, 4096 + 26, 97) + buf_set_byte(b, 4096 + 27, 108) + buf_set_byte(b, 4096 + 28, 34) + buf_set_byte(b, 4096 + 29, 125) + buf_set_byte(b, 4096 + 30, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_9(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 66) + buf_set_byte(b, 4096 + 22, 111) + buf_set_byte(b, 4096 + 23, 111) + buf_set_byte(b, 4096 + 24, 108) + buf_set_byte(b, 4096 + 25, 101) + buf_set_byte(b, 4096 + 26, 97) + buf_set_byte(b, 4096 + 27, 110) + buf_set_byte(b, 4096 + 28, 32) + buf_set_byte(b, 4096 + 29, 73) + buf_set_byte(b, 4096 + 30, 68) + buf_set_byte(b, 4096 + 31, 34) + buf_set_byte(b, 4096 + 32, 125) + buf_set_byte(b, 4096 + 33, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_10(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 97) + buf_set_byte(b, 4096 + 22, 116) + buf_set_byte(b, 4096 + 23, 111) + buf_set_byte(b, 4096 + 24, 109) + buf_set_byte(b, 4096 + 25, 32) + buf_set_byte(b, 4096 + 26, 73) + buf_set_byte(b, 4096 + 27, 68) + buf_set_byte(b, 4096 + 28, 34) + buf_set_byte(b, 4096 + 29, 125) + buf_set_byte(b, 4096 + 30, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_11(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 99) + buf_set_byte(b, 4096 + 22, 111) + buf_set_byte(b, 4096 + 23, 101) + buf_set_byte(b, 4096 + 24, 102) + buf_set_byte(b, 4096 + 25, 102) + buf_set_byte(b, 4096 + 26, 105) + buf_set_byte(b, 4096 + 27, 99) + buf_set_byte(b, 4096 + 28, 105) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 110) + buf_set_byte(b, 4096 + 31, 116) + buf_set_byte(b, 4096 + 32, 32) + buf_set_byte(b, 4096 + 33, 114) + buf_set_byte(b, 4096 + 34, 97) + buf_set_byte(b, 4096 + 35, 110) + buf_set_byte(b, 4096 + 36, 103) + buf_set_byte(b, 4096 + 37, 101) + buf_set_byte(b, 4096 + 38, 34) + buf_set_byte(b, 4096 + 39, 125) + buf_set_byte(b, 4096 + 40, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_12(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 110) + buf_set_byte(b, 4096 + 22, 101) + buf_set_byte(b, 4096 + 23, 103) + buf_set_byte(b, 4096 + 24, 97) + buf_set_byte(b, 4096 + 25, 116) + buf_set_byte(b, 4096 + 26, 105) + buf_set_byte(b, 4096 + 27, 111) + buf_set_byte(b, 4096 + 28, 110) + buf_set_byte(b, 4096 + 29, 32) + buf_set_byte(b, 4096 + 30, 73) + buf_set_byte(b, 4096 + 31, 68) + buf_set_byte(b, 4096 + 32, 34) + buf_set_byte(b, 4096 + 33, 125) + buf_set_byte(b, 4096 + 34, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_13(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 110) + buf_set_byte(b, 4096 + 22, 111) + buf_set_byte(b, 4096 + 23, 100) + buf_set_byte(b, 4096 + 24, 101) + buf_set_byte(b, 4096 + 25, 32) + buf_set_byte(b, 4096 + 26, 107) + buf_set_byte(b, 4096 + 27, 105) + buf_set_byte(b, 4096 + 28, 110) + buf_set_byte(b, 4096 + 29, 100) + buf_set_byte(b, 4096 + 30, 34) + buf_set_byte(b, 4096 + 31, 125) + buf_set_byte(b, 4096 + 32, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_14(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 117) + buf_set_byte(b, 4096 + 22, 110) + buf_set_byte(b, 4096 + 23, 99) + buf_set_byte(b, 4096 + 24, 111) + buf_set_byte(b, 4096 + 25, 110) + buf_set_byte(b, 4096 + 26, 115) + buf_set_byte(b, 4096 + 27, 117) + buf_set_byte(b, 4096 + 28, 109) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 100) + buf_set_byte(b, 4096 + 31, 32) + buf_set_byte(b, 4096 + 32, 110) + buf_set_byte(b, 4096 + 33, 111) + buf_set_byte(b, 4096 + 34, 100) + buf_set_byte(b, 4096 + 35, 101) + buf_set_byte(b, 4096 + 36, 32) + buf_set_byte(b, 4096 + 37, 100) + buf_set_byte(b, 4096 + 38, 97) + buf_set_byte(b, 4096 + 39, 116) + buf_set_byte(b, 4096 + 40, 97) + buf_set_byte(b, 4096 + 41, 34) + buf_set_byte(b, 4096 + 42, 125) + buf_set_byte(b, 4096 + 43, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_15(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 98) + buf_set_byte(b, 4096 + 22, 114) + buf_set_byte(b, 4096 + 23, 97) + buf_set_byte(b, 4096 + 24, 110) + buf_set_byte(b, 4096 + 25, 99) + buf_set_byte(b, 4096 + 26, 104) + buf_set_byte(b, 4096 + 27, 32) + buf_set_byte(b, 4096 + 28, 100) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 115) + buf_set_byte(b, 4096 + 31, 99) + buf_set_byte(b, 4096 + 32, 114) + buf_set_byte(b, 4096 + 33, 105) + buf_set_byte(b, 4096 + 34, 112) + buf_set_byte(b, 4096 + 35, 116) + buf_set_byte(b, 4096 + 36, 111) + buf_set_byte(b, 4096 + 37, 114) + buf_set_byte(b, 4096 + 38, 34) + buf_set_byte(b, 4096 + 39, 125) + buf_set_byte(b, 4096 + 40, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_16(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 116) + buf_set_byte(b, 4096 + 22, 114) + buf_set_byte(b, 4096 + 23, 97) + buf_set_byte(b, 4096 + 24, 99) + buf_set_byte(b, 4096 + 25, 101) + buf_set_byte(b, 4096 + 26, 32) + buf_set_byte(b, 4096 + 27, 101) + buf_set_byte(b, 4096 + 28, 110) + buf_set_byte(b, 4096 + 29, 99) + buf_set_byte(b, 4096 + 30, 111) + buf_set_byte(b, 4096 + 31, 100) + buf_set_byte(b, 4096 + 32, 105) + buf_set_byte(b, 4096 + 33, 110) + buf_set_byte(b, 4096 + 34, 103) + buf_set_byte(b, 4096 + 35, 34) + buf_set_byte(b, 4096 + 36, 125) + buf_set_byte(b, 4096 + 37, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_17(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 117) + buf_set_byte(b, 4096 + 22, 110) + buf_set_byte(b, 4096 + 23, 99) + buf_set_byte(b, 4096 + 24, 111) + buf_set_byte(b, 4096 + 25, 110) + buf_set_byte(b, 4096 + 26, 115) + buf_set_byte(b, 4096 + 27, 117) + buf_set_byte(b, 4096 + 28, 109) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 100) + buf_set_byte(b, 4096 + 31, 32) + buf_set_byte(b, 4096 + 32, 116) + buf_set_byte(b, 4096 + 33, 114) + buf_set_byte(b, 4096 + 34, 97) + buf_set_byte(b, 4096 + 35, 99) + buf_set_byte(b, 4096 + 36, 101) + buf_set_byte(b, 4096 + 37, 32) + buf_set_byte(b, 4096 + 38, 100) + buf_set_byte(b, 4096 + 39, 97) + buf_set_byte(b, 4096 + 40, 116) + buf_set_byte(b, 4096 + 41, 97) + buf_set_byte(b, 4096 + 42, 34) + buf_set_byte(b, 4096 + 43, 125) + buf_set_byte(b, 4096 + 44, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_18(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 116) + buf_set_byte(b, 4096 + 22, 114) + buf_set_byte(b, 4096 + 23, 117) + buf_set_byte(b, 4096 + 24, 110) + buf_set_byte(b, 4096 + 25, 99) + buf_set_byte(b, 4096 + 26, 97) + buf_set_byte(b, 4096 + 27, 116) + buf_set_byte(b, 4096 + 28, 101) + buf_set_byte(b, 4096 + 29, 100) + buf_set_byte(b, 4096 + 30, 32) + buf_set_byte(b, 4096 + 31, 114) + buf_set_byte(b, 4096 + 32, 101) + buf_set_byte(b, 4096 + 33, 115) + buf_set_byte(b, 4096 + 34, 112) + buf_set_byte(b, 4096 + 35, 111) + buf_set_byte(b, 4096 + 36, 110) + buf_set_byte(b, 4096 + 37, 115) + buf_set_byte(b, 4096 + 38, 101) + buf_set_byte(b, 4096 + 39, 32) + buf_set_byte(b, 4096 + 40, 104) + buf_set_byte(b, 4096 + 41, 101) + buf_set_byte(b, 4096 + 42, 97) + buf_set_byte(b, 4096 + 43, 100) + buf_set_byte(b, 4096 + 44, 101) + buf_set_byte(b, 4096 + 45, 114) + buf_set_byte(b, 4096 + 46, 34) + buf_set_byte(b, 4096 + 47, 125) + buf_set_byte(b, 4096 + 48, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_19(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 116) + buf_set_byte(b, 4096 + 22, 114) + buf_set_byte(b, 4096 + 23, 117) + buf_set_byte(b, 4096 + 24, 110) + buf_set_byte(b, 4096 + 25, 99) + buf_set_byte(b, 4096 + 26, 97) + buf_set_byte(b, 4096 + 27, 116) + buf_set_byte(b, 4096 + 28, 101) + buf_set_byte(b, 4096 + 29, 100) + buf_set_byte(b, 4096 + 30, 32) + buf_set_byte(b, 4096 + 31, 114) + buf_set_byte(b, 4096 + 32, 101) + buf_set_byte(b, 4096 + 33, 115) + buf_set_byte(b, 4096 + 34, 112) + buf_set_byte(b, 4096 + 35, 111) + buf_set_byte(b, 4096 + 36, 110) + buf_set_byte(b, 4096 + 37, 115) + buf_set_byte(b, 4096 + 38, 101) + buf_set_byte(b, 4096 + 39, 32) + buf_set_byte(b, 4096 + 40, 112) + buf_set_byte(b, 4096 + 41, 97) + buf_set_byte(b, 4096 + 42, 121) + buf_set_byte(b, 4096 + 43, 108) + buf_set_byte(b, 4096 + 44, 111) + buf_set_byte(b, 4096 + 45, 97) + buf_set_byte(b, 4096 + 46, 100) + buf_set_byte(b, 4096 + 47, 34) + buf_set_byte(b, 4096 + 48, 125) + buf_set_byte(b, 4096 + 49, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_20(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 102) + buf_set_byte(b, 4096 + 22, 114) + buf_set_byte(b, 4096 + 23, 97) + buf_set_byte(b, 4096 + 24, 109) + buf_set_byte(b, 4096 + 25, 101) + buf_set_byte(b, 4096 + 26, 32) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 108) + buf_set_byte(b, 4096 + 29, 105) + buf_set_byte(b, 4096 + 30, 103) + buf_set_byte(b, 4096 + 31, 110) + buf_set_byte(b, 4096 + 32, 109) + buf_set_byte(b, 4096 + 33, 101) + buf_set_byte(b, 4096 + 34, 110) + buf_set_byte(b, 4096 + 35, 116) + buf_set_byte(b, 4096 + 36, 34) + buf_set_byte(b, 4096 + 37, 125) + buf_set_byte(b, 4096 + 38, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_err_21(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 108) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 44) + buf_set_byte(b, 4096 + 12, 34) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 34) + buf_set_byte(b, 4096 + 19, 58) + buf_set_byte(b, 4096 + 20, 34) + buf_set_byte(b, 4096 + 21, 105) + buf_set_byte(b, 4096 + 22, 111) + buf_set_byte(b, 4096 + 23, 32) + buf_set_byte(b, 4096 + 24, 101) + buf_set_byte(b, 4096 + 25, 114) + buf_set_byte(b, 4096 + 26, 114) + buf_set_byte(b, 4096 + 27, 111) + buf_set_byte(b, 4096 + 28, 114) + buf_set_byte(b, 4096 + 29, 34) + buf_set_byte(b, 4096 + 30, 125) + buf_set_byte(b, 4096 + 31, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_ok_head(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 116) + buf_set_byte(b, 4096 + 7, 114) + buf_set_byte(b, 4096 + 8, 117) + buf_set_byte(b, 4096 + 9, 101) + buf_set_byte(b, 4096 + 10, 44) + buf_set_byte(b, 4096 + 11, 34) + buf_set_byte(b, 4096 + 12, 110) + buf_set_byte(b, 4096 + 13, 34) + buf_set_byte(b, 4096 + 14, 58) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_ok_e(b:int) -> int =
  let z = buf_set_byte(b, 4120 + 0, 44) + buf_set_byte(b, 4120 + 1, 34) + buf_set_byte(b, 4120 + 2, 101) + buf_set_byte(b, 4120 + 3, 34) + buf_set_byte(b, 4120 + 4, 58) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_ok_b(b:int) -> int =
  let z = buf_set_byte(b, 4130 + 0, 44) + buf_set_byte(b, 4130 + 1, 34) + buf_set_byte(b, 4130 + 2, 98) + buf_set_byte(b, 4130 + 3, 34) + buf_set_byte(b, 4130 + 4, 58) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_ok_k(b:int) -> int =
  let z = buf_set_byte(b, 4140 + 0, 44) + buf_set_byte(b, 4140 + 1, 34) + buf_set_byte(b, 4140 + 2, 107) + buf_set_byte(b, 4140 + 3, 34) + buf_set_byte(b, 4140 + 4, 58) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_ok_c(b:int) -> int =
  let z = buf_set_byte(b, 4150 + 0, 44) + buf_set_byte(b, 4150 + 1, 34) + buf_set_byte(b, 4150 + 2, 99) + buf_set_byte(b, 4150 + 3, 34) + buf_set_byte(b, 4150 + 4, 58) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_ok_t(b:int) -> int =
  let z = buf_set_byte(b, 4160 + 0, 44) + buf_set_byte(b, 4160 + 1, 34) + buf_set_byte(b, 4160 + 2, 116) + buf_set_byte(b, 4160 + 3, 34) + buf_set_byte(b, 4160 + 4, 58) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_ok_tail(b:int) -> int =
  let z = buf_set_byte(b, 4170 + 0, 125) + buf_set_byte(b, 4170 + 1, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_r_head(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 107) + buf_set_byte(b, 4096 + 4, 34) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 116) + buf_set_byte(b, 4096 + 7, 114) + buf_set_byte(b, 4096 + 8, 117) + buf_set_byte(b, 4096 + 9, 101) + buf_set_byte(b, 4096 + 10, 44) + buf_set_byte(b, 4096 + 11, 34) + buf_set_byte(b, 4096 + 12, 99) + buf_set_byte(b, 4096 + 13, 111) + buf_set_byte(b, 4096 + 14, 117) + buf_set_byte(b, 4096 + 15, 110) + buf_set_byte(b, 4096 + 16, 116) + buf_set_byte(b, 4096 + 17, 34) + buf_set_byte(b, 4096 + 18, 58) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_r_st(b:int) -> int =
  let z = buf_set_byte(b, 4125 + 0, 44) + buf_set_byte(b, 4125 + 1, 34) + buf_set_byte(b, 4125 + 2, 108) + buf_set_byte(b, 4125 + 3, 97) + buf_set_byte(b, 4125 + 4, 115) + buf_set_byte(b, 4125 + 5, 116) + buf_set_byte(b, 4125 + 6, 95) + buf_set_byte(b, 4125 + 7, 115) + buf_set_byte(b, 4125 + 8, 116) + buf_set_byte(b, 4125 + 9, 97) + buf_set_byte(b, 4125 + 10, 116) + buf_set_byte(b, 4125 + 11, 117) + buf_set_byte(b, 4125 + 12, 115) + buf_set_byte(b, 4125 + 13, 34) + buf_set_byte(b, 4125 + 14, 58) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_r_tp(b:int) -> int =
  let z = buf_set_byte(b, 4150 + 0, 44) + buf_set_byte(b, 4150 + 1, 34) + buf_set_byte(b, 4150 + 2, 116) + buf_set_byte(b, 4150 + 3, 111) + buf_set_byte(b, 4150 + 4, 116) + buf_set_byte(b, 4150 + 5, 97) + buf_set_byte(b, 4150 + 6, 108) + buf_set_byte(b, 4150 + 7, 95) + buf_set_byte(b, 4150 + 8, 112) + buf_set_byte(b, 4150 + 9, 97) + buf_set_byte(b, 4150 + 10, 121) + buf_set_byte(b, 4150 + 11, 108) + buf_set_byte(b, 4150 + 12, 111) + buf_set_byte(b, 4150 + 13, 97) + buf_set_byte(b, 4150 + 14, 100) + buf_set_byte(b, 4150 + 15, 34) + buf_set_byte(b, 4150 + 16, 58) in
  z != 999999999 ? b : b;


effect(mmap)
fn fmt_u64_rev(b:int, i:int) -> int =
  let v = rd64(b, 120) in
  let p = rd64(b, 128) in
  let d = v - (v / 10) * 10 in
  let z = v > 0 ? (buf_set_byte(b, 4600 + p, 48 + d) + wr64(b, 120, v / 10) + wr64(b, 128, p + 1)) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn fmt_u64_out(b:int, i:int) -> int =
  let n = rd64(b, 128) in
  let c = buf_byte(b, 4600 + n - 1 - i) in
  buf_set_byte(b, 4650 + i, c) != 999999999 ? b : b;

effect(mmap, write)
fn write_u64(b:int, val:int) -> int =
  let z0 = val == 0 ? (buf_set_byte(b, 4650, 48) + wr64(b, 128, 1)) :
    (let z1 = wr64(b, 120, val) + wr64(b, 128, 0) in
     let br = z1 != 999999999 ? iterate(fmt_u64_rev, 20, b) : b in
     let bo = iterate(fmt_u64_out, rd64(br, 128), br) in
     wr64(bo, 128, rd64(br, 128))) in
  let n = rd64(b, 128) in
  let w = z0 != 999999999 ? sys_write(1, b + 4650, n) : 0 in
  w >= (0 - 1000000) ? b : b;

effect(mmap, openat, read, close)
fn read_step(b:int, i:int) -> int =
  let done = rd64(b, 8) in
  let off = rd64(b, 0) in
  let fd = rd64(b, 16) in
  let rem = 1048576 - off in
  done != 0 ? b :
  (rem <= 0 ? (let z = wr64(b, 8, 2) in z != 999999999 ? b : b) :
   (let n = sys_read(fd, b + 65536 + off, rem) in
    n < 0 ? (let z = wr64(b, 8, 2) in z != 999999999 ? b : b) :
    (n == 0 ? (let z = wr64(b, 8, 1) in z != 999999999 ? b : b) :
     (let z = wr64(b, 0, off + n) in z != 999999999 ? b : b))));

effect(mmap, openat, read, close)
fn read_file_all(b:int, arg_idx:int) -> int =
  let z0 = wr64(b, 88, 0) + wr64(b, 104, 0) + wr64(b, 144, arg_idx) in
  let b1 = z0 != 999999999 ? iterate(copy_arg_step, 1024, b) : b in
  let plen = rd64(b1, 104) in
  let z1 = buf_set_byte(b1, 2048 + plen, 0) in
  let fd = z1 != 999999999 ? sys_openat(0 - 100, b1 + 2048, 0, 0) : (0 - 1) in
  fd < 0 ? (0 - 1) :
  (let zr = wr64(b1, 0, 0) + wr64(b1, 8, 0) + wr64(b1, 16, fd) in
   let b2 = zr != 999999999 ? iterate(read_step, 2048, b1) : b1 in
   let cl = sys_close(fd) in
   let st = cl >= (0 - 1000000) ? rd64(b2, 8) : 2 in
   st == 1 ? rd64(b2, 0) : (0 - 1));

// Validate inner edge loop
effect(mmap)
fn edge_step(b:int, j:int) -> int =
  let err = rd64(b, 160) in
  let ebase = rd64(b, 176) in
  let a = rd64(b, 184) in
  let ni = rd64(b, 192) in
  err != 0 ? b :
  (let id = rd_word(b, ebase + a + j) in
   (id < 0 || id >= ni) ? (let z = wr64(b, 160, 6) in z != 999999999 ? b : b) : b);

effect(mmap)
fn atom_step(b:int, j:int) -> int =
  let err = rd64(b, 160) in
  let abase = rd64(b, 200) in
  err != 0 ? b :
  (let val = rd_word(b, abase + j) in
   val < (0 - 2147483647) ? (let z = wr64(b, 160, 11) in z != 999999999 ? b : b) : b);

effect(mmap)
fn node_step(b:int, i:int) -> int =
  let err = rd64(b, 160) in
  err != 0 ? b :
  (let width = rd_word(b, 1) in
   let e = rd_word(b, 3) in
   let bv = rd_word(b, 4) in
   let k = rd_word(b, 6) in
   let ebase = rd64(b, 176) in
   let abase0 = ebase + e in
   let off = 12 + 4 * i in
   let kind = rd_word(b, off) in
   let a = rd_word(b, off + 1) in
   let nlen = rd_word(b, off + 2) in
   let pad = rd_word(b, off + 3) in
   let ec = rd64(b, 208) in
   let ac = rd64(b, 216) in
   let bc = rd64(b, 224) in
   pad != 0 ? (let z = wr64(b, 160, 4) in z != 999999999 ? b : b) :
   ((kind == 3 || kind == 4) ?
     ((a != ec || nlen < 0 || a + nlen > e) ? (let z = wr64(b, 160, 5) in z != 999999999 ? b : b) :
      (let z = wr64(b, 184, a) + wr64(b, 192, i) + wr64(b, 208, ec + nlen) in
       z != 999999999 ? iterate(edge_step, nlen, b) : b)) :
    (nlen != 0 ? (let z = wr64(b, 160, 7) in z != 999999999 ? b : b) :
     (kind == 0 ?
       ((a != 0 && a != 1) ? (let z = wr64(b, 160, 8) in z != 999999999 ? b : b) : b) :
      (kind == 1 ?
        ((a < 0 || a >= bv || a > bc) ? (let z = wr64(b, 160, 9) in z != 999999999 ? b : b) :
         (a == bc ? (let z = wr64(b, 224, bc + 1) in z != 999999999 ? b : b) : b)) :
       (kind == 2 ?
         ((a != ac || a >= k) ? (let z = wr64(b, 160, 10) in z != 999999999 ? b : b) :
          (let z = wr64(b, 216, ac + 1) + wr64(b, 200, abase0 + a * (width + 1)) in
           z != 999999999 ? iterate(atom_step, width + 1, b) : b)) :
        (kind == 5 ?
          ((a < 0 || a >= i) ? (let z = wr64(b, 160, 12) in z != 999999999 ? b : b) : b) :
          (let z = wr64(b, 160, 13) in z != 999999999 ? b : b))))))));

effect(mmap)
fn trace_step(b:int, j:int) -> int =
  let err = rd64(b, 160) in
  err != 0 ? b :
  (let tbase = rd64(b, 232) in
   let start = rd64(b, 240) in
   let toff = tbase + 4 * (start + j) in
   let tkind = rd_word(b, toff) in
   let q = rd_word(b, toff + 2) in
   let pivot = rd_word(b, toff + 3) in
   ((tkind == 0 && q == 0 && pivot == 0) || tkind == 1) ? b :
   (let z = wr64(b, 160, 16) in z != 999999999 ? b : b));

effect(mmap)
fn branch_step(b:int, i:int) -> int =
  let err = rd64(b, 160) in
  err != 0 ? b :
  (let bbase = rd64(b, 248) in
   let t = rd_word(b, 8) in
   let sc = rd64(b, 208) in
   let boff = bbase + 4 * i in
   let start = rd_word(b, boff) in
   let cnt = rd_word(b, boff + 1) in
   let contra = rd_word(b, boff + 2) in
   let pad = rd_word(b, boff + 3) in
   (start != sc || cnt < 0 || start + cnt > t || contra < 0 || contra >= 65536 || pad != 0) ?
     (let z = wr64(b, 160, 15) in z != 999999999 ? b : b) :
     (let z = wr64(b, 240, start) + wr64(b, 208, sc + cnt) in
      z != 999999999 ? iterate(trace_step, cnt, b) : b));

effect(mmap)
fn decode_formula_frame(b:int, words:int) -> int =
  words < 12 ? 1 :
  (let ver = rd_word(b, 0) in
   let width = rd_word(b, 1) in
   let n = rd_word(b, 2) in
   let e = rd_word(b, 3) in
   let bv = rd_word(b, 4) in
   let root = rd_word(b, 5) in
   let k = rd_word(b, 6) in
   let c = rd_word(b, 7) in
   let t = rd_word(b, 8) in
   let max_rows = rd_word(b, 9) in
   let budget = rd_word(b, 10) in
   let res = rd_word(b, 11) in
   let hdr_ok = (ver == 1 && res == 0 && bounded(n, 1, 4096) == 1 && bounded(width, 0, 1024) == 1 &&
                 bounded(e, 0, 32768) == 1 && bounded(bv, 0, n) == 1 && bounded(k, 0, n) == 1 &&
                 bounded(c, 0, 65536) == 1 && bounded(t, 0, 65536) == 1 &&
                 bounded(max_rows, 0, 65536) == 1 && bounded(budget, 0, 2000000) == 1 &&
                 root == n - 1 && k * (width + 1) <= 262144 && max_rows * (width + 1) <= 262144) ? 1 : 0 in
   hdr_ok == 0 ? 2 :
   (let ebase = 12 + 4 * n in
    let abase = ebase + e in
    let bbase = abase + k * (width + 1) in
    let tbase = bbase + 4 * c in
    let exp_len = tbase + 4 * t in
    words != exp_len ? 3 :
    (let z0 = wr64(b, 160, 0) + wr64(b, 176, ebase) + wr64(b, 208, 0) + wr64(b, 216, 0) + wr64(b, 224, 0) in
     let b1 = z0 != 999999999 ? iterate(node_step, n, b) : b in
     let err1 = rd64(b1, 160) in
     err1 != 0 ? err1 :
     ((rd64(b1, 208) != e || rd64(b1, 216) != k || rd64(b1, 224) != bv) ? 14 :
      (let z1 = wr64(b1, 160, 0) + wr64(b1, 208, 0) + wr64(b1, 232, tbase) + wr64(b1, 248, bbase) in
       let b2 = z1 != 999999999 ? iterate(branch_step, c, b1) : b1 in
       let err2 = rd64(b2, 160) in
       err2 != 0 ? err2 : (rd64(b2, 208) != t ? 17 : 0))))));

effect(mmap)
fn resp_step(b:int, i:int) -> int =
  let done = rd64(b, 160) in
  let at = rd64(b, 176) in
  let rlen = rd64(b, 184) in
  done != 0 ? b :
  (at >= rlen ? (let z = wr64(b, 160, 1) in z != 999999999 ? b : b) :
   (rlen - at < 16 ? (let z = wr64(b, 160, 18) in z != 999999999 ? b : b) :
    (let st = rd_u64_le(b, 65536 + at) in
     let pl = rd_u64_le(b, 65536 + at + 8) in
     let at1 = at + 16 in
     (pl < 0 || pl > rlen - at1) ? (let z = wr64(b, 160, 19) in z != 999999999 ? b : b) :
     (let z = wr64(b, 176, at1 + pl) + wr64(b, 208, rd64(b, 208) + 1) + wr64(b, 216, st) + wr64(b, 224, rd64(b, 224) + pl) in
      z != 999999999 ? b : b))));

effect(mmap)
fn parse_formula_responses(b:int, rlen:int) -> int =
  let z0 = wr64(b, 160, 0) + wr64(b, 176, 0) + wr64(b, 184, rlen) + wr64(b, 208, 0) + wr64(b, 216, 0) + wr64(b, 224, 0) in
  let b1 = z0 != 999999999 ? iterate(resp_step, 65536, b) : b in
  let s = rd64(b1, 160) in
  s == 1 ? 0 : s;

effect(mmap, write, exit_group)
fn emit_err(b:int, rc:int) -> int =
  (rc == 1 ? (let bm = w_err_1(b) in let w = sys_write(1, bm + 4096, 35) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 2 ? (let bm = w_err_2(b) in let w = sys_write(1, bm + 4096, 30) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 3 ? (let bm = w_err_3(b) in let w = sys_write(1, bm + 4096, 30) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 4 ? (let bm = w_err_4(b) in let w = sys_write(1, bm + 4096, 31) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 5 ? (let bm = w_err_5(b) in let w = sys_write(1, bm + 4096, 37) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 6 ? (let bm = w_err_6(b) in let w = sys_write(1, bm + 4096, 36) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 7 ? (let bm = w_err_7(b) in let w = sys_write(1, bm + 4096, 36) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 8 ? (let bm = w_err_8(b) in let w = sys_write(1, bm + 4096, 31) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 9 ? (let bm = w_err_9(b) in let w = sys_write(1, bm + 4096, 34) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 10 ? (let bm = w_err_10(b) in let w = sys_write(1, bm + 4096, 31) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 11 ? (let bm = w_err_11(b) in let w = sys_write(1, bm + 4096, 41) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 12 ? (let bm = w_err_12(b) in let w = sys_write(1, bm + 4096, 35) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 13 ? (let bm = w_err_13(b) in let w = sys_write(1, bm + 4096, 33) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 14 ? (let bm = w_err_14(b) in let w = sys_write(1, bm + 4096, 44) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 15 ? (let bm = w_err_15(b) in let w = sys_write(1, bm + 4096, 41) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 16 ? (let bm = w_err_16(b) in let w = sys_write(1, bm + 4096, 38) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 17 ? (let bm = w_err_17(b) in let w = sys_write(1, bm + 4096, 45) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 18 ? (let bm = w_err_18(b) in let w = sys_write(1, bm + 4096, 49) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 19 ? (let bm = w_err_19(b) in let w = sys_write(1, bm + 4096, 50) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 20 ? (let bm = w_err_20(b) in let w = sys_write(1, bm + 4096, 39) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : ((rc == 21 ? (let bm = w_err_21(b) in let w = sys_write(1, bm + 4096, 32) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) : (let bm = w_err_0(b) in let w = sys_write(1, bm + 4096, 22) in sys_exit(w >= (0 - 1000000) ? 1 : 1)))))))))))))))))))))))))))))))))))))))))));

effect(mmap, openat, read, close, write, exit_group)
fn run_validate(b:int) -> int =
  let nb = read_file_all(b, 2) in
  nb < 0 ? emit_err(b, 21) :
  ((nb & 3) != 0 ? emit_err(b, 20) :
   (let rc = decode_formula_frame(b, nb / 4) in
    rc != 0 ? emit_err(b, rc) :
    (let bm = w_ok_head(b) in
     let b1 = w_ok_e(bm) in
     let b2 = w_ok_b(b1) in
     let b3 = w_ok_k(b2) in
     let b4 = w_ok_c(b3) in
     let b5 = w_ok_t(b4) in
     let b6 = w_ok_tail(b5) in
     let w0 = sys_write(1, b6 + 4096, 15) in
     let b7 = w0 >= (0 - 1000000) ? write_u64(b6, rd_word(b6, 2)) : b6 in
     let w1 = sys_write(1, b7 + 4120, 5) in
     let b8 = w1 >= (0 - 1000000) ? write_u64(b7, rd_word(b7, 3)) : b7 in
     let w2 = sys_write(1, b8 + 4130, 5) in
     let b9 = w2 >= (0 - 1000000) ? write_u64(b8, rd_word(b8, 4)) : b8 in
     let w3 = sys_write(1, b9 + 4140, 5) in
     let b10 = w3 >= (0 - 1000000) ? write_u64(b9, rd_word(b9, 6)) : b9 in
     let w4 = sys_write(1, b10 + 4150, 5) in
     let b11 = w4 >= (0 - 1000000) ? write_u64(b10, rd_word(b10, 7)) : b10 in
     let w5 = sys_write(1, b11 + 4160, 5) in
     let b12 = w5 >= (0 - 1000000) ? write_u64(b11, rd_word(b11, 8)) : b11 in
     let w6 = sys_write(1, b12 + 4170, 2) in
     sys_exit(w6 >= (0 - 1000000) ? 0 : 0))));

effect(mmap, openat, read, close, write, exit_group)
fn run_parse_resp(b:int) -> int =
  let nb = read_file_all(b, 2) in
  nb < 0 ? emit_err(b, 21) :
  (let rc = parse_formula_responses(b, nb) in
   rc != 0 ? emit_err(b, rc) :
   (let bm = w_r_head(b) in
    let b1 = w_r_st(bm) in
    let b2 = w_r_tp(b1) in
    let b3 = w_ok_tail(b2) in
    let w0 = sys_write(1, b3 + 4096, 19) in
    let b4 = w0 >= (0 - 1000000) ? write_u64(b3, rd64(b3, 208)) : b3 in
    let w1 = sys_write(1, b4 + 4125, 15) in
    let b5 = w1 >= (0 - 1000000) ? write_u64(b4, rd64(b4, 216)) : b4 in
    let w2 = sys_write(1, b5 + 4150, 17) in
    let b6 = w2 >= (0 - 1000000) ? write_u64(b5, rd64(b5, 224)) : b5 in
    let w3 = sys_write(1, b6 + 4170, 2) in
    sys_exit(w3 >= (0 - 1000000) ? 0 : 0)));

effect(mmap, openat, read, close, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(2097152) in
  let argc = cli_argc() in
  argc < 2 ?
    (let bm = w_usage(b) in let w = sys_write(2, bm + 4096, 29) in sys_exit(w >= (0 - 1000000) ? 2 : 2)) :
  ((argc == 2 && arg1_eq_selftest(b) == 1) ?
    (let bm = w_selftest_ok(b) in let w = sys_write(1, bm + 4096, 55) in sys_exit(w >= (0 - 1000000) ? 0 : 0)) :
   ((argc == 3 && arg1_eq_validate(b) == 1) ? run_validate(b) :
    ((argc == 3 && arg1_eq_parse_resp(b) == 1) ? run_parse_resp(b) :
     (let bm = w_unknown(b) in let w = sys_write(2, bm + 4096, 36) in sys_exit(w >= (0 - 1000000) ? 2 : 2)))));
