// tools/gs-canon/gc_emit_common.gs — Canonical shared pure-GS zero-libc multiarch emitter helpers.
// Single source of truth imported by tools/gs-canon/gs_multiarch_*_emit.gs.

effect(mmap) fn gc_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn gc_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn gc_put16le(b:int, o:int, v:int) -> int =
  let _0 = gc_sb(b, o, v & 255) in
  let _1 = gc_sb(b, o + 1, (v >> 8) & 255) in
  (_0 + _1) & 0;

effect(mmap)
fn gc_put32le(b:int, o:int, v:int) -> int =
  let _0 = gc_put16le(b, o, v & 65535) in
  let _1 = gc_put16le(b, o + 2, (v >> 16) & 65535) in
  (_0 + _1) & 0;

effect(mmap)
fn gc_put64le(b:int, o:int, lo:int, hi:int) -> int =
  let _0 = gc_put32le(b, o, lo) in
  let _1 = gc_put32le(b, o + 4, hi) in
  (_0 + _1) & 0;

effect(mmap)
fn gc_get16le(b:int, o:int) -> int =
  gc_u8(b, o) | (gc_u8(b, o + 1) << 8);

effect(mmap)
fn gc_get32le(b:int, o:int) -> int =
  gc_u8(b, o) | (gc_u8(b, o + 1) << 8) | (gc_u8(b, o + 2) << 16) | (gc_u8(b, o + 3) << 24);

effect(mmap)
fn gc_verify_elf64(b:int, exp_mach:int, exp_sz:int) -> int =
  (gc_u8(b, 0) == 127 && gc_u8(b, 1) == 69 && gc_u8(b, 2) == 76 && gc_u8(b, 3) == 70 &&
   gc_u8(b, 4) == 2 && gc_u8(b, 5) == 1 && gc_get16le(b, 18) == exp_mach &&
   gc_get32le(b, 96) == exp_sz) ? 1 : 0;

effect(openat,write,fsync,close)
fn gc_write_file(path:int, buf:int, len:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, 493) in
  (fd < 0) ? (0 - 1) :
  let nw = sys_write(fd, buf, len) in
  let _fs = sys_fsync(fd) in
  let _cl = sys_close(fd) in
  (nw == len) ? 0 : (0 - 2);

effect(mmap,write)
fn gc_print_ok_len(msg:int, len:int) -> int =
  let nw = sys_write(1, msg, len) in
  (nw == len) ? 0 : (0 - 1);
