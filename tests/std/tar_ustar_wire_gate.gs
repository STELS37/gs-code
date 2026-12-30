// tests/std/tar_ustar_wire_gate.gs — Gate for std/tar_ustar_wire.gs (zero-libc, brk=0).
import "std/tar_ustar_wire.gs"

/// Writes ASCII "a.txt" into header name field at b[off..off+5).
effect(mmap)
fn tuw1g_write_name_a(b:int, off:int) -> int =
  let _0 = buf_set_byte(b, off + 0, 97) in
  let _1 = buf_set_byte(b, off + 1, 46) in
  let _2 = buf_set_byte(b, off + 2, 116) in
  let _3 = buf_set_byte(b, off + 3, 120) in
  let _4 = buf_set_byte(b, off + 4, 116) in
  0;

/// Writes ASCII "b.bin" into header name field at b[off..off+5).
effect(mmap)
fn tuw1g_write_name_b(b:int, off:int) -> int =
  let _0 = buf_set_byte(b, off + 0, 98) in
  let _1 = buf_set_byte(b, off + 1, 46) in
  let _2 = buf_set_byte(b, off + 2, 98) in
  let _3 = buf_set_byte(b, off + 3, 105) in
  let _4 = buf_set_byte(b, off + 4, 110) in
  0;

/// Exercises ustar header encoding, checksum validation, bounded scanning, and tamper rejection.
effect(mmap)
fn main() -> int =
  let b = sys_mmap_rw(4096) in
  let _z0 = tuw1_zero_block(b, 0) in
  let _n0 = tuw1g_write_name_a(b, 0) in
  let r0 = tuw1_finalize_header(b, 0, 420, 12, 48) in
  let _z1 = tuw1_zero_block(b, 1024) in
  let _n1 = tuw1g_write_name_b(b, 1024) in
  let r1 = tuw1_finalize_header(b, 1024, 493, 600, 48) in
  let _ze = tuw1_zero_block(b, 2560) in
  r0 != 0 ? 1 :
  r1 != 0 ? 2 :
  tuw1_magic_valid(b, 0) != 1 ? 3 :
  tuw1_chksum_valid(b, 0) != 1 ? 4 :
  tuw1_oct_parse(b, 124, 12) != 12 ? 5 :
  tuw1_oct_parse(b, 1024 + 124, 12) != 600 ? 6 :
  tuw1_scan_entries(b, 3072, 16) != 2 ? 7 :
  tuw1_scan_entries(b, 2048, 16) >= 0 ? 8 :
  let _t = buf_set_byte(b, 0, 122) in
  tuw1_chksum_valid(b, 0) != 0 ? 9 :
  tuw1_scan_entries(b, 3072, 16) >= 0 ? 10 : 0;
