// RU1-RU2-INGRESS-GS-PURE-ZERO-LIBC-AUDIT-V1 (salts=135061..135080)
// Pure-GS zero-libc replacement for legacy GCC C ELF
// /usr/local/libexec/ru-ingress-gs/myvpn_wg0_presence_recovery.elf
// on myvpn-ru1-control and myvpn-ru2-control.
// Uses O_RDONLY|O_NOFOLLOW (131072), iterate(), zero libc, zero forks.

/// Returns the unique build salt for myvpn_wg0_presence_recovery.
fn w34_myvpn_wg0_presence_recovery_salt() -> int = 135061;

/// Opens a file read-only with O_NOFOLLOW.
effect(openat) fn rw_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Reads bytes from an open file descriptor into a buffer.
effect(read)   fn rw_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Writes bytes from a buffer to an open file descriptor.
effect(write)  fn rw_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Closes an open file descriptor.
effect(close)  fn rw_close(fd:int) -> int = sys_close(fd);
/// Allocates an anonymous read-write memory mapping.
effect(mmap)   fn rw_mmap_rw(n:int) -> int = sys_mmap_rw(n);

/// Writes a byte to a buffer with bounds safety.
effect(mmap) fn rw_cb(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Stores a byte value at buffer offset.
effect(mmap) fn rw_put(p:int, i:int, b:int) -> int = let _w = buf_set_byte(p, i, b & 255) in (_w & 0);
/// Stores a 64-bit unsigned integer into the buffer.
effect(mmap) fn rw_put_u64(p:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(p, off + 0, v & 255) in
  let _1 = buf_set_byte(p, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(p, off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(p, off + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(p, off + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(p, off + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(p, off + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(p, off + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

/// Appends a single raw byte to the output buffer.
effect(mmap, write) fn rw_emit_b(fd:int, p:int, n:int) -> int =
  let _w = n > 0 ? rw_write(fd, p, n) : 0 in (_w & 0);

/// Compares one byte position between two C strings.
effect(mmap) fn rw_streq_step(ctx:int, i:int) -> int =
  let eq = buf_u64(ctx, 16) in
  eq != 1 ? ctx :
  (let a = buf_u64(ctx, 0) in
   let b = buf_u64(ctx, 8) in
   let ca = rw_cb(a, i) in
   let cb = rw_cb(b, i) in
   ca != cb ? (let _z = rw_put_u64(ctx, 16, 0) in ctx + (_z & 0)) :
   ca == 0 ? (let _z = rw_put_u64(ctx, 16, 2) in ctx + (_z & 0)) :
   ctx);

/// Returns 1 if two NUL-terminated C strings match.
effect(mmap) fn rw_streq(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  (let ctx = rw_mmap_rw(64) in
   let _0 = rw_put_u64(ctx, 0, a) in
   let _1 = rw_put_u64(ctx, 8, b) in
   let _2 = rw_put_u64(ctx, 16, 1) in
   let c1 = iterate(rw_streq_step, 64, ctx + ((_0 + _1 + _2) & 0)) in
   let r = buf_u64(c1, 16) in
   (r == 2 || r == 1) ? 1 : 0);

/// Matches one byte while checking a literal at offset.
effect(mmap) fn rw_match_at_step(ctx:int, j:int) -> int =
  let ok = buf_u64(ctx, 32) in
  ok == 0 ? ctx :
  (let hay = buf_u64(ctx, 0) in
   let pos = buf_u64(ctx, 16) in
   let pat = buf_u64(ctx, 24) in
   rw_cb(hay, pos + j) != rw_cb(pat, j)
     ? (let _z = rw_put_u64(ctx, 32, 0) in ctx + (_z & 0))
     : ctx);

/// Advances the substring scan by one offset.
effect(mmap) fn rw_contains_step(ctx:int, i:int) -> int =
  let found = buf_u64(ctx, 48) in
  found == 1 ? ctx :
  (let hlen = buf_u64(ctx, 8) in
   let plen = buf_u64(ctx, 40) in
   (i + plen > hlen) ? ctx :
   (let _p = rw_put_u64(ctx, 16, i) in
    let _o = rw_put_u64(ctx, 32, 1) in
    let c1 = iterate(rw_match_at_step, plen, ctx + ((_p + _o) & 0)) in
    buf_u64(c1, 32) == 1
      ? (let _f = rw_put_u64(c1, 48, 1) in c1 + (_f & 0))
      : c1));

/// Returns 1 if the buffer slice contains the target substring.
effect(mmap) fn rw_contains(hay:int, hlen:int, pat:int, plen:int) -> int =
  (hlen <= 0 || plen <= 0 || plen > hlen) ? 0 :
  (let ctx = rw_mmap_rw(64) in
   let _0 = rw_put_u64(ctx, 0, hay) in
   let _1 = rw_put_u64(ctx, 8, hlen) in
   let _2 = rw_put_u64(ctx, 16, 0) in
   let _3 = rw_put_u64(ctx, 24, pat) in
   let _4 = rw_put_u64(ctx, 32, 0) in
   let _5 = rw_put_u64(ctx, 40, plen) in
   let _6 = rw_put_u64(ctx, 48, 0) in
   let c1 = iterate(rw_contains_step, (hlen - plen) + 1, ctx + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0)) in
   buf_u64(c1, 48));

// state: 0=ws, 1=saw '0', 2=hex, 3=dec, 4=done
/// Processes one byte while parsing interface flags.
effect(mmap) fn rw_parse_step(ctx:int, i:int) -> int =
  let st = buf_u64(ctx, 16) in
  st == 4 ? ctx :
  (let buf = buf_u64(ctx, 0) in
   let n = buf_u64(ctx, 8) in
   i >= n ? (let _z = rw_put_u64(ctx, 16, 4) in ctx + (_z & 0)) :
   (let c = rw_cb(buf, i) in
    let ws = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0 in
    let dig = (c >= 48 && c <= 57) ? 1 : 0 in
    let hl = (c >= 97 && c <= 102) ? 1 : 0 in
    let hu = (c >= 65 && c <= 70) ? 1 : 0 in
    let hx = (c == 120 || c == 88) ? 1 : 0 in
    let val = buf_u64(ctx, 24) in
    let nd = buf_u64(ctx, 32) in
    st == 0 ?
      (ws == 1 ? ctx :
       c == 48 ? (let _a = rw_put_u64(ctx, 16, 1) in let _b = rw_put_u64(ctx, 32, 1) in ctx + ((_a + _b) & 0)) :
       dig == 1 ? (let _a = rw_put_u64(ctx, 16, 3) in let _b = rw_put_u64(ctx, 24, c - 48) in let _c = rw_put_u64(ctx, 32, 1) in ctx + ((_a + _b + _c) & 0)) :
       (let _z = rw_put_u64(ctx, 16, 4) in ctx + (_z & 0))) :
    st == 1 ?
      (hx == 1 ? (let _a = rw_put_u64(ctx, 16, 2) in let _b = rw_put_u64(ctx, 32, 0) in ctx + ((_a + _b) & 0)) :
       dig == 1 ? (let _a = rw_put_u64(ctx, 16, 3) in let _b = rw_put_u64(ctx, 24, (val * 10) + (c - 48)) in let _c = rw_put_u64(ctx, 32, nd + 1) in ctx + ((_a + _b + _c) & 0)) :
       (let _z = rw_put_u64(ctx, 16, 4) in ctx + (_z & 0))) :
    st == 2 ?
      (dig == 1 ? (let _b = rw_put_u64(ctx, 24, (val * 16) + (c - 48)) in let _c = rw_put_u64(ctx, 32, nd + 1) in ctx + ((_b + _c) & 0)) :
       hl == 1 ? (let _b = rw_put_u64(ctx, 24, (val * 16) + (c - 87)) in let _c = rw_put_u64(ctx, 32, nd + 1) in ctx + ((_b + _c) & 0)) :
       hu == 1 ? (let _b = rw_put_u64(ctx, 24, (val * 16) + (c - 55)) in let _c = rw_put_u64(ctx, 32, nd + 1) in ctx + ((_b + _c) & 0)) :
       (let _z = rw_put_u64(ctx, 16, 4) in ctx + (_z & 0))) :
    (dig == 1 ? (let _b = rw_put_u64(ctx, 24, (val * 10) + (c - 48)) in let _c = rw_put_u64(ctx, 32, nd + 1) in ctx + ((_b + _c) & 0)) :
     (let _z = rw_put_u64(ctx, 16, 4) in ctx + (_z & 0)))));

/// Returns 1 if parsed sysfs flags indicate IFF_UP.
effect(mmap) fn rw_parse_flags_up(buf:int, n:int) -> int =
  n <= 0 ? 0 :
  (let ctx = rw_mmap_rw(64) in
   let _0 = rw_put_u64(ctx, 0, buf) in
   let _1 = rw_put_u64(ctx, 8, n) in
   let _2 = rw_put_u64(ctx, 16, 0) in
   let _3 = rw_put_u64(ctx, 24, 0) in
   let _4 = rw_put_u64(ctx, 32, 0) in
   let c1 = iterate(rw_parse_step, n > 64 ? 64 : n, ctx + ((_0 + _1 + _2 + _3 + _4) & 0)) in
   (buf_u64(c1, 32) > 0 && (buf_u64(c1, 24) & 1) == 1) ? 1 : 0);

/// Reads a small sysfs/proc file into a caller buffer.
effect(openat, read, close, mmap) fn rw_read_small(path:int, buf:int, cap:int) -> int =
  let fd = rw_open_ro_nf(path) in
  fd < 0 ? (0 - 1) :
  (let n = rw_read(fd, buf, cap) in
   let _c = rw_close(fd) in
   n + (_c & 0));

// String builders (zero string literals)
/// Writes the --selftest CLI flag literal into the buffer.
effect(mmap) fn s_selftest(p:int) -> int =
  let _0 = rw_put(p,0,45) in let _1 = rw_put(p,1,45) in let _2 = rw_put(p,2,115) in
  let _3 = rw_put(p,3,101) in let _4 = rw_put(p,4,108) in let _5 = rw_put(p,5,102) in
  let _6 = rw_put(p,6,116) in let _7 = rw_put(p,7,101) in let _8 = rw_put(p,8,115) in
  let _9 = rw_put(p,9,116) in let _z = rw_put(p,10,0) in 10 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_z) & 0);

/// Writes the check-interface action label into the buffer.
effect(mmap) fn s_check_iface(p:int) -> int =
  let _0 = rw_put(p,0,45) in let _1 = rw_put(p,1,45) in let _2 = rw_put(p,2,99) in
  let _3 = rw_put(p,3,104) in let _4 = rw_put(p,4,101) in let _5 = rw_put(p,5,99) in
  let _6 = rw_put(p,6,107) in let _7 = rw_put(p,7,45) in let _8 = rw_put(p,8,105) in
  let _9 = rw_put(p,9,102) in let _a = rw_put(p,10,97) in let _b = rw_put(p,11,99) in
  let _c = rw_put(p,12,101) in let _z = rw_put(p,13,0) in 13 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_z) & 0);

/// Writes the expected wireguard DEVTYPE string into the buffer.
effect(mmap) fn s_devtype_wg(p:int) -> int =
  // "DEVTYPE=wireguard" (17 bytes)
  let _0 = rw_put(p,0,68) in let _1 = rw_put(p,1,69) in let _2 = rw_put(p,2,86) in
  let _3 = rw_put(p,3,84) in let _4 = rw_put(p,4,89) in let _5 = rw_put(p,5,80) in
  let _6 = rw_put(p,6,69) in let _7 = rw_put(p,7,61) in let _8 = rw_put(p,8,119) in
  let _9 = rw_put(p,9,105) in let _a = rw_put(p,10,114) in let _b = rw_put(p,11,101) in
  let _c = rw_put(p,12,103) in let _d = rw_put(p,13,117) in let _e = rw_put(p,14,97) in
  let _f = rw_put(p,15,114) in let _g = rw_put(p,16,100) in let _z = rw_put(p,17,0) in
  17 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e+_f+_g+_z) & 0);

/// Writes the /sys/class/net/wg0/flags path literal into the buffer.
effect(mmap) fn s_flags_path(p:int) -> int =
  // "/sys/class/net/wg0/flags" (24 bytes)
  let _0 = rw_put(p,0,47) in let _1 = rw_put(p,1,115) in let _2 = rw_put(p,2,121) in
  let _3 = rw_put(p,3,115) in let _4 = rw_put(p,4,47) in let _5 = rw_put(p,5,99) in
  let _6 = rw_put(p,6,108) in let _7 = rw_put(p,7,97) in let _8 = rw_put(p,8,115) in
  let _9 = rw_put(p,9,115) in let _a = rw_put(p,10,47) in let _b = rw_put(p,11,110) in
  let _c = rw_put(p,12,101) in let _d = rw_put(p,13,116) in let _e = rw_put(p,14,47) in
  let _f = rw_put(p,15,119) in let _g = rw_put(p,16,103) in let _h = rw_put(p,17,48) in
  let _i = rw_put(p,18,47) in let _j = rw_put(p,19,102) in let _k = rw_put(p,20,108) in
  let _l = rw_put(p,21,97) in let _m = rw_put(p,22,103) in let _n = rw_put(p,23,115) in
  let _z = rw_put(p,24,0) in
  24 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e+_f+_g+_h+_i+_j+_k+_l+_m+_n+_z) & 0);

/// Writes the /sys/class/net/wg0/uevent path literal into the buffer.
effect(mmap) fn s_uevent_path(p:int) -> int =
  // "/sys/class/net/wg0/uevent" (25 bytes)
  let _0 = rw_put(p,0,47) in let _1 = rw_put(p,1,115) in let _2 = rw_put(p,2,121) in
  let _3 = rw_put(p,3,115) in let _4 = rw_put(p,4,47) in let _5 = rw_put(p,5,99) in
  let _6 = rw_put(p,6,108) in let _7 = rw_put(p,7,97) in let _8 = rw_put(p,8,115) in
  let _9 = rw_put(p,9,115) in let _a = rw_put(p,10,47) in let _b = rw_put(p,11,110) in
  let _c = rw_put(p,12,101) in let _d = rw_put(p,13,116) in let _e = rw_put(p,14,47) in
  let _f = rw_put(p,15,119) in let _g = rw_put(p,16,103) in let _h = rw_put(p,17,48) in
  let _i = rw_put(p,18,47) in let _j = rw_put(p,19,117) in let _k = rw_put(p,20,101) in
  let _l = rw_put(p,21,118) in let _m = rw_put(p,22,101) in let _n = rw_put(p,23,110) in
  let _o = rw_put(p,24,116) in let _z = rw_put(p,25,0) in
  25 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e+_f+_g+_h+_i+_j+_k+_l+_m+_n+_o+_z) & 0);

/// Writes the OK status message literal into the buffer.
effect(mmap) fn s_ok_msg(p:int) -> int =
  // "status=ok interface=wg0 action=none\n" (36 bytes)
  let _0 = rw_put(p,0,115) in let _1 = rw_put(p,1,116) in let _2 = rw_put(p,2,97) in
  let _3 = rw_put(p,3,116) in let _4 = rw_put(p,4,117) in let _5 = rw_put(p,5,115) in
  let _6 = rw_put(p,6,61) in let _7 = rw_put(p,7,111) in let _8 = rw_put(p,8,107) in
  let _9 = rw_put(p,9,32) in let _a = rw_put(p,10,105) in let _b = rw_put(p,11,110) in
  let _c = rw_put(p,12,116) in let _d = rw_put(p,13,101) in let _e = rw_put(p,14,114) in
  let _f = rw_put(p,15,102) in let _g = rw_put(p,16,97) in let _h = rw_put(p,17,99) in
  let _i = rw_put(p,18,101) in let _j = rw_put(p,19,61) in let _k = rw_put(p,20,119) in
  let _l = rw_put(p,21,103) in let _m = rw_put(p,22,48) in let _n = rw_put(p,23,32) in
  let _o = rw_put(p,24,97) in let _p = rw_put(p,25,99) in let _q = rw_put(p,26,116) in
  let _r = rw_put(p,27,105) in let _s = rw_put(p,28,111) in let _t = rw_put(p,29,110) in
  let _u = rw_put(p,30,61) in let _v = rw_put(p,31,110) in let _w = rw_put(p,32,111) in
  let _x = rw_put(p,33,110) in let _y = rw_put(p,34,101) in let _z = rw_put(p,35,10) in
  36 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e+_f+_g+_h+_i+_j+_k+_l+_m+_n+_o+_p+_q+_r+_s+_t+_u+_v+_w+_x+_y+_z) & 0);

/// Writes the FAIL status message literal into the buffer.
effect(mmap) fn s_fail_msg(p:int) -> int =
  // "status=unhealthy interface=wg0 action=fail_closed\n" (50 bytes)
  let _0 = rw_put(p,0,115) in let _1 = rw_put(p,1,116) in let _2 = rw_put(p,2,97) in
  let _3 = rw_put(p,3,116) in let _4 = rw_put(p,4,117) in let _5 = rw_put(p,5,115) in
  let _6 = rw_put(p,6,61) in let _7 = rw_put(p,7,117) in let _8 = rw_put(p,8,110) in
  let _9 = rw_put(p,9,104) in let _a = rw_put(p,10,101) in let _b = rw_put(p,11,97) in
  let _c = rw_put(p,12,108) in let _d = rw_put(p,13,116) in let _e = rw_put(p,14,104) in
  let _f = rw_put(p,15,121) in let _g = rw_put(p,16,32) in let _h = rw_put(p,17,105) in
  let _i = rw_put(p,18,110) in let _j = rw_put(p,19,116) in let _k = rw_put(p,20,101) in
  let _l = rw_put(p,21,114) in let _m = rw_put(p,22,102) in let _n = rw_put(p,23,97) in
  let _o = rw_put(p,24,99) in let _p = rw_put(p,25,101) in let _q = rw_put(p,26,61) in
  let _r = rw_put(p,27,119) in let _s = rw_put(p,28,103) in let _t = rw_put(p,29,48) in
  let _u = rw_put(p,30,32) in let _v = rw_put(p,31,97) in let _w = rw_put(p,32,99) in
  let _x = rw_put(p,33,116) in let _y = rw_put(p,34,105) in let _z = rw_put(p,35,111) in
  let _A = rw_put(p,36,110) in let _B = rw_put(p,37,61) in let _C = rw_put(p,38,102) in
  let _D = rw_put(p,39,97) in let _E = rw_put(p,40,105) in let _F = rw_put(p,41,108) in
  let _G = rw_put(p,42,95) in let _H = rw_put(p,43,99) in let _I = rw_put(p,44,108) in
  let _J = rw_put(p,45,111) in let _K = rw_put(p,46,115) in let _L = rw_put(p,47,101) in
  let _M = rw_put(p,48,100) in let _N = rw_put(p,49,10) in
  50 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e+_f+_g+_h+_i+_j+_k+_l+_m+_n+_o+_p+_q+_r+_s+_t+_u+_v+_w+_x+_y+_z+_A+_B+_C+_D+_E+_F+_G+_H+_I+_J+_K+_L+_M+_N) & 0);

/// Writes the selftest OK message literal into the buffer.
effect(mmap) fn s_st_ok(p:int) -> int =
  // "WG0_PRESENCE_SELFTEST=PASS 8/8\n" (31 bytes)
  let _0 = rw_put(p,0,87) in let _1 = rw_put(p,1,71) in let _2 = rw_put(p,2,48) in
  let _3 = rw_put(p,3,95) in let _4 = rw_put(p,4,80) in let _5 = rw_put(p,5,82) in
  let _6 = rw_put(p,6,69) in let _7 = rw_put(p,7,83) in let _8 = rw_put(p,8,69) in
  let _9 = rw_put(p,9,78) in let _a = rw_put(p,10,67) in let _b = rw_put(p,11,69) in
  let _c = rw_put(p,12,95) in let _d = rw_put(p,13,83) in let _e = rw_put(p,14,69) in
  let _f = rw_put(p,15,76) in let _g = rw_put(p,16,70) in let _h = rw_put(p,17,84) in
  let _i = rw_put(p,18,69) in let _j = rw_put(p,19,83) in let _k = rw_put(p,20,84) in
  let _l = rw_put(p,21,61) in let _m = rw_put(p,22,80) in let _n = rw_put(p,23,65) in
  let _o = rw_put(p,24,83) in let _p = rw_put(p,25,83) in let _q = rw_put(p,26,32) in
  let _r = rw_put(p,27,56) in let _s = rw_put(p,28,47) in let _t = rw_put(p,29,56) in
  let _u = rw_put(p,30,10) in
  31 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e+_f+_g+_h+_i+_j+_k+_l+_m+_n+_o+_p+_q+_r+_s+_t+_u) & 0);

/// Writes the selftest FAIL message literal into the buffer.
effect(mmap) fn s_st_fail(p:int) -> int =
  // "WG0_PRESENCE_SELFTEST=FAIL\n" (27 bytes)
  let _0 = rw_put(p,0,87) in let _1 = rw_put(p,1,71) in let _2 = rw_put(p,2,48) in
  let _3 = rw_put(p,3,95) in let _4 = rw_put(p,4,80) in let _5 = rw_put(p,5,82) in
  let _6 = rw_put(p,6,69) in let _7 = rw_put(p,7,83) in let _8 = rw_put(p,8,69) in
  let _9 = rw_put(p,9,78) in let _a = rw_put(p,10,67) in let _b = rw_put(p,11,69) in
  let _c = rw_put(p,12,95) in let _d = rw_put(p,13,83) in let _e = rw_put(p,14,69) in
  let _f = rw_put(p,15,76) in let _g = rw_put(p,16,70) in let _h = rw_put(p,17,84) in
  let _i = rw_put(p,18,69) in let _j = rw_put(p,19,83) in let _k = rw_put(p,20,84) in
  let _l = rw_put(p,21,61) in let _m = rw_put(p,22,70) in let _n = rw_put(p,23,65) in
  let _o = rw_put(p,24,73) in let _p = rw_put(p,25,76) in let _q = rw_put(p,26,10) in
  27 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e+_f+_g+_h+_i+_j+_k+_l+_m+_n+_o+_p+_q) & 0);

/// Writes a nonexistent interface fixture path for selftest.
effect(mmap) fn s_nonexist(p:int) -> int =
  // "/nonexistent_gs_wg0" (19 bytes)
  let _0 = rw_put(p,0,47) in let _1 = rw_put(p,1,110) in let _2 = rw_put(p,2,111) in
  let _3 = rw_put(p,3,110) in let _4 = rw_put(p,4,101) in let _5 = rw_put(p,5,120) in
  let _6 = rw_put(p,6,105) in let _7 = rw_put(p,7,115) in let _8 = rw_put(p,8,116) in
  let _9 = rw_put(p,9,101) in let _a = rw_put(p,10,110) in let _b = rw_put(p,11,116) in
  let _c = rw_put(p,12,95) in let _d = rw_put(p,13,103) in let _e = rw_put(p,14,115) in
  let _f = rw_put(p,15,95) in let _g = rw_put(p,16,119) in let _h = rw_put(p,17,103) in
  let _i = rw_put(p,18,48) in let _z = rw_put(p,19,0) in
  19 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e+_f+_g+_h+_i+_z) & 0);

/// Checks wg0 DEVTYPE and IFF_UP flags under /sys/class/net.
effect(openat, read, close, mmap) fn rw_check_iface(mem:int, flags_path:int, uevent_path:int) -> int =
  let fbuf = mem + 2048 in
  let ubuf = mem + 2560 in
  let needle = mem + 512 in
  let nlen = s_devtype_wg(needle) in
  let fn_len = rw_read_small(flags_path, fbuf, 120) in
  fn_len <= 0 ? 1 :
  (rw_parse_flags_up(fbuf, fn_len) != 1 ? 1 :
   (let un_len = rw_read_small(uevent_path, ubuf, 1000) in
    un_len <= 0 ? 1 :
    (rw_contains(ubuf, un_len, needle, nlen) == 1 ? 0 : 1)));

/// Runs the built-in wg0 presence parsing self-tests.
effect(openat, read, close, mmap) fn rw_selftest(mem:int) -> int =
  let tbuf = mem + 3584 in
  let needle = mem + 512 in
  let nlen = s_devtype_wg(needle) in
  let miss = mem + 768 in
  let _m = s_nonexist(miss) in
  // t1: "0x91\n" -> 1
  let _1 = rw_put(tbuf,0,48) + rw_put(tbuf,1,120) + rw_put(tbuf,2,57) + rw_put(tbuf,3,49) + rw_put(tbuf,4,10) in
  let t1 = rw_parse_flags_up(tbuf, 5) == 1 ? 1 : 0 in
  // t2: "0x90\n" -> 0
  let _2 = rw_put(tbuf,3,48) in
  let t2 = rw_parse_flags_up(tbuf, 5) == 0 ? 1 : 0 in
  // t3: "145\n" -> 1
  let _3 = rw_put(tbuf,0,49) + rw_put(tbuf,1,52) + rw_put(tbuf,2,53) + rw_put(tbuf,3,10) in
  let t3 = rw_parse_flags_up(tbuf, 4) == 1 ? 1 : 0 in
  // t4: "0\n" -> 0
  let _4 = rw_put(tbuf,0,48) + rw_put(tbuf,1,10) in
  let t4 = rw_parse_flags_up(tbuf, 2) == 0 ? 1 : 0 in
  // t5: "  \n" -> 0
  let _5 = rw_put(tbuf,0,32) + rw_put(tbuf,1,32) + rw_put(tbuf,2,10) in
  let t5 = rw_parse_flags_up(tbuf, 3) == 0 ? 1 : 0 in
  // t6: "DEVTYPE=wireguard\n" contains needle -> 1
  let t6 = rw_contains(needle, nlen, needle, nlen) == 1 ? 1 : 0 in
  // t7: "  \n" contains needle -> 0
  let t7 = rw_contains(tbuf, 3, needle, nlen) == 0 ? 1 : 0 in
  // t8: nonexistent path -> fail-closed 1
  let t8 = rw_check_iface(mem, miss, miss) == 1 ? 1 : 0 in
  (t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8) + ((_m + _1 + _2 + _3 + _4 + _5) & 0);

/// Runs the live wg0 presence check and emits status report.
effect(mmap, write, openat, read, close) fn rw_live_report(mem:int, flags_path:int, uevent_path:int) -> int =
  let ob = mem + 0 in
  let rc = rw_check_iface(mem, flags_path, uevent_path) in
  rc == 0
    ? (let l = s_ok_msg(ob) in let _w = rw_emit_b(1, ob, l) in 0 + (_w & 0))
    : (let l = s_fail_msg(ob) in let _w = rw_emit_b(1, ob, l) in 1 + (_w & 0));

/// Dispatches myvpn_wg0_presence_recovery CLI modes.
effect(mmap, write, openat, read, close) fn rw_main() -> int =
  let mem = rw_mmap_rw(8192) in
  let ob = mem + 0 in
  let lit = mem + 256 in
  let fp = mem + 1024 in
  let up = mem + 1280 in
  let argc = cli_argc() in
  argc == 1 ?
    (let _fp = s_flags_path(fp) in
     let _up = s_uevent_path(up) in
     rw_live_report(mem, fp, up) + ((_fp + _up) & 0)) :
  (let _lst = s_selftest(lit) in
   (argc == 2 && rw_streq(cli_argv_ptr(1), lit) == 1) ?
     (let passed = rw_selftest(mem) in
      passed == 8
        ? (let l = s_st_ok(ob) in let _w = rw_emit_b(1, ob, l) in 0 + ((_lst + _w) & 0))
        : (let l = s_st_fail(ob) in let _w = rw_emit_b(1, ob, l) in 1 + ((_lst + _w) & 0))) :
   (let _lci = s_check_iface(lit) in
    (argc == 4 && rw_streq(cli_argv_ptr(1), lit) == 1) ?
      rw_live_report(mem, cli_argv_ptr(2), cli_argv_ptr(3)) + ((_lst + _lci) & 0) :
      (let l = s_fail_msg(ob) in let _w = rw_emit_b(1, ob, l) in 2 + ((_lst + _lci + _w) & 0))));

/// Entry point for myvpn_wg0_presence_recovery CLI.
fn main() -> int = rw_main();
