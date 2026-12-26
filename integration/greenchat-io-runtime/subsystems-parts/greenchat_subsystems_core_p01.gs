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
