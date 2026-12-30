// tools/gs-atlas/gs_atlas_pkg_queue.gs
// Packaged local-first pure-GS Atlas queue CLI (zero external daemon state, zero internal backlog).
// Keeps project roadmap (./atlas-roadmap.tsv) and runtime queue state (.gs-cache/atlas-queue/)
// strictly inside the user's own project directory.
// Usage:
//   gs-atlas-pkg-queue [--dir <project_dir>] init
//   gs-atlas-pkg-queue [--dir <project_dir>] enqueue <task_id> [target_path] [title]
//   gs-atlas-pkg-queue [--dir <project_dir>] claim <task_id> <holder_id> [ttl_s]
//   gs-atlas-pkg-queue [--dir <project_dir>] release <task_id> <holder_id>
//   gs-atlas-pkg-queue [--dir <project_dir>] status [task_id]

/// Write one byte into buffer and return b.
effect(mmap) fn pq_sb(b:int, o:int, v:int) -> int =
  let z = buf_set_byte(b, o, v & 255) in b + (z & 0);

/// Read one unsigned byte from buffer.
effect(mmap) fn pq_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// Step counting NUL-terminated string length up to cap.
effect(mmap) fn pq_len_step(st:int, i:int, p:int) -> int =
  let done = (st >> 32) & 1 in
  done != 0 ? st :
  (pq_ub(p, i) == 0 ? ((1 << 32) | i) : (i + 1));

/// Return NUL-terminated string length capped at maxn.
effect(mmap) fn pq_strlen(p:int, maxn:int) -> int =
  let st = iterate(pq_len_step, maxn, 0, p) in
  st & 4294967295;

/// Step copying bytes from src to dst.
effect(mmap) fn pq_cpy_step(dst:int, i:int, src:int) -> int =
  pq_sb(dst, i, pq_ub(src, i));

/// Copy n bytes from src to dst starting at dst_off and return dst_off + n.
effect(mmap) fn pq_append(dst:int, dst_off:int, src:int, n:int) -> int =
  n <= 0 ? dst_off :
  (let z = iterate(pq_cpy_step, n, dst + dst_off, src) in dst_off + n + (z & 0));

/// Append NUL-terminated C string at dst[dst_off..] and return new offset.
effect(mmap) fn pq_app_cstr(dst:int, dst_off:int, src:int) -> int =
  let n = pq_strlen(src, 448) in
  pq_append(dst, dst_off, src, n);

/// Append byte c at dst[off..] and return off + 1.
effect(mmap) fn pq_app_ch(dst:int, off:int, c:int) -> int =
  let z = pq_sb(dst, off, c) in off + 1 + (z & 0);

/// NUL-terminate dst at off and return dst.
effect(mmap) fn pq_term(dst:int, off:int) -> int =
  let z = pq_sb(dst, off, 0) in dst + (z & 0);

/// Step comparing bytes in a and b.
effect(mmap) fn pq_eq_step(ok:int, i:int, a:int, b:int) -> int =
  ok == 0 ? 0 : (pq_ub(a, i) == pq_ub(b, i) ? 1 : 0);

/// Return 1 iff byte ranges a[0..n) and b[0..n) are equal.
effect(mmap) fn pq_eq_n(a:int, b:int, n:int) -> int =
  n < 0 ? 0 : (n == 0 ? 1 : iterate(pq_eq_step, n, 1, a, b));

/// Return 1 iff NUL-terminated strings a and b are equal.
effect(mmap) fn pq_streq(a:int, b:int) -> int =
  let na = pq_strlen(a, 256) in
  let nb = pq_strlen(b, 256) in
  na != nb ? 0 : pq_eq_n(a, b, na);

/// Step writing decimal digits in reverse order.
effect(mmap) fn pq_digit_step(st:int, i:int, dst:int, base:int) -> int =
  let v = st >> 16 in
  let n = st & 65535 in
  v == 0 ? st :
  (let q = v / 10 in
   let r = v - (q * 10) in
   let z = pq_sb(dst, base + n, 48 + r) in
   (q << 16) | (n + 1 + (z & 0)));

/// Write reversed digits of v at dst[off..] and return count.
effect(mmap) fn pq_rev_digits(dst:int, off:int, v:int, z0:int) -> int =
  let st = iterate(pq_digit_step, 20, (v << 16) | (z0 & 0), dst, off) in
  st & 65535;

/// Step swapping mirrored digit positions.
effect(mmap) fn pq_swap_step(dst:int, i:int, base:int, n:int) -> int =
  let j = n - 1 - i in
  let a = pq_ub(dst, base + i) in
  let b = pq_ub(dst, base + j) in
  let z1 = pq_sb(dst, base + i, b) in
  let z2 = pq_sb(dst, base + j, a) in
  dst + ((z1 + z2) & 0);

/// Reverse n digits at dst[off..] in place and return off + n.
effect(mmap) fn pq_flip_digits(dst:int, off:int, n:int) -> int =
  let h = n / 2 in
  let z = iterate(pq_swap_step, h, dst, off, n) in
  off + n + (z & 0);

/// Format non-negative integer v as decimal into dst[off..] and return new offset.
effect(mmap) fn pq_app_u(dst:int, off:int, v:int) -> int =
  v == 0 ? pq_app_ch(dst, off, 48) :
  (let d = pq_rev_digits(dst, off, v, 0) in
   pq_flip_digits(dst, off, d));

/// Join dir + "/" + tail into dst and return dst.
effect(mmap) fn pq_join(dst:int, dir:int, tail:int) -> int =
  let o = pq_app_cstr(dst, 0, dir) in
  let o2 = pq_app_ch(dst, o, 47) in
  let o3 = pq_app_cstr(dst, o2, tail) in
  pq_term(dst, o3);

/// Read entire file at path into rbuf (up to maxn bytes); returns bytes read or 0 if absent.
effect(mmap, fs_ro, read, close) fn pq_read_file(path:int, rbuf:int, maxn:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 :
  (let n = sys_read(fd, rbuf, maxn) in
   let z = sys_close(fd) in
   (n < 0 ? 0 : n) + (z & 0));

/// Write buf[0..n) atomically to dst via tmp+fsync+rename with mode 0600 (384).
effect(mmap, fs_ro, fs_rw, write, fsync, close, rename, unlinkat) fn pq_write_atomic(dst:int, tmp:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, tmp, 131649, 384) in
  fd < 0 ? 1 :
  (let w = sys_write(fd, buf, n) in
   let fs = sys_fsync(fd) in
   let cl = sys_close(fd) in
   (w != n || fs < 0 || cl < 0) ?
     (let u = sys_unlinkat(0 - 100, tmp, 0) in 1 + (u & 0)) :
     (let rn = sys_rename(tmp, dst) in
      rn == 0 ? 0 : (let u = sys_unlinkat(0 - 100, tmp, 0) in 1 + (u & 0))));

/// Return 1 iff file exists and is readable.
effect(fs_ro, close) fn pq_exists(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 : (let z = sys_close(fd) in 1 + (z & 0));

/// Count non-comment, non-empty data lines in rbuf[0..n).
effect(mmap) fn pq_count_step(st:int, i:int, rbuf:int) -> int =
  let cnt = st & 4294967295 in
  let at_bol = (st >> 32) & 1 in
  let in_data = (st >> 33) & 1 in
  let ch = pq_ub(rbuf, i) in
  ch == 10 ? ((1 << 32) | (cnt + in_data)) :
  at_bol == 1 ? (ch == 35 || ch == 13 ? cnt : ((1 << 33) | cnt)) :
  st;

/// Count non-comment data rows in rbuf[0..n).
effect(mmap) fn pq_count_rows(rbuf:int, n:int) -> int =
  n <= 0 ? 0 :
  (let st = iterate(pq_count_step, n, 1 << 32, rbuf) in
   let cnt = st & 4294967295 in
   let in_data = (st >> 33) & 1 in
   cnt + in_data);

/// Find end offset of line starting at off in rbuf[0..n).
effect(mmap) fn pq_line_end_step(st:int, i:int, rbuf:int, off:int) -> int =
  let done = (st >> 32) & 1 in
  done != 0 ? st :
  (pq_ub(rbuf, off + i) == 10 ? ((1 << 32) | (off + i)) : (off + i + 1));

/// Return index of newline at or after off, or n if EOF.
effect(mmap) fn pq_line_end(rbuf:int, n:int, off:int) -> int =
  let rem = n - off in
  rem <= 0 ? n :
  (let st = iterate(pq_line_end_step, rem, off, rbuf, off) in
   st & 4294967295);

/// Find index of tab byte in rbuf[off..end), or end if not found.
effect(mmap) fn pq_tab_step(st:int, i:int, rbuf:int, off:int) -> int =
  let done = (st >> 32) & 1 in
  done != 0 ? st :
  (pq_ub(rbuf, off + i) == 9 ? ((1 << 32) | (off + i)) : (off + i + 1));

/// Return index of first tab in rbuf[off..end), or end.
effect(mmap) fn pq_find_tab(rbuf:int, off:int, end:int) -> int =
  let rem = end - off in
  rem <= 0 ? end :
  (let st = iterate(pq_tab_step, rem, off, rbuf, off) in
   st & 4294967295);

/// Step scanning TSV lines for first-column match with idp[0..idn).
effect(mmap) fn pq_find_step(st:int, i:int, rbuf:int, n:int) -> int =
  let off = buf_u64(st, 0) in
  let found = buf_u64(st, 8) in
  let idp = buf_u64(st, 40) in
  let idn = buf_u64(st, 48) in
  (found >= 0 || off >= n) ? st :
  (let eol = pq_line_end(rbuf, n, off) in
   let nxt = eol < n ? eol + 1 : n in
   let c0 = pq_ub(rbuf, off) in
   let is_match = (c0 == 35 || eol == off) ? 0 :
     (let t1 = pq_find_tab(rbuf, off, eol) in
      (t1 - off) == idn ? pq_eq_n(rbuf + off, idp, idn) : 0) in
   let z0 = buf_set_u64(st, 0, nxt) in
   let z1 = is_match == 1 ? (buf_set_u64(st, 8, off) + buf_set_u64(st, 16, eol)) : 0 in
   st + ((z0 + z1) & 0));

/// Find line matching first column idp in rbuf[0..n); returns 1 if found and fills st[8]=off, st[16]=eol.
effect(mmap) fn pq_find_id(rbuf:int, n:int, idp:int, idn:int, st:int) -> int =
  let z0 = buf_set_u64(st, 0, 0) in
  let z1 = buf_set_u64(st, 8, 0 - 1) in
  let z2 = buf_set_u64(st, 16, 0) in
  let zp = buf_set_u64(st, 40, idp) in
  let zn = buf_set_u64(st, 48, idn) in
  let z3 = iterate(pq_find_step, 4096, st + ((z0 + z1 + z2 + zp + zn) & 0), rbuf, n) in
  buf_u64(st, 8) >= 0 ? (1 + (z3 & 0)) : 0;

/// Step copying all lines except those whose first column matches idp[0..idn).
effect(mmap) fn pq_drop_step(st:int, i:int, rbuf:int, wbuf:int) -> int =
  let off = buf_u64(st, 0) in
  let n = buf_u64(st, 24) in
  let wo = buf_u64(st, 32) in
  let idp = buf_u64(st, 40) in
  let idn = buf_u64(st, 48) in
  off >= n ? st :
  (let eol = pq_line_end(rbuf, n, off) in
   let nxt = eol < n ? eol + 1 : n in
   let c0 = pq_ub(rbuf, off) in
   let skip = (c0 == 35 || eol == off) ? 0 :
     (let t1 = pq_find_tab(rbuf, off, eol) in
      (t1 - off) == idn ? pq_eq_n(rbuf + off, idp, idn) : 0) in
   let nwo = skip == 1 ? wo : pq_append(wbuf, wo, rbuf + off, nxt - off) in
   let z0 = buf_set_u64(st, 0, nxt) in
   let z1 = buf_set_u64(st, 32, nwo) in
   st + ((z0 + z1) & 0));

/// Copy rbuf[0..n) into wbuf omitting any row with first column idp; returns new wbuf length.
effect(mmap) fn pq_copy_without_id(rbuf:int, n:int, wbuf:int, idp:int, idn:int, st:int) -> int =
  let z0 = buf_set_u64(st, 0, 0) in
  let z1 = buf_set_u64(st, 24, n) in
  let z2 = buf_set_u64(st, 32, 0) in
  let zp = buf_set_u64(st, 40, idp) in
  let zn = buf_set_u64(st, 48, idn) in
  let z3 = iterate(pq_drop_step, 4096, st + ((z0 + z1 + z2 + zp + zn) & 0), rbuf, wbuf) in
  buf_u64(st, 32) + (z3 & 0);

/// Write "." NUL-terminated at dst[off..].
effect(mmap) fn pq_w_dot(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 46) in
  let z1 = buf_set_byte(dst, off + 1, 0) in
  off + 1 + ((z0 + z1) & 0);

/// Write "-" NUL-terminated at dst[off..].
effect(mmap) fn pq_w_dash(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 45) in
  let z1 = buf_set_byte(dst, off + 1, 0) in
  off + 1 + ((z0 + z1) & 0);

/// Write ".gs-cache" NUL-terminated at dst[off..].
effect(mmap) fn pq_w_cache(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 46) in
  let z1 = buf_set_byte(dst, off + 1, 103) in
  let z2 = buf_set_byte(dst, off + 2, 115) in
  let z3 = buf_set_byte(dst, off + 3, 45) in
  let z4 = buf_set_byte(dst, off + 4, 99) in
  let z5 = buf_set_byte(dst, off + 5, 97) in
  let z6 = buf_set_byte(dst, off + 6, 99) in
  let z7 = buf_set_byte(dst, off + 7, 104) in
  let z8 = buf_set_byte(dst, off + 8, 101) in
  let z9 = buf_set_byte(dst, off + 9, 0) in
  off + 9 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0);

/// Write ".gs-cache/atlas-queue" NUL-terminated at dst[off..].
effect(mmap) fn pq_w_qdir(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 46) in
  let z1 = buf_set_byte(dst, off + 1, 103) in
  let z2 = buf_set_byte(dst, off + 2, 115) in
  let z3 = buf_set_byte(dst, off + 3, 45) in
  let z4 = buf_set_byte(dst, off + 4, 99) in
  let z5 = buf_set_byte(dst, off + 5, 97) in
  let z6 = buf_set_byte(dst, off + 6, 99) in
  let z7 = buf_set_byte(dst, off + 7, 104) in
  let z8 = buf_set_byte(dst, off + 8, 101) in
  let z9 = buf_set_byte(dst, off + 9, 47) in
  let z10 = buf_set_byte(dst, off + 10, 97) in
  let z11 = buf_set_byte(dst, off + 11, 116) in
  let z12 = buf_set_byte(dst, off + 12, 108) in
  let z13 = buf_set_byte(dst, off + 13, 97) in
  let z14 = buf_set_byte(dst, off + 14, 115) in
  let z15 = buf_set_byte(dst, off + 15, 45) in
  let z16 = buf_set_byte(dst, off + 16, 113) in
  let z17 = buf_set_byte(dst, off + 17, 117) in
  let z18 = buf_set_byte(dst, off + 18, 101) in
  let z19 = buf_set_byte(dst, off + 19, 117) in
  let z20 = buf_set_byte(dst, off + 20, 101) in
  let z21 = buf_set_byte(dst, off + 21, 0) in
  off + 21 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21) & 0);

/// Write ".gs-cache/atlas-queue/queue.tsv" NUL-terminated at dst[off..].
effect(mmap) fn pq_w_qfile(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 46) in
  let z1 = buf_set_byte(dst, off + 1, 103) in
  let z2 = buf_set_byte(dst, off + 2, 115) in
  let z3 = buf_set_byte(dst, off + 3, 45) in
  let z4 = buf_set_byte(dst, off + 4, 99) in
  let z5 = buf_set_byte(dst, off + 5, 97) in
  let z6 = buf_set_byte(dst, off + 6, 99) in
  let z7 = buf_set_byte(dst, off + 7, 104) in
  let z8 = buf_set_byte(dst, off + 8, 101) in
  let z9 = buf_set_byte(dst, off + 9, 47) in
  let z10 = buf_set_byte(dst, off + 10, 97) in
  let z11 = buf_set_byte(dst, off + 11, 116) in
  let z12 = buf_set_byte(dst, off + 12, 108) in
  let z13 = buf_set_byte(dst, off + 13, 97) in
  let z14 = buf_set_byte(dst, off + 14, 115) in
  let z15 = buf_set_byte(dst, off + 15, 45) in
  let z16 = buf_set_byte(dst, off + 16, 113) in
  let z17 = buf_set_byte(dst, off + 17, 117) in
  let z18 = buf_set_byte(dst, off + 18, 101) in
  let z19 = buf_set_byte(dst, off + 19, 117) in
  let z20 = buf_set_byte(dst, off + 20, 101) in
  let z21 = buf_set_byte(dst, off + 21, 47) in
  let z22 = buf_set_byte(dst, off + 22, 113) in
  let z23 = buf_set_byte(dst, off + 23, 117) in
  let z24 = buf_set_byte(dst, off + 24, 101) in
  let z25 = buf_set_byte(dst, off + 25, 117) in
  let z26 = buf_set_byte(dst, off + 26, 101) in
  let z27 = buf_set_byte(dst, off + 27, 46) in
  let z28 = buf_set_byte(dst, off + 28, 116) in
  let z29 = buf_set_byte(dst, off + 29, 115) in
  let z30 = buf_set_byte(dst, off + 30, 118) in
  let z31 = buf_set_byte(dst, off + 31, 0) in
  off + 31 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31) & 0);

/// Write ".gs-cache/atlas-queue/queue.tsv.tmp" NUL-terminated at dst[off..].
effect(mmap) fn pq_w_qtmp(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 46) in
  let z1 = buf_set_byte(dst, off + 1, 103) in
  let z2 = buf_set_byte(dst, off + 2, 115) in
  let z3 = buf_set_byte(dst, off + 3, 45) in
  let z4 = buf_set_byte(dst, off + 4, 99) in
  let z5 = buf_set_byte(dst, off + 5, 97) in
  let z6 = buf_set_byte(dst, off + 6, 99) in
  let z7 = buf_set_byte(dst, off + 7, 104) in
  let z8 = buf_set_byte(dst, off + 8, 101) in
  let z9 = buf_set_byte(dst, off + 9, 47) in
  let z10 = buf_set_byte(dst, off + 10, 97) in
  let z11 = buf_set_byte(dst, off + 11, 116) in
  let z12 = buf_set_byte(dst, off + 12, 108) in
  let z13 = buf_set_byte(dst, off + 13, 97) in
  let z14 = buf_set_byte(dst, off + 14, 115) in
  let z15 = buf_set_byte(dst, off + 15, 45) in
  let z16 = buf_set_byte(dst, off + 16, 113) in
  let z17 = buf_set_byte(dst, off + 17, 117) in
  let z18 = buf_set_byte(dst, off + 18, 101) in
  let z19 = buf_set_byte(dst, off + 19, 117) in
  let z20 = buf_set_byte(dst, off + 20, 101) in
  let z21 = buf_set_byte(dst, off + 21, 47) in
  let z22 = buf_set_byte(dst, off + 22, 113) in
  let z23 = buf_set_byte(dst, off + 23, 117) in
  let z24 = buf_set_byte(dst, off + 24, 101) in
  let z25 = buf_set_byte(dst, off + 25, 117) in
  let z26 = buf_set_byte(dst, off + 26, 101) in
  let z27 = buf_set_byte(dst, off + 27, 46) in
  let z28 = buf_set_byte(dst, off + 28, 116) in
  let z29 = buf_set_byte(dst, off + 29, 115) in
  let z30 = buf_set_byte(dst, off + 30, 118) in
  let z31 = buf_set_byte(dst, off + 31, 46) in
  let z32 = buf_set_byte(dst, off + 32, 116) in
  let z33 = buf_set_byte(dst, off + 33, 109) in
  let z34 = buf_set_byte(dst, off + 34, 112) in
  let z35 = buf_set_byte(dst, off + 35, 0) in
  off + 35 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35) & 0);

/// Write ".gs-cache/atlas-queue/leases.tsv" NUL-terminated at dst[off..].
effect(mmap) fn pq_w_lfile(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 46) in
  let z1 = buf_set_byte(dst, off + 1, 103) in
  let z2 = buf_set_byte(dst, off + 2, 115) in
  let z3 = buf_set_byte(dst, off + 3, 45) in
  let z4 = buf_set_byte(dst, off + 4, 99) in
  let z5 = buf_set_byte(dst, off + 5, 97) in
  let z6 = buf_set_byte(dst, off + 6, 99) in
  let z7 = buf_set_byte(dst, off + 7, 104) in
  let z8 = buf_set_byte(dst, off + 8, 101) in
  let z9 = buf_set_byte(dst, off + 9, 47) in
  let z10 = buf_set_byte(dst, off + 10, 97) in
  let z11 = buf_set_byte(dst, off + 11, 116) in
  let z12 = buf_set_byte(dst, off + 12, 108) in
  let z13 = buf_set_byte(dst, off + 13, 97) in
  let z14 = buf_set_byte(dst, off + 14, 115) in
  let z15 = buf_set_byte(dst, off + 15, 45) in
  let z16 = buf_set_byte(dst, off + 16, 113) in
  let z17 = buf_set_byte(dst, off + 17, 117) in
  let z18 = buf_set_byte(dst, off + 18, 101) in
  let z19 = buf_set_byte(dst, off + 19, 117) in
  let z20 = buf_set_byte(dst, off + 20, 101) in
  let z21 = buf_set_byte(dst, off + 21, 47) in
  let z22 = buf_set_byte(dst, off + 22, 108) in
  let z23 = buf_set_byte(dst, off + 23, 101) in
  let z24 = buf_set_byte(dst, off + 24, 97) in
  let z25 = buf_set_byte(dst, off + 25, 115) in
  let z26 = buf_set_byte(dst, off + 26, 101) in
  let z27 = buf_set_byte(dst, off + 27, 115) in
  let z28 = buf_set_byte(dst, off + 28, 46) in
  let z29 = buf_set_byte(dst, off + 29, 116) in
  let z30 = buf_set_byte(dst, off + 30, 115) in
  let z31 = buf_set_byte(dst, off + 31, 118) in
  let z32 = buf_set_byte(dst, off + 32, 0) in
  off + 32 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32) & 0);

/// Write ".gs-cache/atlas-queue/leases.tsv.tmp" NUL-terminated at dst[off..].
effect(mmap) fn pq_w_ltmp(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 46) in
  let z1 = buf_set_byte(dst, off + 1, 103) in
  let z2 = buf_set_byte(dst, off + 2, 115) in
  let z3 = buf_set_byte(dst, off + 3, 45) in
  let z4 = buf_set_byte(dst, off + 4, 99) in
  let z5 = buf_set_byte(dst, off + 5, 97) in
  let z6 = buf_set_byte(dst, off + 6, 99) in
  let z7 = buf_set_byte(dst, off + 7, 104) in
  let z8 = buf_set_byte(dst, off + 8, 101) in
  let z9 = buf_set_byte(dst, off + 9, 47) in
  let z10 = buf_set_byte(dst, off + 10, 97) in
  let z11 = buf_set_byte(dst, off + 11, 116) in
  let z12 = buf_set_byte(dst, off + 12, 108) in
  let z13 = buf_set_byte(dst, off + 13, 97) in
  let z14 = buf_set_byte(dst, off + 14, 115) in
  let z15 = buf_set_byte(dst, off + 15, 45) in
  let z16 = buf_set_byte(dst, off + 16, 113) in
  let z17 = buf_set_byte(dst, off + 17, 117) in
  let z18 = buf_set_byte(dst, off + 18, 101) in
  let z19 = buf_set_byte(dst, off + 19, 117) in
  let z20 = buf_set_byte(dst, off + 20, 101) in
  let z21 = buf_set_byte(dst, off + 21, 47) in
  let z22 = buf_set_byte(dst, off + 22, 108) in
  let z23 = buf_set_byte(dst, off + 23, 101) in
  let z24 = buf_set_byte(dst, off + 24, 97) in
  let z25 = buf_set_byte(dst, off + 25, 115) in
  let z26 = buf_set_byte(dst, off + 26, 101) in
  let z27 = buf_set_byte(dst, off + 27, 115) in
  let z28 = buf_set_byte(dst, off + 28, 46) in
  let z29 = buf_set_byte(dst, off + 29, 116) in
  let z30 = buf_set_byte(dst, off + 30, 115) in
  let z31 = buf_set_byte(dst, off + 31, 118) in
  let z32 = buf_set_byte(dst, off + 32, 46) in
  let z33 = buf_set_byte(dst, off + 33, 116) in
  let z34 = buf_set_byte(dst, off + 34, 109) in
  let z35 = buf_set_byte(dst, off + 35, 112) in
  let z36 = buf_set_byte(dst, off + 36, 0) in
  off + 36 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36) & 0);

/// Write "atlas-roadmap.tsv" NUL-terminated at dst[off..].
effect(mmap) fn pq_w_rmd(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 97) in
  let z1 = buf_set_byte(dst, off + 1, 116) in
  let z2 = buf_set_byte(dst, off + 2, 108) in
  let z3 = buf_set_byte(dst, off + 3, 97) in
  let z4 = buf_set_byte(dst, off + 4, 115) in
  let z5 = buf_set_byte(dst, off + 5, 45) in
  let z6 = buf_set_byte(dst, off + 6, 114) in
  let z7 = buf_set_byte(dst, off + 7, 111) in
  let z8 = buf_set_byte(dst, off + 8, 97) in
  let z9 = buf_set_byte(dst, off + 9, 100) in
  let z10 = buf_set_byte(dst, off + 10, 109) in
  let z11 = buf_set_byte(dst, off + 11, 97) in
  let z12 = buf_set_byte(dst, off + 12, 112) in
  let z13 = buf_set_byte(dst, off + 13, 46) in
  let z14 = buf_set_byte(dst, off + 14, 116) in
  let z15 = buf_set_byte(dst, off + 15, 115) in
  let z16 = buf_set_byte(dst, off + 16, 118) in
  let z17 = buf_set_byte(dst, off + 17, 0) in
  off + 17 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17) & 0);

/// Write "atlas-roadmap.tsv.tmp" NUL-terminated at dst[off..].
effect(mmap) fn pq_w_rmd_tmp(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 97) in
  let z1 = buf_set_byte(dst, off + 1, 116) in
  let z2 = buf_set_byte(dst, off + 2, 108) in
  let z3 = buf_set_byte(dst, off + 3, 97) in
  let z4 = buf_set_byte(dst, off + 4, 115) in
  let z5 = buf_set_byte(dst, off + 5, 45) in
  let z6 = buf_set_byte(dst, off + 6, 114) in
  let z7 = buf_set_byte(dst, off + 7, 111) in
  let z8 = buf_set_byte(dst, off + 8, 97) in
  let z9 = buf_set_byte(dst, off + 9, 100) in
  let z10 = buf_set_byte(dst, off + 10, 109) in
  let z11 = buf_set_byte(dst, off + 11, 97) in
  let z12 = buf_set_byte(dst, off + 12, 112) in
  let z13 = buf_set_byte(dst, off + 13, 46) in
  let z14 = buf_set_byte(dst, off + 14, 116) in
  let z15 = buf_set_byte(dst, off + 15, 115) in
  let z16 = buf_set_byte(dst, off + 16, 118) in
  let z17 = buf_set_byte(dst, off + 17, 46) in
  let z18 = buf_set_byte(dst, off + 18, 116) in
  let z19 = buf_set_byte(dst, off + 19, 109) in
  let z20 = buf_set_byte(dst, off + 20, 112) in
  let z21 = buf_set_byte(dst, off + 21, 0) in
  off + 21 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21) & 0);

/// Write "QUEUED" at dst[off..].
effect(mmap) fn pq_w_queued(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 81) in
  let z1 = buf_set_byte(dst, off + 1, 85) in
  let z2 = buf_set_byte(dst, off + 2, 69) in
  let z3 = buf_set_byte(dst, off + 3, 85) in
  let z4 = buf_set_byte(dst, off + 4, 69) in
  let z5 = buf_set_byte(dst, off + 5, 68) in
  off + 6 + ((z0 + z1 + z2 + z3 + z4 + z5) & 0);

/// Write "900" NUL-terminated at dst[off..].
effect(mmap) fn pq_w_ttl900(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 57) in
  let z1 = buf_set_byte(dst, off + 1, 48) in
  let z2 = buf_set_byte(dst, off + 2, 48) in
  let z3 = buf_set_byte(dst, off + 3, 0) in
  off + 3 + ((z0 + z1 + z2 + z3) & 0);

/// Write empty atlas-roadmap.tsv schema header at dst[off..].
effect(mmap) fn pq_w_rmd_hdr(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 35) in
  let z1 = buf_set_byte(dst, off + 1, 32) in
  let z2 = buf_set_byte(dst, off + 2, 105) in
  let z3 = buf_set_byte(dst, off + 3, 100) in
  let z4 = buf_set_byte(dst, off + 4, 9) in
  let z5 = buf_set_byte(dst, off + 5, 115) in
  let z6 = buf_set_byte(dst, off + 6, 116) in
  let z7 = buf_set_byte(dst, off + 7, 97) in
  let z8 = buf_set_byte(dst, off + 8, 116) in
  let z9 = buf_set_byte(dst, off + 9, 117) in
  let z10 = buf_set_byte(dst, off + 10, 115) in
  let z11 = buf_set_byte(dst, off + 11, 9) in
  let z12 = buf_set_byte(dst, off + 12, 116) in
  let z13 = buf_set_byte(dst, off + 13, 97) in
  let z14 = buf_set_byte(dst, off + 14, 114) in
  let z15 = buf_set_byte(dst, off + 15, 103) in
  let z16 = buf_set_byte(dst, off + 16, 101) in
  let z17 = buf_set_byte(dst, off + 17, 116) in
  let z18 = buf_set_byte(dst, off + 18, 95) in
  let z19 = buf_set_byte(dst, off + 19, 112) in
  let z20 = buf_set_byte(dst, off + 20, 97) in
  let z21 = buf_set_byte(dst, off + 21, 116) in
  let z22 = buf_set_byte(dst, off + 22, 104) in
  let z23 = buf_set_byte(dst, off + 23, 9) in
  let z24 = buf_set_byte(dst, off + 24, 103) in
  let z25 = buf_set_byte(dst, off + 25, 97) in
  let z26 = buf_set_byte(dst, off + 26, 116) in
  let z27 = buf_set_byte(dst, off + 27, 101) in
  let z28 = buf_set_byte(dst, off + 28, 9) in
  let z29 = buf_set_byte(dst, off + 29, 116) in
  let z30 = buf_set_byte(dst, off + 30, 105) in
  let z31 = buf_set_byte(dst, off + 31, 116) in
  let z32 = buf_set_byte(dst, off + 32, 108) in
  let z33 = buf_set_byte(dst, off + 33, 101) in
  let z34 = buf_set_byte(dst, off + 34, 9) in
  let z35 = buf_set_byte(dst, off + 35, 109) in
  let z36 = buf_set_byte(dst, off + 36, 101) in
  let z37 = buf_set_byte(dst, off + 37, 116) in
  let z38 = buf_set_byte(dst, off + 38, 114) in
  let z39 = buf_set_byte(dst, off + 39, 105) in
  let z40 = buf_set_byte(dst, off + 40, 99) in
  let z41 = buf_set_byte(dst, off + 41, 95) in
  let z42 = buf_set_byte(dst, off + 42, 116) in
  let z43 = buf_set_byte(dst, off + 43, 97) in
  let z44 = buf_set_byte(dst, off + 44, 114) in
  let z45 = buf_set_byte(dst, off + 45, 103) in
  let z46 = buf_set_byte(dst, off + 46, 101) in
  let z47 = buf_set_byte(dst, off + 47, 116) in
  let z48 = buf_set_byte(dst, off + 48, 9) in
  let z49 = buf_set_byte(dst, off + 49, 101) in
  let z50 = buf_set_byte(dst, off + 50, 118) in
  let z51 = buf_set_byte(dst, off + 51, 105) in
  let z52 = buf_set_byte(dst, off + 52, 100) in
  let z53 = buf_set_byte(dst, off + 53, 101) in
  let z54 = buf_set_byte(dst, off + 54, 110) in
  let z55 = buf_set_byte(dst, off + 55, 99) in
  let z56 = buf_set_byte(dst, off + 56, 101) in
  let z57 = buf_set_byte(dst, off + 57, 95) in
  let z58 = buf_set_byte(dst, off + 58, 115) in
  let z59 = buf_set_byte(dst, off + 59, 104) in
  let z60 = buf_set_byte(dst, off + 60, 97) in
  let z61 = buf_set_byte(dst, off + 61, 9) in
  let z62 = buf_set_byte(dst, off + 62, 118) in
  let z63 = buf_set_byte(dst, off + 63, 101) in
  let z64 = buf_set_byte(dst, off + 64, 114) in
  let z65 = buf_set_byte(dst, off + 65, 105) in
  let z66 = buf_set_byte(dst, off + 66, 102) in
  let z67 = buf_set_byte(dst, off + 67, 121) in
  let z68 = buf_set_byte(dst, off + 68, 95) in
  let z69 = buf_set_byte(dst, off + 69, 114) in
  let z70 = buf_set_byte(dst, off + 70, 101) in
  let z71 = buf_set_byte(dst, off + 71, 102) in
  let z72 = buf_set_byte(dst, off + 72, 9) in
  let z73 = buf_set_byte(dst, off + 73, 100) in
  let z74 = buf_set_byte(dst, off + 74, 101) in
  let z75 = buf_set_byte(dst, off + 75, 112) in
  let z76 = buf_set_byte(dst, off + 76, 101) in
  let z77 = buf_set_byte(dst, off + 77, 110) in
  let z78 = buf_set_byte(dst, off + 78, 100) in
  let z79 = buf_set_byte(dst, off + 79, 115) in
  let z80 = buf_set_byte(dst, off + 80, 95) in
  let z81 = buf_set_byte(dst, off + 81, 111) in
  let z82 = buf_set_byte(dst, off + 82, 110) in
  let z83 = buf_set_byte(dst, off + 83, 9) in
  let z84 = buf_set_byte(dst, off + 84, 111) in
  let z85 = buf_set_byte(dst, off + 85, 119) in
  let z86 = buf_set_byte(dst, off + 86, 110) in
  let z87 = buf_set_byte(dst, off + 87, 101) in
  let z88 = buf_set_byte(dst, off + 88, 114) in
  let z89 = buf_set_byte(dst, off + 89, 95) in
  let z90 = buf_set_byte(dst, off + 90, 108) in
  let z91 = buf_set_byte(dst, off + 91, 111) in
  let z92 = buf_set_byte(dst, off + 92, 99) in
  let z93 = buf_set_byte(dst, off + 93, 107) in
  let z94 = buf_set_byte(dst, off + 94, 10) in
  off + 95 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43 + z44 + z45 + z46 + z47 + z48 + z49 + z50 + z51 + z52 + z53 + z54 + z55 + z56 + z57 + z58 + z59 + z60 + z61 + z62 + z63 + z64 + z65 + z66 + z67 + z68 + z69 + z70 + z71 + z72 + z73 + z74 + z75 + z76 + z77 + z78 + z79 + z80 + z81 + z82 + z83 + z84 + z85 + z86 + z87 + z88 + z89 + z90 + z91 + z92 + z93 + z94) & 0);

/// Write empty queue.tsv schema header at dst[off..].
effect(mmap) fn pq_w_q_hdr(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 35) in
  let z1 = buf_set_byte(dst, off + 1, 32) in
  let z2 = buf_set_byte(dst, off + 2, 105) in
  let z3 = buf_set_byte(dst, off + 3, 100) in
  let z4 = buf_set_byte(dst, off + 4, 9) in
  let z5 = buf_set_byte(dst, off + 5, 115) in
  let z6 = buf_set_byte(dst, off + 6, 116) in
  let z7 = buf_set_byte(dst, off + 7, 97) in
  let z8 = buf_set_byte(dst, off + 8, 116) in
  let z9 = buf_set_byte(dst, off + 9, 117) in
  let z10 = buf_set_byte(dst, off + 10, 115) in
  let z11 = buf_set_byte(dst, off + 11, 9) in
  let z12 = buf_set_byte(dst, off + 12, 116) in
  let z13 = buf_set_byte(dst, off + 13, 97) in
  let z14 = buf_set_byte(dst, off + 14, 114) in
  let z15 = buf_set_byte(dst, off + 15, 103) in
  let z16 = buf_set_byte(dst, off + 16, 101) in
  let z17 = buf_set_byte(dst, off + 17, 116) in
  let z18 = buf_set_byte(dst, off + 18, 95) in
  let z19 = buf_set_byte(dst, off + 19, 112) in
  let z20 = buf_set_byte(dst, off + 20, 97) in
  let z21 = buf_set_byte(dst, off + 21, 116) in
  let z22 = buf_set_byte(dst, off + 22, 104) in
  let z23 = buf_set_byte(dst, off + 23, 9) in
  let z24 = buf_set_byte(dst, off + 24, 116) in
  let z25 = buf_set_byte(dst, off + 25, 105) in
  let z26 = buf_set_byte(dst, off + 26, 116) in
  let z27 = buf_set_byte(dst, off + 27, 108) in
  let z28 = buf_set_byte(dst, off + 28, 101) in
  let z29 = buf_set_byte(dst, off + 29, 10) in
  off + 30 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29) & 0);

/// Write empty leases.tsv schema header at dst[off..].
effect(mmap) fn pq_w_l_hdr(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 35) in
  let z1 = buf_set_byte(dst, off + 1, 32) in
  let z2 = buf_set_byte(dst, off + 2, 105) in
  let z3 = buf_set_byte(dst, off + 3, 100) in
  let z4 = buf_set_byte(dst, off + 4, 9) in
  let z5 = buf_set_byte(dst, off + 5, 104) in
  let z6 = buf_set_byte(dst, off + 6, 111) in
  let z7 = buf_set_byte(dst, off + 7, 108) in
  let z8 = buf_set_byte(dst, off + 8, 100) in
  let z9 = buf_set_byte(dst, off + 9, 101) in
  let z10 = buf_set_byte(dst, off + 10, 114) in
  let z11 = buf_set_byte(dst, off + 11, 9) in
  let z12 = buf_set_byte(dst, off + 12, 116) in
  let z13 = buf_set_byte(dst, off + 13, 116) in
  let z14 = buf_set_byte(dst, off + 14, 108) in
  let z15 = buf_set_byte(dst, off + 15, 95) in
  let z16 = buf_set_byte(dst, off + 16, 115) in
  let z17 = buf_set_byte(dst, off + 17, 10) in
  off + 18 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17) & 0);

/// Write "STATUS=OK ROADMAP_ROWS=" at dst[off..].
effect(mmap) fn pq_w_st_hdr(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 83) in
  let z1 = buf_set_byte(dst, off + 1, 84) in
  let z2 = buf_set_byte(dst, off + 2, 65) in
  let z3 = buf_set_byte(dst, off + 3, 84) in
  let z4 = buf_set_byte(dst, off + 4, 85) in
  let z5 = buf_set_byte(dst, off + 5, 83) in
  let z6 = buf_set_byte(dst, off + 6, 61) in
  let z7 = buf_set_byte(dst, off + 7, 79) in
  let z8 = buf_set_byte(dst, off + 8, 75) in
  let z9 = buf_set_byte(dst, off + 9, 32) in
  let z10 = buf_set_byte(dst, off + 10, 82) in
  let z11 = buf_set_byte(dst, off + 11, 79) in
  let z12 = buf_set_byte(dst, off + 12, 65) in
  let z13 = buf_set_byte(dst, off + 13, 68) in
  let z14 = buf_set_byte(dst, off + 14, 77) in
  let z15 = buf_set_byte(dst, off + 15, 65) in
  let z16 = buf_set_byte(dst, off + 16, 80) in
  let z17 = buf_set_byte(dst, off + 17, 95) in
  let z18 = buf_set_byte(dst, off + 18, 82) in
  let z19 = buf_set_byte(dst, off + 19, 79) in
  let z20 = buf_set_byte(dst, off + 20, 87) in
  let z21 = buf_set_byte(dst, off + 21, 83) in
  let z22 = buf_set_byte(dst, off + 22, 61) in
  off + 23 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22) & 0);

/// Write "STATUS=OK ID=" at dst[off..].
effect(mmap) fn pq_w_st_id(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 83) in
  let z1 = buf_set_byte(dst, off + 1, 84) in
  let z2 = buf_set_byte(dst, off + 2, 65) in
  let z3 = buf_set_byte(dst, off + 3, 84) in
  let z4 = buf_set_byte(dst, off + 4, 85) in
  let z5 = buf_set_byte(dst, off + 5, 83) in
  let z6 = buf_set_byte(dst, off + 6, 61) in
  let z7 = buf_set_byte(dst, off + 7, 79) in
  let z8 = buf_set_byte(dst, off + 8, 75) in
  let z9 = buf_set_byte(dst, off + 9, 32) in
  let z10 = buf_set_byte(dst, off + 10, 73) in
  let z11 = buf_set_byte(dst, off + 11, 68) in
  let z12 = buf_set_byte(dst, off + 12, 61) in
  off + 13 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0);

/// Write " QUEUE_ROWS=" at dst[off..].
effect(mmap) fn pq_w_qrows(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 32) in
  let z1 = buf_set_byte(dst, off + 1, 81) in
  let z2 = buf_set_byte(dst, off + 2, 85) in
  let z3 = buf_set_byte(dst, off + 3, 69) in
  let z4 = buf_set_byte(dst, off + 4, 85) in
  let z5 = buf_set_byte(dst, off + 5, 69) in
  let z6 = buf_set_byte(dst, off + 6, 95) in
  let z7 = buf_set_byte(dst, off + 7, 82) in
  let z8 = buf_set_byte(dst, off + 8, 79) in
  let z9 = buf_set_byte(dst, off + 9, 87) in
  let z10 = buf_set_byte(dst, off + 10, 83) in
  let z11 = buf_set_byte(dst, off + 11, 61) in
  off + 12 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0);

/// Write " QUEUED=" at dst[off..].
effect(mmap) fn pq_w_queued_kv(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 32) in
  let z1 = buf_set_byte(dst, off + 1, 81) in
  let z2 = buf_set_byte(dst, off + 2, 85) in
  let z3 = buf_set_byte(dst, off + 3, 69) in
  let z4 = buf_set_byte(dst, off + 4, 85) in
  let z5 = buf_set_byte(dst, off + 5, 69) in
  let z6 = buf_set_byte(dst, off + 6, 68) in
  let z7 = buf_set_byte(dst, off + 7, 61) in
  off + 8 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0);

/// Write " LEASED=" at dst[off..].
effect(mmap) fn pq_w_leased_kv(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 32) in
  let z1 = buf_set_byte(dst, off + 1, 76) in
  let z2 = buf_set_byte(dst, off + 2, 69) in
  let z3 = buf_set_byte(dst, off + 3, 65) in
  let z4 = buf_set_byte(dst, off + 4, 83) in
  let z5 = buf_set_byte(dst, off + 5, 69) in
  let z6 = buf_set_byte(dst, off + 6, 68) in
  let z7 = buf_set_byte(dst, off + 7, 61) in
  off + 8 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0);

/// Write "--dir" NUL-terminated at dst[off..].
effect(mmap) fn pq_w_flag_dir(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 45) in
  let z1 = buf_set_byte(dst, off + 1, 45) in
  let z2 = buf_set_byte(dst, off + 2, 100) in
  let z3 = buf_set_byte(dst, off + 3, 105) in
  let z4 = buf_set_byte(dst, off + 4, 114) in
  let z5 = buf_set_byte(dst, off + 5, 0) in
  off + 5 + ((z0 + z1 + z2 + z3 + z4 + z5) & 0);

/// Write "init" NUL-terminated at dst[off..].
effect(mmap) fn pq_w_cmd_init(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 105) in
  let z1 = buf_set_byte(dst, off + 1, 110) in
  let z2 = buf_set_byte(dst, off + 2, 105) in
  let z3 = buf_set_byte(dst, off + 3, 116) in
  let z4 = buf_set_byte(dst, off + 4, 0) in
  off + 4 + ((z0 + z1 + z2 + z3 + z4) & 0);

/// Write "enqueue" NUL-terminated at dst[off..].
effect(mmap) fn pq_w_cmd_enq(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 101) in
  let z1 = buf_set_byte(dst, off + 1, 110) in
  let z2 = buf_set_byte(dst, off + 2, 113) in
  let z3 = buf_set_byte(dst, off + 3, 117) in
  let z4 = buf_set_byte(dst, off + 4, 101) in
  let z5 = buf_set_byte(dst, off + 5, 117) in
  let z6 = buf_set_byte(dst, off + 6, 101) in
  let z7 = buf_set_byte(dst, off + 7, 0) in
  off + 7 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0);

/// Write "claim" NUL-terminated at dst[off..].
effect(mmap) fn pq_w_cmd_clm(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 99) in
  let z1 = buf_set_byte(dst, off + 1, 108) in
  let z2 = buf_set_byte(dst, off + 2, 97) in
  let z3 = buf_set_byte(dst, off + 3, 105) in
  let z4 = buf_set_byte(dst, off + 4, 109) in
  let z5 = buf_set_byte(dst, off + 5, 0) in
  off + 5 + ((z0 + z1 + z2 + z3 + z4 + z5) & 0);

/// Write "release" NUL-terminated at dst[off..].
effect(mmap) fn pq_w_cmd_rel(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 114) in
  let z1 = buf_set_byte(dst, off + 1, 101) in
  let z2 = buf_set_byte(dst, off + 2, 108) in
  let z3 = buf_set_byte(dst, off + 3, 101) in
  let z4 = buf_set_byte(dst, off + 4, 97) in
  let z5 = buf_set_byte(dst, off + 5, 115) in
  let z6 = buf_set_byte(dst, off + 6, 101) in
  let z7 = buf_set_byte(dst, off + 7, 0) in
  off + 7 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0);

/// Write "status" NUL-terminated at dst[off..].
effect(mmap) fn pq_w_cmd_st(dst:int, off:int) -> int =
  let z0 = buf_set_byte(dst, off + 0, 115) in
  let z1 = buf_set_byte(dst, off + 1, 116) in
  let z2 = buf_set_byte(dst, off + 2, 97) in
  let z3 = buf_set_byte(dst, off + 3, 116) in
  let z4 = buf_set_byte(dst, off + 4, 117) in
  let z5 = buf_set_byte(dst, off + 5, 115) in
  let z6 = buf_set_byte(dst, off + 6, 0) in
  off + 6 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0);

/// Quietly ensure queue dir and schema-only files exist before mutating.
effect(mmap, fs_ro, fs_rw, read, write, fsync, close, rename, unlinkat) fn pq_do_init_quiet(mem:int, dir:int) -> int =
  let sc = mem + 3072 in
  let p1 = mem + 512 in
  let pq = mem + 1024 in
  let pl = mem + 1536 in
  let ptmp = mem + 2048 in
  let prmd = mem + 2560 in
  let wbuf = mem + 69632 in
  let z1 = sys_mkdirat(0 - 100, dir, 448) in
  let zc1 = pq_w_cache(sc, 0) in
  let z2 = sys_mkdirat(0 - 100, pq_join(p1, dir, sc + (zc1 & 0)), 448) in
  let zc2 = pq_w_qdir(sc, 0) in
  let z3 = sys_mkdirat(0 - 100, pq_join(p1, dir, sc + (zc2 & 0)), 448) in
  let zr = pq_w_rmd(sc, 0) in
  let rmd_p = pq_join(prmd, dir, sc + (zr & 0)) in
  let zrt = pq_w_rmd_tmp(sc, 0) in
  let r0 = pq_exists(rmd_p) == 1 ? 0 :
    pq_write_atomic(rmd_p, pq_join(ptmp, dir, sc + (zrt & 0)), wbuf, pq_w_rmd_hdr(wbuf, 0)) in
  let zq = pq_w_qfile(sc, 0) in
  let q_p = pq_join(pq, dir, sc + (zq & 0)) in
  let zqt = pq_w_qtmp(sc, 0) in
  let r1 = pq_exists(q_p) == 1 ? 0 :
    pq_write_atomic(q_p, pq_join(ptmp, dir, sc + (zqt & 0)), wbuf, pq_w_q_hdr(wbuf, 0)) in
  let zl = pq_w_lfile(sc, 0) in
  let l_p = pq_join(pl, dir, sc + (zl & 0)) in
  let zlt = pq_w_ltmp(sc, 0) in
  let r2 = pq_exists(l_p) == 1 ? 0 :
    pq_write_atomic(l_p, pq_join(ptmp, dir, sc + (zlt & 0)), wbuf, pq_w_l_hdr(wbuf, 0)) in
  (r0 + r1 + r2) + ((z1 + z2 + z3) & 0);

/// Initialize empty project queue dirs and schema-only TSV files (zero internal GS tasks).
effect(mmap, fs_ro, fs_rw, read, write, fsync, close, rename, unlinkat) fn pq_do_init(mem:int, dir:int) -> int =
  let rc = pq_do_init_quiet(mem, dir) in
  rc == 0 ?
    (let w = sys_write(1, "INIT=OK ROADMAP=atlas-roadmap.tsv QUEUE=.gs-cache/atlas-queue/queue.tsv LEASES=.gs-cache/atlas-queue/leases.tsv INTERNAL_ROWS=0\n", 128) in
     0 + (w & 0)) :
    (let w = sys_write(2, "FAIL: INIT=FAIL\n", 16) in 1 + (w & 0));

/// Enqueue task id idempotently into .gs-cache/atlas-queue/queue.tsv.
effect(mmap, fs_ro, fs_rw, read, write, fsync, close, rename, unlinkat) fn pq_do_enqueue(mem:int, dir:int, aidx:int, ac:int) -> int =
  ac <= aidx + 1 ? (let w = sys_write(2, "Usage: enqueue <id> [target_path] [title]\n", 42) in 2 + (w & 0)) :
  (let rinit = pq_do_init_quiet(mem, dir) in
   let sc = mem + 3072 in
   let idp = cli_argv_ptr(aidx + 1) in
   let idn = pq_strlen(idp, 128) in
   let zd = pq_w_dash(sc, 0) in
   let tp = ac > aidx + 2 ? cli_argv_ptr(aidx + 2) : (sc + (zd & 0)) in
   let ttl = ac > aidx + 3 ? cli_argv_ptr(aidx + 3) : (sc + (zd & 0)) in
   let zq = pq_w_qfile(sc, 64) in
   let pq = pq_join(mem + 1024, dir, sc + 64 + (zq & 0)) in
   let zqt = pq_w_qtmp(sc, 128) in
   let ptmp = pq_join(mem + 2048, dir, sc + 128 + (zqt & 0)) in
   let rbuf = mem + 4096 in
   let wbuf = mem + 69632 in
   let st = mem + 135168 in
   let rn = pq_read_file(pq, rbuf, 65000) in
   pq_find_id(rbuf, rn, idp, idn, st) == 1 ?
     (let w = sys_write(1, "ENQUEUE=OK IDEMPOTENT=1\n", 24) in 0 + ((w + rinit) & 0)) :
     (let o = pq_append(wbuf, 0, rbuf, rn) in
      let o = pq_app_cstr(wbuf, o, idp) in
      let o = pq_app_ch(wbuf, o, 9) in
      let o = pq_w_queued(wbuf, o) in
      let o = pq_app_ch(wbuf, o, 9) in
      let o = pq_app_cstr(wbuf, o, tp) in
      let o = pq_app_ch(wbuf, o, 9) in
      let o = pq_app_cstr(wbuf, o, ttl) in
      let o = pq_app_ch(wbuf, o, 10) in
      let wr = pq_write_atomic(pq, ptmp, wbuf, o) in
      wr == 0 ?
        (let w = sys_write(1, "ENQUEUE=OK IDEMPOTENT=0\n", 24) in 0 + (w & 0)) :
        (let w = sys_write(2, "FAIL: ENQUEUE=FAIL\n", 19) in 1 + (w & 0))));

/// Claim a lease for task id and holder atomically; rejects conflicts, idempotent for same holder.
effect(mmap, fs_ro, fs_rw, read, write, fsync, close, rename, unlinkat) fn pq_do_claim(mem:int, dir:int, aidx:int, ac:int) -> int =
  ac <= aidx + 2 ? (let w = sys_write(2, "Usage: claim <id> <holder> [ttl_s]\n", 35) in 2 + (w & 0)) :
  (let rinit = pq_do_init_quiet(mem, dir) in
   let sc = mem + 3072 in
   let idp = cli_argv_ptr(aidx + 1) in
   let idn = pq_strlen(idp, 128) in
   let hp = cli_argv_ptr(aidx + 2) in
   let hn = pq_strlen(hp, 128) in
   let zttl = pq_w_ttl900(sc, 0) in
   let ttlp = ac > aidx + 3 ? cli_argv_ptr(aidx + 3) : (sc + (zttl & 0)) in
   let zl = pq_w_lfile(sc, 64) in
   let pl = pq_join(mem + 1536, dir, sc + 64 + (zl & 0)) in
   let zlt = pq_w_ltmp(sc, 128) in
   let ptmp = pq_join(mem + 2048, dir, sc + 128 + (zlt & 0)) in
   let rbuf = mem + 4096 in
   let wbuf = mem + 69632 in
   let st = mem + 135168 in
   let rn = pq_read_file(pl, rbuf, 65000) in
   pq_find_id(rbuf, rn, idp, idn, st) == 1 ?
     (let off = buf_u64(st, 8) in
      let eol = buf_u64(st, 16) in
      let t1 = pq_find_tab(rbuf, off, eol) in
      let t2 = pq_find_tab(rbuf, t1 + 1, eol) in
      let same = (t2 - (t1 + 1)) == hn ? pq_eq_n(rbuf + t1 + 1, hp, hn) : 0 in
      same == 1 ?
        (let w = sys_write(1, "CLAIM=OK IDEMPOTENT=1\n", 22) in 0 + ((w + rinit) & 0)) :
        (let w = sys_write(2, "FAIL: CLAIM=CONFLICT\n", 21) in 1 + (w & 0))) :
     (let o = pq_append(wbuf, 0, rbuf, rn) in
      let o = pq_app_cstr(wbuf, o, idp) in
      let o = pq_app_ch(wbuf, o, 9) in
      let o = pq_app_cstr(wbuf, o, hp) in
      let o = pq_app_ch(wbuf, o, 9) in
      let o = pq_app_cstr(wbuf, o, ttlp) in
      let o = pq_app_ch(wbuf, o, 10) in
      let wr = pq_write_atomic(pl, ptmp, wbuf, o) in
      wr == 0 ?
        (let w = sys_write(1, "CLAIM=OK IDEMPOTENT=0\n", 22) in 0 + (w & 0)) :
        (let w = sys_write(2, "FAIL: CLAIM=FAIL\n", 17) in 1 + (w & 0))));

/// Release a lease owned by holder; rejects mismatched holder, idempotent if unleased.
effect(mmap, fs_ro, fs_rw, read, write, fsync, close, rename, unlinkat) fn pq_do_release(mem:int, dir:int, aidx:int, ac:int) -> int =
  ac <= aidx + 2 ? (let w = sys_write(2, "Usage: release <id> <holder>\n", 29) in 2 + (w & 0)) :
  (let rinit = pq_do_init_quiet(mem, dir) in
   let sc = mem + 3072 in
   let idp = cli_argv_ptr(aidx + 1) in
   let idn = pq_strlen(idp, 128) in
   let hp = cli_argv_ptr(aidx + 2) in
   let hn = pq_strlen(hp, 128) in
   let zl = pq_w_lfile(sc, 64) in
   let pl = pq_join(mem + 1536, dir, sc + 64 + (zl & 0)) in
   let zlt = pq_w_ltmp(sc, 128) in
   let ptmp = pq_join(mem + 2048, dir, sc + 128 + (zlt & 0)) in
   let rbuf = mem + 4096 in
   let wbuf = mem + 69632 in
   let st = mem + 135168 in
   let rn = pq_read_file(pl, rbuf, 65000) in
   pq_find_id(rbuf, rn, idp, idn, st) == 0 ?
     (let w = sys_write(1, "RELEASE=OK IDEMPOTENT=1\n", 24) in 0 + ((w + rinit) & 0)) :
     (let off = buf_u64(st, 8) in
      let eol = buf_u64(st, 16) in
      let t1 = pq_find_tab(rbuf, off, eol) in
      let t2 = pq_find_tab(rbuf, t1 + 1, eol) in
      let same = (t2 - (t1 + 1)) == hn ? pq_eq_n(rbuf + t1 + 1, hp, hn) : 0 in
      same == 0 ?
        (let w = sys_write(2, "FAIL: RELEASE=OWNER_MISMATCH\n", 29) in 1 + (w & 0)) :
        (let nwo = pq_copy_without_id(rbuf, rn, wbuf, idp, idn, st) in
         let wr = pq_write_atomic(pl, ptmp, wbuf, nwo) in
         wr == 0 ?
           (let w = sys_write(1, "RELEASE=OK IDEMPOTENT=0\n", 24) in 0 + (w & 0)) :
           (let w = sys_write(2, "FAIL: RELEASE=FAIL\n", 19) in 1 + (w & 0)))));

/// Print global queue/roadmap/lease counts or per-task status.
effect(mmap, fs_ro, read, write, close) fn pq_do_status(mem:int, dir:int, aidx:int, ac:int) -> int =
  let sc = mem + 3072 in
  let zr = pq_w_rmd(sc, 0) in
  let prmd = pq_join(mem + 2560, dir, sc + (zr & 0)) in
  let zq = pq_w_qfile(sc, 64) in
  let pq = pq_join(mem + 1024, dir, sc + 64 + (zq & 0)) in
  let zl = pq_w_lfile(sc, 128) in
  let pl = pq_join(mem + 1536, dir, sc + 128 + (zl & 0)) in
  let rbuf = mem + 4096 in
  let out = mem + 3584 in
  let st = mem + 135168 in
  let rn = pq_read_file(prmd, rbuf, 65000) in
  let rcnt = pq_count_rows(rbuf, rn) in
  let qn = pq_read_file(pq, rbuf, 65000) in
  let qcnt = pq_count_rows(rbuf, qn) in
  let ln = pq_read_file(pl, rbuf, 65000) in
  let lcnt = pq_count_rows(rbuf, ln) in
  ac > aidx + 1 ?
    (let idp = cli_argv_ptr(aidx + 1) in
     let idn = pq_strlen(idp, 128) in
     let qn2 = pq_read_file(pq, rbuf, 65000) in
     let is_q = pq_find_id(rbuf, qn2, idp, idn, st) in
     let ln2 = pq_read_file(pl, rbuf, 65000) in
     let is_l = pq_find_id(rbuf, ln2, idp, idn, st) in
     let o = pq_w_st_id(out, 0) in
     let o = pq_app_cstr(out, o, idp) in
     let o = pq_w_queued_kv(out, o) in
     let o = pq_app_u(out, o, is_q) in
     let o = pq_w_leased_kv(out, o) in
     let o = pq_app_u(out, o, is_l) in
     let o = pq_app_ch(out, o, 10) in
     let w = sys_write(1, out, o) in
     0 + (w & 0)) :
    (let o = pq_w_st_hdr(out, 0) in
     let o = pq_app_u(out, o, rcnt) in
     let o = pq_w_qrows(out, o) in
     let o = pq_app_u(out, o, qcnt) in
     let o = pq_w_leased_kv(out, o) in
     let o = pq_app_u(out, o, lcnt) in
     let o = pq_app_ch(out, o, 10) in
     let w = sys_write(1, out, o) in
     0 + (w & 0));

/// Entry point dispatching packaged local-first Atlas queue subcommands.
effect(mmap, fs_ro, fs_rw, read, write, fsync, close, rename, unlinkat, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(1048576) in
  let sc = mem + 3072 in
  let ac = cli_argc() in
  let zf = pq_w_flag_dir(sc, 0) in
  let has_dir = (ac >= 4 && pq_streq(cli_argv_ptr(1), sc + (zf & 0)) == 1) ? 1 : 0 in
  let zdot = pq_w_dot(sc, 16) in
  let dir = has_dir == 1 ? cli_argv_ptr(2) : (sc + 16 + (zdot & 0)) in
  let aidx = has_dir == 1 ? 3 : 1 in
  let rc = ac <= aidx ?
    (let w = sys_write(2, "Usage: gs-atlas-pkg-queue [--dir <dir>] {init|enqueue|claim|release|status}\n", 76) in 2 + (w & 0)) :
    (let cmd = cli_argv_ptr(aidx) in
     let z0 = pq_w_cmd_init(sc, 32) in
     let z1 = pq_w_cmd_enq(sc, 48) in
     let z2 = pq_w_cmd_clm(sc, 64) in
     let z3 = pq_w_cmd_rel(sc, 80) in
     let z4 = pq_w_cmd_st(sc, 96) in
     pq_streq(cmd, sc + 32 + (z0 & 0)) == 1 ? pq_do_init(mem, dir) :
     pq_streq(cmd, sc + 48 + (z1 & 0)) == 1 ? pq_do_enqueue(mem, dir, aidx, ac) :
     pq_streq(cmd, sc + 64 + (z2 & 0)) == 1 ? pq_do_claim(mem, dir, aidx, ac) :
     pq_streq(cmd, sc + 80 + (z3 & 0)) == 1 ? pq_do_release(mem, dir, aidx, ac) :
     pq_streq(cmd, sc + 96 + (z4 & 0)) == 1 ? pq_do_status(mem, dir, aidx, ac) :
     (let w = sys_write(2, "Usage: gs-atlas-pkg-queue [--dir <dir>] {init|enqueue|claim|release|status}\n", 76) in 2 + (w & 0))) in
  sys_exit(rc);
