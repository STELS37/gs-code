// tests/std/cli_flags_canon_wire_gate.gs — Gate for std/cli_flags_canon_wire.gs (zero-libc, brk=0).
import "std/cli_flags_canon_wire.gs"

/// Writes "--help" (6 bytes) at b[off..off+6).
effect(mmap)
fn cfc1g_w_help(b:int, off:int) -> int =
  let _0 = buf_set_byte(b, off + 0, 45) in
  let _1 = buf_set_byte(b, off + 1, 45) in
  let _2 = buf_set_byte(b, off + 2, 104) in
  let _3 = buf_set_byte(b, off + 3, 101) in
  let _4 = buf_set_byte(b, off + 4, 108) in
  let _5 = buf_set_byte(b, off + 5, 112) in
  6;

/// Writes "--out=foo" (9 bytes) at b[off..off+9).
effect(mmap)
fn cfc1g_w_out_eq(b:int, off:int) -> int =
  let _0 = buf_set_byte(b, off + 0, 45) in
  let _1 = buf_set_byte(b, off + 1, 45) in
  let _2 = buf_set_byte(b, off + 2, 111) in
  let _3 = buf_set_byte(b, off + 3, 117) in
  let _4 = buf_set_byte(b, off + 4, 116) in
  let _5 = buf_set_byte(b, off + 5, 61) in
  let _6 = buf_set_byte(b, off + 6, 102) in
  let _7 = buf_set_byte(b, off + 7, 111) in
  let _8 = buf_set_byte(b, off + 8, 111) in
  9;

/// Writes "--" (2 bytes) at b[off..off+2).
effect(mmap)
fn cfc1g_w_sep(b:int, off:int) -> int =
  let _0 = buf_set_byte(b, off + 0, 45) in
  let _1 = buf_set_byte(b, off + 1, 45) in
  2;

/// Writes "-v" (2 bytes) at b[off..off+2).
effect(mmap)
fn cfc1g_w_short(b:int, off:int) -> int =
  let _0 = buf_set_byte(b, off + 0, 45) in
  let _1 = buf_set_byte(b, off + 1, 118) in
  2;

/// Writes malformed "--=x" (4 bytes) at b[off..off+4).
effect(mmap)
fn cfc1g_w_bad_eq(b:int, off:int) -> int =
  let _0 = buf_set_byte(b, off + 0, 45) in
  let _1 = buf_set_byte(b, off + 1, 45) in
  let _2 = buf_set_byte(b, off + 2, 61) in
  let _3 = buf_set_byte(b, off + 3, 120) in
  4;

/// Writes malformed "--Bad" (5 bytes) at b[off..off+5).
effect(mmap)
fn cfc1g_w_bad_case(b:int, off:int) -> int =
  let _0 = buf_set_byte(b, off + 0, 45) in
  let _1 = buf_set_byte(b, off + 1, 45) in
  let _2 = buf_set_byte(b, off + 2, 66) in
  let _3 = buf_set_byte(b, off + 3, 97) in
  let _4 = buf_set_byte(b, off + 4, 100) in
  5;

/// Writes bare "arg" (3 bytes) at b[off..off+3).
effect(mmap)
fn cfc1g_w_pos(b:int, off:int) -> int =
  let _0 = buf_set_byte(b, off + 0, 97) in
  let _1 = buf_set_byte(b, off + 1, 114) in
  let _2 = buf_set_byte(b, off + 2, 103) in
  3;

/// Exercises canonical CLI flag classification, post-"--" separation, formatting, and malformed rejection.
effect(mmap)
fn main() -> int =
  let b = sys_mmap_rw(4096) in
  let n_help = cfc1g_w_help(b, 0) in
  let n_outeq = cfc1g_w_out_eq(b, 32) in
  let n_sep = cfc1g_w_sep(b, 64) in
  let n_sh = cfc1g_w_short(b, 96) in
  let n_beq = cfc1g_w_bad_eq(b, 128) in
  let n_bc = cfc1g_w_bad_case(b, 160) in
  let n_pos = cfc1g_w_pos(b, 192) in
  let _ctl = buf_set_byte(b, 224, 10) in
  cfc1_classify_token(b, 0, n_help, 0) != 2 ? 1 :
  cfc1_is_bare_long(b, 0, n_help) != 1 ? 2 :
  cfc1_long_name_len(b, 0, n_help) != 4 ? 3 :
  cfc1_classify_token(b, 32, n_outeq, 0) != 3 ? 4 :
  cfc1_long_name_len(b, 32, n_outeq) != 3 ? 5 :
  cfc1_inline_val_off(b, 32, n_outeq) != 38 ? 6 :
  cfc1_classify_token(b, 64, n_sep, 0) != 1 ? 7 :
  cfc1_is_sep(b, 64, n_sep) != 1 ? 8 :
  cfc1_classify_token(b, 0, n_help, 1) != 0 ? 9 :
  cfc1_classify_token(b, 96, n_sh, 0) != 4 ? 10 :
  cfc1_classify_token(b, 128, n_beq, 0) != (0 - 1) ? 11 :
  cfc1_classify_token(b, 160, n_bc, 0) != (0 - 1) ? 12 :
  cfc1_classify_token(b, 192, n_pos, 0) != 0 ? 13 :
  cfc1_classify_token(b, 224, 1, 0) != (0 - 1) ? 14 :
  cfc1_classify_token(b, 96, 1, 0) != (0 - 1) ? 15 :
  let flen = cfc1_format_kv(b, 512, 16, 2, 4) in
  flen != 6 ? 16 :
  cfc1_bytes_eq(b, 512, 0, 6) != 1 ? 17 : 0;
