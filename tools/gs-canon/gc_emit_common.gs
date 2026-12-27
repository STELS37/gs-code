// tools/gs-canon/gc_emit_common.gs — Canonical shared pure-GS zero-libc multiarch emitter helpers.
// Single source of truth imported by tools/gs-canon/gs_multiarch_*_emit.gs.

/// [gc_emit_common] gc u8 (b, o) -> int [effect: mmap].
effect(mmap) fn gc_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// [gc_emit_common] gc sb (b, o, v) -> int [effect: mmap].
effect(mmap) fn gc_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// [gc_emit_common] gc sb pack8 (b, off, w, n) -> int [effect: mmap].
effect(mmap) fn gc_sb_pack8(b:int, off:int, w:int, n:int) -> int =
  let z0 = gc_sb(b, off, w & 255) in
  let z1 = n > 1 ? gc_sb(b, off + 1, (w >> 8) & 255) : z0 in
  let z2 = n > 2 ? gc_sb(b, off + 2, (w >> 16) & 255) : z1 in
  let z3 = n > 3 ? gc_sb(b, off + 3, (w >> 24) & 255) : z2 in
  let z4 = n > 4 ? gc_sb(b, off + 4, (w >> 32) & 255) : z3 in
  let z5 = n > 5 ? gc_sb(b, off + 5, (w >> 40) & 255) : z4 in
  let z6 = n > 6 ? gc_sb(b, off + 6, (w >> 48) & 255) : z5 in
  n > 7 ? gc_sb(b, off + 7, (w >> 56) & 255) : z6;

/// [gc_emit_common] gc put16le (b, o, v) -> int [effect: mmap].
effect(mmap) fn gc_put16le(b:int, o:int, v:int) -> int =
  let _0 = gc_sb(b, o, v & 255) in
  let _1 = gc_sb(b, o + 1, (v >> 8) & 255) in
  (_0 + _1) & 0;

/// [gc_emit_common] gc put32le (b, o, v) -> int [effect: mmap].
effect(mmap) fn gc_put32le(b:int, o:int, v:int) -> int =
  let _0 = gc_put16le(b, o, v & 65535) in
  let _1 = gc_put16le(b, o + 2, (v >> 16) & 65535) in
  (_0 + _1) & 0;

/// [gc_emit_common] gc put64le (b, o, lo, hi) -> int [effect: mmap].
effect(mmap) fn gc_put64le(b:int, o:int, lo:int, hi:int) -> int =
  let _0 = gc_put32le(b, o, lo) in
  let _1 = gc_put32le(b, o + 4, hi) in
  (_0 + _1) & 0;

/// [gc_emit_common] gc get16le (b, o) -> int [effect: mmap].
effect(mmap) fn gc_get16le(b:int, o:int) -> int = gc_u8(b, o) | (gc_u8(b, o + 1) << 8);

/// [gc_emit_common] gc get32le (b, o) -> int [effect: mmap].
effect(mmap) fn gc_get32le(b:int, o:int) -> int = gc_u8(b, o) | (gc_u8(b, o + 1) << 8) | (gc_u8(b, o + 2) << 16) | (gc_u8(b, o + 3) << 24);

/// [gc_emit_common] gc verify elf64 (b, exp_mach, exp_sz) -> int [effect: mmap].
effect(mmap) fn gc_verify_elf64(b:int, exp_mach:int, exp_sz:int) -> int =
  (gc_u8(b, 0) == 127 && gc_u8(b, 1) == 69 && gc_u8(b, 2) == 76 && gc_u8(b, 3) == 70 &&
   gc_u8(b, 4) == 2 && gc_u8(b, 5) == 1 && gc_get16le(b, 18) == exp_mach &&
   gc_get32le(b, 96) == exp_sz) ? 1 : 0;

/// [gc_emit_common] gc write file (path, buf, len) -> int [effect: openat, write, fsync, close].
effect(openat,write,fsync,close) fn gc_write_file(path:int, buf:int, len:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, 493) in
  (fd < 0) ? (0 - 1) :
  let nw = sys_write(fd, buf, len) in
  let _fs = sys_fsync(fd) in
  let _cl = sys_close(fd) in
  (nw == len) ? 0 : (0 - 2);

/// [gc_emit_common] gc print ok len (msg, len) -> int [effect: mmap, write].
effect(mmap,write) fn gc_print_ok_len(msg:int, len:int) -> int =
  let nw = sys_write(1, msg, len) in
  (nw == len) ? 0 : (0 - 1);
