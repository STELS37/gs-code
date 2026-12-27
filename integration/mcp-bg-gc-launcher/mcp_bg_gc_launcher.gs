import "std/slice.gs"
// DE3-MCP-AND-FS-INDEX-NATIVE-FASTPATH (salts=134861..134880)
// Pure-GS zero-libc replacement for mcp-webagents-background-gc.service bash launcher.
// Eliminates bash + readlink + basename + systemctl show (D-Bus) + dirname per 15s tick.
// Uses O_RDONLY|O_NOFOLLOW (131072), zero libc, zero forks, direct execve.

/// Returns the wave-34 salt constant identifying `mcp_bg_gc_launcher.gs`.
fn w34_mcp_bg_gc_launcher_salt() -> int = 134861;

/// Allocates `n` bytes of anonymous read-write memory via `sys_mmap_rw`.
effect(openat)   fn bg_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(read)     fn bg_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write)    fn bg_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close)    fn bg_close(fd:int) -> int = sys_close(fd);
effect(readlink) fn bg_readlink(p:int, buf:int, n:int) -> int = sys_readlink(p, buf, n);
effect(proc)     fn bg_chdir(p:int) -> int = sys_chdir(p);
effect(proc)     fn bg_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
effect(mmap)     fn bg_mmap_rw(n:int) -> int = sys_mmap_rw(n);

/// Writes a 64-bit integer `v` into buffer `p` at offset `off`.
effect(mmap) fn bg_cb(p:int, i:int) -> int = buf_byte(p, i) & 255;
effect(mmap) fn bg_put(p:int, i:int, b:int) -> int = let _w = buf_set_byte(p, i, b & 255) in (_w & 0);
effect(mmap) fn bg_put_u64(p:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(p, off + 0, v & 255) in
  let _1 = buf_set_byte(p, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(p, off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(p, off + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(p, off + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(p, off + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(p, off + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(p, off + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

/// Writes `n` bytes from buffer `p` to file descriptor `fd`.
effect(mmap, write) fn bg_emit_b(fd:int, p:int, n:int) -> int =
  let _w = n > 0 ? bg_write(fd, p, n) : 0 in (_w & 0);

effect(mmap)
/// Bounded C-string length capped at 1024 via std/slice.gs.
fn bg_strlen(p:int, ctx:int) -> int = bslice_cstr_len(p, 1024);

effect(mmap)
/// Bounded C-string equality capped at 512 via std/slice.gs.
fn bg_streq(a:int, b:int, ctx:int) -> int = (a == 0 || b == 0) ? 0 : bslice_cstr_eq(a, b, 512);

effect(mmap)
/// Prefix comparison of n bytes via std/slice.gs.
fn bg_prefix_eq(a:int, b:int, n:int, ctx:int) -> int = n <= 0 ? 1 : (bslice_cmp_n(a, 0, b, 0, n) == 0 ? 1 : 0);

effect(mmap)
/// Copy n bytes from src to dst via std/slice.gs.
fn bg_copy_n(dst:int, src:int, n:int, ctx:int) -> int = n <= 0 ? n : (let u = bslice_copy_n(dst, 0, src, 0, n) in n + (u & 0));

/// Returns 1 if ASCII byte `c` is a hexadecimal digit.
effect(mmap) fn bg_is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

/// Iteration step validating one byte of a 40-character hex commit SHA.
effect(mmap) fn bg_hex40_step(ctx:int, i:int) -> int =
  let ok = buf_u64(ctx, 8) in
  ok == 0 ? ctx :
  (let p = buf_u64(ctx, 0) in
   bg_is_hex(bg_cb(p, i)) == 1 ? ctx : (let _z = bg_put_u64(ctx, 8, 0) in ctx + (_z & 0)));

/// Returns 1 if slice `p[0..len]` is a valid 40-character hexadecimal SHA.
effect(mmap) fn bg_is_hex40(p:int, len:int, ctx:int) -> int =
  len != 40 ? 0 :
  (let _0 = bg_put_u64(ctx, 0, p) in
   let _1 = bg_put_u64(ctx, 8, 1) in
   let c1 = iterate(bg_hex40_step, 40, ctx + ((_0 + _1) & 0)) in
   buf_u64(c1, 8));

/// Iteration step tracking the index of the last `/` byte in a path.
effect(mmap) fn bg_last_slash_step(ctx:int, i:int) -> int =
  let n = buf_u64(ctx, 8) in
  i >= n ? ctx :
  (let p = buf_u64(ctx, 0) in
   bg_cb(p, i) == 47 ? (let _z = bg_put_u64(ctx, 16, i) in ctx + (_z & 0)) : ctx);

/// Copies the final path component of `src[0..src_len]` into `dst`.
effect(mmap) fn bg_basename(src:int, src_len:int, dst:int, ctx:int) -> int =
  let _0 = bg_put_u64(ctx, 0, src) in
  let _1 = bg_put_u64(ctx, 8, src_len) in
  let _2 = bg_put_u64(ctx, 16, 0 - 1) in
  let c1 = iterate(bg_last_slash_step, 512, ctx + ((_0 + _1 + _2) & 0)) in
  let ls = buf_u64(c1, 16) in
  let start = ls >= 0 ? (ls + 1) : 0 in
  let blen = src_len > start ? (src_len - start) : 0 in
  let _c = bg_copy_n(dst, src + start, blen, ctx) in
  let _z = bg_put(dst, blen, 0) in
  blen + ((_c + _z) & 0);

/// Iteration step locating the `WorkingDirectory=` line in a unit file.
effect(mmap) fn bg_find_wd_step(ctx:int, i:int) -> int =
  let found = buf_u64(ctx, 24) in
  found != 0 ? ctx :
  (let buf = buf_u64(ctx, 0) in
   let n = buf_u64(ctx, 8) in
   let pfx = buf_u64(ctx, 16) in
   let at_bol = (i == 0 || bg_cb(buf, i - 1) == 10) ? 1 : 0 in
   (at_bol == 1 && (i + 17) <= n) ?
     (let m = bg_prefix_eq(buf + i, pfx, 17, ctx + 64) in
      m == 1 ?
        (let _0 = bg_put_u64(ctx, 24, 1) in
         let _1 = bg_put_u64(ctx, 32, i + 17) in
         ctx + ((_0 + _1) & 0)) : ctx) : ctx);

/// Iteration step copying one line until newline or NUL into output buffer.
effect(mmap) fn bg_copy_line_step(ctx:int, i:int) -> int =
  let done = buf_u64(ctx, 24) in
  done != 0 ? ctx :
  (let src = buf_u64(ctx, 0) in
   let dst = buf_u64(ctx, 8) in
   let max_n = buf_u64(ctx, 16) in
   i >= max_n ?
     (let _0 = bg_put_u64(ctx, 24, 1) in
      let _1 = bg_put_u64(ctx, 32, i) in
      ctx + ((_0 + _1) & 0)) :
   (let c = bg_cb(src, i) in
    (c == 10 || c == 13 || c == 0) ?
      (let _0 = bg_put_u64(ctx, 24, 1) in
       let _1 = bg_put_u64(ctx, 32, i) in
       ctx + ((_0 + _1) & 0)) :
      (let _w = bg_put(dst, i, c) in ctx + (_w & 0))));

/// Extracts the `WorkingDirectory=` path value from a systemd unit buffer.
effect(mmap) fn bg_parse_wd(buf:int, n:int, pfx:int, out:int, ctx:int) -> int =
  let _0 = bg_put_u64(ctx, 0, buf) in
  let _1 = bg_put_u64(ctx, 8, n) in
  let _2 = bg_put_u64(ctx, 16, pfx) in
  let _3 = bg_put_u64(ctx, 24, 0) in
  let _4 = bg_put_u64(ctx, 32, 0) in
  let c1 = iterate(bg_find_wd_step, 8192, ctx + ((_0 + _1 + _2 + _3 + _4) & 0)) in
  buf_u64(c1, 24) == 0 ? 0 :
  (let start = buf_u64(c1, 32) in
   let rem = n > start ? (n - start) : 0 in
   let lim = rem < 511 ? rem : 511 in
   let _a = bg_put_u64(ctx, 0, buf + start) in
   let _b = bg_put_u64(ctx, 8, out) in
   let _c = bg_put_u64(ctx, 16, lim) in
   let _d = bg_put_u64(ctx, 24, 0) in
   let _e = bg_put_u64(ctx, 32, 0) in
   let c2 = iterate(bg_copy_line_step, 512, ctx + ((_a + _b + _c + _d + _e) & 0)) in
   let olen = buf_u64(c2, 32) in
   let _z = bg_put(out, olen, 0) in
   olen + (_z & 0));

/// Concatenates three byte slices `a`, `b`, and `c` into NUL-terminated `out`.
effect(mmap) fn bg_join3(out:int, a:int, al:int, b:int, bl:int, c:int, cl:int, ctx:int) -> int =
  let _0 = bg_copy_n(out, a, al, ctx) in
  let _1 = bg_copy_n(out + al, b, bl, ctx) in
  let _2 = bg_copy_n(out + al + bl, c, cl, ctx) in
  let _z = bg_put(out, al + bl + cl, 0) in
  (al + bl + cl) + ((_0 + _1 + _2 + _z) & 0);

/// Concatenates two byte slices `a` and `b` into NUL-terminated `out`.
effect(mmap) fn bg_join2(out:int, a:int, al:int, b:int, bl:int, ctx:int) -> int =
  let _0 = bg_copy_n(out, a, al, ctx) in
  let _1 = bg_copy_n(out + al, b, bl, ctx) in
  let _z = bg_put(out, al + bl, 0) in
  (al + bl) + ((_0 + _1 + _z) & 0);

/// Writes the `--selftest` CLI flag string into `p` and returns its length.
effect(mmap) fn s_selftest(p:int) -> int =
  let _b0 = bg_put(p, 0, 45) in
  let _b1 = bg_put(p, 1, 45) in
  let _b2 = bg_put(p, 2, 115) in
  let _b3 = bg_put(p, 3, 101) in
  let _b4 = bg_put(p, 4, 108) in
  let _b5 = bg_put(p, 5, 102) in
  let _b6 = bg_put(p, 6, 116) in
  let _b7 = bg_put(p, 7, 101) in
  let _b8 = bg_put(p, 8, 115) in
  let _b9 = bg_put(p, 9, 116) in
  let _bn = bg_put(p, 10, 0) in
  10 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _bn) & 0);

/// Writes the `--dry-run` CLI flag string into `p` and returns its length.
effect(mmap) fn s_dry_run(p:int) -> int =
  let _b0 = bg_put(p, 0, 45) in
  let _b1 = bg_put(p, 1, 45) in
  let _b2 = bg_put(p, 2, 100) in
  let _b3 = bg_put(p, 3, 114) in
  let _b4 = bg_put(p, 4, 121) in
  let _b5 = bg_put(p, 5, 45) in
  let _b6 = bg_put(p, 6, 114) in
  let _b7 = bg_put(p, 7, 117) in
  let _b8 = bg_put(p, 8, 110) in
  let _bn = bg_put(p, 9, 0) in
  9 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _bn) & 0);

/// Writes the current release symlink path into `p` and returns its length.
effect(mmap) fn s_cur_link(p:int) -> int =
  let _b0 = bg_put(p, 0, 47) in
  let _b1 = bg_put(p, 1, 111) in
  let _b2 = bg_put(p, 2, 112) in
  let _b3 = bg_put(p, 3, 116) in
  let _b4 = bg_put(p, 4, 47) in
  let _b5 = bg_put(p, 5, 109) in
  let _b6 = bg_put(p, 6, 99) in
  let _b7 = bg_put(p, 7, 112) in
  let _b8 = bg_put(p, 8, 45) in
  let _b9 = bg_put(p, 9, 119) in
  let _b10 = bg_put(p, 10, 101) in
  let _b11 = bg_put(p, 11, 98) in
  let _b12 = bg_put(p, 12, 97) in
  let _b13 = bg_put(p, 13, 103) in
  let _b14 = bg_put(p, 14, 101) in
  let _b15 = bg_put(p, 15, 110) in
  let _b16 = bg_put(p, 16, 116) in
  let _b17 = bg_put(p, 17, 115) in
  let _b18 = bg_put(p, 18, 47) in
  let _b19 = bg_put(p, 19, 99) in
  let _b20 = bg_put(p, 20, 117) in
  let _b21 = bg_put(p, 21, 114) in
  let _b22 = bg_put(p, 22, 114) in
  let _b23 = bg_put(p, 23, 101) in
  let _b24 = bg_put(p, 24, 110) in
  let _b25 = bg_put(p, 25, 116) in
  let _bn = bg_put(p, 26, 0) in
  26 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _bn) & 0);

/// Writes the managed systemd unit path into `p` and returns its length.
effect(mmap) fn s_node_unit(p:int) -> int =
  let _b0 = bg_put(p, 0, 47) in
  let _b1 = bg_put(p, 1, 101) in
  let _b2 = bg_put(p, 2, 116) in
  let _b3 = bg_put(p, 3, 99) in
  let _b4 = bg_put(p, 4, 47) in
  let _b5 = bg_put(p, 5, 115) in
  let _b6 = bg_put(p, 6, 121) in
  let _b7 = bg_put(p, 7, 115) in
  let _b8 = bg_put(p, 8, 116) in
  let _b9 = bg_put(p, 9, 101) in
  let _b10 = bg_put(p, 10, 109) in
  let _b11 = bg_put(p, 11, 100) in
  let _b12 = bg_put(p, 12, 47) in
  let _b13 = bg_put(p, 13, 115) in
  let _b14 = bg_put(p, 14, 121) in
  let _b15 = bg_put(p, 15, 115) in
  let _b16 = bg_put(p, 16, 116) in
  let _b17 = bg_put(p, 17, 101) in
  let _b18 = bg_put(p, 18, 109) in
  let _b19 = bg_put(p, 19, 47) in
  let _b20 = bg_put(p, 20, 109) in
  let _b21 = bg_put(p, 21, 99) in
  let _b22 = bg_put(p, 22, 112) in
  let _b23 = bg_put(p, 23, 45) in
  let _b24 = bg_put(p, 24, 119) in
  let _b25 = bg_put(p, 25, 101) in
  let _b26 = bg_put(p, 26, 98) in
  let _b27 = bg_put(p, 27, 97) in
  let _b28 = bg_put(p, 28, 103) in
  let _b29 = bg_put(p, 29, 101) in
  let _b30 = bg_put(p, 30, 110) in
  let _b31 = bg_put(p, 31, 116) in
  let _b32 = bg_put(p, 32, 115) in
  let _b33 = bg_put(p, 33, 45) in
  let _b34 = bg_put(p, 34, 110) in
  let _b35 = bg_put(p, 35, 111) in
  let _b36 = bg_put(p, 36, 100) in
  let _b37 = bg_put(p, 37, 101) in
  let _b38 = bg_put(p, 38, 46) in
  let _b39 = bg_put(p, 39, 115) in
  let _b40 = bg_put(p, 40, 101) in
  let _b41 = bg_put(p, 41, 114) in
  let _b42 = bg_put(p, 42, 118) in
  let _b43 = bg_put(p, 43, 105) in
  let _b44 = bg_put(p, 44, 99) in
  let _b45 = bg_put(p, 45, 101) in
  let _bn = bg_put(p, 46, 0) in
  46 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _b41 + _b42 + _b43 + _b44 + _b45 + _bn) & 0);

/// Writes the `WorkingDirectory=` prefix string into `p` and returns its length.
effect(mmap) fn s_wd_pfx(p:int) -> int =
  let _b0 = bg_put(p, 0, 87) in
  let _b1 = bg_put(p, 1, 111) in
  let _b2 = bg_put(p, 2, 114) in
  let _b3 = bg_put(p, 3, 107) in
  let _b4 = bg_put(p, 4, 105) in
  let _b5 = bg_put(p, 5, 110) in
  let _b6 = bg_put(p, 6, 103) in
  let _b7 = bg_put(p, 7, 68) in
  let _b8 = bg_put(p, 8, 105) in
  let _b9 = bg_put(p, 9, 114) in
  let _b10 = bg_put(p, 10, 101) in
  let _b11 = bg_put(p, 11, 99) in
  let _b12 = bg_put(p, 12, 116) in
  let _b13 = bg_put(p, 13, 111) in
  let _b14 = bg_put(p, 14, 114) in
  let _b15 = bg_put(p, 15, 121) in
  let _b16 = bg_put(p, 16, 61) in
  let _bn = bg_put(p, 17, 0) in
  17 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _bn) & 0);

/// Writes the generated release directory prefix into `p` and returns its length.
effect(mmap) fn s_gen_pfx(p:int) -> int =
  let _b0 = bg_put(p, 0, 47) in
  let _b1 = bg_put(p, 1, 118) in
  let _b2 = bg_put(p, 2, 97) in
  let _b3 = bg_put(p, 3, 114) in
  let _b4 = bg_put(p, 4, 47) in
  let _b5 = bg_put(p, 5, 116) in
  let _b6 = bg_put(p, 6, 109) in
  let _b7 = bg_put(p, 7, 112) in
  let _b8 = bg_put(p, 8, 47) in
  let _b9 = bg_put(p, 9, 109) in
  let _b10 = bg_put(p, 10, 99) in
  let _b11 = bg_put(p, 11, 112) in
  let _b12 = bg_put(p, 12, 45) in
  let _b13 = bg_put(p, 13, 119) in
  let _b14 = bg_put(p, 14, 101) in
  let _b15 = bg_put(p, 15, 98) in
  let _b16 = bg_put(p, 16, 97) in
  let _b17 = bg_put(p, 17, 103) in
  let _b18 = bg_put(p, 18, 101) in
  let _b19 = bg_put(p, 19, 110) in
  let _b20 = bg_put(p, 20, 116) in
  let _b21 = bg_put(p, 21, 115) in
  let _b22 = bg_put(p, 22, 47) in
  let _b23 = bg_put(p, 23, 99) in
  let _b24 = bg_put(p, 24, 111) in
  let _b25 = bg_put(p, 25, 110) in
  let _b26 = bg_put(p, 26, 116) in
  let _b27 = bg_put(p, 27, 114) in
  let _b28 = bg_put(p, 28, 111) in
  let _b29 = bg_put(p, 29, 108) in
  let _b30 = bg_put(p, 30, 45) in
  let _b31 = bg_put(p, 31, 112) in
  let _b32 = bg_put(p, 32, 108) in
  let _b33 = bg_put(p, 33, 97) in
  let _b34 = bg_put(p, 34, 110) in
  let _b35 = bg_put(p, 35, 101) in
  let _b36 = bg_put(p, 36, 47) in
  let _b37 = bg_put(p, 37, 103) in
  let _b38 = bg_put(p, 38, 101) in
  let _b39 = bg_put(p, 39, 110) in
  let _b40 = bg_put(p, 40, 101) in
  let _b41 = bg_put(p, 41, 114) in
  let _b42 = bg_put(p, 42, 97) in
  let _b43 = bg_put(p, 43, 116) in
  let _b44 = bg_put(p, 44, 105) in
  let _b45 = bg_put(p, 45, 111) in
  let _b46 = bg_put(p, 46, 110) in
  let _b47 = bg_put(p, 47, 115) in
  let _b48 = bg_put(p, 48, 47) in
  let _bn = bg_put(p, 49, 0) in
  49 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _b41 + _b42 + _b43 + _b44 + _b45 + _b46 + _b47 + _b48 + _bn) & 0);

/// Writes the generated release relative path into `p` and returns its length.
effect(mmap) fn s_gen_rel(p:int) -> int =
  let _b0 = bg_put(p, 0, 47) in
  let _b1 = bg_put(p, 1, 114) in
  let _b2 = bg_put(p, 2, 101) in
  let _b3 = bg_put(p, 3, 108) in
  let _b4 = bg_put(p, 4, 101) in
  let _b5 = bg_put(p, 5, 97) in
  let _b6 = bg_put(p, 6, 115) in
  let _b7 = bg_put(p, 7, 101) in
  let _bn = bg_put(p, 8, 0) in
  8 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _bn) & 0);

/// Writes the generated Python launcher path into `p` and returns its length.
effect(mmap) fn s_gen_py(p:int) -> int =
  let _b0 = bg_put(p, 0, 47) in
  let _b1 = bg_put(p, 1, 118) in
  let _b2 = bg_put(p, 2, 101) in
  let _b3 = bg_put(p, 3, 110) in
  let _b4 = bg_put(p, 4, 118) in
  let _b5 = bg_put(p, 5, 47) in
  let _b6 = bg_put(p, 6, 98) in
  let _b7 = bg_put(p, 7, 105) in
  let _b8 = bg_put(p, 8, 110) in
  let _b9 = bg_put(p, 9, 47) in
  let _b10 = bg_put(p, 10, 112) in
  let _b11 = bg_put(p, 11, 121) in
  let _b12 = bg_put(p, 12, 116) in
  let _b13 = bg_put(p, 13, 104) in
  let _b14 = bg_put(p, 14, 111) in
  let _b15 = bg_put(p, 15, 110) in
  let _bn = bg_put(p, 16, 0) in
  16 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _bn) & 0);

/// Writes the `/opt` Python interpreter path into `p` and returns its length.
effect(mmap) fn s_opt_py(p:int) -> int =
  let _b0 = bg_put(p, 0, 47) in
  let _b1 = bg_put(p, 1, 111) in
  let _b2 = bg_put(p, 2, 112) in
  let _b3 = bg_put(p, 3, 116) in
  let _b4 = bg_put(p, 4, 47) in
  let _b5 = bg_put(p, 5, 109) in
  let _b6 = bg_put(p, 6, 99) in
  let _b7 = bg_put(p, 7, 112) in
  let _b8 = bg_put(p, 8, 45) in
  let _b9 = bg_put(p, 9, 119) in
  let _b10 = bg_put(p, 10, 101) in
  let _b11 = bg_put(p, 11, 98) in
  let _b12 = bg_put(p, 12, 97) in
  let _b13 = bg_put(p, 13, 103) in
  let _b14 = bg_put(p, 14, 101) in
  let _b15 = bg_put(p, 15, 110) in
  let _b16 = bg_put(p, 16, 116) in
  let _b17 = bg_put(p, 17, 115) in
  let _b18 = bg_put(p, 18, 47) in
  let _b19 = bg_put(p, 19, 118) in
  let _b20 = bg_put(p, 20, 101) in
  let _b21 = bg_put(p, 21, 110) in
  let _b22 = bg_put(p, 22, 118) in
  let _b23 = bg_put(p, 23, 47) in
  let _b24 = bg_put(p, 24, 98) in
  let _b25 = bg_put(p, 25, 105) in
  let _b26 = bg_put(p, 26, 110) in
  let _b27 = bg_put(p, 27, 47) in
  let _b28 = bg_put(p, 28, 112) in
  let _b29 = bg_put(p, 29, 121) in
  let _b30 = bg_put(p, 30, 116) in
  let _b31 = bg_put(p, 31, 104) in
  let _b32 = bg_put(p, 32, 111) in
  let _b33 = bg_put(p, 33, 110) in
  let _bn = bg_put(p, 34, 0) in
  34 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _bn) & 0);

/// Writes the `/proc/self/environ` path into `p` and returns its length.
effect(mmap) fn s_proc_env(p:int) -> int =
  let _b0 = bg_put(p, 0, 47) in
  let _b1 = bg_put(p, 1, 112) in
  let _b2 = bg_put(p, 2, 114) in
  let _b3 = bg_put(p, 3, 111) in
  let _b4 = bg_put(p, 4, 99) in
  let _b5 = bg_put(p, 5, 47) in
  let _b6 = bg_put(p, 6, 115) in
  let _b7 = bg_put(p, 7, 101) in
  let _b8 = bg_put(p, 8, 108) in
  let _b9 = bg_put(p, 9, 102) in
  let _b10 = bg_put(p, 10, 47) in
  let _b11 = bg_put(p, 11, 101) in
  let _b12 = bg_put(p, 12, 110) in
  let _b13 = bg_put(p, 13, 118) in
  let _b14 = bg_put(p, 14, 105) in
  let _b15 = bg_put(p, 15, 114) in
  let _b16 = bg_put(p, 16, 111) in
  let _b17 = bg_put(p, 17, 110) in
  let _bn = bg_put(p, 18, 0) in
  18 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _bn) & 0);

/// Writes the root environment variable prefix into `p` and returns its length.
effect(mmap) fn s_epfx_root(p:int) -> int =
  let _b0 = bg_put(p, 0, 77) in
  let _b1 = bg_put(p, 1, 67) in
  let _b2 = bg_put(p, 2, 80) in
  let _b3 = bg_put(p, 3, 95) in
  let _b4 = bg_put(p, 4, 87) in
  let _b5 = bg_put(p, 5, 69) in
  let _b6 = bg_put(p, 6, 66) in
  let _b7 = bg_put(p, 7, 65) in
  let _b8 = bg_put(p, 8, 71) in
  let _b9 = bg_put(p, 9, 69) in
  let _b10 = bg_put(p, 10, 78) in
  let _b11 = bg_put(p, 11, 84) in
  let _b12 = bg_put(p, 12, 83) in
  let _b13 = bg_put(p, 13, 95) in
  let _b14 = bg_put(p, 14, 82) in
  let _b15 = bg_put(p, 15, 79) in
  let _b16 = bg_put(p, 16, 79) in
  let _b17 = bg_put(p, 17, 84) in
  let _b18 = bg_put(p, 18, 61) in
  let _bn = bg_put(p, 19, 0) in
  19 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _bn) & 0);

/// Writes the runtime environment variable prefix into `p` and returns its length.
effect(mmap) fn s_epfx_rt(p:int) -> int =
  let _b0 = bg_put(p, 0, 77) in
  let _b1 = bg_put(p, 1, 67) in
  let _b2 = bg_put(p, 2, 80) in
  let _b3 = bg_put(p, 3, 95) in
  let _b4 = bg_put(p, 4, 87) in
  let _b5 = bg_put(p, 5, 69) in
  let _b6 = bg_put(p, 6, 66) in
  let _b7 = bg_put(p, 7, 65) in
  let _b8 = bg_put(p, 8, 71) in
  let _b9 = bg_put(p, 9, 69) in
  let _b10 = bg_put(p, 10, 78) in
  let _b11 = bg_put(p, 11, 84) in
  let _b12 = bg_put(p, 12, 83) in
  let _b13 = bg_put(p, 13, 95) in
  let _b14 = bg_put(p, 14, 82) in
  let _b15 = bg_put(p, 15, 85) in
  let _b16 = bg_put(p, 16, 78) in
  let _b17 = bg_put(p, 17, 84) in
  let _b18 = bg_put(p, 18, 73) in
  let _b19 = bg_put(p, 19, 77) in
  let _b20 = bg_put(p, 20, 69) in
  let _b21 = bg_put(p, 21, 61) in
  let _bn = bg_put(p, 22, 0) in
  22 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _bn) & 0);

/// Writes the release SHA environment variable prefix into `p` and returns its length.
effect(mmap) fn s_epfx_sha(p:int) -> int =
  let _b0 = bg_put(p, 0, 77) in
  let _b1 = bg_put(p, 1, 67) in
  let _b2 = bg_put(p, 2, 80) in
  let _b3 = bg_put(p, 3, 95) in
  let _b4 = bg_put(p, 4, 87) in
  let _b5 = bg_put(p, 5, 69) in
  let _b6 = bg_put(p, 6, 66) in
  let _b7 = bg_put(p, 7, 65) in
  let _b8 = bg_put(p, 8, 71) in
  let _b9 = bg_put(p, 9, 69) in
  let _b10 = bg_put(p, 10, 78) in
  let _b11 = bg_put(p, 11, 84) in
  let _b12 = bg_put(p, 12, 83) in
  let _b13 = bg_put(p, 13, 95) in
  let _b14 = bg_put(p, 14, 82) in
  let _b15 = bg_put(p, 15, 69) in
  let _b16 = bg_put(p, 16, 76) in
  let _b17 = bg_put(p, 17, 69) in
  let _b18 = bg_put(p, 18, 65) in
  let _b19 = bg_put(p, 19, 83) in
  let _b20 = bg_put(p, 20, 69) in
  let _b21 = bg_put(p, 21, 95) in
  let _b22 = bg_put(p, 22, 67) in
  let _b23 = bg_put(p, 23, 79) in
  let _b24 = bg_put(p, 24, 77) in
  let _b25 = bg_put(p, 25, 77) in
  let _b26 = bg_put(p, 26, 73) in
  let _b27 = bg_put(p, 27, 84) in
  let _b28 = bg_put(p, 28, 61) in
  let _bn = bg_put(p, 29, 0) in
  29 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _bn) & 0);

/// Writes the `PYTHONPATH=` environment variable prefix into `p` and returns its length.
effect(mmap) fn s_epfx_pp(p:int) -> int =
  let _b0 = bg_put(p, 0, 80) in
  let _b1 = bg_put(p, 1, 89) in
  let _b2 = bg_put(p, 2, 84) in
  let _b3 = bg_put(p, 3, 72) in
  let _b4 = bg_put(p, 4, 79) in
  let _b5 = bg_put(p, 5, 78) in
  let _b6 = bg_put(p, 6, 80) in
  let _b7 = bg_put(p, 7, 65) in
  let _b8 = bg_put(p, 8, 84) in
  let _b9 = bg_put(p, 9, 72) in
  let _b10 = bg_put(p, 10, 61) in
  let _bn = bg_put(p, 11, 0) in
  11 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _bn) & 0);

/// Writes the runtime environment value into `p` and returns its length.
effect(mmap) fn s_rt_val(p:int) -> int =
  let _b0 = bg_put(p, 0, 47) in
  let _b1 = bg_put(p, 1, 118) in
  let _b2 = bg_put(p, 2, 97) in
  let _b3 = bg_put(p, 3, 114) in
  let _b4 = bg_put(p, 4, 47) in
  let _b5 = bg_put(p, 5, 108) in
  let _b6 = bg_put(p, 6, 105) in
  let _b7 = bg_put(p, 7, 98) in
  let _b8 = bg_put(p, 8, 47) in
  let _b9 = bg_put(p, 9, 109) in
  let _b10 = bg_put(p, 10, 99) in
  let _b11 = bg_put(p, 11, 112) in
  let _b12 = bg_put(p, 12, 45) in
  let _b13 = bg_put(p, 13, 119) in
  let _b14 = bg_put(p, 14, 101) in
  let _b15 = bg_put(p, 15, 98) in
  let _b16 = bg_put(p, 16, 97) in
  let _b17 = bg_put(p, 17, 103) in
  let _b18 = bg_put(p, 18, 101) in
  let _b19 = bg_put(p, 19, 110) in
  let _b20 = bg_put(p, 20, 116) in
  let _b21 = bg_put(p, 21, 115) in
  let _b22 = bg_put(p, 22, 47) in
  let _b23 = bg_put(p, 23, 114) in
  let _b24 = bg_put(p, 24, 117) in
  let _b25 = bg_put(p, 25, 110) in
  let _b26 = bg_put(p, 26, 116) in
  let _b27 = bg_put(p, 27, 105) in
  let _b28 = bg_put(p, 28, 109) in
  let _b29 = bg_put(p, 29, 101) in
  let _bn = bg_put(p, 30, 0) in
  30 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _bn) & 0);

/// Writes the `PYTHONPATH` suffix segment into `p` and returns its length.
effect(mmap) fn s_pp_suf(p:int) -> int =
  let _b0 = bg_put(p, 0, 47) in
  let _b1 = bg_put(p, 1, 115) in
  let _b2 = bg_put(p, 2, 114) in
  let _b3 = bg_put(p, 3, 99) in
  let _bn = bg_put(p, 4, 0) in
  4 + ((_b0 + _b1 + _b2 + _b3 + _bn) & 0);

/// Writes the `-m` Python flag string into `p` and returns its length.
effect(mmap) fn s_arg_m(p:int) -> int =
  let _b0 = bg_put(p, 0, 45) in
  let _b1 = bg_put(p, 1, 109) in
  let _bn = bg_put(p, 2, 0) in
  2 + ((_b0 + _b1 + _bn) & 0);

/// Writes the target Python module argument into `p` and returns its length.
effect(mmap) fn s_arg_mod(p:int) -> int =
  let _b0 = bg_put(p, 0, 109) in
  let _b1 = bg_put(p, 1, 99) in
  let _b2 = bg_put(p, 2, 112) in
  let _b3 = bg_put(p, 3, 95) in
  let _b4 = bg_put(p, 4, 119) in
  let _b5 = bg_put(p, 5, 101) in
  let _b6 = bg_put(p, 6, 98) in
  let _b7 = bg_put(p, 7, 97) in
  let _b8 = bg_put(p, 8, 103) in
  let _b9 = bg_put(p, 9, 101) in
  let _b10 = bg_put(p, 10, 110) in
  let _b11 = bg_put(p, 11, 116) in
  let _b12 = bg_put(p, 12, 115) in
  let _b13 = bg_put(p, 13, 46) in
  let _b14 = bg_put(p, 14, 98) in
  let _b15 = bg_put(p, 15, 97) in
  let _b16 = bg_put(p, 16, 99) in
  let _b17 = bg_put(p, 17, 107) in
  let _b18 = bg_put(p, 18, 103) in
  let _b19 = bg_put(p, 19, 114) in
  let _b20 = bg_put(p, 20, 111) in
  let _b21 = bg_put(p, 21, 117) in
  let _b22 = bg_put(p, 22, 110) in
  let _b23 = bg_put(p, 23, 100) in
  let _b24 = bg_put(p, 24, 95) in
  let _b25 = bg_put(p, 25, 101) in
  let _b26 = bg_put(p, 26, 120) in
  let _b27 = bg_put(p, 27, 101) in
  let _b28 = bg_put(p, 28, 99) in
  let _b29 = bg_put(p, 29, 95) in
  let _b30 = bg_put(p, 30, 103) in
  let _b31 = bg_put(p, 31, 99) in
  let _bn = bg_put(p, 32, 0) in
  32 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _bn) & 0);

/// Writes the deferred/skip status message into `p` and returns its length.
effect(mmap) fn s_defer(p:int) -> int =
  let _b0 = bg_put(p, 0, 110) in
  let _b1 = bg_put(p, 1, 111) in
  let _b2 = bg_put(p, 2, 100) in
  let _b3 = bg_put(p, 3, 101) in
  let _b4 = bg_put(p, 4, 32) in
  let _b5 = bg_put(p, 5, 103) in
  let _b6 = bg_put(p, 6, 101) in
  let _b7 = bg_put(p, 7, 110) in
  let _b8 = bg_put(p, 8, 101) in
  let _b9 = bg_put(p, 9, 114) in
  let _b10 = bg_put(p, 10, 97) in
  let _b11 = bg_put(p, 11, 116) in
  let _b12 = bg_put(p, 12, 105) in
  let _b13 = bg_put(p, 13, 111) in
  let _b14 = bg_put(p, 14, 110) in
  let _b15 = bg_put(p, 15, 32) in
  let _b16 = bg_put(p, 16, 99) in
  let _b17 = bg_put(p, 17, 104) in
  let _b18 = bg_put(p, 18, 97) in
  let _b19 = bg_put(p, 19, 110) in
  let _b20 = bg_put(p, 20, 103) in
  let _b21 = bg_put(p, 21, 101) in
  let _b22 = bg_put(p, 22, 100) in
  let _b23 = bg_put(p, 23, 59) in
  let _b24 = bg_put(p, 24, 32) in
  let _b25 = bg_put(p, 25, 100) in
  let _b26 = bg_put(p, 26, 101) in
  let _b27 = bg_put(p, 27, 102) in
  let _b28 = bg_put(p, 28, 101) in
  let _b29 = bg_put(p, 29, 114) in
  let _b30 = bg_put(p, 30, 32) in
  let _b31 = bg_put(p, 31, 110) in
  let _b32 = bg_put(p, 32, 97) in
  let _b33 = bg_put(p, 33, 116) in
  let _b34 = bg_put(p, 34, 105) in
  let _b35 = bg_put(p, 35, 118) in
  let _b36 = bg_put(p, 36, 101) in
  let _b37 = bg_put(p, 37, 32) in
  let _b38 = bg_put(p, 38, 71) in
  let _b39 = bg_put(p, 39, 67) in
  let _b40 = bg_put(p, 40, 10) in
  let _bn = bg_put(p, 41, 0) in
  41 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _bn) & 0);

/// Writes the invalid release SHA error message into `p` and returns its length.
effect(mmap) fn s_bad_sha(p:int) -> int =
  let _b0 = bg_put(p, 0, 105) in
  let _b1 = bg_put(p, 1, 110) in
  let _b2 = bg_put(p, 2, 118) in
  let _b3 = bg_put(p, 3, 97) in
  let _b4 = bg_put(p, 4, 108) in
  let _b5 = bg_put(p, 5, 105) in
  let _b6 = bg_put(p, 6, 100) in
  let _b7 = bg_put(p, 7, 32) in
  let _b8 = bg_put(p, 8, 99) in
  let _b9 = bg_put(p, 9, 117) in
  let _b10 = bg_put(p, 10, 114) in
  let _b11 = bg_put(p, 11, 114) in
  let _b12 = bg_put(p, 12, 101) in
  let _b13 = bg_put(p, 13, 110) in
  let _b14 = bg_put(p, 14, 116) in
  let _b15 = bg_put(p, 15, 32) in
  let _b16 = bg_put(p, 16, 114) in
  let _b17 = bg_put(p, 17, 101) in
  let _b18 = bg_put(p, 18, 108) in
  let _b19 = bg_put(p, 19, 101) in
  let _b20 = bg_put(p, 20, 97) in
  let _b21 = bg_put(p, 21, 115) in
  let _b22 = bg_put(p, 22, 101) in
  let _b23 = bg_put(p, 23, 32) in
  let _b24 = bg_put(p, 24, 115) in
  let _b25 = bg_put(p, 25, 104) in
  let _b26 = bg_put(p, 26, 97) in
  let _b27 = bg_put(p, 27, 10) in
  let _bn = bg_put(p, 28, 0) in
  28 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _bn) & 0);

/// Writes the invalid unit file error message into `p` and returns its length.
effect(mmap) fn s_bad_unit(p:int) -> int =
  let _b0 = bg_put(p, 0, 117) in
  let _b1 = bg_put(p, 1, 110) in
  let _b2 = bg_put(p, 2, 97) in
  let _b3 = bg_put(p, 3, 98) in
  let _b4 = bg_put(p, 4, 108) in
  let _b5 = bg_put(p, 5, 101) in
  let _b6 = bg_put(p, 6, 32) in
  let _b7 = bg_put(p, 7, 116) in
  let _b8 = bg_put(p, 8, 111) in
  let _b9 = bg_put(p, 9, 32) in
  let _b10 = bg_put(p, 10, 114) in
  let _b11 = bg_put(p, 11, 101) in
  let _b12 = bg_put(p, 12, 97) in
  let _b13 = bg_put(p, 13, 100) in
  let _b14 = bg_put(p, 14, 32) in
  let _b15 = bg_put(p, 15, 87) in
  let _b16 = bg_put(p, 16, 111) in
  let _b17 = bg_put(p, 17, 114) in
  let _b18 = bg_put(p, 18, 107) in
  let _b19 = bg_put(p, 19, 105) in
  let _b20 = bg_put(p, 20, 110) in
  let _b21 = bg_put(p, 21, 103) in
  let _b22 = bg_put(p, 22, 68) in
  let _b23 = bg_put(p, 23, 105) in
  let _b24 = bg_put(p, 24, 114) in
  let _b25 = bg_put(p, 25, 101) in
  let _b26 = bg_put(p, 26, 99) in
  let _b27 = bg_put(p, 27, 116) in
  let _b28 = bg_put(p, 28, 111) in
  let _b29 = bg_put(p, 29, 114) in
  let _b30 = bg_put(p, 30, 121) in
  let _b31 = bg_put(p, 31, 10) in
  let _bn = bg_put(p, 32, 0) in
  32 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _bn) & 0);

/// Writes the `execve` failure error message into `p` and returns its length.
effect(mmap) fn s_exec_fail(p:int) -> int =
  let _b0 = bg_put(p, 0, 101) in
  let _b1 = bg_put(p, 1, 120) in
  let _b2 = bg_put(p, 2, 101) in
  let _b3 = bg_put(p, 3, 99) in
  let _b4 = bg_put(p, 4, 118) in
  let _b5 = bg_put(p, 5, 101) in
  let _b6 = bg_put(p, 6, 32) in
  let _b7 = bg_put(p, 7, 102) in
  let _b8 = bg_put(p, 8, 97) in
  let _b9 = bg_put(p, 9, 105) in
  let _b10 = bg_put(p, 10, 108) in
  let _b11 = bg_put(p, 11, 101) in
  let _b12 = bg_put(p, 12, 100) in
  let _b13 = bg_put(p, 13, 10) in
  let _bn = bg_put(p, 14, 0) in
  14 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _bn) & 0);

/// Writes the invalid CLI argument error message into `p` and returns its length.
effect(mmap) fn s_bad_arg(p:int) -> int =
  let _b0 = bg_put(p, 0, 117) in
  let _b1 = bg_put(p, 1, 115) in
  let _b2 = bg_put(p, 2, 97) in
  let _b3 = bg_put(p, 3, 103) in
  let _b4 = bg_put(p, 4, 101) in
  let _b5 = bg_put(p, 5, 58) in
  let _b6 = bg_put(p, 6, 32) in
  let _b7 = bg_put(p, 7, 109) in
  let _b8 = bg_put(p, 8, 99) in
  let _b9 = bg_put(p, 9, 112) in
  let _b10 = bg_put(p, 10, 95) in
  let _b11 = bg_put(p, 11, 98) in
  let _b12 = bg_put(p, 12, 103) in
  let _b13 = bg_put(p, 13, 95) in
  let _b14 = bg_put(p, 14, 103) in
  let _b15 = bg_put(p, 15, 99) in
  let _b16 = bg_put(p, 16, 95) in
  let _b17 = bg_put(p, 17, 108) in
  let _b18 = bg_put(p, 18, 97) in
  let _b19 = bg_put(p, 19, 117) in
  let _b20 = bg_put(p, 20, 110) in
  let _b21 = bg_put(p, 21, 99) in
  let _b22 = bg_put(p, 22, 104) in
  let _b23 = bg_put(p, 23, 101) in
  let _b24 = bg_put(p, 24, 114) in
  let _b25 = bg_put(p, 25, 32) in
  let _b26 = bg_put(p, 26, 91) in
  let _b27 = bg_put(p, 27, 45) in
  let _b28 = bg_put(p, 28, 45) in
  let _b29 = bg_put(p, 29, 115) in
  let _b30 = bg_put(p, 30, 101) in
  let _b31 = bg_put(p, 31, 108) in
  let _b32 = bg_put(p, 32, 102) in
  let _b33 = bg_put(p, 33, 116) in
  let _b34 = bg_put(p, 34, 101) in
  let _b35 = bg_put(p, 35, 115) in
  let _b36 = bg_put(p, 36, 116) in
  let _b37 = bg_put(p, 37, 124) in
  let _b38 = bg_put(p, 38, 45) in
  let _b39 = bg_put(p, 39, 45) in
  let _b40 = bg_put(p, 40, 100) in
  let _b41 = bg_put(p, 41, 114) in
  let _b42 = bg_put(p, 42, 121) in
  let _b43 = bg_put(p, 43, 45) in
  let _b44 = bg_put(p, 44, 114) in
  let _b45 = bg_put(p, 45, 117) in
  let _b46 = bg_put(p, 46, 110) in
  let _b47 = bg_put(p, 47, 93) in
  let _b48 = bg_put(p, 48, 10) in
  let _bn = bg_put(p, 49, 0) in
  49 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _b41 + _b42 + _b43 + _b44 + _b45 + _b46 + _b47 + _b48 + _bn) & 0);

/// Writes the dry-run SHA label into `p` and returns its length.
effect(mmap) fn s_dr_sha(p:int) -> int =
  let _b0 = bg_put(p, 0, 115) in
  let _b1 = bg_put(p, 1, 104) in
  let _b2 = bg_put(p, 2, 97) in
  let _b3 = bg_put(p, 3, 61) in
  let _bn = bg_put(p, 4, 0) in
  4 + ((_b0 + _b1 + _b2 + _b3 + _bn) & 0);

/// Writes the dry-run root label into `p` and returns its length.
effect(mmap) fn s_dr_root(p:int) -> int =
  let _b0 = bg_put(p, 0, 32) in
  let _b1 = bg_put(p, 1, 114) in
  let _b2 = bg_put(p, 2, 111) in
  let _b3 = bg_put(p, 3, 111) in
  let _b4 = bg_put(p, 4, 116) in
  let _b5 = bg_put(p, 5, 61) in
  let _bn = bg_put(p, 6, 0) in
  6 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _bn) & 0);

/// Writes the dry-run Python executable label into `p` and returns its length.
effect(mmap) fn s_dr_py(p:int) -> int =
  let _b0 = bg_put(p, 0, 32) in
  let _b1 = bg_put(p, 1, 112) in
  let _b2 = bg_put(p, 2, 121) in
  let _b3 = bg_put(p, 3, 61) in
  let _bn = bg_put(p, 4, 0) in
  4 + ((_b0 + _b1 + _b2 + _b3 + _bn) & 0);

/// Writes a single newline byte into `p` and returns 1.
effect(mmap) fn s_nl(p:int) -> int =
  let _b0 = bg_put(p, 0, 10) in
  let _bn = bg_put(p, 1, 0) in
  1 + ((_b0 + _bn) & 0);

/// Writes the selftest pass message into `p` and returns its length.
effect(mmap) fn s_st_ok(p:int) -> int =
  let _b0 = bg_put(p, 0, 77) in
  let _b1 = bg_put(p, 1, 67) in
  let _b2 = bg_put(p, 2, 80) in
  let _b3 = bg_put(p, 3, 95) in
  let _b4 = bg_put(p, 4, 66) in
  let _b5 = bg_put(p, 5, 71) in
  let _b6 = bg_put(p, 6, 95) in
  let _b7 = bg_put(p, 7, 71) in
  let _b8 = bg_put(p, 8, 67) in
  let _b9 = bg_put(p, 9, 95) in
  let _b10 = bg_put(p, 10, 76) in
  let _b11 = bg_put(p, 11, 65) in
  let _b12 = bg_put(p, 12, 85) in
  let _b13 = bg_put(p, 13, 78) in
  let _b14 = bg_put(p, 14, 67) in
  let _b15 = bg_put(p, 15, 72) in
  let _b16 = bg_put(p, 16, 69) in
  let _b17 = bg_put(p, 17, 82) in
  let _b18 = bg_put(p, 18, 95) in
  let _b19 = bg_put(p, 19, 83) in
  let _b20 = bg_put(p, 20, 69) in
  let _b21 = bg_put(p, 21, 76) in
  let _b22 = bg_put(p, 22, 70) in
  let _b23 = bg_put(p, 23, 84) in
  let _b24 = bg_put(p, 24, 69) in
  let _b25 = bg_put(p, 25, 83) in
  let _b26 = bg_put(p, 26, 84) in
  let _b27 = bg_put(p, 27, 95) in
  let _b28 = bg_put(p, 28, 79) in
  let _b29 = bg_put(p, 29, 75) in
  let _b30 = bg_put(p, 30, 32) in
  let _b31 = bg_put(p, 31, 99) in
  let _b32 = bg_put(p, 32, 104) in
  let _b33 = bg_put(p, 33, 101) in
  let _b34 = bg_put(p, 34, 99) in
  let _b35 = bg_put(p, 35, 107) in
  let _b36 = bg_put(p, 36, 115) in
  let _b37 = bg_put(p, 37, 61) in
  let _b38 = bg_put(p, 38, 54) in
  let _b39 = bg_put(p, 39, 10) in
  let _bn = bg_put(p, 40, 0) in
  40 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _bn) & 0);

/// Writes the selftest failure message into `p` and returns its length.
effect(mmap) fn s_st_fail(p:int) -> int =
  let _b0 = bg_put(p, 0, 77) in
  let _b1 = bg_put(p, 1, 67) in
  let _b2 = bg_put(p, 2, 80) in
  let _b3 = bg_put(p, 3, 95) in
  let _b4 = bg_put(p, 4, 66) in
  let _b5 = bg_put(p, 5, 71) in
  let _b6 = bg_put(p, 6, 95) in
  let _b7 = bg_put(p, 7, 71) in
  let _b8 = bg_put(p, 8, 67) in
  let _b9 = bg_put(p, 9, 95) in
  let _b10 = bg_put(p, 10, 76) in
  let _b11 = bg_put(p, 11, 65) in
  let _b12 = bg_put(p, 12, 85) in
  let _b13 = bg_put(p, 13, 78) in
  let _b14 = bg_put(p, 14, 67) in
  let _b15 = bg_put(p, 15, 72) in
  let _b16 = bg_put(p, 16, 69) in
  let _b17 = bg_put(p, 17, 82) in
  let _b18 = bg_put(p, 18, 95) in
  let _b19 = bg_put(p, 19, 83) in
  let _b20 = bg_put(p, 20, 69) in
  let _b21 = bg_put(p, 21, 76) in
  let _b22 = bg_put(p, 22, 70) in
  let _b23 = bg_put(p, 23, 84) in
  let _b24 = bg_put(p, 24, 69) in
  let _b25 = bg_put(p, 25, 83) in
  let _b26 = bg_put(p, 26, 84) in
  let _b27 = bg_put(p, 27, 95) in
  let _b28 = bg_put(p, 28, 70) in
  let _b29 = bg_put(p, 29, 65) in
  let _b30 = bg_put(p, 30, 73) in
  let _b31 = bg_put(p, 31, 76) in
  let _b32 = bg_put(p, 32, 10) in
  let _bn = bg_put(p, 33, 0) in
  33 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _bn) & 0);

/// Writes the valid 40-char hex selftest fixture into `p` and returns its length.
effect(mmap) fn s_st_hex_ok(p:int) -> int =
  let _b0 = bg_put(p, 0, 99) in
  let _b1 = bg_put(p, 1, 51) in
  let _b2 = bg_put(p, 2, 51) in
  let _b3 = bg_put(p, 3, 48) in
  let _b4 = bg_put(p, 4, 51) in
  let _b5 = bg_put(p, 5, 53) in
  let _b6 = bg_put(p, 6, 99) in
  let _b7 = bg_put(p, 7, 48) in
  let _b8 = bg_put(p, 8, 100) in
  let _b9 = bg_put(p, 9, 98) in
  let _b10 = bg_put(p, 10, 97) in
  let _b11 = bg_put(p, 11, 51) in
  let _b12 = bg_put(p, 12, 98) in
  let _b13 = bg_put(p, 13, 53) in
  let _b14 = bg_put(p, 14, 97) in
  let _b15 = bg_put(p, 15, 50) in
  let _b16 = bg_put(p, 16, 56) in
  let _b17 = bg_put(p, 17, 54) in
  let _b18 = bg_put(p, 18, 52) in
  let _b19 = bg_put(p, 19, 56) in
  let _b20 = bg_put(p, 20, 97) in
  let _b21 = bg_put(p, 21, 100) in
  let _b22 = bg_put(p, 22, 57) in
  let _b23 = bg_put(p, 23, 54) in
  let _b24 = bg_put(p, 24, 56) in
  let _b25 = bg_put(p, 25, 57) in
  let _b26 = bg_put(p, 26, 53) in
  let _b27 = bg_put(p, 27, 56) in
  let _b28 = bg_put(p, 28, 49) in
  let _b29 = bg_put(p, 29, 101) in
  let _b30 = bg_put(p, 30, 98) in
  let _b31 = bg_put(p, 31, 97) in
  let _b32 = bg_put(p, 32, 97) in
  let _b33 = bg_put(p, 33, 51) in
  let _b34 = bg_put(p, 34, 53) in
  let _b35 = bg_put(p, 35, 101) in
  let _b36 = bg_put(p, 36, 49) in
  let _b37 = bg_put(p, 37, 100) in
  let _b38 = bg_put(p, 38, 56) in
  let _b39 = bg_put(p, 39, 97) in
  let _bn = bg_put(p, 40, 0) in
  40 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _bn) & 0);

/// Writes the invalid hex selftest fixture into `p` and returns its length.
effect(mmap) fn s_st_hex_bad(p:int) -> int =
  let _b0 = bg_put(p, 0, 99) in
  let _b1 = bg_put(p, 1, 51) in
  let _b2 = bg_put(p, 2, 51) in
  let _b3 = bg_put(p, 3, 48) in
  let _b4 = bg_put(p, 4, 51) in
  let _b5 = bg_put(p, 5, 53) in
  let _b6 = bg_put(p, 6, 99) in
  let _b7 = bg_put(p, 7, 48) in
  let _b8 = bg_put(p, 8, 100) in
  let _b9 = bg_put(p, 9, 98) in
  let _b10 = bg_put(p, 10, 97) in
  let _b11 = bg_put(p, 11, 51) in
  let _b12 = bg_put(p, 12, 98) in
  let _b13 = bg_put(p, 13, 53) in
  let _b14 = bg_put(p, 14, 97) in
  let _b15 = bg_put(p, 15, 50) in
  let _b16 = bg_put(p, 16, 56) in
  let _b17 = bg_put(p, 17, 54) in
  let _b18 = bg_put(p, 18, 52) in
  let _b19 = bg_put(p, 19, 56) in
  let _b20 = bg_put(p, 20, 97) in
  let _b21 = bg_put(p, 21, 100) in
  let _b22 = bg_put(p, 22, 57) in
  let _b23 = bg_put(p, 23, 54) in
  let _b24 = bg_put(p, 24, 56) in
  let _b25 = bg_put(p, 25, 57) in
  let _b26 = bg_put(p, 26, 53) in
  let _b27 = bg_put(p, 27, 56) in
  let _b28 = bg_put(p, 28, 49) in
  let _b29 = bg_put(p, 29, 101) in
  let _b30 = bg_put(p, 30, 98) in
  let _b31 = bg_put(p, 31, 97) in
  let _b32 = bg_put(p, 32, 97) in
  let _b33 = bg_put(p, 33, 51) in
  let _b34 = bg_put(p, 34, 53) in
  let _b35 = bg_put(p, 35, 101) in
  let _b36 = bg_put(p, 36, 49) in
  let _b37 = bg_put(p, 37, 100) in
  let _b38 = bg_put(p, 38, 56) in
  let _b39 = bg_put(p, 39, 90) in
  let _bn = bg_put(p, 40, 0) in
  40 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _bn) & 0);

/// Writes the sample path selftest fixture into `p` and returns its length.
effect(mmap) fn s_st_path(p:int) -> int =
  let _b0 = bg_put(p, 0, 47) in
  let _b1 = bg_put(p, 1, 111) in
  let _b2 = bg_put(p, 2, 112) in
  let _b3 = bg_put(p, 3, 116) in
  let _b4 = bg_put(p, 4, 47) in
  let _b5 = bg_put(p, 5, 109) in
  let _b6 = bg_put(p, 6, 99) in
  let _b7 = bg_put(p, 7, 112) in
  let _b8 = bg_put(p, 8, 45) in
  let _b9 = bg_put(p, 9, 119) in
  let _b10 = bg_put(p, 10, 101) in
  let _b11 = bg_put(p, 11, 98) in
  let _b12 = bg_put(p, 12, 97) in
  let _b13 = bg_put(p, 13, 103) in
  let _b14 = bg_put(p, 14, 101) in
  let _b15 = bg_put(p, 15, 110) in
  let _b16 = bg_put(p, 16, 116) in
  let _b17 = bg_put(p, 17, 115) in
  let _b18 = bg_put(p, 18, 47) in
  let _b19 = bg_put(p, 19, 114) in
  let _b20 = bg_put(p, 20, 101) in
  let _b21 = bg_put(p, 21, 108) in
  let _b22 = bg_put(p, 22, 101) in
  let _b23 = bg_put(p, 23, 97) in
  let _b24 = bg_put(p, 24, 115) in
  let _b25 = bg_put(p, 25, 101) in
  let _b26 = bg_put(p, 26, 115) in
  let _b27 = bg_put(p, 27, 47) in
  let _b28 = bg_put(p, 28, 99) in
  let _b29 = bg_put(p, 29, 51) in
  let _b30 = bg_put(p, 30, 51) in
  let _b31 = bg_put(p, 31, 48) in
  let _b32 = bg_put(p, 32, 51) in
  let _b33 = bg_put(p, 33, 53) in
  let _b34 = bg_put(p, 34, 99) in
  let _b35 = bg_put(p, 35, 48) in
  let _b36 = bg_put(p, 36, 100) in
  let _b37 = bg_put(p, 37, 98) in
  let _b38 = bg_put(p, 38, 97) in
  let _b39 = bg_put(p, 39, 51) in
  let _b40 = bg_put(p, 40, 98) in
  let _b41 = bg_put(p, 41, 53) in
  let _b42 = bg_put(p, 42, 97) in
  let _b43 = bg_put(p, 43, 50) in
  let _b44 = bg_put(p, 44, 56) in
  let _b45 = bg_put(p, 45, 54) in
  let _b46 = bg_put(p, 46, 52) in
  let _b47 = bg_put(p, 47, 56) in
  let _b48 = bg_put(p, 48, 97) in
  let _b49 = bg_put(p, 49, 100) in
  let _b50 = bg_put(p, 50, 57) in
  let _b51 = bg_put(p, 51, 54) in
  let _b52 = bg_put(p, 52, 56) in
  let _b53 = bg_put(p, 53, 57) in
  let _b54 = bg_put(p, 54, 53) in
  let _b55 = bg_put(p, 55, 56) in
  let _b56 = bg_put(p, 56, 49) in
  let _b57 = bg_put(p, 57, 101) in
  let _b58 = bg_put(p, 58, 98) in
  let _b59 = bg_put(p, 59, 97) in
  let _b60 = bg_put(p, 60, 97) in
  let _b61 = bg_put(p, 61, 51) in
  let _b62 = bg_put(p, 62, 53) in
  let _b63 = bg_put(p, 63, 101) in
  let _b64 = bg_put(p, 64, 49) in
  let _b65 = bg_put(p, 65, 100) in
  let _b66 = bg_put(p, 66, 56) in
  let _b67 = bg_put(p, 67, 97) in
  let _bn = bg_put(p, 68, 0) in
  68 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _b41 + _b42 + _b43 + _b44 + _b45 + _b46 + _b47 + _b48 + _b49 + _b50 + _b51 + _b52 + _b53 + _b54 + _b55 + _b56 + _b57 + _b58 + _b59 + _b60 + _b61 + _b62 + _b63 + _b64 + _b65 + _b66 + _b67 + _bn) & 0);

/// Writes the sample systemd unit selftest fixture into `p` and returns its length.
effect(mmap) fn s_st_unit(p:int) -> int =
  let _b0 = bg_put(p, 0, 91) in
  let _b1 = bg_put(p, 1, 83) in
  let _b2 = bg_put(p, 2, 101) in
  let _b3 = bg_put(p, 3, 114) in
  let _b4 = bg_put(p, 4, 118) in
  let _b5 = bg_put(p, 5, 105) in
  let _b6 = bg_put(p, 6, 99) in
  let _b7 = bg_put(p, 7, 101) in
  let _b8 = bg_put(p, 8, 93) in
  let _b9 = bg_put(p, 9, 10) in
  let _b10 = bg_put(p, 10, 85) in
  let _b11 = bg_put(p, 11, 115) in
  let _b12 = bg_put(p, 12, 101) in
  let _b13 = bg_put(p, 13, 114) in
  let _b14 = bg_put(p, 14, 61) in
  let _b15 = bg_put(p, 15, 114) in
  let _b16 = bg_put(p, 16, 111) in
  let _b17 = bg_put(p, 17, 111) in
  let _b18 = bg_put(p, 18, 116) in
  let _b19 = bg_put(p, 19, 10) in
  let _b20 = bg_put(p, 20, 87) in
  let _b21 = bg_put(p, 21, 111) in
  let _b22 = bg_put(p, 22, 114) in
  let _b23 = bg_put(p, 23, 107) in
  let _b24 = bg_put(p, 24, 105) in
  let _b25 = bg_put(p, 25, 110) in
  let _b26 = bg_put(p, 26, 103) in
  let _b27 = bg_put(p, 27, 68) in
  let _b28 = bg_put(p, 28, 105) in
  let _b29 = bg_put(p, 29, 114) in
  let _b30 = bg_put(p, 30, 101) in
  let _b31 = bg_put(p, 31, 99) in
  let _b32 = bg_put(p, 32, 116) in
  let _b33 = bg_put(p, 33, 111) in
  let _b34 = bg_put(p, 34, 114) in
  let _b35 = bg_put(p, 35, 121) in
  let _b36 = bg_put(p, 36, 61) in
  let _b37 = bg_put(p, 37, 47) in
  let _b38 = bg_put(p, 38, 118) in
  let _b39 = bg_put(p, 39, 97) in
  let _b40 = bg_put(p, 40, 114) in
  let _b41 = bg_put(p, 41, 47) in
  let _b42 = bg_put(p, 42, 116) in
  let _b43 = bg_put(p, 43, 109) in
  let _b44 = bg_put(p, 44, 112) in
  let _b45 = bg_put(p, 45, 47) in
  let _b46 = bg_put(p, 46, 109) in
  let _b47 = bg_put(p, 47, 99) in
  let _b48 = bg_put(p, 48, 112) in
  let _b49 = bg_put(p, 49, 45) in
  let _b50 = bg_put(p, 50, 119) in
  let _b51 = bg_put(p, 51, 101) in
  let _b52 = bg_put(p, 52, 98) in
  let _b53 = bg_put(p, 53, 97) in
  let _b54 = bg_put(p, 54, 103) in
  let _b55 = bg_put(p, 55, 101) in
  let _b56 = bg_put(p, 56, 110) in
  let _b57 = bg_put(p, 57, 116) in
  let _b58 = bg_put(p, 58, 115) in
  let _b59 = bg_put(p, 59, 47) in
  let _b60 = bg_put(p, 60, 99) in
  let _b61 = bg_put(p, 61, 111) in
  let _b62 = bg_put(p, 62, 110) in
  let _b63 = bg_put(p, 63, 116) in
  let _b64 = bg_put(p, 64, 114) in
  let _b65 = bg_put(p, 65, 111) in
  let _b66 = bg_put(p, 66, 108) in
  let _b67 = bg_put(p, 67, 45) in
  let _b68 = bg_put(p, 68, 112) in
  let _b69 = bg_put(p, 69, 108) in
  let _b70 = bg_put(p, 70, 97) in
  let _b71 = bg_put(p, 71, 110) in
  let _b72 = bg_put(p, 72, 101) in
  let _b73 = bg_put(p, 73, 47) in
  let _b74 = bg_put(p, 74, 103) in
  let _b75 = bg_put(p, 75, 101) in
  let _b76 = bg_put(p, 76, 110) in
  let _b77 = bg_put(p, 77, 101) in
  let _b78 = bg_put(p, 78, 114) in
  let _b79 = bg_put(p, 79, 97) in
  let _b80 = bg_put(p, 80, 116) in
  let _b81 = bg_put(p, 81, 105) in
  let _b82 = bg_put(p, 82, 111) in
  let _b83 = bg_put(p, 83, 110) in
  let _b84 = bg_put(p, 84, 115) in
  let _b85 = bg_put(p, 85, 47) in
  let _b86 = bg_put(p, 86, 99) in
  let _b87 = bg_put(p, 87, 51) in
  let _b88 = bg_put(p, 88, 51) in
  let _b89 = bg_put(p, 89, 48) in
  let _b90 = bg_put(p, 90, 51) in
  let _b91 = bg_put(p, 91, 53) in
  let _b92 = bg_put(p, 92, 99) in
  let _b93 = bg_put(p, 93, 48) in
  let _b94 = bg_put(p, 94, 100) in
  let _b95 = bg_put(p, 95, 98) in
  let _b96 = bg_put(p, 96, 97) in
  let _b97 = bg_put(p, 97, 51) in
  let _b98 = bg_put(p, 98, 98) in
  let _b99 = bg_put(p, 99, 53) in
  let _b100 = bg_put(p, 100, 97) in
  let _b101 = bg_put(p, 101, 50) in
  let _b102 = bg_put(p, 102, 56) in
  let _b103 = bg_put(p, 103, 54) in
  let _b104 = bg_put(p, 104, 52) in
  let _b105 = bg_put(p, 105, 56) in
  let _b106 = bg_put(p, 106, 97) in
  let _b107 = bg_put(p, 107, 100) in
  let _b108 = bg_put(p, 108, 57) in
  let _b109 = bg_put(p, 109, 54) in
  let _b110 = bg_put(p, 110, 56) in
  let _b111 = bg_put(p, 111, 57) in
  let _b112 = bg_put(p, 112, 53) in
  let _b113 = bg_put(p, 113, 56) in
  let _b114 = bg_put(p, 114, 49) in
  let _b115 = bg_put(p, 115, 101) in
  let _b116 = bg_put(p, 116, 98) in
  let _b117 = bg_put(p, 117, 97) in
  let _b118 = bg_put(p, 118, 97) in
  let _b119 = bg_put(p, 119, 51) in
  let _b120 = bg_put(p, 120, 53) in
  let _b121 = bg_put(p, 121, 101) in
  let _b122 = bg_put(p, 122, 49) in
  let _b123 = bg_put(p, 123, 100) in
  let _b124 = bg_put(p, 124, 56) in
  let _b125 = bg_put(p, 125, 97) in
  let _b126 = bg_put(p, 126, 47) in
  let _b127 = bg_put(p, 127, 114) in
  let _b128 = bg_put(p, 128, 101) in
  let _b129 = bg_put(p, 129, 108) in
  let _b130 = bg_put(p, 130, 101) in
  let _b131 = bg_put(p, 131, 97) in
  let _b132 = bg_put(p, 132, 115) in
  let _b133 = bg_put(p, 133, 101) in
  let _b134 = bg_put(p, 134, 10) in
  let _b135 = bg_put(p, 135, 69) in
  let _b136 = bg_put(p, 136, 120) in
  let _b137 = bg_put(p, 137, 101) in
  let _b138 = bg_put(p, 138, 99) in
  let _b139 = bg_put(p, 139, 83) in
  let _b140 = bg_put(p, 140, 116) in
  let _b141 = bg_put(p, 141, 97) in
  let _b142 = bg_put(p, 142, 114) in
  let _b143 = bg_put(p, 143, 116) in
  let _b144 = bg_put(p, 144, 61) in
  let _b145 = bg_put(p, 145, 47) in
  let _b146 = bg_put(p, 146, 98) in
  let _b147 = bg_put(p, 147, 105) in
  let _b148 = bg_put(p, 148, 110) in
  let _b149 = bg_put(p, 149, 47) in
  let _b150 = bg_put(p, 150, 116) in
  let _b151 = bg_put(p, 151, 114) in
  let _b152 = bg_put(p, 152, 117) in
  let _b153 = bg_put(p, 153, 101) in
  let _b154 = bg_put(p, 154, 10) in
  let _bn = bg_put(p, 155, 0) in
  155 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _b41 + _b42 + _b43 + _b44 + _b45 + _b46 + _b47 + _b48 + _b49 + _b50 + _b51 + _b52 + _b53 + _b54 + _b55 + _b56 + _b57 + _b58 + _b59 + _b60 + _b61 + _b62 + _b63 + _b64 + _b65 + _b66 + _b67 + _b68 + _b69 + _b70 + _b71 + _b72 + _b73 + _b74 + _b75 + _b76 + _b77 + _b78 + _b79 + _b80 + _b81 + _b82 + _b83 + _b84 + _b85 + _b86 + _b87 + _b88 + _b89 + _b90 + _b91 + _b92 + _b93 + _b94 + _b95 + _b96 + _b97 + _b98 + _b99 + _b100 + _b101 + _b102 + _b103 + _b104 + _b105 + _b106 + _b107 + _b108 + _b109 + _b110 + _b111 + _b112 + _b113 + _b114 + _b115 + _b116 + _b117 + _b118 + _b119 + _b120 + _b121 + _b122 + _b123 + _b124 + _b125 + _b126 + _b127 + _b128 + _b129 + _b130 + _b131 + _b132 + _b133 + _b134 + _b135 + _b136 + _b137 + _b138 + _b139 + _b140 + _b141 + _b142 + _b143 + _b144 + _b145 + _b146 + _b147 + _b148 + _b149 + _b150 + _b151 + _b152 + _b153 + _b154 + _bn) & 0);


/// Returns 1 if environment entry `p` matches managed prefix `lit`.
effect(mmap) fn bg_is_managed_env(p:int, lit:int, ctx:int) -> int =
  let l0 = s_epfx_root(lit) in
  bg_prefix_eq(p, lit, l0, ctx) == 1 ? 1 :
  (let l1 = s_epfx_rt(lit) in
   bg_prefix_eq(p, lit, l1, ctx) == 1 ? 1 :
   (let l2 = s_epfx_sha(lit) in
    bg_prefix_eq(p, lit, l2, ctx) == 1 ? 1 :
    (let l3 = s_epfx_pp(lit) in
     bg_prefix_eq(p, lit, l3, ctx) == 1 ? 1 : 0)));

/// Iteration step filtering managed keys and appending entries to `envp`.
effect(mmap) fn bg_build_envp_step(ctx:int, i:int) -> int =
  let pos = buf_u64(ctx, 16) in
  let n = buf_u64(ctx, 8) in
  pos >= n ? ctx :
  (let env_buf = buf_u64(ctx, 0) in
   let envp = buf_u64(ctx, 24) in
   let cnt = buf_u64(ctx, 32) in
   let lit = buf_u64(ctx, 40) in
   let entry = env_buf + pos in
   let elen = bg_strlen(entry, ctx + 64) in
   let next_pos = pos + elen + 1 in
   let _np = bg_put_u64(ctx, 16, next_pos) in
   (elen == 0 || cnt >= 240 || bg_is_managed_env(entry, lit, ctx + 128) == 1) ?
     ctx + (_np & 0) :
     (let _w = bg_put_u64(envp, cnt * 8, entry) in
      let _c = bg_put_u64(ctx, 32, cnt + 1) in
      ctx + ((_np + _w + _c) & 0)));


/// Runs embedded self-tests for hex SHA validation, basename, and unit parsing.
effect(mmap) fn bg_selftest(mem:int) -> int =
  let lit = mem + 0 in
  let b1 = mem + 1024 in
  let b2 = mem + 2048 in
  let b3 = mem + 3072 in
  let ctx = mem + 65536 in
  // 1: valid hex40
  let l1 = s_st_hex_ok(b1) in
  let c1 = bg_is_hex40(b1, l1, ctx) in
  // 2: invalid hex40 (non-hex Z)
  let l2 = s_st_hex_bad(b2) in
  let c2 = bg_is_hex40(b2, l2, ctx) == 0 ? 1 : 0 in
  // 3: basename extraction
  let lp = s_st_path(b1) in
  let lb = bg_basename(b1, lp, b2, ctx) in
  let l_exp = s_st_hex_ok(b3) in
  let c3 = (lb == 40 && bg_streq(b2, b3, ctx) == 1) ? 1 : 0 in
  // 4: WorkingDirectory parsing
  let lu = s_st_unit(b1) in
  let lwp = s_wd_pfx(lit) in
  let lwd = bg_parse_wd(b1, lu, lit, b2, ctx) in
  let c4 = (lwd > 20 && bg_prefix_eq(b2, lit, lwp, ctx) == 0) ? 1 : 0 in
  // 5: prefix_eq check on generation prefix
  let lgp = s_gen_pfx(lit) in
  let c5 = bg_prefix_eq(b2, lit, lgp, ctx) == 1 ? 1 : 0 in
  // 6: managed env filter
  let l_m = s_epfx_root(b1) in
  let c6 = bg_is_managed_env(b1, lit, ctx) == 1 ? 1 : 0 in
  (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : (0 + ((lwp + lgp + l_m) & 0));

/// Resolves the active release, validates SHA/unit, builds env, and executes target.
effect(openat, read, close, readlink, proc, mmap, write) fn bg_resolve_and_run(mem:int, dry_run:int) -> int =
  let lit = mem + 0 in
  let live = mem + 1024 in
  let sha = mem + 2048 in
  let root = mem + 2200 in
  let root_real = mem + 3224 in
  let py = mem + 4248 in
  let exp_gen = mem + 5272 in
  let gen_py = mem + 6296 in
  let env_root = mem + 8344 in
  let env_rt = mem + 9368 in
  let env_sha = mem + 10392 in
  let env_pp = mem + 11416 in
  let arg_m = mem + 12440 in
  let arg_mod = mem + 12500 in
  let argv = mem + 13464 in
  let envp = mem + 13528 in
  let unit_buf = mem + 16384 in
  let env_buf = mem + 32768 in
  let ctx = mem + 65536 in
  // Step 1: readlink("/opt/mcp-webagents/current")
  let _lc = s_cur_link(lit) in
  let llen = bg_readlink(lit, live, 511) in
  llen <= 0 ?
    (let l = s_bad_sha(lit) in let _w = bg_emit_b(2, lit, l) in 1 + ((_lc + _w) & 0)) :
  (let _zlive = bg_put(live, llen, 0) in
   let shalen = bg_basename(live, llen, sha, ctx) in
   bg_is_hex40(sha, shalen, ctx) == 0 ?
     (let l = s_bad_sha(lit) in let _w = bg_emit_b(2, lit, l) in 1 + ((_zlive + _w) & 0)) :
   // Step 2: read WorkingDirectory from mcp-webagents-node.service (O_RDONLY|O_NOFOLLOW)
   (let _lu = s_node_unit(lit) in
    let ufd = bg_open_ro_nf(lit) in
    ufd < 0 ?
      (let l = s_bad_unit(lit) in let _w = bg_emit_b(2, lit, l) in 1 + ((_lu + _w) & 0)) :
    (let un = bg_read(ufd, unit_buf, 8190) in
     let _cl = bg_close(ufd) in
     un <= 0 ?
       (let l = s_bad_unit(lit) in let _w = bg_emit_b(2, lit, l) in 1 + ((_cl + _w) & 0)) :
     (let _zu = bg_put(unit_buf, un, 0) in
      let _wp = s_wd_pfx(lit) in
      let rlen = bg_parse_wd(unit_buf, un, lit, root, ctx) in
      rlen <= 0 ?
        (let l = s_bad_unit(lit) in let _w = bg_emit_b(2, lit, l) in 1 + ((_zu + _wp + _w) & 0)) :
      // Step 3: match generation release path or symlink to live
      (let lgp = s_gen_pfx(lit) in
       let lgr = s_gen_rel(lit + 128) in
       let elen = bg_join3(exp_gen, lit, lgp, sha, shalen, lit + 128, lgr, ctx) in
       let is_gen = (rlen == elen && bg_streq(root, exp_gen, ctx) == 1) ? 1 : 0 in
       let rrlen = is_gen == 1 ? 0 : bg_readlink(root, root_real, 511) in
       let _zrr = rrlen > 0 ? bg_put(root_real, rrlen, 0) : 0 in
       let is_live = (is_gen == 0 && (bg_streq(root, live, ctx) == 1 || (rrlen > 0 && bg_streq(root_real, live, ctx) == 1))) ? 1 : 0 in
       (is_gen == 0 && is_live == 0) ?
         (let l = s_defer(lit) in let _w = bg_emit_b(1, lit, l) in 0 + ((_zrr + _w) & 0)) :
       (let lpy = is_gen == 1 ?
          (let lgpy = s_gen_py(lit + 128) in
           bg_join3(gen_py, lit, lgp, sha, shalen, lit + 128, lgpy, ctx)) :
          s_opt_py(py) in
        let _cpy_py = is_gen == 1 ? bg_copy_n(py, gen_py, lpy, ctx) + bg_put(py, lpy, 0) : 0 in
        let final_root = is_gen == 1 ? root : live in
        let final_rlen = is_gen == 1 ? rlen : llen in
        dry_run == 1 ?
          (let l0 = s_dr_sha(lit) in let _w0 = bg_emit_b(1, lit, l0) in
           let _w1 = bg_emit_b(1, sha, shalen) in
           let l2 = s_dr_root(lit) in let _w2 = bg_emit_b(1, lit, l2) in
           let _w3 = bg_emit_b(1, final_root, final_rlen) in
           let l4 = s_dr_py(lit) in let _w4 = bg_emit_b(1, lit, l4) in
           let _w5 = bg_emit_b(1, py, lpy) in
           let l6 = s_nl(lit) in let _w6 = bg_emit_b(1, lit, l6) in
           0 + ((_cpy_py + _w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0)) :
        // Step 4: build envp (inherit /proc/self/environ minus 4 managed keys, append 4 exact keys)
        (let _lpe = s_proc_env(lit) in
         let efd = bg_open_ro_nf(lit) in
         let en = efd >= 0 ? bg_read(efd, env_buf, 32766) : 0 in
         let _ce = efd >= 0 ? bg_close(efd) : 0 in
         let _ze = en > 0 ? bg_put(env_buf, en, 0) : bg_put(env_buf, 0, 0) in
         let _e0 = bg_put_u64(ctx, 0, env_buf) in
         let _e1 = bg_put_u64(ctx, 8, en > 0 ? en : 0) in
         let _e2 = bg_put_u64(ctx, 16, 0) in
         let _e3 = bg_put_u64(ctx, 24, envp) in
         let _e4 = bg_put_u64(ctx, 32, 0) in
         let _e5 = bg_put_u64(ctx, 40, lit) in
         let cenv = iterate(bg_build_envp_step, 256, ctx + ((_lpe + _ce + _ze + _e0 + _e1 + _e2 + _e3 + _e4 + _e5) & 0)) in
         let ecnt = buf_u64(cenv, 32) in
         let lp0 = s_epfx_root(lit) in let _er = bg_join2(env_root, lit, lp0, final_root, final_rlen, ctx) in
         let lp1 = s_epfx_rt(lit) in let lrt = s_rt_val(lit + 128) in let _ert = bg_join2(env_rt, lit, lp1, lit + 128, lrt, ctx) in
         let lp2 = s_epfx_sha(lit) in let _es = bg_join2(env_sha, lit, lp2, sha, shalen, ctx) in
         let lp3 = s_epfx_pp(lit) in let lps = s_pp_suf(lit + 128) in let _epp = bg_join3(env_pp, lit, lp3, final_root, final_rlen, lit + 128, lps, ctx) in
         let _p0 = bg_put_u64(envp, (ecnt + 0) * 8, env_root) in
         let _p1 = bg_put_u64(envp, (ecnt + 1) * 8, env_rt) in
         let _p2 = bg_put_u64(envp, (ecnt + 2) * 8, env_sha) in
         let _p3 = bg_put_u64(envp, (ecnt + 3) * 8, env_pp) in
         let _p4 = bg_put_u64(envp, (ecnt + 4) * 8, 0) in
         // Step 5: argv = [py, "-m", "mcp_webagents.background_exec_gc", NULL]
         let _am = s_arg_m(arg_m) in
         let _amod = s_arg_mod(arg_mod) in
         let _a0 = bg_put_u64(argv, 0, py) in
         let _a1 = bg_put_u64(argv, 8, arg_m) in
         let _a2 = bg_put_u64(argv, 16, arg_mod) in
         let _a3 = bg_put_u64(argv, 24, 0) in
         let _cd = bg_chdir(final_root) in
         let _ex = _cd == 0 ? bg_execve(py, argv, envp) : (0 - 1) in
         let lfail = s_exec_fail(lit) in
         let _wf = bg_emit_b(2, lit, lfail) in
         1 + ((_cpy_py + _er + _ert + _es + _epp + _p0 + _p1 + _p2 + _p3 + _p4 + _am + _amod + _a0 + _a1 + _a2 + _a3 + _cd + _ex + _wf) & 0))))))));

/// Allocates launcher memory, dispatches `--selftest`/`--dry-run`, or launches target.
effect(openat, read, close, readlink, proc, mmap, write) fn bg_main() -> int =
  let mem = bg_mmap_rw(131072) in
  let lit = mem + 0 in
  let ctx = mem + 65536 in
  let argc = cli_argc() in
  argc == 1 ? bg_resolve_and_run(mem, 0) :
  (argc == 2 ?
    (let _lst = s_selftest(lit) in
     bg_streq(cli_argv_ptr(1), lit, ctx) == 1 ?
       (let ok = bg_selftest(mem) in
        ok == 1 ?
          (let l = s_st_ok(lit) in let _w = bg_emit_b(1, lit, l) in 0 + ((_lst + _w) & 0)) :
          (let l = s_st_fail(lit) in let _w = bg_emit_b(1, lit, l) in 1 + ((_lst + _w) & 0))) :
     (let _ldr = s_dry_run(lit) in
      bg_streq(cli_argv_ptr(1), lit, ctx) == 1 ?
        bg_resolve_and_run(mem, 1) + ((_lst + _ldr) & 0) :
        (let l = s_bad_arg(lit) in let _w = bg_emit_b(2, lit, l) in 1 + ((_lst + _ldr + _w) & 0)))) :
   (let l = s_bad_arg(lit) in let _w = bg_emit_b(2, lit, l) in 1 + (_w & 0)));

/// Entrypoint forwarding execution to `bg_main()`.
fn main() -> int = bg_main();
