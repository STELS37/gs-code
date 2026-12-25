// Pure-GS zero-libc CLI replacement for runtime/gs_doctor.c
// Built with: gs_driver_p3.elf --det-compile runtime/gs_doctor_cli_pure.gs runtime/gs_doctor.elf --cli --no-isolate

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;
fn rd16le(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8);
fn rd32le(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64le(p:int, off:int) -> int =
  (rd32le(p, off) & 4294967295) | ((rd32le(p, off + 4) & 4294967295) << 32);
fn wr32le(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);
fn wr64le(b:int, off:int, v:int) -> int =
  let b1 = wr32le(b, off, v & 4294967295) in wr32le(b1, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn fx_mmap(n:int) -> int = sys_mmap_rw(n);
effect(openat) fn fx_open_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(openat) fn fx_open_dir(p:int) -> int = sys_openat(0 - 100, p, 720896, 0);
effect(openat) fn fx_getdents64(fd:int, buf:int, n:int) -> int = sys_getdents64(fd, buf, n);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);

fn put_g0(b:int) -> int =
  let b0 = b in
  let b6 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b0, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111) in
  let b12 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b6, 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114) in
  let b18 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b12, 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 98) in
  let b24 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b18, 18, 105), 19, 110), 20, 47), 21, 103), 22, 115), 23, 95) in
  let b30 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b24, 24, 108), 25, 97), 26, 117), 27, 110), 28, 99), 29, 104) in
  let b36 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b30, 30, 101), 31, 114), 32, 95), 33, 112), 34, 50), 35, 46) in
  let b40 = wr_b(wr_b(wr_b(wr_b(b36, 36, 101), 37, 108), 38, 102), 39, 0) in
  b40;

fn put_g1(b:int) -> int =
  let b0 = b in
  let b6 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b0, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111) in
  let b12 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b6, 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114) in
  let b18 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b12, 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 98) in
  let b24 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b18, 18, 105), 19, 110), 20, 47), 21, 103), 22, 115), 23, 95) in
  let b30 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b24, 24, 101), 25, 108), 26, 102), 27, 54), 28, 52), 29, 95) in
  let b36 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b30, 30, 103), 31, 117), 32, 97), 33, 114), 34, 100), 35, 46) in
  let b40 = wr_b(wr_b(wr_b(wr_b(b36, 36, 101), 37, 108), 38, 102), 39, 0) in
  b40;

fn put_g2(b:int) -> int =
  let b0 = b in
  let b6 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b0, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111) in
  let b12 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b6, 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114) in
  let b18 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b12, 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 98) in
  let b24 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b18, 18, 105), 19, 110), 20, 47), 21, 103), 22, 115), 23, 95) in
  let b30 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b24, 24, 115), 25, 121), 26, 115), 27, 116), 28, 101), 29, 109) in
  let b36 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b30, 30, 95), 31, 103), 32, 97), 33, 116), 34, 101), 35, 46) in
  let b40 = wr_b(wr_b(wr_b(wr_b(b36, 36, 101), 37, 108), 38, 102), 39, 0) in
  b40;

fn put_g3(b:int) -> int =
  let b0 = b in
  let b6 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b0, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111) in
  let b12 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b6, 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114) in
  let b18 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b12, 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 98) in
  let b24 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b18, 18, 105), 19, 110), 20, 47), 21, 103), 22, 115), 23, 95) in
  let b30 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b24, 24, 97), 25, 112), 26, 112), 27, 95), 28, 112), 29, 111) in
  let b36 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b30, 30, 108), 31, 105), 32, 99), 33, 121), 34, 46), 35, 101) in
  let b39 = wr_b(wr_b(wr_b(b36, 36, 108), 37, 102), 38, 0) in
  b39;

fn put_g4(b:int) -> int =
  let b0 = b in
  let b6 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b0, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111) in
  let b12 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b6, 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114) in
  let b18 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b12, 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 98) in
  let b24 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b18, 18, 105), 19, 110), 20, 47), 21, 103), 22, 115), 23, 95) in
  let b30 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b24, 24, 97), 25, 98), 26, 105), 27, 95), 28, 103), 29, 117) in
  let b36 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b30, 30, 97), 31, 114), 32, 100), 33, 46), 34, 101), 35, 108) in
  let b38 = wr_b(wr_b(b36, 36, 102), 37, 0) in
  b38;

fn put_g5(b:int) -> int =
  let b0 = b in
  let b6 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b0, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111) in
  let b12 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b6, 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114) in
  let b18 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b12, 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 98) in
  let b24 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b18, 18, 105), 19, 110), 20, 47), 21, 103), 22, 115), 23, 95) in
  let b30 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b24, 24, 99), 25, 97), 26, 115), 27, 95), 28, 103), 29, 117) in
  let b36 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b30, 30, 97), 31, 114), 32, 100), 33, 46), 34, 101), 35, 108) in
  let b38 = wr_b(wr_b(b36, 36, 102), 37, 0) in
  b38;

fn put_m0(b:int) -> int =
  let b0 = b in
  let b6 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b0, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114) in
  let b12 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b6, 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47) in
  let b18 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b12, 12, 117), 13, 110), 14, 105), 15, 102), 16, 105), 17, 101) in
  let b24 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b18, 18, 100), 19, 45), 20, 109), 21, 97), 22, 115), 23, 116) in
  let b30 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b24, 24, 101), 25, 114), 26, 45), 27, 103), 28, 97), 29, 116) in
  let b36 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b30, 30, 101), 31, 47), 32, 103), 33, 115), 34, 95), 35, 117) in
  let b42 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b36, 36, 110), 37, 105), 38, 102), 39, 105), 40, 101), 41, 100) in
  let b48 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b42, 42, 95), 43, 109), 44, 97), 45, 115), 46, 116), 47, 101) in
  let b54 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b48, 48, 114), 49, 95), 50, 103), 51, 97), 52, 116), 53, 101) in
  let b59 = wr_b(wr_b(wr_b(wr_b(wr_b(b54, 54, 46), 55, 101), 56, 108), 57, 102), 58, 0) in
  b59;

fn put_m1(b:int) -> int =
  let b0 = b in
  let b6 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b0, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114) in
  let b12 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b6, 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47) in
  let b18 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b12, 12, 116), 13, 111), 14, 111), 15, 108), 16, 99), 17, 104) in
  let b24 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b18, 18, 97), 19, 105), 20, 110), 21, 45), 22, 102), 23, 117) in
  let b30 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b24, 24, 122), 25, 122), 26, 45), 27, 114), 28, 101), 29, 112) in
  let b36 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b30, 30, 114), 31, 111), 32, 47), 33, 103), 34, 115), 35, 95) in
  let b42 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b36, 36, 116), 37, 111), 38, 111), 39, 108), 40, 99), 41, 104) in
  let b48 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b42, 42, 97), 43, 105), 44, 110), 45, 95), 46, 102), 47, 117) in
  let b54 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b48, 48, 122), 49, 122), 50, 95), 51, 114), 52, 101), 53, 112) in
  let b60 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b54, 54, 114), 55, 111), 56, 46), 57, 101), 58, 108), 59, 102) in
  let b61 = wr_b(b60, 60, 0) in
  b61;

fn put_m2(b:int) -> int =
  let b0 = b in
  let b6 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b0, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114) in
  let b12 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b6, 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47) in
  let b18 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b12, 12, 110), 13, 97), 14, 116), 15, 105), 16, 118), 17, 101) in
  let b24 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b18, 18, 45), 19, 114), 20, 117), 21, 110), 22, 116), 23, 105) in
  let b30 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b24, 24, 109), 25, 101), 26, 45), 27, 100), 28, 105), 29, 115) in
  let b36 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b30, 30, 112), 31, 97), 32, 116), 33, 99), 34, 104), 35, 47) in
  let b42 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b36, 36, 103), 37, 115), 38, 95), 39, 110), 40, 114), 41, 95) in
  let b48 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b42, 42, 100), 43, 105), 44, 115), 45, 112), 46, 97), 47, 116) in
  let b54 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b48, 48, 99), 49, 104), 50, 46), 51, 101), 52, 108), 53, 102) in
  let b55 = wr_b(b54, 54, 0) in
  b55;

fn put_s0(b:int) -> int =
  let b0 = b in
  let b6 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b0, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111) in
  let b12 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b6, 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114) in
  let b18 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b12, 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103) in
  let b24 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b18, 18, 101), 19, 110), 20, 47), 21, 110), 22, 97), 23, 116) in
  let b30 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b24, 24, 105), 25, 118), 26, 101), 27, 45), 28, 115), 29, 111) in
  let b36 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b30, 30, 117), 31, 114), 32, 99), 33, 101), 34, 45), 35, 105) in
  let b42 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b36, 36, 110), 37, 118), 38, 101), 39, 110), 40, 116), 41, 111) in
  let b48 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b42, 42, 114), 43, 121), 44, 45), 45, 98), 46, 117), 47, 105) in
  let b54 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b48, 48, 108), 49, 100), 50, 101), 51, 114), 52, 45), 53, 108) in
  let b60 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b54, 54, 105), 55, 110), 56, 117), 57, 120), 58, 46), 59, 101) in
  let b63 = wr_b(wr_b(wr_b(b60, 60, 108), 61, 102), 62, 0) in
  b63;

fn put_s1(b:int) -> int =
  let b0 = b in
  let b6 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b0, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111) in
  let b12 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b6, 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114) in
  let b18 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b12, 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103) in
  let b24 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b18, 18, 101), 19, 110), 20, 47), 21, 110), 22, 97), 23, 116) in
  let b30 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b24, 24, 105), 25, 118), 26, 101), 27, 45), 28, 115), 29, 111) in
  let b36 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b30, 30, 117), 31, 114), 32, 99), 33, 101), 34, 45), 35, 105) in
  let b42 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b36, 36, 110), 37, 118), 38, 101), 39, 110), 40, 116), 41, 111) in
  let b48 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b42, 42, 114), 43, 121), 44, 45), 45, 114), 46, 101), 47, 115) in
  let b54 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b48, 48, 111), 49, 108), 50, 118), 51, 101), 52, 114), 53, 45) in
  let b60 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b54, 54, 108), 55, 105), 56, 110), 57, 117), 58, 120), 59, 46) in
  let b64 = wr_b(wr_b(wr_b(wr_b(b60, 60, 101), 61, 108), 62, 102), 63, 0) in
  b64;

fn put_s2(b:int) -> int =
  let b0 = b in
  let b6 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b0, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111) in
  let b12 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b6, 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114) in
  let b18 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b12, 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103) in
  let b24 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b18, 18, 101), 19, 110), 20, 47), 21, 110), 22, 97), 23, 116) in
  let b30 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b24, 24, 105), 25, 118), 26, 101), 27, 45), 28, 114), 29, 101) in
  let b36 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b30, 30, 99), 31, 111), 32, 114), 33, 100), 34, 45), 35, 112) in
  let b42 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b36, 36, 114), 37, 111), 38, 106), 39, 101), 40, 99), 41, 116) in
  let b48 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b42, 42, 111), 43, 114), 44, 45), 45, 108), 46, 105), 47, 110) in
  let b54 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b48, 48, 117), 49, 120), 50, 46), 51, 101), 52, 108), 53, 102) in
  let b55 = wr_b(b54, 54, 0) in
  b55;

fn put_s3(b:int) -> int =
  let b0 = b in
  let b6 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b0, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111) in
  let b12 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b6, 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114) in
  let b18 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b12, 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103) in
  let b24 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b18, 18, 101), 19, 110), 20, 47), 21, 110), 22, 97), 23, 116) in
  let b30 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b24, 24, 105), 25, 118), 26, 101), 27, 45), 28, 114), 29, 101) in
  let b36 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b30, 30, 99), 31, 111), 32, 114), 33, 100), 34, 45), 35, 101) in
  let b42 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b36, 36, 109), 37, 105), 38, 116), 39, 116), 40, 101), 41, 114) in
  let b48 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b42, 42, 45), 43, 108), 44, 105), 45, 110), 46, 117), 47, 120) in
  let b53 = wr_b(wr_b(wr_b(wr_b(wr_b(b48, 48, 46), 49, 101), 50, 108), 51, 102), 52, 0) in
  b53;

fn put_s4(b:int) -> int =
  let b0 = b in
  let b6 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b0, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111) in
  let b12 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b6, 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114) in
  let b18 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b12, 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103) in
  let b24 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b18, 18, 101), 19, 110), 20, 47), 21, 110), 22, 97), 23, 116) in
  let b30 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b24, 24, 105), 25, 118), 26, 101), 27, 45), 28, 114), 29, 101) in
  let b36 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b30, 30, 99), 31, 111), 32, 114), 33, 100), 34, 45), 35, 101) in
  let b42 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b36, 36, 108), 37, 102), 38, 45), 39, 108), 40, 105), 41, 110) in
  let b48 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b42, 42, 107), 43, 101), 44, 114), 45, 45), 46, 108), 47, 105) in
  let b54 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b48, 48, 110), 49, 117), 50, 120), 51, 46), 52, 101), 53, 108) in
  let b56 = wr_b(wr_b(b54, 54, 102), 55, 0) in
  b56;

fn put_gscache(b:int) -> int =
  let b0 = b in
  let b6 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b0, 0, 46), 1, 103), 2, 115), 3, 45), 4, 99), 5, 97) in
  let b10 = wr_b(wr_b(wr_b(wr_b(b6, 6, 99), 7, 104), 8, 101), 9, 0) in
  b10;

fn put_json_flag(b:int) -> int =
  let b0 = b in
  let b6 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b0, 0, 45), 1, 45), 2, 106), 3, 115), 4, 111), 5, 110) in
  let b7 = wr_b(b6, 6, 0) in
  b7;


fn strlen_step(ss:int, i:int) -> int =
  (rd64le(ss, 16) != 0) ? ss :
  (ub(rd64le(ss, 0), i) == 0) ? wr64le(wr64le(ss, 8, i), 16, 1) : ss;

fn cstr_len(s:int, scr:int) -> int =
  let sf = iterate(strlen_step, 4096, wr64le(wr64le(wr64le(scr, 0, s), 8, 0), 16, 0)) in
  rd64le(sf, 8);

fn eq_bytes_step(es:int, i:int) -> int =
  (rd64le(es, 16) == 0) ? es :
  (ub(rd64le(es, 0), i) == ub(rd64le(es, 8), i)) ? es : wr64le(es, 16, 0);

fn mem_eq(a:int, b:int, n:int, scr:int) -> int =
  let ef = iterate(eq_bytes_step, n, wr64le(wr64le(wr64le(scr, 0, a), 8, b), 16, 1)) in
  rd64le(ef, 16);

fn cstr_eq(a:int, b:int, scr:int) -> int =
  let la = cstr_len(a, scr) in
  let lb = cstr_len(b, scr + 32) in
  (la != lb) ? 0 : mem_eq(a, b, la, scr);

fn u64_dec_step(st:int, i:int) -> int =
  let v = rd64le(st, 0) in
  (v == 0) ? st :
  let pos = rd64le(st, 8) - 1 in
  let x = wr_b(rd64le(st, 16), pos, 48 + (v % 10)) in
  (x >= 0) ? wr64le(wr64le(st, 0, v / 10), 8, pos) : st;

effect(write)
fn emit_i64_fd(fd:int, v:int, out:int, scr:int) -> int =
  (v == 0) ? sys_write(fd, "0", 1) :
  (v < 0) ?
    (let _m = sys_write(fd, "-", 1) in
     let sf = iterate(u64_dec_step, 20, wr64le(wr64le(wr64le(scr, 0, 0 - v), 8, 24), 16, out)) in
     let pos = rd64le(sf, 8) in
     sys_write(fd, out + pos, 24 - pos) + (_m & 0)) :
    (let sf = iterate(u64_dec_step, 20, wr64le(wr64le(wr64le(scr, 0, v), 8, 24), 16, out)) in
     let pos = rd64le(sf, 8) in
     sys_write(fd, out + pos, 24 - pos));

effect(read)
fn read_all_step(rs:int, i:int) -> int =
  (rd64le(rs, 24) != 0) ? rs :
  let fd = rd64le(rs, 0) in
  let buf = rd64le(rs, 8) in
  let pos = rd64le(rs, 16) in
  let rem = rd64le(rs, 32) - pos in
  (rem <= 0) ? wr64le(rs, 24, 1) :
  let n = fx_read(fd, buf + pos, rem) in
  (n <= 0) ? wr64le(rs, 24, 1) : wr64le(rs, 16, pos + n);

effect(read)
fn read_all(fd:int, buf:int, cap:int, scr:int) -> int =
  let rf = iterate(read_all_step, 64, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, fd), 8, buf), 16, 0), 24, 0), 32, cap)) in
  rd64le(rf, 16);

fn ph_step(ps:int, i:int) -> int =
  (rd64le(ps, 24) != 0) ? ps :
  let hdr = rd64le(ps, 0) in
  let phoff = rd64le(ps, 8) in
  let phent = rd64le(ps, 16) in
  let pt = rd32le(hdr, phoff + i * phent) & 4294967295 in
  (pt == 2 || pt == 3) ? wr64le(ps, 24, 1) :
  (pt == 1) ? wr64le(ps, 32, 1) : ps;

fn validate_elf_hdr(hdr:int, n:int, scr:int) -> int =
  (n < 64) ? 0 :
  (ub(hdr, 0) != 127 || ub(hdr, 1) != 69 || ub(hdr, 2) != 76 || ub(hdr, 3) != 70) ? 0 :
  (ub(hdr, 4) != 2 || ub(hdr, 5) != 1) ? 0 :
  let etype = rd16le(hdr, 16) in
  let emach = rd16le(hdr, 18) in
  ((etype != 2 && etype != 3) || emach != 62) ? 0 :
  let phoff = rd64le(hdr, 32) in
  let phent = rd16le(hdr, 54) in
  let phnum = rd16le(hdr, 56) in
  (phnum == 0 || phent < 56 || phoff + phnum * phent > n) ? 0 :
  let pf = iterate(ph_step, phnum, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, hdr), 8, phoff), 16, phent), 24, 0), 32, 0)) in
  (rd64le(pf, 24) != 0) ? 0 : rd64le(pf, 32);

effect(openat, read, write, close)
fn check_elf(path:int, plen:int, hdr:int, scr:int) -> int =
  let fd = fx_open_nf(path) in
  (fd < 0) ?
    (let _w1 = sys_write(2, "ERR[doctor]: ", 13) in
     let _w2 = fx_write(2, path, plen) in
     let _w3 = (fd == (0 - 40)) ? sys_write(2, ": ELOOP (symlink)\n", 18) : sys_write(2, ": OPEN_FAIL\n", 12) in
     (_w1 + _w2 + _w3) & 0) :
    (let n = read_all(fd, hdr, 4096, scr) in
     let _c = fx_close(fd) in
     validate_elf_hdr(hdr, n, scr + 64) + (_c & 0));

effect(openat, fstat, close)
fn stack_size(path:int, st:int) -> int =
  let fd = fx_open_nf(path) in
  (fd < 0) ? 0 :
  let rc = fx_fstat(fd, st) in
  let _c = fx_close(fd) in
  (rc == 0) ? (rd64le(st, 48) + (_c & 0)) : (_c & 0);

fn dent_inner(ds:int, i:int) -> int =
  let off = rd64le(ds, 8) in
  let nread = rd64le(ds, 16) in
  (off >= nread) ? ds :
  let dent = rd64le(ds, 0) in
  let reclen = rd16le(dent, off + 16) in
  (reclen == 0) ? wr64le(ds, 8, nread) :
  let c0 = ub(dent, off + 19) in
  let tag = rd32le(dent, off + 20) & 4294967295 in
  let hit = (c0 == 46 && (tag == 1769104758 || tag == 778990962 || tag == 1953260915)) ? 1 : 0 in
  wr64le(wr64le(ds, 24, rd64le(ds, 24) + hit), 8, off + reclen);

effect(openat)
fn dent_outer(os:int, i:int) -> int =
  (rd64le(os, 24) != 0) ? os :
  let dfd = rd64le(os, 0) in
  let dent = rd64le(os, 8) in
  let scr = rd64le(os, 16) in
  let nread = fx_getdents64(dfd, dent, 4096) in
  (nread <= 0) ? wr64le(os, 24, 1) :
  let df = iterate(dent_inner, 512, wr64le(wr64le(wr64le(wr64le(scr, 0, dent), 8, 0), 16, nread), 24, rd64le(os, 32))) in
  wr64le(os, 32, rd64le(df, 24));

effect(openat, close)
fn count_tmp_residue(pdir:int, dent:int, scr:int) -> int =
  let dfd = fx_open_dir(pdir) in
  (dfd < 0) ? 0 :
  let of = iterate(dent_outer, 256, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, dfd), 8, dent), 16, scr + 64), 24, 0), 32, 0)) in
  let _c = fx_close(dfd) in
  rd64le(of, 32) + (_c & 0);

effect(mmap, openat, fstat, read, write, close)
fn main() -> int =
  let ac = cli_argc() in
  let mem = fx_mmap(16384) in
  (mem < 0) ? 2 :
  let hdr = mem in
  let dent = mem + 4096 in
  let pbuf = mem + 8192 in
  let stbuf = mem + 9216 in
  let out = mem + 9472 in
  let scr = mem + 9600 in
  let flagbuf = mem + 10240 in
  let _fj = put_json_flag(flagbuf) in
  let json_mode = (ac >= 2) ? cstr_eq(cli_argv_ptr(1), flagbuf + (_fj & 0), scr) : 0 in

  let p0 = put_g0(pbuf) in let ok0 = check_elf(p0, cstr_len(p0, scr), hdr, scr) in
  let p1 = put_g1(pbuf) in let ok1 = check_elf(p1, cstr_len(p1, scr), hdr, scr) in
  let p2 = put_g2(pbuf) in let ok2 = check_elf(p2, cstr_len(p2, scr), hdr, scr) in
  let p3 = put_g3(pbuf) in let ok3 = check_elf(p3, cstr_len(p3, scr), hdr, scr) in
  let p4 = put_g4(pbuf) in let ok4 = check_elf(p4, cstr_len(p4, scr), hdr, scr) in
  let p5 = put_g5(pbuf) in let ok5 = check_elf(p5, cstr_len(p5, scr), hdr, scr) in
  let guard_ok = ok0 + ok1 + ok2 + ok3 + ok4 + ok5 in
  let guard_miss = 6 - guard_ok in

  let m0 = put_m0(pbuf) in let mo0 = check_elf(m0, cstr_len(m0, scr), hdr, scr) in
  let m1 = put_m1(pbuf) in let mo1 = check_elf(m1, cstr_len(m1, scr), hdr, scr) in
  let m2 = put_m2(pbuf) in let mo2 = check_elf(m2, cstr_len(m2, scr), hdr, scr) in
  let master_ok = mo0 + mo1 + mo2 in
  let master_miss = 3 - master_ok in

  let s0 = put_s0(pbuf) in let sz0 = stack_size(s0, stbuf) in
  let s1 = put_s1(pbuf) in let sz1 = stack_size(s1, stbuf) in
  let s2 = put_s2(pbuf) in let sz2 = stack_size(s2, stbuf) in
  let s3 = put_s3(pbuf) in let sz3 = stack_size(s3, stbuf) in
  let s4 = put_s4(pbuf) in let sz4 = stack_size(s4, stbuf) in
  let s1_s5_bytes = sz0 + sz1 + sz2 + sz3 + sz4 in

  let pd = put_gscache(pbuf) in
  let tmp_residue = count_tmp_residue(pd, dent, scr) in

  let ok = (guard_miss == 0 && master_miss == 0) ? 1 : 0 in
  let _emit = (json_mode != 0) ?
    (let _a = sys_write(1, "{\"guard_ok\":", 12) in
     let _b = emit_i64_fd(1, guard_ok, out, scr) in
     let _c = sys_write(1, ",\"guard_miss\":", 14) in
     let _d = emit_i64_fd(1, guard_miss, out, scr) in
     let _e = sys_write(1, ",\"master_ok\":", 13) in
     let _f = emit_i64_fd(1, master_ok, out, scr) in
     let _g = sys_write(1, ",\"master_miss\":", 15) in
     let _h = emit_i64_fd(1, master_miss, out, scr) in
     let _i = sys_write(1, ",\"s1_s5_bytes\":", 15) in
     let _j = emit_i64_fd(1, s1_s5_bytes, out, scr) in
     let _k = sys_write(1, ",\"tmp_residue\":", 15) in
     let _l = emit_i64_fd(1, tmp_residue, out, scr) in
     let _m = sys_write(1, "}\n", 2) in
     (_a+_b+_c+_d+_e+_f+_g+_h+_i+_j+_k+_l+_m) & 0) :
    (let _a = (ok != 0) ? sys_write(1, "GS_DOCTOR_ELF=OK guard_ok=", 26) : sys_write(1, "GS_DOCTOR_ELF=FAIL guard_ok=", 28) in
     let _b = emit_i64_fd(1, guard_ok, out, scr) in
     let _c = sys_write(1, " guard_miss=", 12) in
     let _d = emit_i64_fd(1, guard_miss, out, scr) in
     let _e = sys_write(1, " master_ok=", 11) in
     let _f = emit_i64_fd(1, master_ok, out, scr) in
     let _g = sys_write(1, " master_miss=", 13) in
     let _h = emit_i64_fd(1, master_miss, out, scr) in
     let _i = sys_write(1, " s1_s5_bytes=", 13) in
     let _j = emit_i64_fd(1, s1_s5_bytes, out, scr) in
     let _k = sys_write(1, " tmp_residue=", 13) in
     let _l = emit_i64_fd(1, tmp_residue, out, scr) in
     let _m = sys_write(1, "\n", 1) in
     (_a+_b+_c+_d+_e+_f+_g+_h+_i+_j+_k+_l+_m) & 0) in
  (ok != 0) ? (0 + (_emit & 0)) : (1 + (_emit & 0));

