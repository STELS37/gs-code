// MYVPN-FLEET-WRAPPERS-B2-ZERO-LIBC-CUTOVER (salts=135401..135420)
// Pure-GS zero-libc pipeline runner replacing bash -eo pipefail in
// de3:gs-wg-keepalive-check.service:
//   /usr/bin/wg show all dump | /usr/local/libexec/gs/gs_wg_keepalive_check.elf --stdin
// Verifies both binaries via O_RDONLY|O_NOFOLLOW + fstat(S_ISREG && exec_bit) before fork.
// Exit: pipefail (rc1 != 0 ? rc1 : rc2), 1=selftest fail, 2=arg/open/stat/exec error.

fn fw_wg_keepalive_run_salt() -> int = 135401;

effect(openat) fn wkr_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(fstat)  fn wkr_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read)   fn wkr_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write)  fn wkr_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close)  fn wkr_close(fd:int) -> int = sys_close(fd);
effect(mmap)   fn wkr_mmap_rw(n:int) -> int = sys_mmap_rw(n);
effect(proc)   fn wkr_pipe2(pfds:int) -> int = sys_pipe2(pfds, 0);
effect(proc)   fn wkr_fork() -> int = sys_fork();
effect(proc)   fn wkr_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(proc)   fn wkr_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
effect(proc)   fn wkr_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
effect(proc)   fn wkr_exit(rc:int) -> int = sys_exit(rc);

effect(mmap) fn wkr_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
effect(mmap) fn wkr_sb(p:int, i:int, b:int) -> int = let _w = buf_set_byte(p, i, b & 255) in (_w & 0);
effect(mmap) fn wkr_r64(p:int, o:int) -> int = buf_u64(p, o);
effect(mmap) fn wkr_u32(p:int, o:int) -> int =
  wkr_ub(p, o) | (wkr_ub(p, o + 1) << 8) | (wkr_ub(p, o + 2) << 16) | (wkr_ub(p, o + 3) << 24);
effect(mmap) fn wkr_i32(p:int, o:int) -> int =
  let v = wkr_u32(p, o) in v >= 2147483648 ? v - 4294967296 : v;
effect(mmap) fn wkr_w64(p:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(p, o + 0, v & 255) in
  let _1 = buf_set_byte(p, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(p, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(p, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(p, o + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(p, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(p, o + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(p, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(mmap) fn s_wg_bin(p:int) -> int =
  let _0 = wkr_sb(p, 0, 47) in let _1 = wkr_sb(p, 1, 117) in let _2 = wkr_sb(p, 2, 115) in let _3 = wkr_sb(p, 3, 114) in let _4 = wkr_sb(p, 4, 47) in let _5 = wkr_sb(p, 5, 98) in let _6 = wkr_sb(p, 6, 105) in let _7 = wkr_sb(p, 7, 110) in let _8 = wkr_sb(p, 8, 47) in let _9 = wkr_sb(p, 9, 119) in let _10 = wkr_sb(p, 10, 103) in let _11 = wkr_sb(p, 11, 0) in 11;

effect(mmap) fn s_wg_a0(p:int) -> int =
  let _0 = wkr_sb(p, 0, 119) in let _1 = wkr_sb(p, 1, 103) in let _2 = wkr_sb(p, 2, 0) in 2;

effect(mmap) fn s_wg_a1(p:int) -> int =
  let _0 = wkr_sb(p, 0, 115) in let _1 = wkr_sb(p, 1, 104) in let _2 = wkr_sb(p, 2, 111) in let _3 = wkr_sb(p, 3, 119) in let _4 = wkr_sb(p, 4, 0) in 4;

effect(mmap) fn s_wg_a2(p:int) -> int =
  let _0 = wkr_sb(p, 0, 97) in let _1 = wkr_sb(p, 1, 108) in let _2 = wkr_sb(p, 2, 108) in let _3 = wkr_sb(p, 3, 0) in 3;

effect(mmap) fn s_wg_a3(p:int) -> int =
  let _0 = wkr_sb(p, 0, 100) in let _1 = wkr_sb(p, 1, 117) in let _2 = wkr_sb(p, 2, 109) in let _3 = wkr_sb(p, 3, 112) in let _4 = wkr_sb(p, 4, 0) in 4;

effect(mmap) fn s_chk_bin(p:int) -> int =
  let _0 = wkr_sb(p, 0, 47) in let _1 = wkr_sb(p, 1, 117) in let _2 = wkr_sb(p, 2, 115) in let _3 = wkr_sb(p, 3, 114) in let _4 = wkr_sb(p, 4, 47) in let _5 = wkr_sb(p, 5, 108) in let _6 = wkr_sb(p, 6, 111) in let _7 = wkr_sb(p, 7, 99) in let _8 = wkr_sb(p, 8, 97) in let _9 = wkr_sb(p, 9, 108) in let _10 = wkr_sb(p, 10, 47) in let _11 = wkr_sb(p, 11, 108) in let _12 = wkr_sb(p, 12, 105) in let _13 = wkr_sb(p, 13, 98) in let _14 = wkr_sb(p, 14, 101) in let _15 = wkr_sb(p, 15, 120) in let _16 = wkr_sb(p, 16, 101) in let _17 = wkr_sb(p, 17, 99) in let _18 = wkr_sb(p, 18, 47) in let _19 = wkr_sb(p, 19, 103) in let _20 = wkr_sb(p, 20, 115) in let _21 = wkr_sb(p, 21, 47) in let _22 = wkr_sb(p, 22, 103) in let _23 = wkr_sb(p, 23, 115) in let _24 = wkr_sb(p, 24, 95) in let _25 = wkr_sb(p, 25, 119) in let _26 = wkr_sb(p, 26, 103) in let _27 = wkr_sb(p, 27, 95) in let _28 = wkr_sb(p, 28, 107) in let _29 = wkr_sb(p, 29, 101) in let _30 = wkr_sb(p, 30, 101) in let _31 = wkr_sb(p, 31, 112) in let _32 = wkr_sb(p, 32, 97) in let _33 = wkr_sb(p, 33, 108) in let _34 = wkr_sb(p, 34, 105) in let _35 = wkr_sb(p, 35, 118) in let _36 = wkr_sb(p, 36, 101) in let _37 = wkr_sb(p, 37, 95) in let _38 = wkr_sb(p, 38, 99) in let _39 = wkr_sb(p, 39, 104) in let _40 = wkr_sb(p, 40, 101) in let _41 = wkr_sb(p, 41, 99) in let _42 = wkr_sb(p, 42, 107) in let _43 = wkr_sb(p, 43, 46) in let _44 = wkr_sb(p, 44, 101) in let _45 = wkr_sb(p, 45, 108) in let _46 = wkr_sb(p, 46, 102) in let _47 = wkr_sb(p, 47, 0) in 47;

effect(mmap) fn s_chk_a0(p:int) -> int =
  let _0 = wkr_sb(p, 0, 103) in let _1 = wkr_sb(p, 1, 115) in let _2 = wkr_sb(p, 2, 95) in let _3 = wkr_sb(p, 3, 119) in let _4 = wkr_sb(p, 4, 103) in let _5 = wkr_sb(p, 5, 95) in let _6 = wkr_sb(p, 6, 107) in let _7 = wkr_sb(p, 7, 101) in let _8 = wkr_sb(p, 8, 101) in let _9 = wkr_sb(p, 9, 112) in let _10 = wkr_sb(p, 10, 97) in let _11 = wkr_sb(p, 11, 108) in let _12 = wkr_sb(p, 12, 105) in let _13 = wkr_sb(p, 13, 118) in let _14 = wkr_sb(p, 14, 101) in let _15 = wkr_sb(p, 15, 95) in let _16 = wkr_sb(p, 16, 99) in let _17 = wkr_sb(p, 17, 104) in let _18 = wkr_sb(p, 18, 101) in let _19 = wkr_sb(p, 19, 99) in let _20 = wkr_sb(p, 20, 107) in let _21 = wkr_sb(p, 21, 46) in let _22 = wkr_sb(p, 22, 101) in let _23 = wkr_sb(p, 23, 108) in let _24 = wkr_sb(p, 24, 102) in let _25 = wkr_sb(p, 25, 0) in 25;

effect(mmap) fn s_chk_a1(p:int) -> int =
  let _0 = wkr_sb(p, 0, 45) in let _1 = wkr_sb(p, 1, 45) in let _2 = wkr_sb(p, 2, 115) in let _3 = wkr_sb(p, 3, 116) in let _4 = wkr_sb(p, 4, 100) in let _5 = wkr_sb(p, 5, 105) in let _6 = wkr_sb(p, 6, 110) in let _7 = wkr_sb(p, 7, 0) in 7;

effect(mmap) fn s_selftest(p:int) -> int =
  let _0 = wkr_sb(p, 0, 45) in let _1 = wkr_sb(p, 1, 45) in let _2 = wkr_sb(p, 2, 115) in let _3 = wkr_sb(p, 3, 101) in let _4 = wkr_sb(p, 4, 108) in let _5 = wkr_sb(p, 5, 102) in let _6 = wkr_sb(p, 6, 116) in let _7 = wkr_sb(p, 7, 101) in let _8 = wkr_sb(p, 8, 115) in let _9 = wkr_sb(p, 9, 116) in let _10 = wkr_sb(p, 10, 0) in 10;

effect(mmap) fn s_missing(p:int) -> int =
  let _0 = wkr_sb(p, 0, 47) in let _1 = wkr_sb(p, 1, 110) in let _2 = wkr_sb(p, 2, 111) in let _3 = wkr_sb(p, 3, 110) in let _4 = wkr_sb(p, 4, 101) in let _5 = wkr_sb(p, 5, 120) in let _6 = wkr_sb(p, 6, 105) in let _7 = wkr_sb(p, 7, 115) in let _8 = wkr_sb(p, 8, 116) in let _9 = wkr_sb(p, 9, 101) in let _10 = wkr_sb(p, 10, 110) in let _11 = wkr_sb(p, 11, 116) in let _12 = wkr_sb(p, 12, 47) in let _13 = wkr_sb(p, 13, 103) in let _14 = wkr_sb(p, 14, 115) in let _15 = wkr_sb(p, 15, 95) in let _16 = wkr_sb(p, 16, 119) in let _17 = wkr_sb(p, 17, 103) in let _18 = wkr_sb(p, 18, 95) in let _19 = wkr_sb(p, 19, 107) in let _20 = wkr_sb(p, 20, 101) in let _21 = wkr_sb(p, 21, 101) in let _22 = wkr_sb(p, 22, 112) in let _23 = wkr_sb(p, 23, 97) in let _24 = wkr_sb(p, 24, 108) in let _25 = wkr_sb(p, 25, 105) in let _26 = wkr_sb(p, 26, 118) in let _27 = wkr_sb(p, 27, 101) in let _28 = wkr_sb(p, 28, 95) in let _29 = wkr_sb(p, 29, 114) in let _30 = wkr_sb(p, 30, 117) in let _31 = wkr_sb(p, 31, 110) in let _32 = wkr_sb(p, 32, 95) in let _33 = wkr_sb(p, 33, 109) in let _34 = wkr_sb(p, 34, 105) in let _35 = wkr_sb(p, 35, 115) in let _36 = wkr_sb(p, 36, 115) in let _37 = wkr_sb(p, 37, 105) in let _38 = wkr_sb(p, 38, 110) in let _39 = wkr_sb(p, 39, 103) in let _40 = wkr_sb(p, 40, 0) in 40;

effect(write) fn say_pass(fd:int) -> int =
  let b = wkr_mmap_rw(64) in
  let _0 = wkr_sb(b, 0, 71) in let _1 = wkr_sb(b, 1, 83) in let _2 = wkr_sb(b, 2, 95) in let _3 = wkr_sb(b, 3, 87) in let _4 = wkr_sb(b, 4, 71) in let _5 = wkr_sb(b, 5, 95) in let _6 = wkr_sb(b, 6, 75) in let _7 = wkr_sb(b, 7, 69) in let _8 = wkr_sb(b, 8, 69) in let _9 = wkr_sb(b, 9, 80) in let _10 = wkr_sb(b, 10, 65) in let _11 = wkr_sb(b, 11, 76) in let _12 = wkr_sb(b, 12, 73) in let _13 = wkr_sb(b, 13, 86) in let _14 = wkr_sb(b, 14, 69) in let _15 = wkr_sb(b, 15, 95) in let _16 = wkr_sb(b, 16, 82) in let _17 = wkr_sb(b, 17, 85) in let _18 = wkr_sb(b, 18, 78) in let _19 = wkr_sb(b, 19, 95) in let _20 = wkr_sb(b, 20, 83) in let _21 = wkr_sb(b, 21, 69) in let _22 = wkr_sb(b, 22, 76) in let _23 = wkr_sb(b, 23, 70) in let _24 = wkr_sb(b, 24, 84) in let _25 = wkr_sb(b, 25, 69) in let _26 = wkr_sb(b, 26, 83) in let _27 = wkr_sb(b, 27, 84) in let _28 = wkr_sb(b, 28, 61) in let _29 = wkr_sb(b, 29, 80) in let _30 = wkr_sb(b, 30, 65) in let _31 = wkr_sb(b, 31, 83) in let _32 = wkr_sb(b, 32, 83) in let _33 = wkr_sb(b, 33, 32) in let _34 = wkr_sb(b, 34, 54) in let _35 = wkr_sb(b, 35, 47) in let _36 = wkr_sb(b, 36, 54) in let _37 = wkr_sb(b, 37, 10) in
  wkr_write(fd, b, 38);

effect(write) fn say_fail(fd:int) -> int =
  let b = wkr_mmap_rw(64) in
  let _0 = wkr_sb(b, 0, 71) in let _1 = wkr_sb(b, 1, 83) in let _2 = wkr_sb(b, 2, 95) in let _3 = wkr_sb(b, 3, 87) in let _4 = wkr_sb(b, 4, 71) in let _5 = wkr_sb(b, 5, 95) in let _6 = wkr_sb(b, 6, 75) in let _7 = wkr_sb(b, 7, 69) in let _8 = wkr_sb(b, 8, 69) in let _9 = wkr_sb(b, 9, 80) in let _10 = wkr_sb(b, 10, 65) in let _11 = wkr_sb(b, 11, 76) in let _12 = wkr_sb(b, 12, 73) in let _13 = wkr_sb(b, 13, 86) in let _14 = wkr_sb(b, 14, 69) in let _15 = wkr_sb(b, 15, 95) in let _16 = wkr_sb(b, 16, 82) in let _17 = wkr_sb(b, 17, 85) in let _18 = wkr_sb(b, 18, 78) in let _19 = wkr_sb(b, 19, 95) in let _20 = wkr_sb(b, 20, 83) in let _21 = wkr_sb(b, 21, 69) in let _22 = wkr_sb(b, 22, 76) in let _23 = wkr_sb(b, 23, 70) in let _24 = wkr_sb(b, 24, 84) in let _25 = wkr_sb(b, 25, 69) in let _26 = wkr_sb(b, 26, 83) in let _27 = wkr_sb(b, 27, 84) in let _28 = wkr_sb(b, 28, 61) in let _29 = wkr_sb(b, 29, 70) in let _30 = wkr_sb(b, 30, 65) in let _31 = wkr_sb(b, 31, 73) in let _32 = wkr_sb(b, 32, 76) in let _33 = wkr_sb(b, 33, 10) in
  wkr_write(fd, b, 34);

effect(write) fn say_usage(fd:int) -> int =
  let b = wkr_mmap_rw(64) in
  let _0 = wkr_sb(b, 0, 117) in let _1 = wkr_sb(b, 1, 115) in let _2 = wkr_sb(b, 2, 97) in let _3 = wkr_sb(b, 3, 103) in let _4 = wkr_sb(b, 4, 101) in let _5 = wkr_sb(b, 5, 58) in let _6 = wkr_sb(b, 6, 32) in let _7 = wkr_sb(b, 7, 103) in let _8 = wkr_sb(b, 8, 115) in let _9 = wkr_sb(b, 9, 95) in let _10 = wkr_sb(b, 10, 119) in let _11 = wkr_sb(b, 11, 103) in let _12 = wkr_sb(b, 12, 95) in let _13 = wkr_sb(b, 13, 107) in let _14 = wkr_sb(b, 14, 101) in let _15 = wkr_sb(b, 15, 101) in let _16 = wkr_sb(b, 16, 112) in let _17 = wkr_sb(b, 17, 97) in let _18 = wkr_sb(b, 18, 108) in let _19 = wkr_sb(b, 19, 105) in let _20 = wkr_sb(b, 20, 118) in let _21 = wkr_sb(b, 21, 101) in let _22 = wkr_sb(b, 22, 95) in let _23 = wkr_sb(b, 23, 114) in let _24 = wkr_sb(b, 24, 117) in let _25 = wkr_sb(b, 25, 110) in let _26 = wkr_sb(b, 26, 46) in let _27 = wkr_sb(b, 27, 101) in let _28 = wkr_sb(b, 28, 108) in let _29 = wkr_sb(b, 29, 102) in let _30 = wkr_sb(b, 30, 32) in let _31 = wkr_sb(b, 31, 91) in let _32 = wkr_sb(b, 32, 45) in let _33 = wkr_sb(b, 33, 45) in let _34 = wkr_sb(b, 34, 115) in let _35 = wkr_sb(b, 35, 101) in let _36 = wkr_sb(b, 36, 108) in let _37 = wkr_sb(b, 37, 102) in let _38 = wkr_sb(b, 38, 116) in let _39 = wkr_sb(b, 39, 101) in let _40 = wkr_sb(b, 40, 115) in let _41 = wkr_sb(b, 41, 116) in let _42 = wkr_sb(b, 42, 93) in let _43 = wkr_sb(b, 43, 10) in
  wkr_write(fd, b, 44);

effect(write) fn say_err_bin(fd:int) -> int =
  let b = wkr_mmap_rw(64) in
  let _0 = wkr_sb(b, 0, 69) in let _1 = wkr_sb(b, 1, 82) in let _2 = wkr_sb(b, 2, 82) in let _3 = wkr_sb(b, 3, 58) in let _4 = wkr_sb(b, 4, 32) in let _5 = wkr_sb(b, 5, 109) in let _6 = wkr_sb(b, 6, 105) in let _7 = wkr_sb(b, 7, 115) in let _8 = wkr_sb(b, 8, 115) in let _9 = wkr_sb(b, 9, 105) in let _10 = wkr_sb(b, 10, 110) in let _11 = wkr_sb(b, 11, 103) in let _12 = wkr_sb(b, 12, 47) in let _13 = wkr_sb(b, 13, 110) in let _14 = wkr_sb(b, 14, 111) in let _15 = wkr_sb(b, 15, 110) in let _16 = wkr_sb(b, 16, 45) in let _17 = wkr_sb(b, 17, 101) in let _18 = wkr_sb(b, 18, 120) in let _19 = wkr_sb(b, 19, 101) in let _20 = wkr_sb(b, 20, 99) in let _21 = wkr_sb(b, 21, 47) in let _22 = wkr_sb(b, 22, 115) in let _23 = wkr_sb(b, 23, 121) in let _24 = wkr_sb(b, 24, 109) in let _25 = wkr_sb(b, 25, 108) in let _26 = wkr_sb(b, 26, 105) in let _27 = wkr_sb(b, 27, 110) in let _28 = wkr_sb(b, 28, 107) in let _29 = wkr_sb(b, 29, 32) in let _30 = wkr_sb(b, 30, 98) in let _31 = wkr_sb(b, 31, 105) in let _32 = wkr_sb(b, 32, 110) in let _33 = wkr_sb(b, 33, 97) in let _34 = wkr_sb(b, 34, 114) in let _35 = wkr_sb(b, 35, 121) in let _36 = wkr_sb(b, 36, 10) in
  wkr_write(fd, b, 37);

effect(write) fn say_err_pipe(fd:int) -> int =
  let b = wkr_mmap_rw(64) in
  let _0 = wkr_sb(b, 0, 69) in let _1 = wkr_sb(b, 1, 82) in let _2 = wkr_sb(b, 2, 82) in let _3 = wkr_sb(b, 3, 58) in let _4 = wkr_sb(b, 4, 32) in let _5 = wkr_sb(b, 5, 112) in let _6 = wkr_sb(b, 6, 105) in let _7 = wkr_sb(b, 7, 112) in let _8 = wkr_sb(b, 8, 101) in let _9 = wkr_sb(b, 9, 50) in let _10 = wkr_sb(b, 10, 32) in let _11 = wkr_sb(b, 11, 102) in let _12 = wkr_sb(b, 12, 97) in let _13 = wkr_sb(b, 13, 105) in let _14 = wkr_sb(b, 14, 108) in let _15 = wkr_sb(b, 15, 101) in let _16 = wkr_sb(b, 16, 100) in let _17 = wkr_sb(b, 17, 10) in
  wkr_write(fd, b, 18);

effect(write) fn say_err_fork(fd:int) -> int =
  let b = wkr_mmap_rw(64) in
  let _0 = wkr_sb(b, 0, 69) in let _1 = wkr_sb(b, 1, 82) in let _2 = wkr_sb(b, 2, 82) in let _3 = wkr_sb(b, 3, 58) in let _4 = wkr_sb(b, 4, 32) in let _5 = wkr_sb(b, 5, 102) in let _6 = wkr_sb(b, 6, 111) in let _7 = wkr_sb(b, 7, 114) in let _8 = wkr_sb(b, 8, 107) in let _9 = wkr_sb(b, 9, 32) in let _10 = wkr_sb(b, 10, 102) in let _11 = wkr_sb(b, 11, 97) in let _12 = wkr_sb(b, 12, 105) in let _13 = wkr_sb(b, 13, 108) in let _14 = wkr_sb(b, 14, 101) in let _15 = wkr_sb(b, 15, 100) in let _16 = wkr_sb(b, 16, 10) in
  wkr_write(fd, b, 17);

fn wkr_exit_from_status(st:int) -> int =
  let sig = st & 127 in
  sig == 0 ? ((st >> 8) & 255) : (128 + sig);

fn wkr_pipefail_rc(rc1:int, rc2:int) -> int =
  rc1 != 0 ? rc1 : rc2;

effect(mmap) fn wkr_streq_step(ctx:int, i:int) -> int =
  wkr_r64(ctx, 16) != 0 ? ctx :
  (wkr_ub(wkr_r64(ctx, 0), i) != wkr_ub(wkr_r64(ctx, 8), i) ?
     (let _1 = wkr_w64(ctx, 16, 1) in ctx + (_1 & 0)) :
     (wkr_ub(wkr_r64(ctx, 0), i) == 0 ?
        (let _2 = wkr_w64(ctx, 16, 2) in ctx + (_2 & 0)) : ctx));

effect(mmap) fn wkr_streq(a:int, b:int, maxn:int) -> int =
  let ctx = wkr_mmap_rw(32) in
  let _0 = wkr_w64(ctx, 0, a) in
  let _1 = wkr_w64(ctx, 8, b) in
  let _2 = wkr_w64(ctx, 16, 0) in
  let c1 = iterate(wkr_streq_step, maxn, ctx + ((_0 + _1 + _2) & 0)) in
  wkr_r64(c1, 16) == 2 ? 1 : 0;

// Verify regular executable file without following symlinks
effect(openat, fstat, close, mmap) fn wkr_check_exec(path:int) -> int =
  let fd = wkr_open_ro_nf(path) in
  fd < 0 ? 0 :
  (let st = wkr_mmap_rw(256) in
   let r = wkr_fstat(fd, st) in
   let _c = wkr_close(fd) in
   r != 0 ? 0 :
   (let mode = wkr_u32(st, 24) in
    ((mode & 61440) == 32768) && ((mode & 73) != 0) ? 1 : 0));

// Run child 1: /usr/bin/wg show all dump -> stdout = wfd
effect(proc, close, mmap) fn wkr_child_wg(rfd:int, wfd:int) -> int =
  let _c1 = wkr_close(rfd) in
  let _d1 = wkr_dup2(wfd, 1) in
  let _c2 = wfd != 1 ? wkr_close(wfd) : 0 in
  let bin = wkr_mmap_rw(64) in
  let _b = s_wg_bin(bin) in
  let a0 = wkr_mmap_rw(32) in let _0 = s_wg_a0(a0) in
  let a1 = wkr_mmap_rw(32) in let _1 = s_wg_a1(a1) in
  let a2 = wkr_mmap_rw(32) in let _2 = s_wg_a2(a2) in
  let a3 = wkr_mmap_rw(32) in let _3 = s_wg_a3(a3) in
  let argv = wkr_mmap_rw(64) in
  let _v0 = wkr_w64(argv, 0, a0) in
  let _v1 = wkr_w64(argv, 8, a1) in
  let _v2 = wkr_w64(argv, 16, a2) in
  let _v3 = wkr_w64(argv, 24, a3) in
  let _v4 = wkr_w64(argv, 32, 0) in
  let envp = wkr_mmap_rw(16) in
  let _e0 = wkr_w64(envp, 0, 0) in
  let _ex = wkr_execve(bin, argv, envp) in
  wkr_exit(127);

// Run child 2: gs_wg_keepalive_check.elf --stdin <- stdin = rfd
effect(proc, close, mmap) fn wkr_child_chk(rfd:int, wfd:int) -> int =
  let _c1 = wkr_close(wfd) in
  let _d0 = wkr_dup2(rfd, 0) in
  let _c2 = rfd != 0 ? wkr_close(rfd) : 0 in
  let bin = wkr_mmap_rw(96) in
  let _b = s_chk_bin(bin) in
  let a0 = wkr_mmap_rw(64) in let _0 = s_chk_a0(a0) in
  let a1 = wkr_mmap_rw(32) in let _1 = s_chk_a1(a1) in
  let argv = wkr_mmap_rw(48) in
  let _v0 = wkr_w64(argv, 0, a0) in
  let _v1 = wkr_w64(argv, 8, a1) in
  let _v2 = wkr_w64(argv, 16, 0) in
  let envp = wkr_mmap_rw(16) in
  let _e0 = wkr_w64(envp, 0, 0) in
  let _ex = wkr_execve(bin, argv, envp) in
  wkr_exit(127);

effect(openat, fstat, proc, read, write, close, mmap) fn wkr_run_pipeline() -> int =
  let wg_p = wkr_mmap_rw(64) in let _wb = s_wg_bin(wg_p) in
  let chk_p = wkr_mmap_rw(96) in let _cb = s_chk_bin(chk_p) in
  (wkr_check_exec(wg_p) == 0 || wkr_check_exec(chk_p) == 0) ? (let _ = say_err_bin(2) in 2) :
  (let pfds = wkr_mmap_rw(16) in
   let pr = wkr_pipe2(pfds) in
   pr != 0 ? (let _ = say_err_pipe(2) in 2) :
   (let rfd = wkr_i32(pfds, 0) in
    let wfd = wkr_i32(pfds, 4) in
    let p1 = wkr_fork() in
    p1 < 0 ? (let _c1 = wkr_close(rfd) in let _c2 = wkr_close(wfd) in let _ = say_err_fork(2) in 2) :
    p1 == 0 ? wkr_child_wg(rfd, wfd) :
    (let p2 = wkr_fork() in
     p2 < 0 ?
       (let _c1 = wkr_close(rfd) in let _c2 = wkr_close(wfd) in
        let st1 = wkr_mmap_rw(16) in let _w1 = wkr_wait4(p1, st1) in
        let _ = say_err_fork(2) in 2) :
     p2 == 0 ? wkr_child_chk(rfd, wfd) :
     (let _c1 = wkr_close(rfd) in
      let _c2 = wkr_close(wfd) in
      let st1 = wkr_mmap_rw(16) in
      let st2 = wkr_mmap_rw(16) in
      let _w1 = wkr_wait4(p1, st1) in
      let _w2 = wkr_wait4(p2, st2) in
      let rc1 = wkr_exit_from_status(wkr_i32(st1, 0)) in
      let rc2 = wkr_exit_from_status(wkr_i32(st2, 0)) in
      wkr_pipefail_rc(rc1, rc2)))));

effect(openat, fstat, proc, read, write, close, mmap) fn wkr_selftest() -> int =
  let t1 = wkr_exit_from_status(0) == 0 ? 1 : 0 in
  let t2 = wkr_exit_from_status(1280) == 5 ? 1 : 0 in
  let t3 = wkr_exit_from_status(9) == 137 ? 1 : 0 in
  let t4 = (wkr_pipefail_rc(0, 0) == 0 && wkr_pipefail_rc(2, 0) == 2 && wkr_pipefail_rc(0, 3) == 3) ? 1 : 0 in
  let mp = wkr_mmap_rw(64) in let _m = s_missing(mp) in
  let t5 = wkr_check_exec(mp) == 0 ? 1 : 0 in
  let pf = wkr_mmap_rw(16) in
  let pr = wkr_pipe2(pf) in
  let t6 = pr != 0 ? 0 :
    (let rf = wkr_i32(pf, 0) in
     let wf = wkr_i32(pf, 4) in
     let ob = wkr_mmap_rw(16) in let _o0 = wkr_sb(ob, 0, 79) in let _o1 = wkr_sb(ob, 1, 75) in
     let ib = wkr_mmap_rw(16) in
     let wn = wkr_write(wf, ob, 2) in
     let rn = wkr_read(rf, ib, 2) in
     let _c1 = wkr_close(wf) in
     let _c2 = wkr_close(rf) in
     (wn == 2 && rn == 2 && wkr_ub(ib, 0) == 79 && wkr_ub(ib, 1) == 75) ? 1 : 0) in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 in
  ok == 6 ? (let _ = say_pass(1) in 0) : (let _ = say_fail(2) in 1);

effect(openat, fstat, proc, read, write, close, mmap) fn main() -> int =
  let ac = cli_argc() in
  ac == 1 ? wkr_run_pipeline() :
  (ac == 2 ?
     (let sp = wkr_mmap_rw(32) in let _s = s_selftest(sp) in
      wkr_streq(cli_argv_ptr(1), sp, 16) == 1 ? wkr_selftest() :
      (let _ = say_usage(2) in 2)) :
   (let _ = say_usage(2) in 2));
