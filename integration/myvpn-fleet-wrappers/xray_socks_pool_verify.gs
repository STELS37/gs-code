import "std/arena.gs"
import "std/codec_json.gs"

// MYVPN-FLEET-WRAPPERS-B2-ZERO-LIBC-CUTOVER (salts=135401..135420)
// Pure-GS zero-libc replacement for `de2:/usr/local/libexec/xray-socks-pool.py verify`
// Opens /run/xray-socks-pool/manifest.json and shard-{0..7}.json with O_RDONLY|O_NOFOLLOW,
// validates S_ISREG, checks JSON schema==1, shards==8, count>=1, and verifies each shard
// via direct fork+execve(/usr/local/bin/xray, ["xray","run","-test","-config",cfg], envp).
// Exit: 0=OK, 1=validation/xray/selftest fail, 2=io/arg/symlink error.

fn fw_xray_socks_pool_verify_salt() -> int = 135402;

effect(openat) fn xsv_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(openat) fn xsv_open_wo(p:int) -> int = sys_openat(0 - 100, p, 131073, 0);
effect(fstat)  fn xsv_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read)   fn xsv_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write)  fn xsv_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close)  fn xsv_close(fd:int) -> int = sys_close(fd);
effect(mmap)   fn xsv_mmap_rw(n:int) -> int = sys_mmap_rw(n);
effect(proc)   fn xsv_fork() -> int = sys_fork();
effect(proc)   fn xsv_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(proc)   fn xsv_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
effect(proc)   fn xsv_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
effect(proc)   fn xsv_exit(rc:int) -> int = sys_exit(rc);

effect(mmap) fn xsv_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
effect(mmap) fn xsv_sb(p:int, i:int, b:int) -> int = let _w = buf_set_byte(p, i, b & 255) in (_w & 0);
effect(mmap) fn xsv_r64(p:int, o:int) -> int = buf_u64(p, o);
effect(mmap) fn xsv_u32(p:int, o:int) -> int =
  xsv_ub(p, o) | (xsv_ub(p, o + 1) << 8) | (xsv_ub(p, o + 2) << 16) | (xsv_ub(p, o + 3) << 24);
effect(mmap) fn xsv_i32(p:int, o:int) -> int =
  let v = xsv_u32(p, o) in v >= 2147483648 ? v - 4294967296 : v;
effect(mmap) fn xsv_w64(p:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(p, o + 0, v & 255) in
  let _1 = buf_set_byte(p, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(p, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(p, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(p, o + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(p, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(p, o + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(p, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(mmap) fn s_manifest(p:int) -> int =
  let _0 = xsv_sb(p, 0, 47) in let _1 = xsv_sb(p, 1, 114) in let _2 = xsv_sb(p, 2, 117) in let _3 = xsv_sb(p, 3, 110) in let _4 = xsv_sb(p, 4, 47) in let _5 = xsv_sb(p, 5, 120) in let _6 = xsv_sb(p, 6, 114) in let _7 = xsv_sb(p, 7, 97) in let _8 = xsv_sb(p, 8, 121) in let _9 = xsv_sb(p, 9, 45) in let _10 = xsv_sb(p, 10, 115) in let _11 = xsv_sb(p, 11, 111) in let _12 = xsv_sb(p, 12, 99) in let _13 = xsv_sb(p, 13, 107) in let _14 = xsv_sb(p, 14, 115) in let _15 = xsv_sb(p, 15, 45) in let _16 = xsv_sb(p, 16, 112) in let _17 = xsv_sb(p, 17, 111) in let _18 = xsv_sb(p, 18, 111) in let _19 = xsv_sb(p, 19, 108) in let _20 = xsv_sb(p, 20, 47) in let _21 = xsv_sb(p, 21, 109) in let _22 = xsv_sb(p, 22, 97) in let _23 = xsv_sb(p, 23, 110) in let _24 = xsv_sb(p, 24, 105) in let _25 = xsv_sb(p, 25, 102) in let _26 = xsv_sb(p, 26, 101) in let _27 = xsv_sb(p, 27, 115) in let _28 = xsv_sb(p, 28, 116) in let _29 = xsv_sb(p, 29, 46) in let _30 = xsv_sb(p, 30, 106) in let _31 = xsv_sb(p, 31, 115) in let _32 = xsv_sb(p, 32, 111) in let _33 = xsv_sb(p, 33, 110) in let _34 = xsv_sb(p, 34, 0) in 34;

effect(mmap) fn s_shard_prefix(p:int) -> int =
  let _0 = xsv_sb(p, 0, 47) in let _1 = xsv_sb(p, 1, 114) in let _2 = xsv_sb(p, 2, 117) in let _3 = xsv_sb(p, 3, 110) in let _4 = xsv_sb(p, 4, 47) in let _5 = xsv_sb(p, 5, 120) in let _6 = xsv_sb(p, 6, 114) in let _7 = xsv_sb(p, 7, 97) in let _8 = xsv_sb(p, 8, 121) in let _9 = xsv_sb(p, 9, 45) in let _10 = xsv_sb(p, 10, 115) in let _11 = xsv_sb(p, 11, 111) in let _12 = xsv_sb(p, 12, 99) in let _13 = xsv_sb(p, 13, 107) in let _14 = xsv_sb(p, 14, 115) in let _15 = xsv_sb(p, 15, 45) in let _16 = xsv_sb(p, 16, 112) in let _17 = xsv_sb(p, 17, 111) in let _18 = xsv_sb(p, 18, 111) in let _19 = xsv_sb(p, 19, 108) in let _20 = xsv_sb(p, 20, 47) in let _21 = xsv_sb(p, 21, 115) in let _22 = xsv_sb(p, 22, 104) in let _23 = xsv_sb(p, 23, 97) in let _24 = xsv_sb(p, 24, 114) in let _25 = xsv_sb(p, 25, 100) in let _26 = xsv_sb(p, 26, 45) in let _27 = xsv_sb(p, 27, 0) in 27;

effect(mmap) fn s_shard_suffix(p:int) -> int =
  let _0 = xsv_sb(p, 0, 46) in let _1 = xsv_sb(p, 1, 106) in let _2 = xsv_sb(p, 2, 115) in let _3 = xsv_sb(p, 3, 111) in let _4 = xsv_sb(p, 4, 110) in let _5 = xsv_sb(p, 5, 0) in 5;

effect(mmap) fn s_xray_bin(p:int) -> int =
  let _0 = xsv_sb(p, 0, 47) in let _1 = xsv_sb(p, 1, 117) in let _2 = xsv_sb(p, 2, 115) in let _3 = xsv_sb(p, 3, 114) in let _4 = xsv_sb(p, 4, 47) in let _5 = xsv_sb(p, 5, 108) in let _6 = xsv_sb(p, 6, 111) in let _7 = xsv_sb(p, 7, 99) in let _8 = xsv_sb(p, 8, 97) in let _9 = xsv_sb(p, 9, 108) in let _10 = xsv_sb(p, 10, 47) in let _11 = xsv_sb(p, 11, 98) in let _12 = xsv_sb(p, 12, 105) in let _13 = xsv_sb(p, 13, 110) in let _14 = xsv_sb(p, 14, 47) in let _15 = xsv_sb(p, 15, 120) in let _16 = xsv_sb(p, 16, 114) in let _17 = xsv_sb(p, 17, 97) in let _18 = xsv_sb(p, 18, 121) in let _19 = xsv_sb(p, 19, 0) in 19;









effect(mmap) fn s_devnull(p:int) -> int =
  let _0 = xsv_sb(p, 0, 47) in let _1 = xsv_sb(p, 1, 100) in let _2 = xsv_sb(p, 2, 101) in let _3 = xsv_sb(p, 3, 118) in let _4 = xsv_sb(p, 4, 47) in let _5 = xsv_sb(p, 5, 110) in let _6 = xsv_sb(p, 6, 117) in let _7 = xsv_sb(p, 7, 108) in let _8 = xsv_sb(p, 8, 108) in let _9 = xsv_sb(p, 9, 0) in 9;

effect(mmap) fn s_k_schema(p:int) -> int =
  let _0 = xsv_sb(p, 0, 34) in let _1 = xsv_sb(p, 1, 115) in let _2 = xsv_sb(p, 2, 99) in let _3 = xsv_sb(p, 3, 104) in let _4 = xsv_sb(p, 4, 101) in let _5 = xsv_sb(p, 5, 109) in let _6 = xsv_sb(p, 6, 97) in let _7 = xsv_sb(p, 7, 34) in let _8 = xsv_sb(p, 8, 58) in let _9 = xsv_sb(p, 9, 0) in 9;

effect(mmap) fn s_k_shards(p:int) -> int =
  let _0 = xsv_sb(p, 0, 34) in let _1 = xsv_sb(p, 1, 115) in let _2 = xsv_sb(p, 2, 104) in let _3 = xsv_sb(p, 3, 97) in let _4 = xsv_sb(p, 4, 114) in let _5 = xsv_sb(p, 5, 100) in let _6 = xsv_sb(p, 6, 115) in let _7 = xsv_sb(p, 7, 34) in let _8 = xsv_sb(p, 8, 58) in let _9 = xsv_sb(p, 9, 0) in 9;

effect(mmap) fn s_k_count(p:int) -> int =
  let _0 = xsv_sb(p, 0, 34) in let _1 = xsv_sb(p, 1, 99) in let _2 = xsv_sb(p, 2, 111) in let _3 = xsv_sb(p, 3, 117) in let _4 = xsv_sb(p, 4, 110) in let _5 = xsv_sb(p, 5, 116) in let _6 = xsv_sb(p, 6, 34) in let _7 = xsv_sb(p, 7, 58) in let _8 = xsv_sb(p, 8, 0) in 8;

effect(mmap) fn s_selftest(p:int) -> int =
  let _0 = xsv_sb(p, 0, 45) in let _1 = xsv_sb(p, 1, 45) in let _2 = xsv_sb(p, 2, 115) in let _3 = xsv_sb(p, 3, 101) in let _4 = xsv_sb(p, 4, 108) in let _5 = xsv_sb(p, 5, 102) in let _6 = xsv_sb(p, 6, 116) in let _7 = xsv_sb(p, 7, 101) in let _8 = xsv_sb(p, 8, 115) in let _9 = xsv_sb(p, 9, 116) in let _10 = xsv_sb(p, 10, 0) in 10;

effect(mmap) fn s_verify(p:int) -> int =
  let _0 = xsv_sb(p, 0, 118) in let _1 = xsv_sb(p, 1, 101) in let _2 = xsv_sb(p, 2, 114) in let _3 = xsv_sb(p, 3, 105) in let _4 = xsv_sb(p, 4, 102) in let _5 = xsv_sb(p, 5, 121) in let _6 = xsv_sb(p, 6, 0) in 6;

effect(mmap) fn s_missing(p:int) -> int =
  let _0 = xsv_sb(p, 0, 47) in let _1 = xsv_sb(p, 1, 110) in let _2 = xsv_sb(p, 2, 111) in let _3 = xsv_sb(p, 3, 110) in let _4 = xsv_sb(p, 4, 101) in let _5 = xsv_sb(p, 5, 120) in let _6 = xsv_sb(p, 6, 105) in let _7 = xsv_sb(p, 7, 115) in let _8 = xsv_sb(p, 8, 116) in let _9 = xsv_sb(p, 9, 101) in let _10 = xsv_sb(p, 10, 110) in let _11 = xsv_sb(p, 11, 116) in let _12 = xsv_sb(p, 12, 47) in let _13 = xsv_sb(p, 13, 120) in let _14 = xsv_sb(p, 14, 114) in let _15 = xsv_sb(p, 15, 97) in let _16 = xsv_sb(p, 16, 121) in let _17 = xsv_sb(p, 17, 95) in let _18 = xsv_sb(p, 18, 115) in let _19 = xsv_sb(p, 19, 111) in let _20 = xsv_sb(p, 20, 99) in let _21 = xsv_sb(p, 21, 107) in let _22 = xsv_sb(p, 22, 115) in let _23 = xsv_sb(p, 23, 95) in let _24 = xsv_sb(p, 24, 112) in let _25 = xsv_sb(p, 25, 111) in let _26 = xsv_sb(p, 26, 111) in let _27 = xsv_sb(p, 27, 108) in let _28 = xsv_sb(p, 28, 95) in let _29 = xsv_sb(p, 29, 109) in let _30 = xsv_sb(p, 30, 105) in let _31 = xsv_sb(p, 31, 115) in let _32 = xsv_sb(p, 32, 115) in let _33 = xsv_sb(p, 33, 105) in let _34 = xsv_sb(p, 34, 110) in let _35 = xsv_sb(p, 35, 103) in let _36 = xsv_sb(p, 36, 46) in let _37 = xsv_sb(p, 37, 106) in let _38 = xsv_sb(p, 38, 115) in let _39 = xsv_sb(p, 39, 111) in let _40 = xsv_sb(p, 40, 110) in let _41 = xsv_sb(p, 41, 0) in 41;

effect(mmap) fn s_sample_ok(p:int) -> int = ((xsv_sb(p,0,123) + xsv_sb(p,1,34) + xsv_sb(p,2,115) + xsv_sb(p,3,99) + xsv_sb(p,4,104) + xsv_sb(p,5,101) + xsv_sb(p,6,109) + xsv_sb(p,7,97) + xsv_sb(p,8,34) + xsv_sb(p,9,58) + xsv_sb(p,10,49) + xsv_sb(p,11,44) + xsv_sb(p,12,34) + xsv_sb(p,13,115) + xsv_sb(p,14,104) + xsv_sb(p,15,97) + xsv_sb(p,16,114) + xsv_sb(p,17,100) + xsv_sb(p,18,115) + xsv_sb(p,19,34) + xsv_sb(p,20,58) + xsv_sb(p,21,56) + xsv_sb(p,22,44) + xsv_sb(p,23,34) + xsv_sb(p,24,99) + xsv_sb(p,25,111) + xsv_sb(p,26,117) + xsv_sb(p,27,110) + xsv_sb(p,28,116) + xsv_sb(p,29,34) + xsv_sb(p,30,58) + xsv_sb(p,31,57) + xsv_sb(p,32,54) + xsv_sb(p,33,52) + xsv_sb(p,34,125) + xsv_sb(p,35,0)) & 0) + 35;

effect(mmap) fn s_sample_bad(p:int) -> int = ((xsv_sb(p,0,123) + xsv_sb(p,1,34) + xsv_sb(p,2,115) + xsv_sb(p,3,99) + xsv_sb(p,4,104) + xsv_sb(p,5,101) + xsv_sb(p,6,109) + xsv_sb(p,7,97) + xsv_sb(p,8,34) + xsv_sb(p,9,58) + xsv_sb(p,10,49) + xsv_sb(p,11,44) + xsv_sb(p,12,34) + xsv_sb(p,13,115) + xsv_sb(p,14,104) + xsv_sb(p,15,97) + xsv_sb(p,16,114) + xsv_sb(p,17,100) + xsv_sb(p,18,115) + xsv_sb(p,19,34) + xsv_sb(p,20,58) + xsv_sb(p,21,52) + xsv_sb(p,22,44) + xsv_sb(p,23,34) + xsv_sb(p,24,99) + xsv_sb(p,25,111) + xsv_sb(p,26,117) + xsv_sb(p,27,110) + xsv_sb(p,28,116) + xsv_sb(p,29,34) + xsv_sb(p,30,58) + xsv_sb(p,31,48) + xsv_sb(p,32,125) + xsv_sb(p,33,0)) & 0) + 33;

effect(write) fn say_pass(fd:int) -> int =
  let b = xsv_mmap_rw(64) in
  let _0 = xsv_sb(b, 0, 88) in let _1 = xsv_sb(b, 1, 82) in let _2 = xsv_sb(b, 2, 65) in let _3 = xsv_sb(b, 3, 89) in let _4 = xsv_sb(b, 4, 95) in let _5 = xsv_sb(b, 5, 83) in let _6 = xsv_sb(b, 6, 79) in let _7 = xsv_sb(b, 7, 67) in let _8 = xsv_sb(b, 8, 75) in let _9 = xsv_sb(b, 9, 83) in let _10 = xsv_sb(b, 10, 95) in let _11 = xsv_sb(b, 11, 80) in let _12 = xsv_sb(b, 12, 79) in let _13 = xsv_sb(b, 13, 79) in let _14 = xsv_sb(b, 14, 76) in let _15 = xsv_sb(b, 15, 95) in let _16 = xsv_sb(b, 16, 86) in let _17 = xsv_sb(b, 17, 69) in let _18 = xsv_sb(b, 18, 82) in let _19 = xsv_sb(b, 19, 73) in let _20 = xsv_sb(b, 20, 70) in let _21 = xsv_sb(b, 21, 89) in let _22 = xsv_sb(b, 22, 95) in let _23 = xsv_sb(b, 23, 83) in let _24 = xsv_sb(b, 24, 69) in let _25 = xsv_sb(b, 25, 76) in let _26 = xsv_sb(b, 26, 70) in let _27 = xsv_sb(b, 27, 84) in let _28 = xsv_sb(b, 28, 69) in let _29 = xsv_sb(b, 29, 83) in let _30 = xsv_sb(b, 30, 84) in let _31 = xsv_sb(b, 31, 61) in let _32 = xsv_sb(b, 32, 80) in let _33 = xsv_sb(b, 33, 65) in let _34 = xsv_sb(b, 34, 83) in let _35 = xsv_sb(b, 35, 83) in let _36 = xsv_sb(b, 36, 32) in let _37 = xsv_sb(b, 37, 54) in let _38 = xsv_sb(b, 38, 47) in let _39 = xsv_sb(b, 39, 54) in let _40 = xsv_sb(b, 40, 10) in
  xsv_write(fd, b, 41);

effect(write) fn say_fail(fd:int) -> int =
  let b = xsv_mmap_rw(64) in
  let _0 = xsv_sb(b, 0, 88) in let _1 = xsv_sb(b, 1, 82) in let _2 = xsv_sb(b, 2, 65) in let _3 = xsv_sb(b, 3, 89) in let _4 = xsv_sb(b, 4, 95) in let _5 = xsv_sb(b, 5, 83) in let _6 = xsv_sb(b, 6, 79) in let _7 = xsv_sb(b, 7, 67) in let _8 = xsv_sb(b, 8, 75) in let _9 = xsv_sb(b, 9, 83) in let _10 = xsv_sb(b, 10, 95) in let _11 = xsv_sb(b, 11, 80) in let _12 = xsv_sb(b, 12, 79) in let _13 = xsv_sb(b, 13, 79) in let _14 = xsv_sb(b, 14, 76) in let _15 = xsv_sb(b, 15, 95) in let _16 = xsv_sb(b, 16, 86) in let _17 = xsv_sb(b, 17, 69) in let _18 = xsv_sb(b, 18, 82) in let _19 = xsv_sb(b, 19, 73) in let _20 = xsv_sb(b, 20, 70) in let _21 = xsv_sb(b, 21, 89) in let _22 = xsv_sb(b, 22, 95) in let _23 = xsv_sb(b, 23, 83) in let _24 = xsv_sb(b, 24, 69) in let _25 = xsv_sb(b, 25, 76) in let _26 = xsv_sb(b, 26, 70) in let _27 = xsv_sb(b, 27, 84) in let _28 = xsv_sb(b, 28, 69) in let _29 = xsv_sb(b, 29, 83) in let _30 = xsv_sb(b, 30, 84) in let _31 = xsv_sb(b, 31, 61) in let _32 = xsv_sb(b, 32, 70) in let _33 = xsv_sb(b, 33, 65) in let _34 = xsv_sb(b, 34, 73) in let _35 = xsv_sb(b, 35, 76) in let _36 = xsv_sb(b, 36, 10) in
  xsv_write(fd, b, 37);

effect(write) fn say_usage(fd:int) -> int =
  let b = xsv_mmap_rw(64) in
  let _0 = xsv_sb(b, 0, 117) in let _1 = xsv_sb(b, 1, 115) in let _2 = xsv_sb(b, 2, 97) in let _3 = xsv_sb(b, 3, 103) in let _4 = xsv_sb(b, 4, 101) in let _5 = xsv_sb(b, 5, 58) in let _6 = xsv_sb(b, 6, 32) in let _7 = xsv_sb(b, 7, 120) in let _8 = xsv_sb(b, 8, 114) in let _9 = xsv_sb(b, 9, 97) in let _10 = xsv_sb(b, 10, 121) in let _11 = xsv_sb(b, 11, 95) in let _12 = xsv_sb(b, 12, 115) in let _13 = xsv_sb(b, 13, 111) in let _14 = xsv_sb(b, 14, 99) in let _15 = xsv_sb(b, 15, 107) in let _16 = xsv_sb(b, 16, 115) in let _17 = xsv_sb(b, 17, 95) in let _18 = xsv_sb(b, 18, 112) in let _19 = xsv_sb(b, 19, 111) in let _20 = xsv_sb(b, 20, 111) in let _21 = xsv_sb(b, 21, 108) in let _22 = xsv_sb(b, 22, 95) in let _23 = xsv_sb(b, 23, 118) in let _24 = xsv_sb(b, 24, 101) in let _25 = xsv_sb(b, 25, 114) in let _26 = xsv_sb(b, 26, 105) in let _27 = xsv_sb(b, 27, 102) in let _28 = xsv_sb(b, 28, 121) in let _29 = xsv_sb(b, 29, 46) in let _30 = xsv_sb(b, 30, 101) in let _31 = xsv_sb(b, 31, 108) in let _32 = xsv_sb(b, 32, 102) in let _33 = xsv_sb(b, 33, 32) in let _34 = xsv_sb(b, 34, 91) in let _35 = xsv_sb(b, 35, 118) in let _36 = xsv_sb(b, 36, 101) in let _37 = xsv_sb(b, 37, 114) in let _38 = xsv_sb(b, 38, 105) in let _39 = xsv_sb(b, 39, 102) in let _40 = xsv_sb(b, 40, 121) in let _41 = xsv_sb(b, 41, 124) in let _42 = xsv_sb(b, 42, 45) in let _43 = xsv_sb(b, 43, 45) in let _44 = xsv_sb(b, 44, 115) in let _45 = xsv_sb(b, 45, 101) in let _46 = xsv_sb(b, 46, 108) in let _47 = xsv_sb(b, 47, 102) in let _48 = xsv_sb(b, 48, 116) in let _49 = xsv_sb(b, 49, 101) in let _50 = xsv_sb(b, 50, 115) in let _51 = xsv_sb(b, 51, 116) in let _52 = xsv_sb(b, 52, 93) in let _53 = xsv_sb(b, 53, 10) in
  xsv_write(fd, b, 54);









effect(write) fn say_ok_pre(fd:int) -> int =
  let b = xsv_mmap_rw(64) in
  let _0 = xsv_sb(b, 0, 123) in let _1 = xsv_sb(b, 1, 34) in let _2 = xsv_sb(b, 2, 111) in let _3 = xsv_sb(b, 3, 107) in let _4 = xsv_sb(b, 4, 34) in let _5 = xsv_sb(b, 5, 58) in let _6 = xsv_sb(b, 6, 116) in let _7 = xsv_sb(b, 7, 114) in let _8 = xsv_sb(b, 8, 117) in let _9 = xsv_sb(b, 9, 101) in let _10 = xsv_sb(b, 10, 44) in let _11 = xsv_sb(b, 11, 34) in let _12 = xsv_sb(b, 12, 99) in let _13 = xsv_sb(b, 13, 111) in let _14 = xsv_sb(b, 14, 117) in let _15 = xsv_sb(b, 15, 110) in let _16 = xsv_sb(b, 16, 116) in let _17 = xsv_sb(b, 17, 34) in let _18 = xsv_sb(b, 18, 58) in
  xsv_write(fd, b, 19);

effect(write) fn say_ok_post(fd:int) -> int =
  let b = xsv_mmap_rw(64) in
  let _0 = xsv_sb(b, 0, 44) in let _1 = xsv_sb(b, 1, 34) in let _2 = xsv_sb(b, 2, 115) in let _3 = xsv_sb(b, 3, 104) in let _4 = xsv_sb(b, 4, 97) in let _5 = xsv_sb(b, 5, 114) in let _6 = xsv_sb(b, 6, 100) in let _7 = xsv_sb(b, 7, 115) in let _8 = xsv_sb(b, 8, 34) in let _9 = xsv_sb(b, 9, 58) in let _10 = xsv_sb(b, 10, 56) in let _11 = xsv_sb(b, 11, 125) in let _12 = xsv_sb(b, 12, 10) in
  xsv_write(fd, b, 13);

fn xsv_exit_from_status(st:int) -> int =
  let sig = st & 127 in
  sig == 0 ? ((st >> 8) & 255) : (128 + sig);

effect(mmap) fn xsv_streq_step(ctx:int, i:int) -> int =
  xsv_r64(ctx, 16) != 0 ? ctx :
  (xsv_ub(xsv_r64(ctx, 0), i) != xsv_ub(xsv_r64(ctx, 8), i) ?
     (let _1 = xsv_w64(ctx, 16, 1) in ctx + (_1 & 0)) :
     (xsv_ub(xsv_r64(ctx, 0), i) == 0 ?
        (let _2 = xsv_w64(ctx, 16, 2) in ctx + (_2 & 0)) : ctx));

effect(mmap) fn xsv_streq(a:int, b:int, maxn:int) -> int =
  let ctx = xsv_mmap_rw(32) in
  let _0 = xsv_w64(ctx, 0, a) in
  let _1 = xsv_w64(ctx, 8, b) in
  let _2 = xsv_w64(ctx, 16, 0) in
  let c1 = iterate(xsv_streq_step, maxn, ctx + ((_0 + _1 + _2) & 0)) in
  xsv_r64(c1, 16) == 2 ? 1 : 0;

/// [xray socks pool verify] Copy unquoted key bytes from quoted "key": into dst.
effect(mmap) fn xsv_strip_key_step(dst:int, i:int, src:int) -> int =
  let _w = xsv_sb(dst, i, xsv_ub(src, i + 1)) in
  dst + (_w & 0);

/// [xray socks pool verify] Read top-level non-negative JSON integer via canonical std/codec_json.gs (fail-closed -1).
effect(mmap) fn xsv_json_uint(buf:int, blen:int, key:int, klen:int) -> int =
  (blen <= 0 || klen < 4 || klen > 66 || xsv_ub(key, 0) != 34 || xsv_ub(key, klen - 2) != 34 || xsv_ub(key, klen - 1) != 58) ? (0 - 1) :
  (let mem = xsv_mmap_rw(256) in
   let uk = mem + 0 in
   let sl = mem + 128 in
   let scr = mem + 160 in
   let n = klen - 3 in
   let _c = iterate(xsv_strip_key_step, n, uk, key) in
   let _z = xsv_sb(uk, n, 0) in
   let slp = slice_make(sl, buf, blen) in
   let v = json_get_i64(slp, uk + ((_c + _z) & 0), scr) in
   (k_get_u32_le(scr, 28) == 1 && v >= 0) ? v : (0 - 1));

/// [xray socks pool verify] Build escaped-quote regression JSON: {"a":"x\"y","count":777} (24 bytes).
effect(mmap) fn xsv_sample_esc(p:int) -> int =
  let _0=xsv_sb(p,0,123) in let _1=xsv_sb(p,1,34) in let _2=xsv_sb(p,2,97) in let _3=xsv_sb(p,3,34) in
  let _4=xsv_sb(p,4,58) in let _5=xsv_sb(p,5,34) in let _6=xsv_sb(p,6,120) in let _7=xsv_sb(p,7,92) in
  let _8=xsv_sb(p,8,34) in let _9=xsv_sb(p,9,121) in let _10=xsv_sb(p,10,34) in let _11=xsv_sb(p,11,44) in
  let _12=s_k_count(p+12) in let _13=xsv_sb(p,20,55) in let _14=xsv_sb(p,21,55) in let _15=xsv_sb(p,22,55) in
  let _16=xsv_sb(p,23,125) in
  24 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16)&0);

/// [xray socks pool verify] Build nested-object regression JSON: {"n":{"count":999},"count":42} (30 bytes).
effect(mmap) fn xsv_sample_nest(p:int) -> int =
  let _0=xsv_sb(p,0,123) in let _1=xsv_sb(p,1,34) in let _2=xsv_sb(p,2,110) in let _3=xsv_sb(p,3,34) in
  let _4=xsv_sb(p,4,58) in let _5=xsv_sb(p,5,123) in let _6=s_k_count(p+6) in
  let _7=xsv_sb(p,14,57) in let _8=xsv_sb(p,15,57) in let _9=xsv_sb(p,16,57) in
  let _10=xsv_sb(p,17,125) in let _11=xsv_sb(p,18,44) in let _12=s_k_count(p+19) in
  let _13=xsv_sb(p,27,52) in let _14=xsv_sb(p,28,50) in let _15=xsv_sb(p,29,125) in
  30 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15)&0);

effect(mmap) fn xsv_uint_step(ctx:int, i:int) -> int =
  xsv_r64(ctx, 24) != 0 ? ctx :
  (let v = xsv_r64(ctx, 8) in
   let pos = xsv_r64(ctx, 16) in
   let _w = xsv_sb(xsv_r64(ctx, 0), pos, 48 + (v % 10)) in
   let q = v / 10 in
   q == 0 ?
     (let _d = xsv_w64(ctx, 24, 1) in ctx + ((_w + _d) & 0)) :
     (let _v = xsv_w64(ctx, 8, q) in let _p = xsv_w64(ctx, 16, pos - 1) in ctx + ((_w + _v + _p) & 0)));

effect(write, mmap) fn xsv_write_uint(fd:int, n:int) -> int =
  let tmp = xsv_mmap_rw(32) in
  let ctx = xsv_mmap_rw(32) in
  let _0 = xsv_w64(ctx, 0, tmp) in
  let _1 = xsv_w64(ctx, 8, n) in
  let _2 = xsv_w64(ctx, 16, 24) in
  let _3 = xsv_w64(ctx, 24, 0) in
  let c1 = iterate(xsv_uint_step, 20, ctx + ((_0 + _1 + _2 + _3) & 0)) in
  let start = xsv_r64(c1, 16) in
  xsv_write(fd, tmp + start, 25 - start);

// Build /run/xray-socks-pool/shard-<idx>.json (idx in 0..7)
effect(mmap) fn xsv_build_shard_path(out:int, idx:int) -> int =
  let pl = s_shard_prefix(out) in
  let _d = xsv_sb(out, pl, 48 + idx) in
  let sl = s_shard_suffix(out + pl + 1) in
  pl + 1 + sl;

// Verify regular non-symlink file with size > 0
effect(openat, fstat, close, mmap) fn xsv_check_reg_nonempty(path:int) -> int =
  let fd = xsv_open_ro_nf(path) in
  fd < 0 ? 0 :
  (let st = xsv_mmap_rw(256) in
   let r = xsv_fstat(fd, st) in
   let _c = xsv_close(fd) in
   r != 0 ? 0 :
   (let mode = xsv_u32(st, 24) in
    let sz = xsv_r64(st, 48) in
    ((mode & 61440) == 32768) && (sz > 0) ? 1 : 0));

effect(openat, fstat, read, close, mmap) fn xsv_read_manifest(path:int, buf:int, maxn:int) -> int =
  let fd = xsv_open_ro_nf(path) in
  fd < 0 ? (0 - 1) :
  (let st = xsv_mmap_rw(256) in
   let r = xsv_fstat(fd, st) in
   r != 0 ? (let _c = xsv_close(fd) in 0 - 1) :
   (let mode = xsv_u32(st, 24) in
    let sz = xsv_r64(st, 48) in
    (((mode & 61440) != 32768) || sz <= 0 || sz > maxn) ? (let _c = xsv_close(fd) in 0 - 1) :
    (let n = xsv_read(fd, buf, sz) in
     let _c = xsv_close(fd) in
     n)));

// Child process: redirect stdout/stderr to /dev/null
effect(openat, proc, close, mmap) fn xsv_redirect_null() -> int =
  let dnp = xsv_mmap_rw(32) in let _dn = s_devnull(dnp) in
  let dn = xsv_open_wo(dnp) in
  let _d1 = dn >= 0 ? xsv_dup2(dn, 1) : 0 in
  let _d2 = dn >= 0 ? xsv_dup2(dn, 2) : 0 in
  dn > 2 ? xsv_close(dn) : 0;

// Child process: execve xray run -test -config <cfg>
effect(openat, proc, close, mmap) fn xsv_child_xray(cfg:int) -> int =
  let _rn = xsv_redirect_null() in
  let bin = xsv_mmap_rw(64) in let _b = s_xray_bin(bin) in
  let ab = xsv_mmap_rw(128) in
  let _0 = (xsv_sb(ab+0,0,120) + xsv_sb(ab+0,1,114) + xsv_sb(ab+0,2,97) + xsv_sb(ab+0,3,121) + xsv_sb(ab+0,4,0)) in
  let _1 = (xsv_sb(ab+16,0,114) + xsv_sb(ab+16,1,117) + xsv_sb(ab+16,2,110) + xsv_sb(ab+16,3,0)) in
  let _2 = (xsv_sb(ab+32,0,45) + xsv_sb(ab+32,1,116) + xsv_sb(ab+32,2,101) + xsv_sb(ab+32,3,115) + xsv_sb(ab+32,4,116) + xsv_sb(ab+32,5,0)) in
  let _3 = (xsv_sb(ab+48,0,45) + xsv_sb(ab+48,1,99) + xsv_sb(ab+48,2,111) + xsv_sb(ab+48,3,110) + xsv_sb(ab+48,4,102) + xsv_sb(ab+48,5,105) + xsv_sb(ab+48,6,103) + xsv_sb(ab+48,7,0)) in
  let argv = xsv_mmap_rw(64) in
  let _v0 = xsv_w64(argv, 0, ab) in
  let _v1 = xsv_w64(argv, 8, ab + 16) in
  let _v2 = xsv_w64(argv, 16, ab + 32) in
  let _v3 = xsv_w64(argv, 24, ab + 48) in
  let _v4 = xsv_w64(argv, 32, cfg) in
  let _v5 = xsv_w64(argv, 40, 0) in
  let envp = xsv_mmap_rw(16) in let _e0 = xsv_w64(envp, 0, 0) in
  let _ex = xsv_execve(bin, argv, envp) in
  xsv_exit(127);

effect(openat, proc, close, mmap) fn xsv_run_xray_test(cfg:int) -> int =
  let pid = xsv_fork() in
  pid < 0 ? 2 :
  pid == 0 ? xsv_child_xray(cfg) :
  (let st = xsv_mmap_rw(16) in
   let _w = xsv_wait4(pid, st) in
   xsv_exit_from_status(xsv_i32(st, 0)));

effect(openat, fstat, proc, read, write, close, mmap) fn xsv_verify_shard_step(rc:int, idx:int) -> int =
  rc != 0 ? rc :
  (let sp = xsv_mmap_rw(96) in
   let _l = xsv_build_shard_path(sp, idx) in
   xsv_check_reg_nonempty(sp) == 0 ? (let _ = say_fail(2) in 1) :
   (let xr = xsv_run_xray_test(sp) in
    xr != 0 ? (let _ = say_fail(2) in 1) : 0));

effect(write, mmap) fn xsv_print_ok(count:int) -> int =
  let _p1 = say_ok_pre(1) in
  let _p2 = xsv_write_uint(1, count) in
  let _p3 = say_ok_post(1) in
  (_p1 + _p2 + _p3) & 0;

effect(openat, fstat, proc, read, write, close, mmap) fn xsv_check_manifest_hdr(buf:int, n:int) -> int =
  let ks = xsv_mmap_rw(32) in let _ks = s_k_schema(ks) in
  let kd = xsv_mmap_rw(32) in let _kd = s_k_shards(kd) in
  let kc = xsv_mmap_rw(32) in let _kc = s_k_count(kc) in
  let schema = xsv_json_uint(buf, n, ks, 9) in
  let shards = xsv_json_uint(buf, n, kd, 9) in
  let count = xsv_json_uint(buf, n, kc, 8) in
  (schema != 1 || shards != 8 || count <= 0) ? (0 - 1) : count;

effect(openat, fstat, proc, read, write, close, mmap) fn xsv_verify_all() -> int =
  let mp = xsv_mmap_rw(96) in let _m = s_manifest(mp) in
  let buf = xsv_mmap_rw(262144) in
  let n = xsv_read_manifest(mp, buf, 260000) in
  n <= 0 ? (let _ = say_fail(2) in 2) :
  (let count = xsv_check_manifest_hdr(buf, n) in
   count <= 0 ? (let _ = say_fail(2) in 1) :
   (let rc = iterate(xsv_verify_shard_step, 8, 0) in
    rc != 0 ? rc : xsv_print_ok(count)));

effect(openat, fstat, read, write, close, mmap) fn xsv_selftest() -> int =
  let okb = xsv_mmap_rw(128) in let okl = s_sample_ok(okb) in
  let badb = xsv_mmap_rw(128) in let badl = s_sample_bad(badb) in
  let ks = xsv_mmap_rw(32) in let _ks = s_k_schema(ks) in
  let kd = xsv_mmap_rw(32) in let _kd = s_k_shards(kd) in
  let kc = xsv_mmap_rw(32) in let _kc = s_k_count(kc) in
  let t1 = xsv_json_uint(okb, okl, ks, 9) == 1 ? 1 : 0 in
  let t2 = xsv_json_uint(okb, okl, kd, 9) == 8 ? 1 : 0 in
  let t3 = xsv_json_uint(okb, okl, kc, 8) == 964 ? 1 : 0 in
  let t4 = (xsv_json_uint(badb, badl, kd, 9) == 4 && xsv_json_uint(badb, badl, kc, 8) == 0) ? 1 : 0 in
  let mp = xsv_mmap_rw(96) in let _m = s_missing(mp) in
  let t5 = xsv_check_reg_nonempty(mp) == 0 ? 1 : 0 in
  let sp = xsv_mmap_rw(96) in let sl = xsv_build_shard_path(sp, 7) in
  let t6 = (sl == 33 && xsv_ub(sp, 27) == 55 && xsv_ub(sp, 28) == 46) ? 1 : 0 in
  let eb = xsv_mmap_rw(64) in let el = xsv_sample_esc(eb) in
  let t7 = xsv_json_uint(eb, el, kc, 8) == 777 ? 1 : 0 in
  let nb = xsv_mmap_rw(64) in let nl = xsv_sample_nest(nb) in
  let t8 = xsv_json_uint(nb, nl, kc, 8) == 42 ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 in
  ok == 8 ? (let _ = say_pass(1) in 0) : (let _ = say_fail(2) in 1);

effect(openat, fstat, proc, read, write, close, mmap) fn main() -> int =
  let ac = cli_argc() in
  ac == 1 ? xsv_verify_all() :
  (ac == 2 ?
     (let sp = xsv_mmap_rw(32) in let _s = s_selftest(sp) in
      let vp = xsv_mmap_rw(32) in let _v = s_verify(vp) in
      xsv_streq(cli_argv_ptr(1), sp, 16) == 1 ? xsv_selftest() :
      xsv_streq(cli_argv_ptr(1), vp, 16) == 1 ? xsv_verify_all() :
      (let _ = say_usage(2) in 2)) :
   (let _ = say_usage(2) in 2));
