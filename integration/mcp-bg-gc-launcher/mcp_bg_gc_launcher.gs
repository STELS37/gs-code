import "std/slice.gs"
// DE3-MCP-AND-FS-INDEX-NATIVE-FASTPATH (salts=134861..134880)
// Pure-GS zero-libc replacement for mcp-webagents-background-gc.service bash launcher.
// Eliminates bash + readlink + basename + systemctl show (D-Bus) + dirname per 15s tick.
// Uses O_RDONLY|O_NOFOLLOW (131072), zero libc, zero forks, direct execve.

/// Returns the wave-34 salt constant identifying `mcp_bg_gc_launcher.gs`.
fn w34_mcp_bg_gc_launcher_salt() -> int = 134861;

/// Allocates `n` bytes of anonymous read-write memory via `sys_mmap_rw`.
effect(openat)   fn bg_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Read up to n bytes from fd into buf.
effect(read)     fn bg_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Write up to n bytes from buf to fd.
effect(write)    fn bg_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Close open file descriptor fd.
effect(close)    fn bg_close(fd:int) -> int = sys_close(fd);
/// Read symlink target of p into buf up to n bytes.
effect(readlink) fn bg_readlink(p:int, buf:int, n:int) -> int = sys_readlink(p, buf, n);
/// Change current working directory to path p.
effect(proc)     fn bg_chdir(p:int) -> int = sys_chdir(p);
/// Replace process image with executable at path p.
effect(proc)     fn bg_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
/// Allocate n bytes of anonymous read-write memory.
effect(mmap)     fn bg_mmap_rw(n:int) -> int = sys_mmap_rw(n);

/// Writes a 64-bit integer `v` into buffer `p` at offset `off`.
effect(mmap) fn bg_cb(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Store masked low byte b at buffer offset i.
effect(mmap) fn bg_put(p:int, i:int, b:int) -> int = let _w = buf_set_byte(p, i, b & 255) in (_w & 0);
/// Write little-endian 64-bit integer v at buffer offset off.
effect(mmap) fn bg_put_u64(p:int, off:int, v:int) -> int =
  (buf_set_u64(p, off, v) & 0);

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
  let _b0 = (buf_set_u64(p, 0, 7310580710873705773) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = bg_put(p, 8, 115) in
  let _b9 = bg_put(p, 9, 116) in
  let _bn = bg_put(p, 10, 0) in
  10 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _bn) & 0);

/// Writes the `--dry-run` CLI flag string into `p` and returns its length.
effect(mmap) fn s_dry_run(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 8462876649416043821) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = bg_put(p, 8, 110) in
  let _bn = bg_put(p, 9, 0) in
  9 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _bn) & 0);

/// Writes the current release symlink path into `p` and returns its length.
effect(mmap) fn s_cur_link(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 8098436605526699823) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 7954877984780154669) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 7310030993676530548) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
  let _b24 = bg_put(p, 24, 110) in
  let _b25 = bg_put(p, 25, 116) in
  let _bn = bg_put(p, 26, 0) in
  26 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _bn) & 0);

/// Writes the managed systemd unit path into `p` and returns its length.
effect(mmap) fn s_node_unit(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 8320808433912931631) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 8320808433929250164) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 3274226249696634228) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
  let _b24 = (buf_set_u64(p, 24, 8389754650527688055) & 0) in
  let _b25 = 0 in
  let _b26 = 0 in
  let _b27 = 0 in
  let _b28 = 0 in
  let _b29 = 0 in
  let _b30 = 0 in
  let _b31 = 0 in
  let _b32 = (buf_set_u64(p, 32, 8299682645331029363) & 0) in
  let _b33 = 0 in
  let _b34 = 0 in
  let _b35 = 0 in
  let _b36 = 0 in
  let _b37 = 0 in
  let _b38 = 0 in
  let _b39 = 0 in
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
  let _b0 = (buf_set_u64(p, 0, 4929029716233580375) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 8751179571608777321) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = bg_put(p, 16, 61) in
  let _bn = bg_put(p, 17, 0) in
  17 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _bn) & 0);

/// Writes the generated release directory prefix into `p` and returns its length.
effect(mmap) fn s_gen_pfx(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 8101259051840665135) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 7090204225407511855) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 7147058077565806433) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
  let _b24 = (buf_set_u64(p, 24, 8083236132117311087) & 0) in
  let _b25 = 0 in
  let _b26 = 0 in
  let _b27 = 0 in
  let _b28 = 0 in
  let _b29 = 0 in
  let _b30 = 0 in
  let _b31 = 0 in
  let _b32 = (buf_set_u64(p, 32, 7954877770082705772) & 0) in
  let _b33 = 0 in
  let _b34 = 0 in
  let _b35 = 0 in
  let _b36 = 0 in
  let _b37 = 0 in
  let _b38 = 0 in
  let _b39 = 0 in
  let _b40 = (buf_set_u64(p, 40, 8317708060514677349) & 0) in
  let _b41 = 0 in
  let _b42 = 0 in
  let _b43 = 0 in
  let _b44 = 0 in
  let _b45 = 0 in
  let _b46 = 0 in
  let _b47 = 0 in
  let _b48 = bg_put(p, 48, 47) in
  let _bn = bg_put(p, 49, 0) in
  49 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _b41 + _b42 + _b43 + _b44 + _b45 + _b46 + _b47 + _b48 + _bn) & 0);

/// Writes the generated release relative path into `p` and returns its length.
effect(mmap) fn s_gen_rel(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 7310293708390625839) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _bn = bg_put(p, 8, 0) in
  8 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _bn) & 0);

/// Writes the generated Python launcher path into `p` and returns its length.
effect(mmap) fn s_gen_py(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 7593684107404867119) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 7957693916049846126) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _bn = bg_put(p, 16, 0) in
  16 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _bn) & 0);

/// Writes the `/opt` Python interpreter path into `p` and returns its length.
effect(mmap) fn s_opt_py(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 8098436605526699823) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 7954877984780154669) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 3420042349088043892) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
  let _b24 = (buf_set_u64(p, 24, 7526774399982004578) & 0) in
  let _b25 = 0 in
  let _b26 = 0 in
  let _b27 = 0 in
  let _b28 = 0 in
  let _b29 = 0 in
  let _b30 = 0 in
  let _b31 = 0 in
  let _b32 = bg_put(p, 32, 111) in
  let _b33 = bg_put(p, 33, 110) in
  let _bn = bg_put(p, 34, 0) in
  34 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _bn) & 0);

/// Writes the `/proc/self/environ` path into `p` and returns its length.
effect(mmap) fn s_proc_env(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 7310238724270485551) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 8244250809394488940) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = bg_put(p, 16, 111) in
  let _b17 = bg_put(p, 17, 110) in
  let _bn = bg_put(p, 18, 0) in
  18 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _bn) & 0);

/// Writes the root environment variable prefix into `p` and returns its length.
effect(mmap) fn s_epfx_root(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 4702397202491786061) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 5715735688587920711) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = bg_put(p, 16, 79) in
  let _b17 = bg_put(p, 17, 84) in
  let _b18 = bg_put(p, 18, 61) in
  let _bn = bg_put(p, 19, 0) in
  19 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _bn) & 0);

/// Writes the runtime environment variable prefix into `p` and returns its length.
effect(mmap) fn s_epfx_rt(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 4702397202491786061) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 6148081252815488327) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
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
  let _b0 = (buf_set_u64(p, 0, 4702397202491786061) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 4995159748208641351) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 5711513503790089548) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
  let _b24 = bg_put(p, 24, 77) in
  let _b25 = bg_put(p, 25, 77) in
  let _b26 = bg_put(p, 26, 73) in
  let _b27 = bg_put(p, 27, 84) in
  let _b28 = bg_put(p, 28, 61) in
  let _bn = bg_put(p, 29, 0) in
  29 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _bn) & 0);

/// Writes the `PYTHONPATH=` environment variable prefix into `p` and returns its length.
effect(mmap) fn s_epfx_pp(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 4706347713025038672) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = bg_put(p, 8, 84) in
  let _b9 = bg_put(p, 9, 72) in
  let _b10 = bg_put(p, 10, 61) in
  let _bn = bg_put(p, 11, 0) in
  11 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _bn) & 0);

/// Writes the runtime environment value into `p` and returns its length.
effect(mmap) fn s_rt_val(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 7091318039309809199) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 7090204225407511855) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 8227921988134725473) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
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
  let _b0 = (buf_set_u64(p, 0, 7017282732773368685) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 7017222242806162791) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 7236850772752165731) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
  let _b24 = (buf_set_u64(p, 24, 7162798612864853343) & 0) in
  let _b25 = 0 in
  let _b26 = 0 in
  let _b27 = 0 in
  let _b28 = 0 in
  let _b29 = 0 in
  let _b30 = 0 in
  let _b31 = 0 in
  let _bn = bg_put(p, 32, 0) in
  32 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _bn) & 0);

/// Writes the deferred/skip status message into `p` and returns its length.
effect(mmap) fn s_defer(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 7954877705657544558) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 2336927755366658661) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 4279657040816728163) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
  let _b24 = (buf_set_u64(p, 24, 7935468323261998112) & 0) in
  let _b25 = 0 in
  let _b26 = 0 in
  let _b27 = 0 in
  let _b28 = 0 in
  let _b29 = 0 in
  let _b30 = 0 in
  let _b31 = 0 in
  let _b32 = (buf_set_u64(p, 32, 4847879144038036577) & 0) in
  let _b33 = 0 in
  let _b34 = 0 in
  let _b35 = 0 in
  let _b36 = 0 in
  let _b37 = 0 in
  let _b38 = 0 in
  let _b39 = 0 in
  let _b40 = bg_put(p, 40, 10) in
  let _bn = bg_put(p, 41, 0) in
  41 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _bn) & 0);

/// Writes the invalid release SHA error message into `p` and returns its length.
effect(mmap) fn s_bad_sha(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 2334106421097295465) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 2338615488502986083) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 2334398844012094834) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
  let _b24 = bg_put(p, 24, 115) in
  let _b25 = bg_put(p, 25, 104) in
  let _b26 = bg_put(p, 26, 97) in
  let _b27 = bg_put(p, 27, 10) in
  let _bn = bg_put(p, 28, 0) in
  28 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _bn) & 0);

/// Writes the invalid unit file error message into `p` and returns its length.
effect(mmap) fn s_bad_unit(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 8367799623835807349) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 6278128250031054959) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 7585301396311470703) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
  let _b24 = (buf_set_u64(p, 24, 754760235580876146) & 0) in
  let _b25 = 0 in
  let _b26 = 0 in
  let _b27 = 0 in
  let _b28 = 0 in
  let _b29 = 0 in
  let _b30 = 0 in
  let _b31 = 0 in
  let _bn = bg_put(p, 32, 0) in
  32 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _bn) & 0);

/// Writes the `execve` failure error message into `p` and returns its length.
effect(mmap) fn s_exec_fail(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 7358993350271531109) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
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
  let _b0 = (buf_set_u64(p, 0, 7863349156589433717) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 7162798629992755299) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 7307199721475501151) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
  let _b24 = (buf_set_u64(p, 24, 7810775766615662706) & 0) in
  let _b25 = 0 in
  let _b26 = 0 in
  let _b27 = 0 in
  let _b28 = 0 in
  let _b29 = 0 in
  let _b30 = 0 in
  let _b31 = 0 in
  let _b32 = (buf_set_u64(p, 32, 3255394945252815974) & 0) in
  let _b33 = 0 in
  let _b34 = 0 in
  let _b35 = 0 in
  let _b36 = 0 in
  let _b37 = 0 in
  let _b38 = 0 in
  let _b39 = 0 in
  let _b40 = (buf_set_u64(p, 40, 6732447626215125604) & 0) in
  let _b41 = 0 in
  let _b42 = 0 in
  let _b43 = 0 in
  let _b44 = 0 in
  let _b45 = 0 in
  let _b46 = 0 in
  let _b47 = 0 in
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
  let _b0 = (buf_set_u64(p, 0, 5142907649872905037) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 5207091722245136195) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 6072625008190902853) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
  let _b24 = (buf_set_u64(p, 24, 7142791813283468101) & 0) in
  let _b25 = 0 in
  let _b26 = 0 in
  let _b27 = 0 in
  let _b28 = 0 in
  let _b29 = 0 in
  let _b30 = 0 in
  let _b31 = 0 in
  let _b32 = (buf_set_u64(p, 32, 735843155053864296) & 0) in
  let _b33 = 0 in
  let _b34 = 0 in
  let _b35 = 0 in
  let _b36 = 0 in
  let _b37 = 0 in
  let _b38 = 0 in
  let _b39 = 0 in
  let _bn = bg_put(p, 40, 0) in
  40 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _bn) & 0);

/// Writes the selftest failure message into `p` and returns its length.
effect(mmap) fn s_st_fail(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 5142907649872905037) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 5207091722245136195) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 6072625008190902853) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
  let _b24 = (buf_set_u64(p, 24, 5496996590685279045) & 0) in
  let _b25 = 0 in
  let _b26 = 0 in
  let _b27 = 0 in
  let _b28 = 0 in
  let _b29 = 0 in
  let _b30 = 0 in
  let _b31 = 0 in
  let _b32 = bg_put(p, 32, 10) in
  let _bn = bg_put(p, 33, 0) in
  33 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _bn) & 0);

/// Writes the valid 40-char hex selftest fixture into `p` and returns its length.
effect(mmap) fn s_st_hex_ok(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 3486689030483161955) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 3630241470522417764) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 3907264520438167096) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
  let _b24 = (buf_set_u64(p, 24, 7017282431467469112) & 0) in
  let _b25 = 0 in
  let _b26 = 0 in
  let _b27 = 0 in
  let _b28 = 0 in
  let _b29 = 0 in
  let _b30 = 0 in
  let _b31 = 0 in
  let _b32 = (buf_set_u64(p, 32, 7005459383688967009) & 0) in
  let _b33 = 0 in
  let _b34 = 0 in
  let _b35 = 0 in
  let _b36 = 0 in
  let _b37 = 0 in
  let _b38 = 0 in
  let _b39 = 0 in
  let _bn = bg_put(p, 40, 0) in
  40 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _bn) & 0);

/// Writes the invalid hex selftest fixture into `p` and returns its length.
effect(mmap) fn s_st_hex_bad(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 3486689030483161955) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 3630241470522417764) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 3907264520438167096) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
  let _b24 = (buf_set_u64(p, 24, 7017282431467469112) & 0) in
  let _b25 = 0 in
  let _b26 = 0 in
  let _b27 = 0 in
  let _b28 = 0 in
  let _b29 = 0 in
  let _b30 = 0 in
  let _b31 = 0 in
  let _b32 = (buf_set_u64(p, 32, 6501056225423471457) & 0) in
  let _b33 = 0 in
  let _b34 = 0 in
  let _b35 = 0 in
  let _b36 = 0 in
  let _b37 = 0 in
  let _b38 = 0 in
  let _b39 = 0 in
  let _bn = bg_put(p, 40, 0) in
  40 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _bn) & 0);

/// Writes the sample path selftest fixture into `p` and returns its length.
effect(mmap) fn s_st_path(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 8098436605526699823) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 7954877984780154669) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 7018134777289995124) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
  let _b24 = (buf_set_u64(p, 24, 3473176238723655027) & 0) in
  let _b25 = 0 in
  let _b26 = 0 in
  let _b27 = 0 in
  let _b28 = 0 in
  let _b29 = 0 in
  let _b30 = 0 in
  let _b31 = 0 in
  let _b32 = (buf_set_u64(p, 32, 3702348551123318067) & 0) in
  let _b33 = 0 in
  let _b34 = 0 in
  let _b35 = 0 in
  let _b36 = 0 in
  let _b37 = 0 in
  let _b38 = 0 in
  let _b39 = 0 in
  let _b40 = (buf_set_u64(p, 40, 4049921579904218466) & 0) in
  let _b41 = 0 in
  let _b42 = 0 in
  let _b43 = 0 in
  let _b44 = 0 in
  let _b45 = 0 in
  let _b46 = 0 in
  let _b47 = 0 in
  let _b48 = (buf_set_u64(p, 48, 4050206353480311905) & 0) in
  let _b49 = 0 in
  let _b50 = 0 in
  let _b51 = 0 in
  let _b52 = 0 in
  let _b53 = 0 in
  let _b54 = 0 in
  let _b55 = 0 in
  let _b56 = (buf_set_u64(p, 56, 7292791664935068977) & 0) in
  let _b57 = 0 in
  let _b58 = 0 in
  let _b59 = 0 in
  let _b60 = 0 in
  let _b61 = 0 in
  let _b62 = 0 in
  let _b63 = 0 in
  let _b64 = bg_put(p, 64, 49) in
  let _b65 = bg_put(p, 65, 100) in
  let _b66 = bg_put(p, 66, 56) in
  let _b67 = bg_put(p, 67, 97) in
  let _bn = bg_put(p, 68, 0) in
  68 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _b41 + _b42 + _b43 + _b44 + _b45 + _b46 + _b47 + _b48 + _b49 + _b50 + _b51 + _b52 + _b53 + _b54 + _b55 + _b56 + _b57 + _b58 + _b59 + _b60 + _b61 + _b62 + _b63 + _b64 + _b65 + _b66 + _b67 + _bn) & 0);

/// Writes the sample systemd unit selftest fixture into `p` and returns its length.
effect(mmap) fn s_st_unit(p:int) -> int =
  let _b0 = (buf_set_u64(p, 0, 7305798977971376987) & 0) in
  let _b1 = 0 in
  let _b2 = 0 in
  let _b3 = 0 in
  let _b4 = 0 in
  let _b5 = 0 in
  let _b6 = 0 in
  let _b7 = 0 in
  let _b8 = (buf_set_u64(p, 8, 8231861473955351133) & 0) in
  let _b9 = 0 in
  let _b10 = 0 in
  let _b11 = 0 in
  let _b12 = 0 in
  let _b13 = 0 in
  let _b14 = 0 in
  let _b15 = 0 in
  let _b16 = (buf_set_u64(p, 16, 7742373129031544687) & 0) in
  let _b17 = 0 in
  let _b18 = 0 in
  let _b19 = 0 in
  let _b20 = 0 in
  let _b21 = 0 in
  let _b22 = 0 in
  let _b23 = 0 in
  let _b24 = (buf_set_u64(p, 24, 7162256578847403625) & 0) in
  let _b25 = 0 in
  let _b26 = 0 in
  let _b27 = 0 in
  let _b28 = 0 in
  let _b29 = 0 in
  let _b30 = 0 in
  let _b31 = 0 in
  let _b32 = (buf_set_u64(p, 32, 7022852610007920500) & 0) in
  let _b33 = 0 in
  let _b34 = 0 in
  let _b35 = 0 in
  let _b36 = 0 in
  let _b37 = 0 in
  let _b38 = 0 in
  let _b39 = 0 in
  let _b40 = (buf_set_u64(p, 40, 7164434742135500658) & 0) in
  let _b41 = 0 in
  let _b42 = 0 in
  let _b43 = 0 in
  let _b44 = 0 in
  let _b45 = 0 in
  let _b46 = 0 in
  let _b47 = 0 in
  let _b48 = (buf_set_u64(p, 48, 7306915995668917616) & 0) in
  let _b49 = 0 in
  let _b50 = 0 in
  let _b51 = 0 in
  let _b52 = 0 in
  let _b53 = 0 in
  let _b54 = 0 in
  let _b55 = 0 in
  let _b56 = (buf_set_u64(p, 56, 8389765627626353774) & 0) in
  let _b57 = 0 in
  let _b58 = 0 in
  let _b59 = 0 in
  let _b60 = 0 in
  let _b61 = 0 in
  let _b62 = 0 in
  let _b63 = 0 in
  let _b64 = (buf_set_u64(p, 64, 7953757645967224690) & 0) in
  let _b65 = 0 in
  let _b66 = 0 in
  let _b67 = 0 in
  let _b68 = 0 in
  let _b69 = 0 in
  let _b70 = 0 in
  let _b71 = 0 in
  let _b72 = (buf_set_u64(p, 72, 7021786293846093669) & 0) in
  let _b73 = 0 in
  let _b74 = 0 in
  let _b75 = 0 in
  let _b76 = 0 in
  let _b77 = 0 in
  let _b78 = 0 in
  let _b79 = 0 in
  let _b80 = (buf_set_u64(p, 80, 3702855491449219444) & 0) in
  let _b81 = 0 in
  let _b82 = 0 in
  let _b83 = 0 in
  let _b84 = 0 in
  let _b85 = 0 in
  let _b86 = 0 in
  let _b87 = 0 in
  let _b88 = (buf_set_u64(p, 88, 7089844916040446003) & 0) in
  let _b89 = 0 in
  let _b90 = 0 in
  let _b91 = 0 in
  let _b92 = 0 in
  let _b93 = 0 in
  let _b94 = 0 in
  let _b95 = 0 in
  let _b96 = (buf_set_u64(p, 96, 3906928069832749921) & 0) in
  let _b97 = 0 in
  let _b98 = 0 in
  let _b99 = 0 in
  let _b100 = 0 in
  let _b101 = 0 in
  let _b102 = 0 in
  let _b103 = 0 in
  let _b104 = (buf_set_u64(p, 104, 4123105078982817844) & 0) in
  let _b105 = 0 in
  let _b106 = 0 in
  let _b107 = 0 in
  let _b108 = 0 in
  let _b109 = 0 in
  let _b110 = 0 in
  let _b111 = 0 in
  let _b112 = (buf_set_u64(p, 112, 3702347443907672117) & 0) in
  let _b113 = 0 in
  let _b114 = 0 in
  let _b115 = 0 in
  let _b116 = 0 in
  let _b117 = 0 in
  let _b118 = 0 in
  let _b119 = 0 in
  let _b120 = (buf_set_u64(p, 120, 8227901939056207157) & 0) in
  let _b121 = 0 in
  let _b122 = 0 in
  let _b123 = 0 in
  let _b124 = 0 in
  let _b125 = 0 in
  let _b126 = 0 in
  let _b127 = 0 in
  let _b128 = (buf_set_u64(p, 128, 4974900284613815397) & 0) in
  let _b129 = 0 in
  let _b130 = 0 in
  let _b131 = 0 in
  let _b132 = 0 in
  let _b133 = 0 in
  let _b134 = 0 in
  let _b135 = 0 in
  let _b136 = (buf_set_u64(p, 136, 8390876207987778936) & 0) in
  let _b137 = 0 in
  let _b138 = 0 in
  let _b139 = 0 in
  let _b140 = 0 in
  let _b141 = 0 in
  let _b142 = 0 in
  let _b143 = 0 in
  let _b144 = (buf_set_u64(p, 144, 8247268968883171133) & 0) in
  let _b145 = 0 in
  let _b146 = 0 in
  let _b147 = 0 in
  let _b148 = 0 in
  let _b149 = 0 in
  let _b150 = 0 in
  let _b151 = 0 in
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
