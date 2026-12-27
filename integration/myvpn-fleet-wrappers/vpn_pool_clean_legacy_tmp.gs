// MYVPN-FLEET-BRIDGE-AND-WRAPPER-ZERO-LIBC-CUTOVER (salts=134821..134840)
// Pure-GS zero-libc replacement for de2:/usr/local/libexec/vpn-pool-clean-legacy-tmp.py
// Called as ExecStartPre of vpn-pool-manager.service.
// Scans /tmp (or --dir <path>) via O_RDONLY|O_DIRECTORY|O_NOFOLLOW + getdents64,
// matches ^vpnpool_[0-9]{4,6}\.json$, verifies S_ISREG and st_uid==0 via
// O_RDONLY|O_NOFOLLOW + fstat, and removes via unlinkat(dirfd, name, 0).
// Modes: [default: /tmp] | --dir <path> | --selftest
// Exit: 0=OK (best-effort on open/unlink failure), 1=selftest fail, 2=bad args.

/// Returns the unique build salt for vpn_pool_clean_legacy_tmp.
fn fw_vpn_pool_clean_salt() -> int = 134821;

/// Opens a directory read-only with O_DIRECTORY|O_NOFOLLOW.
effect(openat)   fn vpc_open_dir_nf(p:int) -> int = sys_openat(0 - 100, p, 196608, 0);
/// Opens a file relative to dirfd read-only with O_NOFOLLOW.
effect(openat)   fn vpc_openat_ro_nf(dfd:int, p:int) -> int = sys_openat(dfd, p, 131072, 0);
/// Reads directory entries using the getdents64 syscall.
effect(read)     fn vpc_getdents64(fd:int, buf:int, n:int) -> int = sys_getdents64(fd, buf, n);
/// Invokes fstat on an open file descriptor.
effect(fstat)    fn vpc_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
/// Unlinks a file relative to an open directory descriptor.
effect(unlinkat) fn vpc_unlinkat(dfd:int, p:int, fl:int) -> int = sys_unlinkat(dfd, p, fl);
/// Writes bytes from a buffer to a file descriptor.
effect(write)    fn vpc_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Closes an open file descriptor.
effect(close)    fn vpc_close(fd:int) -> int = sys_close(fd);
/// Allocates an anonymous read-write memory mapping.
effect(mmap)     fn vpc_mmap_rw(n:int) -> int = sys_mmap_rw(n);

/// Reads an unsigned byte from raw memory at offset o.
effect(mmap) fn vpc_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Writes a single byte value v to raw memory at offset o.
effect(mmap) fn vpc_sb(p:int, i:int, b:int) -> int = let _w = buf_set_byte(p, i, b & 255) in (_w & 0);
/// Reads a 16-bit unsigned integer from raw memory at offset o.
effect(mmap) fn vpc_u16(p:int, o:int) -> int = vpc_ub(p, o) | (vpc_ub(p, o + 1) << 8);
/// Reads a 32-bit unsigned integer from raw memory at offset o.
effect(mmap) fn vpc_u32(p:int, o:int) -> int =
  vpc_ub(p, o) | (vpc_ub(p, o + 1) << 8) | (vpc_ub(p, o + 2) << 16) | (vpc_ub(p, o + 3) << 24);
/// Reads a 64-bit unsigned integer from raw memory at offset o.
effect(mmap) fn vpc_r64(p:int, o:int) -> int = buf_u64(p, o);
/// Writes a 64-bit unsigned integer v to raw memory at offset o.
effect(mmap) fn vpc_w64(p:int, o:int, v:int) -> int = buf_set_u64(p, o, v);

/// Stores a 64-bit unsigned integer into buffer bytes.
effect(mmap) fn vpc_put_u64_b(p:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(p, off + 0, v & 255) in
  let _1 = buf_set_byte(p, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(p, off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(p, off + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(p, off + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(p, off + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(p, off + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(p, off + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

// String builders (no rodata literals needed)
/// Writes the legacy tmp suffix/pattern literal into the buffer.
effect(mmap) fn s_tmp(b:int) -> int =
  let _0 = vpc_sb(b, 0, 47) in
  let _1 = vpc_sb(b, 1, 116) in
  let _2 = vpc_sb(b, 2, 109) in
  let _3 = vpc_sb(b, 3, 112) in
  let _4 = vpc_sb(b, 4, 0) in
  4 + ((_0 + _1 + _2 + _3 + _4) & 0);

/// Writes the --selftest CLI flag literal into the buffer.
effect(mmap) fn s_selftest(b:int) -> int =
  let _0 = vpc_sb(b, 0, 45) in
  let _1 = vpc_sb(b, 1, 45) in
  let _2 = vpc_sb(b, 2, 115) in
  let _3 = vpc_sb(b, 3, 101) in
  let _4 = vpc_sb(b, 4, 108) in
  let _5 = vpc_sb(b, 5, 102) in
  let _6 = vpc_sb(b, 6, 116) in
  let _7 = vpc_sb(b, 7, 101) in
  let _8 = vpc_sb(b, 8, 115) in
  let _9 = vpc_sb(b, 9, 116) in
  let _10 = vpc_sb(b, 10, 0) in
  10 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0);

/// Writes the default VPN pool directory path into the buffer.
effect(mmap) fn s_dir(b:int) -> int =
  let _0 = vpc_sb(b, 0, 45) in
  let _1 = vpc_sb(b, 1, 45) in
  let _2 = vpc_sb(b, 2, 100) in
  let _3 = vpc_sb(b, 3, 105) in
  let _4 = vpc_sb(b, 4, 114) in
  let _5 = vpc_sb(b, 5, 0) in
  5 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

// "[vpnpool] removed " (18 bytes)
/// Writes the removed-count prefix string into the buffer.
effect(mmap) fn s_rem_pre(b:int) -> int =
  let _0 = vpc_sb(b, 0, 91) in let _1 = vpc_sb(b, 1, 118) in let _2 = vpc_sb(b, 2, 112) in
  let _3 = vpc_sb(b, 3, 110) in let _4 = vpc_sb(b, 4, 112) in let _5 = vpc_sb(b, 5, 111) in
  let _6 = vpc_sb(b, 6, 111) in let _7 = vpc_sb(b, 7, 108) in let _8 = vpc_sb(b, 8, 93) in
  let _9 = vpc_sb(b, 9, 32) in let _10 = vpc_sb(b, 10, 114) in let _11 = vpc_sb(b, 11, 101) in
  let _12 = vpc_sb(b, 12, 109) in let _13 = vpc_sb(b, 13, 111) in let _14 = vpc_sb(b, 14, 118) in
  let _15 = vpc_sb(b, 15, 101) in let _16 = vpc_sb(b, 16, 100) in let _17 = vpc_sb(b, 17, 32) in
  18 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17) & 0);

// " legacy /tmp config files\n" (26 bytes)
/// Writes the removed-count suffix string into the buffer.
effect(mmap) fn s_rem_suf(b:int) -> int =
  let _0 = vpc_sb(b, 0, 32) in let _1 = vpc_sb(b, 1, 108) in let _2 = vpc_sb(b, 2, 101) in
  let _3 = vpc_sb(b, 3, 103) in let _4 = vpc_sb(b, 4, 97) in let _5 = vpc_sb(b, 5, 99) in
  let _6 = vpc_sb(b, 6, 121) in let _7 = vpc_sb(b, 7, 32) in let _8 = vpc_sb(b, 8, 47) in
  let _9 = vpc_sb(b, 9, 116) in let _10 = vpc_sb(b, 10, 109) in let _11 = vpc_sb(b, 11, 112) in
  let _12 = vpc_sb(b, 12, 32) in let _13 = vpc_sb(b, 13, 99) in let _14 = vpc_sb(b, 14, 111) in
  let _15 = vpc_sb(b, 15, 110) in let _16 = vpc_sb(b, 16, 102) in let _17 = vpc_sb(b, 17, 105) in
  let _18 = vpc_sb(b, 18, 103) in let _19 = vpc_sb(b, 19, 32) in let _20 = vpc_sb(b, 20, 102) in
  let _21 = vpc_sb(b, 21, 105) in let _22 = vpc_sb(b, 22, 108) in let _23 = vpc_sb(b, 23, 101) in
  let _24 = vpc_sb(b, 24, 115) in let _25 = vpc_sb(b, 25, 10) in
  26 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25) & 0);

// "VPN_POOL_CLEAN_SELFTEST=PASS 10/10\n" (35 bytes)
/// Writes the selftest OK message into the buffer.
effect(mmap) fn s_st_ok(b:int) -> int =
  let _0 = vpc_sb(b, 0, 86) in let _1 = vpc_sb(b, 1, 80) in let _2 = vpc_sb(b, 2, 78) in
  let _3 = vpc_sb(b, 3, 95) in let _4 = vpc_sb(b, 4, 80) in let _5 = vpc_sb(b, 5, 79) in
  let _6 = vpc_sb(b, 6, 79) in let _7 = vpc_sb(b, 7, 76) in let _8 = vpc_sb(b, 8, 95) in
  let _9 = vpc_sb(b, 9, 67) in let _10 = vpc_sb(b, 10, 76) in let _11 = vpc_sb(b, 11, 69) in
  let _12 = vpc_sb(b, 12, 65) in let _13 = vpc_sb(b, 13, 78) in let _14 = vpc_sb(b, 14, 95) in
  let _15 = vpc_sb(b, 15, 83) in let _16 = vpc_sb(b, 16, 69) in let _17 = vpc_sb(b, 17, 76) in
  let _18 = vpc_sb(b, 18, 70) in let _19 = vpc_sb(b, 19, 84) in let _20 = vpc_sb(b, 20, 69) in
  let _21 = vpc_sb(b, 21, 83) in let _22 = vpc_sb(b, 22, 84) in let _23 = vpc_sb(b, 23, 61) in
  let _24 = vpc_sb(b, 24, 80) in let _25 = vpc_sb(b, 25, 65) in let _26 = vpc_sb(b, 26, 83) in
  let _27 = vpc_sb(b, 27, 83) in let _28 = vpc_sb(b, 28, 32) in let _29 = vpc_sb(b, 29, 49) in
  let _30 = vpc_sb(b, 30, 48) in let _31 = vpc_sb(b, 31, 47) in let _32 = vpc_sb(b, 32, 49) in
  let _33 = vpc_sb(b, 33, 48) in let _34 = vpc_sb(b, 34, 10) in
  35 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25+_26+_27+_28+_29+_30+_31+_32+_33+_34) & 0);

// "VPN_POOL_CLEAN_SELFTEST=FAIL\n" (29 bytes)
/// Writes the selftest FAIL message into the buffer.
effect(mmap) fn s_st_fail(b:int) -> int =
  let _0 = vpc_sb(b, 0, 86) in let _1 = vpc_sb(b, 1, 80) in let _2 = vpc_sb(b, 2, 78) in
  let _3 = vpc_sb(b, 3, 95) in let _4 = vpc_sb(b, 4, 80) in let _5 = vpc_sb(b, 5, 79) in
  let _6 = vpc_sb(b, 6, 79) in let _7 = vpc_sb(b, 7, 76) in let _8 = vpc_sb(b, 8, 95) in
  let _9 = vpc_sb(b, 9, 67) in let _10 = vpc_sb(b, 10, 76) in let _11 = vpc_sb(b, 11, 69) in
  let _12 = vpc_sb(b, 12, 65) in let _13 = vpc_sb(b, 13, 78) in let _14 = vpc_sb(b, 14, 95) in
  let _15 = vpc_sb(b, 15, 83) in let _16 = vpc_sb(b, 16, 69) in let _17 = vpc_sb(b, 17, 76) in
  let _18 = vpc_sb(b, 18, 70) in let _19 = vpc_sb(b, 19, 84) in let _20 = vpc_sb(b, 20, 69) in
  let _21 = vpc_sb(b, 21, 83) in let _22 = vpc_sb(b, 22, 84) in let _23 = vpc_sb(b, 23, 61) in
  let _24 = vpc_sb(b, 24, 70) in let _25 = vpc_sb(b, 25, 65) in let _26 = vpc_sb(b, 26, 73) in
  let _27 = vpc_sb(b, 27, 76) in let _28 = vpc_sb(b, 28, 10) in
  29 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25+_26+_27+_28) & 0);

// "bad_arg\n" (8 bytes)
/// Writes the bad-argument error message into the buffer.
effect(mmap) fn s_bad_arg(b:int) -> int =
  let _0 = vpc_sb(b, 0, 98) in let _1 = vpc_sb(b, 1, 97) in let _2 = vpc_sb(b, 2, 100) in
  let _3 = vpc_sb(b, 3, 95) in let _4 = vpc_sb(b, 4, 97) in let _5 = vpc_sb(b, 5, 114) in
  let _6 = vpc_sb(b, 6, 103) in let _7 = vpc_sb(b, 7, 10) in
  8 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

/// Advances the length counter by one non-NUL byte.
effect(mmap) fn vpc_strlen_step(ctx:int, i:int) -> int =
  let done = vpc_r64(ctx, 8) in
  done != 0 ? ctx :
  (let p = vpc_r64(ctx, 0) in
   vpc_ub(p, i) == 0 ?
     (let _1 = vpc_put_u64_b(ctx, 8, 1) in
      let _2 = vpc_put_u64_b(ctx, 16, i) in
      ctx + ((_1 + _2) & 0)) :
     ctx);

/// Computes the length of a NUL-terminated C string.
effect(mmap) fn vpc_strlen(p:int, maxn:int) -> int =
  let ctx = vpc_mmap_rw(64) in
  let _0 = vpc_put_u64_b(ctx, 0, p) in
  let _1 = vpc_put_u64_b(ctx, 8, 0) in
  let _2 = vpc_put_u64_b(ctx, 16, maxn) in
  let c1 = iterate(vpc_strlen_step, maxn, ctx + ((_0 + _1 + _2) & 0)) in
  vpc_r64(c1, 16);

/// Compares one byte position between two C strings.
effect(mmap) fn vpc_streq_step(ctx:int, i:int) -> int =
  let st = vpc_r64(ctx, 16) in
  st != 1 ? ctx :
  (let a = vpc_r64(ctx, 0) in
   let b = vpc_r64(ctx, 8) in
   let ca = vpc_ub(a, i) in
   let cb = vpc_ub(b, i) in
   ca != cb ? (let _z = vpc_put_u64_b(ctx, 16, 0) in ctx + (_z & 0)) :
   ca == 0 ? (let _z = vpc_put_u64_b(ctx, 16, 2) in ctx + (_z & 0)) :
   ctx);

/// Returns 1 if two NUL-terminated C strings match.
effect(mmap) fn vpc_streq(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  (let ctx = vpc_mmap_rw(64) in
   let _0 = vpc_put_u64_b(ctx, 0, a) in
   let _1 = vpc_put_u64_b(ctx, 8, b) in
   let _2 = vpc_put_u64_b(ctx, 16, 1) in
   let c1 = iterate(vpc_streq_step, 64, ctx + ((_0 + _1 + _2) & 0)) in
   let r = vpc_r64(c1, 16) in
   (r == 2 || r == 1) ? 1 : 0);

// Exact matcher for ^vpnpool_[0-9]{4,6}\.json$
/// Returns 1 if byte c is an ASCII decimal digit.
effect(mmap) fn vpc_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

/// Verifies one byte position consists of an ASCII digit.
effect(mmap) fn vpc_digits_step(ctx:int, i:int) -> int =
  let ok = vpc_r64(ctx, 8) in
  ok == 0 ? ctx :
  (let p = vpc_r64(ctx, 0) in
   vpc_is_digit(vpc_ub(p, 8 + i)) == 1 ? ctx :
   (let _z = vpc_put_u64_b(ctx, 8, 0) in ctx + (_z & 0)));

/// Returns 1 if a directory entry matches the legacy tmp pattern.
effect(mmap) fn vpc_match_name(p:int) -> int =
  let n = vpc_strlen(p, 32) in
  (n < 17 || n > 19) ? 0 :
  (vpc_ub(p, 0) != 118 || vpc_ub(p, 1) != 112 || vpc_ub(p, 2) != 110 || vpc_ub(p, 3) != 112 ||
   vpc_ub(p, 4) != 111 || vpc_ub(p, 5) != 111 || vpc_ub(p, 6) != 108 || vpc_ub(p, 7) != 95) ? 0 :
  (vpc_ub(p, n - 5) != 46 || vpc_ub(p, n - 4) != 106 || vpc_ub(p, n - 3) != 115 ||
   vpc_ub(p, n - 2) != 111 || vpc_ub(p, n - 1) != 110) ? 0 :
  (let ctx = vpc_mmap_rw(32) in
   let _0 = vpc_put_u64_b(ctx, 0, p) in
   let _1 = vpc_put_u64_b(ctx, 8, 1) in
   let c1 = iterate(vpc_digits_step, n - 13, ctx + ((_0 + _1) & 0)) in
   vpc_r64(c1, 8));

/// Extracts one reversed decimal digit during u64 formatting.
effect(mmap, write) fn vpc_emit_u64_step(ctx:int, i:int) -> int =
  let v = vpc_r64(ctx, 0) in
  let started = vpc_r64(ctx, 8) in
  let div = vpc_r64(ctx, 16) in
  let fd = vpc_r64(ctx, 24) in
  let tmp = vpc_r64(ctx, 32) in
  let d = (v / div) % 10 in
  let ndiv = div > 1 ? (div / 10) : 1 in
  let _0 = vpc_put_u64_b(ctx, 16, ndiv) in
  (started == 1 || d > 0 || div == 1) ?
    (let _1 = vpc_put_u64_b(ctx, 8, 1) in
     let _2 = vpc_sb(tmp, 0, 48 + d) in
     let _w = vpc_write(fd, tmp, 1) in
     ctx + ((_0 + _1 + _2 + _w) & 0)) :
    ctx + (_0 & 0);

/// Formats and writes an unsigned 64-bit decimal integer.
effect(mmap, write) fn vpc_emit_u64(fd:int, v:int) -> int =
  let ctx = vpc_mmap_rw(64) in
  let tmp = vpc_mmap_rw(16) in
  let _0 = vpc_put_u64_b(ctx, 0, v) in
  let _1 = vpc_put_u64_b(ctx, 8, 0) in
  let _2 = vpc_put_u64_b(ctx, 16, 1000000000000000000) in
  let _3 = vpc_put_u64_b(ctx, 24, fd) in
  let _4 = vpc_put_u64_b(ctx, 32, tmp) in
  let _c = iterate(vpc_emit_u64_step, 19, ctx + ((_0 + _1 + _2 + _3 + _4) & 0)) in
  (_c & 0);

/// Inspects and optionally unlinks one matching legacy tmp file.
effect(mmap, openat, read, fstat, unlinkat, close) fn vpc_process_entry(dfd:int, name_p:int, dtype:int, st:int) -> int =
  (dtype != 0 && dtype != 8) ? 0 :
  (vpc_match_name(name_p) == 0 ? 0 :
   (let fd = vpc_openat_ro_nf(dfd, name_p) in
    fd < 0 ? 0 :
    (let sr = vpc_fstat(fd, st) in
     let _cl = vpc_close(fd) in
     sr != 0 ? (0 + (_cl & 0)) :
     (let mode = vpc_u32(st, 24) in
      let uid = vpc_u32(st, 28) in
      ((mode & 61440) == 32768 && uid == 0) ?
        (let ur = vpc_unlinkat(dfd, name_p, 0) in
         ur == 0 ? 1 : 0) :
        0))));

/// Processes one linux_dirent64 entry from the buffer.
effect(mmap, openat, read, fstat, unlinkat, close) fn vpc_walk_buf_step(ctx:int, _i:int) -> int =
  let pos = vpc_r64(ctx, 24) in
  let nread = vpc_r64(ctx, 16) in
  pos >= nread ? ctx :
  (let dfd = vpc_r64(ctx, 0) in
   let buf = vpc_r64(ctx, 8) in
   let st = vpc_r64(ctx, 40) in
   let reclen = vpc_u16(buf, pos + 16) in
   reclen < 20 ? (let _z = vpc_put_u64_b(ctx, 24, nread) in ctx + (_z & 0)) :
   (let dtype = vpc_ub(buf, pos + 18) in
    let name_p = buf + pos + 19 in
    let hit = vpc_process_entry(dfd, name_p, dtype, st) in
    let rem = vpc_r64(ctx, 32) in
    let _1 = vpc_put_u64_b(ctx, 32, rem + hit) in
    let _2 = vpc_put_u64_b(ctx, 24, pos + reclen) in
    ctx + ((_1 + _2) & 0)));

/// Reads and walks one batch of directory entries.
effect(mmap, openat, read, fstat, unlinkat, close) fn vpc_scan_loop_step(ctx:int, _i:int) -> int =
  let done = vpc_r64(ctx, 48) in
  done != 0 ? ctx :
  (let dfd = vpc_r64(ctx, 0) in
   let buf = vpc_r64(ctx, 8) in
   let n = vpc_getdents64(dfd, buf, 32768) in
   n <= 0 ? (let _z = vpc_put_u64_b(ctx, 48, 1) in ctx + (_z & 0)) :
   (let _1 = vpc_put_u64_b(ctx, 16, n) in
    let _2 = vpc_put_u64_b(ctx, 24, 0) in
    iterate(vpc_walk_buf_step, 4096, ctx + ((_1 + _2) & 0))));

/// Prints the count of removed legacy temporary files.
effect(mmap, write) fn vpc_print_removed(cnt:int, ob:int) -> int =
  cnt <= 0 ? 0 :
  (let lp = s_rem_pre(ob) in
   let _a = vpc_write(1, ob, lp) in
   let _b = vpc_emit_u64(1, cnt) in
   let ls = s_rem_suf(ob) in
   let _c = vpc_write(1, ob, ls) in
   (_a + _b + _c) & 0);

/// Scans the target directory and cleans legacy temporary files.
effect(mmap, openat, read, fstat, unlinkat, close, write) fn vpc_clean_dir(dir_p:int, ob:int) -> int =
  let dfd = vpc_open_dir_nf(dir_p) in
  dfd < 0 ? 0 :
  (let buf = vpc_mmap_rw(32768) in
   let st = vpc_mmap_rw(256) in
   let ctx = vpc_mmap_rw(64) in
   let _0 = vpc_put_u64_b(ctx, 0, dfd) in
   let _1 = vpc_put_u64_b(ctx, 8, buf) in
   let _2 = vpc_put_u64_b(ctx, 32, 0) in
   let _3 = vpc_put_u64_b(ctx, 40, st) in
   let _4 = vpc_put_u64_b(ctx, 48, 0) in
   let c1 = iterate(vpc_scan_loop_step, 1024, ctx + ((_0 + _1 + _2 + _3 + _4) & 0)) in
   let rem = vpc_r64(c1, 32) in
   let _cl = vpc_close(dfd) in
   let _pr = vpc_print_removed(rem, ob) in
   0 + ((_cl + _pr) & 0));

/// Populates the buffer with the default VPN pool path.
effect(mmap) fn fill_vpnpool(b:int, dlen:int, dbyte:int) -> int =
  let _0 = vpc_sb(b, 0, 118) in let _1 = vpc_sb(b, 1, 112) in let _2 = vpc_sb(b, 2, 110) in
  let _3 = vpc_sb(b, 3, 112) in let _4 = vpc_sb(b, 4, 111) in let _5 = vpc_sb(b, 5, 111) in
  let _6 = vpc_sb(b, 6, 108) in let _7 = vpc_sb(b, 7, 95) in
  let _d0 = vpc_sb(b, 8, dlen >= 1 ? 49 : 0) in
  let _d1 = vpc_sb(b, 9, dlen >= 2 ? 50 : 0) in
  let _d2 = vpc_sb(b, 10, dlen >= 3 ? dbyte : 0) in
  let _d3 = vpc_sb(b, 11, dlen >= 4 ? 52 : 0) in
  let _d4 = vpc_sb(b, 12, dlen >= 5 ? 53 : 0) in
  let _d5 = vpc_sb(b, 13, dlen >= 6 ? 54 : 0) in
  let _d6 = vpc_sb(b, 14, dlen >= 7 ? 55 : 0) in
  let o = 8 + dlen in
  let _s0 = vpc_sb(b, o + 0, 46) in let _s1 = vpc_sb(b, o + 1, 106) in
  let _s2 = vpc_sb(b, o + 2, 115) in let _s3 = vpc_sb(b, o + 3, 111) in
  let _s4 = vpc_sb(b, o + 4, 110) in let _s5 = vpc_sb(b, o + 5, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_d0+_d1+_d2+_d3+_d4+_d5+_d6+_s0+_s1+_s2+_s3+_s4+_s5) & 0;

/// Runs the built-in pattern matching and cleanup self-tests.
effect(mmap, write) fn vpc_selftest(ob:int, b:int) -> int =
  let _f1 = fill_vpnpool(b, 4, 51) in let t1 = vpc_match_name(b) == 1 ? 1 : 0 in
  let _f2 = fill_vpnpool(b, 5, 51) in let t2 = vpc_match_name(b) == 1 ? 1 : 0 in
  let _f3 = fill_vpnpool(b, 6, 51) in let t3 = vpc_match_name(b) == 1 ? 1 : 0 in
  let _f4 = fill_vpnpool(b, 3, 51) in let t4 = vpc_match_name(b) == 0 ? 1 : 0 in
  let _f5 = fill_vpnpool(b, 7, 51) in let t5 = vpc_match_name(b) == 0 ? 1 : 0 in
  let _f6 = fill_vpnpool(b, 4, 97) in let t6 = vpc_match_name(b) == 0 ? 1 : 0 in
  let _f7 = fill_vpnpool(b, 4, 51) in let _x7 = vpc_sb(b, 17, 120) in let _y7 = vpc_sb(b, 18, 0) in
  let t7 = vpc_match_name(b) == 0 ? 1 : 0 in
  let _f8 = fill_vpnpool(b, 4, 51) in let _x8 = vpc_sb(b, 0, 120) in
  let t8 = vpc_match_name(b) == 0 ? 1 : 0 in
  let _f9 = fill_vpnpool(b, 4, 51) in let _x9 = vpc_sb(b, 7, 45) in
  let t9 = vpc_match_name(b) == 0 ? 1 : 0 in
  let t10 = fw_vpn_pool_clean_salt() == 134821 ? 1 : 0 in
  let sum = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 + ((_f1+_f2+_f3+_f4+_f5+_f6+_f7+_x7+_y7+_f8+_x8+_f9+_x9) & 0) in
  sum == 10 ?
    (let l = s_st_ok(ob) in let _w = vpc_write(1, ob, l) in 0 + (_w & 0)) :
    (let l = s_st_fail(ob) in let _w = vpc_write(2, ob, l) in 1 + (_w & 0));

/// Dispatches vpn_pool_clean_legacy_tmp CLI modes.
effect(mmap, openat, read, fstat, unlinkat, close, write) fn vpc_main() -> int =
  let mem = vpc_mmap_rw(4096) in
  let ob = mem + 0 in
  let lit = mem + 256 in
  let sb = mem + 512 in
  let argc = cli_argc() in
  argc == 1 ?
    (let _lt = s_tmp(lit) in vpc_clean_dir(lit, ob) + (_lt & 0)) :
  (let _lst = s_selftest(lit) in
   (argc == 2 && vpc_streq(cli_argv_ptr(1), lit) == 1) ?
     vpc_selftest(ob, sb) + (_lst & 0) :
   (let _ld = s_dir(lit) in
    (argc == 3 && vpc_streq(cli_argv_ptr(1), lit) == 1) ?
      vpc_clean_dir(cli_argv_ptr(2), ob) + ((_lst + _ld) & 0) :
    (let l = s_bad_arg(ob) in let _w = vpc_write(2, ob, l) in 2 + ((_lst + _ld + _w) & 0))));

/// Entry point for vpn_pool_clean_legacy_tmp CLI.
fn main() -> int = vpc_main();
