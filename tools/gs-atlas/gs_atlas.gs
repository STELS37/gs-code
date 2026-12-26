// tools/gs-atlas/gs_atlas.gs
// Pure-GS zero-libc Living Atlas CLI v2 — Self-Syncing Universal Project Atlas.
// Works in ANY GS project: scans all .gs files, extracts fn signatures, effects,
// /// doc descriptions, debt/goal tags, computes live metrics, and verifies roadmap.
// Usage:
//   gs-atlas boot             (compact <1.5K-token live Agent Boot Capsule)
//   gs-atlas sync             (live zero-libc rescan: adds new, updates edited, removes deleted)
//   gs-atlas roadmap          (live code-bound roadmap)
//   gs-atlas debt             (live computed tech debt + annotation tags)
//   gs-atlas summary          (machine-readable live snapshot)
//   gs-atlas find <substr>    (live search over functions, signatures, effects & docs)
//   gs-atlas check            (fail-closed verifier wired into .githooks/pre-commit)

/// Write single byte into mmap buffer.
effect(mmap) fn ga_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Read unsigned byte from mmap buffer.
effect(mmap) fn ga_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// Store 64-bit little-endian integer into buffer.
effect(mmap) fn ga_put64(b:int, o:int, v:int) -> int =
  let a = ga_sb(b, o, v & 255) + ga_sb(b, o + 1, (v >> 8) & 255) + ga_sb(b, o + 2, (v >> 16) & 255) + ga_sb(b, o + 3, (v >> 24) & 255) in
  let c = ga_sb(b, o + 4, (v >> 32) & 255) + ga_sb(b, o + 5, (v >> 40) & 255) + ga_sb(b, o + 6, (v >> 48) & 255) + ga_sb(b, o + 7, (v >> 56) & 255) in
  (a + c) & 0;

/// Load 64-bit little-endian integer from buffer.
effect(mmap) fn ga_get64(b:int, o:int) -> int =
  ga_ub(b, o) | (ga_ub(b, o + 1) << 8) | (ga_ub(b, o + 2) << 16) | (ga_ub(b, o + 3) << 24) |
  (ga_ub(b, o + 4) << 32) | (ga_ub(b, o + 5) << 40) | (ga_ub(b, o + 6) << 48) | (ga_ub(b, o + 7) << 56);

/// Copy byte step for iterate.
effect(mmap) fn ga_cpy_step(dst:int, i:int, src:int) -> int =
  let u = ga_sb(dst, i, ga_ub(src, i)) in dst + (u & 0);

/// Copy n bytes from src to dst.
effect(mmap) fn ga_memcpy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : (let r = iterate(ga_cpy_step, n, dst, src) in (r & 0));

/// Append n bytes from src into (buf, len_slot_addr) with cap check.
effect(mmap) fn ga_append(buf:int, len_ptr:int, cap:int, src:int, n:int) -> int =
  let cur = ga_get64(len_ptr, 0) in
  (n <= 0 || cur + n >= cap) ? 0 : (
    let u0 = ga_memcpy(buf + cur, src, n) in
    let u1 = ga_put64(len_ptr, 0, cur + n) in
    (u0 + u1) & 0
  );

/// Append single byte into (buf, len_ptr).
effect(mmap) fn ga_append_b(buf:int, len_ptr:int, cap:int, ch:int) -> int =
  let cur = ga_get64(len_ptr, 0) in
  cur + 1 >= cap ? 0 : (
    let u0 = ga_sb(buf, cur, ch) in
    let u1 = ga_put64(len_ptr, 0, cur + 1) in
    (u0 + u1) & 0
  );

/// Measure NUL-terminated string length step.
effect(mmap) fn ga_slen_step(st:int, i:int, s:int) -> int =
  let done = ga_get64(st, 8) in
  done == 1 ? st : (
    ga_ub(s, i) == 0 ? (let u = ga_put64(st, 8, 1) in st + (u & 0)) :
                       (let u = ga_put64(st, 0, ga_get64(st, 0) + 1) in st + (u & 0))
  );

/// Compute NUL-terminated string length using 16B scratch slot.
effect(mmap) fn ga_strlen(s:int, max_n:int, st:int) -> int =
  let u0 = ga_put64(st, 0, 0) in
  let u1 = ga_put64(st, 8, 0) in
  let r = iterate(ga_slen_step, max_n, st + ((u0 + u1) & 0), s) in
  ga_get64(r, 0);

/// Decimal digit extraction step.
effect(mmap) fn ga_u64_div_step(st:int, i:int, tmp:int) -> int =
  let v = ga_get64(st, 0) in
  let cnt = ga_get64(st, 8) in
  (v == 0 && cnt > 0) ? st : (
    let d = v % 10 in
    let nv = v / 10 in
    let u0 = ga_sb(tmp, cnt, 48 + d) in
    let u1 = ga_put64(st, 0, nv) in
    let u2 = ga_put64(st, 8, cnt + 1) in
    st + ((u0 + u1 + u2) & 0)
  );

/// Reverse decimal digits into destination buffer.
effect(mmap) fn ga_u64_rev_step(st:int, i:int, tmp:int) -> int =
  let cnt = ga_get64(st, 8) in
  let dst = ga_get64(st, 16) in
  let u = ga_sb(dst, i, ga_ub(tmp, (cnt - 1) - i)) in
  st + (u & 0);

/// Append non-negative integer v as decimal ASCII into (buf, len_ptr).
effect(mmap) fn ga_append_u64(buf:int, len_ptr:int, cap:int, v:int, sc:int) -> int =
  let cur = ga_get64(len_ptr, 0) in
  cur + 24 >= cap ? 0 : (
    let st = sc in
    let tmp = sc + 32 in
    let nv = v < 0 ? 0 : v in
    let u0 = ga_put64(st, 0, nv) in
    let u1 = ga_put64(st, 8, 0) in
    let r = iterate(ga_u64_div_step, 20, st + ((u0 + u1) & 0), tmp) in
    let cnt = ga_get64(r, 8) in
    let u2 = ga_put64(r, 16, buf + cur) in
    let r2 = iterate(ga_u64_rev_step, cnt, r + (u2 & 0), tmp) in
    let u3 = ga_put64(len_ptr, 0, cur + cnt) in
    (r2 + u3) & 0
  );

/// Write non-negative integer v as decimal ASCII directly to fd.
effect(mmap, fs_rw) fn ga_write_u64(fd:int, v:int, sc:int) -> int =
  let lp = sc + 64 in
  let ob = sc + 80 in
  let u0 = ga_put64(lp, 0, 0) in
  let u1 = ga_append_u64(ob, lp, 32, v, sc) in
  let n = ga_get64(lp, 0) in
  let w = sys_write(fd, ob, n) in
  (u0 + u1 + w) & 0;

/// Print already-opened fd to stdout and close it.
effect(mmap, fs_ro, fs_rw) fn ga_cat_fd(fd:int, buf:int, cap:int) -> int =
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, cap) in
    let cl = sys_close(fd) in
    n <= 0 ? (1 + (cl & 0)) : (
      let w = sys_write(1, buf, n) in
      w < 0 ? 1 : 0
    )
  );

/// Write "evolution" NUL-terminated path into p.
effect(mmap) fn ga_path_evo_dir(p:int) -> int =
  let a = ga_sb(p, 0, 101) + ga_sb(p, 1, 118) + ga_sb(p, 2, 111) + ga_sb(p, 3, 108) in
  let b = ga_sb(p, 4, 117) + ga_sb(p, 5, 116) + ga_sb(p, 6, 105) + ga_sb(p, 7, 111) + ga_sb(p, 8, 110) + ga_sb(p, 9, 0) in
  p + ((a + b) & 0);

/// Write "evolution/atlas-" prefix (16B) into p.
effect(mmap) fn ga_path_prefix(p:int) -> int =
  let a = ga_sb(p, 0, 101) + ga_sb(p, 1, 118) + ga_sb(p, 2, 111) + ga_sb(p, 3, 108) in
  let b = ga_sb(p, 4, 117) + ga_sb(p, 5, 116) + ga_sb(p, 6, 105) + ga_sb(p, 7, 111) in
  let c = ga_sb(p, 8, 110) + ga_sb(p, 9, 47) + ga_sb(p, 10, 97) + ga_sb(p, 11, 116) in
  let d = ga_sb(p, 12, 108) + ga_sb(p, 13, 97) + ga_sb(p, 14, 115) + ga_sb(p, 15, 45) in
  (a + b + c + d) & 0;

/// Build NUL-terminated path: 0=boot.txt, 1=roadmap.tsv, 2=debt.tsv, 3=summary.tsv, 4=symbols.tsv, 5=callers.tsv.
effect(mmap) fn ga_path_kind(p:int, k:int) -> int =
  let u = ga_path_prefix(p) in
  let r =
    k == 0 ? (ga_sb(p, 16, 98) + ga_sb(p, 17, 111) + ga_sb(p, 18, 111) + ga_sb(p, 19, 116) + ga_sb(p, 20, 46) + ga_sb(p, 21, 116) + ga_sb(p, 22, 120) + ga_sb(p, 23, 116) + ga_sb(p, 24, 0)) :
    k == 1 ? (ga_sb(p, 16, 114) + ga_sb(p, 17, 111) + ga_sb(p, 18, 97) + ga_sb(p, 19, 100) + ga_sb(p, 20, 109) + ga_sb(p, 21, 97) + ga_sb(p, 22, 112) + ga_sb(p, 23, 46) + ga_sb(p, 24, 116) + ga_sb(p, 25, 115) + ga_sb(p, 26, 118) + ga_sb(p, 27, 0)) :
    k == 2 ? (ga_sb(p, 16, 100) + ga_sb(p, 17, 101) + ga_sb(p, 18, 98) + ga_sb(p, 19, 116) + ga_sb(p, 20, 46) + ga_sb(p, 21, 116) + ga_sb(p, 22, 115) + ga_sb(p, 23, 118) + ga_sb(p, 24, 0)) :
    k == 3 ? (ga_sb(p, 16, 115) + ga_sb(p, 17, 117) + ga_sb(p, 18, 109) + ga_sb(p, 19, 109) + ga_sb(p, 20, 97) + ga_sb(p, 21, 114) + ga_sb(p, 22, 121) + ga_sb(p, 23, 46) + ga_sb(p, 24, 116) + ga_sb(p, 25, 115) + ga_sb(p, 26, 118) + ga_sb(p, 27, 0)) :
    k == 5 ? (ga_sb(p, 16, 99) + ga_sb(p, 17, 97) + ga_sb(p, 18, 108) + ga_sb(p, 19, 108) + ga_sb(p, 20, 101) + ga_sb(p, 21, 114) + ga_sb(p, 22, 115) + ga_sb(p, 23, 46) + ga_sb(p, 24, 116) + ga_sb(p, 25, 115) + ga_sb(p, 26, 118) + ga_sb(p, 27, 0)) :
             (ga_sb(p, 16, 115) + ga_sb(p, 17, 121) + ga_sb(p, 18, 109) + ga_sb(p, 19, 98) + ga_sb(p, 20, 111) + ga_sb(p, 21, 108) + ga_sb(p, 22, 115) + ga_sb(p, 23, 46) + ga_sb(p, 24, 116) + ga_sb(p, 25, 115) + ga_sb(p, 26, 118) + ga_sb(p, 27, 0)) in
  p + ((u + r) & 0);

/// Check whether an openat fd succeeded and close it; returns 0 if exists, 1 if missing.
effect(mmap, fs_ro, fs_rw) fn ga_fd_exists(fd:int) -> int =
  fd < 0 ? 1 : (let cl = sys_close(fd) in (cl & 0));

/// Subcommand dispatch: 0=boot, 1=roadmap, 2=debt, 3=summary, 4=find, 5=check, 6=sync, 9=unknown.
effect(mmap) fn ga_cmd_id(ac:int) -> int =
  ac < 2 ? 0 : (
    let p = cli_argv_ptr(1) in
    let c0 = ga_ub(p, 0) in
    let c1 = ga_ub(p, 1) in
    (c0 == 98 && c1 == 111) ? 0 :
    (c0 == 114 && c1 == 111) ? 1 :
    (c0 == 100 && c1 == 101) ? 2 :
    (c0 == 115 && c1 == 117) ? 3 :
    (c0 == 102 && c1 == 105) ? 4 :
    (c0 == 99 && c1 == 104) ? 5 :
    (c0 == 115 && c1 == 121) ? 6 : 9
  );

// --- Roadmap check step (reused by check and sync) ---
effect(mmap, fs_ro, fs_rw) fn ga_check_step(st:int, i:int, buf:int) -> int =
  let c = ga_ub(buf, i) in
  let lstart = ga_get64(st, 40) in
  let is_c = lstart == 1 ? ((c == 35 || c == 10) ? 1 : 0) : ga_get64(st, 24) in
  let col = lstart == 1 ? 0 : ga_get64(st, 8) in
  let tlen = lstart == 1 ? 0 : ga_get64(st, 16) in
  let tbuf = ga_get64(st, 48) in
  let dangling = ga_get64(st, 32) in
  let dcnt = ga_get64(st, 56) in
  let ocnt = ga_get64(st, 64) in
  let st_c0 = lstart == 1 ? 0 : ga_get64(st, 72) in
  let n_stc0 = (is_c == 0 && col == 1 && st_c0 == 0 && c != 9 && c != 10) ? c : st_c0 in
  let u_cap = (is_c == 0 && col == 2 && c != 9 && c != 10 && tlen < 240) ? ga_sb(tbuf, tlen, c) : 0 in
  let ntlen = (is_c == 0 && col == 2 && c != 9 && c != 10 && tlen < 240) ? (tlen + 1) : tlen in
  let do_chk = (is_c == 0 && col == 2 && (c == 9 || c == 10) && ntlen > 0) ? 1 : 0 in
  let u_nul = do_chk == 1 ? ga_sb(tbuf, ntlen, 0) : 0 in
  let fd = do_chk == 1 ? sys_openat(0 - 100, tbuf, 0, 0) : 0 in
  let bad = (do_chk == 1 && fd < 0) ? 1 : 0 in
  let u_cl = (do_chk == 1 && fd >= 0) ? sys_close(fd) : 0 in
  let u_err = bad == 1 ? (
    let e0 = sys_write(2, "E_ATLAS_DANGLING_REF ", 21) in
    let e1 = sys_write(2, tbuf, ntlen) in
    let e2 = sys_write(2, "\n", 1) in
    (e0 + e1 + e2) & 0
  ) : 0 in
  let nl = c == 10 ? 1 : 0 in
  let add_done = (nl == 1 && is_c == 0 && n_stc0 == 68) ? 1 : 0 in
  let add_open = (nl == 1 && is_c == 0 && n_stc0 != 68 && n_stc0 != 0) ? 1 : 0 in
  let u0 = ga_put64(st, 8, nl == 1 ? 0 : (c == 9 ? (col + 1) : col)) in
  let u1 = ga_put64(st, 16, nl == 1 ? 0 : ntlen) in
  let u2 = ga_put64(st, 24, is_c) in
  let u3 = ga_put64(st, 32, dangling + bad) in
  let u4 = ga_put64(st, 40, nl) in
  let u5 = ga_put64(st, 56, dcnt + add_done) in
  let u6 = ga_put64(st, 64, ocnt + add_open) in
  let u7 = ga_put64(st, 72, nl == 1 ? 0 : n_stc0) in
  st + ((u_cap + u_nul + u_cl + u_err + u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7) & 0);

/// Verify all atlas files exist and every roadmap target path resolves on disk.
effect(mmap, fs_ro, fs_rw) fn ga_do_check(mem:int, buf:int) -> int =
  let p = mem + 2048 in
  let e0 = ga_fd_exists(sys_openat(0 - 100, ga_path_kind(p, 0), 0, 0)) in
  let e1 = ga_fd_exists(sys_openat(0 - 100, ga_path_kind(p, 2), 0, 0)) in
  let e2 = ga_fd_exists(sys_openat(0 - 100, ga_path_kind(p, 3), 0, 0)) in
  let e3 = ga_fd_exists(sys_openat(0 - 100, ga_path_kind(p, 4), 0, 0)) in
  let fd = sys_openat(0 - 100, ga_path_kind(p, 1), 0, 0) in
  fd < 0 ? (let w = sys_write(2, "E_ATLAS_MISSING_FILE\n", 21) in 1 + (w & 0)) : (
    let n = sys_read(fd, buf, 65535) in
    let cl = sys_close(fd) in
    let miss = e0 + e1 + e2 + e3 in
    (n <= 0 || miss > 0) ? (let w = sys_write(2, "E_ATLAS_MISSING_FILE\n", 21) in 1 + ((cl + w) & 0)) : (
      let st = mem + 512 in
      let tbuf = mem + 768 in
      let u0 = ga_put64(st, 0, n) + ga_put64(st, 8, 0) + ga_put64(st, 16, 0) + ga_put64(st, 24, 0) in
      let u1 = ga_put64(st, 32, 0) + ga_put64(st, 40, 1) + ga_put64(st, 48, tbuf) + ga_put64(st, 56, 0) in
      let u2 = ga_put64(st, 64, 0) + ga_put64(st, 72, 0) in
      let sr = iterate(ga_check_step, n, st + ((u0 + u1 + u2) & 0), buf) in
      let dang = ga_get64(sr, 32) in
      dang > 0 ? 1 : (
        let w = sys_write(1, "GS_ATLAS=PASS\n", 14) in
        0 + ((cl + w) & 0)
      )
    )
  );

// --- Live substring search over evolution/atlas-symbols.tsv ---
effect(mmap, fs_rw) fn ga_find_step(st:int, i:int, buf:int) -> int =
  let c = ga_ub(buf, i) in
  let qptr = ga_get64(st, 0) in
  let qlen = ga_get64(st, 8) in
  let lstart = ga_get64(st, 16) in
  let matches = ga_get64(st, 24) in
  let mpos = ga_get64(st, 32) in
  let lhit = ga_get64(st, 40) in
  let qc = (mpos < qlen) ? ga_ub(qptr, mpos) : 0 in
  let nmpos = (lhit == 1) ? qlen : (c == qc ? (mpos + 1) : (c == ga_ub(qptr, 0) ? 1 : 0)) in
  let nhit = (lhit == 1 || nmpos >= qlen) ? 1 : 0 in
  let is_nl = c == 10 ? 1 : 0 in
  let do_out = (is_nl == 1 && nhit == 1 && matches < 50) ? 1 : 0 in
  let u_w = do_out == 1 ? sys_write(1, buf + lstart, (i - lstart) + 1) : 0 in
  let u0 = ga_put64(st, 16, is_nl == 1 ? (i + 1) : lstart) in
  let u1 = ga_put64(st, 24, matches + do_out) in
  let u2 = ga_put64(st, 32, is_nl == 1 ? 0 : nmpos) in
  let u3 = ga_put64(st, 40, is_nl == 1 ? 0 : nhit) in
  st + ((u_w + u0 + u1 + u2 + u3) & 0);

/// Search evolution/atlas-symbols.tsv for matching functions, signatures, effects, or docs.
effect(mmap, fs_ro, fs_rw) fn ga_do_find(ac:int, mem:int, buf:int) -> int =
  ac < 3 ? (let w = sys_write(2, "usage: gs-atlas find <substr>\n", 30) in 2 + (w & 0)) : (
    let q = cli_argv_ptr(2) in
    let qlen = ga_strlen(q, 128, mem + 256) in
    qlen <= 0 ? 2 : (
      let fd = sys_openat(0 - 100, ga_path_kind(mem + 2048, 4), 0, 0) in
      fd < 0 ? 1 : (
        let n = sys_read(fd, buf, 8388608) in
        let cl = sys_close(fd) in
        n <= 0 ? (1 + (cl & 0)) : (
          let st = mem + 512 in
          let u0 = ga_put64(st, 0, q) + ga_put64(st, 8, qlen) + ga_put64(st, 16, 0) in
          let u1 = ga_put64(st, 24, 0) + ga_put64(st, 32, 0) + ga_put64(st, 40, 0) in
          let sr = iterate(ga_find_step, n, st + ((u0 + u1) & 0), buf) in
          let m = ga_get64(sr, 24) in
          m >= 0 ? (0 + (cl & 0)) : 1
        )
      )
    )
  );

// ============================================================================
// GS-ATLAS-2: SELF-SYNCING PURE-GS CODE SCANNER & ATLAS GENERATOR (gs-atlas sync)
// ============================================================================

/// Check if directory name should be skipped during recursive walk.
effect(mmap) fn ga_skip_dir(name:int, nlen:int) -> int =
  let c0 = ga_ub(name, 0) in
  c0 == 46 ? 1 : (
    (nlen == 5 && c0 == 98 && ga_ub(name, 1) == 117 && ga_ub(name, 2) == 105 && ga_ub(name, 3) == 108 && ga_ub(name, 4) == 100) ? 1 :
    (nlen == 12 && c0 == 110 && ga_ub(name, 1) == 111 && ga_ub(name, 2) == 100 && ga_ub(name, 3) == 101 && ga_ub(name, 4) == 95) ? 1 :
    (nlen == 6 && c0 == 116 && ga_ub(name, 1) == 97 && ga_ub(name, 2) == 114 && ga_ub(name, 3) == 103 && ga_ub(name, 4) == 101 && ga_ub(name, 5) == 116) ? 1 :
    (nlen == 4 && c0 == 100 && ga_ub(name, 1) == 105 && ga_ub(name, 2) == 115 && ga_ub(name, 3) == 116) ? 1 :
    (nlen == 3 && c0 == 116 && ga_ub(name, 1) == 109 && ga_ub(name, 2) == 112) ? 1 :
    (nlen >= 2 && c0 == 95 && ga_ub(name, 1) == 95) ? 1 : 0
  );

/// Check if name ends with "-parts" (6 bytes).
effect(mmap) fn ga_is_parts_dir(name:int, nlen:int) -> int =
  nlen >= 6 &&
  ga_ub(name, nlen - 6) == 45 && ga_ub(name, nlen - 5) == 112 &&
  ga_ub(name, nlen - 4) == 97 && ga_ub(name, nlen - 3) == 114 &&
  ga_ub(name, nlen - 2) == 116 && ga_ub(name, nlen - 1) == 115 ? 1 : 0;

/// Check if filename ends with ".gs".
effect(mmap) fn ga_is_gs_file(name:int, nlen:int) -> int =
  nlen >= 4 && ga_ub(name, nlen - 3) == 46 && ga_ub(name, nlen - 2) == 103 && ga_ub(name, nlen - 1) == 115 ? 1 : 0;

/// Check if filename is a foreign-language source (.c/.h/.py/.sh/.js/.ts/.mjs/.cjs).
effect(mmap) fn ga_is_foreign_file(name:int, nlen:int) -> int =
  let e2 = nlen >= 3 && ga_ub(name, nlen - 2) == 46 && (ga_ub(name, nlen - 1) == 99 || ga_ub(name, nlen - 1) == 104) ? 1 : 0 in
  let e3 = nlen >= 4 && ga_ub(name, nlen - 3) == 46 && (
    (ga_ub(name, nlen - 2) == 112 && ga_ub(name, nlen - 1) == 121) ||
    (ga_ub(name, nlen - 2) == 115 && ga_ub(name, nlen - 1) == 104) ||
    (ga_ub(name, nlen - 2) == 106 && ga_ub(name, nlen - 1) == 115) ||
    (ga_ub(name, nlen - 2) == 116 && ga_ub(name, nlen - 1) == 115)
  ) ? 1 : 0 in
  let e4 = nlen >= 5 && ga_ub(name, nlen - 4) == 46 &&
    (ga_ub(name, nlen - 3) == 109 || ga_ub(name, nlen - 3) == 99) &&
    ga_ub(name, nlen - 2) == 106 && ga_ub(name, nlen - 1) == 115 ? 1 : 0 in
  (e2 + e3 + e4) > 0 ? 1 : 0;

/// Check if relpath is top-level "std".
effect(mmap) fn ga_is_top_std(dir_ptr:int, dlen:int) -> int =
  dlen == 3 && ga_ub(dir_ptr, 0) == 115 && ga_ub(dir_ptr, 1) == 116 && ga_ub(dir_ptr, 2) == 100 ? 1 : 0;

/// Copy sanitized doc/slice (replacing tabs/CR/LF with space) into dst.
effect(mmap) fn ga_san_step(dst:int, i:int, src:int) -> int =
  let c = ga_ub(src, i) in
  let nc = (c == 9 || c == 10 || c == 13) ? 32 : c in
  let u = ga_sb(dst, i, nc) in
  dst + (u & 0);

/// Append sanitized slice into (buf, len_ptr) with max_cap.
effect(mmap) fn ga_append_san(buf:int, len_ptr:int, cap:int, src:int, n:int) -> int =
  let cur = ga_get64(len_ptr, 0) in
  (n <= 0 || cur + n >= cap) ? 0 : (
    let r = iterate(ga_san_step, n, buf + cur, src) in
    let u = ga_put64(len_ptr, 0, cur + n) in
    (r + u) & 0
  );

/// Scan for char target in buf[pos..end]; returns offset or -1.
effect(mmap) fn ga_find_ch_step(st:int, i:int, buf:int) -> int =
  let found = ga_get64(st, 0) in
  found >= 0 ? st : (
    let start = ga_get64(st, 8) in
    let tgt = ga_get64(st, 16) in
    ga_ub(buf, start + i) == tgt ? (let u = ga_put64(st, 0, start + i) in st + (u & 0)) : st
  );

/// Find byte tgt in buf[start..end]; returns offset or -1.
effect(mmap) fn ga_find_ch(buf:int, start:int, end:int, tgt:int, sc:int) -> int =
  let n = end - start in
  n <= 0 ? (0 - 1) : (
    let u0 = ga_put64(sc, 0, 0 - 1) + ga_put64(sc, 8, start) + ga_put64(sc, 16, tgt) in
    let r = iterate(ga_find_ch_step, n, sc + (u0 & 0), buf) in
    ga_get64(r, 0)
  );

/// Find "fn " inside line [start..end]; returns offset of 'f' or -1.
effect(mmap) fn ga_find_fn_step(st:int, i:int, buf:int) -> int =
  let found = ga_get64(st, 0) in
  found >= 0 ? st : (
    let p = ga_get64(st, 8) + i in
    let ok = ga_ub(buf, p) == 102 && ga_ub(buf, p + 1) == 110 && ga_ub(buf, p + 2) == 32 &&
             (i == 0 || ga_ub(buf, p - 1) == 32 || ga_ub(buf, p - 1) == 41 || ga_ub(buf, p - 1) == 9) ? 1 : 0 in
    ok == 1 ? (let u = ga_put64(st, 0, p) in st + (u & 0)) : st
  );

/// Search line for function declaration keyword "fn ".
effect(mmap) fn ga_find_fn(buf:int, start:int, end:int, sc:int) -> int =
  let n = (end - start) - 3 in
  n <= 0 ? (0 - 1) : (
    let u0 = ga_put64(sc, 0, 0 - 1) + ga_put64(sc, 8, start) in
    let r = iterate(ga_find_fn_step, n, sc + (u0 & 0), buf) in
    ga_get64(r, 0)
  );

/// Check if comment body begins with an active annotation tag (1=debt, 2=goal, 0=none).
effect(mmap) fn ga_find_tag_step(st:int, i:int, buf:int) -> int =
  let done = ga_get64(st, 0) in
  done != 0 ? st : (
    let p = ga_get64(st, 8) + i in
    let c = ga_ub(buf, p) in
    (c == 32 || c == 9) ? st : (
      let rem = ga_get64(st, 16) - p in
      let ok_d = (c == 64 && rem >= 5 && ga_ub(buf, p + 1) == 100 && ga_ub(buf, p + 2) == 101 && ga_ub(buf, p + 3) == 98 && ga_ub(buf, p + 4) == 116 && (rem == 5 || ga_ub(buf, p + 5) == 32 || ga_ub(buf, p + 5) == 9 || ga_ub(buf, p + 5) == 58)) ? 1 : 0 in
      let ok_g = (c == 64 && rem >= 5 && ga_ub(buf, p + 1) == 103 && ga_ub(buf, p + 2) == 111 && ga_ub(buf, p + 3) == 97 && ga_ub(buf, p + 4) == 108 && (rem == 5 || ga_ub(buf, p + 5) == 32 || ga_ub(buf, p + 5) == 9 || ga_ub(buf, p + 5) == 58)) ? 2 : 0 in
      let res = ok_d > 0 ? 1 : (ok_g > 0 ? 2 : (0 - 1)) in
      let u = ga_put64(st, 0, res) in
      st + (u & 0)
    )
  );

/// Detect active annotation tag strictly at start of comment slice.
effect(mmap) fn ga_find_tag(buf:int, start:int, end:int, sc:int) -> int =
  let n = end - start in
  n < 5 ? 0 : (
    let u0 = ga_put64(sc, 0, 0) + ga_put64(sc, 8, start) + ga_put64(sc, 16, end) in
    let r = iterate(ga_find_tag_step, n, sc + (u0 & 0), buf) in
    let v = ga_get64(r, 0) in
    v > 0 ? v : 0
  );

/// Write debt/goal prefix bytes into debt_tags_buf without string literals.
effect(mmap) fn ga_append_tag_prefix(buf:int, lp:int, cap:int, tag:int) -> int =
  let a = ga_append_b(buf, lp, cap, 99) + ga_append_b(buf, lp, cap, 111) + ga_append_b(buf, lp, cap, 100) + ga_append_b(buf, lp, cap, 101) + ga_append_b(buf, lp, cap, 95) in
  let b = tag == 1 ? (
    ga_append_b(buf, lp, cap, 100) + ga_append_b(buf, lp, cap, 101) + ga_append_b(buf, lp, cap, 98) + ga_append_b(buf, lp, cap, 116) +
    ga_append_b(buf, lp, cap, 9) + ga_append_b(buf, lp, cap, 80) + ga_append_b(buf, lp, cap, 50) + ga_append_b(buf, lp, cap, 9)
  ) : (
    ga_append_b(buf, lp, cap, 103) + ga_append_b(buf, lp, cap, 111) + ga_append_b(buf, lp, cap, 97) + ga_append_b(buf, lp, cap, 108) +
    ga_append_b(buf, lp, cap, 9) + ga_append_b(buf, lp, cap, 73) + ga_append_b(buf, lp, cap, 78) + ga_append_b(buf, lp, cap, 70) + ga_append_b(buf, lp, cap, 79) + ga_append_b(buf, lp, cap, 9)
  ) in
  (a + b) & 0;

/// Process one line [ls..le) of current .gs file inside file_buf.
// --- Pure-GS Two-Pass Direct-Caller Graph Builder (evolution/atlas-callers.tsv) ---
// Arena: call_buf=mem+21364736 (4 MiB), def_ht=mem+25559040 (1 MiB, 131072xu64), raw_call_buf=mem+26607616 (12 MiB)
effect(mmap) fn ga_is_ident(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

effect(mmap) fn ga_is_ident_start(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;

effect(mmap) fn ga_mix62(h:int, c:int) -> int =
  let x = ((h ^ (c & 255)) * 1099511628211) & 4611686018427387903 in
  x == 0 ? 1 : x;

effect(mmap) fn ga_hash_step(h:int, i:int, buf:int) -> int =
  ga_mix62(h, ga_ub(buf, i));

effect(mmap) fn ga_hash_slice(buf:int, n:int) -> int =
  iterate(ga_hash_step, n, 1469598103934665603, buf);

effect(mmap) fn ga_def_ht_clear_step(acc:int, i:int, ht:int) -> int =
  acc + (ga_put64(ht, i * 8, 0) & 0);

effect(mmap) fn ga_def_ht_ins_step(done:int, k:int, ctx:int) -> int =
  done == 1 ? 1 : (
    let mem = ga_get64(ctx, 144) in
    let ht = mem + 25559040 in
    let h = ga_get64(ctx, 240) in
    let slot = ((h + k) & 131071) * 8 in
    let cur = ga_get64(ht, slot) in
    cur == h ? 1 :
    cur == 0 ? (let u = ga_put64(ht, slot, h) in 1 + (u & 0)) : 0
  );

effect(mmap) fn ga_def_ht_insert(ctx:int, name_ptr:int, nlen:int) -> int =
  (nlen < 2 || nlen > 96) ? 0 : (
    let h = ga_hash_slice(name_ptr, nlen) in
    let u0 = ga_put64(ctx, 240, h) in
    let r = iterate(ga_def_ht_ins_step, 64, 0, ctx + (u0 & 0)) in
    r & 0
  );

effect(mmap) fn ga_def_ht_has_step(st:int, k:int, ctx:int) -> int =
  st != 0 ? st : (
    let mem = ga_get64(ctx, 144) in
    let ht = mem + 25559040 in
    let h = ga_get64(ctx, 240) in
    let slot = ((h + k) & 131071) * 8 in
    let cur = ga_get64(ht, slot) in
    cur == 0 ? 2 : (cur == h ? 1 : 0)
  );

effect(mmap) fn ga_def_ht_has(ctx:int, name_ptr:int, nlen:int) -> int =
  (nlen < 2 || nlen > 96) ? 0 : (
    let h = ga_hash_slice(name_ptr, nlen) in
    let u0 = ga_put64(ctx, 240, h) in
    let r = iterate(ga_def_ht_has_step, 64, 0, ctx + (u0 & 0)) in
    r == 1 ? 1 : 0
  );

effect(mmap) fn ga_eq_step(ok:int, i:int, ctx:int) -> int =
  ok == 0 ? 0 : (
    let a = ga_get64(ctx, 240) in
    let b = ga_get64(ctx, 248) in
    ga_ub(a, i) == ga_ub(b, i) ? 1 : 0
  );

effect(mmap) fn ga_slices_eq(ctx:int, a:int, b:int, n:int) -> int =
  let u0 = ga_put64(ctx, 240, a) + ga_put64(ctx, 248, b) in
  iterate(ga_eq_step, n, 1 + (u0 & 0), ctx);

effect(mmap) fn ga_emit_raw_edge(ctx:int, name_ptr:int, nlen:int) -> int =
  let cflen = ga_get64(ctx, 456) in
  (cflen <= 0 || nlen < 2 || nlen > 96) ? 0 : (
    let mem0 = ga_get64(ctx, 144) in
    let self_eq = (nlen == cflen) ? ga_slices_eq(ctx, name_ptr, mem0 + 21363000, nlen) : 0 in
    self_eq == 1 ? 0 : (
      let mem = ga_get64(ctx, 144) in
      let raw_buf = mem + 26607616 in
      let raw_lp = ctx + 472 in
      let cp = ga_get64(ctx, 96) in
      let cpl = ga_get64(ctx, 104) in
      let cln = ga_get64(ctx, 464) in
      let sc = mem + 1052672 + 16384 in
      let w0 = ga_append(raw_buf, raw_lp, 12500000, name_ptr, nlen) in
      let w1 = ga_append_b(raw_buf, raw_lp, 12500000, 9) in
      let w2 = ga_append(raw_buf, raw_lp, 12500000, cp, cpl) in
      let w3 = ga_append_b(raw_buf, raw_lp, 12500000, 58) in
      let w4 = ga_append_u64(raw_buf, raw_lp, 12500000, cln, sc + 64) in
      let w5 = ga_append_b(raw_buf, raw_lp, 12500000, 9) in
      let w6 = ga_append(raw_buf, raw_lp, 12500000, mem + 21363000, cflen) in
      let w7 = ga_append_b(raw_buf, raw_lp, 12500000, 10) in
      (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0
    )
  );

effect(mmap) fn ga_call_line_step(st:int, i:int, ctx:int) -> int =
  let stop = (st >> 17) & 1 in
  stop == 1 ? st : (
    let fbuf = ga_get64(ctx, 384) in
    let pos = ga_get64(ctx, 392) + i in
    let c = ga_ub(fbuf, pos) in
    let in_str = (st >> 16) & 1 in
    let id_len = st & 65535 in
    let id_s = (st >> 20) & 16777215 in
    in_str == 1 ? (
      (c == 34 && ga_ub(fbuf, pos - 1) != 92) ? 0 : st
    ) :
    c == 34 ? (1 << 16) :
    (c == 47 && ga_ub(fbuf, pos + 1) == 47) ? (1 << 17) :
    id_len > 0 ? (
      ga_is_ident(c) == 1 ? (
        id_len < 96 ? ((id_s << 20) | (id_len + 1)) : 0
      ) : (
        let ue = c == 40 ? ga_emit_raw_edge(ctx, fbuf + id_s, id_len) : 0 in
        ue & 0
      )
    ) : (
      ga_is_ident_start(c) == 1 ? ((pos << 20) | 1) : 0
    )
  );

effect(mmap) fn ga_filter_call_step(ctx:int, i:int, raw_buf:int) -> int =
  let c = ga_ub(raw_buf, i) in
  let rlen = ga_get64(ctx, 416) in
  c == 9 ? (
    let t1 = ga_get64(ctx, 408) in
    t1 == 0 ? (let u = ga_put64(ctx, 408, i) in ctx + (u & 0)) : ctx
  ) :
  (c == 10 || i + 1 == rlen) ? (
    let ls = ga_get64(ctx, 400) in
    let t1 = ga_get64(ctx, 408) in
    let le = i + 1 in
    let ok_line = (t1 > ls + 1 && le > t1 + 2 && (t1 - ls) <= 96) ? 1 : 0 in
    let is_def = ok_line == 1 ? ga_def_ht_has(ctx, raw_buf + ls, t1 - ls) : 0 in
    let lh = is_def == 1 ? ga_hash_slice(raw_buf + ls, le - ls) : 0 in
    let dup = (is_def == 1 && lh == ga_get64(ctx, 424)) ? 1 : 0 in
    let u_w = (is_def == 1 && dup == 0) ? (
      let mem = ga_get64(ctx, 144) in
      let call_buf = mem + 21364736 in
      let a = ga_append(call_buf, ctx + 448, 4190000, raw_buf + ls, le - ls) in
      let b = ga_put64(ctx, 424, lh) in
      let d = ga_put64(ctx, 432, ga_get64(ctx, 432) + 1) in
      (a + b + d) & 0
    ) : 0 in
    let u_r = ga_put64(ctx, 400, i + 1) + ga_put64(ctx, 408, 0) in
    ctx + ((u_w + u_r) & 0)
  ) : ctx;

effect(mmap) fn ga_process_line(ctx:int, fbuf:int, ls:int, le:int) -> int =
  let mem = ga_get64(ctx, 144) in
  let sc = mem + 1052672 + 4096 in
  let lno = ga_get64(ctx, 160) in
  let s0 = (ls < le && ga_ub(fbuf, ls) == 32) ? (ls + 1) : ls in
  let s1 = (s0 < le && ga_ub(fbuf, s0) == 32) ? (s0 + 1) : s0 in
  let llen = le - s1 in
  llen <= 0 ? (let u = ga_put64(ctx, 176, 0) in (u & 0)) : (
    let c0 = ga_ub(fbuf, s1) in
    let c1 = llen > 1 ? ga_ub(fbuf, s1 + 1) : 0 in
    (c0 == 47 && c1 == 47) ? (
      let c2 = llen > 2 ? ga_ub(fbuf, s1 + 2) : 0 in
      let p0 = c2 == 47 ? (s1 + 3) : (s1 + 2) in
      let p1 = (p0 < le && ga_ub(fbuf, p0) == 32) ? (p0 + 1) : p0 in
      let dlen0 = le - p1 in
      let dlen = dlen0 > 140 ? 140 : dlen0 in
      let fc = dlen > 0 ? ga_ub(fbuf, p1) : 0 in
      let keep = (dlen > 2 && fc != 61 && fc != 45) ? 1 : 0 in
      let u0 = ga_put64(ctx, 168, p1) + ga_put64(ctx, 176, keep == 1 ? dlen : 0) in
      let tag = ga_find_tag(fbuf, p1, le, sc) in
      let u1 = tag > 0 ? (
        let dt_buf = mem + 3543040 in
        let dt_lp = ctx + 88 in
        let cp = ga_get64(ctx, 96) in
        let cpl = ga_get64(ctx, 104) in
        let a0 = ga_append_tag_prefix(dt_buf, dt_lp, 524000, tag) in
        let a1 = ga_append(dt_buf, dt_lp, 524000, cp, cpl) in
        let a2 = ga_append_b(dt_buf, dt_lp, 524000, 58) in
        let a3 = ga_append_u64(dt_buf, dt_lp, 524000, lno, sc + 64) in
        let a4 = ga_append_b(dt_buf, dt_lp, 524000, 9) in
        let a5 = ga_append_san(dt_buf, dt_lp, 524000, fbuf + p1, dlen) in
        let a6 = ga_append_b(dt_buf, dt_lp, 524000, 10) in
        let a7 = tag == 1 ? ga_put64(ctx, 64, ga_get64(ctx, 64) + 1) : ga_put64(ctx, 72, ga_get64(ctx, 72) + 1) in
        (a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7) & 0
      ) : 0 in
      (u0 + u1) & 0
    ) : (
      let fn_pos = ga_find_fn(fbuf, s1, le, sc) in
      fn_pos < 0 ? (
        let is_eff_only = (llen >= 7 && c0 == 101 && c1 == 102 && ga_ub(fbuf, s1 + 2) == 102) ? 1 : 0 in
        let ud = is_eff_only == 1 ? 0 : ga_put64(ctx, 176, 0) in
        let ucf = (is_eff_only == 0 && llen > 0 && ga_get64(ctx, 456) > 0) ? (
          let u3 = ga_put64(ctx, 384, fbuf) + ga_put64(ctx, 392, s1) in
          let r = iterate(ga_call_line_step, llen, 0, ctx + (u3 & 0)) in
          r & 0
        ) : 0 in
        (ud + ucf) & 0
      ) : (
        let name_s = fn_pos + 3 in
        let lp = ga_find_ch(fbuf, name_s, le, 40, sc) in
        lp <= name_s ? 0 : (
          let nlen = lp - name_s in
          let eqp = ga_find_ch(fbuf, lp, le, 61, sc) in
          let sig_e0 = eqp > lp ? eqp : le in
          let sig_e = (sig_e0 > lp && ga_ub(fbuf, sig_e0 - 1) == 32) ? (sig_e0 - 1) : sig_e0 in
          let slen0 = sig_e - lp in
          let slen = slen0 > 180 ? 180 : slen0 in
          let has_eff = (llen >= 8 && c0 == 101 && c1 == 102 && ga_ub(fbuf, s1 + 6) == 40) ? 1 : 0 in
          let eff_end = has_eff == 1 ? ga_find_ch(fbuf, s1 + 7, fn_pos, 41, sc) : (0 - 1) in
          let sym_buf = mem + 4591616 in
          let sym_lp = ctx + 80 in
          let cp = ga_get64(ctx, 96) in
          let cpl = ga_get64(ctx, 104) in
          let d_off = ga_get64(ctx, 168) in
          let d_len = ga_get64(ctx, 176) in
          let w0 = ga_append(sym_buf, sym_lp, 16770000, cp, cpl) in
          let w1 = ga_append_b(sym_buf, sym_lp, 16770000, 58) in
          let w2 = ga_append_u64(sym_buf, sym_lp, 16770000, lno, sc + 64) in
          let w3 = ga_append_b(sym_buf, sym_lp, 16770000, 9) in
          let w4 = ga_append_san(sym_buf, sym_lp, 16770000, fbuf + name_s, nlen) in
          let w5 = ga_append_b(sym_buf, sym_lp, 16770000, 9) in
          let w6 = ga_append_san(sym_buf, sym_lp, 16770000, fbuf + lp, slen) in
          let w7 = ga_append_b(sym_buf, sym_lp, 16770000, 9) in
          let w8 = (has_eff == 1 && eff_end > s1 + 7) ? ga_append_san(sym_buf, sym_lp, 16770000, fbuf + s1 + 7, eff_end - (s1 + 7)) : ga_append_b(sym_buf, sym_lp, 16770000, 45) in
          let w9 = ga_append_b(sym_buf, sym_lp, 16770000, 9) in
          let w10 = d_len > 0 ? ga_append_san(sym_buf, sym_lp, 16770000, fbuf + d_off, d_len) : ga_append_b(sym_buf, sym_lp, 16770000, 45) in
          let w11 = ga_append_b(sym_buf, sym_lp, 16770000, 10) in
          let u0 = ga_put64(ctx, 48, ga_get64(ctx, 48) + 1) in
          let u1 = d_len > 0 ? ga_put64(ctx, 56, ga_get64(ctx, 56) + 1) : 0 in
          let u2 = ga_put64(ctx, 176, 0) in
          let cflen = nlen > 96 ? 96 : nlen in
          let ufn = ga_memcpy(mem + 21363000, fbuf + name_s, cflen) + ga_put64(ctx, 456, cflen) + ga_put64(ctx, 464, lno) in
          let uht = ga_def_ht_insert(ctx, fbuf + name_s, nlen) in
          (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + u0 + u1 + u2 + ufn + uht) & 0
        )
      )
    )
  );

/// O(N) single-pass byte scanner over file_buf: triggers ga_process_line only on '\n'.
effect(mmap) fn ga_file_byte_step(ctx:int, i:int, fbuf:int) -> int =
  let c = ga_ub(fbuf, i) in
  let flen = ga_get64(ctx, 152) in
  (c != 10 && i + 1 < flen) ? ctx : (
    let ls = ga_get64(ctx, 184) in
    let le0 = c == 10 ? i : (i + 1) in
    let le = (le0 > ls && ga_ub(fbuf, le0 - 1) == 13) ? (le0 - 1) : le0 in
    let u0 = ga_process_line(ctx, fbuf, ls, le) in
    let u1 = ga_put64(ctx, 184, i + 1) in
    let u2 = ga_put64(ctx, 160, ga_get64(ctx, 160) + 1) in
    ctx + ((u0 + u1 + u2) & 0)
  );

/// Open and scan a single .gs file at relpath in strict O(N) time.
effect(mmap, fs_ro, fs_rw) fn ga_scan_gs_file(ctx:int, relpath:int, rlen:int) -> int =
  let mem = ga_get64(ctx, 144) in
  let fbuf = mem + 1183744 in
  let fd = sys_openat(0 - 100, relpath, 0, 0) in
  fd < 0 ? 0 : (
    let n = sys_read(fd, fbuf, 2097000) in
    let cl = sys_close(fd) in
    n <= 0 ? (cl & 0) : (
      let u0 = ga_put64(ctx, 96, relpath) + ga_put64(ctx, 104, rlen) + ga_put64(ctx, 152, n) in
      let u1 = ga_put64(ctx, 160, 1) + ga_put64(ctx, 176, 0) + ga_put64(ctx, 184, 0) + ga_put64(ctx, 456, 0) in
      let r = iterate(ga_file_byte_step, n, ctx + ((u0 + u1) & 0), fbuf) in
      (r + cl) & 0
    )
  );

/// Build child path into dst: if dir is "." then name, else dir + "/" + name. Returns child len.
effect(mmap) fn ga_join_path(dst:int, dir_p:int, dlen:int, name_p:int, nlen:int) -> int =
  (dlen == 1 && ga_ub(dir_p, 0) == 46) ? (
    let u0 = ga_memcpy(dst, name_p, nlen) in
    let u1 = ga_sb(dst, nlen, 0) in
    nlen + ((u0 + u1) & 0)
  ) : (
    let u0 = ga_memcpy(dst, dir_p, dlen) in
    let u1 = ga_sb(dst, dlen, 47) in
    let u2 = ga_memcpy(dst + dlen + 1, name_p, nlen) in
    let tot = dlen + 1 + nlen in
    let u3 = ga_sb(dst, tot, 0) in
    tot + ((u0 + u1 + u2 + u3) & 0)
  );

/// Process one linux_dirent64 entry inside dent_buf.
effect(mmap, fs_ro, fs_rw) fn ga_dent_entry_step(ctx:int, i:int, dbuf:int) -> int =
  let off = ga_get64(ctx, 192) in
  let dn = ga_get64(ctx, 200) in
  off >= dn ? ctx : (
    let reclen = ga_ub(dbuf, off + 16) | (ga_ub(dbuf, off + 17) << 8) in
    reclen <= 19 ? (let u = ga_put64(ctx, 192, dn) in ctx + (u & 0)) : (
      let dtype = ga_ub(dbuf, off + 18) in
      let name_p = dbuf + off + 19 in
      let mem = ga_get64(ctx, 144) in
      let sc = mem + 1052672 in
      let nlen = ga_strlen(name_p, 240, sc) in
      let head = ga_get64(ctx, 0) in
      let dir_p = mem + 4096 + (head * 256) in
      let dlen = ga_get64(ctx, 208) in
      let u_act =
        dtype == 4 ? (
          ga_skip_dir(name_p, nlen) == 1 ? 0 : (
            let is_p = ga_is_parts_dir(name_p, nlen) in
            let up = is_p == 1 ? ga_put64(ctx, 32, ga_get64(ctx, 32) + 1) : 0 in
            let tail = ga_get64(ctx, 8) in
            (tail < 4095 && dlen + 1 + nlen < 250) ? (
              let slot = mem + 4096 + (tail * 256) in
              let clen = ga_join_path(slot, dir_p, dlen, name_p, nlen) in
              let ut = ga_put64(ctx, 8, tail + 1) in
              (up + clen + ut) & 0
            ) : (up & 0)
          )
        ) : (
          dtype == 8 ? (
            let is_gs = ga_is_gs_file(name_p, nlen) in
            is_gs == 1 ? (
              let ug = ga_put64(ctx, 16, ga_get64(ctx, 16) + 1) in
              let us = ga_is_top_std(dir_p, dlen) == 1 ? ga_put64(ctx, 24, ga_get64(ctx, 24) + 1) : 0 in
              let cpath = sc + 256 in
              let clen = (dlen + 1 + nlen < 250) ? ga_join_path(cpath, dir_p, dlen, name_p, nlen) : 0 in
              let uscan = clen > 0 ? ga_scan_gs_file(ctx, cpath, clen) : 0 in
              (ug + us + uscan) & 0
            ) : (
              ga_is_foreign_file(name_p, nlen) == 1 ? ga_put64(ctx, 40, ga_get64(ctx, 40) + 1) : 0
            )
          ) : 0
        ) in
      let un = ga_put64(ctx, 192, off + reclen) in
      ctx + ((u_act + un) & 0)
    )
  );

/// Read one batch of getdents64 from cur_dir_fd.
effect(mmap, fs_ro, fs_rw) fn ga_dir_batch_step(ctx:int, i:int, dbuf:int) -> int =
  let fd = ga_get64(ctx, 216) in
  fd < 0 ? ctx : (
    let n = sys_getdents64(fd, dbuf, 65536) in
    n <= 0 ? (let u = ga_put64(ctx, 216, 0 - 1) in ctx + (u & 0)) : (
      let u0 = ga_put64(ctx, 192, 0) + ga_put64(ctx, 200, n) in
      let r = iterate(ga_dent_entry_step, (n >> 4) + 2, ctx + (u0 & 0), dbuf) in
      r
    )
  );

/// Pop one directory from BFS queue and scan it completely.
effect(mmap, fs_ro, fs_rw) fn ga_walk_step(ctx:int, i:int, dbuf:int) -> int =
  let head = ga_get64(ctx, 0) in
  let tail = ga_get64(ctx, 8) in
  head >= tail ? ctx : (
    let mem = ga_get64(ctx, 144) in
    let sc = mem + 1052672 in
    let dir_p = mem + 4096 + (head * 256) in
    let dlen = ga_strlen(dir_p, 250, sc) in
    let fd = sys_openat(0 - 100, dir_p, 65536, 0) in
    let u0 = fd < 0 ? 0 : (
      let ua = ga_put64(ctx, 208, dlen) + ga_put64(ctx, 216, fd) in
      let r = iterate(ga_dir_batch_step, 16, ctx + (ua & 0), dbuf) in
      let cl = sys_close(fd) in
      (r + cl) & 0
    ) in
    let u1 = ga_put64(ctx, 0, head + 1) in
    ctx + ((u0 + u1) & 0)
  );

/// Write evolution/atlas-summary.tsv directly from live counters.
effect(mmap, fs_ro, fs_rw) fn ga_emit_summary(wctx:int, rdone:int, ropen:int, dang:int, sc:int) -> int =
  let mem = ga_get64(wctx, 144) in
  let fd = sys_openat(0 - 100, ga_path_kind(mem + 2048, 3), 577, 420) in
  fd < 0 ? 1 : (
    let w0 = sys_write(fd, "# key\tvalue\n", 12) +
             sys_write(fd, "gs_files\t", 9) + ga_write_u64(fd, ga_get64(wctx, 16), sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "std_modules\t", 12) + ga_write_u64(fd, ga_get64(wctx, 24), sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "parts_dirs\t", 11) + ga_write_u64(fd, ga_get64(wctx, 32), sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "foreign_files\t", 14) + ga_write_u64(fd, ga_get64(wctx, 40), sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "symbols\t", 8) + ga_write_u64(fd, ga_get64(wctx, 48), sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "documented_symbols\t", 19) + ga_write_u64(fd, ga_get64(wctx, 56), sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "code_debt_tags\t", 15) + ga_write_u64(fd, ga_get64(wctx, 64), sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "roadmap_done\t", 13) + ga_write_u64(fd, rdone, sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "roadmap_open\t", 13) + ga_write_u64(fd, ropen, sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "dangling_roadmap_refs\t", 22) + ga_write_u64(fd, dang, sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "callers\t", 8) + ga_write_u64(fd, ga_get64(wctx, 432), sc) + sys_write(fd, "\n", 1) in
    let cl = sys_close(fd) in
    (w0 + cl) & 0
  );

/// Write evolution/atlas-debt.tsv directly from live counters + active debt tags.
effect(mmap, fs_ro, fs_rw) fn ga_emit_debt(wctx:int, dang:int, dt_buf:int, sc:int) -> int =
  let mem = ga_get64(wctx, 144) in
  let fd = sys_openat(0 - 100, ga_path_kind(mem + 2048, 2), 577, 420) in
  fd < 0 ? 1 : (
    let for_f = ga_get64(wctx, 40) in
    let parts_d = ga_get64(wctx, 32) in
    let std_f = ga_get64(wctx, 24) in
    let dt_len = ga_get64(wctx, 88) in
    let w0 = sys_write(fd, "# kind\tseverity\tvalue\tdetail\n", 29) +
             sys_write(fd, "foreign_files\t", 14) + (for_f > 0 ? sys_write(fd, "P1\t", 3) : sys_write(fd, "OK\t", 3)) +
             ga_write_u64(fd, for_f, sc) + sys_write(fd, "\tlive scanned foreign source files (.c/.h/.py/.sh/.js/.ts/.mjs)\n", 64) +
             sys_write(fd, "parts_dirs\t", 11) + (parts_d > 0 ? sys_write(fd, "P1\t", 3) : sys_write(fd, "OK\t", 3)) +
             ga_write_u64(fd, parts_d, sc) + sys_write(fd, "\tlive scanned *-parts/ directories to merge via .o32 CAS\n", 57) +
             sys_write(fd, "std_module_count\t", 17) + (std_f > 120 ? sys_write(fd, "P2\t", 3) : sys_write(fd, "OK\t", 3)) +
             ga_write_u64(fd, std_f, sc) + sys_write(fd, "\tlive std/*.gs modules (target <120 pure core modules)\n", 55) +
             sys_write(fd, "dangling_roadmap_refs\t", 22) + (dang > 0 ? sys_write(fd, "P0\t", 3) : sys_write(fd, "OK\t", 3)) +
             ga_write_u64(fd, dang, sc) + sys_write(fd, "\troadmap target paths missing on disk\n", 38) +
             (dt_len > 0 ? sys_write(fd, dt_buf, dt_len) : 0) in
    let cl = sys_close(fd) in
    (w0 + cl) & 0
  );

/// Write compact auto-synced evolution/atlas-boot.txt directly from live scan + roadmap.
effect(mmap, fs_ro, fs_rw) fn ga_emit_boot(wctx:int, rdone:int, ropen:int, dang:int, rm_buf:int, rn:int) -> int =
  let mem = ga_get64(wctx, 144) in
  let sc = mem + 1052672 + 16384 in
  let fd = sys_openat(0 - 100, ga_path_kind(mem + 2048, 0), 577, 420) in
  fd < 0 ? 1 : (
    let w0 = sys_write(fd, "=== GS LIVING ATLAS (AUTO-SYNCED BOOT CAPSULE) ===\n", 51) +
             sys_write(fd, "Generated directly from live .gs code by pure-GS zero-libc gs-atlas sync (0 drift).\n", 84) +
             sys_write(fd, "Commands:\n", 10) +
             sys_write(fd, "  gs-atlas boot          # this live capsule\n", 45) +
             sys_write(fd, "  gs-atlas sync          # rescan code: add new, update edited, remove deleted fns\n", 83) +
             sys_write(fd, "  gs-atlas find <query>  # search all live functions, signatures, effects & /// docs\n", 85) +
             sys_write(fd, "  gs-atlas roadmap       # live code-bound roadmap\n", 51) +
             sys_write(fd, "  gs-atlas debt          # live computed debt + active annotations\n", 67) +
             sys_write(fd, "  gs-atlas check         # fail-closed verifier (wired in .githooks/pre-commit)\n\n", 81) in
    let w1 = sys_write(fd, "Live Codebase Snapshot:\n  gs_files=", 35) + ga_write_u64(fd, ga_get64(wctx, 16), sc) +
             sys_write(fd, " | std/*.gs=", 12) + ga_write_u64(fd, ga_get64(wctx, 24), sc) +
             sys_write(fd, " | *-parts/=", 12) + ga_write_u64(fd, ga_get64(wctx, 32), sc) +
             sys_write(fd, " | foreign=", 11) + ga_write_u64(fd, ga_get64(wctx, 40), sc) +
             sys_write(fd, "\n  symbols=", 11) + ga_write_u64(fd, ga_get64(wctx, 48), sc) +
             sys_write(fd, " (documented=", 13) + ga_write_u64(fd, ga_get64(wctx, 56), sc) +
             sys_write(fd, ") | debt_tags=", 14) + ga_write_u64(fd, ga_get64(wctx, 64), sc) +
             sys_write(fd, " | callers=", 11) + ga_write_u64(fd, ga_get64(wctx, 432), sc) +
             sys_write(fd, " | roadmap=", 11) + ga_write_u64(fd, rdone, sc) +
             sys_write(fd, " DONE / ", 8) + ga_write_u64(fd, ropen, sc) +
             sys_write(fd, " OPEN | dangling_refs=", 22) + ga_write_u64(fd, dang, sc) in
    let w2 = sys_write(fd, "\n\nInvariants:\n  PQC-Only (ML-KEM-768/1024, ML-DSA-65/87, SHA3/SHAKE256, ChaCha20-Poly1305/AES-256; NO RSA/X25519/Ed25519)\n  Language freedom; policy voluntary in env | MD-free canonical truth (tsv/txt) | zero_libc=1 DET=2/2\n  Moratorium: TOTAL_FILES<800 STD_FILES<120 TRACKED_ELF=7 ASM_S=0 C=0 SH=0 PY=0\n\nActive Code-Bound Roadmap (evolution/atlas-roadmap.tsv):\n", 362) +
             (rn > 0 ? sys_write(fd, rm_buf, rn > 32768 ? 32768 : rn) : 0) +
             sys_write(fd, "\nExternal projects: run 'gs-atlas sync' in any GS repo root to auto-bootstrap evolution/ and full map.\n", 103) in
    let cl = sys_close(fd) in
    (w0 + w1 + w2 + cl) & 0
  );

/// Execute full live self-syncing scan and regenerate all Living Atlas artifacts.
effect(mmap, fs_ro, fs_rw, net_tcp, read, write, close) fn ga_do_sync(mem:int) -> int =
  let ctx = mem in
  let sc = mem + 1052672 + 16384 in
  let dbuf = mem + 1118208 in
  let sym_buf = mem + 4591616 in
  let dt_buf = mem + 3543040 in
  let rm_buf = mem + 3280896 in
  let i0 = ga_put64(ctx, 0, 0) + ga_put64(ctx, 8, 1) + ga_put64(ctx, 16, 0) + ga_put64(ctx, 24, 0) in
  let i1 = ga_put64(ctx, 32, 0) + ga_put64(ctx, 40, 0) + ga_put64(ctx, 48, 0) + ga_put64(ctx, 56, 0) in
  let i2 = ga_put64(ctx, 64, 0) + ga_put64(ctx, 72, 0) + ga_put64(ctx, 80, 0) + ga_put64(ctx, 88, 0) in
  let i3 = ga_put64(ctx, 112, 0) + ga_put64(ctx, 120, 0) + ga_put64(ctx, 128, 0) + ga_put64(ctx, 144, mem) in
  let i4 = ga_put64(ctx, 448, 0) + ga_put64(ctx, 456, 0) + ga_put64(ctx, 464, 0) + ga_put64(ctx, 472, 0) in
  let i5 = ga_put64(ctx, 400, 0) + ga_put64(ctx, 408, 0) + ga_put64(ctx, 424, 0) + ga_put64(ctx, 432, 0) in
  let i6 = iterate(ga_def_ht_clear_step, 131072, 0, mem + 25559040 + ((i4 + i5) & 0)) in
  let iq = ga_sb(mem + 4096, 0, 46) + ga_sb(mem + 4096, 1, 0) in
  let wctx = iterate(ga_walk_step, 4096, ctx + ((i0 + i1 + i2 + i3 + i6 + iq) & 0), dbuf) in
  let p = mem + 2048 in
  let umk = sys_mkdirat(0 - 100, ga_path_evo_dir(p), 493) in
  let rchk = ga_fd_exists(sys_openat(0 - 100, ga_path_kind(p, 1), 0, 0)) in
  let urinit = rchk == 1 ? (
    let rfd0 = sys_openat(0 - 100, ga_path_kind(p, 1), 577, 420) in
    rfd0 < 0 ? 1 : (let rw = sys_write(rfd0, "# id\tstatus\ttarget_path\tgate\tgoal\tmetric_target\n", 48) in let rc0 = sys_close(rfd0) in (rw + rc0) & 0)
  ) : 0 in
  let rfd = sys_openat(0 - 100, ga_path_kind(p, 1), 0, 0) in
  let rn = rfd >= 0 ? sys_read(rfd, rm_buf, 262000) : 0 in
  let rcl = rfd >= 0 ? sys_close(rfd) : 0 in
  let rst = mem + 512 in
  let rtbuf = mem + 768 in
  let ru0 = ga_put64(rst, 0, rn) + ga_put64(rst, 8, 0) + ga_put64(rst, 16, 0) + ga_put64(rst, 24, 0) in
  let ru1 = ga_put64(rst, 32, 0) + ga_put64(rst, 40, 1) + ga_put64(rst, 48, rtbuf) + ga_put64(rst, 56, 0) in
  let ru2 = ga_put64(rst, 64, 0) + ga_put64(rst, 72, 0) in
  let rres = rn > 0 ? iterate(ga_check_step, rn, rst + ((ru0 + ru1 + ru2) & 0), rm_buf) : rst in
  let dang = ga_get64(rres, 32) in
  let rdone = ga_get64(rres, 56) in
  let ropen = ga_get64(rres, 64) in
  let sfd = sys_openat(0 - 100, ga_path_kind(p, 4), 577, 420) in
  let ws = sfd < 0 ? 1 : (
    let wh = sys_write(sfd, "# location\tfunction\tsignature\teffect\tdoc\n", 41) in
    let sl = ga_get64(wctx, 80) in
    let wb = sl > 0 ? sys_write(sfd, sym_buf, sl) : 0 in
    let scl = sys_close(sfd) in
    (wh + wb + scl) & 0
  ) in
  let raw_len = ga_get64(wctx, 472) in
  let ur = ga_put64(wctx, 416, raw_len) + ga_put64(wctx, 400, 0) + ga_put64(wctx, 408, 0) in
  let fctx = raw_len > 0 ? iterate(ga_filter_call_step, raw_len, wctx + (ur & 0), mem + 26607616) : wctx in
  let cfd = sys_openat(0 - 100, ga_path_kind(p, 5), 577, 420) in
  let wc = cfd < 0 ? 1 : (
    let whc = sys_write(cfd, "# callee\tcaller_loc\tcaller_fn\n", 30) in
    let cl = ga_get64(fctx, 448) in
    let wbc = cl > 0 ? sys_write(cfd, mem + 21364736, cl) : 0 in
    let ccl = sys_close(cfd) in
    (whc + wbc + ccl) & 0
  ) in
  let wsum = ga_emit_summary(fctx, rdone, ropen, dang, sc) in
  let wdebt = ga_emit_debt(wctx, dang, dt_buf, sc) in
  let wboot = ga_emit_boot(fctx, rdone, ropen, dang, rm_buf, rn) in
  let wout = sys_write(1, "GS_ATLAS_SYNC=OK gs_files=", 26) + ga_write_u64(1, ga_get64(wctx, 16), sc) +
             sys_write(1, " std=", 5) + ga_write_u64(1, ga_get64(wctx, 24), sc) +
             sys_write(1, " parts=", 7) + ga_write_u64(1, ga_get64(wctx, 32), sc) +
             sys_write(1, " foreign=", 9) + ga_write_u64(1, ga_get64(wctx, 40), sc) +
             sys_write(1, " symbols=", 9) + ga_write_u64(1, ga_get64(wctx, 48), sc) +
             sys_write(1, " docs=", 6) + ga_write_u64(1, ga_get64(wctx, 56), sc) +
             sys_write(1, " debt_tags=", 11) + ga_write_u64(1, ga_get64(wctx, 64), sc) +
             sys_write(1, " callers=", 9) + ga_write_u64(1, ga_get64(fctx, 432), sc) +
             sys_write(1, " dangling=", 10) + ga_write_u64(1, dang, sc) +
             sys_write(1, "\n", 1) in
  let err = ws + wc + wsum + wdebt + wboot + (dang > 0 ? 1 : 0) in
  let nr = ga_notify_gsd_reload(mem) in
  (err > 0 ? 1 : 0) + ((umk + urinit + rcl + wout + nr) & 0);

/// Try hot-reload notification on one AF_UNIX path (0=/run/gsd/gsd.sock, 1=/run/gsd/gsd-ipc.sock).
effect(mmap, net_tcp, read, write, close) fn ga_try_reload_sock(mem:int, is_ipc:int) -> int =
  let sa = mem + 2560 in
  let u0 = buf_set_byte(sa, 0, 1) + buf_set_byte(sa, 1, 0) in
  let p = sa + 2 in
  let u1 = buf_set_byte(p, 0, 47) + buf_set_byte(p, 1, 114) + buf_set_byte(p, 2, 117) + buf_set_byte(p, 3, 110) +
           buf_set_byte(p, 4, 47) + buf_set_byte(p, 5, 103) + buf_set_byte(p, 6, 115) + buf_set_byte(p, 7, 100) +
           buf_set_byte(p, 8, 47) + buf_set_byte(p, 9, 103) + buf_set_byte(p, 10, 115) + buf_set_byte(p, 11, 100) in
  let u2 = is_ipc == 0 ? (
           buf_set_byte(p, 12, 46) + buf_set_byte(p, 13, 115) + buf_set_byte(p, 14, 111) + buf_set_byte(p, 15, 99) +
           buf_set_byte(p, 16, 107) + buf_set_byte(p, 17, 0)) : (
           buf_set_byte(p, 12, 45) + buf_set_byte(p, 13, 105) + buf_set_byte(p, 14, 112) + buf_set_byte(p, 15, 99) +
           buf_set_byte(p, 16, 46) + buf_set_byte(p, 17, 115) + buf_set_byte(p, 18, 111) + buf_set_byte(p, 19, 99) +
           buf_set_byte(p, 20, 107) + buf_set_byte(p, 21, 0)) in
  let alen = is_ipc == 0 ? 20 : 24 in
  let fd = sys_socket(1, 1, 0) in
  fd < 0 ? (0 + ((u0 + u1 + u2) & 0)) : (
    let rc = sys_connect(fd, sa + ((u0 + u1 + u2) & 0), alen) in
    let w = rc == 0 ? sys_write(fd, "ATLAS_RELOAD\n", 13) : 0 in
    let r = (rc == 0 && w > 0) ? sys_read(fd, mem + 2816, 128) : 0 in
    let ok = (rc == 0 && w > 0 && r >= 2 && (buf_byte(mem + 2816, 0) & 255) != 69) ? 1 : 0 in
    let cl = sys_close(fd) in
    ok + (cl & 0)
  );

/// Best-effort hot-reload notification: primary /run/gsd/gsd.sock, fallback /run/gsd/gsd-ipc.sock.
effect(mmap, net_tcp, read, write, close) fn ga_notify_gsd_reload(mem:int) -> int =
  let ok0 = ga_try_reload_sock(mem, 0) in
  let ok1 = ok0 == 1 ? 1 : ga_try_reload_sock(mem, 1) in
  ok1 & 0;

/// CLI entry point for gs-atlas.
effect(mmap, fs_ro, fs_rw, net_tcp, read, write, close) fn main() -> int =
  let mem = sys_mmap_rw(41943040) in
  let buf = mem + 4096 in
  let p = mem + 2048 in
  let ac = cli_argc() in
  let cmd = ga_cmd_id(ac) in
  let rc =
    cmd == 0 ? ga_cat_fd(sys_openat(0 - 100, ga_path_kind(p, 0), 0, 0), buf, 65535) :
    cmd == 1 ? ga_cat_fd(sys_openat(0 - 100, ga_path_kind(p, 1), 0, 0), buf, 65535) :
    cmd == 2 ? ga_cat_fd(sys_openat(0 - 100, ga_path_kind(p, 2), 0, 0), buf, 65535) :
    cmd == 3 ? ga_cat_fd(sys_openat(0 - 100, ga_path_kind(p, 3), 0, 0), buf, 65535) :
    cmd == 4 ? ga_do_find(ac, mem, buf) :
    cmd == 5 ? ga_do_check(mem, buf) :
    cmd == 6 ? ga_do_sync(mem) :
    (let w = sys_write(2, "usage: gs-atlas {boot|sync|roadmap|debt|summary|find <q>|check}\n", 64) in 2 + (w & 0)) in
  sys_exit(rc);
