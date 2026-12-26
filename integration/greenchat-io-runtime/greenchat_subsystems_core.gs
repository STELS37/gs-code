// Pure-GS zero-libc port of integration/greenchat-io-runtime/greenchat_subsystems_core.c
// All 21 commands + --selftest + --verify. Zero libc, zero recursion, 8-byte aligned slots.

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off + 0, v & 255) in
  let _c1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _c2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let _c3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let _c4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let _c5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let _c6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let _c7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7) != 999999999 ? 0 : 0;

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off + 0)
  | (buf_byte(b, off + 1) << 8)
  | (buf_byte(b, off + 2) << 16)
  | (buf_byte(b, off + 3) << 24)
  | (buf_byte(b, off + 4) << 32)
  | (buf_byte(b, off + 5) << 40)
  | (buf_byte(b, off + 6) << 48)
  | (buf_byte(b, off + 7) << 56);

effect(mmap)
fn wr32le(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off + 0, v & 255) in
  let _c1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _c2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let _c3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  (_c0 + _c1 + _c2 + _c3) != 999999999 ? 0 : 0;

effect(mmap)
fn rd32le(b:int, off:int) -> int =
  (buf_byte(b, off + 0) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24)) & 4294967295;

effect(mmap)
fn rd32be(b:int, off:int) -> int =
  ((buf_byte(b, off + 0) << 24) | (buf_byte(b, off + 1) << 16) | (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3)) & 4294967295;

effect(mmap)
fn wr32be(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off + 0, (v >> 24) & 255) in
  let _c1 = buf_set_byte(b, off + 1, (v >> 16) & 255) in
  let _c2 = buf_set_byte(b, off + 2, (v >> 8) & 255) in
  let _c3 = buf_set_byte(b, off + 3, v & 255) in
  (_c0 + _c1 + _c2 + _c3) != 999999999 ? 0 : 0;

fn rotr32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

fn rotl32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u << n) | (u >> (32 - n))) & 4294967295;

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

fn is_lower_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48)
  : ((c >= 97 && c <= 102) ? (c - 87)
  : ((c >= 65 && c <= 70) ? (c - 55) : -1));

fn hex_ch(v:int) -> int =
  v < 10 ? (48 + v) : (87 + v);

fn to_lower_ascii(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;

fn to_upper_ascii(c:int) -> int =
  (c >= 97 && c <= 122) ? (c - 32) : c;

// Unsigned 64-bit less-than using sign-bit comparison
fn u64_lt(a:int, b:int) -> int =
  let sa = (a >> 63) & 1 in
  let sb = (b >> 63) & 1 in
  sa != sb ? (sa < sb ? 1 : 0) : (a < b ? 1 : 0);

// === argv_len(b, idx) using cli_argv_byte (dedicated slots 1053056/1053064/1053072) ===
effect(mmap)
fn argv_len_step(b:int, _i:int) -> int =
  rd64(b, 1053056) != 0 ? b : (
    let l = rd64(b, 1053064) in
    cli_argv_byte(rd64(b, 1053072), l) == 0
      ? (wr64(b, 1053056, 1) != 999999999 ? b : b)
      : (wr64(b, 1053064, l + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn argv_len(b:int, idx:int) -> int =
  let _z = wr64(b, 1053056, 0) + wr64(b, 1053064, 0) + wr64(b, 1053072, idx) in
  let _b = _z != 999999999 ? iterate(argv_len_step, 4096, b) : b in
  rd64(_b, 1053064);

// === write_all ===
effect(mmap, write)
fn write_all_step(b:int, _i:int) -> int =
  rd64(b, 8) != 0 ? b : (
    let pos = rd64(b, 16) in
    let tot = rd64(b, 96) in
    pos >= tot ? (wr64(b, 8, 1) != 999999999 ? b : b) : (
      let fd = rd64(b, 88) in
      let base = rd64(b, 104) in
      let n = sys_write(fd, b + base + pos, tot - pos) in
      n <= 0 ? (wr64(b, 8, 1) != 999999999 ? b : b) : (wr64(b, 16, pos + n) != 999999999 ? b : b)
    )
  );

effect(mmap, write)
fn write_all(fd:int, b:int, off:int, ln:int) -> int =
  ln <= 0 ? 0 : (
    let _z = wr64(b, 8, 0) + wr64(b, 16, 0) + wr64(b, 88, fd) + wr64(b, 96, ln) + wr64(b, 104, off) in
    let _b = _z != 999999999 ? iterate(write_all_step, 16, b) : b in
    _b != 0 ? 0 : 0
  );

effect(mmap, write)
fn wr_err_usage(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 69) + buf_set_byte(b, 8192 + 1, 82) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 32) + buf_set_byte(b, 8192 + 4, 117) + buf_set_byte(b, 8192 + 5, 115) + buf_set_byte(b, 8192 + 6, 97) + buf_set_byte(b, 8192 + 7, 103) + buf_set_byte(b, 8192 + 8, 101) + buf_set_byte(b, 8192 + 9, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 10) : 0;

effect(mmap, write)
fn wr_err_unknown(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 69) + buf_set_byte(b, 8192 + 1, 82) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 32) + buf_set_byte(b, 8192 + 4, 117) + buf_set_byte(b, 8192 + 5, 110) + buf_set_byte(b, 8192 + 6, 107) + buf_set_byte(b, 8192 + 7, 110) + buf_set_byte(b, 8192 + 8, 111) + buf_set_byte(b, 8192 + 9, 119) + buf_set_byte(b, 8192 + 10, 110) + buf_set_byte(b, 8192 + 11, 32) + buf_set_byte(b, 8192 + 12, 99) + buf_set_byte(b, 8192 + 13, 111) + buf_set_byte(b, 8192 + 14, 109) + buf_set_byte(b, 8192 + 15, 109) + buf_set_byte(b, 8192 + 16, 97) + buf_set_byte(b, 8192 + 17, 110) + buf_set_byte(b, 8192 + 18, 100) + buf_set_byte(b, 8192 + 19, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 20) : 0;

effect(mmap, write)
fn wr_err_hex64(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 69) + buf_set_byte(b, 8192 + 1, 82) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 32) + buf_set_byte(b, 8192 + 4, 104) + buf_set_byte(b, 8192 + 5, 101) + buf_set_byte(b, 8192 + 6, 120) + buf_set_byte(b, 8192 + 7, 54) + buf_set_byte(b, 8192 + 8, 52) + buf_set_byte(b, 8192 + 9, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 10) : 0;

effect(mmap, write)
fn wr_err_bits(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 69) + buf_set_byte(b, 8192 + 1, 82) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 32) + buf_set_byte(b, 8192 + 4, 98) + buf_set_byte(b, 8192 + 5, 105) + buf_set_byte(b, 8192 + 6, 116) + buf_set_byte(b, 8192 + 7, 115) + buf_set_byte(b, 8192 + 8, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 9) : 0;

effect(mmap, write)
fn wr_err_salt(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 69) + buf_set_byte(b, 8192 + 1, 82) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 32) + buf_set_byte(b, 8192 + 4, 115) + buf_set_byte(b, 8192 + 5, 97) + buf_set_byte(b, 8192 + 6, 108) + buf_set_byte(b, 8192 + 7, 116) + buf_set_byte(b, 8192 + 8, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 9) : 0;

effect(mmap, write)
fn wr_err_nonce(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 69) + buf_set_byte(b, 8192 + 1, 82) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 32) + buf_set_byte(b, 8192 + 4, 110) + buf_set_byte(b, 8192 + 5, 111) + buf_set_byte(b, 8192 + 6, 110) + buf_set_byte(b, 8192 + 7, 99) + buf_set_byte(b, 8192 + 8, 101) + buf_set_byte(b, 8192 + 9, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 10) : 0;

effect(mmap, write)
fn wr_err_base32(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 69) + buf_set_byte(b, 8192 + 1, 82) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 32) + buf_set_byte(b, 8192 + 4, 98) + buf_set_byte(b, 8192 + 5, 97) + buf_set_byte(b, 8192 + 6, 115) + buf_set_byte(b, 8192 + 7, 101) + buf_set_byte(b, 8192 + 8, 51) + buf_set_byte(b, 8192 + 9, 50) + buf_set_byte(b, 8192 + 10, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 11) : 0;

effect(mmap, write)
fn wr_err_at_sec(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 69) + buf_set_byte(b, 8192 + 1, 82) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 32) + buf_set_byte(b, 8192 + 4, 97) + buf_set_byte(b, 8192 + 5, 116) + buf_set_byte(b, 8192 + 6, 95) + buf_set_byte(b, 8192 + 7, 115) + buf_set_byte(b, 8192 + 8, 101) + buf_set_byte(b, 8192 + 9, 99) + buf_set_byte(b, 8192 + 10, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 11) : 0;

effect(mmap, write)
fn wr_err_window(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 69) + buf_set_byte(b, 8192 + 1, 82) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 32) + buf_set_byte(b, 8192 + 4, 119) + buf_set_byte(b, 8192 + 5, 105) + buf_set_byte(b, 8192 + 6, 110) + buf_set_byte(b, 8192 + 7, 100) + buf_set_byte(b, 8192 + 8, 111) + buf_set_byte(b, 8192 + 9, 119) + buf_set_byte(b, 8192 + 10, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 11) : 0;

effect(mmap, write)
fn wr_err_group(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 69) + buf_set_byte(b, 8192 + 1, 82) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 32) + buf_set_byte(b, 8192 + 4, 103) + buf_set_byte(b, 8192 + 5, 114) + buf_set_byte(b, 8192 + 6, 111) + buf_set_byte(b, 8192 + 7, 117) + buf_set_byte(b, 8192 + 8, 112) + buf_set_byte(b, 8192 + 9, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 10) : 0;

effect(mmap, write)
fn wr_err_args(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 69) + buf_set_byte(b, 8192 + 1, 82) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 32) + buf_set_byte(b, 8192 + 4, 97) + buf_set_byte(b, 8192 + 5, 114) + buf_set_byte(b, 8192 + 6, 103) + buf_set_byte(b, 8192 + 7, 115) + buf_set_byte(b, 8192 + 8, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 9) : 0;

effect(mmap, write)
fn wr_err_kind(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 69) + buf_set_byte(b, 8192 + 1, 82) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 32) + buf_set_byte(b, 8192 + 4, 107) + buf_set_byte(b, 8192 + 5, 105) + buf_set_byte(b, 8192 + 6, 110) + buf_set_byte(b, 8192 + 7, 100) + buf_set_byte(b, 8192 + 8, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 9) : 0;

effect(mmap, write)
fn wr_err_hash(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 69) + buf_set_byte(b, 8192 + 1, 82) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 32) + buf_set_byte(b, 8192 + 4, 104) + buf_set_byte(b, 8192 + 5, 97) + buf_set_byte(b, 8192 + 6, 115) + buf_set_byte(b, 8192 + 7, 104) + buf_set_byte(b, 8192 + 8, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 9) : 0;

effect(mmap, write)
fn wr_err_amount(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 69) + buf_set_byte(b, 8192 + 1, 82) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 32) + buf_set_byte(b, 8192 + 4, 97) + buf_set_byte(b, 8192 + 5, 109) + buf_set_byte(b, 8192 + 6, 111) + buf_set_byte(b, 8192 + 7, 117) + buf_set_byte(b, 8192 + 8, 110) + buf_set_byte(b, 8192 + 9, 116) + buf_set_byte(b, 8192 + 10, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 11) : 0;

effect(mmap, write)
fn wr_err_node(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 69) + buf_set_byte(b, 8192 + 1, 82) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 32) + buf_set_byte(b, 8192 + 4, 110) + buf_set_byte(b, 8192 + 5, 111) + buf_set_byte(b, 8192 + 6, 100) + buf_set_byte(b, 8192 + 7, 101) + buf_set_byte(b, 8192 + 8, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 9) : 0;

effect(mmap, write)
fn wr_err_unary(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 69) + buf_set_byte(b, 8192 + 1, 82) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 32) + buf_set_byte(b, 8192 + 4, 117) + buf_set_byte(b, 8192 + 5, 110) + buf_set_byte(b, 8192 + 6, 97) + buf_set_byte(b, 8192 + 7, 114) + buf_set_byte(b, 8192 + 8, 121) + buf_set_byte(b, 8192 + 9, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 10) : 0;

effect(mmap, write)
fn wr_fail_totp_st(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 116) + buf_set_byte(b, 8192 + 6, 111) + buf_set_byte(b, 8192 + 7, 116) + buf_set_byte(b, 8192 + 8, 112) + buf_set_byte(b, 8192 + 9, 32) + buf_set_byte(b, 8192 + 10, 115) + buf_set_byte(b, 8192 + 11, 101) + buf_set_byte(b, 8192 + 12, 108) + buf_set_byte(b, 8192 + 13, 102) + buf_set_byte(b, 8192 + 14, 116) + buf_set_byte(b, 8192 + 15, 101) + buf_set_byte(b, 8192 + 16, 115) + buf_set_byte(b, 8192 + 17, 116) + buf_set_byte(b, 8192 + 18, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 19) : 0;

effect(mmap, write)
fn wr_fail_open_sums(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 111) + buf_set_byte(b, 8192 + 6, 112) + buf_set_byte(b, 8192 + 7, 101) + buf_set_byte(b, 8192 + 8, 110) + buf_set_byte(b, 8192 + 9, 32) + buf_set_byte(b, 8192 + 10, 115) + buf_set_byte(b, 8192 + 11, 117) + buf_set_byte(b, 8192 + 12, 109) + buf_set_byte(b, 8192 + 13, 115) + buf_set_byte(b, 8192 + 14, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 15) : 0;

effect(mmap, write)
fn wr_fail_read_sums(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 114) + buf_set_byte(b, 8192 + 6, 101) + buf_set_byte(b, 8192 + 7, 97) + buf_set_byte(b, 8192 + 8, 100) + buf_set_byte(b, 8192 + 9, 32) + buf_set_byte(b, 8192 + 10, 115) + buf_set_byte(b, 8192 + 11, 117) + buf_set_byte(b, 8192 + 12, 109) + buf_set_byte(b, 8192 + 13, 115) + buf_set_byte(b, 8192 + 14, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 15) : 0;

effect(mmap, write)
fn wr_fail_sums_large(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 115) + buf_set_byte(b, 8192 + 6, 117) + buf_set_byte(b, 8192 + 7, 109) + buf_set_byte(b, 8192 + 8, 115) + buf_set_byte(b, 8192 + 9, 32) + buf_set_byte(b, 8192 + 10, 116) + buf_set_byte(b, 8192 + 11, 111) + buf_set_byte(b, 8192 + 12, 111) + buf_set_byte(b, 8192 + 13, 32) + buf_set_byte(b, 8192 + 14, 108) + buf_set_byte(b, 8192 + 15, 97) + buf_set_byte(b, 8192 + 16, 114) + buf_set_byte(b, 8192 + 17, 103) + buf_set_byte(b, 8192 + 18, 101) + buf_set_byte(b, 8192 + 19, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 20) : 0;

effect(mmap, write)
fn wr_fail_malformed(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 109) + buf_set_byte(b, 8192 + 6, 97) + buf_set_byte(b, 8192 + 7, 108) + buf_set_byte(b, 8192 + 8, 102) + buf_set_byte(b, 8192 + 9, 111) + buf_set_byte(b, 8192 + 10, 114) + buf_set_byte(b, 8192 + 11, 109) + buf_set_byte(b, 8192 + 12, 101) + buf_set_byte(b, 8192 + 13, 100) + buf_set_byte(b, 8192 + 14, 32) + buf_set_byte(b, 8192 + 15, 115) + buf_set_byte(b, 8192 + 16, 117) + buf_set_byte(b, 8192 + 17, 109) + buf_set_byte(b, 8192 + 18, 115) + buf_set_byte(b, 8192 + 19, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 20) : 0;

effect(mmap, write)
fn wr_fail_open_tgt(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 111) + buf_set_byte(b, 8192 + 6, 112) + buf_set_byte(b, 8192 + 7, 101) + buf_set_byte(b, 8192 + 8, 110) + buf_set_byte(b, 8192 + 9, 32) + buf_set_byte(b, 8192 + 10, 116) + buf_set_byte(b, 8192 + 11, 97) + buf_set_byte(b, 8192 + 12, 114) + buf_set_byte(b, 8192 + 13, 103) + buf_set_byte(b, 8192 + 14, 101) + buf_set_byte(b, 8192 + 15, 116) + buf_set_byte(b, 8192 + 16, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 17) : 0;

effect(mmap, write)
fn wr_fail_read_tgt(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 114) + buf_set_byte(b, 8192 + 6, 101) + buf_set_byte(b, 8192 + 7, 97) + buf_set_byte(b, 8192 + 8, 100) + buf_set_byte(b, 8192 + 9, 32) + buf_set_byte(b, 8192 + 10, 116) + buf_set_byte(b, 8192 + 11, 97) + buf_set_byte(b, 8192 + 12, 114) + buf_set_byte(b, 8192 + 13, 103) + buf_set_byte(b, 8192 + 14, 101) + buf_set_byte(b, 8192 + 15, 116) + buf_set_byte(b, 8192 + 16, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 17) : 0;

effect(mmap, write)
fn wr_fail_tgt_large(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 102) + buf_set_byte(b, 8192 + 6, 105) + buf_set_byte(b, 8192 + 7, 108) + buf_set_byte(b, 8192 + 8, 101) + buf_set_byte(b, 8192 + 9, 32) + buf_set_byte(b, 8192 + 10, 116) + buf_set_byte(b, 8192 + 11, 111) + buf_set_byte(b, 8192 + 12, 111) + buf_set_byte(b, 8192 + 13, 32) + buf_set_byte(b, 8192 + 14, 108) + buf_set_byte(b, 8192 + 15, 97) + buf_set_byte(b, 8192 + 16, 114) + buf_set_byte(b, 8192 + 17, 103) + buf_set_byte(b, 8192 + 18, 101) + buf_set_byte(b, 8192 + 19, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 20) : 0;

effect(mmap, write)
fn wr_fail_hash_mm(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 104) + buf_set_byte(b, 8192 + 6, 97) + buf_set_byte(b, 8192 + 7, 115) + buf_set_byte(b, 8192 + 8, 104) + buf_set_byte(b, 8192 + 9, 32) + buf_set_byte(b, 8192 + 10, 109) + buf_set_byte(b, 8192 + 11, 105) + buf_set_byte(b, 8192 + 12, 115) + buf_set_byte(b, 8192 + 13, 109) + buf_set_byte(b, 8192 + 14, 97) + buf_set_byte(b, 8192 + 15, 116) + buf_set_byte(b, 8192 + 16, 99) + buf_set_byte(b, 8192 + 17, 104) + buf_set_byte(b, 8192 + 18, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 19) : 0;

effect(mmap, write)
fn wr_fail_empty_sums(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 101) + buf_set_byte(b, 8192 + 6, 109) + buf_set_byte(b, 8192 + 7, 112) + buf_set_byte(b, 8192 + 8, 116) + buf_set_byte(b, 8192 + 9, 121) + buf_set_byte(b, 8192 + 10, 32) + buf_set_byte(b, 8192 + 11, 115) + buf_set_byte(b, 8192 + 12, 117) + buf_set_byte(b, 8192 + 13, 109) + buf_set_byte(b, 8192 + 14, 115) + buf_set_byte(b, 8192 + 15, 10)) in
  _z != 999999999 ? write_all(2, b, 8192, 16) : 0;

effect(mmap, write)
fn wr_ok_selftest(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 79) + buf_set_byte(b, 8192 + 1, 75) + buf_set_byte(b, 8192 + 2, 32) + buf_set_byte(b, 8192 + 3, 115) + buf_set_byte(b, 8192 + 4, 101) + buf_set_byte(b, 8192 + 5, 108) + buf_set_byte(b, 8192 + 6, 102) + buf_set_byte(b, 8192 + 7, 116) + buf_set_byte(b, 8192 + 8, 101) + buf_set_byte(b, 8192 + 9, 115) + buf_set_byte(b, 8192 + 10, 116) + buf_set_byte(b, 8192 + 11, 61) + buf_set_byte(b, 8192 + 12, 103) + buf_set_byte(b, 8192 + 13, 114) + buf_set_byte(b, 8192 + 14, 101) + buf_set_byte(b, 8192 + 15, 101) + buf_set_byte(b, 8192 + 16, 110) + buf_set_byte(b, 8192 + 17, 99) + buf_set_byte(b, 8192 + 18, 104) + buf_set_byte(b, 8192 + 19, 97) + buf_set_byte(b, 8192 + 20, 116) + buf_set_byte(b, 8192 + 21, 95) + buf_set_byte(b, 8192 + 22, 115) + buf_set_byte(b, 8192 + 23, 117) + buf_set_byte(b, 8192 + 24, 98) + buf_set_byte(b, 8192 + 25, 115) + buf_set_byte(b, 8192 + 26, 121) + buf_set_byte(b, 8192 + 27, 115) + buf_set_byte(b, 8192 + 28, 116) + buf_set_byte(b, 8192 + 29, 101) + buf_set_byte(b, 8192 + 30, 109) + buf_set_byte(b, 8192 + 31, 115) + buf_set_byte(b, 8192 + 32, 95) + buf_set_byte(b, 8192 + 33, 99) + buf_set_byte(b, 8192 + 34, 111) + buf_set_byte(b, 8192 + 35, 114) + buf_set_byte(b, 8192 + 36, 101) + buf_set_byte(b, 8192 + 37, 32) + buf_set_byte(b, 8192 + 38, 99) + buf_set_byte(b, 8192 + 39, 109) + buf_set_byte(b, 8192 + 40, 100) + buf_set_byte(b, 8192 + 41, 115) + buf_set_byte(b, 8192 + 42, 61) + buf_set_byte(b, 8192 + 43, 50) + buf_set_byte(b, 8192 + 44, 49) + buf_set_byte(b, 8192 + 45, 10)) in
  _z != 999999999 ? write_all(1, b, 8192, 46) : 0;

effect(mmap, write)
fn wr_ok_nl(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 79) + buf_set_byte(b, 8192 + 1, 75) + buf_set_byte(b, 8192 + 2, 10)) in
  _z != 999999999 ? write_all(1, b, 8192, 3) : 0;

effect(mmap, write)
fn wr_reject_nl(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 82) + buf_set_byte(b, 8192 + 1, 69) + buf_set_byte(b, 8192 + 2, 74) + buf_set_byte(b, 8192 + 3, 69) + buf_set_byte(b, 8192 + 4, 67) + buf_set_byte(b, 8192 + 5, 84) + buf_set_byte(b, 8192 + 6, 10)) in
  _z != 999999999 ? write_all(1, b, 8192, 7) : 0;

effect(mmap, write)
fn wr_invalid_nl(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 73) + buf_set_byte(b, 8192 + 1, 78) + buf_set_byte(b, 8192 + 2, 86) + buf_set_byte(b, 8192 + 3, 65) + buf_set_byte(b, 8192 + 4, 76) + buf_set_byte(b, 8192 + 5, 73) + buf_set_byte(b, 8192 + 6, 68) + buf_set_byte(b, 8192 + 7, 10)) in
  _z != 999999999 ? write_all(1, b, 8192, 8) : 0;

effect(mmap, write)
fn wr_reserved_nl(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 82) + buf_set_byte(b, 8192 + 1, 69) + buf_set_byte(b, 8192 + 2, 83) + buf_set_byte(b, 8192 + 3, 69) + buf_set_byte(b, 8192 + 4, 82) + buf_set_byte(b, 8192 + 5, 86) + buf_set_byte(b, 8192 + 6, 69) + buf_set_byte(b, 8192 + 7, 68) + buf_set_byte(b, 8192 + 8, 10)) in
  _z != 999999999 ? write_all(1, b, 8192, 9) : 0;

effect(mmap, write)
fn wr_allow_nl(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 65) + buf_set_byte(b, 8192 + 1, 76) + buf_set_byte(b, 8192 + 2, 76) + buf_set_byte(b, 8192 + 3, 79) + buf_set_byte(b, 8192 + 4, 87) + buf_set_byte(b, 8192 + 5, 10)) in
  _z != 999999999 ? write_all(1, b, 8192, 6) : 0;

effect(mmap, write)
fn wr_forbidden_nl(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 79) + buf_set_byte(b, 8192 + 2, 82) + buf_set_byte(b, 8192 + 3, 66) + buf_set_byte(b, 8192 + 4, 73) + buf_set_byte(b, 8192 + 5, 68) + buf_set_byte(b, 8192 + 6, 68) + buf_set_byte(b, 8192 + 7, 69) + buf_set_byte(b, 8192 + 8, 78) + buf_set_byte(b, 8192 + 9, 10)) in
  _z != 999999999 ? write_all(1, b, 8192, 10) : 0;

effect(mmap, write)
fn wr_text_nl(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 116) + buf_set_byte(b, 8192 + 1, 101) + buf_set_byte(b, 8192 + 2, 120) + buf_set_byte(b, 8192 + 3, 116) + buf_set_byte(b, 8192 + 4, 10)) in
  _z != 999999999 ? write_all(1, b, 8192, 5) : 0;

effect(mmap, write)
fn wr_file_nl(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 102) + buf_set_byte(b, 8192 + 1, 105) + buf_set_byte(b, 8192 + 2, 108) + buf_set_byte(b, 8192 + 3, 101) + buf_set_byte(b, 8192 + 4, 10)) in
  _z != 999999999 ? write_all(1, b, 8192, 5) : 0;

effect(mmap, write)
fn wr_600_nl(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 54) + buf_set_byte(b, 8192 + 1, 48) + buf_set_byte(b, 8192 + 2, 48) + buf_set_byte(b, 8192 + 3, 10)) in
  _z != 999999999 ? write_all(1, b, 8192, 4) : 0;

effect(mmap, write)
fn wr_0_nl(b:int) -> int =
  let _z = (buf_set_byte(b, 8192 + 0, 48) + buf_set_byte(b, 8192 + 1, 10)) in
  _z != 999999999 ? write_all(1, b, 8192, 2) : 0;


effect(mmap)
fn msg_solv_leaf_p1(b:int) -> int =
  let o = rd64(b, 88) in
  let _z = (buf_set_byte(b, o + 0, 71) + buf_set_byte(b, o + 1, 82) + buf_set_byte(b, o + 2, 69) + buf_set_byte(b, o + 3, 69) + buf_set_byte(b, o + 4, 78) + buf_set_byte(b, o + 5, 67) + buf_set_byte(b, o + 6, 72) + buf_set_byte(b, o + 7, 65) + buf_set_byte(b, o + 8, 84) + buf_set_byte(b, o + 9, 45) + buf_set_byte(b, o + 10, 83) + buf_set_byte(b, o + 11, 79) + buf_set_byte(b, o + 12, 76) + buf_set_byte(b, o + 13, 86) + buf_set_byte(b, o + 14, 69) + buf_set_byte(b, o + 15, 78) + buf_set_byte(b, o + 16, 67) + buf_set_byte(b, o + 17, 89) + buf_set_byte(b, o + 18, 45) + buf_set_byte(b, o + 19, 76) + buf_set_byte(b, o + 20, 73) + buf_set_byte(b, o + 21, 65) + buf_set_byte(b, o + 22, 66) + buf_set_byte(b, o + 23, 73) + buf_set_byte(b, o + 24, 76) + buf_set_byte(b, o + 25, 73) + buf_set_byte(b, o + 26, 84) + buf_set_byte(b, o + 27, 89) + buf_set_byte(b, o + 28, 45) + buf_set_byte(b, o + 29, 76) + buf_set_byte(b, o + 30, 69) + buf_set_byte(b, o + 31, 65) + buf_set_byte(b, o + 32, 70) + buf_set_byte(b, o + 33, 45) + buf_set_byte(b, o + 34, 86) + buf_set_byte(b, o + 35, 49) + buf_set_byte(b, o + 36, 10) + buf_set_byte(b, o + 37, 123) + buf_set_byte(b, o + 38, 34) + buf_set_byte(b, o + 39, 118) + buf_set_byte(b, o + 40, 101) + buf_set_byte(b, o + 41, 114) + buf_set_byte(b, o + 42, 115) + buf_set_byte(b, o + 43, 105) + buf_set_byte(b, o + 44, 111) + buf_set_byte(b, o + 45, 110) + buf_set_byte(b, o + 46, 34) + buf_set_byte(b, o + 47, 58) + buf_set_byte(b, o + 48, 49) + buf_set_byte(b, o + 49, 44) + buf_set_byte(b, o + 50, 34) + buf_set_byte(b, o + 51, 97) + buf_set_byte(b, o + 52, 115) + buf_set_byte(b, o + 53, 115) + buf_set_byte(b, o + 54, 101) + buf_set_byte(b, o + 55, 116) + buf_set_byte(b, o + 56, 95) + buf_set_byte(b, o + 57, 105) + buf_set_byte(b, o + 58, 100) + buf_set_byte(b, o + 59, 34) + buf_set_byte(b, o + 60, 58) + buf_set_byte(b, o + 61, 34)) in
  wr64(b, 88, o + 62) != 999999999 ? 0 : 0;

effect(mmap)
fn msg_solv_leaf_p2(b:int) -> int =
  let o = rd64(b, 88) in
  let _z = (buf_set_byte(b, o + 0, 34) + buf_set_byte(b, o + 1, 44) + buf_set_byte(b, o + 2, 34) + buf_set_byte(b, o + 3, 108) + buf_set_byte(b, o + 4, 101) + buf_set_byte(b, o + 5, 97) + buf_set_byte(b, o + 6, 102) + buf_set_byte(b, o + 7, 95) + buf_set_byte(b, o + 8, 99) + buf_set_byte(b, o + 9, 111) + buf_set_byte(b, o + 10, 109) + buf_set_byte(b, o + 11, 109) + buf_set_byte(b, o + 12, 105) + buf_set_byte(b, o + 13, 116) + buf_set_byte(b, o + 14, 109) + buf_set_byte(b, o + 15, 101) + buf_set_byte(b, o + 16, 110) + buf_set_byte(b, o + 17, 116) + buf_set_byte(b, o + 18, 34) + buf_set_byte(b, o + 19, 58) + buf_set_byte(b, o + 20, 34)) in
  wr64(b, 88, o + 21) != 999999999 ? 0 : 0;

effect(mmap)
fn msg_solv_leaf_p3(b:int) -> int =
  let o = rd64(b, 88) in
  let _z = (buf_set_byte(b, o + 0, 34) + buf_set_byte(b, o + 1, 44) + buf_set_byte(b, o + 2, 34) + buf_set_byte(b, o + 3, 97) + buf_set_byte(b, o + 4, 109) + buf_set_byte(b, o + 5, 111) + buf_set_byte(b, o + 6, 117) + buf_set_byte(b, o + 7, 110) + buf_set_byte(b, o + 8, 116) + buf_set_byte(b, o + 9, 95) + buf_set_byte(b, o + 10, 110) + buf_set_byte(b, o + 11, 97) + buf_set_byte(b, o + 12, 110) + buf_set_byte(b, o + 13, 111) + buf_set_byte(b, o + 14, 34) + buf_set_byte(b, o + 15, 58) + buf_set_byte(b, o + 16, 34)) in
  wr64(b, 88, o + 17) != 999999999 ? 0 : 0;

effect(mmap)
fn msg_solv_node_p1(b:int) -> int =
  let o = rd64(b, 88) in
  let _z = (buf_set_byte(b, o + 0, 71) + buf_set_byte(b, o + 1, 82) + buf_set_byte(b, o + 2, 69) + buf_set_byte(b, o + 3, 69) + buf_set_byte(b, o + 4, 78) + buf_set_byte(b, o + 5, 67) + buf_set_byte(b, o + 6, 72) + buf_set_byte(b, o + 7, 65) + buf_set_byte(b, o + 8, 84) + buf_set_byte(b, o + 9, 45) + buf_set_byte(b, o + 10, 83) + buf_set_byte(b, o + 11, 79) + buf_set_byte(b, o + 12, 76) + buf_set_byte(b, o + 13, 86) + buf_set_byte(b, o + 14, 69) + buf_set_byte(b, o + 15, 78) + buf_set_byte(b, o + 16, 67) + buf_set_byte(b, o + 17, 89) + buf_set_byte(b, o + 18, 45) + buf_set_byte(b, o + 19, 76) + buf_set_byte(b, o + 20, 73) + buf_set_byte(b, o + 21, 65) + buf_set_byte(b, o + 22, 66) + buf_set_byte(b, o + 23, 73) + buf_set_byte(b, o + 24, 76) + buf_set_byte(b, o + 25, 73) + buf_set_byte(b, o + 26, 84) + buf_set_byte(b, o + 27, 89) + buf_set_byte(b, o + 28, 45) + buf_set_byte(b, o + 29, 78) + buf_set_byte(b, o + 30, 79) + buf_set_byte(b, o + 31, 68) + buf_set_byte(b, o + 32, 69) + buf_set_byte(b, o + 33, 45) + buf_set_byte(b, o + 34, 86) + buf_set_byte(b, o + 35, 49) + buf_set_byte(b, o + 36, 10) + buf_set_byte(b, o + 37, 123) + buf_set_byte(b, o + 38, 34) + buf_set_byte(b, o + 39, 108) + buf_set_byte(b, o + 40, 101) + buf_set_byte(b, o + 41, 102) + buf_set_byte(b, o + 42, 116) + buf_set_byte(b, o + 43, 95) + buf_set_byte(b, o + 44, 104) + buf_set_byte(b, o + 45, 97) + buf_set_byte(b, o + 46, 115) + buf_set_byte(b, o + 47, 104) + buf_set_byte(b, o + 48, 34) + buf_set_byte(b, o + 49, 58) + buf_set_byte(b, o + 50, 34)) in
  wr64(b, 88, o + 51) != 999999999 ? 0 : 0;

effect(mmap)
fn msg_solv_node_p2(b:int) -> int =
  let o = rd64(b, 88) in
  let _z = (buf_set_byte(b, o + 0, 34) + buf_set_byte(b, o + 1, 44) + buf_set_byte(b, o + 2, 34) + buf_set_byte(b, o + 3, 108) + buf_set_byte(b, o + 4, 101) + buf_set_byte(b, o + 5, 102) + buf_set_byte(b, o + 6, 116) + buf_set_byte(b, o + 7, 95) + buf_set_byte(b, o + 8, 115) + buf_set_byte(b, o + 9, 117) + buf_set_byte(b, o + 10, 109) + buf_set_byte(b, o + 11, 95) + buf_set_byte(b, o + 12, 110) + buf_set_byte(b, o + 13, 97) + buf_set_byte(b, o + 14, 110) + buf_set_byte(b, o + 15, 111) + buf_set_byte(b, o + 16, 34) + buf_set_byte(b, o + 17, 58) + buf_set_byte(b, o + 18, 34)) in
  wr64(b, 88, o + 19) != 999999999 ? 0 : 0;

effect(mmap)
fn msg_solv_node_p3(b:int) -> int =
  let o = rd64(b, 88) in
  let _z = (buf_set_byte(b, o + 0, 34) + buf_set_byte(b, o + 1, 44) + buf_set_byte(b, o + 2, 34) + buf_set_byte(b, o + 3, 114) + buf_set_byte(b, o + 4, 105) + buf_set_byte(b, o + 5, 103) + buf_set_byte(b, o + 6, 104) + buf_set_byte(b, o + 7, 116) + buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 104) + buf_set_byte(b, o + 10, 97) + buf_set_byte(b, o + 11, 115) + buf_set_byte(b, o + 12, 104) + buf_set_byte(b, o + 13, 34) + buf_set_byte(b, o + 14, 58) + buf_set_byte(b, o + 15, 34)) in
  wr64(b, 88, o + 16) != 999999999 ? 0 : 0;

effect(mmap)
fn msg_solv_node_p4(b:int) -> int =
  let o = rd64(b, 88) in
  let _z = (buf_set_byte(b, o + 0, 34) + buf_set_byte(b, o + 1, 44) + buf_set_byte(b, o + 2, 34) + buf_set_byte(b, o + 3, 114) + buf_set_byte(b, o + 4, 105) + buf_set_byte(b, o + 5, 103) + buf_set_byte(b, o + 6, 104) + buf_set_byte(b, o + 7, 116) + buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 115) + buf_set_byte(b, o + 10, 117) + buf_set_byte(b, o + 11, 109) + buf_set_byte(b, o + 12, 95) + buf_set_byte(b, o + 13, 110) + buf_set_byte(b, o + 14, 97) + buf_set_byte(b, o + 15, 110) + buf_set_byte(b, o + 16, 111) + buf_set_byte(b, o + 17, 34) + buf_set_byte(b, o + 18, 58) + buf_set_byte(b, o + 19, 34)) in
  wr64(b, 88, o + 20) != 999999999 ? 0 : 0;

effect(mmap)
fn msg_solv_unary_p1(b:int) -> int =
  let o = rd64(b, 88) in
  let _z = (buf_set_byte(b, o + 0, 71) + buf_set_byte(b, o + 1, 82) + buf_set_byte(b, o + 2, 69) + buf_set_byte(b, o + 3, 69) + buf_set_byte(b, o + 4, 78) + buf_set_byte(b, o + 5, 67) + buf_set_byte(b, o + 6, 72) + buf_set_byte(b, o + 7, 65) + buf_set_byte(b, o + 8, 84) + buf_set_byte(b, o + 9, 45) + buf_set_byte(b, o + 10, 83) + buf_set_byte(b, o + 11, 79) + buf_set_byte(b, o + 12, 76) + buf_set_byte(b, o + 13, 86) + buf_set_byte(b, o + 14, 69) + buf_set_byte(b, o + 15, 78) + buf_set_byte(b, o + 16, 67) + buf_set_byte(b, o + 17, 89) + buf_set_byte(b, o + 18, 45) + buf_set_byte(b, o + 19, 76) + buf_set_byte(b, o + 20, 73) + buf_set_byte(b, o + 21, 65) + buf_set_byte(b, o + 22, 66) + buf_set_byte(b, o + 23, 73) + buf_set_byte(b, o + 24, 76) + buf_set_byte(b, o + 25, 73) + buf_set_byte(b, o + 26, 84) + buf_set_byte(b, o + 27, 89) + buf_set_byte(b, o + 28, 45) + buf_set_byte(b, o + 29, 85) + buf_set_byte(b, o + 30, 78) + buf_set_byte(b, o + 31, 65) + buf_set_byte(b, o + 32, 82) + buf_set_byte(b, o + 33, 89) + buf_set_byte(b, o + 34, 45) + buf_set_byte(b, o + 35, 86) + buf_set_byte(b, o + 36, 49) + buf_set_byte(b, o + 37, 10) + buf_set_byte(b, o + 38, 123) + buf_set_byte(b, o + 39, 34) + buf_set_byte(b, o + 40, 99) + buf_set_byte(b, o + 41, 104) + buf_set_byte(b, o + 42, 105) + buf_set_byte(b, o + 43, 108) + buf_set_byte(b, o + 44, 100) + buf_set_byte(b, o + 45, 95) + buf_set_byte(b, o + 46, 104) + buf_set_byte(b, o + 47, 97) + buf_set_byte(b, o + 48, 115) + buf_set_byte(b, o + 49, 104) + buf_set_byte(b, o + 50, 34) + buf_set_byte(b, o + 51, 58) + buf_set_byte(b, o + 52, 34)) in
  wr64(b, 88, o + 53) != 999999999 ? 0 : 0;

effect(mmap)
fn msg_solv_unary_p2(b:int) -> int =
  let o = rd64(b, 88) in
  let _z = (buf_set_byte(b, o + 0, 34) + buf_set_byte(b, o + 1, 44) + buf_set_byte(b, o + 2, 34) + buf_set_byte(b, o + 3, 99) + buf_set_byte(b, o + 4, 104) + buf_set_byte(b, o + 5, 105) + buf_set_byte(b, o + 6, 108) + buf_set_byte(b, o + 7, 100) + buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 115) + buf_set_byte(b, o + 10, 117) + buf_set_byte(b, o + 11, 109) + buf_set_byte(b, o + 12, 95) + buf_set_byte(b, o + 13, 110) + buf_set_byte(b, o + 14, 97) + buf_set_byte(b, o + 15, 110) + buf_set_byte(b, o + 16, 111) + buf_set_byte(b, o + 17, 34) + buf_set_byte(b, o + 18, 58) + buf_set_byte(b, o + 19, 34)) in
  wr64(b, 88, o + 20) != 999999999 ? 0 : 0;

effect(mmap)
fn msg_solv_empty_p1(b:int) -> int =
  let o = rd64(b, 88) in
  let _z = (buf_set_byte(b, o + 0, 71) + buf_set_byte(b, o + 1, 82) + buf_set_byte(b, o + 2, 69) + buf_set_byte(b, o + 3, 69) + buf_set_byte(b, o + 4, 78) + buf_set_byte(b, o + 5, 67) + buf_set_byte(b, o + 6, 72) + buf_set_byte(b, o + 7, 65) + buf_set_byte(b, o + 8, 84) + buf_set_byte(b, o + 9, 45) + buf_set_byte(b, o + 10, 83) + buf_set_byte(b, o + 11, 79) + buf_set_byte(b, o + 12, 76) + buf_set_byte(b, o + 13, 86) + buf_set_byte(b, o + 14, 69) + buf_set_byte(b, o + 15, 78) + buf_set_byte(b, o + 16, 67) + buf_set_byte(b, o + 17, 89) + buf_set_byte(b, o + 18, 45) + buf_set_byte(b, o + 19, 76) + buf_set_byte(b, o + 20, 73) + buf_set_byte(b, o + 21, 65) + buf_set_byte(b, o + 22, 66) + buf_set_byte(b, o + 23, 73) + buf_set_byte(b, o + 24, 76) + buf_set_byte(b, o + 25, 73) + buf_set_byte(b, o + 26, 84) + buf_set_byte(b, o + 27, 89) + buf_set_byte(b, o + 28, 45) + buf_set_byte(b, o + 29, 69) + buf_set_byte(b, o + 30, 77) + buf_set_byte(b, o + 31, 80) + buf_set_byte(b, o + 32, 84) + buf_set_byte(b, o + 33, 89) + buf_set_byte(b, o + 34, 45) + buf_set_byte(b, o + 35, 86) + buf_set_byte(b, o + 36, 49) + buf_set_byte(b, o + 37, 10) + buf_set_byte(b, o + 38, 123) + buf_set_byte(b, o + 39, 34) + buf_set_byte(b, o + 40, 118) + buf_set_byte(b, o + 41, 101) + buf_set_byte(b, o + 42, 114) + buf_set_byte(b, o + 43, 115) + buf_set_byte(b, o + 44, 105) + buf_set_byte(b, o + 45, 111) + buf_set_byte(b, o + 46, 110) + buf_set_byte(b, o + 47, 34) + buf_set_byte(b, o + 48, 58) + buf_set_byte(b, o + 49, 49) + buf_set_byte(b, o + 50, 44) + buf_set_byte(b, o + 51, 34) + buf_set_byte(b, o + 52, 97) + buf_set_byte(b, o + 53, 115) + buf_set_byte(b, o + 54, 115) + buf_set_byte(b, o + 55, 101) + buf_set_byte(b, o + 56, 116) + buf_set_byte(b, o + 57, 95) + buf_set_byte(b, o + 58, 105) + buf_set_byte(b, o + 59, 100) + buf_set_byte(b, o + 60, 34) + buf_set_byte(b, o + 61, 58) + buf_set_byte(b, o + 62, 34)) in
  wr64(b, 88, o + 63) != 999999999 ? 0 : 0;

effect(mmap)
fn msg_solv_end(b:int) -> int =
  let o = rd64(b, 88) in
  let _z = (buf_set_byte(b, o + 0, 34) + buf_set_byte(b, o + 1, 125)) in
  wr64(b, 88, o + 2) != 999999999 ? 0 : 0;


// === copy argv to buffer ===
effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  buf_set_byte(b, rd64(b, 104) + i, cli_argv_byte(rd64(b, 88), i)) != 999999999 ? b : b;

effect(mmap)
fn copy_argv(b:int, idx:int, dst:int, max_len:int) -> int =
  let ln = argv_len(b, idx) in
  ln > max_len ? -1 : (
    let _z = wr64(b, 88, idx) + wr64(b, 104, dst) in
    let _b = _z != 999999999 ? iterate(copy_argv_step, ln, b) : b in
    let _n = buf_set_byte(_b, dst + ln, 0) in
    _n != 999999999 ? ln : ln
  );

// === copy mem to msg_buf (using slot 88 as cursor) ===
effect(mmap)
fn msg_copy_argv_step(b:int, i:int) -> int =
  buf_set_byte(b, rd64(b, 88) + i, cli_argv_byte(rd64(b, 112), i)) != 999999999 ? b : b;

effect(mmap)
fn msg_append_argv(b:int, idx:int) -> int =
  let ln = argv_len(b, idx) in
  let o = rd64(b, 88) in
  let _z = wr64(b, 112, idx) in
  let _b = _z != 999999999 ? iterate(msg_copy_argv_step, ln, b) : b in
  wr64(_b, 88, o + ln) != 999999999 ? 0 : 0;

// === out_buf helpers (slot 80 = len, base = 8192) ===
effect(mmap)
fn out_reset(b:int) -> int = wr64(b, 80, 0);

effect(mmap)
fn out_byte(b:int, c:int) -> int =
  let o = rd64(b, 80) in
  let _w = buf_set_byte(b, 8192 + o, c & 255) in
  _w != 999999999 ? wr64(b, 80, o + 1) : 0;

effect(mmap)
fn out_copy_step(b:int, i:int) -> int =
  buf_set_byte(b, 8192 + rd64(b, 80) + i, buf_byte(b, rd64(b, 104) + i)) != 999999999 ? b : b;

effect(mmap)
fn out_mem(b:int, src:int, ln:int) -> int =
  let o = rd64(b, 80) in
  let _z = wr64(b, 104, src) in
  let _b = _z != 999999999 ? iterate(out_copy_step, ln, b) : b in
  wr64(_b, 80, o + ln);

effect(mmap, write)
fn out_flush(b:int, fd:int) -> int =
  write_all(fd, b, 8192, rd64(b, 80));

// === u64 decimal writer into arbitrary buf (using slot 112 = start, 120 = cur, 128 = val, 136 = done) ===
effect(mmap)
fn u64_rev_step(b:int, _i:int) -> int =
  rd64(b, 136) != 0 ? b : (
    let v = rd64(b, 128) in
    let o = rd64(b, 120) in
    let d = v % 10 in
    let q = v / 10 in
    let _w = buf_set_byte(b, 1052800 + o, 48 + d) in
    let _z = wr64(b, 120, o + 1) + wr64(b, 128, q) in
    let _d = q == 0 ? wr64(b, 136, 1) : 0 in
    (_w + _z + _d) != 999999999 ? b : b
  );

effect(mmap)
fn u64_emit_step(b:int, i:int) -> int =
  let n = rd64(b, 120) in
  buf_set_byte(b, rd64(b, 112) + i, buf_byte(b, 1052800 + (n - 1 - i))) != 999999999 ? b : b;

effect(mmap)
fn out_u64(b:int, v:int) -> int =
  v == 0 ? out_byte(b, 48) : (
    let _z = wr64(b, 120, 0) + wr64(b, 128, v) + wr64(b, 136, 0) + wr64(b, 112, 8192 + rd64(b, 80)) in
    let _b1 = _z != 999999999 ? iterate(u64_rev_step, 24, b) : b in
    let n = rd64(_b1, 120) in
    let _b2 = iterate(u64_emit_step, n, _b1) in
    wr64(_b2, 80, rd64(_b2, 80) + n)
  );

effect(mmap)
fn out_i64(b:int, v:int) -> int =
  v < 0 ? (let _z = out_byte(b, 45) in _z != 999999999 ? out_u64(b, 0 - v) : 0) : out_u64(b, v);

effect(mmap, write)
fn out_pair_u64(b:int, a:int, c:int) -> int =
  let _z = out_reset(b) + out_u64(b, a) + out_byte(b, 32) + out_u64(b, c) + out_byte(b, 10) in
  _z != 999999999 ? out_flush(b, 1) : 0;

// === u128 decimal helpers (using exact 128-bit lo/hi in slots 152/160) ===
// Unsigned add (a_lo, a_hi) + (b_lo, b_hi) -> writes (152, 160)
effect(mmap)
fn u128_add(b:int, alo:int, ahi:int, blo:int, bhi:int) -> int =
  let lo = alo + blo in
  let c = u64_lt(lo, alo) in
  let hi = ahi + bhi + c in
  wr64(b, 152, lo) + wr64(b, 160, hi);

// Unsigned sub (a_lo, a_hi) - (b_lo, b_hi) -> writes (152, 160)
effect(mmap)
fn u128_sub(b:int, alo:int, ahi:int, blo:int, bhi:int) -> int =
  let bor = u64_lt(alo, blo) in
  let lo = alo - blo in
  let hi = ahi - bhi - bor in
  wr64(b, 152, lo) + wr64(b, 160, hi);

// Unsigned compare a > b (returns 1/0)
fn u128_gt(alo:int, ahi:int, blo:int, bhi:int) -> int =
  ahi != bhi ? (u64_lt(bhi, ahi)) : (u64_lt(blo, alo));

// Unsigned multiply u64 * u64 -> (152=lo, 160=hi) via 32-bit halves
effect(mmap)
fn u64_mul_u128(b:int, x:int, y:int) -> int =
  let x0 = x & 4294967295 in
  let x1 = (x >> 32) & 4294967295 in
  let y0 = y & 4294967295 in
  let y1 = (y >> 32) & 4294967295 in
  let p00 = x0 * y0 in
  let p01 = x0 * y1 in
  let p10 = x1 * y0 in
  let p11 = x1 * y1 in
  let mid1 = ((p00 >> 32) & 4294967295) + (p01 & 4294967295) + (p10 & 4294967295) in
  let lo = (p00 & 4294967295) | ((mid1 & 4294967295) << 32) in
  let hi = p11 + ((p01 >> 32) & 4294967295) + ((p10 >> 32) & 4294967295) + ((mid1 >> 32) & 4294967295) in
  wr64(b, 152, lo) + wr64(b, 160, hi);

// Unsigned multiply u128(alo, ahi) * u64(y) -> (152=lo, 160=hi) (assuming no >128b overflow)
effect(mmap)
fn u128_mul_u64(b:int, alo:int, ahi:int, y:int) -> int =
  let _z = u64_mul_u128(b, alo, y) in
  let lo = _z != 999999999 ? rd64(b, 152) : 0 in
  let hi = _z != 999999999 ? (rd64(b, 160) + (ahi * y)) : 0 in
  wr64(b, 152, lo) + wr64(b, 160, hi);

// Unsigned divmod u128(n_lo, n_hi) / d(u64, >0) via 128-bit restoring shift-sub
// Uses slots: 152=q_lo, 160=q_hi, 168=rem, 176=n_lo, 184=n_hi, 192=d
effect(mmap)
fn u128_div_step(b:int, i:int) -> int =
  let idx = 127 - i in
  let nlo = rd64(b, 176) in
  let nhi = rd64(b, 184) in
  let d = rd64(b, 192) in
  let bit = idx >= 64 ? ((nhi >> (idx - 64)) & 1) : ((nlo >> idx) & 1) in
  let r = rd64(b, 168) in
  let r_ov = (r >> 63) & 1 in
  let r2 = ((r << 1) | bit) in
  let ge = (r_ov != 0 || u64_lt(r2, d) == 0) ? 1 : 0 in
  let r3 = ge != 0 ? (r2 - d) : r2 in
  let _wr = wr64(b, 168, r3) in
  let _wq = ge != 0 ? (
    idx >= 64 ? wr64(b, 160, rd64(b, 160) | (1 << (idx - 64)))
              : wr64(b, 152, rd64(b, 152) | (1 << idx))
  ) : 0 in
  (_wr + _wq) != 999999999 ? b : b;

effect(mmap)
fn u128_divmod_u64(b:int, nlo:int, nhi:int, d:int) -> int =
  let _z = wr64(b, 152, 0) + wr64(b, 160, 0) + wr64(b, 168, 0) + wr64(b, 176, nlo) + wr64(b, 184, nhi) + wr64(b, 192, d) in
  let _b = _z != 999999999 ? iterate(u128_div_step, 128, b) : b in
  _b != 0 ? 0 : 0;

// Parse decimal u128 from argv[idx] -> (152=lo, 160=hi), returns 1 on success else 0
// Slots: 200=ok, 208=idx, 216=len, 152=lo, 160=hi
effect(mmap)
fn parse_u128_step(b:int, i:int) -> int =
  rd64(b, 200) == 0 ? b : (
    let c = cli_argv_byte(rd64(b, 208), i) in
    (c < 48 || c > 57) ? (wr64(b, 200, 0) != 999999999 ? b : b) : (
      let d = c - 48 in
      let _m = u128_mul_u64(b, rd64(b, 152), rd64(b, 160), 10) in
      let _a = _m != 999999999 ? u128_add(b, rd64(b, 152), rd64(b, 160), d, 0) : 0 in
      _a != 999999999 ? b : b
    )
  );

effect(mmap)
fn parse_u128_argv(b:int, idx:int) -> int =
  let ln = argv_len(b, idx) in
  ln <= 0 ? 0 : (
    let _z = wr64(b, 152, 0) + wr64(b, 160, 0) + wr64(b, 200, 1) + wr64(b, 208, idx) in
    let _b = _z != 999999999 ? iterate(parse_u128_step, ln, b) : b in
    rd64(_b, 200)
  );

// Format u128(lo, hi) as decimal into buf at slot 112 (len written to 120)
effect(mmap)
fn u128_rev_step(b:int, _i:int) -> int =
  rd64(b, 136) != 0 ? b : (
    let lo = rd64(b, 200) in
    let hi = rd64(b, 208) in
    let _d = u128_divmod_u64(b, lo, hi, 10) in
    let qlo = rd64(b, 152) in
    let qhi = rd64(b, 160) in
    let rem = rd64(b, 168) in
    let o = rd64(b, 120) in
    let _w = buf_set_byte(b, 1052800 + o, 48 + rem) in
    let _z = wr64(b, 120, o + 1) + wr64(b, 200, qlo) + wr64(b, 208, qhi) in
    let _dn = (qlo == 0 && qhi == 0) ? wr64(b, 136, 1) : 0 in
    (_d + _w + _z + _dn) != 999999999 ? b : b
  );

effect(mmap)
fn out_u128(b:int, lo:int, hi:int) -> int =
  (lo == 0 && hi == 0) ? out_byte(b, 48) : (
    let _z = wr64(b, 120, 0) + wr64(b, 136, 0) + wr64(b, 200, lo) + wr64(b, 208, hi) + wr64(b, 112, 8192 + rd64(b, 80)) in
    let _b1 = _z != 999999999 ? iterate(u128_rev_step, 40, b) : b in
    let n = rd64(_b1, 120) in
    let _b2 = iterate(u64_emit_step, n, _b1) in
    wr64(_b2, 80, rd64(_b2, 80) + n)
  );

effect(mmap)
fn msg_append_u128(b:int, lo:int, hi:int) -> int =
  (lo == 0 && hi == 0) ? (
    let o = rd64(b, 88) in
    let _w = buf_set_byte(b, o, 48) in
    _w != 999999999 ? wr64(b, 88, o + 1) : 0
  ) : (
    let _z = wr64(b, 120, 0) + wr64(b, 136, 0) + wr64(b, 200, lo) + wr64(b, 208, hi) + wr64(b, 112, rd64(b, 88)) in
    let _b1 = _z != 999999999 ? iterate(u128_rev_step, 40, b) : b in
    let n = rd64(_b1, 120) in
    let _b2 = iterate(u64_emit_step, n, _b1) in
    wr64(_b2, 88, rd64(_b2, 88) + n)
  );

// === parse_u64 / parse_i64 from argv[idx] (result in slot 216, returns 1/0) ===
effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  rd64(b, 200) == 0 ? b : (
    let c = cli_argv_byte(rd64(b, 208), i) in
    (c < 48 || c > 57) ? (wr64(b, 200, 0) != 999999999 ? b : b) : (
      let acc = rd64(b, 216) in
      let nv = acc * 10 + (c - 48) in
      wr64(b, 216, nv) != 999999999 ? b : b
    )
  );

effect(mmap)
fn parse_u64_argv(b:int, idx:int) -> int =
  let ln = argv_len(b, idx) in
  ln <= 0 ? 0 : (
    let _z = wr64(b, 200, 1) + wr64(b, 208, idx) + wr64(b, 216, 0) in
    let _b = _z != 999999999 ? iterate(parse_u64_step, ln, b) : b in
    rd64(_b, 200)
  );

effect(mmap)
fn parse_i64_step(b:int, i:int) -> int =
  rd64(b, 200) == 0 ? b : (
    let c = cli_argv_byte(rd64(b, 208), rd64(b, 224) + i) in
    (c < 48 || c > 57) ? (wr64(b, 200, 0) != 999999999 ? b : b) : (
      wr64(b, 216, rd64(b, 216) * 10 + (c - 48)) != 999999999 ? b : b
    )
  );

effect(mmap)
fn parse_i64_argv(b:int, idx:int) -> int =
  let ln = argv_len(b, idx) in
  ln <= 0 ? 0 : (
    let neg = cli_argv_byte(idx, 0) == 45 ? 1 : 0 in
    let start = neg in
    let dlen = ln - start in
    dlen <= 0 ? 0 : (
      let _z = wr64(b, 200, 1) + wr64(b, 208, idx) + wr64(b, 224, start) + wr64(b, 216, 0) in
      let _b = _z != 999999999 ? iterate(parse_i64_step, dlen, b) : b in
      rd64(_b, 200) == 0 ? 0 : (
        neg != 0 ? (wr64(_b, 216, 0 - rd64(_b, 216)) != 999999999 ? 1 : 1) : 1
      )
    )
  );

// === is_hex64_lower(argv[idx]) ===
effect(mmap)
fn hex64_chk_step(b:int, i:int) -> int =
  is_lower_hex(cli_argv_byte(rd64(b, 208), i)) == 0 ? (wr64(b, 200, 0) != 999999999 ? b : b) : b;

effect(mmap)
fn is_hex64_lower_argv(b:int, idx:int) -> int =
  argv_len(b, idx) != 64 ? 0 : (
    let _z = wr64(b, 200, 1) + wr64(b, 208, idx) in
    let _b = _z != 999999999 ? iterate(hex64_chk_step, 64, b) : b in
    rd64(_b, 200)
  );

// === SHA-256 (exact match to greenchat_io_runtime.gs) ===
effect(mmap)
fn sha256_init_k(b:int) -> int =
  (wr32le(b, 1024 + 0, 1116352408) + wr32le(b, 1024 + 4, 1899447441) + wr32le(b, 1024 + 8, 3049323471) + wr32le(b, 1024 + 12, 3921009573) + wr32le(b, 1024 + 16, 961987163) + wr32le(b, 1024 + 20, 1508970993) + wr32le(b, 1024 + 24, 2453635748) + wr32le(b, 1024 + 28, 2870763221) + wr32le(b, 1024 + 32, 3624381080) + wr32le(b, 1024 + 36, 310598401) + wr32le(b, 1024 + 40, 607225278) + wr32le(b, 1024 + 44, 1426881987) + wr32le(b, 1024 + 48, 1925078388) + wr32le(b, 1024 + 52, 2162078206) + wr32le(b, 1024 + 56, 2614888103) + wr32le(b, 1024 + 60, 3248222580) + wr32le(b, 1024 + 64, 3835390401) + wr32le(b, 1024 + 68, 4022224774) + wr32le(b, 1024 + 72, 264347078) + wr32le(b, 1024 + 76, 604807628) + wr32le(b, 1024 + 80, 770255983) + wr32le(b, 1024 + 84, 1249150122) + wr32le(b, 1024 + 88, 1555081692) + wr32le(b, 1024 + 92, 1996064986) + wr32le(b, 1024 + 96, 2554220882) + wr32le(b, 1024 + 100, 2821834349) + wr32le(b, 1024 + 104, 2952996808) + wr32le(b, 1024 + 108, 3210313671) + wr32le(b, 1024 + 112, 3336571891) + wr32le(b, 1024 + 116, 3584528711) + wr32le(b, 1024 + 120, 113926993) + wr32le(b, 1024 + 124, 338241895) + wr32le(b, 1024 + 128, 666307205) + wr32le(b, 1024 + 132, 773529912) + wr32le(b, 1024 + 136, 1294757372) + wr32le(b, 1024 + 140, 1396182291) + wr32le(b, 1024 + 144, 1695183700) + wr32le(b, 1024 + 148, 1986661051) + wr32le(b, 1024 + 152, 2177026350) + wr32le(b, 1024 + 156, 2456956037) + wr32le(b, 1024 + 160, 2730485921) + wr32le(b, 1024 + 164, 2820302411) + wr32le(b, 1024 + 168, 3259730800) + wr32le(b, 1024 + 172, 3345764771) + wr32le(b, 1024 + 176, 3516065817) + wr32le(b, 1024 + 180, 3600352804) + wr32le(b, 1024 + 184, 4094571909) + wr32le(b, 1024 + 188, 275423344) + wr32le(b, 1024 + 192, 430227734) + wr32le(b, 1024 + 196, 506948616) + wr32le(b, 1024 + 200, 659060556) + wr32le(b, 1024 + 204, 883997877) + wr32le(b, 1024 + 208, 958139571) + wr32le(b, 1024 + 212, 1322822218) + wr32le(b, 1024 + 216, 1537002063) + wr32le(b, 1024 + 220, 1747873779) + wr32le(b, 1024 + 224, 1955562222) + wr32le(b, 1024 + 228, 2024104815) + wr32le(b, 1024 + 232, 2227730452) + wr32le(b, 1024 + 236, 2361852424) + wr32le(b, 1024 + 240, 2428436474) + wr32le(b, 1024 + 244, 2756734187) + wr32le(b, 1024 + 248, 3204031479) + wr32le(b, 1024 + 252, 3329325298)) != 999999999 ? 0 : 0;

effect(mmap)
fn sha256_init_h(b:int) -> int =
  (wr32le(b, 768 + 0, 1779033703) + wr32le(b, 768 + 4, 3144134277) + wr32le(b, 768 + 8, 1013904242) + wr32le(b, 768 + 12, 2773480762) + wr32le(b, 768 + 16, 1359893119) + wr32le(b, 768 + 20, 2600822924) + wr32le(b, 768 + 24, 528734635) + wr32le(b, 768 + 28, 1541459225)) != 999999999 ? 0 : 0;

effect(mmap)
fn sha_w_load(b:int, i:int) -> int =
  let v = rd32be(b, rd64(b, 56) + i * 4) in
  wr32le(b, 1280 + i * 4, v) != 999999999 ? b : b;

effect(mmap)
fn sha_w_exp(b:int, i:int) -> int =
  let idx = i + 16 in
  let w15 = rd32le(b, 1280 + (idx - 15) * 4) in
  let w2 = rd32le(b, 1280 + (idx - 2) * 4) in
  let s0 = (rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let wv = (rd32le(b, 1280 + (idx - 16) * 4) + s0 + rd32le(b, 1280 + (idx - 7) * 4) + s1) & 4294967295 in
  wr32le(b, 1280 + idx * 4, wv) != 999999999 ? b : b;

effect(mmap)
fn sha_copy_h(b:int, i:int) -> int =
  wr32le(b, 800 + i * 4, rd32le(b, 768 + i * 4)) != 999999999 ? b : b;

effect(mmap)
fn sha_round(b:int, _i:int) -> int =
  let a = rd32le(b, 800) in let bv = rd32le(b, 804) in
  let c = rd32le(b, 808) in let d = rd32le(b, 812) in
  let e = rd32le(b, 816) in let f = rd32le(b, 820) in
  let g = rd32le(b, 824) in let h = rd32le(b, 828) in
  let S1 = (rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) & 4294967295 in
  let ch = ((e & f) ^ (((e ^ 4294967295) & 4294967295) & g)) & 4294967295 in
  let t1 = (h + S1 + ch + rd32le(b, 1024 + _i * 4) + rd32le(b, 1280 + _i * 4)) & 4294967295 in
  let S0 = (rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) & 4294967295 in
  let maj = ((a & bv) ^ (a & c) ^ (bv & c)) & 4294967295 in
  let t2 = (S0 + maj) & 4294967295 in
  let z = wr32le(b, 828, g) + wr32le(b, 824, f) + wr32le(b, 820, e)
        + wr32le(b, 816, (d + t1) & 4294967295) + wr32le(b, 812, c)
        + wr32le(b, 808, bv) + wr32le(b, 804, a) + wr32le(b, 800, (t1 + t2) & 4294967295) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_add_h(b:int, i:int) -> int =
  wr32le(b, 768 + i * 4, (rd32le(b, 768 + i * 4) + rd32le(b, 800 + i * 4)) & 4294967295) != 999999999 ? b : b;

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let z = wr64(b, 56, blk_off) in
  let b1 = z != 999999999 ? iterate(sha_w_load, 16, b) : b in
  let b2 = iterate(sha_w_exp, 48, b1) in
  let b3 = iterate(sha_copy_h, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(sha_add_h, 8, b4);

effect(mmap)
fn sha_blk_zero_step(b:int, i:int) -> int =
  buf_set_byte(b, 1052928 + i, 0) != 999999999 ? b : b;

effect(mmap)
fn sha_blk_copy_step(b:int, i:int) -> int =
  let base = rd64(b, 64) + rd64(b, 16) in
  buf_set_byte(b, 1052928 + i, buf_byte(b, base + i)) != 999999999 ? b : b;

effect(mmap)
fn sha_full_blk_step(b:int, i:int) -> int =
  sha_compress(b, rd64(b, 64) + i * 64);

effect(mmap)
fn sha_emit_dig_step(b:int, i:int) -> int =
  let w = rd32le(b, 768 + i * 4) in
  let _z = wr32be(b, 1536 + i * 4, w) in
  _z != 999999999 ? b : b;

effect(mmap)
fn sha_emit_hex_step(b:int, i:int) -> int =
  let by = buf_byte(b, 1536 + i) in
  let _z = buf_set_byte(b, 1600 + i * 2, hex_ch((by >> 4) & 15))
         + buf_set_byte(b, 1600 + i * 2 + 1, hex_ch(by & 15)) in
  _z != 999999999 ? b : b;

effect(mmap)
fn sha256_compute(b:int, src:int, ln:int) -> int =
  let _i = sha256_init_k(b) + sha256_init_h(b) + wr64(b, 64, src) in
  let nfull = ln / 64 in
  let rem = ln % 64 in
  let _b1 = _i != 999999999 ? iterate(sha_full_blk_step, nfull, b) : b in
  let _z1 = wr64(_b1, 16, nfull * 64) in
  let _b2 = _z1 != 999999999 ? iterate(sha_blk_zero_step, 128, _b1) : _b1 in
  let _b3 = iterate(sha_blk_copy_step, rem, _b2) in
  let _p1 = buf_set_byte(_b3, 1052928 + rem, 128) in
  let tail_len = rem < 56 ? 64 : 128 in
  let bits = ln * 8 in
  let _bl = buf_set_byte(_b3, 1052928 + tail_len - 8, (bits >> 56) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 7, (bits >> 48) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 6, (bits >> 40) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 5, (bits >> 32) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 4, (bits >> 24) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 3, (bits >> 16) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 2, (bits >> 8) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 1, bits & 255) in
  let _b4 = (_p1 + _bl) != 999999999 ? sha_compress(_b3, 1052928) : _b3 in
  let _b5 = tail_len == 128 ? sha_compress(_b4, 1052928 + 64) : _b4 in
  let _b6 = iterate(sha_emit_dig_step, 8, _b5) in
  let _b7 = iterate(sha_emit_hex_step, 32, _b6) in
  buf_set_byte(_b7, 1600 + 64, 0) != 999999999 ? 0 : 0;

// === SHA-1 (RFC 3174, supports up to 256B messages for HMAC-SHA1) ===
effect(mmap)
fn sha1_init_h(b:int) -> int =
  (wr32le(b, 1792 + 0, 1732584193) + wr32le(b, 1792 + 4, 4023233417) + wr32le(b, 1792 + 8, 2562383102) + wr32le(b, 1792 + 12, 271733878) + wr32le(b, 1792 + 16, 3285377520)) != 999999999 ? 0 : 0;

effect(mmap)
fn sha1_w_load(b:int, i:int) -> int =
  wr32le(b, 1856 + i * 4, rd32be(b, rd64(b, 56) + i * 4)) != 999999999 ? b : b;

effect(mmap)
fn sha1_w_exp(b:int, i:int) -> int =
  let idx = i + 16 in
  let v = rd32le(b, 1856 + (idx - 3) * 4) ^ rd32le(b, 1856 + (idx - 8) * 4) ^ rd32le(b, 1856 + (idx - 14) * 4) ^ rd32le(b, 1856 + (idx - 16) * 4) in
  wr32le(b, 1856 + idx * 4, rotl32(v, 1)) != 999999999 ? b : b;

effect(mmap)
fn sha1_copy_h(b:int, i:int) -> int =
  wr32le(b, 1824 + i * 4, rd32le(b, 1792 + i * 4)) != 999999999 ? b : b;

effect(mmap)
fn sha1_round(b:int, i:int) -> int =
  let a = rd32le(b, 1824) in let bv = rd32le(b, 1828) in
  let c = rd32le(b, 1832) in let d = rd32le(b, 1836) in let e = rd32le(b, 1840) in
  let f = i < 20 ? ((bv & c) | (((bv ^ 4294967295) & 4294967295) & d))
        : (i < 40 ? (bv ^ c ^ d)
        : (i < 60 ? ((bv & c) | (bv & d) | (c & d))
        : (bv ^ c ^ d))) in
  let k = i < 20 ? 1518500249
        : (i < 40 ? 1859775393
        : (i < 60 ? 2400959708
        : 3395469782)) in
  let tmp = (rotl32(a, 5) + (f & 4294967295) + e + k + rd32le(b, 1856 + i * 4)) & 4294967295 in
  let _z = wr32le(b, 1840, d) + wr32le(b, 1836, c) + wr32le(b, 1832, rotl32(bv, 30)) + wr32le(b, 1828, a) + wr32le(b, 1824, tmp) in
  _z != 999999999 ? b : b;

effect(mmap)
fn sha1_add_h(b:int, i:int) -> int =
  wr32le(b, 1792 + i * 4, (rd32le(b, 1792 + i * 4) + rd32le(b, 1824 + i * 4)) & 4294967295) != 999999999 ? b : b;

effect(mmap)
fn sha1_compress(b:int, blk_off:int) -> int =
  let _z = wr64(b, 56, blk_off) in
  let _b1 = _z != 999999999 ? iterate(sha1_w_load, 16, b) : b in
  let _b2 = iterate(sha1_w_exp, 64, _b1) in
  let _b3 = iterate(sha1_copy_h, 5, _b2) in
  let _b4 = iterate(sha1_round, 80, _b3) in
  iterate(sha1_add_h, 5, _b4);

effect(mmap)
fn sha1_full_blk_step(b:int, i:int) -> int =
  sha1_compress(b, rd64(b, 64) + i * 64);

effect(mmap)
fn sha1_emit_dig_step(b:int, i:int) -> int =
  wr32be(b, 2240 + i * 4, rd32le(b, 1792 + i * 4)) != 999999999 ? b : b;

effect(mmap)
fn sha1_compute(b:int, src:int, ln:int) -> int =
  let _i = sha1_init_h(b) + wr64(b, 64, src) in
  let nfull = ln / 64 in
  let rem = ln % 64 in
  let _b1 = _i != 999999999 ? iterate(sha1_full_blk_step, nfull, b) : b in
  let _z1 = wr64(_b1, 16, nfull * 64) in
  let _b2 = _z1 != 999999999 ? iterate(sha_blk_zero_step, 128, _b1) : _b1 in
  let _b3 = iterate(sha_blk_copy_step, rem, _b2) in
  let _p1 = buf_set_byte(_b3, 1052928 + rem, 128) in
  let tail_len = rem < 56 ? 64 : 128 in
  let bits = ln * 8 in
  let _bl = buf_set_byte(_b3, 1052928 + tail_len - 8, (bits >> 56) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 7, (bits >> 48) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 6, (bits >> 40) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 5, (bits >> 32) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 4, (bits >> 24) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 3, (bits >> 16) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 2, (bits >> 8) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 1, bits & 255) in
  let _b4 = (_p1 + _bl) != 999999999 ? sha1_compress(_b3, 1052928) : _b3 in
  let _b5 = tail_len == 128 ? sha1_compress(_b4, 1052928 + 64) : _b4 in
  let _b6 = iterate(sha1_emit_dig_step, 5, _b5) in
  _b6 != 0 ? 0 : 0;

// === HOTP-6(key at 2304 len klen, counter) -> writes 6 ASCII digits at 1052672 ===
effect(mmap)
fn hmac_zero_k_step(b:int, i:int) -> int =
  buf_set_byte(b, 2368 + i, 0) + buf_set_byte(b, 2432 + i, 0) != 999999999 ? b : b;

effect(mmap)
fn hmac_copy_k_step(b:int, i:int) -> int =
  let kv = buf_byte(b, rd64(b, 104) + i) in
  buf_set_byte(b, 2368 + i, kv) + buf_set_byte(b, 2432 + i, kv) != 999999999 ? b : b;

effect(mmap)
fn hmac_xor_pad_step(b:int, i:int) -> int =
  let ip = buf_byte(b, 2368 + i) ^ 54 in
  let op = buf_byte(b, 2432 + i) ^ 92 in
  buf_set_byte(b, 2496 + i, ip) + buf_set_byte(b, 2432 + i, op) != 999999999 ? b : b;

effect(mmap)
fn hmac_copy_inner_dig_step(b:int, i:int) -> int =
  buf_set_byte(b, 2432 + 64 + i, buf_byte(b, 2240 + i)) != 999999999 ? b : b;

effect(mmap)
fn hotp_6(b:int, k_off:int, klen:int, counter:int) -> int =
  let _b0 = iterate(hmac_zero_k_step, 64, b) in
  let _bk = klen > 64 ? (
    let _sh = sha1_compute(_b0, k_off, klen) in
    let _z = wr64(_b0, 104, 2240) in
    (_sh + _z) != 999999999 ? iterate(hmac_copy_k_step, 20, _b0) : _b0
  ) : (
    let _z = wr64(_b0, 104, k_off) in
    _z != 999999999 ? iterate(hmac_copy_k_step, klen, _b0) : _b0
  ) in
  let _bx = iterate(hmac_xor_pad_step, 64, _bk) in
  // append 8-byte big-endian counter at 2496+64
  let _wc = buf_set_byte(_bx, 2496 + 64, (counter >> 56) & 255)
          + buf_set_byte(_bx, 2496 + 65, (counter >> 48) & 255)
          + buf_set_byte(_bx, 2496 + 66, (counter >> 40) & 255)
          + buf_set_byte(_bx, 2496 + 67, (counter >> 32) & 255)
          + buf_set_byte(_bx, 2496 + 68, (counter >> 24) & 255)
          + buf_set_byte(_bx, 2496 + 69, (counter >> 16) & 255)
          + buf_set_byte(_bx, 2496 + 70, (counter >> 8) & 255)
          + buf_set_byte(_bx, 2496 + 71, counter & 255) in
  let _h1 = _wc != 999999999 ? sha1_compute(_bx, 2496, 72) : 0 in
  let _bo = _h1 != 999999999 ? iterate(hmac_copy_inner_dig_step, 20, _bx) : _bx in
  // opad(64) || inner_dig(20) sits contiguously at 2432..2515 (Wait: 2432+64=2496!)
  let _h2 = sha1_compute(_bo, 2432, 84) in
  let off = buf_byte(_bo, 2240 + 19) & 15 in
  let bin = ((buf_byte(_bo, 2240 + off) & 127) << 24)
          | (buf_byte(_bo, 2240 + off + 1) << 16)
          | (buf_byte(_bo, 2240 + off + 2) << 8)
          | buf_byte(_bo, 2240 + off + 3) in
  let code = bin % 1000000 in
  let _wd = buf_set_byte(_bo, 1052672 + 5, 48 + (code % 10))
          + buf_set_byte(_bo, 1052672 + 4, 48 + ((code / 10) % 10))
          + buf_set_byte(_bo, 1052672 + 3, 48 + ((code / 100) % 10))
          + buf_set_byte(_bo, 1052672 + 2, 48 + ((code / 1000) % 10))
          + buf_set_byte(_bo, 1052672 + 1, 48 + ((code / 10000) % 10))
          + buf_set_byte(_bo, 1052672 + 0, 48 + ((code / 100000) % 10))
          + buf_set_byte(_bo, 1052672 + 6, 0) in
  (_h2 + _wd) != 999999999 ? 0 : 0;

// === Base32 decode argv[idx] -> 2688, length in slot 192 (returns 1/0) ===
fn b32_val(c:int) -> int =
  let u = to_upper_ascii(c) in
  (u >= 65 && u <= 90) ? (u - 65) : ((u >= 50 && u <= 55) ? (u - 24) : -1);

effect(mmap)
fn b32_step(b:int, i:int) -> int =
  rd64(b, 200) == 0 ? b : (
    let c = cli_argv_byte(rd64(b, 208), i) in
    (c == 61 || is_ws(c) != 0) ? b : (
      let v = b32_val(c) in
      v < 0 ? (wr64(b, 200, 0) != 999999999 ? b : b) : (
        let bufv = ((rd64(b, 216) << 5) | v) in
        let bits = rd64(b, 224) + 5 in
        bits >= 8 ? (
          let nbits = bits - 8 in
          let outn = rd64(b, 192) in
          outn >= 128 ? (wr64(b, 200, 0) != 999999999 ? b : b) : (
            let _w = buf_set_byte(b, 2688 + outn, (bufv >> nbits) & 255) in
            let _z = wr64(b, 192, outn + 1) + wr64(b, 216, bufv & ((1 << nbits) - 1)) + wr64(b, 224, nbits) in
            (_w + _z) != 999999999 ? b : b
          )
        ) : (
          (wr64(b, 216, bufv) + wr64(b, 224, bits)) != 999999999 ? b : b
        )
      )
    )
  );

effect(mmap)
fn base32_decode_argv(b:int, idx:int) -> int =
  let ln = argv_len(b, idx) in
  let _z = wr64(b, 200, 1) + wr64(b, 208, idx) + wr64(b, 216, 0) + wr64(b, 224, 0) + wr64(b, 192, 0) in
  let _b = _z != 999999999 ? iterate(b32_step, ln, b) : b in
  (rd64(_b, 200) != 0 && rd64(_b, 192) > 0) ? 1 : 0;

// === leading_zero_bits on 32-byte digest at off ===
effect(mmap)
fn lzb_bit_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let by = buf_byte(b, rd64(b, 104) + (i / 8)) in
    let sh = 7 - (i % 8) in
    ((by >> sh) & 1) != 0 ? (wr64(b, 24, 1) != 999999999 ? b : b)
                           : (wr64(b, 32, rd64(b, 32) + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn leading_zero_bits(b:int, off:int) -> int =
  let _z = wr64(b, 24, 0) + wr64(b, 32, 0) + wr64(b, 104, off) in
  let _b = _z != 999999999 ? iterate(lzb_bit_step, 256, b) : b in
  rd64(_b, 32);

// === IPv4 parser & forbidden classifier (reads from buf off, len ln; writes u32 to slot 104) ===
effect(mmap)
fn parse_v4_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 32) + i) in
    c == 46 ? (
      let digits = rd64(b, 128) in
      let oct = rd64(b, 120) in
      let part = rd64(b, 136) in
      (digits == 0 || oct >= 3 || part > 255) ? ((wr64(b, 24, 1) + wr64(b, 200, 0)) != 999999999 ? b : b) : (
        let _z = wr64(b, 104, (rd64(b, 104) << 8) | part) + wr64(b, 120, oct + 1) + wr64(b, 128, 0) + wr64(b, 136, 0) in
        _z != 999999999 ? b : b
      )
    ) : (
      (c < 48 || c > 57) ? ((wr64(b, 24, 1) + wr64(b, 200, 0)) != 999999999 ? b : b) : (
        let digits = rd64(b, 128) + 1 in
        let part = rd64(b, 136) * 10 + (c - 48) in
        (digits > 3 || part > 255) ? ((wr64(b, 24, 1) + wr64(b, 200, 0)) != 999999999 ? b : b) : (
          (wr64(b, 128, digits) + wr64(b, 136, part)) != 999999999 ? b : b
        )
      )
    )
  );

effect(mmap)
fn parse_ipv4_mem(b:int, off:int, ln:int) -> int =
  ln <= 0 ? 0 : (
    let _z = wr64(b, 24, 0) + wr64(b, 32, off) + wr64(b, 104, 0) + wr64(b, 120, 0) + wr64(b, 128, 0) + wr64(b, 136, 0) + wr64(b, 200, 1) in
    let _b = _z != 999999999 ? iterate(parse_v4_step, ln, b) : b in
    (rd64(_b, 200) != 0 && rd64(_b, 120) == 3 && rd64(_b, 128) > 0 && rd64(_b, 136) <= 255) ? (
      let _f = wr64(_b, 104, ((rd64(_b, 104) << 8) | rd64(_b, 136)) & 4294967295) in
      _f != 999999999 ? 1 : 1
    ) : 0
  );

fn v4_cidr(n:int, base:int, bits:int) -> int =
  let mask = bits == 0 ? 0 : ((4294967295 << (32 - bits)) & 4294967295) in
  ((n & mask) == (base & mask)) ? 1 : 0;

fn is_forbidden_v4(n:int) -> int =
  let c0 = v4_cidr(n, 0, 8) in
  let c1 = v4_cidr(n, 167772160, 8) in
  let c2 = v4_cidr(n, 1681915904, 10) in
  let c3 = v4_cidr(n, 2130706432, 8) in
  let c4 = v4_cidr(n, 2851995648, 16) in
  let c5 = v4_cidr(n, 2886729728, 12) in
  let c6 = v4_cidr(n, 3221225472, 24) in
  let c7 = v4_cidr(n, 3221225984, 24) in
  let c8 = v4_cidr(n, 3232235520, 16) in
  let c9 = v4_cidr(n, 3323068416, 15) in
  let c10 = v4_cidr(n, 3325256704, 24) in
  let c11 = v4_cidr(n, 3405803776, 24) in
  let c12 = v4_cidr(n, 3758096384, 4) in
  let c13 = v4_cidr(n, 4026531840, 4) in
  (c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13) != 0 ? 1 : 0;

// === IPv6 parser & forbidden classifier ===
// Slots: 2816=head(16B), 2848=tail(16B), 2880=out(16B)
effect(mmap)
fn v6_find_dc_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let ln = rd64(b, 120) in
    i + 1 >= ln ? (wr64(b, 24, 1) != 999999999 ? b : b) : (
      let off = rd64(b, 32) in
      (buf_byte(b, off + i) == 58 && buf_byte(b, off + i + 1) == 58) ? (
        rd64(b, 128) >= 0 ? ((wr64(b, 24, 1) + wr64(b, 200, 0)) != 999999999 ? b : b)
                           : (wr64(b, 128, i) != 999999999 ? b : b)
      ) : b
    )
  );

// Parse IPv6 group list from (src_off, src_len) into dst_off; count in slot 192; ok in 200
effect(mmap)
fn v6_grp_end_step(b:int, _i:int) -> int =
  rd64(b, 40) != 0 ? b : (
    let end = rd64(b, 48) in
    let ln = rd64(b, 144) in
    (end >= ln || buf_byte(b, rd64(b, 136) + end) == 58) ? (wr64(b, 40, 1) != 999999999 ? b : b)
                                                           : (wr64(b, 48, end + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn v6_grp_hasdot_step(b:int, i:int) -> int =
  buf_byte(b, rd64(b, 136) + rd64(b, 152) + i) == 46 ? (wr64(b, 160, 1) != 999999999 ? b : b) : b;

effect(mmap)
fn v6_grp_hex_step(b:int, i:int) -> int =
  rd64(b, 200) == 0 ? b : (
    let hv = hex_val(buf_byte(b, rd64(b, 136) + rd64(b, 152) + i)) in
    hv < 0 ? (wr64(b, 200, 0) != 999999999 ? b : b)
           : (wr64(b, 168, (rd64(b, 168) << 4) | hv) != 999999999 ? b : b)
  );

effect(mmap)
fn v6_groups_step(b:int, _i:int) -> int =
  (rd64(b, 24) != 0 || rd64(b, 200) == 0) ? b : (
    let pos = rd64(b, 152) in
    let ln = rd64(b, 144) in
    pos >= ln ? (wr64(b, 24, 1) != 999999999 ? b : b) : (
      let _z0 = wr64(b, 40, 0) + wr64(b, 48, pos) in
      let _b1 = _z0 != 999999999 ? iterate(v6_grp_end_step, ln + 1, b) : b in
      let end = rd64(_b1, 48) in
      let glen = end - pos in
      glen == 0 ? (wr64(_b1, 200, 0) != 999999999 ? _b1 : _b1) : (
        let _z1 = wr64(_b1, 160, 0) in
        let _b2 = _z1 != 999999999 ? iterate(v6_grp_hasdot_step, glen, _b1) : _b1 in
        let has_dot = rd64(_b2, 160) in
        let dst = rd64(_b2, 176) in
        let outn = rd64(_b2, 192) in
        let _ok = has_dot != 0 ? (
          (end != ln || outn + 4 > 16) ? wr64(_b2, 200, 0) : (
            let ok4 = parse_ipv4_mem(_b2, rd64(_b2, 136) + pos, glen) in
            ok4 == 0 ? wr64(_b2, 200, 0) : (
              let v4 = rd64(_b2, 104) in
              let _w = wr32be(_b2, dst + outn, v4) in
              _w != 999999999 ? wr64(_b2, 192, outn + 4) : 0
            )
          )
        ) : (
          (glen > 4 || outn + 2 > 16) ? wr64(_b2, 200, 0) : (
            let _zh = wr64(_b2, 168, 0) in
            let _b3 = _zh != 999999999 ? iterate(v6_grp_hex_step, glen, _b2) : _b2 in
            rd64(_b3, 200) == 0 ? 0 : (
              let hv = rd64(_b3, 168) in
              let _w = buf_set_byte(_b3, dst + outn, (hv >> 8) & 255) + buf_set_byte(_b3, dst + outn + 1, hv & 255) in
              _w != 999999999 ? wr64(_b3, 192, outn + 2) : 0
            )
          )
        ) in
        _ok != 999999999 ? (
          end == ln ? (wr64(_b2, 24, 1) != 999999999 ? _b2 : _b2) : (
            end + 1 == ln ? (wr64(_b2, 200, 0) != 999999999 ? _b2 : _b2)
                          : (wr64(_b2, 152, end + 1) != 999999999 ? _b2 : _b2)
          )
        ) : _b2
      )
    )
  );

effect(mmap)
fn parse_ipv6_groups(b:int, src_off:int, src_len:int, dst_off:int) -> int =
  let _z = wr64(b, 192, 0) + wr64(b, 200, 1) in
  src_len == 0 ? 1 : (
    let _z2 = wr64(b, 24, 0) + wr64(b, 136, src_off) + wr64(b, 144, src_len) + wr64(b, 152, 0) + wr64(b, 176, dst_off) in
    let _b = (_z + _z2) != 999999999 ? iterate(v6_groups_step, 16, b) : b in
    rd64(_b, 200)
  );

effect(mmap)
fn v6_zero_out_step(b:int, i:int) -> int = buf_set_byte(b, 2880 + i, 0) != 999999999 ? b : b;
effect(mmap)
fn v6_cp_head_step(b:int, i:int) -> int = buf_set_byte(b, 2880 + i, buf_byte(b, 2816 + i)) != 999999999 ? b : b;
effect(mmap)
fn v6_cp_tail_step(b:int, i:int) -> int = buf_set_byte(b, 2880 + rd64(b, 104) + i, buf_byte(b, 2848 + i)) != 999999999 ? b : b;

effect(mmap)
fn v6_trim_zone_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    buf_byte(b, rd64(b, 32) + i) == 37 ? (wr64(b, 24, 1) != 999999999 ? b : b)
                                        : (wr64(b, 120, i + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn parse_ipv6_mem(b:int, off:int, raw_len:int) -> int =
  let _zt = wr64(b, 24, 0) + wr64(b, 32, off) + wr64(b, 120, 0) in
  let _bt = _zt != 999999999 ? iterate(v6_trim_zone_step, raw_len, b) : b in
  let ln = rd64(_bt, 120) in
  ln <= 0 ? 0 : (
    let _zd = wr64(_bt, 24, 0) + wr64(_bt, 128, -1) + wr64(_bt, 200, 1) in
    let _bd = _zd != 999999999 ? iterate(v6_find_dc_step, ln, _bt) : _bt in
    rd64(_bd, 200) == 0 ? 0 : (
      let comp = rd64(_bd, 128) in
      comp >= 0 ? (
        let okh = parse_ipv6_groups(_bd, off, comp, 2816) in
        let hn = rd64(_bd, 192) in
        okh == 0 ? 0 : (
          let okt = parse_ipv6_groups(_bd, off + comp + 2, ln - comp - 2, 2848) in
          let tn = rd64(_bd, 192) in
          let missing = 16 - hn - tn in
          (okt == 0 || missing < 0) ? 0 : (
            let _b0 = iterate(v6_zero_out_step, 16, _bd) in
            let _b1 = iterate(v6_cp_head_step, hn, _b0) in
            let _zm = wr64(_b1, 104, hn + missing) in
            let _b2 = _zm != 999999999 ? iterate(v6_cp_tail_step, tn, _b1) : _b1 in
            _b2 != 0 ? 1 : 1
          )
        )
      ) : (
        let okh = parse_ipv6_groups(_bd, off, ln, 2816) in
        (okh == 0 || rd64(_bd, 192) != 16) ? 0 : (
          let _zm = wr64(_bd, 104, 0) in
          let _b1 = _zm != 999999999 ? iterate(v6_cp_head_step, 16, _bd) : _bd in
          _b1 != 0 ? 1 : 1
        )
      )
    )
  );

// Non-recursive helper for zero-range check
effect(mmap)
fn v6_zero_chk_step(b:int, i:int) -> int =
  buf_byte(b, 2880 + rd64(b, 104) + i) != 0 ? (wr64(b, 200, 0) != 999999999 ? b : b) : b;

effect(mmap)
fn v6_all_zero_iter(b:int, from_i:int, to_i:int) -> int =
  let _z = wr64(b, 104, from_i) + wr64(b, 200, 1) in
  let _b = _z != 999999999 ? iterate(v6_zero_chk_step, to_i - from_i, b) : b in
  rd64(_b, 200);

effect(mmap)
fn is_forbidden_v6(b:int) -> int =
  let b0 = buf_byte(b, 2880 + 0) in
  let b1 = buf_byte(b, 2880 + 1) in
  let b2 = buf_byte(b, 2880 + 2) in
  let b3 = buf_byte(b, 2880 + 3) in
  let b4 = buf_byte(b, 2880 + 4) in
  let b5 = buf_byte(b, 2880 + 5) in
  let b6 = buf_byte(b, 2880 + 6) in
  let b7 = buf_byte(b, 2880 + 7) in
  let b10 = buf_byte(b, 2880 + 10) in
  let b11 = buf_byte(b, 2880 + 11) in
  let b15 = buf_byte(b, 2880 + 15) in
  (v6_all_zero_iter(b, 0, 16) != 0
   || (v6_all_zero_iter(b, 0, 15) != 0 && b15 == 1)
   || (b0 == 254 && (b1 & 192) == 128)
   || ((b0 & 254) == 252)
   || b0 == 255
   || (b0 == 1 && b1 == 0 && b2 == 0 && b3 == 0 && b4 == 0 && b5 == 0 && b6 == 0 && b7 == 0)
   || (b0 == 0 && b1 == 100 && b2 == 255 && b3 == 155 && b4 == 0 && b5 == 1)
   || (b0 == 32 && b1 == 1 && b2 == 0 && b3 == 2 && b4 == 0 && b5 == 0)
   || (b0 == 32 && b1 == 1 && b2 == 13 && b3 == 184)
   || (b0 == 32 && b1 == 1 && b2 == 0 && (b3 & 240) == 32)
   || (b0 == 254 && (b1 & 192) == 192)
   || (b0 == 32 && b1 == 2 && is_forbidden_v4(rd32be(b, 2880 + 2)) != 0)
   || (v6_all_zero_iter(b, 0, 10) != 0 && b10 == 255 && b11 == 255 && is_forbidden_v4(rd32be(b, 2880 + 12)) != 0)
   || (b0 == 0 && b1 == 100 && b2 == 255 && b3 == 155 && v6_all_zero_iter(b, 4, 12) != 0 && is_forbidden_v4(rd32be(b, 2880 + 12)) != 0)
   || (v6_all_zero_iter(b, 0, 12) != 0 && is_forbidden_v4(rd32be(b, 2880 + 12)) != 0)) ? 1 : 0;

// === reserved username check (str_a at 3072, len ln) ===
effect(mmap)
fn is_res_e_0(b:int, ln:int) -> int =
  ((((ln) == 9 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 104 && buf_byte(b, 3072 + 7) == 97 && buf_byte(b, 3072 + 8) == 116))
  || (((ln) == 10 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 95 && buf_byte(b, 3072 + 6) == 99 && buf_byte(b, 3072 + 7) == 104 && buf_byte(b, 3072 + 8) == 97 && buf_byte(b, 3072 + 9) == 116))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 99 && buf_byte(b, 3072 + 2) == 104 && buf_byte(b, 3072 + 3) == 97 && buf_byte(b, 3072 + 4) == 116))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 95 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 104 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 116))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 100))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 99 && buf_byte(b, 3072 + 2) == 111 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 110))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 111 && buf_byte(b, 3072 + 7) == 105 && buf_byte(b, 3072 + 8) == 110))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 112 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 121))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 98 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 110 && buf_byte(b, 3072 + 8) == 107))
  || (((ln) == 11 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 119 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 108 && buf_byte(b, 3072 + 8) == 108 && buf_byte(b, 3072 + 9) == 101 && buf_byte(b, 3072 + 10) == 116))
  || (((ln) == 13 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 101 && buf_byte(b, 3072 + 6) == 120 && buf_byte(b, 3072 + 7) == 99 && buf_byte(b, 3072 + 8) == 104 && buf_byte(b, 3072 + 9) == 97 && buf_byte(b, 3072 + 10) == 110 && buf_byte(b, 3072 + 11) == 103 && buf_byte(b, 3072 + 12) == 101))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 108 && buf_byte(b, 3072 + 7) == 108 && buf_byte(b, 3072 + 8) == 99))
  || (((ln) == 10 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 95 && buf_byte(b, 3072 + 7) == 108 && buf_byte(b, 3072 + 8) == 108 && buf_byte(b, 3072 + 9) == 99))
  || (((ln) == 15 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 108 && buf_byte(b, 3072 + 7) == 111 && buf_byte(b, 3072 + 8) == 103 && buf_byte(b, 3072 + 9) == 105 && buf_byte(b, 3072 + 10) == 115 && buf_byte(b, 3072 + 11) == 116 && buf_byte(b, 3072 + 12) == 105 && buf_byte(b, 3072 + 13) == 99 && buf_byte(b, 3072 + 14) == 115))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 100 && buf_byte(b, 3072 + 2) == 109 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 110))
  || (((ln) == 13 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 100 && buf_byte(b, 3072 + 2) == 109 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 115 && buf_byte(b, 3072 + 7) == 116 && buf_byte(b, 3072 + 8) == 114 && buf_byte(b, 3072 + 9) == 97 && buf_byte(b, 3072 + 10) == 116 && buf_byte(b, 3072 + 11) == 111 && buf_byte(b, 3072 + 12) == 114))) ? 1 : 0;

effect(mmap)
fn is_res_e_1(b:int, ln:int) -> int =
  ((((ln) == 14 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 100 && buf_byte(b, 3072 + 2) == 109 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 115 && buf_byte(b, 3072 + 7) == 116 && buf_byte(b, 3072 + 8) == 114 && buf_byte(b, 3072 + 9) == 97 && buf_byte(b, 3072 + 10) == 116 && buf_byte(b, 3072 + 11) == 111 && buf_byte(b, 3072 + 12) == 114 && buf_byte(b, 3072 + 13) == 115))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 100 && buf_byte(b, 3072 + 2) == 109 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 115))
  || (((ln) == 10 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 112 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 97 && buf_byte(b, 3072 + 6) == 100 && buf_byte(b, 3072 + 7) == 109 && buf_byte(b, 3072 + 8) == 105 && buf_byte(b, 3072 + 9) == 110))
  || (((ln) == 11 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 112 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 95 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 100 && buf_byte(b, 3072 + 8) == 109 && buf_byte(b, 3072 + 9) == 105 && buf_byte(b, 3072 + 10) == 110))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 114 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 111 && buf_byte(b, 3072 + 3) == 116))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 112 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 117 && buf_byte(b, 3072 + 6) == 115 && buf_byte(b, 3072 + 7) == 101 && buf_byte(b, 3072 + 8) == 114))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 97 && buf_byte(b, 3072 + 4) == 100 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 105 && buf_byte(b, 3072 + 7) == 110))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 95 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 100 && buf_byte(b, 3072 + 6) == 109 && buf_byte(b, 3072 + 7) == 105 && buf_byte(b, 3072 + 8) == 110))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 115))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 111 && buf_byte(b, 3072 + 1) == 112 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 114 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 116 && buf_byte(b, 3072 + 6) == 111 && buf_byte(b, 3072 + 7) == 114))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 111 && buf_byte(b, 3072 + 1) == 112 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 114 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 116 && buf_byte(b, 3072 + 6) == 111 && buf_byte(b, 3072 + 7) == 114 && buf_byte(b, 3072 + 8) == 115))
  || (((ln) == 3 && buf_byte(b, 3072 + 0) == 111 && buf_byte(b, 3072 + 1) == 112 && buf_byte(b, 3072 + 2) == 115))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 116 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 102 && buf_byte(b, 3072 + 4) == 102))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 116 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 109))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 111 && buf_byte(b, 3072 + 1) == 102 && buf_byte(b, 3072 + 2) == 102 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 99 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 108))) ? 1 : 0;

effect(mmap)
fn is_res_e_2(b:int, ln:int) -> int =
  ((((ln) == 8 && buf_byte(b, 3072 + 0) == 118 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 102 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 101 && buf_byte(b, 3072 + 7) == 100))
  || (((ln) == 12 && buf_byte(b, 3072 + 0) == 118 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 102 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 99 && buf_byte(b, 3072 + 7) == 97 && buf_byte(b, 3072 + 8) == 116 && buf_byte(b, 3072 + 9) == 105 && buf_byte(b, 3072 + 10) == 111 && buf_byte(b, 3072 + 11) == 110))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 118 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 102 && buf_byte(b, 3072 + 5) == 121))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 118 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 102 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 101 && buf_byte(b, 3072 + 7) == 114))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 100 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 97 && buf_byte(b, 3072 + 6) == 116 && buf_byte(b, 3072 + 7) == 111 && buf_byte(b, 3072 + 8) == 114))
  || (((ln) == 10 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 100 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 97 && buf_byte(b, 3072 + 6) == 116 && buf_byte(b, 3072 + 7) == 111 && buf_byte(b, 3072 + 8) == 114 && buf_byte(b, 3072 + 9) == 115))
  || (((ln) == 10 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 100 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 97 && buf_byte(b, 3072 + 6) == 116 && buf_byte(b, 3072 + 7) == 105 && buf_byte(b, 3072 + 8) == 111 && buf_byte(b, 3072 + 9) == 110))
  || (((ln) == 3 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 100))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 112 && buf_byte(b, 3072 + 3) == 112 && buf_byte(b, 3072 + 4) == 111 && buf_byte(b, 3072 + 5) == 114 && buf_byte(b, 3072 + 6) == 116))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 104 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 108 && buf_byte(b, 3072 + 3) == 112))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 104 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 108 && buf_byte(b, 3072 + 3) == 112 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 114))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 104 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 108 && buf_byte(b, 3072 + 3) == 112 && buf_byte(b, 3072 + 4) == 100 && buf_byte(b, 3072 + 5) == 101 && buf_byte(b, 3072 + 6) == 115 && buf_byte(b, 3072 + 7) == 107))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 104 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 108 && buf_byte(b, 3072 + 3) == 112 && buf_byte(b, 3072 + 4) == 95 && buf_byte(b, 3072 + 5) == 100 && buf_byte(b, 3072 + 6) == 101 && buf_byte(b, 3072 + 7) == 115 && buf_byte(b, 3072 + 8) == 107))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 118 && buf_byte(b, 3072 + 4) == 105 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 101))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 118 && buf_byte(b, 3072 + 4) == 105 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 101 && buf_byte(b, 3072 + 7) == 115))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 99 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 111 && buf_byte(b, 3072 + 4) == 117 && buf_byte(b, 3072 + 5) == 110 && buf_byte(b, 3072 + 6) == 116))) ? 1 : 0;

effect(mmap)
fn is_res_e_3(b:int, ln:int) -> int =
  ((((ln) == 8 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 99 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 111 && buf_byte(b, 3072 + 4) == 117 && buf_byte(b, 3072 + 5) == 110 && buf_byte(b, 3072 + 6) == 116 && buf_byte(b, 3072 + 7) == 115))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 112 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 111 && buf_byte(b, 3072 + 3) == 102 && buf_byte(b, 3072 + 4) == 105 && buf_byte(b, 3072 + 5) == 108 && buf_byte(b, 3072 + 6) == 101))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 116 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 105 && buf_byte(b, 3072 + 5) == 110 && buf_byte(b, 3072 + 6) == 103 && buf_byte(b, 3072 + 7) == 115))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 117 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 116 && buf_byte(b, 3072 + 7) == 121))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 117 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 101))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 102 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 116 && buf_byte(b, 3072 + 5) == 121))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 116 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 117 && buf_byte(b, 3072 + 3) == 115 && buf_byte(b, 3072 + 4) == 116))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 116 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 117 && buf_byte(b, 3072 + 3) == 115 && buf_byte(b, 3072 + 4) == 116 && buf_byte(b, 3072 + 5) == 101 && buf_byte(b, 3072 + 6) == 100))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 98 && buf_byte(b, 3072 + 2) == 117 && buf_byte(b, 3072 + 3) == 115 && buf_byte(b, 3072 + 4) == 101))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 110 && buf_byte(b, 3072 + 2) == 116 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 115 && buf_byte(b, 3072 + 5) == 112 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 109))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 110 && buf_byte(b, 3072 + 2) == 116 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 102 && buf_byte(b, 3072 + 5) == 114 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 117 && buf_byte(b, 3072 + 8) == 100))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 102 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 117 && buf_byte(b, 3072 + 4) == 100))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 99 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 109))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 114 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 112 && buf_byte(b, 3072 + 3) == 111 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 116))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 108 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 103 && buf_byte(b, 3072 + 3) == 97 && buf_byte(b, 3072 + 4) == 108))
  || (((ln) == 3 && buf_byte(b, 3072 + 0) == 108 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 119))) ? 1 : 0;

effect(mmap)
fn is_res_e_4(b:int, ln:int) -> int =
  ((((ln) == 10 && buf_byte(b, 3072 + 0) == 99 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 109 && buf_byte(b, 3072 + 3) == 112 && buf_byte(b, 3072 + 4) == 108 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 110 && buf_byte(b, 3072 + 8) == 99 && buf_byte(b, 3072 + 9) == 101))
  || (((ln) == 3 && buf_byte(b, 3072 + 0) == 107 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 99))
  || (((ln) == 3 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 109 && buf_byte(b, 3072 + 2) == 108))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 110 && buf_byte(b, 3072 + 3) == 99 && buf_byte(b, 3072 + 4) == 116 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 111 && buf_byte(b, 3072 + 7) == 110 && buf_byte(b, 3072 + 8) == 115))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 112 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 105 && buf_byte(b, 3072 + 3) == 118 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 121))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 116 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 109 && buf_byte(b, 3072 + 4) == 115))
  || (((ln) == 3 && buf_byte(b, 3072 + 0) == 116 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 115))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 100 && buf_byte(b, 3072 + 1) == 109 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 97))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 98 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 108 && buf_byte(b, 3072 + 3) == 108 && buf_byte(b, 3072 + 4) == 105 && buf_byte(b, 3072 + 5) == 110 && buf_byte(b, 3072 + 6) == 103))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 112 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 121 && buf_byte(b, 3072 + 3) == 109 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 110 && buf_byte(b, 3072 + 6) == 116))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 112 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 121 && buf_byte(b, 3072 + 3) == 109 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 110 && buf_byte(b, 3072 + 6) == 116 && buf_byte(b, 3072 + 7) == 115))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 112 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 121 && buf_byte(b, 3072 + 3) == 111 && buf_byte(b, 3072 + 4) == 117 && buf_byte(b, 3072 + 5) == 116))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 114 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 102 && buf_byte(b, 3072 + 3) == 117 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 100))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 100 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 112 && buf_byte(b, 3072 + 4) == 117 && buf_byte(b, 3072 + 5) == 116 && buf_byte(b, 3072 + 6) == 101))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 116 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 117 && buf_byte(b, 3072 + 5) == 115))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 117 && buf_byte(b, 3072 + 1) == 112 && buf_byte(b, 3072 + 2) == 116 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 109 && buf_byte(b, 3072 + 5) == 101))) ? 1 : 0;

effect(mmap)
fn is_res_e_5(b:int, ln:int) -> int =
  ((((ln) == 6 && buf_byte(b, 3072 + 0) == 104 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 108 && buf_byte(b, 3072 + 4) == 116 && buf_byte(b, 3072 + 5) == 104))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 116 && buf_byte(b, 3072 + 3) == 114 && buf_byte(b, 3072 + 4) == 105 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 115))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 108 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 103 && buf_byte(b, 3072 + 3) == 115))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 100 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 116))
  || (((ln) == 3 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 112 && buf_byte(b, 3072 + 2) == 105))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 100 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 118 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 108 && buf_byte(b, 3072 + 5) == 111 && buf_byte(b, 3072 + 6) == 112 && buf_byte(b, 3072 + 7) == 101 && buf_byte(b, 3072 + 8) == 114))
  || (((ln) == 10 && buf_byte(b, 3072 + 0) == 100 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 118 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 108 && buf_byte(b, 3072 + 5) == 111 && buf_byte(b, 3072 + 6) == 112 && buf_byte(b, 3072 + 7) == 101 && buf_byte(b, 3072 + 8) == 114 && buf_byte(b, 3072 + 9) == 115))
  || (((ln) == 3 && buf_byte(b, 3072 + 0) == 100 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 118))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 100 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 115))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 111 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 117 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 104))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 116 && buf_byte(b, 3072 + 3) == 104))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 108 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 103 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 110))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 108 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 103 && buf_byte(b, 3072 + 3) == 111 && buf_byte(b, 3072 + 4) == 117 && buf_byte(b, 3072 + 5) == 116))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 103 && buf_byte(b, 3072 + 3) == 110 && buf_byte(b, 3072 + 4) == 105 && buf_byte(b, 3072 + 5) == 110))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 103 && buf_byte(b, 3072 + 3) == 110 && buf_byte(b, 3072 + 4) == 117 && buf_byte(b, 3072 + 5) == 112))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 114 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 103 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 115 && buf_byte(b, 3072 + 5) == 116 && buf_byte(b, 3072 + 6) == 101 && buf_byte(b, 3072 + 7) == 114))) ? 1 : 0;

effect(mmap)
fn is_res_e_6(b:int, ln:int) -> int =
  ((((ln) == 8 && buf_byte(b, 3072 + 0) == 112 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 115 && buf_byte(b, 3072 + 4) == 119 && buf_byte(b, 3072 + 5) == 111 && buf_byte(b, 3072 + 6) == 114 && buf_byte(b, 3072 + 7) == 100))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 105 && buf_byte(b, 3072 + 3) == 108))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 101 && buf_byte(b, 3072 + 1) == 109 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 108))
  || (((ln) == 10 && buf_byte(b, 3072 + 0) == 112 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 109 && buf_byte(b, 3072 + 5) == 97 && buf_byte(b, 3072 + 6) == 115 && buf_byte(b, 3072 + 7) == 116 && buf_byte(b, 3072 + 8) == 101 && buf_byte(b, 3072 + 9) == 114))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 119 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 98 && buf_byte(b, 3072 + 3) == 109 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 115 && buf_byte(b, 3072 + 6) == 116 && buf_byte(b, 3072 + 7) == 101 && buf_byte(b, 3072 + 8) == 114))
  || (((ln) == 10 && buf_byte(b, 3072 + 0) == 104 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 109 && buf_byte(b, 3072 + 5) == 97 && buf_byte(b, 3072 + 6) == 115 && buf_byte(b, 3072 + 7) == 116 && buf_byte(b, 3072 + 8) == 101 && buf_byte(b, 3072 + 9) == 114))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 110 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 112 && buf_byte(b, 3072 + 5) == 108 && buf_byte(b, 3072 + 6) == 121))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 110 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 95 && buf_byte(b, 3072 + 3) == 114 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 112 && buf_byte(b, 3072 + 6) == 108 && buf_byte(b, 3072 + 7) == 121))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 102 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 110 && buf_byte(b, 3072 + 3) == 97 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 101))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 110 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 121))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 99 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 104))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 98 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 110 && buf_byte(b, 3072 + 3) == 107))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 119 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 108 && buf_byte(b, 3072 + 3) == 108 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 116))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 99 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 100))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 99 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 100 && buf_byte(b, 3072 + 4) == 115))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 118 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 97))) ? 1 : 0;

effect(mmap)
fn is_res_e_7(b:int, ln:int) -> int =
  ((((ln) == 10 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 114 && buf_byte(b, 3072 + 6) == 99 && buf_byte(b, 3072 + 7) == 97 && buf_byte(b, 3072 + 8) == 114 && buf_byte(b, 3072 + 9) == 100))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 99 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 121 && buf_byte(b, 3072 + 3) == 112 && buf_byte(b, 3072 + 4) == 116 && buf_byte(b, 3072 + 5) == 111))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 116 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 108 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 103 && buf_byte(b, 3072 + 5) == 114 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 109))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 119 && buf_byte(b, 3072 + 1) == 104 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 115 && buf_byte(b, 3072 + 5) == 97 && buf_byte(b, 3072 + 6) == 112 && buf_byte(b, 3072 + 7) == 112))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 103 && buf_byte(b, 3072 + 3) == 110 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 108))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 111 && buf_byte(b, 3072 + 3) == 103 && buf_byte(b, 3072 + 4) == 108 && buf_byte(b, 3072 + 5) == 101))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 112 && buf_byte(b, 3072 + 2) == 112 && buf_byte(b, 3072 + 3) == 108 && buf_byte(b, 3072 + 4) == 101))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 114 && buf_byte(b, 3072 + 4) == 111 && buf_byte(b, 3072 + 5) == 115 && buf_byte(b, 3072 + 6) == 111 && buf_byte(b, 3072 + 7) == 102 && buf_byte(b, 3072 + 8) == 116))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 111 && buf_byte(b, 3072 + 1) == 112 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 110 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 105))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 99 && buf_byte(b, 3072 + 1) == 104 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 103 && buf_byte(b, 3072 + 5) == 112 && buf_byte(b, 3072 + 6) == 116))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 109 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 105))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 116 && buf_byte(b, 3072 + 3) == 104 && buf_byte(b, 3072 + 4) == 117 && buf_byte(b, 3072 + 5) == 98))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 98 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 110 && buf_byte(b, 3072 + 3) == 97 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 101))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 99 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 105 && buf_byte(b, 3072 + 3) == 110 && buf_byte(b, 3072 + 4) == 98 && buf_byte(b, 3072 + 5) == 97 && buf_byte(b, 3072 + 6) == 115 && buf_byte(b, 3072 + 7) == 101))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 107 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 107 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 110))) ? 1 : 0;

effect(mmap)
fn is_res_p_0(b:int, ln:int) -> int =
  ((((ln) >= 9 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 104 && buf_byte(b, 3072 + 7) == 97 && buf_byte(b, 3072 + 8) == 116))
  || (((ln) >= 10 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 95 && buf_byte(b, 3072 + 6) == 99 && buf_byte(b, 3072 + 7) == 104 && buf_byte(b, 3072 + 8) == 97 && buf_byte(b, 3072 + 9) == 116))
  || (((ln) >= 5 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 99 && buf_byte(b, 3072 + 2) == 104 && buf_byte(b, 3072 + 3) == 97 && buf_byte(b, 3072 + 4) == 116))
  || (((ln) >= 6 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 95 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 104 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 116))
  || (((ln) >= 4 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 100))
  || (((ln) >= 5 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 99 && buf_byte(b, 3072 + 2) == 111 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 110))
  || (((ln) >= 6 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 95 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 111 && buf_byte(b, 3072 + 4) == 105 && buf_byte(b, 3072 + 5) == 110))
  || (((ln) >= 9 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 111 && buf_byte(b, 3072 + 7) == 105 && buf_byte(b, 3072 + 8) == 110))
  || (((ln) >= 8 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 112 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 121))
  || (((ln) >= 9 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 98 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 110 && buf_byte(b, 3072 + 8) == 107))
  || (((ln) >= 11 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 119 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 108 && buf_byte(b, 3072 + 8) == 108 && buf_byte(b, 3072 + 9) == 101 && buf_byte(b, 3072 + 10) == 116))
  || (((ln) >= 13 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 101 && buf_byte(b, 3072 + 6) == 120 && buf_byte(b, 3072 + 7) == 99 && buf_byte(b, 3072 + 8) == 104 && buf_byte(b, 3072 + 9) == 97 && buf_byte(b, 3072 + 10) == 110 && buf_byte(b, 3072 + 11) == 103 && buf_byte(b, 3072 + 12) == 101))
  || (((ln) >= 9 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 108 && buf_byte(b, 3072 + 7) == 108 && buf_byte(b, 3072 + 8) == 99))
  || (((ln) >= 10 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 95 && buf_byte(b, 3072 + 7) == 108 && buf_byte(b, 3072 + 8) == 108 && buf_byte(b, 3072 + 9) == 99))
  || (((ln) >= 15 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 108 && buf_byte(b, 3072 + 7) == 111 && buf_byte(b, 3072 + 8) == 103 && buf_byte(b, 3072 + 9) == 105 && buf_byte(b, 3072 + 10) == 115 && buf_byte(b, 3072 + 11) == 116 && buf_byte(b, 3072 + 12) == 105 && buf_byte(b, 3072 + 13) == 99 && buf_byte(b, 3072 + 14) == 115))
  || (((ln) >= 16 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 95 && buf_byte(b, 3072 + 7) == 108 && buf_byte(b, 3072 + 8) == 111 && buf_byte(b, 3072 + 9) == 103 && buf_byte(b, 3072 + 10) == 105 && buf_byte(b, 3072 + 11) == 115 && buf_byte(b, 3072 + 12) == 116 && buf_byte(b, 3072 + 13) == 105 && buf_byte(b, 3072 + 14) == 99 && buf_byte(b, 3072 + 15) == 115))) ? 1 : 0;

effect(mmap)
fn is_res_p_1(b:int, ln:int) -> int =
  ((((ln) >= 15 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 99 && buf_byte(b, 3072 + 7) == 111 && buf_byte(b, 3072 + 8) == 114 && buf_byte(b, 3072 + 9) == 112 && buf_byte(b, 3072 + 10) == 111 && buf_byte(b, 3072 + 11) == 114 && buf_byte(b, 3072 + 12) == 97 && buf_byte(b, 3072 + 13) == 116 && buf_byte(b, 3072 + 14) == 101))
  || (((ln) >= 16 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 95 && buf_byte(b, 3072 + 7) == 99 && buf_byte(b, 3072 + 8) == 111 && buf_byte(b, 3072 + 9) == 114 && buf_byte(b, 3072 + 10) == 112 && buf_byte(b, 3072 + 11) == 111 && buf_byte(b, 3072 + 12) == 114 && buf_byte(b, 3072 + 13) == 97 && buf_byte(b, 3072 + 14) == 116 && buf_byte(b, 3072 + 15) == 101))) ? 1 : 0;

effect(mmap)
fn is_reserved_username(b:int, ln:int) -> int =
  (is_res_e_0(b, ln) != 0 || is_res_e_1(b, ln) != 0 || is_res_e_2(b, ln) != 0 || is_res_e_3(b, ln) != 0 || is_res_e_4(b, ln) != 0 || is_res_e_5(b, ln) != 0 || is_res_e_6(b, ln) != 0 || is_res_e_7(b, ln) != 0 || is_res_p_0(b, ln) != 0 || is_res_p_1(b, ln) != 0) ? 1 : 0;

// === read effective UID from /proc/self/status ===
effect(mmap, openat, read, close)
fn proc_euid_find_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let ln = rd64(b, 216) in
    i + 5 >= ln ? (wr64(b, 24, 1) != 999999999 ? b : b) : (
      ((i == 0 || buf_byte(b, 1048576 + i - 1) == 10)
       && buf_byte(b, 1048576 + i) == 85
       && buf_byte(b, 1048576 + i + 1) == 105
       && buf_byte(b, 1048576 + i + 2) == 100
       && buf_byte(b, 1048576 + i + 3) == 58) ? (
        wr64(b, 24, 1) + wr64(b, 128, i + 4) != 999999999 ? b : b
      ) : b
    )
  );

effect(mmap)
fn proc_skip_ws_step(b:int, _i:int) -> int =
  rd64(b, 40) != 0 ? b : (
    let p = rd64(b, 128) in
    let c = buf_byte(b, 1048576 + p) in
    (c == 9 || c == 32) ? (wr64(b, 128, p + 1) != 999999999 ? b : b) : (wr64(b, 40, 1) != 999999999 ? b : b)
  );

effect(mmap)
fn proc_skip_num_step(b:int, _i:int) -> int =
  rd64(b, 40) != 0 ? b : (
    let p = rd64(b, 128) in
    let c = buf_byte(b, 1048576 + p) in
    (c >= 48 && c <= 57) ? (wr64(b, 128, p + 1) != 999999999 ? b : b) : (wr64(b, 40, 1) != 999999999 ? b : b)
  );

effect(mmap)
fn proc_read_num_step(b:int, _i:int) -> int =
  rd64(b, 40) != 0 ? b : (
    let p = rd64(b, 128) in
    let c = buf_byte(b, 1048576 + p) in
    (c >= 48 && c <= 57) ? (
      (wr64(b, 224, rd64(b, 224) * 10 + (c - 48)) + wr64(b, 128, p + 1)) != 999999999 ? b : b
    ) : (wr64(b, 40, 1) != 999999999 ? b : b)
  );

effect(mmap, openat, read, close)
fn get_euid_proc(b:int) -> int =
  let _wp = (buf_set_byte(b, 12288 + 0, 47) + buf_set_byte(b, 12288 + 1, 112) + buf_set_byte(b, 12288 + 2, 114) + buf_set_byte(b, 12288 + 3, 111) + buf_set_byte(b, 12288 + 4, 99) + buf_set_byte(b, 12288 + 5, 47) + buf_set_byte(b, 12288 + 6, 115) + buf_set_byte(b, 12288 + 7, 101) + buf_set_byte(b, 12288 + 8, 108) + buf_set_byte(b, 12288 + 9, 102) + buf_set_byte(b, 12288 + 10, 47) + buf_set_byte(b, 12288 + 11, 115) + buf_set_byte(b, 12288 + 12, 116) + buf_set_byte(b, 12288 + 13, 97) + buf_set_byte(b, 12288 + 14, 116) + buf_set_byte(b, 12288 + 15, 117) + buf_set_byte(b, 12288 + 16, 115) + buf_set_byte(b, 12288 + 17, 0)) in
  let fd = _wp != 999999999 ? sys_openat(-100, b + 12288, 524288, 0) : -1 in
  fd < 0 ? -1 : (
    let nr = sys_read(fd, b + 1048576, 4095) in
    let _cl = sys_close(fd) in
    (_cl != 999999999 && nr > 0) ? (
      let _z = wr64(b, 24, 0) + wr64(b, 128, -1) + wr64(b, 216, nr) + wr64(b, 224, 0) in
      let _b1 = _z != 999999999 ? iterate(proc_euid_find_step, nr, b) : b in
      rd64(_b1, 128) < 0 ? -1 : (
        let _z1 = wr64(_b1, 40, 0) in
        let _b2 = _z1 != 999999999 ? iterate(proc_skip_ws_step, 16, _b1) : _b1 in
        let _z2 = wr64(_b2, 40, 0) in
        let _b3 = _z2 != 999999999 ? iterate(proc_skip_num_step, 16, _b2) : _b2 in
        let _z3 = wr64(_b3, 40, 0) in
        let _b4 = _z3 != 999999999 ? iterate(proc_skip_ws_step, 16, _b3) : _b3 in
        let _z4 = wr64(_b4, 40, 0) in
        let _b5 = _z4 != 999999999 ? iterate(proc_read_num_step, 16, _b4) : _b4 in
        rd64(_b5, 224)
      )
    ) : -1
  );

// === read_all_fd(fd, dst_off, max_bytes) -> total bytes in 216, ok in 200 (0=ok, 1=read_err, 2=too_large) ===
effect(mmap, read)
fn read_all_step(b:int, _i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let tot = rd64(b, 216) in
    let mx = rd64(b, 120) in
    tot >= mx ? (wr64(b, 24, 1) + wr64(b, 200, 2) != 999999999 ? b : b) : (
      let r = sys_read(rd64(b, 208), b + rd64(b, 104) + tot, mx - tot) in
      r < 0 ? (wr64(b, 24, 1) + wr64(b, 200, 1) != 999999999 ? b : b)
      : (r == 0 ? (wr64(b, 24, 1) != 999999999 ? b : b)
                : (wr64(b, 216, tot + r) != 999999999 ? b : b))
    )
  );

effect(mmap, read)
fn read_all_fd(b:int, fd:int, dst_off:int, max_bytes:int) -> int =
  let _z = wr64(b, 24, 0) + wr64(b, 200, 0) + wr64(b, 208, fd) + wr64(b, 104, dst_off) + wr64(b, 120, max_bytes) + wr64(b, 216, 0) in
  let _b = _z != 999999999 ? iterate(read_all_step, 4096, b) : b in
  rd64(_b, 200);

// === --verify <SHA256SUMS> ===
effect(mmap)
fn sums_eol_step(b:int, _i:int) -> int =
  rd64(b, 40) != 0 ? b : (
    let p = rd64(b, 248) in
    let tot = rd64(b, 128) in
    (p >= tot || buf_byte(b, 16384 + p) == 10 || buf_byte(b, 16384 + p) == 0)
      ? (wr64(b, 40, 1) != 999999999 ? b : b)
      : (wr64(b, 248, p + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn sums_hex_chk_step(b:int, i:int) -> int =
  is_lower_hex(buf_byte(b, 16384 + rd64(b, 200) + i)) == 0 ? (wr64(b, 136, 0) != 999999999 ? b : b) : b;

effect(mmap)
fn sums_cp_path_step(b:int, i:int) -> int =
  buf_set_byte(b, 12288 + i, buf_byte(b, 16384 + rd64(b, 200) + 66 + i)) != 999999999 ? b : b;

effect(mmap)
fn sums_cmp_hex_step(b:int, i:int) -> int =
  buf_byte(b, 16384 + rd64(b, 200) + i) != buf_byte(b, 1600 + i) ? (wr64(b, 136, 0) != 999999999 ? b : b) : b;

effect(mmap, openat, read, write, close)
fn verify_line_step(b:int, _i:int) -> int =
  rd64(b, 16) != 0 ? b : (
    let p = rd64(b, 200) in
    let tot = rd64(b, 128) in
    p >= tot ? (wr64(b, 16, 1) != 999999999 ? b : b) : (
      let _ze = wr64(b, 40, 0) + wr64(b, 248, p) in
      let _be = _ze != 999999999 ? iterate(sums_eol_step, 4096, b) : b in
      let eol = rd64(_be, 248) in
      let llen = eol - p in
      llen == 0 ? (
        wr64(_be, 200, eol + 1) != 999999999 ? _be : _be
      ) : (
        let _zh = wr64(_be, 136, 1) in
        let _bh = (llen >= 67 && _zh != 999999999) ? iterate(sums_hex_chk_step, 64, _be) : _be in
        let sep_ok = (llen >= 67 && buf_byte(_bh, 16384 + p + 64) == 32 && (buf_byte(_bh, 16384 + p + 65) == 32 || buf_byte(_bh, 16384 + p + 65) == 42)) ? 1 : 0 in
        (llen < 67 || rd64(_bh, 136) == 0 || sep_ok == 0) ? (
          let _e = wr_fail_malformed(_bh) + wr64(_bh, 16, 1) + wr64(_bh, 224, 1) in
          _e != 999999999 ? _bh : _bh
        ) : (
          let plen = llen - 66 in
          let _bp = iterate(sums_cp_path_step, plen, _bh) in
          let _n0 = buf_set_byte(_bp, 12288 + plen, 0) in
          // O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 0 | 0400000 | 02000000 = 655360
          let ffd = _n0 != 999999999 ? sys_openat(-100, _bp + 12288, 655360, 0) : -1 in
          ffd < 0 ? (
            let _e = wr_fail_open_tgt(_bp) + wr64(_bp, 16, 1) + wr64(_bp, 224, 1) in
            _e != 999999999 ? _bp : _bp
          ) : (
            let rerr = read_all_fd(_bp, ffd, 81920, 966656) in
            let _cl = sys_close(ffd) in
            rerr != 0 ? (
              let _e = (rerr == 2 ? wr_fail_tgt_large(_bp) : wr_fail_read_tgt(_bp)) + wr64(_bp, 16, 1) + wr64(_bp, 224, 1) + _cl in
              _e != 999999999 ? _bp : _bp
            ) : (
              let fsz = rd64(_bp, 216) in
              let _sh = sha256_compute(_bp, 81920, fsz) in
              let _zc = wr64(_bp, 136, 1) + wr64(_bp, 240, rd64(_bp, 240) + 1) in
              let _bc = (_sh + _zc) != 999999999 ? iterate(sums_cmp_hex_step, 64, _bp) : _bp in
              rd64(_bc, 136) == 0 ? (
                let _e = wr_fail_hash_mm(_bc) + wr64(_bc, 16, 1) + wr64(_bc, 224, 1) in
                _e != 999999999 ? _bc : _bc
              ) : (
                let _ok = wr64(_bc, 232, rd64(_bc, 232) + 1) + wr64(_bc, 200, eol + 1) in
                _ok != 999999999 ? _bc : _bc
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, read, write, close)
fn cmd_verify(b:int) -> int =
  let pl = copy_argv(b, 2, 12288, 4095) in
  pl < 0 ? (let _e = wr_fail_open_sums(b) in _e != 999999999 ? 1 : 1) : (
    let fd = sys_openat(-100, b + 12288, 655360, 0) in
    fd < 0 ? (let _e = wr_fail_open_sums(b) in _e != 999999999 ? 1 : 1) : (
      let rerr = read_all_fd(b, fd, 16384, 65535) in
      let _cl = sys_close(fd) in
      rerr != 0 ? (
        let _e = (rerr == 2 ? wr_fail_sums_large(b) : wr_fail_read_sums(b)) + _cl in
        _e != 999999999 ? 1 : 1
      ) : (
        let tot = rd64(b, 216) in
        let _n0 = buf_set_byte(b, 16384 + tot, 0) in
        let _z = wr64(b, 16, 0) + wr64(b, 128, tot) + wr64(b, 200, 0) + wr64(b, 224, 0) + wr64(b, 232, 0) + wr64(b, 240, 0) in
        let _bf = (_n0 + _z) != 999999999 ? iterate(verify_line_step, 1024, b) : b in
        rd64(_bf, 224) != 0 ? 1 : (
          rd64(_bf, 240) == 0 ? (let _e = wr_fail_empty_sums(_bf) in _e != 999999999 ? 1 : 1) : (
            let _o = out_reset(_bf) + out_byte(_bf, 71) + out_byte(_bf, 65) + out_byte(_bf, 84) + out_byte(_bf, 69) + out_byte(_bf, 95) + out_byte(_bf, 80) + out_byte(_bf, 65) + out_byte(_bf, 83) + out_byte(_bf, 83) + out_byte(_bf, 32)
                   + out_u64(_bf, rd64(_bf, 232)) + out_byte(_bf, 47) + out_u64(_bf, rd64(_bf, 240)) + out_byte(_bf, 10) in
            _o != 999999999 ? out_flush(_bf, 1) : 0
          )
        )
      )
    )
  );

// === --selftest ===
effect(mmap, write)
fn cmd_selftest(b:int) -> int =
  let _wk = (buf_set_byte(b, 2304 + 0, 49) + buf_set_byte(b, 2304 + 1, 50) + buf_set_byte(b, 2304 + 2, 51) + buf_set_byte(b, 2304 + 3, 52) + buf_set_byte(b, 2304 + 4, 53) + buf_set_byte(b, 2304 + 5, 54) + buf_set_byte(b, 2304 + 6, 55) + buf_set_byte(b, 2304 + 7, 56) + buf_set_byte(b, 2304 + 8, 57) + buf_set_byte(b, 2304 + 9, 48) + buf_set_byte(b, 2304 + 10, 49) + buf_set_byte(b, 2304 + 11, 50) + buf_set_byte(b, 2304 + 12, 51) + buf_set_byte(b, 2304 + 13, 52) + buf_set_byte(b, 2304 + 14, 53) + buf_set_byte(b, 2304 + 15, 54) + buf_set_byte(b, 2304 + 16, 55) + buf_set_byte(b, 2304 + 17, 56) + buf_set_byte(b, 2304 + 18, 57) + buf_set_byte(b, 2304 + 19, 48)) in
  let _h = _wk != 999999999 ? hotp_6(b, 2304, 20, 0) : 0 in
  let t_ok = (buf_byte(b, 1052672 + 0) == 55 && buf_byte(b, 1052672 + 1) == 53 && buf_byte(b, 1052672 + 2) == 53
           && buf_byte(b, 1052672 + 3) == 50 && buf_byte(b, 1052672 + 4) == 50 && buf_byte(b, 1052672 + 5) == 52) ? 1 : 0 in
  (_h != 999999999 && t_ok == 0) ? (let _e = wr_fail_totp_st(b) in _e != 999999999 ? 1 : 1) : (
    let _w1 = (buf_set_byte(b, 3072 + 0, 49) + buf_set_byte(b, 3072 + 1, 54) + buf_set_byte(b, 3072 + 2, 57) + buf_set_byte(b, 3072 + 3, 46) + buf_set_byte(b, 3072 + 4, 50) + buf_set_byte(b, 3072 + 5, 53) + buf_set_byte(b, 3072 + 6, 52) + buf_set_byte(b, 3072 + 7, 46) + buf_set_byte(b, 3072 + 8, 49) + buf_set_byte(b, 3072 + 9, 54) + buf_set_byte(b, 3072 + 10, 57) + buf_set_byte(b, 3072 + 11, 46) + buf_set_byte(b, 3072 + 12, 50) + buf_set_byte(b, 3072 + 13, 53) + buf_set_byte(b, 3072 + 14, 52)) in
    let ok1 = (_w1 != 999999999 && parse_ipv4_mem(b, 3072, 15) != 0 && is_forbidden_v4(rd64(b, 104)) != 0) ? 1 : 0 in
    let _w2 = (buf_set_byte(b, 3072 + 0, 56) + buf_set_byte(b, 3072 + 1, 46) + buf_set_byte(b, 3072 + 2, 56) + buf_set_byte(b, 3072 + 3, 46) + buf_set_byte(b, 3072 + 4, 56) + buf_set_byte(b, 3072 + 5, 46) + buf_set_byte(b, 3072 + 6, 56)) in
    let ok2 = (_w2 != 999999999 && parse_ipv4_mem(b, 3072, 7) != 0 && is_forbidden_v4(rd64(b, 104)) == 0) ? 1 : 0 in
    (ok1 == 0 || ok2 == 0) ? 1 : (
      let _z = iterate(sha_blk_zero_step, 32, b) in
      let _sb = buf_set_byte(_z, 1052928 + 1, 32) in
      let lzb = _sb != 999999999 ? leading_zero_bits(_z, 1052928) : 0 in
      lzb != 10 ? 1 : (let _o = wr_ok_selftest(b) in _o != 999999999 ? 0 : 0)
    )
  );

// === pow-clz <hex64> ===
effect(mmap)
fn load_hex64_step(b:int, i:int) -> int =
  let hi = hex_val(cli_argv_byte(rd64(b, 208), i * 2)) in
  let lo = hex_val(cli_argv_byte(rd64(b, 208), i * 2 + 1)) in
  buf_set_byte(b, 1052928 + i, (hi << 4) | lo) != 999999999 ? b : b;

effect(mmap, write)
fn cmd_pow_clz(b:int) -> int =
  is_hex64_lower_argv(b, 2) == 0 ? (let _e = wr_err_hex64(b) in _e != 999999999 ? 1 : 1) : (
    let _z = wr64(b, 208, 2) in
    let _b1 = _z != 999999999 ? iterate(load_hex64_step, 32, b) : b in
    let lzb = leading_zero_bits(_b1, 1052928) in
    let _o = out_reset(_b1) + out_u64(_b1, lzb) + out_byte(_b1, 10) in
    _o != 999999999 ? out_flush(_b1, 1) : 0
  );

// === pow-verify <salt> <nonce> <bits> ===
effect(mmap)
fn salt_chk_step(b:int, i:int) -> int =
  is_lower_hex(cli_argv_byte(2, i)) == 0 ? (wr64(b, 200, 0) != 999999999 ? b : b) : b;

effect(mmap, write)
fn cmd_pow_verify(b:int) -> int =
  parse_u64_argv(b, 4) == 0 ? (let _e = wr_err_bits(b) in _e != 999999999 ? 1 : 1) : (
    let bits = rd64(b, 216) in
    (bits < 1 || bits > 32) ? (let _e = wr_err_bits(b) in _e != 999999999 ? 1 : 1) : (
      let _zs = wr64(b, 200, 1) in
      let _bs = (argv_len(b, 2) == 16 && _zs != 999999999) ? iterate(salt_chk_step, 16, b) : b in
      (argv_len(b, 2) != 16 || rd64(_bs, 200) == 0) ? (let _e = wr_err_salt(_bs) in _e != 999999999 ? 1 : 1) : (
        let nlen = argv_len(b, 3) in
        (nlen == 0 || nlen > 64) ? (let _e = wr_err_nonce(_bs) in _e != 999999999 ? 1 : 1) : (
          let _zm = wr64(_bs, 88, 4096) in
          let _m1 = _zm != 999999999 ? msg_append_argv(_bs, 2) : 0 in
          let _m2 = _m1 != 999999999 ? buf_set_byte(_bs, rd64(_bs, 88), 58) : 0 in
          let _m3 = _m2 != 999999999 ? wr64(_bs, 88, rd64(_bs, 88) + 1) : 0 in
          let _m4 = _m3 != 999999999 ? msg_append_argv(_bs, 3) : 0 in
          let _sh = _m4 != 999999999 ? sha256_compute(_bs, 4096, rd64(_bs, 88) - 4096) : 0 in
          let lzb = _sh != 999999999 ? leading_zero_bits(_bs, 1536) : 0 in
          lzb < bits ? (let _e = wr_reject_nl(_bs) in _e != 999999999 ? 1 : 1) : (
            let _o = out_reset(_bs) + out_byte(_bs, 79) + out_byte(_bs, 75) + out_byte(_bs, 32) + out_u64(_bs, lzb) + out_byte(_bs, 10) in
            _o != 999999999 ? out_flush(_bs, 1) : 0
          )
        )
      )
    )
  );

// === totp-code <base32> <at_sec> ===
effect(mmap, write)
fn cmd_totp_code(b:int) -> int =
  base32_decode_argv(b, 2) == 0 ? (let _e = wr_err_base32(b) in _e != 999999999 ? 1 : 1) : (
    let slen = rd64(b, 192) in
    parse_u64_argv(b, 3) == 0 ? (let _e = wr_err_at_sec(b) in _e != 999999999 ? 1 : 1) : (
      let at_sec = rd64(b, 216) in
      let _h = hotp_6(b, 2688, slen, at_sec / 30) in
      let _o = _h != 999999999 ? (out_reset(b) + out_mem(b, 1052672, 6) + out_byte(b, 10)) : 0 in
      _o != 999999999 ? out_flush(b, 1) : 0
    )
  );

// === totp-verify <base32> <code> <window> <at_sec> ===
effect(mmap)
fn totp_ver_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let win = rd64(b, 128) in
    let d = i - win in
    let cnt = rd64(b, 136) + d in
    cnt < 0 ? b : (
      let _h = hotp_6(b, 2688, rd64(b, 192), cnt) in
      let eq = (_h != 999999999
        && buf_byte(b, 1052672 + 0) == cli_argv_byte(3, 0)
        && buf_byte(b, 1052672 + 1) == cli_argv_byte(3, 1)
        && buf_byte(b, 1052672 + 2) == cli_argv_byte(3, 2)
        && buf_byte(b, 1052672 + 3) == cli_argv_byte(3, 3)
        && buf_byte(b, 1052672 + 4) == cli_argv_byte(3, 4)
        && buf_byte(b, 1052672 + 5) == cli_argv_byte(3, 5)) ? 1 : 0 in
      eq != 0 ? (wr64(b, 24, 1) + wr64(b, 144, cnt) != 999999999 ? b : b) : b
    )
  );

effect(mmap, write)
fn wr_fail_nl(b:int) -> int =
  let _o = out_reset(b) + out_byte(b, 70) + out_byte(b, 65) + out_byte(b, 73) + out_byte(b, 76) + out_byte(b, 10) in
  _o != 999999999 ? out_flush(b, 1) : 0;

effect(mmap, write)
fn cmd_totp_verify(b:int) -> int =
  argv_len(b, 3) != 6 ? (let _e = wr_fail_nl(b) in _e != 999999999 ? 1 : 1) : (
    base32_decode_argv(b, 2) == 0 ? (let _e = wr_err_base32(b) in _e != 999999999 ? 1 : 1) : (
      let slen = rd64(b, 192) in
      parse_i64_argv(b, 4) == 0 ? (let _e = wr_err_window(b) in _e != 999999999 ? 1 : 1) : (
        let win = rd64(b, 216) in
        (win < 0 || win > 10) ? (let _e = wr_err_window(b) in _e != 999999999 ? 1 : 1) : (
          parse_u64_argv(b, 5) == 0 ? (let _e = wr_err_at_sec(b) in _e != 999999999 ? 1 : 1) : (
            let cnt = rd64(b, 216) / 30 in
            let _z = wr64(b, 24, 0) + wr64(b, 128, win) + wr64(b, 136, cnt) + wr64(b, 192, slen) in
            let _bf = _z != 999999999 ? iterate(totp_ver_step, win * 2 + 1, b) : b in
            rd64(_bf, 24) == 0 ? (let _e = wr_fail_nl(_bf) in _e != 999999999 ? 1 : 1) : (
              let _o = out_reset(_bf) + out_byte(_bf, 79) + out_byte(_bf, 75) + out_byte(_bf, 32) + out_i64(_bf, rd64(_bf, 144)) + out_byte(_bf, 10) in
              _o != 999999999 ? out_flush(_bf, 1) : 0
            )
          )
        )
      )
    )
  );

effect(mmap)
fn trim_l_step(b:int, _i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let l = rd64(b, 128) in
    let r = rd64(b, 136) in
    (l < r && is_ws(buf_byte(b, 81920 + l)) != 0) ? (wr64(b, 128, l + 1) != 999999999 ? b : b)
                                                  : (wr64(b, 24, 1) != 999999999 ? b : b)
  );

effect(mmap)
fn trim_r_step(b:int, _i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let l = rd64(b, 128) in
    let r = rd64(b, 136) in
    (r > l && is_ws(buf_byte(b, 81920 + r - 1)) != 0) ? (wr64(b, 136, r - 1) != 999999999 ? b : b)
                                                      : (wr64(b, 24, 1) != 999999999 ? b : b)
  );

// === secret-file-check <path> ===
effect(mmap, openat, fstat, read, write, close)
fn cmd_secret_file_check(b:int) -> int =
  let euid = get_euid_proc(b) in
  let pl = euid >= 0 ? copy_argv(b, 2, 12288, 4095) : -1 in
  pl < 0 ? (let _e = wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
    let fd = sys_openat(-100, b + 12288, 655360, 0) in
    (fd < 0 || euid < 0) ? (let _e = (fd >= 0 ? sys_close(fd) : 0) + wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
      let fb = sys_fstat(fd, b + 512) in
      fb != 0 ? (let _e = sys_close(fd) + wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
        let b_dev = rd64(b, 512 + 0) in
        let b_ino = rd64(b, 512 + 8) in
        let b_nlink = rd64(b, 512 + 16) in
        let b_mode = rd32le(b, 512 + 24) in
        let b_uid = rd32le(b, 512 + 28) in
        let b_size = rd64(b, 512 + 48) in
        let bad = ((b_mode & 61440) != 32768 || (b_mode & 63) != 0 || b_uid != euid || b_nlink != 1 || b_size < 1 || b_size > 4096) ? 1 : 0 in
        bad != 0 ? (let _e = sys_close(fd) + wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
          let rerr = read_all_fd(b, fd, 81920, 4097) in
          let tot = rd64(b, 216) in
          let fa = sys_fstat(fd, b + 256) in
          let _cl = sys_close(fd) in
          let same = (fa == 0
            && rd64(b, 256 + 0) == b_dev
            && rd64(b, 256 + 8) == b_ino
            && rd64(b, 256 + 16) == b_nlink
            && rd32le(b, 256 + 24) == b_mode
            && rd32le(b, 256 + 28) == b_uid
            && rd64(b, 256 + 48) == b_size
            && tot == b_size) ? 1 : 0 in
          (rerr != 0 || same == 0 || _cl == 999999999) ? (let _e = wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
            // trim whitespace from file_buf[0..tot]
            let _zt = wr64(b, 24, 0) + wr64(b, 128, 0) + wr64(b, 136, tot) in
            let _bt1 = _zt != 999999999 ? iterate(trim_l_step, tot, b) : b in
            let _zt2 = wr64(_bt1, 24, 0) in
            let _bt2 = _zt2 != 999999999 ? iterate(trim_r_step, rd64(_bt1, 136) - rd64(_bt1, 128), _bt1) : _bt1 in
            let trimmed = rd64(_bt2, 136) - rd64(_bt2, 128) in
            trimmed == 0 ? (let _e = wr_reject_nl(_bt2) in _e != 999999999 ? 1 : 1) : (
              let _o = out_reset(_bt2) + out_byte(_bt2, 79) + out_byte(_bt2, 75) + out_byte(_bt2, 32) + out_u64(_bt2, trimmed) + out_byte(_bt2, 10) in
              _o != 999999999 ? out_flush(_bt2, 1) : 0
            )
          )
        )
      )
    )
  );

// === ratelimit-limit <group> ===
effect(mmap, write)
fn cmd_ratelimit_limit(b:int) -> int =
  ((argv_len(b, 2) == 4 && cli_argv_byte(2, 0) == 97 && cli_argv_byte(2, 1) == 117 && cli_argv_byte(2, 2) == 116 && cli_argv_byte(2, 3) == 104)) ? out_pair_u64(b, 20, 10) : (((argv_len(b, 2) == 3 && cli_argv_byte(2, 0) == 97 && cli_argv_byte(2, 1) == 112 && cli_argv_byte(2, 2) == 105)) ? out_pair_u64(b, 100, 10) : (((argv_len(b, 2) == 11 && cli_argv_byte(2, 0) == 97 && cli_argv_byte(2, 1) == 112 && cli_argv_byte(2, 2) == 105 && cli_argv_byte(2, 3) == 95 && cli_argv_byte(2, 4) == 105 && cli_argv_byte(2, 5) == 110 && cli_argv_byte(2, 6) == 103 && cli_argv_byte(2, 7) == 114 && cli_argv_byte(2, 8) == 101 && cli_argv_byte(2, 9) == 115 && cli_argv_byte(2, 10) == 115)) ? out_pair_u64(b, 6000, 10) : (((argv_len(b, 2) == 14 && cli_argv_byte(2, 0) == 97 && cli_argv_byte(2, 1) == 112 && cli_argv_byte(2, 2) == 105 && cli_argv_byte(2, 3) == 95 && cli_argv_byte(2, 4) == 99 && cli_argv_byte(2, 5) == 114 && cli_argv_byte(2, 6) == 101 && cli_argv_byte(2, 7) == 100 && cli_argv_byte(2, 8) == 101 && cli_argv_byte(2, 9) == 110 && cli_argv_byte(2, 10) == 116 && cli_argv_byte(2, 11) == 105 && cli_argv_byte(2, 12) == 97 && cli_argv_byte(2, 13) == 108)) ? out_pair_u64(b, 300, 10) : (((argv_len(b, 2) == 11 && cli_argv_byte(2, 0) == 97 && cli_argv_byte(2, 1) == 112 && cli_argv_byte(2, 2) == 105 && cli_argv_byte(2, 3) == 95 && cli_argv_byte(2, 4) == 115 && cli_argv_byte(2, 5) == 101 && cli_argv_byte(2, 6) == 115 && cli_argv_byte(2, 7) == 115 && cli_argv_byte(2, 8) == 105 && cli_argv_byte(2, 9) == 111 && cli_argv_byte(2, 10) == 110)) ? out_pair_u64(b, 300, 10) : (((argv_len(b, 2) == 5 && cli_argv_byte(2, 0) == 109 && cli_argv_byte(2, 1) == 101 && cli_argv_byte(2, 2) == 100 && cli_argv_byte(2, 3) == 105 && cli_argv_byte(2, 4) == 97)) ? out_pair_u64(b, 240, 10) : (((argv_len(b, 2) == 4 && cli_argv_byte(2, 0) == 115 && cli_argv_byte(2, 1) == 121 && cli_argv_byte(2, 2) == 110 && cli_argv_byte(2, 3) == 99)) ? out_pair_u64(b, 300, 10) : (((argv_len(b, 2) == 16 && cli_argv_byte(2, 0) == 117 && cli_argv_byte(2, 1) == 115 && cli_argv_byte(2, 2) == 101 && cli_argv_byte(2, 3) == 114 && cli_argv_byte(2, 4) == 112 && cli_argv_byte(2, 5) == 111 && cli_argv_byte(2, 6) == 108 && cli_argv_byte(2, 7) == 108 && cli_argv_byte(2, 8) == 95 && cli_argv_byte(2, 9) == 105 && cli_argv_byte(2, 10) == 110 && cli_argv_byte(2, 11) == 103 && cli_argv_byte(2, 12) == 114 && cli_argv_byte(2, 13) == 101 && cli_argv_byte(2, 14) == 115 && cli_argv_byte(2, 15) == 115)) ? out_pair_u64(b, 6000, 10) : (((argv_len(b, 2) == 19 && cli_argv_byte(2, 0) == 117 && cli_argv_byte(2, 1) == 115 && cli_argv_byte(2, 2) == 101 && cli_argv_byte(2, 3) == 114 && cli_argv_byte(2, 4) == 112 && cli_argv_byte(2, 5) == 111 && cli_argv_byte(2, 6) == 108 && cli_argv_byte(2, 7) == 108 && cli_argv_byte(2, 8) == 95 && cli_argv_byte(2, 9) == 99 && cli_argv_byte(2, 10) == 114 && cli_argv_byte(2, 11) == 101 && cli_argv_byte(2, 12) == 100 && cli_argv_byte(2, 13) == 101 && cli_argv_byte(2, 14) == 110 && cli_argv_byte(2, 15) == 116 && cli_argv_byte(2, 16) == 105 && cli_argv_byte(2, 17) == 97 && cli_argv_byte(2, 18) == 108)) ? out_pair_u64(b, 80, 10) : (((argv_len(b, 2) == 8 && cli_argv_byte(2, 0) == 117 && cli_argv_byte(2, 1) == 115 && cli_argv_byte(2, 2) == 101 && cli_argv_byte(2, 3) == 114 && cli_argv_byte(2, 4) == 112 && cli_argv_byte(2, 5) == 111 && cli_argv_byte(2, 6) == 108 && cli_argv_byte(2, 7) == 108)) ? out_pair_u64(b, 120, 10) : (((argv_len(b, 2) == 15 && cli_argv_byte(2, 0) == 98 && cli_argv_byte(2, 1) == 111 && cli_argv_byte(2, 2) == 116 && cli_argv_byte(2, 3) == 112 && cli_argv_byte(2, 4) == 111 && cli_argv_byte(2, 5) == 108 && cli_argv_byte(2, 6) == 108 && cli_argv_byte(2, 7) == 95 && cli_argv_byte(2, 8) == 105 && cli_argv_byte(2, 9) == 110 && cli_argv_byte(2, 10) == 103 && cli_argv_byte(2, 11) == 114 && cli_argv_byte(2, 12) == 101 && cli_argv_byte(2, 13) == 115 && cli_argv_byte(2, 14) == 115)) ? out_pair_u64(b, 6000, 10) : (((argv_len(b, 2) == 18 && cli_argv_byte(2, 0) == 98 && cli_argv_byte(2, 1) == 111 && cli_argv_byte(2, 2) == 116 && cli_argv_byte(2, 3) == 112 && cli_argv_byte(2, 4) == 111 && cli_argv_byte(2, 5) == 108 && cli_argv_byte(2, 6) == 108 && cli_argv_byte(2, 7) == 95 && cli_argv_byte(2, 8) == 99 && cli_argv_byte(2, 9) == 114 && cli_argv_byte(2, 10) == 101 && cli_argv_byte(2, 11) == 100 && cli_argv_byte(2, 12) == 101 && cli_argv_byte(2, 13) == 110 && cli_argv_byte(2, 14) == 116 && cli_argv_byte(2, 15) == 105 && cli_argv_byte(2, 16) == 97 && cli_argv_byte(2, 17) == 108)) ? out_pair_u64(b, 80, 10) : (((argv_len(b, 2) == 7 && cli_argv_byte(2, 0) == 98 && cli_argv_byte(2, 1) == 111 && cli_argv_byte(2, 2) == 116 && cli_argv_byte(2, 3) == 112 && cli_argv_byte(2, 4) == 111 && cli_argv_byte(2, 5) == 108 && cli_argv_byte(2, 6) == 108)) ? out_pair_u64(b, 120, 10) : (((argv_len(b, 2) == 8 && cli_argv_byte(2, 0) == 100 && cli_argv_byte(2, 1) == 111 && cli_argv_byte(2, 2) == 119 && cli_argv_byte(2, 3) == 110 && cli_argv_byte(2, 4) == 108 && cli_argv_byte(2, 5) == 111 && cli_argv_byte(2, 6) == 97 && cli_argv_byte(2, 7) == 100)) ? out_pair_u64(b, 120, 10) : (((argv_len(b, 2) == 6 && cli_argv_byte(2, 0) == 117 && cli_argv_byte(2, 1) == 112 && cli_argv_byte(2, 2) == 108 && cli_argv_byte(2, 3) == 111 && cli_argv_byte(2, 4) == 97 && cli_argv_byte(2, 5) == 100)) ? out_pair_u64(b, 10, 60) : (wr_err_group(b) != 999999999 ? 1 : 1)))))))))))))));

// === ratelimit-refill <tok> <elapsed_ms> <cap> <win> ===
effect(mmap, write)
fn cmd_ratelimit_refill(b:int) -> int =
  let ok1 = parse_u64_argv(b, 2) in
  let _s1 = ok1 != 0 ? wr64(b, 1053080, rd64(b, 216)) : 0 in
  let ok2 = _s1 != 999999999 ? parse_i64_argv(b, 3) : 0 in
  let _s2 = ok2 != 0 ? wr64(b, 1053088, rd64(b, 216)) : 0 in
  let ok3 = _s2 != 999999999 ? parse_u64_argv(b, 4) : 0 in
  let _s3 = ok3 != 0 ? wr64(b, 1053096, rd64(b, 216)) : 0 in
  let ok4 = _s3 != 999999999 ? parse_u64_argv(b, 5) : 0 in
  let _s4 = ok4 != 0 ? wr64(b, 1053104, rd64(b, 216)) : 0 in
  let tok = rd64(b, 1053080) in
  let el  = rd64(b, 1053088) in
  let cap = rd64(b, 1053096) in
  let win = rd64(b, 1053104) in
  (_s4 == 999999999 || ok1 == 0 || ok2 == 0 || ok3 == 0 || ok4 == 0 || win == 0) ? (let _e = wr_err_args(b) in _e != 999999999 ? 1 : 1) : (
    let _mt = u64_mul_u128(b, cap, 1000) in
    let _sm = _mt != 999999999 ? (wr64(b, 1053112, rd64(b, 152)) + wr64(b, 1053120, rd64(b, 160))) : 0 in
    let _cur = (_sm != 999999999 && el > 0) ? (
      let _p = u64_mul_u128(b, el, cap) in
      let _d = _p != 999999999 ? u128_divmod_u64(b, rd64(b, 152), rd64(b, 160), win) : 0 in
      _d != 999999999 ? u128_add(b, tok, 0, rd64(b, 152), rd64(b, 160)) : 0
    ) : (wr64(b, 152, tok) + wr64(b, 160, 0)) in
    let mlo = rd64(b, 1053112) in let mhi = rd64(b, 1053120) in
    let clo = _cur != 999999999 ? rd64(b, 152) : 0 in let chi = _cur != 999999999 ? rd64(b, 160) : 0 in
    let gt = u128_gt(clo, chi, mlo, mhi) in
    let flo = gt != 0 ? mlo : clo in
    let fhi = gt != 0 ? mhi : chi in
    let _o = out_reset(b) + out_u128(b, flo, fhi) + out_byte(b, 10) in
    _o != 999999999 ? out_flush(b, 1) : 0
  );

// === ratelimit-ttl <cap> <win> <tok> ===
effect(mmap, write)
fn cmd_ratelimit_ttl(b:int) -> int =
  let ok1 = parse_u64_argv(b, 2) in
  let _s1 = ok1 != 0 ? wr64(b, 1053096, rd64(b, 216)) : 0 in
  let ok2 = _s1 != 999999999 ? parse_u64_argv(b, 3) : 0 in
  let _s2 = ok2 != 0 ? wr64(b, 1053104, rd64(b, 216)) : 0 in
  let ok3 = _s2 != 999999999 ? parse_u64_argv(b, 4) : 0 in
  let _s3 = ok3 != 0 ? wr64(b, 1053080, rd64(b, 216)) : 0 in
  let cap = rd64(b, 1053096) in
  let win = rd64(b, 1053104) in
  let tok = rd64(b, 1053080) in
  (_s3 == 999999999 || ok1 == 0 || ok2 == 0 || ok3 == 0 || cap == 0) ? (let _e = wr_err_args(b) in _e != 999999999 ? 1 : 1) : (
    let _mt = u64_mul_u128(b, cap, 1000) in
    let _sm = _mt != 999999999 ? (wr64(b, 1053112, rd64(b, 152)) + wr64(b, 1053120, rd64(b, 160))) : 0 in
    let mlo = _sm != 999999999 ? rd64(b, 1053112) : 0 in
    let mhi = _sm != 999999999 ? rd64(b, 1053120) : 0 in
    let gt = u128_gt(tok, 0, mlo, mhi) in
    let blo = gt != 0 ? mlo : tok in
    let bhi = gt != 0 ? mhi : 0 in
    let _s = u128_sub(b, mlo, mhi, blo, bhi) in
    let _ss = _s != 999999999 ? (wr64(b, 1053128, rd64(b, 152)) + wr64(b, 1053136, rd64(b, 160))) : 0 in
    let _n = _ss != 999999999 ? u128_mul_u64(b, rd64(b, 1053128), rd64(b, 1053136), win) : 0 in
    let _sn = _n != 999999999 ? (wr64(b, 1053144, rd64(b, 152)) + wr64(b, 1053152, rd64(b, 160))) : 0 in
    let _a = _sn != 999999999 ? u128_add(b, rd64(b, 1053144), rd64(b, 1053152), cap - 1, 0) : 0 in
    let _sa = _a != 999999999 ? (wr64(b, 1053160, rd64(b, 152)) + wr64(b, 1053168, rd64(b, 160))) : 0 in
    let _d = _sa != 999999999 ? u128_divmod_u64(b, rd64(b, 1053160), rd64(b, 1053168), cap) : 0 in
    let _sd = _d != 999999999 ? (wr64(b, 1053176, rd64(b, 152)) + wr64(b, 1053184, rd64(b, 160))) : 0 in
    let rlo = _sd != 999999999 ? rd64(b, 1053176) : 0 in
    let rhi = _sd != 999999999 ? rd64(b, 1053184) : 0 in
    let flo = (rlo == 0 && rhi == 0) ? 1 : rlo in
    let _o = out_reset(b) + out_u128(b, flo, rhi) + out_byte(b, 10) in
    _o != 999999999 ? out_flush(b, 1) : 0
  );

// === reaction-normalize <emoji> ===
effect(mmap)
fn utf8_chk_step(b:int, _i:int) -> int =
  (rd64(b, 24) != 0 || rd64(b, 200) == 0) ? b : (
    let p = rd64(b, 128) in
    let r = rd64(b, 136) in
    p >= r ? (wr64(b, 24, 1) != 999999999 ? b : b) : (
      let b0 = buf_byte(b, 81920 + p) in
      let cp_adv = b0 < 128 ? ((b0 << 4) | 1)
        : (((b0 & 224) == 192 && p + 1 < r) ? ((((b0 & 31) << 6) | (buf_byte(b, 81920 + p + 1) & 63)) << 4 | 2)
        : (((b0 & 240) == 224 && p + 2 < r) ? ((((b0 & 15) << 12) | ((buf_byte(b, 81920 + p + 1) & 63) << 6) | (buf_byte(b, 81920 + p + 2) & 63)) << 4 | 3)
        : (((b0 & 248) == 240 && p + 3 < r) ? ((((b0 & 7) << 18) | ((buf_byte(b, 81920 + p + 1) & 63) << 12) | ((buf_byte(b, 81920 + p + 2) & 63) << 6) | (buf_byte(b, 81920 + p + 3) & 63)) << 4 | 4)
        : 0))) in
      cp_adv == 0 ? (wr64(b, 200, 0) != 999999999 ? b : b) : (
        let cp = cp_adv >> 4 in
        let adv = cp_adv & 15 in
        (cp <= 31 || cp == 127 || cp == 1564 || cp == 8206 || cp == 8207
         || (cp >= 8234 && cp <= 8238) || (cp >= 8294 && cp <= 8297))
          ? (wr64(b, 200, 0) != 999999999 ? b : b)
          : (wr64(b, 128, p + adv) + wr64(b, 144, rd64(b, 144) + 1) != 999999999 ? b : b)
      )
    )
  );

effect(mmap, write)
fn cmd_reaction_normalize(b:int) -> int =
  let ln = copy_argv(b, 2, 81920, 4095) in
  ln <= 0 ? (let _e = wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
    let _zt = wr64(b, 24, 0) + wr64(b, 128, 0) + wr64(b, 136, ln) in
    let _bt1 = _zt != 999999999 ? iterate(trim_l_step, ln, b) : b in
    let _zt2 = wr64(_bt1, 24, 0) in
    let _bt2 = _zt2 != 999999999 ? iterate(trim_r_step, rd64(_bt1, 136) - rd64(_bt1, 128), _bt1) : _bt1 in
    let l = rd64(_bt2, 128) in
    let r = rd64(_bt2, 136) in
    l >= r ? (let _e = wr_reject_nl(_bt2) in _e != 999999999 ? 1 : 1) : (
      let _zu = wr64(_bt2, 24, 0) + wr64(_bt2, 200, 1) + wr64(_bt2, 144, 0) in
      let _bu = _zu != 999999999 ? iterate(utf8_chk_step, r - l + 1, _bt2) : _bt2 in
      let cps = rd64(_bu, 144) in
      (rd64(_bu, 200) == 0 || cps > 16) ? (let _e = wr_reject_nl(_bu) in _e != 999999999 ? 1 : 1) : (
        let _o = out_reset(_bu) + out_byte(_bu, 79) + out_byte(_bu, 75) + out_byte(_bu, 32) + out_u64(_bu, cps) + out_byte(_bu, 10) in
        _o != 999999999 ? out_flush(_bu, 1) : 0
      )
    )
  );

// === reaction-page-int <ignored> <raw> <fallback> <allow_zero> ===
effect(mmap, write)
fn cmd_reaction_page_int(b:int) -> int =
  let okf = parse_u64_argv(b, 4) in let fb = rd64(b, 216) in
  let oka = parse_u64_argv(b, 5) in let az = rd64(b, 216) in
  (okf == 0 || oka == 0) ? 1 : (
    (argv_len(b, 3) == 4 && cli_argv_byte(3, 0) == 110 && cli_argv_byte(3, 1) == 117 && cli_argv_byte(3, 2) == 108 && cli_argv_byte(3, 3) == 108) ? (
      let _o = out_reset(b) + out_u64(b, fb) + out_byte(b, 10) in
      _o != 999999999 ? out_flush(b, 1) : 0
    ) : (
      let rlen = argv_len(b, 3) in
      rlen == 0 ? (let _e = wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
        (az != 0 && (argv_len(b, 3) == 1 && cli_argv_byte(3, 0) == 48)) ? (let _o = wr_0_nl(b) in _o != 999999999 ? 0 : 0) : (
          let c0 = cli_argv_byte(3, 0) in
          (c0 < 49 || c0 > 57) ? (let _e = wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
            (parse_u64_argv(b, 3) == 0 || u64_lt(9007199254740991, rd64(b, 216)) != 0)
              ? (let _e = wr_reject_nl(b) in _e != 999999999 ? 1 : 1)
              : (let _o = out_reset(b) + out_u64(b, rd64(b, 216)) + out_byte(b, 10) in _o != 999999999 ? out_flush(b, 1) : 0)
          )
        )
      )
    )
  );

// === pay-limit <level> <TX|DAILY> ===
effect(mmap, write)
fn cmd_pay_limit(b:int) -> int =
  let ok = parse_u64_argv(b, 2) in
  let lvl = ok != 0 ? rd64(b, 216) : 0 in
  let sl = (lvl == 1 || lvl == 2) ? lvl : 0 in
  let is_tx = (argv_len(b, 3) == 2 && cli_argv_byte(3, 0) == 84 && cli_argv_byte(3, 1) == 88) ? 1 : 0 in
  let is_dy = (argv_len(b, 3) == 5 && cli_argv_byte(3, 0) == 68 && cli_argv_byte(3, 1) == 65 && cli_argv_byte(3, 2) == 73 && cli_argv_byte(3, 3) == 76 && cli_argv_byte(3, 4) == 89) ? 1 : 0 in
  (is_tx == 0 && is_dy == 0) ? (let _e = wr_err_kind(b) in _e != 999999999 ? 1 : 1) : (
    let usd = is_tx != 0 ? (sl == 0 ? 200 : (sl == 1 ? 1000 : 10000))
                         : (sl == 0 ? 1000 : (sl == 1 ? 5000 : 50000)) in
    let _o = out_reset(b) + out_u64(b, usd * 1000000000) + out_byte(b, 10) in
    _o != 999999999 ? out_flush(b, 1) : 0
  );

// === solvency-* ===
effect(mmap, write)
fn emit_solv_hash_sum(b:int, slo:int, shi:int) -> int =
  let _sh = sha256_compute(b, 4096, rd64(b, 88) - 4096) in
  let _o = _sh != 999999999 ? (out_reset(b) + out_mem(b, 1600, 64) + out_byte(b, 32) + out_u128(b, slo, shi) + out_byte(b, 10)) : 0 in
  _o != 999999999 ? out_flush(b, 1) : 0;

effect(mmap, write)
fn cmd_solvency_leaf(b:int) -> int =
  is_hex64_lower_argv(b, 3) == 0 ? (let _e = wr_err_hash(b) in _e != 999999999 ? 1 : 1) : (
    parse_u128_argv(b, 4) == 0 ? (let _e = wr_err_amount(b) in _e != 999999999 ? 1 : 1) : (
      let alo = rd64(b, 152) in let ahi = rd64(b, 160) in
      (alo == 0 && ahi == 0) ? (let _e = wr_err_amount(b) in _e != 999999999 ? 1 : 1) : (
        let _z = wr64(b, 88, 4096) + msg_solv_leaf_p1(b) + msg_append_argv(b, 2) + msg_solv_leaf_p2(b) + msg_append_argv(b, 3) + msg_solv_leaf_p3(b) + msg_append_u128(b, alo, ahi) + msg_solv_end(b) in
        _z != 999999999 ? emit_solv_hash_sum(b, alo, ahi) : 0
      )
    )
  );

effect(mmap, write)
fn cmd_solvency_node(b:int) -> int =
  let h1 = is_hex64_lower_argv(b, 2) in
  let h2 = is_hex64_lower_argv(b, 4) in
  let ok1 = parse_u128_argv(b, 3) in let llo = rd64(b, 152) in let lhi = rd64(b, 160) in
  let ok2 = parse_u128_argv(b, 5) in let rlo = rd64(b, 152) in let rhi = rd64(b, 160) in
  (h1 == 0 || h2 == 0 || ok1 == 0 || ok2 == 0) ? (let _e = wr_err_node(b) in _e != 999999999 ? 1 : 1) : (
    let _sa = u128_add(b, llo, lhi, rlo, rhi) in
    let slo = rd64(b, 152) in let shi = rd64(b, 160) in
    let _z = _sa + wr64(b, 88, 4096) + msg_solv_node_p1(b) + msg_append_argv(b, 2) + msg_solv_node_p2(b) + msg_append_u128(b, llo, lhi) + msg_solv_node_p3(b) + msg_append_argv(b, 4) + msg_solv_node_p4(b) + msg_append_u128(b, rlo, rhi) + msg_solv_end(b) in
    _z != 999999999 ? emit_solv_hash_sum(b, slo, shi) : 0
  );

effect(mmap, write)
fn cmd_solvency_unary(b:int) -> int =
  let h1 = is_hex64_lower_argv(b, 2) in
  let ok1 = parse_u128_argv(b, 3) in let clo = rd64(b, 152) in let chi = rd64(b, 160) in
  (h1 == 0 || ok1 == 0) ? (let _e = wr_err_unary(b) in _e != 999999999 ? 1 : 1) : (
    let _z = wr64(b, 88, 4096) + msg_solv_unary_p1(b) + msg_append_argv(b, 2) + msg_solv_unary_p2(b) + msg_append_u128(b, clo, chi) + msg_solv_end(b) in
    _z != 999999999 ? emit_solv_hash_sum(b, clo, chi) : 0
  );

effect(mmap, write)
fn cmd_solvency_empty(b:int) -> int =
  let _z = wr64(b, 88, 4096) + msg_solv_empty_p1(b) + msg_append_argv(b, 2) + msg_solv_end(b) in
  _z != 999999999 ? emit_solv_hash_sum(b, 0, 0) : 0;

// === username-check <name> ===
effect(mmap)
fn uname_low_step(b:int, i:int) -> int =
  let c = to_lower_ascii(cli_argv_byte(2, i)) in
  let ok = i == 0 ? ((c >= 97 && c <= 122) ? 1 : 0)
                  : (((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0) in
  ok == 0 ? (wr64(b, 200, 0) != 999999999 ? b : b)
          : (buf_set_byte(b, 3072 + i, c) != 999999999 ? b : b);

effect(mmap, write)
fn cmd_username_check(b:int) -> int =
  let ln = argv_len(b, 2) in
  (ln < 4 || ln > 32) ? (let _e = wr_invalid_nl(b) in _e != 999999999 ? 1 : 1) : (
    let _z = wr64(b, 200, 1) in
    let _b = _z != 999999999 ? iterate(uname_low_step, ln, b) : b in
    rd64(_b, 200) == 0 ? (let _e = wr_invalid_nl(_b) in _e != 999999999 ? 1 : 1) : (
      let _n0 = buf_set_byte(_b, 3072 + ln, 0) in
      (_n0 != 999999999 && is_reserved_username(_b, ln) != 0) ? (let _e = wr_reserved_nl(_b) in _e != 999999999 ? 1 : 1) : (
        let _o = out_reset(_b) + out_byte(_b, 79) + out_byte(_b, 75) + out_byte(_b, 32) + out_mem(_b, 3072, ln) + out_byte(_b, 10) in
        _o != 999999999 ? out_flush(_b, 1) : 0
      )
    )
  );

// === msg-kind-mime <kind> <mime> ===
effect(mmap)
fn mime_low_step(b:int, i:int) -> int =
  buf_set_byte(b, 3072 + i, to_lower_ascii(cli_argv_byte(3, i))) != 999999999 ? b : b;

effect(mmap, write)
fn cmd_msg_kind_mime(b:int) -> int =
  let raw_ln = argv_len(b, 3) in
  let ln = raw_ln > 127 ? 127 : raw_ln in
  let _b = iterate(mime_low_step, ln, b) in
  let is_ph = ((argv_len(b, 2) == 5 && cli_argv_byte(2, 0) == 112 && cli_argv_byte(2, 1) == 104 && cli_argv_byte(2, 2) == 111 && cli_argv_byte(2, 3) == 116 && cli_argv_byte(2, 4) == 111)) ? 1 : 0 in
  let is_vi = ((argv_len(b, 2) == 5 && cli_argv_byte(2, 0) == 118 && cli_argv_byte(2, 1) == 105 && cli_argv_byte(2, 2) == 100 && cli_argv_byte(2, 3) == 101 && cli_argv_byte(2, 4) == 111)) ? 1 : 0 in
  let is_vo = ((argv_len(b, 2) == 5 && cli_argv_byte(2, 0) == 118 && cli_argv_byte(2, 1) == 111 && cli_argv_byte(2, 2) == 105 && cli_argv_byte(2, 3) == 99 && cli_argv_byte(2, 4) == 101)) ? 1 : 0 in
  let is_au = ((argv_len(b, 2) == 5 && cli_argv_byte(2, 0) == 97 && cli_argv_byte(2, 1) == 117 && cli_argv_byte(2, 2) == 100 && cli_argv_byte(2, 3) == 105 && cli_argv_byte(2, 4) == 111)) ? 1 : 0 in
  let ok_im = (((ln) >= 6 && buf_byte(b, 3072 + 0) == 105 && buf_byte(b, 3072 + 1) == 109 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 103 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 47)) ? 1 : 0 in
  let ok_vi = (((ln) >= 6 && buf_byte(b, 3072 + 0) == 118 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 100 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 111 && buf_byte(b, 3072 + 5) == 47)) ? 1 : 0 in
  let ok_au = (((ln) >= 6 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 100 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 111 && buf_byte(b, 3072 + 5) == 47)) ? 1 : 0 in
  let bad = ((is_ph != 0 && ok_im == 0) || (is_vi != 0 && ok_vi == 0) || ((is_vo != 0 || is_au != 0) && ok_au == 0)) ? 1 : 0 in
  bad != 0 ? (let _e = wr_reject_nl(_b) in _e != 999999999 ? 1 : 1)
           : (let _o = wr_ok_nl(_b) in _o != 999999999 ? 0 : 0);

// === msg-physical-kind <kind> ===
effect(mmap, write)
fn cmd_msg_physical_kind(b:int) -> int =
  ((argv_len(b, 2) == 4 && cli_argv_byte(2, 0) == 110 && cli_argv_byte(2, 1) == 111 && cli_argv_byte(2, 2) == 116 && cli_argv_byte(2, 3) == 101) || (argv_len(b, 2) == 7 && cli_argv_byte(2, 0) == 99 && cli_argv_byte(2, 1) == 111 && cli_argv_byte(2, 2) == 110 && cli_argv_byte(2, 3) == 116 && cli_argv_byte(2, 4) == 97 && cli_argv_byte(2, 5) == 99 && cli_argv_byte(2, 6) == 116) || (argv_len(b, 2) == 8 && cli_argv_byte(2, 0) == 108 && cli_argv_byte(2, 1) == 111 && cli_argv_byte(2, 2) == 99 && cli_argv_byte(2, 3) == 97 && cli_argv_byte(2, 4) == 116 && cli_argv_byte(2, 5) == 105 && cli_argv_byte(2, 6) == 111 && cli_argv_byte(2, 7) == 110))
    ? (let _o = wr_text_nl(b) in _o != 999999999 ? 0 : 0)
  : ((argv_len(b, 2) == 5 && cli_argv_byte(2, 0) == 97 && cli_argv_byte(2, 1) == 117 && cli_argv_byte(2, 2) == 100 && cli_argv_byte(2, 3) == 105 && cli_argv_byte(2, 4) == 111)
    ? (let _o = wr_file_nl(b) in _o != 999999999 ? 0 : 0)
  : (
    let ln = copy_argv(b, 2, 3072, 511) in
    let _o = out_reset(b) + out_mem(b, 3072, ln) + out_byte(b, 10) in
    _o != 999999999 ? out_flush(b, 1) : 0
  ));

// === msg-draft-gen <text> ===
effect(mmap, write)
fn cmd_msg_draft_gen(b:int) -> int =
  let ln = copy_argv(b, 2, 81920, 4095) in
  ln <= 0 ? (let _e = wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
    let _zt = wr64(b, 24, 0) + wr64(b, 128, 0) + wr64(b, 136, ln) in
    let _bt1 = _zt != 999999999 ? iterate(trim_l_step, ln, b) : b in
    let _zt2 = wr64(_bt1, 24, 0) in
    let _bt2 = _zt2 != 999999999 ? iterate(trim_r_step, rd64(_bt1, 136) - rd64(_bt1, 128), _bt1) : _bt1 in
    let l = rd64(_bt2, 128) in
    let tlen = rd64(_bt2, 136) - l in
    (tlen == 0 || tlen > 64) ? (let _e = wr_reject_nl(_bt2) in _e != 999999999 ? 1 : 1) : (
      let _o = out_reset(_bt2) + out_byte(_bt2, 79) + out_byte(_bt2, 75) + out_byte(_bt2, 32) + out_mem(_bt2, 81920 + l, tlen) + out_byte(_bt2, 10) in
      _o != 999999999 ? out_flush(_bt2, 1) : 0
    )
  );

// === netguard-ip <ip> ===
effect(mmap, write)
fn cmd_netguard_ip(b:int) -> int =
  let ln = copy_argv(b, 2, 3072, 255) in
  ln <= 0 ? (let _e = wr_forbidden_nl(b) in _e != 999999999 ? 1 : 1) : (
    parse_ipv4_mem(b, 3072, ln) != 0 ? (
      is_forbidden_v4(rd64(b, 104)) != 0 ? (let _e = wr_forbidden_nl(b) in _e != 999999999 ? 1 : 1)
                                         : (let _o = wr_allow_nl(b) in _o != 999999999 ? 0 : 0)
    ) : (
      parse_ipv6_mem(b, 3072, ln) != 0 ? (
        is_forbidden_v6(b) != 0 ? (let _e = wr_forbidden_nl(b) in _e != 999999999 ? 1 : 1)
                                : (let _o = wr_allow_nl(b) in _o != 999999999 ? 0 : 0)
      ) : (
        let _e = wr_forbidden_nl(b) in _e != 999999999 ? 1 : 1
      )
    )
  );

// === ops-lock-timeout <val> ===
effect(mmap, write)
fn cmd_ops_lock_timeout(b:int) -> int =
  (argv_len(b, 2) == 0 || parse_i64_argv(b, 2) == 0 || rd64(b, 216) < 0 || rd64(b, 216) > 3600)
    ? (let _o = wr_600_nl(b) in _o != 999999999 ? 0 : 0)
    : (let _o = out_reset(b) + out_i64(b, rd64(b, 216)) + out_byte(b, 10) in _o != 999999999 ? out_flush(b, 1) : 0);

// === dispatch (flat, zero deep nesting) ===
effect(mmap, openat, fstat, read, write, close)
fn dispatch_a(b:int, argc:int) -> int =
  let r0 = ((argv_len(b, 1) == 10 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 115 && cli_argv_byte(1, 3) == 101 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 102 && cli_argv_byte(1, 6) == 116 && cli_argv_byte(1, 7) == 101 && cli_argv_byte(1, 8) == 115 && cli_argv_byte(1, 9) == 116)) ? cmd_selftest(b) : -1 in
  let r1 = r0 >= 0 ? r0 : (((argv_len(b, 1) == 8 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 118 && cli_argv_byte(1, 3) == 101 && cli_argv_byte(1, 4) == 114 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 102 && cli_argv_byte(1, 7) == 121) && argc == 3) ? cmd_verify(b) : -1) in
  let r2 = r1 >= 0 ? r1 : (((argv_len(b, 1) == 7 && cli_argv_byte(1, 0) == 112 && cli_argv_byte(1, 1) == 111 && cli_argv_byte(1, 2) == 119 && cli_argv_byte(1, 3) == 45 && cli_argv_byte(1, 4) == 99 && cli_argv_byte(1, 5) == 108 && cli_argv_byte(1, 6) == 122) && argc == 3) ? cmd_pow_clz(b) : -1) in
  let r3 = r2 >= 0 ? r2 : (((argv_len(b, 1) == 10 && cli_argv_byte(1, 0) == 112 && cli_argv_byte(1, 1) == 111 && cli_argv_byte(1, 2) == 119 && cli_argv_byte(1, 3) == 45 && cli_argv_byte(1, 4) == 118 && cli_argv_byte(1, 5) == 101 && cli_argv_byte(1, 6) == 114 && cli_argv_byte(1, 7) == 105 && cli_argv_byte(1, 8) == 102 && cli_argv_byte(1, 9) == 121) && argc == 5) ? cmd_pow_verify(b) : -1) in
  let r4 = r3 >= 0 ? r3 : (((argv_len(b, 1) == 9 && cli_argv_byte(1, 0) == 116 && cli_argv_byte(1, 1) == 111 && cli_argv_byte(1, 2) == 116 && cli_argv_byte(1, 3) == 112 && cli_argv_byte(1, 4) == 45 && cli_argv_byte(1, 5) == 99 && cli_argv_byte(1, 6) == 111 && cli_argv_byte(1, 7) == 100 && cli_argv_byte(1, 8) == 101) && argc == 4) ? cmd_totp_code(b) : -1) in
  let r5 = r4 >= 0 ? r4 : (((argv_len(b, 1) == 11 && cli_argv_byte(1, 0) == 116 && cli_argv_byte(1, 1) == 111 && cli_argv_byte(1, 2) == 116 && cli_argv_byte(1, 3) == 112 && cli_argv_byte(1, 4) == 45 && cli_argv_byte(1, 5) == 118 && cli_argv_byte(1, 6) == 101 && cli_argv_byte(1, 7) == 114 && cli_argv_byte(1, 8) == 105 && cli_argv_byte(1, 9) == 102 && cli_argv_byte(1, 10) == 121) && argc == 6) ? cmd_totp_verify(b) : -1) in
  let r6 = r5 >= 0 ? r5 : (((argv_len(b, 1) == 17 && cli_argv_byte(1, 0) == 115 && cli_argv_byte(1, 1) == 101 && cli_argv_byte(1, 2) == 99 && cli_argv_byte(1, 3) == 114 && cli_argv_byte(1, 4) == 101 && cli_argv_byte(1, 5) == 116 && cli_argv_byte(1, 6) == 45 && cli_argv_byte(1, 7) == 102 && cli_argv_byte(1, 8) == 105 && cli_argv_byte(1, 9) == 108 && cli_argv_byte(1, 10) == 101 && cli_argv_byte(1, 11) == 45 && cli_argv_byte(1, 12) == 99 && cli_argv_byte(1, 13) == 104 && cli_argv_byte(1, 14) == 101 && cli_argv_byte(1, 15) == 99 && cli_argv_byte(1, 16) == 107) && argc == 3) ? cmd_secret_file_check(b) : -1) in
  let r7 = r6 >= 0 ? r6 : (((argv_len(b, 1) == 15 && cli_argv_byte(1, 0) == 114 && cli_argv_byte(1, 1) == 97 && cli_argv_byte(1, 2) == 116 && cli_argv_byte(1, 3) == 101 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 109 && cli_argv_byte(1, 7) == 105 && cli_argv_byte(1, 8) == 116 && cli_argv_byte(1, 9) == 45 && cli_argv_byte(1, 10) == 108 && cli_argv_byte(1, 11) == 105 && cli_argv_byte(1, 12) == 109 && cli_argv_byte(1, 13) == 105 && cli_argv_byte(1, 14) == 116) && argc == 3) ? cmd_ratelimit_limit(b) : -1) in
  let r8 = r7 >= 0 ? r7 : (((argv_len(b, 1) == 16 && cli_argv_byte(1, 0) == 114 && cli_argv_byte(1, 1) == 97 && cli_argv_byte(1, 2) == 116 && cli_argv_byte(1, 3) == 101 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 109 && cli_argv_byte(1, 7) == 105 && cli_argv_byte(1, 8) == 116 && cli_argv_byte(1, 9) == 45 && cli_argv_byte(1, 10) == 114 && cli_argv_byte(1, 11) == 101 && cli_argv_byte(1, 12) == 102 && cli_argv_byte(1, 13) == 105 && cli_argv_byte(1, 14) == 108 && cli_argv_byte(1, 15) == 108) && argc == 6) ? cmd_ratelimit_refill(b) : -1) in
  let r9 = r8 >= 0 ? r8 : (((argv_len(b, 1) == 13 && cli_argv_byte(1, 0) == 114 && cli_argv_byte(1, 1) == 97 && cli_argv_byte(1, 2) == 116 && cli_argv_byte(1, 3) == 101 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 109 && cli_argv_byte(1, 7) == 105 && cli_argv_byte(1, 8) == 116 && cli_argv_byte(1, 9) == 45 && cli_argv_byte(1, 10) == 116 && cli_argv_byte(1, 11) == 116 && cli_argv_byte(1, 12) == 108) && argc == 5) ? cmd_ratelimit_ttl(b) : -1) in
  r9;

effect(mmap, write)
fn dispatch_b0(b:int, argc:int) -> int =
  let r0 = ((argv_len(b, 1) == 18 && cli_argv_byte(1, 0) == 114 && cli_argv_byte(1, 1) == 101 && cli_argv_byte(1, 2) == 97 && cli_argv_byte(1, 3) == 99 && cli_argv_byte(1, 4) == 116 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 111 && cli_argv_byte(1, 7) == 110 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 110 && cli_argv_byte(1, 10) == 111 && cli_argv_byte(1, 11) == 114 && cli_argv_byte(1, 12) == 109 && cli_argv_byte(1, 13) == 97 && cli_argv_byte(1, 14) == 108 && cli_argv_byte(1, 15) == 105 && cli_argv_byte(1, 16) == 122 && cli_argv_byte(1, 17) == 101) && argc == 3) ? cmd_reaction_normalize(b) : -1 in
  let r1 = r0 >= 0 ? r0 : (((argv_len(b, 1) == 17 && cli_argv_byte(1, 0) == 114 && cli_argv_byte(1, 1) == 101 && cli_argv_byte(1, 2) == 97 && cli_argv_byte(1, 3) == 99 && cli_argv_byte(1, 4) == 116 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 111 && cli_argv_byte(1, 7) == 110 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 112 && cli_argv_byte(1, 10) == 97 && cli_argv_byte(1, 11) == 103 && cli_argv_byte(1, 12) == 101 && cli_argv_byte(1, 13) == 45 && cli_argv_byte(1, 14) == 105 && cli_argv_byte(1, 15) == 110 && cli_argv_byte(1, 16) == 116) && argc == 6) ? cmd_reaction_page_int(b) : -1) in
  let r2 = r1 >= 0 ? r1 : (((argv_len(b, 1) == 9 && cli_argv_byte(1, 0) == 112 && cli_argv_byte(1, 1) == 97 && cli_argv_byte(1, 2) == 121 && cli_argv_byte(1, 3) == 45 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 109 && cli_argv_byte(1, 7) == 105 && cli_argv_byte(1, 8) == 116) && argc == 4) ? cmd_pay_limit(b) : -1) in
  let r3 = r2 >= 0 ? r2 : (((argv_len(b, 1) == 13 && cli_argv_byte(1, 0) == 115 && cli_argv_byte(1, 1) == 111 && cli_argv_byte(1, 2) == 108 && cli_argv_byte(1, 3) == 118 && cli_argv_byte(1, 4) == 101 && cli_argv_byte(1, 5) == 110 && cli_argv_byte(1, 6) == 99 && cli_argv_byte(1, 7) == 121 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 108 && cli_argv_byte(1, 10) == 101 && cli_argv_byte(1, 11) == 97 && cli_argv_byte(1, 12) == 102) && argc == 5) ? cmd_solvency_leaf(b) : -1) in
  let r4 = r3 >= 0 ? r3 : (((argv_len(b, 1) == 13 && cli_argv_byte(1, 0) == 115 && cli_argv_byte(1, 1) == 111 && cli_argv_byte(1, 2) == 108 && cli_argv_byte(1, 3) == 118 && cli_argv_byte(1, 4) == 101 && cli_argv_byte(1, 5) == 110 && cli_argv_byte(1, 6) == 99 && cli_argv_byte(1, 7) == 121 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 110 && cli_argv_byte(1, 10) == 111 && cli_argv_byte(1, 11) == 100 && cli_argv_byte(1, 12) == 101) && argc == 6) ? cmd_solvency_node(b) : -1) in
  let r5 = r4 >= 0 ? r4 : (((argv_len(b, 1) == 14 && cli_argv_byte(1, 0) == 115 && cli_argv_byte(1, 1) == 111 && cli_argv_byte(1, 2) == 108 && cli_argv_byte(1, 3) == 118 && cli_argv_byte(1, 4) == 101 && cli_argv_byte(1, 5) == 110 && cli_argv_byte(1, 6) == 99 && cli_argv_byte(1, 7) == 121 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 117 && cli_argv_byte(1, 10) == 110 && cli_argv_byte(1, 11) == 97 && cli_argv_byte(1, 12) == 114 && cli_argv_byte(1, 13) == 121) && argc == 4) ? cmd_solvency_unary(b) : -1) in
  let r6 = r5 >= 0 ? r5 : (((argv_len(b, 1) == 14 && cli_argv_byte(1, 0) == 115 && cli_argv_byte(1, 1) == 111 && cli_argv_byte(1, 2) == 108 && cli_argv_byte(1, 3) == 118 && cli_argv_byte(1, 4) == 101 && cli_argv_byte(1, 5) == 110 && cli_argv_byte(1, 6) == 99 && cli_argv_byte(1, 7) == 121 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 101 && cli_argv_byte(1, 10) == 109 && cli_argv_byte(1, 11) == 112 && cli_argv_byte(1, 12) == 116 && cli_argv_byte(1, 13) == 121) && argc == 3) ? cmd_solvency_empty(b) : -1) in
  r6;

effect(mmap, write)
fn dispatch_b1(b:int, argc:int) -> int =
  let r0 = (((argv_len(b, 1) == 14 && cli_argv_byte(1, 0) == 117 && cli_argv_byte(1, 1) == 115 && cli_argv_byte(1, 2) == 101 && cli_argv_byte(1, 3) == 114 && cli_argv_byte(1, 4) == 110 && cli_argv_byte(1, 5) == 97 && cli_argv_byte(1, 6) == 109 && cli_argv_byte(1, 7) == 101 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 99 && cli_argv_byte(1, 10) == 104 && cli_argv_byte(1, 11) == 101 && cli_argv_byte(1, 12) == 99 && cli_argv_byte(1, 13) == 107) && argc == 3) ? cmd_username_check(b) : -1) in
  let r1 = r0 >= 0 ? r0 : (((argv_len(b, 1) == 13 && cli_argv_byte(1, 0) == 109 && cli_argv_byte(1, 1) == 115 && cli_argv_byte(1, 2) == 103 && cli_argv_byte(1, 3) == 45 && cli_argv_byte(1, 4) == 107 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 110 && cli_argv_byte(1, 7) == 100 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 109 && cli_argv_byte(1, 10) == 105 && cli_argv_byte(1, 11) == 109 && cli_argv_byte(1, 12) == 101) && argc == 4) ? cmd_msg_kind_mime(b) : -1) in
  let r2 = r1 >= 0 ? r1 : (((argv_len(b, 1) == 17 && cli_argv_byte(1, 0) == 109 && cli_argv_byte(1, 1) == 115 && cli_argv_byte(1, 2) == 103 && cli_argv_byte(1, 3) == 45 && cli_argv_byte(1, 4) == 112 && cli_argv_byte(1, 5) == 104 && cli_argv_byte(1, 6) == 121 && cli_argv_byte(1, 7) == 115 && cli_argv_byte(1, 8) == 105 && cli_argv_byte(1, 9) == 99 && cli_argv_byte(1, 10) == 97 && cli_argv_byte(1, 11) == 108 && cli_argv_byte(1, 12) == 45 && cli_argv_byte(1, 13) == 107 && cli_argv_byte(1, 14) == 105 && cli_argv_byte(1, 15) == 110 && cli_argv_byte(1, 16) == 100) && argc == 3) ? cmd_msg_physical_kind(b) : -1) in
  let r3 = r2 >= 0 ? r2 : (((argv_len(b, 1) == 13 && cli_argv_byte(1, 0) == 109 && cli_argv_byte(1, 1) == 115 && cli_argv_byte(1, 2) == 103 && cli_argv_byte(1, 3) == 45 && cli_argv_byte(1, 4) == 100 && cli_argv_byte(1, 5) == 114 && cli_argv_byte(1, 6) == 97 && cli_argv_byte(1, 7) == 102 && cli_argv_byte(1, 8) == 116 && cli_argv_byte(1, 9) == 45 && cli_argv_byte(1, 10) == 103 && cli_argv_byte(1, 11) == 101 && cli_argv_byte(1, 12) == 110) && argc == 3) ? cmd_msg_draft_gen(b) : -1) in
  let r4 = r3 >= 0 ? r3 : (((argv_len(b, 1) == 11 && cli_argv_byte(1, 0) == 110 && cli_argv_byte(1, 1) == 101 && cli_argv_byte(1, 2) == 116 && cli_argv_byte(1, 3) == 103 && cli_argv_byte(1, 4) == 117 && cli_argv_byte(1, 5) == 97 && cli_argv_byte(1, 6) == 114 && cli_argv_byte(1, 7) == 100 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 105 && cli_argv_byte(1, 10) == 112) && argc == 3) ? cmd_netguard_ip(b) : -1) in
  let r5 = r4 >= 0 ? r4 : (((argv_len(b, 1) == 16 && cli_argv_byte(1, 0) == 111 && cli_argv_byte(1, 1) == 112 && cli_argv_byte(1, 2) == 115 && cli_argv_byte(1, 3) == 45 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 111 && cli_argv_byte(1, 6) == 99 && cli_argv_byte(1, 7) == 107 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 116 && cli_argv_byte(1, 10) == 105 && cli_argv_byte(1, 11) == 109 && cli_argv_byte(1, 12) == 101 && cli_argv_byte(1, 13) == 111 && cli_argv_byte(1, 14) == 117 && cli_argv_byte(1, 15) == 116) && argc == 3) ? cmd_ops_lock_timeout(b) : -1) in
  r5;

effect(mmap, write)
fn dispatch_b(b:int, argc:int) -> int =
  let r0 = dispatch_b0(b, argc) in
  r0 >= 0 ? r0 : dispatch_b1(b, argc);

effect(mmap, openat, fstat, read, write, close)
fn dispatch(b:int, argc:int) -> int =
  argc < 2 ? (let _e = wr_err_usage(b) in _e != 999999999 ? 2 : 2) : (
    let ra = dispatch_a(b, argc) in
    ra >= 0 ? ra : (
      let rb = dispatch_b(b, argc) in
      rb >= 0 ? rb : (let _e = wr_err_unknown(b) in _e != 999999999 ? 2 : 2)
    )
  );

effect(openat, fstat, read, write, close, mmap)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(1064960) in
  dispatch(b, cli_argc() + argc_dummy - argc_dummy);
