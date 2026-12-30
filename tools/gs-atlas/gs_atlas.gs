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
//   gs-atlas unused           (zero-ref / dead-file candidates with quarantine timestamps)
//   gs-atlas --gc-unused [--dry-run|--apply] [--grace-hours N] (grace-period auto-GC)

/// Write single byte into mmap buffer.
effect(mmap) fn ga_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Read unsigned byte from mmap buffer.
effect(mmap) fn ga_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// Store 64-bit little-endian integer into buffer (native u64 intrinsic).
effect(mmap) fn ga_put64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;


/// Copy 8-byte word step for iterate (u64 fast path).
effect(mmap) fn ga_cpy8_step(dst:int, i:int, src:int) -> int =
  let o = i * 8 in let u = buf_set_u64(dst, o, buf_u64(src, o)) in
  dst + (u & 0);

/// Copy byte step for iterate.
effect(mmap) fn ga_cpy_step(dst:int, i:int, src:int) -> int =
  let u = ga_sb(dst, i, buf_byte(src, i)) in dst + (u & 0);

/// Copy n bytes from src to dst using u64 words + 0..7B tail.
effect(mmap) fn ga_memcpy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  (dst < src && dst + n > src) ? (iterate(ga_cpy_step, n, dst, src) & 0) :
  n < 8 ? (
    let u0 = ga_sb(dst, 0, buf_byte(src, 0)) in
    let u1 = n > 1 ? ga_sb(dst, 1, buf_byte(src, 1)) : 0 in
    let u2 = n > 2 ? ga_sb(dst, 2, buf_byte(src, 2)) : 0 in
    let u3 = n > 3 ? ga_sb(dst, 3, buf_byte(src, 3)) : 0 in
    let u4 = n > 4 ? ga_sb(dst, 4, buf_byte(src, 4)) : 0 in
    let u5 = n > 5 ? ga_sb(dst, 5, buf_byte(src, 5)) : 0 in
    let u6 = n > 6 ? ga_sb(dst, 6, buf_byte(src, 6)) : 0 in
    (u0 + u1 + u2 + u3 + u4 + u5 + u6) & 0
  ) :
  n <= 16 ? (
    let u0 = buf_set_u64(dst, 0, buf_u64(src, 0)) in
    let u1 = n > 8 ? buf_set_u64(dst, n - 8, buf_u64(src, n - 8)) : 0 in
    (u0 + u1) & 0
  ) :
  n <= 24 ? (
    let u0 = buf_set_u64(dst, 0, buf_u64(src, 0)) in
    let u1 = buf_set_u64(dst, 8, buf_u64(src, 8)) in
    let u2 = n > 16 ? buf_set_u64(dst, n - 8, buf_u64(src, n - 8)) : 0 in
    (u0 + u1 + u2) & 0
  ) : (
    let words = n >> 3 in let tail = n & 7 in
    let r0 = iterate(ga_cpy8_step, words, dst, src) in let base = words * 8 in
    let r1 = tail > 0 ? buf_set_u64(dst, n - 8, buf_u64(src, n - 8)) : 0 in
    (r0 + r1) & 0
  );

/// Append n bytes from src into (buf, len_slot_addr) with cap check.
effect(mmap) fn ga_append(buf:int, len_ptr:int, cap:int, src:int, n:int) -> int =
  let cur = buf_u64(len_ptr, 0) in
  (n <= 0 || cur + n >= cap) ? 0 : (
    let u0 = ga_memcpy(buf + cur, src, n) in let u1 = ga_put64(len_ptr, 0, cur + n) in
    (u0 + u1) & 0
  );

/// Append single byte into (buf, len_ptr).
effect(mmap) fn ga_append_b(buf:int, len_ptr:int, cap:int, ch:int) -> int =
  let cur = buf_u64(len_ptr, 0) in
  cur + 1 >= cap ? 0 : (
    let u0 = ga_sb(buf, cur, ch) in let u1 = ga_put64(len_ptr, 0, cur + 1) in
    (u0 + u1) & 0
  );

/// Measure NUL-terminated string length step.
effect(mmap) fn ga_slen_step(st:int, i:int, s:int) -> int =
  let done = buf_u64(st, 8) in
  done == 1 ? st : (
    buf_byte(s, i) == 0 ? (let u = ga_put64(st, 8, 1) in st + (u & 0)) :
                       (let u = ga_put64(st, 0, buf_u64(st, 0) + 1) in st + (u & 0))
  );

/// Compute NUL-terminated string length using 16B scratch slot.
effect(mmap) fn ga_strlen(s:int, max_n:int, st:int) -> int =
  let u0 = ga_put64(st, 0, 0) in let u1 = ga_put64(st, 8, 0) in
  let r = iterate(ga_slen_step, max_n, st + ((u0 + u1) & 0), s) in
  buf_u64(r, 0);

/// Decimal digit extraction step.
effect(mmap) fn ga_u64_div_step(st:int, i:int, tmp:int) -> int =
  let v = buf_u64(st, 0) in let cnt = buf_u64(st, 8) in
  (v == 0 && cnt > 0) ? st : (
    let d = v % 10 in let nv = v / 10 in
    let u0 = ga_sb(tmp, cnt, 48 + d) in let u1 = ga_put64(st, 0, nv) in
    let u2 = ga_put64(st, 8, cnt + 1) in
    st + ((u0 + u1 + u2) & 0)
  );

/// Reverse decimal digits into destination buffer.
effect(mmap) fn ga_u64_rev_step(st:int, i:int, tmp:int) -> int =
  let cnt = buf_u64(st, 8) in let dst = buf_u64(st, 16) in
  let u = ga_sb(dst, i, buf_byte(tmp, (cnt - 1) - i)) in
  st + (u & 0);

/// Append non-negative integer v as decimal ASCII into (buf, len_ptr).
effect(mmap) fn ga_append_u64(buf:int, len_ptr:int, cap:int, v:int, sc:int) -> int =
  let cur = buf_u64(len_ptr, 0) in
  cur + 24 >= cap ? 0 : (
    let nv = v < 0 ? 0 : v in
    nv < 10 ? (
      (ga_sb(buf, cur, 48 + nv) + ga_put64(len_ptr, 0, cur + 1)) & 0
    ) : nv < 100 ? (
      let d1 = nv / 10 in
      (ga_sb(buf, cur, 48 + d1) + ga_sb(buf, cur + 1, 48 + (nv - d1 * 10)) + ga_put64(len_ptr, 0, cur + 2)) & 0
    ) : nv < 1000 ? (
      let d2 = nv / 100 in let r2 = nv - d2 * 100 in let d1 = r2 / 10 in
      (ga_sb(buf, cur, 48 + d2) + ga_sb(buf, cur + 1, 48 + d1) + ga_sb(buf, cur + 2, 48 + (r2 - d1 * 10)) + ga_put64(len_ptr, 0, cur + 3)) & 0
    ) : nv < 10000 ? (
      let d3 = nv / 1000 in let r3 = nv - d3 * 1000 in let d2 = r3 / 100 in let r2 = r3 - d2 * 100 in let d1 = r2 / 10 in
      (ga_sb(buf, cur, 48 + d3) + ga_sb(buf, cur + 1, 48 + d2) + ga_sb(buf, cur + 2, 48 + d1) + ga_sb(buf, cur + 3, 48 + (r2 - d1 * 10)) + ga_put64(len_ptr, 0, cur + 4)) & 0
    ) : (
      let st = sc in let tmp = sc + 32 in
      let u0 = ga_put64(st, 0, nv) in let u1 = ga_put64(st, 8, 0) in
      let r = iterate(ga_u64_div_step, 20, st + ((u0 + u1) & 0), tmp) in let cnt = buf_u64(r, 8) in
      let u2 = ga_put64(r, 16, buf + cur) in let r2 = iterate(ga_u64_rev_step, cnt, r + (u2 & 0), tmp) in
      let u3 = ga_put64(len_ptr, 0, cur + cnt) in
      (r2 + u3) & 0
    )
  );

/// Write non-negative integer v as decimal ASCII directly to fd.
effect(mmap, fs_rw) fn ga_write_u64(fd:int, v:int, sc:int) -> int =
  let lp = sc + 64 in let ob = sc + 80 in
  let u0 = ga_put64(lp, 0, 0) in let u1 = ga_append_u64(ob, lp, 32, v, sc) in
  let n = buf_u64(lp, 0) in let w = sys_write(fd, ob, n) in
  (u0 + u1 + w) & 0;

/// Print already-opened fd to stdout and close it.
effect(mmap, fs_ro, fs_rw) fn ga_cat_fd(fd:int, buf:int, cap:int) -> int =
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, cap) in let cl = sys_close(fd) in
    n <= 0 ? (1 + (cl & 0)) : (
      let w = sys_write(1, buf, n) in
      w < 0 ? 1 : 0
    )
  );

/// Write "evolution" NUL-terminated path into p.
effect(mmap) fn ga_path_evo_dir(p:int) -> int =
  let a = buf_set_u64(p, 0, 8028075858443859557) + buf_set_u64(p, 8, 110) in
  p + (a & 0);

/// Write "evolution/atlas-" prefix (16B) into p.
effect(mmap) fn ga_path_prefix(p:int) -> int =
  (buf_set_u64(p, 0, 8028075858443859557) + buf_set_u64(p, 8, 3275068472465370990)) & 0;

/// Build NUL-terminated path: 0=boot.txt, 1=roadmap.tsv, 2=debt.tsv, 3=summary.tsv, 4=symbols.tsv, 5=callers.tsv, 6=unused.tsv.
effect(mmap) fn ga_path_kind(p:int, k:int) -> int =
  let u = ga_path_prefix(p) in
  let r =
    k == 0 ? (buf_set_u64(p, 16, 8392585648475696994) + buf_set_byte(p, 24, 0)) :
    k == 1 ? (buf_set_u64(p, 16, 3346281645599715186) + buf_set_u64(p, 24, 7762804)) :
    k == 2 ? (buf_set_u64(p, 16, 8535293461667145060) + buf_set_byte(p, 24, 0)) :
    k == 3 ? (buf_set_u64(p, 16, 3348833560699958643) + buf_set_u64(p, 24, 7762804)) :
    k == 5 ? (buf_set_u64(p, 16, 3347144728002716003) + buf_set_u64(p, 24, 7762804)) :
    k == 6 ? (buf_set_u64(p, 16, 8371739144219881077) + buf_set_u64(p, 24, 30323)) :
             (buf_set_u64(p, 16, 3347138173714921843) + buf_set_u64(p, 24, 7762804)) in
  p + ((u + r) & 0);

/// Check whether an openat fd succeeded and close it; returns 0 if exists, 1 if missing.
effect(mmap, fs_ro, fs_rw) fn ga_fd_exists(fd:int) -> int =
  fd < 0 ? 1 : (let cl = sys_close(fd) in (cl & 0));

/// Return 1 when current working directory contains a .git directory or gitdir file.
effect(mmap, fs_ro, close) fn ga_cwd_has_git(p:int) -> int =
  let u = buf_set_byte(p, 0, 46) + buf_set_byte(p, 1, 103) + buf_set_byte(p, 2, 105) + buf_set_byte(p, 3, 116) + buf_set_byte(p, 4, 0) in
  let fd = sys_openat(0 - 100, p + (u & 0), 655360, 0) in
  fd < 0 ? 0 : (let cl = sys_close(fd) in 1 + (cl & 0));

/// Build NUL-terminated "<src>.tmp" inside dst (max 58 bytes before suffix) and return dst.
effect(mmap) fn ga_tmp_path(dst:int, src:int, sc:int) -> int =
  let n = ga_strlen(src, 58, sc) in
  let u0 = ga_memcpy(dst, src, n) in
  let u1 = buf_set_byte(dst, n, 46) + buf_set_byte(dst, n + 1, 116) + buf_set_byte(dst, n + 2, 109) + buf_set_byte(dst, n + 3, 112) + buf_set_byte(dst, n + 4, 0) in
  dst + ((u0 + u1) & 0);

/// Build NUL-terminated staging path "evolution/atlas-<kind>.tmp" at mem+47710000+(k*64).
effect(mmap) fn ga_path_tmp_kind(mem:int, k:int) -> int =
  let sc = mem + 1052672 + 16384 in
  let src = ga_path_kind(mem + 2048, k) in
  ga_tmp_path(mem + 47710000 + (k * 64), src, sc);

/// Flush and close a staged temp fd; returns 0 on success, 1 on error.
effect(fs_rw, fsync, close) fn ga_stage_finish(fd:int) -> int =
  fd < 0 ? 1 : (
    let fs = sys_fsync(fd) in
    let cl = sys_close(fd) in
    (fs < 0 || cl < 0) ? 1 : 0
  );

/// Atomically rename tmp->dst when ok==1, otherwise unlink tmp. Returns 0 on success, 1 on rename failure.
effect(mmap, fs_ro, fs_rw, rename, unlinkat) fn ga_commit_or_abort(ok:int, tmp:int, dst:int) -> int =
  ok == 1 ? (
    let rn = sys_rename(tmp, dst) in
    rn == 0 ? 0 : (let _u = sys_unlinkat(0 - 100, tmp, 0) in 1 + (_u & 0))
  ) : (
    let _u = sys_unlinkat(0 - 100, tmp, 0) in (_u & 0)
  );

/// Write buffer via tmp+fsync+rename so readers never observe a half-written file. Returns 0 on success, 1 on error.
effect(mmap, fs_ro, fs_rw, fsync, close, rename, unlinkat) fn ga_atomic_commit_fd(fd:int, tmp:int, dst:int, wr_ok:int) -> int =
  let fin = ga_stage_finish(fd) in
  let ok = (wr_ok == 1 && fin == 0) ? 1 : 0 in
  let rc = ga_commit_or_abort(ok, tmp, dst) in
  ok == 1 ? rc : 1;

/// Subcommand dispatch: 0=boot, 1=roadmap, 2=debt, 3=summary, 4=find, 5=check, 6=sync, 7=unused, 8=--gc-unused, 9=--check-orphan, 10=unknown.
effect(mmap) fn ga_cmd_id(ac:int) -> int =
  ac < 2 ? 0 : (
    let p = cli_argv_ptr(1) in let c0 = buf_byte(p, 0) in
    let c1 = buf_byte(p, 1) in
    (c0 == 98 && c1 == 111) ? 0 :
    (c0 == 114 && c1 == 111) ? 1 :
    (c0 == 100 && c1 == 101) ? 2 :
    (c0 == 115 && c1 == 117) ? 3 :
    (c0 == 102 && c1 == 105) ? 4 :
    (c0 == 99 && c1 == 104) ? 5 :
    (c0 == 115 && c1 == 121) ? 6 :
    (c0 == 117 && c1 == 110) ? 7 :
    (c0 == 45 && c1 == 45 && buf_byte(p, 2) == 103 && buf_byte(p, 3) == 99) ? 8 :
    ga_og_is_check_orphan(p) == 1 ? 9 :
    ga_og_is_check_orphans_batch(p) == 1 ? 31 :
    ga_rm_is_flag(p) == 1 ? 10 :
    (c0 == 101 && c1 == 120 && buf_u64(p, 2) == 29400259774735205) ? 11 :
    (buf_u64(p, 0) == 32495402258030947) ? 12 :
    (c0 == 105 && c1 == 109 && buf_byte(p, 2) == 112 && buf_byte(p, 3) == 97 &&
     buf_byte(p, 4) == 99 && buf_byte(p, 5) == 116 && buf_byte(p, 6) == 0) ? 13 :
    (buf_u64(p, 0) == 8386654075301556067 && buf_u64(p, 1) == 32760367481646703) ? 14 :
    (c0 == 101 && c1 == 100 && buf_u64(p, 2) == 7306934683318449257 && buf_u64(p, 4) == 32762592273462317) ? 15 :
    (c0 == 113 && c1 == 117 && buf_byte(p, 2) == 101 && buf_byte(p, 3) == 114 && buf_byte(p, 4) == 121 && buf_byte(p, 5) == 0) ? 16 :
    ((c0 == 110 && c1 == 101 && buf_byte(p, 2) == 120 && buf_byte(p, 3) == 116 && buf_byte(p, 4) == 0) ||
     (c0 == 101 && c1 == 110 && buf_byte(p, 2) == 116 && buf_byte(p, 3) == 101 && buf_byte(p, 4) == 114 && buf_byte(p, 5) == 0) ||
     (c0 == 99 && c1 == 111 && buf_byte(p, 2) == 110 && buf_byte(p, 3) == 110 && buf_byte(p, 4) == 101 && buf_byte(p, 5) == 99 && buf_byte(p, 6) == 116 && buf_byte(p, 7) == 0)) ? 17 :
    (c0 == 108 && c1 == 105 && buf_u64(p, 2) == 3271139878848652646 && buf_u64(p, 8) == 30227109702217061) ? 18 :
    (c0 == 108 && c1 == 105 && buf_u64(p, 2) == 3271139878848652646 && buf_u64(p, 10) == 8391162081330357619 && buf_u64(p, 11) == 32777976880196709) ? 19 :
    (c0 == 99 && c1 == 108 && buf_byte(p, 2) == 97 && buf_byte(p, 3) == 105 && buf_byte(p, 4) == 109 && buf_byte(p, 5) == 0) ? 20 :
    (c0 == 114 && c1 == 101 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 117 && buf_byte(p, 4) == 109 && buf_byte(p, 5) == 101 && buf_byte(p, 6) == 0) ? 21 :
    (c0 == 114 && c1 == 101 && buf_byte(p, 2) == 110 && buf_byte(p, 3) == 101 && buf_byte(p, 4) == 119 && buf_byte(p, 5) == 0) ? 26 :
    (buf_u64(p, 0) == 30806569477107555) ? 22 :
    (c0 == 108 && c1 == 101 && buf_byte(p, 2) == 97 && buf_byte(p, 3) == 115 && buf_byte(p, 4) == 101 && buf_byte(p, 5) == 115 && buf_byte(p, 6) == 0) ? 23 :
    (c0 == 97 && c1 == 99 && buf_byte(p, 2) == 99 && buf_byte(p, 3) == 101 && buf_byte(p, 4) == 112 && buf_byte(p, 5) == 116 && buf_byte(p, 6) == 0) ? 24 :
    (c0 == 97 && c1 == 99 && buf_byte(p, 2) == 99 && buf_byte(p, 3) == 101 && buf_byte(p, 4) == 112 && buf_byte(p, 5) == 116 && buf_byte(p, 6) == 45 && buf_byte(p, 7) == 115 && buf_byte(p, 8) == 116 && buf_byte(p, 9) == 97 && buf_byte(p, 10) == 116 && buf_byte(p, 11) == 117 && buf_byte(p, 12) == 115 && buf_byte(p, 13) == 0) ? 25 :
    (c0 == 112 && c1 == 114 && buf_byte(p, 2) == 111 && buf_byte(p, 3) == 106 && buf_byte(p, 4) == 101 && buf_byte(p, 5) == 99 && buf_byte(p, 6) == 116 && buf_byte(p, 7) == 0) ? 27 :
    ga_zf_is_critic(p) == 1 ? 28 :
    ga_zf_is_loop(p) == 1 ? 29 :
    ga_zf_is_selftest(p) == 1 ? 30 : 99
  );

// --- Roadmap check step (reused by check and sync) ---
/// Iteration step checking one atlas entry line against filesystem state.
effect(mmap, fs_ro, fs_rw) fn ga_check_step(st:int, i:int, buf:int) -> int =
  let c = buf_byte(buf, i) in let lstart = buf_u64(st, 40) in
  let is_c = lstart == 1 ? ((c == 35 || c == 10) ? 1 : 0) : buf_u64(st, 24) in let col = lstart == 1 ? 0 : buf_u64(st, 8) in
  let tlen = lstart == 1 ? 0 : buf_u64(st, 16) in let tbuf = buf_u64(st, 48) in
  let dangling = buf_u64(st, 32) in let dcnt = buf_u64(st, 56) in
  let ocnt = buf_u64(st, 64) in let st_c0 = lstart == 1 ? 0 : buf_u64(st, 72) in
  let ipcnt = buf_u64(st, 80) in let rvcnt = buf_u64(st, 88) in
  let blcnt = buf_u64(st, 96) in let v10 = buf_u64(st, 104) in
  let n_stc0 = (is_c == 0 && col == 1 && st_c0 == 0 && c != 9 && c != 10) ? c : st_c0 in
  let n_col = c == 9 ? (col + 1) : col in
  let n_v10 = (n_col >= 9) ? 1 : v10 in
  let u_cap = (is_c == 0 && col == 2 && c != 9 && c != 10 && tlen < 240) ? ga_sb(tbuf, tlen, c) : 0 in
  let ntlen = (is_c == 0 && col == 2 && c != 9 && c != 10 && tlen < 240) ? (tlen + 1) : tlen in
  let do_chk = (is_c == 0 && col == 2 && (c == 9 || c == 10) && ntlen > 0) ? 1 : 0 in let u_nul = do_chk == 1 ? buf_set_byte(tbuf, ntlen, 0) : 0 in
  let fd = do_chk == 1 ? sys_openat(0 - 100, tbuf, 131072, 0) : 0 in let bad = (do_chk == 1 && fd < 0) ? 1 : 0 in
  let u_cl = (do_chk == 1 && fd >= 0) ? sys_close(fd) : 0 in
  let u_err = bad == 1 ? (
    let e0 = (let _edc_m1 = "E_ATLAS_DANGLING_REF\n  WHAT: Missing roadmap target path " in sys_write(2, _edc_m1, 57)) in
    let e1 = sys_write(2, tbuf, ntlen) in
    let e2 = (let _edc_f2 = "\n  WHY:  Code-bound roadmap targets must exist on disk (Invariant #2/#3).\n  FIX:  Create/restore the path or update evolution/atlas-roadmap.tsv.\n" in sys_write(2, _edc_f2, 145)) in
    (e0 + e1 + e2) & 0
  ) : 0 in
  let nl = c == 10 ? 1 : 0 in
  let add_done = (nl == 1 && is_c == 0 && n_stc0 == 68) ? 1 : 0 in
  let add_ip = (nl == 1 && is_c == 0 && n_stc0 == 73) ? 1 : 0 in
  let add_rv = (nl == 1 && is_c == 0 && n_stc0 == 82) ? 1 : 0 in
  let add_bl = (nl == 1 && is_c == 0 && n_stc0 == 66) ? 1 : 0 in
  let add_open = (nl == 1 && is_c == 0 && n_stc0 == 79) ? 1 : 0 in
  let u0 = ga_put64(st, 8, nl == 1 ? 0 : n_col) in let u1 = ga_put64(st, 16, nl == 1 ? 0 : ntlen) in
  let u2 = ga_put64(st, 24, is_c) in let u3 = ga_put64(st, 32, dangling + bad) in
  let u4 = ga_put64(st, 40, nl) in let u5 = ga_put64(st, 56, dcnt + add_done) in
  let u6 = ga_put64(st, 64, ocnt + add_open) in let u7 = ga_put64(st, 72, nl == 1 ? 0 : n_stc0) in
  let u8 = ga_put64(st, 80, ipcnt + add_ip) + ga_put64(st, 88, rvcnt + add_rv) +
           ga_put64(st, 96, blcnt + add_bl) + ga_put64(st, 104, n_v10) in
  st + ((u_cap + u_nul + u_cl + u_err + u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8) & 0);

/// Verify .gs-cache/gs-atlas-sync.fp matches the live .gs tree fingerprint.
/// When require_fp==0 and .fp is absent (fresh clone), returns 0; otherwise fails closed on mismatch or missing outputs.
effect(mmap, fs_ro, fs_rw) fn ga_check_freshness(mem:int, require_fp:int) -> int =
  let ffd = sys_openat(0 - 100, ga_fp_cache_path(mem + 4770256), 131072, 0) in
  ffd < 0 ? (
    require_fp == 1 ? (
      let w = (let _edc_m3 = "E_ATLAS_STALE\n  WHAT: Missing .gs-cache/gs-atlas-sync.fp freshness fingerprint.\n  WHY:  Strict freshness check (--fresh) requires a synced snapshot fingerprint.\n  FIX:  Run gs-atlas sync to atomically rebuild evolution/atlas-*.\n" in sys_write(2, _edc_m3, 228)) in
      1 + (w & 0)
    ) : 0
  ) : (
    let rbuf = mem + 4770512 in
    let fn_n = sys_read(ffd, rbuf, 160) in let fcl = sys_close(ffd) in
    let ctx = mem + 1024 in let dbuf = mem + 1052672 + 32768 in
    let i0 = ga_put64(ctx, 0, 0) + ga_put64(ctx, 8, 1) + ga_put64(ctx, 16, 0) + ga_put64(ctx, 24, 0) in
    let i1 = ga_put64(ctx, 32, 0) + ga_put64(ctx, 40, 0) + ga_put64(ctx, 144, mem) + ga_put64(ctx, 488, 0) in
    let iq = buf_set_byte(mem + 4096, 0, 46) + buf_set_byte(mem + 4096, 1, 0) in
    let wctx0 = iterate(ga_walk_step, 4096, ctx + ((i0 + i1 + iq + fcl) & 0), dbuf) in
    let pcnt = buf_u64(wctx0, 488) in
    let ord = mem + 195166208 in
    let wctx1 = pcnt > 1 ? ga_msort_all(wctx0, ord, mem + 195198976, pcnt) : wctx0 in
    let is_v1 = (fn_n == 112 && buf_u64(rbuf, 0) == 5139525221647025713) ? 1 : 0 in
    let is_v2 = (fn_n == 128 && buf_u64(rbuf, 0) == 5139525221647025714) ? 1 : 0 in
    let fp_ok = (is_v1 == 1 || is_v2 == 1) ? ga_fp_compute(mem, ord, pcnt + (wctx1 & 0), is_v1) : 0 in
    let st = mem + 47700000 in
    let out_ok = ga_fp_outputs_ok(mem) in
    let ok = ((is_v1 == 1 || is_v2 == 1) && out_ok == 1 && fp_ok == 1 &&
              buf_u64(rbuf, 8) == pcnt &&
              buf_u64(rbuf, 16) == buf_u64(st, 384) &&
              buf_u64(rbuf, 24) == buf_u64(st, 392)) ? 1 : 0 in
    ok == 1 ? 0 : (
      let w = (let _edc_m4 = "E_ATLAS_STALE\n  WHAT: Live .gs tree fingerprint does not match .gs-cache/gs-atlas-sync.fp.\n  WHY:  Atlas must stay fresh across add/edit/rename/delete changes (no stale/ghost symbols).\n  FIX:  Run gs-atlas sync to atomically rebuild evolution/atlas-*.\n" in sys_write(2, _edc_m4, 252)) in
      1 + (w & 0)
    )
  );

/// Return 1 if argv[2..ac-1] contains "--fresh".
effect(mmap) fn ga_has_fresh_flag(ac:int) -> int = ac < 3 ? 0 : iterate(ga_has_flag_step, ac - 2, 0, 114);

/// Return 1 if comment body fbuf[p1..p1+dlen0) begins with a banner rule ("---" or "===").
effect(mmap) fn ga_is_banner_doc(fbuf:int, p1:int, dlen0:int) -> int =
  dlen0 < 3 ? 0 : (
    let b0 = buf_byte(fbuf, p1) in let b1 = buf_byte(fbuf, p1 + 1) in let b2 = buf_byte(fbuf, p1 + 2) in
    ((b0 == 45 && b1 == 45 && b2 == 45) || (b0 == 61 && b1 == 61 && b2 == 61)) ? 1 : 0
  );

/// Emit one offending line location for the live doc-coverage gate (capped at 20 lines).
effect(mmap, fs_rw) fn ga_doc_report(dctx:int, lno:int, is_banner:int) -> int =
  let shown = buf_u64(dctx, 104) in
  shown >= 20 ? 0 : (
    let cp = buf_u64(dctx, 0) in let cpl = buf_u64(dctx, 8) in let sc = buf_u64(dctx, 88) in
    let u0 = ga_put64(dctx, 104, shown + 1) in
    let w = is_banner == 1 ? (
      (let _edc_m5 = "E_ATLAS_DOC_BANNER_ONLY " in sys_write(2, _edc_m5, 24)) + sys_write(2, cp, cpl) +
      (let _edc_f6 = ":" in sys_write(2, _edc_f6, 1)) + ga_write_u64(2, lno, sc) +
      (let _edc_f7 = " (banner at :" in sys_write(2, _edc_f7, 13)) + ga_write_u64(2, buf_u64(dctx, 56), sc) +
      (let _edc_f8 = ")\n" in sys_write(2, _edc_f8, 2))
    ) : (
      (let _edc_m9 = "E_ATLAS_DOC_MISSING " in sys_write(2, _edc_m9, 20)) + sys_write(2, cp, cpl) +
      (let _edc_f10 = ":" in sys_write(2, _edc_f10, 1)) + ga_write_u64(2, lno, sc) + (let _edc_f11 = "\n" in sys_write(2, _edc_f11, 1))
    ) in
    (u0 + w) & 0
  );

/// Check one source line fbuf[ls..le) for grounded docstrings and banner-only /// headers above fn / effect(...) fn.
effect(mmap, fs_rw) fn ga_doc_line(dctx:int, fbuf:int, ls:int, le:int) -> int =
  let sc = buf_u64(dctx, 88) in let lno = buf_u64(dctx, 16) in
  let s0 = (ls < le && buf_byte(fbuf, ls) == 32) ? (ls + 1) : ls in
  let s1 = (s0 < le && buf_byte(fbuf, s0) == 32) ? (s0 + 1) : s0 in
  let llen = le - s1 in
  llen <= 0 ? (ga_put64(dctx, 40, 0) + ga_put64(dctx, 48, 0)) & 0 : (
    let c0 = buf_byte(fbuf, s1) in let c1 = llen > 1 ? buf_byte(fbuf, s1 + 1) : 0 in
    (c0 == 47 && c1 == 47) ? (
      let c2 = llen > 2 ? buf_byte(fbuf, s1 + 2) : 0 in
      let is3 = c2 == 47 ? 1 : 0 in
      let p0 = is3 == 1 ? (s1 + 3) : (s1 + 2) in
      let p1 = (p0 < le && buf_byte(fbuf, p0) == 32) ? (p0 + 1) : p0 in
      let dlen0 = le - p1 in
      let fc = dlen0 > 0 ? buf_byte(fbuf, p1) : 0 in
      let is_ban = (is3 == 1 && ga_is_banner_doc(fbuf, p1, dlen0) == 1) ? 1 : 0 in
      is_ban == 1 ? (ga_put64(dctx, 40, 0) + ga_put64(dctx, 48, 1) + ga_put64(dctx, 56, lno)) & 0 :
      (dlen0 > 2 && fc != 61 && fc != 45) ? (ga_put64(dctx, 40, 1) + ga_put64(dctx, 48, 0)) & 0 :
      (ga_put64(dctx, 40, 0) & 0)
    ) : (
      let fn_pos = (c0 == 102 && c1 == 110 && llen > 2 && buf_byte(fbuf, s1 + 2) == 32) ? s1 :
                   (c0 == 101 && c1 == 102) ? ga_find_fn(fbuf, s1, le, sc) : (0 - 1) in
      fn_pos < 0 ? (
        let is_eff_only = (llen >= 7 && c0 == 101 && c1 == 102 && buf_byte(fbuf, s1 + 2) == 102) ? 1 : 0 in
        is_eff_only == 1 ? 0 : (ga_put64(dctx, 40, 0) + ga_put64(dctx, 48, 0)) & 0
      ) : (
        let name_s = fn_pos + 3 in let lp = ga_find_ch(fbuf, name_s, le, 40, sc) in
        lp <= name_s ? 0 : (
          let u_sym = ga_put64(dctx, 80, buf_u64(dctx, 80) + 1) in
          let doc_ok = buf_u64(dctx, 40) in let saw_ban = buf_u64(dctx, 48) in
          let u_bad = doc_ok == 1 ? 0 : (
            let ub = saw_ban == 1 ? (
              ga_put64(dctx, 72, buf_u64(dctx, 72) + 1) + ga_doc_report(dctx, lno, 1)
            ) : (
              ga_doc_report(dctx, lno, 0)
            ) in
            ga_put64(dctx, 64, buf_u64(dctx, 64) + 1) + ub
          ) in
          (u_sym + u_bad + ga_put64(dctx, 40, 0) + ga_put64(dctx, 48, 0)) & 0
        )
      )
    )
  );

/// Byte-level line boundary step for the live doc-coverage gate.
effect(mmap, fs_rw) fn ga_doc_byte_step(dctx:int, i:int, fbuf:int) -> int =
  let c = buf_byte(fbuf, i) in let flen = buf_u64(dctx, 32) in
  (c != 10 && i + 1 < flen) ? dctx : (
    let ls = buf_u64(dctx, 24) in let le0 = c == 10 ? i : (i + 1) in
    let le = (le0 > ls && buf_byte(fbuf, le0 - 1) == 13) ? (le0 - 1) : le0 in
    let u0 = ga_doc_line(dctx, fbuf, ls, le) in
    let u1 = ga_put64(dctx, 24, i + 1) + ga_put64(dctx, 16, buf_u64(dctx, 16) + 1) in
    dctx + ((u0 + u1) & 0)
  );

/// SWAR 8-byte word step skipping newline-free spans during the live doc-coverage gate.
effect(mmap, fs_rw) fn ga_doc_word_step(dctx:int, wi:int, fbuf:int) -> int =
  let o = wi * 8 in let flen = buf_u64(dctx, 32) in
  let w = buf_u64(fbuf, o) in let ones = 72340172838076673 in
  let x = w ^ (10 * ones) in let hit = (x - ones) & (0 - 1 - x) & (128 * ones) in
  let at_end = o + 8 >= flen ? 1 : 0 in
  (hit == 0 && at_end == 0) ? dctx : (
    let c0 = ga_doc_byte_step(dctx, o, fbuf) in
    let c1 = o + 1 < flen ? ga_doc_byte_step(c0, o + 1, fbuf) : c0 in
    let c2 = o + 2 < flen ? ga_doc_byte_step(c1, o + 2, fbuf) : c1 in
    let c3 = o + 3 < flen ? ga_doc_byte_step(c2, o + 3, fbuf) : c2 in
    let c4 = o + 4 < flen ? ga_doc_byte_step(c3, o + 4, fbuf) : c3 in
    let c5 = o + 5 < flen ? ga_doc_byte_step(c4, o + 5, fbuf) : c4 in
    let c6 = o + 6 < flen ? ga_doc_byte_step(c5, o + 6, fbuf) : c5 in
    o + 7 < flen ? ga_doc_byte_step(c6, o + 7, fbuf) : c6
  );

/// Tail-byte step for the live doc-coverage gate.
effect(mmap, fs_rw) fn ga_doc_tail_step(dctx:int, ti:int, fbuf:int) -> int =
  ga_doc_byte_step(dctx, buf_u64(dctx, 112) + ti, fbuf);

/// Scan one sorted .gs file for 100.0% grounded doc coverage and banner-only /// comments.
effect(mmap, fs_ro, fs_rw) fn ga_doc_file_step(dctx:int, i:int, ord:int) -> int =
  let mem = buf_u64(dctx, 120) in let idx = buf_u64(ord, i * 8) in
  let cpath = mem + 194117632 + (idx * 256) in let clen = ga_strlen(cpath, 250, mem + 1052672) in
  clen <= 0 ? dctx : (
    let fbuf = buf_u64(dctx, 96) in let fd = sys_openat(0 - 100, cpath, 131072, 0) in
    fd < 0 ? dctx : (
      let n = sys_read(fd, fbuf, 2097000) in let cl = sys_close(fd) in
      n <= 0 ? (dctx + (cl & 0)) : (
        let words = n >> 3 in let tail = n & 7 in
        let u0 = ga_put64(dctx, 0, cpath) + ga_put64(dctx, 8, clen) + ga_put64(dctx, 16, 1) + ga_put64(dctx, 24, 0) in
        let u1 = ga_put64(dctx, 32, n) + ga_put64(dctx, 40, 0) + ga_put64(dctx, 48, 0) + ga_put64(dctx, 112, words * 8) in
        let r0 = words > 0 ? iterate(ga_doc_word_step, words, dctx + ((cl + u0 + u1) & 0), fbuf) : (dctx + ((cl + u0 + u1) & 0)) in
        tail > 0 ? iterate(ga_doc_tail_step, tail, r0, fbuf) : r0
      )
    )
  );

/// Enforce 100.0% doc coverage and reject /// --- / /// === banner-only comments directly above fn / effect(...) fn.
effect(mmap, fs_ro, fs_rw) fn ga_check_doc_cov(mem:int) -> int =
  let ctx = mem + 1024 in let dbuf = mem + 1052672 + 32768 in
  let i0 = ga_put64(ctx, 0, 0) + ga_put64(ctx, 8, 1) + ga_put64(ctx, 16, 0) + ga_put64(ctx, 24, 0) in
  let i1 = ga_put64(ctx, 32, 0) + ga_put64(ctx, 40, 0) + ga_put64(ctx, 144, mem) + ga_put64(ctx, 488, 0) in
  let iq = buf_set_byte(mem + 4096, 0, 46) + buf_set_byte(mem + 4096, 1, 0) in
  let wctx0 = iterate(ga_walk_step, 4096, ctx + ((i0 + i1 + iq) & 0), dbuf) in
  let pcnt = buf_u64(wctx0, 488) in
  let ord = mem + 195166208 in
  let wctx1 = pcnt > 1 ? ga_msort_all(wctx0, ord, mem + 195198976, pcnt) : wctx0 in
  let dctx = mem + 1536 in
  let d0 = ga_put64(dctx, 64, 0) + ga_put64(dctx, 72, 0) + ga_put64(dctx, 80, 0) in
  let d1 = ga_put64(dctx, 88, mem + 1052672 + 16384) + ga_put64(dctx, 96, mem + 1183744) + ga_put64(dctx, 104, 0) + ga_put64(dctx, 120, mem) in
  let res = pcnt > 0 ? iterate(ga_doc_file_step, pcnt, dctx + ((wctx1 + d0 + d1) & 0), ord) : (dctx + ((wctx1 + d0 + d1) & 0)) in
  let undoc = buf_u64(res, 64) in let banners = buf_u64(res, 72) in let syms = buf_u64(res, 80) in
  let sc = buf_u64(res, 88) in
  (undoc == 0 && banners == 0) ? 0 : (
    let w = (let _edc_m12 = "E_ATLAS_DOC_COVERAGE symbols=" in sys_write(2, _edc_m12, 29)) + ga_write_u64(2, syms, sc) +
            (let _edc_f13 = " undocumented=" in sys_write(2, _edc_f13, 14)) + ga_write_u64(2, undoc, sc) +
            (let _edc_f14 = " banner_only=" in sys_write(2, _edc_f14, 13)) + ga_write_u64(2, banners, sc) +
            (let _edc_f15 = "\n  WHAT: One or more fn / effect(...) fn declarations lack a grounded /// docstring or have only a /// --- banner.\n  WHY:  Atlas enforces 100.0% grounded doc coverage (Invariant #2/#3).\n  FIX:  Add a real /// docstring line directly above each flagged function.\n" in sys_write(2, _edc_f15, 262)) in
    1 + (w & 0)
  );

/// Verify all atlas files exist, every roadmap target path resolves on disk, live tree is fresh when fingerprinted, and 100.0% doc coverage holds.
effect(mmap, fs_ro, fs_rw) fn ga_do_check(mem:int, buf:int) -> int =
  let p = mem + 2048 in let e0 = ga_fd_exists(sys_openat(0 - 100, ga_path_kind(p, 0), 131072, 0)) in
  let e1 = ga_fd_exists(sys_openat(0 - 100, ga_path_kind(p, 2), 131072, 0)) in
  let e2 = ga_fd_exists(sys_openat(0 - 100, ga_path_kind(p, 3), 131072, 0)) in
  let e3 = ga_fd_exists(sys_openat(0 - 100, ga_path_kind(p, 4), 131072, 0)) in let fd = sys_openat(0 - 100, ga_path_kind(p, 1), 131072, 0) in
  fd < 0 ? (let w = (let _edc_m16 = "E_ATLAS_MISSING_FILE\n  WHAT: Required evolution/atlas-* file is missing or empty.\n  WHY:  Single Living Atlas requires complete canonical tables (Invariant #2).\n  FIX:  Run gs-atlas sync to regenerate evolution/atlas-*.\n" in sys_write(2, _edc_m16, 220)) in 1 + (w & 0)) : (
    let n = sys_read(fd, buf, 65535) in let cl = sys_close(fd) in
    let miss = e0 + e1 + e2 + e3 in
    (n <= 0 || miss > 0) ? (let w = (let _edc_m17 = "E_ATLAS_MISSING_FILE\n  WHAT: Required evolution/atlas-* file is missing or empty.\n  WHY:  Single Living Atlas requires complete canonical tables (Invariant #2).\n  FIX:  Run gs-atlas sync to regenerate evolution/atlas-*.\n" in sys_write(2, _edc_m17, 220)) in 1 + ((cl + w) & 0)) : (
      let st = mem + 512 in let tbuf = mem + 768 in
      let u0 = ga_put64(st, 0, n) + ga_put64(st, 8, 0) + ga_put64(st, 16, 0) + ga_put64(st, 24, 0) in
      let u1 = ga_put64(st, 32, 0) + ga_put64(st, 40, 1) + ga_put64(st, 48, tbuf) + ga_put64(st, 56, 0) in
      let u2 = ga_put64(st, 64, 0) + ga_put64(st, 72, 0) + ga_put64(st, 80, 0) + ga_put64(st, 88, 0) + ga_put64(st, 96, 0) + ga_put64(st, 104, 0) in
      let sr = iterate(ga_check_step, n, st + ((u0 + u1 + u2) & 0), buf) in
      let dang = buf_u64(sr, 32) in
      dang > 0 ? 1 : (
        let fr = ga_check_freshness(mem, ga_has_fresh_flag(cli_argc())) in
        fr > 0 ? (1 + (cl & 0)) : (
          let dc = ga_check_doc_cov(mem) in
          dc > 0 ? (1 + (cl & 0)) : (
            let w = sys_write(1, "GS_ATLAS=PASS\n", 14) in
            0 + ((cl + w) & 0)
          )
        )
      )
    )
  );

// --- Live substring search over evolution/atlas-symbols.tsv ---
/// Byte-equality step comparing buf[st[72] + i] with q[i].
effect(mmap) fn ga_find_eq_step(st:int, i:int, buf:int) -> int =
  buf_u64(st, 64) == 0 ? st : (
    buf_byte(buf, buf_u64(st, 72) + i) == buf_byte(buf_u64(st, 0), i) ? st :
    (st + (ga_put64(st, 64, 0) & 0))
  );

/// Backward newline scan step to find line start for a confirmed match.
effect(mmap) fn ga_find_prev_nl_step(st:int, i:int, buf:int) -> int =
  buf_u64(st, 80) == 1 ? st : (
    let p = buf_u64(st, 88) - 1 in
    p < 0 ? (st + (ga_put64(st, 80, 1) & 0)) :
    buf_byte(buf, p) == 10 ? (st + (ga_put64(st, 80, 1) & 0)) :
    (st + (ga_put64(st, 88, p) & 0))
  );

/// Forward newline scan step to find line end for a confirmed match.
effect(mmap) fn ga_find_next_nl_step(st:int, i:int, buf:int) -> int =
  buf_u64(st, 80) == 1 ? st : (
    let c = buf_u64(st, 104) in let n = buf_u64(st, 16) in
    c >= n ? (st + (ga_put64(st, 80, 1) & 0)) :
    buf_byte(buf, c) == 10 ? (st + ((ga_put64(st, 96, c) + ga_put64(st, 80, 1)) & 0)) :
    (st + (ga_put64(st, 104, c + 1) & 0))
  );

/// Confirm candidate match at pos and emit its enclosing newline-terminated line once.
effect(mmap, fs_rw) fn ga_find_emit_at(st:int, pos:int, buf:int) -> int =
  let qlen = buf_u64(st, 8) in let n = buf_u64(st, 16) in
  let matches = buf_u64(st, 24) in let skip = buf_u64(st, 32) in
  (matches >= 50 || pos < skip || pos + qlen > n) ? st : (
    let qw = buf_u64(st, 56) in
    (qlen >= 8 && buf_u64(buf, pos) != qw) ? st : (
      let u0 = ga_put64(st, 64, 1) + ga_put64(st, 72, pos) in
      let sr = iterate(ga_find_eq_step, qlen, st + (u0 & 0), buf) in
      buf_u64(sr, 64) == 0 ? sr : (
        let u1 = ga_put64(sr, 80, 0) + ga_put64(sr, 88, pos) in
        let lb = pos < 8192 ? pos : 8192 in
        let r1 = iterate(ga_find_prev_nl_step, lb, sr + (u1 & 0), buf) in
        let lstart = buf_u64(r1, 88) in
        let cur0 = pos + qlen in let rem = n - cur0 in
        let rb = rem < 8192 ? rem : 8192 in
        let u2 = ga_put64(r1, 80, 0) + ga_put64(r1, 96, n) + ga_put64(r1, 104, cur0) in
        let r2 = iterate(ga_find_next_nl_step, rb, r1 + (u2 & 0), buf) in
        let lend = buf_u64(r2, 96) in
        lend >= n ? r2 : (
          let w = sys_write(1, buf + lstart, (lend - lstart) + 1) in
          let u3 = ga_put64(r2, 24, matches + 1) + ga_put64(r2, 32, lend + 1) in
          r2 + ((w + u3) & 0)
        )
      )
    )
  );

/// Check each flagged byte lane j in the 8-byte SWAR match mask st[120].
effect(mmap, fs_rw) fn ga_find_hit_step(st:int, j:int, buf:int) -> int =
  let hm = buf_u64(st, 120) in
  let bit = (hm >> ((j * 8) + 7)) & 1 in
  bit == 0 ? st : ga_find_emit_at(st, buf_u64(st, 112) + j, buf);

/// Verify 2nd query byte for a candidate 8-byte word and emit matching lines.
effect(mmap, fs_rw) fn ga_find_check_w(st:int, buf:int, off:int, w:int, hq:int) -> int =
  let qlen = buf_u64(st, 8) in
  let ones = 72340172838076673 in let hi = 128 * ones in
  let hm = qlen < 2 ? hq : (
    let w1 = ((w >> 8) & 72057594037927935) | (buf_byte(buf, off + 8) << 56) in
    let x1 = w1 ^ buf_u64(st, 48) in
    let h1 = (x1 - ones) & (0 - 1 - x1) & hi in
    hq & h1
  ) in
  hm == 0 ? st : (
    let u = ga_put64(st, 112, off) + ga_put64(st, 120, hm) in
    iterate(ga_find_hit_step, 8, st + (u & 0), buf)
  );

/// 2-byte SWAR 64-bit word step: skips non-matching words without newline tracking.
effect(mmap, fs_rw) fn ga_find_word_step(st:int, wi:int, buf:int) -> int =
  let matches = buf_u64(st, 24) in
  matches >= 50 ? st : (
    let off = wi * 8 in let w = buf_u64(buf, off) in
    let ones = 72340172838076673 in let hi = 128 * ones in
    let xq = w ^ buf_u64(st, 40) in let hq = (xq - ones) & (0 - 1 - xq) & hi in
    hq == 0 ? st : ga_find_check_w(st, buf, off, w, hq)
  );

/// Unrolled 64-byte (8 x u64) SWAR scan step amortizing iterate and state-load overhead.
effect(mmap, fs_rw) fn ga_find_blk64_step(st:int, bi:int, buf:int) -> int =
  buf_u64(st, 24) >= 50 ? st : (
    let off = bi * 64 in
    let ones = 72340172838076673 in let hi = 128 * ones in
    let q0m = buf_u64(st, 40) in
    let w0 = buf_u64(buf, off) in let x0 = w0 ^ q0m in let h0 = (x0 - ones) & (0 - 1 - x0) & hi in
    let w1 = buf_u64(buf, off + 8) in let x1 = w1 ^ q0m in let h1 = (x1 - ones) & (0 - 1 - x1) & hi in
    let w2 = buf_u64(buf, off + 16) in let x2 = w2 ^ q0m in let h2 = (x2 - ones) & (0 - 1 - x2) & hi in
    let w3 = buf_u64(buf, off + 24) in let x3 = w3 ^ q0m in let h3 = (x3 - ones) & (0 - 1 - x3) & hi in
    let w4 = buf_u64(buf, off + 32) in let x4 = w4 ^ q0m in let h4 = (x4 - ones) & (0 - 1 - x4) & hi in
    let w5 = buf_u64(buf, off + 40) in let x5 = w5 ^ q0m in let h5 = (x5 - ones) & (0 - 1 - x5) & hi in
    let w6 = buf_u64(buf, off + 48) in let x6 = w6 ^ q0m in let h6 = (x6 - ones) & (0 - 1 - x6) & hi in
    let w7 = buf_u64(buf, off + 56) in let x7 = w7 ^ q0m in let h7 = (x7 - ones) & (0 - 1 - x7) & hi in
    (h0 | h1 | h2 | h3 | h4 | h5 | h6 | h7) == 0 ? st : (
      let s0 = h0 == 0 ? st : ga_find_check_w(st, buf, off, w0, h0) in
      let s1 = h1 == 0 ? s0 : ga_find_check_w(s0, buf, off + 8, w1, h1) in
      let s2 = h2 == 0 ? s1 : ga_find_check_w(s1, buf, off + 16, w2, h2) in
      let s3 = h3 == 0 ? s2 : ga_find_check_w(s2, buf, off + 24, w3, h3) in
      let s4 = h4 == 0 ? s3 : ga_find_check_w(s3, buf, off + 32, w4, h4) in
      let s5 = h5 == 0 ? s4 : ga_find_check_w(s4, buf, off + 40, w5, h5) in
      let s6 = h6 == 0 ? s5 : ga_find_check_w(s5, buf, off + 48, w6, h6) in
      h7 == 0 ? s6 : ga_find_check_w(s6, buf, off + 56, w7, h7)
    )
  );

/// Tail word step after 64-byte SWAR blocks using base word index st[128].
effect(mmap, fs_rw) fn ga_find_tail_w_step(st:int, ti:int, buf:int) -> int =
  ga_find_word_step(st, buf_u64(st, 128) + ti, buf);

/// Streaming read step for ga_do_find: st+0=buf, st+8=off, st+16=cap, st+24=done.
effect(mmap, fs_ro, fs_rw, read) fn ga_find_read_step(st:int, i:int, fd:int) -> int =
  let done = buf_u64(st, 24) in
  done == 1 ? st : (
    let buf = buf_u64(st, 0) in let off = buf_u64(st, 8) in let cap = buf_u64(st, 16) in
    off >= cap ? (let u = ga_put64(st, 24, 1) in st + (u & 0)) : (
      let n = sys_read(fd, buf + off, cap - off) in
      n <= 0 ? (let u = ga_put64(st, 24, 1) in st + (u & 0)) :
      (let u = ga_put64(st, 8, off + n) in st + (u & 0))
    )
  );

/// Search evolution/atlas-symbols.tsv for matching functions, signatures, effects, or docs.
effect(mmap, fs_ro, fs_rw) fn ga_do_find(ac:int, mem:int, buf:int) -> int =
  ac < 3 ? (let w = sys_write(2, "Usage: gs-atlas find <substr>\n", 30) in 2 + (w & 0)) : (
    let q = cli_argv_ptr(2) in let qlen = ga_strlen(q, 128, mem + 256) in
    qlen <= 0 ? 2 : (
      let fd = sys_openat(0 - 100, ga_path_kind(mem + 2048, 4), 131072, 0) in
      fd < 0 ? 1 : (
        let cap = 67108864 in
        let rst = mem + 1024 in
        let ru0 = ga_put64(rst, 0, buf) + ga_put64(rst, 8, 0) + ga_put64(rst, 16, cap) + ga_put64(rst, 24, 0) in
        let rr = iterate(ga_find_read_step, 64, rst + (ru0 & 0), fd) in
        let n = buf_u64(rr, 8) in let cl = sys_close(fd) in
        n <= 0 ? (1 + (cl & 0)) :
        n >= cap ? (
          let w = sys_write(2, "GS_ATLAS_FIND=FAIL reason=size_cap_64mib\n", 41) in
          1 + ((w + cl) & 0)
        ) : (
          let q0 = buf_byte(q, 0) in
          let q1 = qlen >= 2 ? buf_byte(q, 1) : 0 in
          let qw = qlen >= 8 ? buf_u64(q, 0) : 0 in
          let ones = 72340172838076673 in
          let st = mem + 512 in
          let u0 = ga_put64(st, 0, q) + ga_put64(st, 8, qlen) + ga_put64(st, 16, n) in
          let u1 = ga_put64(st, 24, 0) + ga_put64(st, 32, 0) + ga_put64(st, 40, q0 * ones) in
          let u2 = ga_put64(st, 48, q1 * ones) + ga_put64(st, 56, qw) in
          let nw = (n + 7) >> 3 in
          let nblk = n >> 6 in
          let remw = nw - (nblk * 8) in
          let u3 = ga_put64(st, 128, nblk * 8) in
          let sbase = st + ((u0 + u1 + u2 + u3) & 0) in
          let sr0 = nblk > 0 ? iterate(ga_find_blk64_step, nblk, sbase, buf) : sbase in
          let sr = remw > 0 ? iterate(ga_find_tail_w_step, remw, sr0, buf) : sr0 in
          let m = buf_u64(sr, 24) in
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
  let c0 = buf_byte(name, 0) in
  c0 == 46 ? 1 : (
    (nlen == 5 && c0 == 98 && (buf_u64(name, 1) & 4294967295) == 1684826485) ? 1 :
    (nlen == 12 && c0 == 110 && (buf_u64(name, 1) & 4294967295) == 1600480367) ? 1 :
    (nlen == 6 && c0 == 116 && (buf_u64(name, 1) & 1099511627775) == 499917484641) ? 1 :
    (nlen == 4 && c0 == 100 && buf_byte(name, 1) == 105 && buf_byte(name, 2) == 115 && buf_byte(name, 3) == 116) ? 1 :
    (nlen == 3 && c0 == 116 && buf_byte(name, 1) == 109 && buf_byte(name, 2) == 112) ? 1 :
    (nlen >= 2 && c0 == 95 && buf_byte(name, 1) == 95) ? 1 : 0
  );

/// Check if name ends with "-parts" (6 bytes).
effect(mmap) fn ga_is_parts_dir(name:int, nlen:int) -> int =
  nlen >= 6 &&
  buf_byte(name, nlen - 6) == 45 && buf_byte(name, nlen - 5) == 112 &&
  buf_byte(name, nlen - 4) == 97 && buf_byte(name, nlen - 3) == 114 &&
  buf_byte(name, nlen - 2) == 116 && buf_byte(name, nlen - 1) == 115 ? 1 : 0;

/// Check if filename ends with ".gs".
effect(mmap) fn ga_is_gs_file(name:int, nlen:int) -> int = nlen >= 4 && buf_byte(name, nlen - 3) == 46 && buf_byte(name, nlen - 2) == 103 && buf_byte(name, nlen - 1) == 115 ? 1 : 0;

/// Check if filename is a foreign-language source (.c/.h/.py/.sh/.js/.ts/.mjs/.cjs).
effect(mmap) fn ga_is_foreign_file(name:int, nlen:int) -> int =
  let e2 = nlen >= 3 && buf_byte(name, nlen - 2) == 46 && (buf_byte(name, nlen - 1) == 99 || buf_byte(name, nlen - 1) == 104) ? 1 : 0 in
  let e3 = nlen >= 4 && buf_byte(name, nlen - 3) == 46 && (
    (buf_byte(name, nlen - 2) == 112 && buf_byte(name, nlen - 1) == 121) ||
    (buf_byte(name, nlen - 2) == 115 && buf_byte(name, nlen - 1) == 104) ||
    (buf_byte(name, nlen - 2) == 106 && buf_byte(name, nlen - 1) == 115) ||
    (buf_byte(name, nlen - 2) == 116 && buf_byte(name, nlen - 1) == 115)
  ) ? 1 : 0 in
  let e4 = nlen >= 5 && buf_byte(name, nlen - 4) == 46 &&
    (buf_byte(name, nlen - 3) == 109 || buf_byte(name, nlen - 3) == 99) &&
    buf_byte(name, nlen - 2) == 106 && buf_byte(name, nlen - 1) == 115 ? 1 : 0 in
  (e2 + e3 + e4) > 0 ? 1 : 0;

/// Check if relpath is top-level "std".
effect(mmap) fn ga_is_top_std(dir_ptr:int, dlen:int) -> int = dlen == 3 && buf_byte(dir_ptr, 0) == 115 && buf_byte(dir_ptr, 1) == 116 && buf_byte(dir_ptr, 2) == 100 ? 1 : 0;

/// Copy sanitized doc/slice (replacing tabs/CR/LF with space) into dst using SWAR u64 fast path.
effect(mmap) fn ga_san_step(dst:int, i:int, src:int) -> int =
  let c = buf_byte(src, i) in let nc = (c == 9 || c == 10 || c == 13) ? 32 : c in
  let u = ga_sb(dst, i, nc) in
  dst + (u & 0);

/// Iteration step sanitizing an 8-byte word into a safe output buffer.
effect(mmap) fn ga_san_word_step(dst:int, wi:int, src:int) -> int =
  let o = wi * 8 in let w = buf_u64(src, o) in
  let ones = 72340172838076673 in let hi = 128 * ones in
  let x9 = w ^ (9 * ones) in let x10 = w ^ (10 * ones) in
  let x13 = w ^ (13 * ones) in
  let hit = (((x9 - ones) & (0 - 1 - x9)) | ((x10 - ones) & (0 - 1 - x10)) | ((x13 - ones) & (0 - 1 - x13))) & hi in
  hit == 0 ? (
    let u = buf_set_u64(dst, o, w) in
    dst + (u & 0)
  ) : (
    let c0 = ga_san_step(dst, o, src) in let c1 = ga_san_step(c0, o + 1, src) in
    let c2 = ga_san_step(c1, o + 2, src) in let c3 = ga_san_step(c2, o + 3, src) in
    let c4 = ga_san_step(c3, o + 4, src) in let c5 = ga_san_step(c4, o + 5, src) in
    let c6 = ga_san_step(c5, o + 6, src) in
    ga_san_step(c6, o + 7, src)
  );

/// Append sanitized slice into (buf, len_ptr) with max_cap.
effect(mmap) fn ga_append_san(buf:int, len_ptr:int, cap:int, src:int, n:int) -> int =
  let cur = buf_u64(len_ptr, 0) in
  (n <= 0 || cur + n >= cap) ? 0 : (
    let dst = buf + cur in let ws = n >> 3 in
    let tl = n & 7 in let r0 = ws > 0 ? iterate(ga_san_word_step, ws, dst, src) : dst in
    let r1 = tl > 0 ? iterate(ga_san_step, tl, r0 + (ws * 8), src + (ws * 8)) : r0 in let u = ga_put64(len_ptr, 0, cur + n) in
    (r1 + u) & 0
  );

/// Set fail-closed overflow bit in ctx+584.
effect(mmap) fn ga_mark_ovf(ctx:int, bit:int) -> int = ga_put64(ctx, 584, buf_u64(ctx, 584) | bit);

/// Scan for char target in buf[pos..end]; returns offset or -1.
effect(mmap) fn ga_find_ch_step(st:int, i:int, buf:int) -> int =
  let found = buf_u64(st, 0) in
  found >= 0 ? st : (
    let start = buf_u64(st, 8) in let tgt = buf_u64(st, 16) in
    buf_byte(buf, start + i) == tgt ? (let u = ga_put64(st, 0, start + i) in st + (u & 0)) : st
  );

/// Iteration step scanning 8-byte words for a target delimiter byte.
effect(mmap) fn ga_find_ch_w(st:int, wi:int, buf:int) -> int =
  let found = buf_u64(st, 0) in
  found >= 0 ? st : (
    let p = buf_u64(st, 8) + (wi * 8) in let tgt = buf_u64(st, 16) in
    let ones = 72340172838076673 in let x = buf_u64(buf, p) ^ (tgt * ones) in
    let hit = (x - ones) & (0 - 1 - x) & (128 * ones) in
    hit == 0 ? st : (
      let c0 = (hit & 128) != 0 ? p :
               (hit & 32768) != 0 ? (p + 1) :
               (hit & 8388608) != 0 ? (p + 2) :
               (hit & 2147483648) != 0 ? (p + 3) :
               ((hit >> 32) & 128) != 0 ? (p + 4) :
               ((hit >> 32) & 32768) != 0 ? (p + 5) :
               ((hit >> 32) & 8388608) != 0 ? (p + 6) : (p + 7) in
      let u = ga_put64(st, 0, c0) in
      st + (u & 0)
    )
  );

/// Find byte tgt in buf[start..end]; returns offset or -1 (SWAR u64).
effect(mmap) fn ga_find_ch(buf:int, start:int, end:int, tgt:int, sc:int) -> int =
  let n = end - start in
  n <= 0 ? (0 - 1) : (
    let ws = n >> 3 in let tl = n & 7 in
    let u0 = ga_put64(sc, 0, 0 - 1) + ga_put64(sc, 8, start) + ga_put64(sc, 16, tgt) in
    let r0 = ws > 0 ? iterate(ga_find_ch_w, ws, sc + (u0 & 0), buf) : (sc + (u0 & 0)) in let f0 = buf_u64(r0, 0) in
    (f0 >= 0 || tl == 0) ? f0 : (
      let u1 = ga_put64(r0, 8, start + (ws * 8)) in let r1 = iterate(ga_find_ch_step, tl, r0 + (u1 & 0), buf) in
      buf_u64(r1, 0)
    )
  );

/// Find "fn " inside line [start..end]; returns offset of 'f' or -1.
effect(mmap) fn ga_find_fn_step(st:int, i:int, buf:int) -> int =
  let found = buf_u64(st, 0) in
  found >= 0 ? st : (
    let p = buf_u64(st, 8) + i in
    let ok = buf_byte(buf, p) == 102 && buf_byte(buf, p + 1) == 110 && buf_byte(buf, p + 2) == 32 &&
             (i == 0 || buf_byte(buf, p - 1) == 32 || buf_byte(buf, p - 1) == 41 || buf_byte(buf, p - 1) == 9) ? 1 : 0 in
    ok == 1 ? (let u = ga_put64(st, 0, p) in st + (u & 0)) : st
  );

/// Search line for function declaration keyword "fn " (O(1) ')' jump fast path).
effect(mmap) fn ga_find_fn(buf:int, start:int, end:int, sc:int) -> int =
  let n = (end - start) - 3 in
  n <= 0 ? (0 - 1) : (
    let rp = ga_find_ch(buf, start, end, 41, sc) in
    (rp > start && rp + 4 < end &&
     (buf_u64(buf, rp + 1) & 4294967295) == 544106016) ? (rp + 2) : (
      let u0 = ga_put64(sc, 0, 0 - 1) + ga_put64(sc, 8, start) in let r = iterate(ga_find_fn_step, n, sc + (u0 & 0), buf) in
      buf_u64(r, 0)
    )
  );

/// Check if comment body begins with an active annotation tag (1=debt, 2=goal, 0=none).
effect(mmap) fn ga_find_tag_step(st:int, i:int, buf:int) -> int =
  let done = buf_u64(st, 0) in
  done != 0 ? st : (
    let p = buf_u64(st, 8) + i in let c = buf_byte(buf, p) in
    (c == 32 || c == 9) ? st : (
      let rem = buf_u64(st, 16) - p in
      let ok_d = (c == 64 && rem >= 5 && (buf_u64(buf, p + 1) & 4294967295) == 1952605540 && (rem == 5 || buf_byte(buf, p + 5) == 32 || buf_byte(buf, p + 5) == 9 || buf_byte(buf, p + 5) == 58)) ? 1 : 0 in
      let ok_g = (c == 64 && rem >= 5 && (buf_u64(buf, p + 1) & 4294967295) == 1818324839 && (rem == 5 || buf_byte(buf, p + 5) == 32 || buf_byte(buf, p + 5) == 9 || buf_byte(buf, p + 5) == 58)) ? 2 : 0 in
      let res = ok_d > 0 ? 1 : (ok_g > 0 ? 2 : (0 - 1)) in let u = ga_put64(st, 0, res) in
      st + (u & 0)
    )
  );

/// Detect active annotation tag strictly at start of comment slice (O(1) fast reject).
effect(mmap) fn ga_find_tag(buf:int, start:int, end:int, sc:int) -> int =
  let n = end - start in
  n < 5 ? 0 : (
    let c0 = buf_byte(buf, start) in
    (c0 != 32 && c0 != 9 && c0 != 64) ? 0 :
    c0 == 64 ? (
      let ok_d = ((buf_u64(buf, start + 1) & 4294967295) == 1952605540 && (n == 5 || buf_byte(buf, start + 5) == 32 || buf_byte(buf, start + 5) == 9 || buf_byte(buf, start + 5) == 58)) ? 1 : 0 in
      ok_d == 1 ? 1 : (
        ((buf_u64(buf, start + 1) & 4294967295) == 1818324839 && (n == 5 || buf_byte(buf, start + 5) == 32 || buf_byte(buf, start + 5) == 9 || buf_byte(buf, start + 5) == 58)) ? 2 : 0
      )
    ) : (
      let u0 = ga_put64(sc, 0, 0) + ga_put64(sc, 8, start) + ga_put64(sc, 16, end) in
      let r = iterate(ga_find_tag_step, n, sc + (u0 & 0), buf) in let v = buf_u64(r, 0) in
      v > 0 ? v : 0
    )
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
// Arena (96 MiB): def_ht=mem+25559040 (1 MiB, 131072xu64), raw_call_buf=mem+50331648 (32 MiB), call_buf=mem+83886080 (16 MiB)
/// Returns 1 if ASCII byte `c` is a valid identifier character (`[A-Za-z0-9_]`).
effect(mmap) fn ga_is_ident(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

/// Returns 1 if ASCII byte `c` can start an identifier (`[A-Za-z_]`).
effect(mmap) fn ga_is_ident_start(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;

/// Mixes one byte `c` into a 62-bit rolling hash state `h`.
effect(mmap) fn ga_mix62(h:int, c:int) -> int =
  let x = ((h ^ (c & 255)) * 1099511628211) & 4611686018427387903 in
  x == 0 ? 1 : x;

/// Iteration step hashing byte `i` of buffer `buf` via `ga_mix62`.
effect(mmap) fn ga_hash_step(h:int, i:int, buf:int) -> int = ga_mix62(h, buf_byte(buf, i));

/// Iteration step mixing an 8-byte word from `buf` into the hash state.
effect(mmap) fn ga_hash_wstep(h:int, wi:int, buf:int) -> int =
  let w = buf_u64(buf, wi * 8) in let x = (h ^ w) * 1099511628211 in
  let y = x ^ ((x >> 29) & 34359738367) in let z = y & 4611686018427387903 in
  z == 0 ? 1 : z;

/// Hashes the remaining 0..7 tail bytes into hash accumulator `h`.
effect(mmap) fn ga_tail_hash(h:int, p:int, tl:int) -> int =
  tl <= 0 ? h :
  let h1 = ga_mix62(h, buf_byte(p, 0)) in
  tl == 1 ? h1 :
  let h2 = ga_mix62(h1, buf_byte(p, 1)) in
  tl == 2 ? h2 :
  let h3 = ga_mix62(h2, buf_byte(p, 2)) in
  tl == 3 ? h3 :
  let h4 = ga_mix62(h3, buf_byte(p, 3)) in
  tl == 4 ? h4 :
  let h5 = ga_mix62(h4, buf_byte(p, 4)) in
  tl == 5 ? h5 :
  let h6 = ga_mix62(h5, buf_byte(p, 5)) in
  tl == 6 ? h6 : ga_mix62(h6, buf_byte(p, 6));

/// Computes a 62-bit hash over `buf[0..n]` using word-level stepping plus tail.
effect(mmap) fn ga_hash_slice(buf:int, n:int) -> int =
  let words = n >> 3 in let tail = n & 7 in
  words == 0 ? ga_tail_hash(1469598103934665603, buf, tail) :
  words == 1 ? (
    let h1 = ga_hash_wstep(1469598103934665603, 0, buf) in
    ga_tail_hash(h1, buf + 8, tail)
  ) :
  words == 2 ? (
    let h1 = ga_hash_wstep(1469598103934665603, 0, buf) in
    let h2 = ga_hash_wstep(h1, 1, buf) in
    ga_tail_hash(h2, buf + 16, tail)
  ) : (
    let h0 = iterate(ga_hash_wstep, words, 1469598103934665603, buf) in
    ga_tail_hash(h0, buf + (words * 8), tail)
  );

/// Iteration step clearing one slot of the definition hash table `ht`.
effect(mmap) fn ga_def_ht_clear_step(acc:int, i:int, ht:int) -> int = acc + (ga_put64(ht, i * 8, 0) & 0);

/// Iteration step probing and inserting a definition entry into the hash table.
effect(mmap) fn ga_def_ht_ins_step(done:int, k:int, ctx:int) -> int =
  done == 1 ? 1 : (
    let mem = buf_u64(ctx, 144) in let ht = mem + 25559040 in
    let h = buf_u64(ctx, 240) in let slot = ((h + k) & 131071) * 8 in
    let cur = buf_u64(ht, slot) in
    cur == h ? 1 :
    cur == 0 ? (let u = ga_put64(ht, slot, h) in 1 + (u & 0)) : 0
  );

/// Inserts a symbol definition slice into the O(1) definition hash table.
effect(mmap) fn ga_def_ht_insert(ctx:int, name_ptr:int, nlen:int) -> int =
  (nlen < 2 || nlen > 96) ? 0 : (
    let h = ga_hash_slice(name_ptr, nlen) in let ht = buf_u64(ctx, 144) + 25559040 in
    let s0 = (h & 131071) * 8 in let c0 = buf_u64(ht, s0) in
    c0 == h ? 0 : c0 == 0 ? (ga_put64(ht, s0, h) & 0) : (
      let s1 = ((h + 1) & 131071) * 8 in let c1 = buf_u64(ht, s1) in
      c1 == h ? 0 : c1 == 0 ? (ga_put64(ht, s1, h) & 0) : (
        let s2 = ((h + 2) & 131071) * 8 in let c2 = buf_u64(ht, s2) in
        c2 == h ? 0 : c2 == 0 ? (ga_put64(ht, s2, h) & 0) : (
          let s3 = ((h + 3) & 131071) * 8 in let c3 = buf_u64(ht, s3) in
          c3 == h ? 0 : c3 == 0 ? (ga_put64(ht, s3, h) & 0) : (
            let u0 = ga_put64(ctx, 240, h) in let ins = iterate(ga_def_ht_ins_step, 64, 0, ctx + (u0 & 0)) in
            ins == 0 ? (ga_mark_ovf(ctx, 32) & 0) : 0
          )
        )
      )
    )
  );

/// Iteration step probing the definition hash table for a symbol's defining file index.
effect(mmap) fn ga_def_file_find_step(st:int, k:int, ctx:int) -> int =
  st != 0 ? st : (
    let mem = buf_u64(ctx, 144) in let ht = mem + 41638400 in
    let h = buf_u64(ctx, 240) in let slot = ((h + k) & 131071) * 16 in
    let cur = buf_u64(ht, slot) in
    cur == 0 ? 2 : (cur == h ? (let u = ga_put64(ctx, 648, buf_u64(ht, slot + 8) - 1) in 1 + (u & 0)) : 0)
  );

/// Iteration step comparing two buffers 8 bytes at a time via `ctx`.
effect(mmap) fn ga_eq8_step(ok:int, i:int, ctx:int) -> int =
  ok == 0 ? 0 : (
    let o = i * 8 in
    buf_u64(buf_u64(ctx, 240), o) == buf_u64(buf_u64(ctx, 248), o) ? 1 : 0
  );

/// Iteration step comparing trailing bytes of two slices for equality.
effect(mmap) fn ga_eq_step(ok:int, i:int, ctx:int) -> int =
  ok == 0 ? 0 : (
    let o = buf_u64(ctx, 256) + i in
    buf_byte(buf_u64(ctx, 240), o) == buf_byte(buf_u64(ctx, 248), o) ? 1 : 0
  );

/// Returns 1 if two byte slices of length `n` are identical.
effect(mmap) fn ga_slices_eq(ctx:int, a:int, b:int, n:int) -> int =
  n <= 0 ? 1 :
  n >= 8 && n <= 16 ? (
    buf_u64(a, 0) != buf_u64(b, 0) ? 0 :
    (n == 8 || buf_u64(a, n - 8) == buf_u64(b, n - 8)) ? 1 : 0
  ) :
  n > 16 && n <= 24 ? (
    buf_u64(a, 0) != buf_u64(b, 0) ? 0 :
    buf_u64(a, 8) != buf_u64(b, 8) ? 0 :
    (n == 16 || buf_u64(a, n - 8) == buf_u64(b, n - 8)) ? 1 : 0
  ) : (
    let words = n >> 3 in let tail = n & 7 in
    let u0 = ga_put64(ctx, 240, a) + ga_put64(ctx, 248, b) + ga_put64(ctx, 256, words * 8) in
    let ok8 = words > 0 ? iterate(ga_eq8_step, words, 1 + (u0 & 0), ctx) : (1 + (u0 & 0)) in
    (ok8 == 1 && tail > 0) ? iterate(ga_eq_step, tail, 1, ctx) : ok8
  );

/// Records a raw caller-to-callee edge for symbol slice `name_ptr[0..nlen]`.
effect(mmap) fn ga_emit_raw_edge(ctx:int, name_ptr:int, nlen:int) -> int =
  let cflen = buf_u64(ctx, 456) in
  (cflen <= 0 || nlen < 2 || nlen > 96) ? 0 : (
    let mem = buf_u64(ctx, 144) in let self_eq = (nlen == cflen) ? ga_slices_eq(ctx, name_ptr, mem + 21363000, nlen) : 0 in
    self_eq == 1 ? 0 : (
      let raw_buf = mem + 50331648 in let cur0 = buf_u64(ctx, 472) in
      (cur0 + 16 + cflen + nlen >= 32000000) ? (ga_mark_ovf(ctx, 1) & 0) : (
        let fidx = buf_u64(ctx, 272) in let cln = buf_u64(ctx, 464) in
        let need_hdr = (fidx != buf_u64(ctx, 600) || cln != buf_u64(ctx, 608)) ? 1 : 0 in
        let cur1 = need_hdr == 1 ? (
          let hdr_w = 255 | ((fidx & 65535) << 8) | ((cln & 4294967295) << 24) | ((cflen & 255) << 56) in
          let h0 = buf_set_u64(raw_buf, cur0, hdr_w) in
          let h8 = ga_memcpy(raw_buf + cur0 + 8, mem + 21363000, cflen) in
          let uh = ga_put64(ctx, 600, fidx) + ga_put64(ctx, 608, cln) + ga_put64(ctx, 616, buf_u64(ctx, 616) + 1) in
          cur0 + 8 + cflen + ((h0 + h8 + uh) & 0)
        ) : cur0 in
        let e0 = ga_sb(raw_buf, cur1, nlen) in let e1 = ga_memcpy(raw_buf + cur1 + 1, name_ptr, nlen) in
        let ue = ga_put64(ctx, 472, cur1 + 1 + nlen) + ga_put64(ctx, 616, buf_u64(ctx, 616) + 1) in
        (e0 + e1 + ue) & 0
      )
    )
  );

/// Iteration step scanning a line for call-site tokens and emitting edges.
effect(mmap) fn ga_call_line_step(st:int, i:int, ctx:int) -> int =
  let stop = (st >> 17) & 1 in
  stop == 1 ? st : (
    let fbuf = buf_u64(ctx, 384) in let pos = buf_u64(ctx, 392) + i in
    let c = buf_byte(fbuf, pos) in let in_str = (st >> 16) & 1 in
    let id_len = st & 65535 in let id_s = (st >> 20) & 16777215 in
    in_str == 1 ? (
      (c == 34 && buf_byte(fbuf, pos - 1) != 92) ? 0 : st
    ) :
    c == 34 ? (1 << 16) :
    (c == 47 && buf_byte(fbuf, pos + 1) == 47) ? (1 << 17) :
    id_len > 0 ? (
      ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? (
        id_len < 96 ? ((id_s << 20) | (id_len + 1)) : 0
      ) : (
        let ue = c == 40 ? ga_emit_raw_edge(ctx, fbuf + id_s, id_len) : 0 in
        ue & 0
      )
    ) : (
      ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? ((pos << 20) | 1) : 0
    )
  );

// ============================================================================
// GS-ATLAS-UNUSED & GS-ATLAS-GC-QUARANTINE (pure-GS zero-libc dead-file GC)
// Arena (48 MiB total):
//   files_buf    = mem + 192937984 (4096 * 256 = 1048576 B)
//   file_meta    = mem + 193986560 (4096 * 32  = 131072 B: flags, refs, plen, base_off)
//   base_ht      = mem + 40589824 (65536 * 16 = 1048576 B: h, fidx+1)
//   def_file_ht  = mem + 41638400 (131072 * 16 = 2097152 B: h, fidx+1)
//   prev_u_buf   = mem + 43735552 (524288 B)
//   gc_out_buf   = mem + 44259840 (524288 B)
//   ref_buf      = mem + 44784128 (2097152 B)
//   gc_scratch   = mem + 46881280 (65536 B)
// ============================================================================

/// Clear 16B hash table entries.
effect(mmap) fn ga_ht16_clear_step(acc:int, i:int, ht:int) -> int =
  let o = i * 16 in let u = ga_put64(ht, o, 0) + ga_put64(ht, o + 8, 0) in
  acc + (u & 0);

/// Find basename offset inside path[0..plen).
effect(mmap) fn ga_base_off_step(last:int, i:int, p:int) -> int = buf_byte(p, i) == 47 ? (i + 1) : last;

/// Returns the byte offset right after the final `/` in path slice `p[0..plen]`.
effect(mmap) fn ga_base_off(p:int, plen:int) -> int = iterate(ga_base_off_step, plen, 0, p);

/// Check if byte is valid filename token char for .gs reference scan.
effect(mmap) fn ga_is_fn_tok(c:int) -> int = (ga_is_ident(c) == 1 || c == 45 || c == 46) ? 1 : 0;

/// Insert (hash, fidx+1) into base_ht (65536 slots x 16B).
effect(mmap) fn ga_base_ht_ins_step(done:int, k:int, ctx:int) -> int =
  done == 1 ? 1 : (
    let mem = buf_u64(ctx, 144) in let ht = mem + 40589824 in
    let h = buf_u64(ctx, 240) in let fidx1 = buf_u64(ctx, 248) in
    let slot = ((h + k) & 65535) * 16 in let cur = buf_u64(ht, slot) in
    cur == 0 ? (
      let u = ga_put64(ht, slot, h) + ga_put64(ht, slot + 8, fidx1) in
      1 + (u & 0)
    ) : 0
  );

/// Credit all files in base_ht whose basename hash matches h (except excl_fidx).
effect(mmap) fn ga_base_ht_hit_step(done:int, k:int, ctx:int) -> int =
  done == 1 ? 1 : (
    let mem = buf_u64(ctx, 144) in let ht = mem + 40589824 in
    let h = buf_u64(ctx, 240) in let excl = buf_u64(ctx, 248) in
    let slot = ((h + k) & 65535) * 16 in let cur = buf_u64(ht, slot) in
    cur == 0 ? 1 : (
      let u = cur == h ? (
        let fidx = buf_u64(ht, slot + 8) - 1 in
        (fidx >= 0 && fidx != excl) ? (
          let fm = mem + 193986560 + (fidx * 32) in
          ga_put64(fm, 8, buf_u64(fm, 8) + 1)
        ) : 0
      ) : 0 in
      u & 0
    )
  );

/// Insert (fn_name_hash, fidx+1) into def_file_ht (131072 slots x 16B).
effect(mmap) fn ga_def_file_ins_step(done:int, k:int, ctx:int) -> int =
  done == 1 ? 1 : (
    let mem = buf_u64(ctx, 144) in let ht = mem + 41638400 in
    let h = buf_u64(ctx, 240) in let fidx1 = buf_u64(ctx, 248) in
    let slot = ((h + k) & 131071) * 16 in let cur = buf_u64(ht, slot) in
    cur == 0 ? (
      let u = ga_put64(ht, slot, h) + ga_put64(ht, slot + 8, fidx1) in
      1 + (u & 0)
    ) : (cur == h ? 1 : 0)
  );

/// Associates a symbol definition slice with defining file index `fidx` in the hash table.
effect(mmap) fn ga_def_file_insert(ctx:int, name_ptr:int, nlen:int, fidx:int) -> int =
  (nlen < 2 || nlen > 96 || fidx < 0) ? 0 : (
    let h = ga_hash_slice(name_ptr, nlen) in let ht = buf_u64(ctx, 144) + 41638400 in
    let s0 = (h & 131071) * 16 in let c0 = buf_u64(ht, s0) in
    c0 == h ? 0 : c0 == 0 ? (
      (ga_put64(ht, s0, h) + ga_put64(ht, s0 + 8, fidx + 1)) & 0
    ) : (
      let u0 = ga_put64(ctx, 240, h) + ga_put64(ctx, 248, fidx + 1) in let ins = iterate(ga_def_file_ins_step, 64, 0, ctx + (u0 & 0)) in
      ins == 0 ? (ga_mark_ovf(ctx, 64) & 0) : 0
    )
  );

/// Credit cross-file call edges in def_file_ht (skip self-file callers).
effect(mmap) fn ga_credit_callee_step(done:int, k:int, ctx:int) -> int =
  done == 1 ? 1 : (
    let mem = buf_u64(ctx, 144) in let ht = mem + 41638400 in
    let h = buf_u64(ctx, 240) in let slot = ((h + k) & 131071) * 16 in
    let cur = buf_u64(ht, slot) in
    cur == 0 ? 1 : (
      let u = cur == h ? (
        let fidx = buf_u64(ht, slot + 8) - 1 in
        fidx >= 0 ? (
          let fm = mem + 193986560 + (fidx * 32) in let callee_plen = buf_u64(fm, 16) in
          let callee_p = mem + 192937984 + (fidx * 256) in let caller_p = buf_u64(ctx, 248) in
          let caller_plen = buf_u64(ctx, 256) in
          let same = (caller_plen == callee_plen && ga_slices_eq(ctx, caller_p, callee_p, caller_plen) == 1) ? 1 : 0 in
          same == 0 ? ga_put64(fm, 8, buf_u64(fm, 8) + 1) : 0
        ) : 0
      ) : 0 in
      (cur == h ? 1 : 0) + (u & 0)
    )
  );

/// Credits an incoming call edge to callee hash `h` from caller path slice.
effect(mmap) fn ga_credit_callee_h(ctx:int, h:int, caller_p:int, caller_plen:int) -> int =
  let mem = buf_u64(ctx, 144) in let ht = mem + 41638400 in
  let s0 = (h & 131071) * 16 in let c0 = buf_u64(ht, s0) in
  c0 == 0 ? 0 :
  c0 == h ? (
    let fidx = buf_u64(ht, s0 + 8) - 1 in
    fidx < 0 ? 0 : (
      let callee_p = mem + 192937984 + (fidx * 256) in
      let fm = mem + 193986560 + (fidx * 32) in
      let same = caller_p == callee_p ? 1 : (
        let callee_plen = buf_u64(fm, 16) in
        (caller_plen == callee_plen && ga_slices_eq(ctx, caller_p, callee_p, caller_plen) == 1) ? 1 : 0
      ) in
      same == 0 ? (ga_put64(fm, 8, buf_u64(fm, 8) + 1) & 0) : 0
    )
  ) : (
    let u0 = ga_put64(ctx, 240, h) + ga_put64(ctx, 248, caller_p) + ga_put64(ctx, 256, caller_plen) in
    let r = iterate(ga_credit_callee_step, 64, 0, ctx + (u0 & 0)) in
    r & 0
  );

/// Register a scanned .gs file in files_buf/file_meta/base_ht. Returns fidx or -1.
effect(mmap) fn ga_register_gs_file(ctx:int, cpath:int, clen:int) -> int =
  let fcnt = buf_u64(ctx, 264) in
  fcnt >= 4096 ? (let um = ga_mark_ovf(ctx, 128) in (0 - 1) + (um & 0)) :
  (clen <= 0 || clen >= 248) ? (0 - 1) : (
    let mem = buf_u64(ctx, 144) in let dst = mem + 192937984 + (fcnt * 256) in
    let fm = mem + 193986560 + (fcnt * 32) in let u0 = ga_memcpy(dst, cpath, clen) + buf_set_byte(dst, clen, 0) in
    let bo = ga_base_off(dst, clen) in let blen = clen - bo in
    let u1 = ga_put64(fm, 0, 0) + ga_put64(fm, 8, 0) + ga_put64(fm, 16, clen) + ga_put64(fm, 24, bo) in
    let h = ga_hash_slice(dst + bo, blen) in let u2 = ga_put64(ctx, 240, h) + ga_put64(ctx, 248, fcnt + 1) in
    let u3 = iterate(ga_base_ht_ins_step, 64, 0, ctx + ((u0 + u1 + u2) & 0)) in let uov = u3 == 0 ? ga_mark_ovf(ctx, 16) : 0 in
    let u4 = ga_put64(ctx, 264, fcnt + 1) + ga_put64(ctx, 272, fcnt) in
    fcnt + ((u3 + uov + u4) & 0)
  );

/// Walk backward from pos to find start of basename token.
effect(mmap) fn ga_tok_back_step(st:int, k:int, buf:int) -> int =
  let done = (st >> 32) & 1 in
  done == 1 ? st : (
    let pos = st & 16777215 in
    pos == 0 ? (1 << 32) : (
      let prev = pos - 1 in
      ga_is_fn_tok(buf_byte(buf, prev)) == 1 ? prev : ((1 << 32) | pos)
    )
  );

/// Helper: check if hash h is already in current bundle hit slice (dedup for compact cache).
effect(mmap) fn ga_bc_has_hash_step(found:int, i:int, ctx:int) -> int =
  found == 1 ? 1 : (
    let mem = buf_u64(ctx, 144) in let bcs = mem + 48062144 in
    let pool = mem + 47931072 + 3104 in let start = buf_u64(bcs, 40) in
    let h = buf_u64(ctx, 240) in
    buf_u64(pool, (start + i) * 8) == h ? 1 : 0
  );

/// Records a bytecode/cache hit for symbol hash `h` when tracking is enabled.
effect(mmap) fn ga_bc_record_hit(ctx:int, h:int) -> int =
  let mem = buf_u64(ctx, 144) in let bcs = mem + 48062144 in
  buf_u64(bcs, 32) == 0 ? 0 : (
    let cnt = buf_u64(bcs, 48) in let used = buf_u64(bcs, 24) in
    used >= 16000 ? 0 : (
      let u0 = ga_put64(ctx, 240, h) in let dup = cnt > 0 ? iterate(ga_bc_has_hash_step, cnt, 0, ctx + (u0 & 0)) : 0 in
      dup == 1 ? 0 : (
        let pool = mem + 47931072 + 3104 in
        let u1 = ga_put64(pool, used * 8, h) + ga_put64(bcs, 24, used + 1) + ga_put64(bcs, 48, cnt + 1) in
        u1 & 0
      )
    )
  );

/// Helper: credit base_ht entries matching hash h (if slot is occupied).
effect(mmap) fn ga_hit_base_ht(ctx:int, h:int) -> int =
  let mem = buf_u64(ctx, 144) in let ht = mem + 40589824 in
  let s0 = (h & 65535) * 16 in let ch0 = buf_u64(ht, s0) in
  ch0 == 0 ? 0 : (
    let ch1 = buf_u64(ht, ((h + 1) & 65535) * 16) in
    ch1 == 0 ? (
      ch0 != h ? 0 : (
        let fidx = buf_u64(ht, s0 + 8) - 1 in
        let excl = buf_u64(ctx, 376) in
        let ur0 = (fidx >= 0 && fidx != excl) ? (
          let fm = mem + 193986560 + (fidx * 32) in
          ga_put64(fm, 8, buf_u64(fm, 8) + 1)
        ) : 0 in
        let ur = ga_bc_record_hit(ctx, h) in let ug = ga_gc_rec_men(mem, h) in
        1 + ((ur0 + ur + ug) & 0)
      )
    ) : (
      let excl = buf_u64(ctx, 376) in let u0 = ga_put64(ctx, 240, h) + ga_put64(ctx, 248, excl) in
      let r = iterate(ga_base_ht_hit_step, 64, 0, ctx + (u0 & 0)) in let ur = ga_bc_record_hit(ctx, h) in let ug = ga_gc_rec_men(mem, h) in
      1 + ((r + ur + ug) & 0)
    )
  );

/// Hash stem[0..slen) with ".gs" suffix appended (zero-copy).
effect(mmap) fn ga_hash_stem_gs(stem:int, slen:int) -> int =
  let h0 = ga_hash_slice(stem, slen) in
  ga_mix62(ga_mix62(ga_mix62(h0, 46), 103), 115);

/// SWAR u64 scanner finding ".gs" and ".elf" (mapped to "<stem>.gs" / stripping "gs_") mentions.
effect(mmap) fn ga_mention_byte(ctx:int, i:int, buf:int) -> int =
  let n = buf_u64(ctx, 368) in
  (i < 1 || i + 2 >= n || buf_byte(buf, i) != 46) ? ctx : (
    let c1 = buf_byte(buf, i + 1) in let c2 = buf_byte(buf, i + 2) in
    let is_gs = (c1 == 103 && c2 == 115 && (i + 3 >= n || ga_is_ident(buf_byte(buf, i + 3)) == 0)) ? 1 : 0 in
    let is_elf = (is_gs == 0 && i + 3 < n && c1 == 101 && c2 == 108 && buf_byte(buf, i + 3) == 102 &&
                  (i + 4 >= n || ga_is_ident(buf_byte(buf, i + 4)) == 0)) ? 1 : 0 in
    (is_gs == 0 && is_elf == 0) ? ctx : (
      let st0 = iterate(ga_tok_back_step, 96, i, buf) in let ts = st0 & 16777215 in
      is_gs == 1 ? (
        let tlen = (i + 3) - ts in
        (tlen < 4 || tlen > 96) ? ctx : (
          let u = ga_hit_base_ht(ctx, ga_hash_slice(buf + ts, tlen)) in
          ctx + (u & 0)
        )
      ) : (
        let slen = i - ts in
        (slen < 1 || slen > 92) ? ctx : (
          let hit0 = ga_hit_base_ht(ctx, ga_hash_stem_gs(buf + ts, slen)) in
          let hit1 = (hit0 == 0 && slen >= 4 &&
                      buf_byte(buf, ts) == 103 && buf_byte(buf, ts + 1) == 115 && buf_byte(buf, ts + 2) == 95) ?
                     ga_hit_base_ht(ctx, ga_hash_stem_gs(buf + ts + 3, slen - 3)) : 0 in
          ctx + ((hit0 + hit1) & 0)
        )
      )
    )
  );

/// Iteration step scanning an 8-byte word for `.gs` filename mentions.
effect(mmap) fn ga_mention_word_step(ctx:int, wi:int, buf:int) -> int =
  let o = wi * 8 in let w = buf_u64(buf, o) in
  let ones = 72340172838076673 in let x = w ^ (46 * ones) in
  let hit = (x - ones) & (0 - 1 - x) & (128 * ones) in
  hit == 0 ? ctx : (
    let hlo = hit & 4294967295 in let hhi = hit >> 32 in
    let c0 = (hlo & 128) != 0 ? ga_mention_byte(ctx, o, buf) : ctx in let c1 = (hlo & 32768) != 0 ? ga_mention_byte(c0, o + 1, buf) : c0 in
    let c2 = (hlo & 8388608) != 0 ? ga_mention_byte(c1, o + 2, buf) : c1 in
    let c3 = (hlo & 2147483648) != 0 ? ga_mention_byte(c2, o + 3, buf) : c2 in
    let c4 = (hhi & 128) != 0 ? ga_mention_byte(c3, o + 4, buf) : c3 in
    let c5 = (hhi & 32768) != 0 ? ga_mention_byte(c4, o + 5, buf) : c4 in
    let c6 = (hhi & 8388608) != 0 ? ga_mention_byte(c5, o + 6, buf) : c5 in
    (hhi & 2147483648) != 0 ? ga_mention_byte(c6, o + 7, buf) : c6
  );

/// Iteration step scanning trailing bytes for `.gs` filename mentions.
effect(mmap) fn ga_mention_tail_step(ctx:int, ti:int, buf:int) -> int = ga_mention_byte(ctx, buf_u64(ctx, 480) + ti, buf);

/// Scans buffer `buf[0..n]` for `.gs` file mentions excluding `excl_fidx`.
effect(mmap) fn ga_scan_mentions(ctx:int, buf:int, n:int, excl_fidx:int) -> int =
  n < 4 ? 0 : (
    let words = n >> 3 in let tail = n & 7 in
    let u0 = ga_put64(ctx, 368, n) + ga_put64(ctx, 376, excl_fidx) + ga_put64(ctx, 480, words * 8) in
    let r0 = words > 0 ? iterate(ga_mention_word_step, words, ctx + (u0 & 0), buf) : (ctx + (u0 & 0)) in
    let r1 = tail > 0 ? iterate(ga_mention_tail_step, tail, r0, buf) : r0 in
    r1 & 0
  );

/// Streaming chunk step for ga_scan_ref_file (handles multi-MB .gsbundle files up to 64 MiB).
effect(mmap, fs_ro, fs_rw) fn ga_ref_chunk_step(st:int, ci:int, rbuf:int) -> int =
  let done = buf_u64(st, 24) in
  done != 0 ? st : (
    let fd = buf_u64(st, 0) in let ov = buf_u64(st, 8) in
    let ctx = buf_u64(st, 16) in let n = sys_read(fd, rbuf + ov, 2097000 - ov) in
    n <= 0 ? (let u = ga_put64(st, 24, 1) in st + (u & 0)) : (
      let tot = ov + n in let u0 = ga_scan_mentions(ctx, rbuf, tot, 0 - 1) in
      let nov = tot > 128 ? 128 : tot in let u1 = (n == (2097000 - ov)) ? ga_memcpy(rbuf, rbuf + (tot - nov), nov) : 0 in
      let u2 = ga_put64(st, 8, nov) + (n < (2097000 - ov) ? ga_put64(st, 24, 1) : 0) in
      st + ((u0 + u1 + u2) & 0)
    )
  );

/// Write ".gs-cache/gs-atlas-bundle.cache\0" into p and return p (works in git worktrees too).
effect(mmap) fn ga_bc_path(p:int) -> int =
  let u0 = buf_set_u64(p, 0, 7521962881231054638) in
  let u1 = buf_set_u64(p, 8, 7814978101232217957) in
  let u2 = buf_set_u64(p, 16, 7810489104204657505) in
  let u3 = buf_set_u64(p, 24, 28543748692717157) in
  p + ((u0 + u1 + u2 + u3) & 0);

/// Check if relpath[0..rlen) ends with ".gsbundle".
effect(mmap) fn ga_is_gsbundle(p:int, n:int) -> int =
  (n >= 10 && buf_u64(p, n - 9) == 7810489104209241902 && buf_u64(p, n - 8) == 7308326720894038887) ? 1 : 0;

/// Compute names_fp over all sorted .gs relpaths (independent of file mtimes).
effect(mmap) fn ga_bc_names_fp_step(h:int, i:int, mem:int) -> int =
  let p = mem + 192937984 + (i * 256) in let fm = mem + 193986560 + (i * 32) in
  let plen = buf_u64(fm, 16) in
  ga_mix62(ga_mix62(h, plen), ga_hash_slice(p, plen));

/// Initialize fail-closed .git/gs-atlas-bundle.cache state before ref walk.
effect(mmap, fs_ro) fn ga_bc_init(ctx:int) -> int =
  let mem = buf_u64(ctx, 144) in let fcnt = buf_u64(ctx, 264) in
  let bcs = mem + 48062144 in let bc_old = mem + 47800000 in
  let bc_new = mem + 47931072 in
  let nfp = fcnt > 0 ? iterate(ga_bc_names_fp_step, fcnt, 1469598103934665603 ^ fcnt, mem) : 1469598103934665603 in
  let u0 = ga_put64(bcs, 0, 0) + ga_put64(bcs, 8, 0) + ga_put64(bcs, 16, 0) + ga_put64(bcs, 24, 0) +
           ga_put64(bcs, 32, 0) + ga_put64(bcs, 40, 0) + ga_put64(bcs, 48, 0) +
           ga_put64(bcs, 56, nfp) + ga_put64(bcs, 64, 0) in
  let u1 = ga_put64(bc_new, 0, 5139525221647025714) + ga_put64(bc_new, 8, nfp) +
           ga_put64(bc_new, 16, 0) + ga_put64(bc_new, 24, 0) in
  let fd = sys_openat(0 - 100, ga_bc_path(bcs + 224), 131072, 0) in
  fd < 0 ? ((u0 + u1) & 0) : (
    let n = sys_read(fd, bc_old, 131072) in let cl = sys_close(fd) in
    let magic = n >= 3104 ? buf_u64(bc_old, 0) : 0 in let ofp = n >= 3104 ? buf_u64(bc_old, 8) : 0 in
    let ocnt = n >= 3104 ? buf_u64(bc_old, 16) : 999 in let opool = n >= 3104 ? buf_u64(bc_old, 24) : 99999 in
    let ok = (magic == 5139525221647025714 && ofp == nfp && ocnt <= 64 && opool <= 16000 &&
              n == 3104 + (opool * 8)) ? 1 : 0 in
    let u2 = ok == 1 ? (ga_put64(bcs, 0, 1) + ga_put64(bcs, 8, ocnt)) : 0 in
    (u0 + u1 + cl + u2) & 0
  );

/// Lookup (path_hash, size, mtime_sec, mtime_nsec) in BC_OLD; returns entry index or -1.
effect(mmap) fn ga_bc_find_step(found:int, i:int, bcs:int) -> int =
  found >= 0 ? found : (
    let bc_old = bcs - 262144 in let e = bc_old + 32 + (i * 48) in
    let st = bcs + 80 in
    (buf_u64(e, 0) == buf_u64(bcs, 72) &&
     buf_u64(e, 8) == buf_u64(st, 48) &&
     buf_u64(e, 16) == buf_u64(st, 88) &&
     buf_u64(e, 24) == buf_u64(st, 96)) ? i : (0 - 1)
  );

/// Replay hit hashes from BC_OLD entry into base_ht and copy them into BC_NEW.
effect(mmap) fn ga_bc_replay_step(ctx:int, i:int, off:int) -> int =
  let mem = buf_u64(ctx, 144) in let bcs = mem + 48062144 in
  let old_pool = mem + 47800000 + 3104 in let new_pool = mem + 47931072 + 3104 in
  let h = buf_u64(old_pool, (off + i) * 8) in let used = buf_u64(bcs, 24) in
  let u0 = ga_hit_base_ht(ctx, h) in let u1 = used < 16000 ? (ga_put64(new_pool, used * 8, h) + ga_put64(bcs, 24, used + 1)) : 0 in
  ctx + ((u0 + u1) & 0);

/// Save .git/gs-atlas-bundle.cache if any bundle missed or count changed.
effect(mmap, fs_rw, read) fn ga_bc_save(ctx:int) -> int =
  let mem = buf_u64(ctx, 144) in let bcs = mem + 48062144 in
  let bc_new = mem + 47931072 in
  let need = (buf_u64(bcs, 64) == 1 || buf_u64(bcs, 0) == 0 ||
              buf_u64(bcs, 16) != buf_u64(bcs, 8)) ? 1 : 0 in
  need == 0 ? 0 : (
    let ncnt = buf_u64(bcs, 16) in let npool = buf_u64(bcs, 24) in
    let u0 = ga_put64(bc_new, 16, ncnt) + ga_put64(bc_new, 24, npool) in let bp = ga_bc_path(bcs + 224) in
    let umk = buf_set_byte(bp, 9, 0) + sys_mkdirat(0 - 100, bp, 493) + buf_set_byte(bp, 9, 47) in
    let fd = sys_openat(0 - 100, bp + (umk & 0), 131649, 420) in
    fd < 0 ? (u0 & 0) : (
      let w = sys_write(fd, bc_new, 3104 + (npool * 8)) in let cl = sys_close(fd) in
      (u0 + w + cl) & 0
    )
  );

/// Raw streaming scan of a text file (including multi-MB .gsbundle) at relpath.
effect(mmap, fs_ro, fs_rw) fn ga_scan_ref_file_raw(ctx:int, relpath:int) -> int =
  let mem = buf_u64(ctx, 144) in let rbuf = mem + 44784128 in
  let fd = sys_openat(0 - 100, relpath, 131072, 0) in
  fd < 0 ? 0 : (
    let st = mem + 46881280 + 192 in let u0 = ga_put64(st, 0, fd) + ga_put64(st, 8, 0) + ga_put64(st, 16, ctx) + ga_put64(st, 24, 0) in
    let r = iterate(ga_ref_chunk_step, 32, st + (u0 & 0), rbuf) in let cl = sys_close(fd) in
    (r + cl) & 0
  );

/// Scan a text file at relpath; .gsbundle files use fail-closed (size, mtime) hit cache.
effect(mmap, fs_ro, fs_rw) fn ga_scan_ref_file(ctx:int, relpath:int, rlen:int) -> int =
  ga_is_gsbundle(relpath, rlen) == 0 ? ga_scan_ref_file_raw(ctx, relpath) : (
    let mem = buf_u64(ctx, 144) in let bcs = mem + 48062144 in
    let bc_old = mem + 47800000 in let bc_new = mem + 47931072 in
    let st = bcs + 80 in let src = sys_stat(relpath, st) in
    src != 0 ? ga_scan_ref_file_raw(ctx, relpath) : (
      let ph = ga_hash_slice(relpath, rlen) in let uph = ga_put64(bcs, 72, ph) in
      let ov = buf_u64(bcs, 0) in let ocnt = buf_u64(bcs, 8) in
      let idx = (ov == 1 && ocnt > 0) ? iterate(ga_bc_find_step, ocnt, 0 - 1, bcs + (uph & 0)) : (0 - 1) in let ncnt = buf_u64(bcs, 16) in
      idx >= 0 ? (
        let oe = bc_old + 32 + (idx * 48) in let off = buf_u64(oe, 32) in
        let hcnt = buf_u64(oe, 40) in let nstart = buf_u64(bcs, 24) in
        let ur = hcnt > 0 ? iterate(ga_bc_replay_step, hcnt, ctx, off) : ctx in
        let ue = ncnt < 64 ? (
          let ne = bc_new + 32 + (ncnt * 48) in
          ga_put64(ne, 0, ph) + ga_put64(ne, 8, buf_u64(st, 48)) +
          ga_put64(ne, 16, buf_u64(st, 88)) + ga_put64(ne, 24, buf_u64(st, 96)) +
          ga_put64(ne, 32, nstart) + ga_put64(ne, 40, hcnt) + ga_put64(bcs, 16, ncnt + 1)
        ) : 0 in
        (ur + ue) & 0
      ) : (
        let nstart = buf_u64(bcs, 24) in
        let u0 = ga_put64(bcs, 64, 1) + ga_put64(bcs, 32, 1) +
                 ga_put64(bcs, 40, nstart) + ga_put64(bcs, 48, 0) in
        let us = ga_scan_ref_file_raw(ctx + (u0 & 0), relpath) in let hcnt = buf_u64(bcs, 48) in
        let u1 = ga_put64(bcs, 32, 0) in
        let ue = ncnt < 64 ? (
          let ne = bc_new + 32 + (ncnt * 48) in
          ga_put64(ne, 0, ph) + ga_put64(ne, 8, buf_u64(st, 48)) +
          ga_put64(ne, 16, buf_u64(st, 88)) + ga_put64(ne, 24, buf_u64(st, 96)) +
          ga_put64(ne, 32, nstart) + ga_put64(ne, 40, hcnt) + ga_put64(bcs, 16, ncnt + 1)
        ) : 0 in
        (us + u1 + ue) & 0
      )
    )
  );

/// Check if haystack[0..hlen) contains needle[0..nlen) (case-sensitive).
effect(mmap) fn ga_contains_step(st:int, i:int, hay:int) -> int =
  let found = buf_u64(st, 0) in
  found == 1 ? st : (
    let nlen = buf_u64(st, 8) in let needle = buf_u64(st, 16) in
    let ctx = buf_u64(st, 24) in
    buf_byte(hay, i) == buf_byte(needle, 0) ? (
      ga_slices_eq(ctx, hay + i, needle, nlen) == 1 ? (let u = ga_put64(st, 0, 1) in st + (u & 0)) : st
    ) : st
  );

/// Returns 1 if byte slice `hay[0..hlen]` contains `needle[0..nlen]`.
effect(mmap) fn ga_contains(ctx:int, hay:int, hlen:int, needle:int, nlen:int) -> int =
  (nlen <= 0 || hlen < nlen) ? 0 : (
    let st = buf_u64(ctx, 144) + 46881280 + 256 in
    let u0 = ga_put64(st, 0, 0) + ga_put64(st, 8, nlen) + ga_put64(st, 16, needle) + ga_put64(st, 24, ctx) in
    let r = iterate(ga_contains_step, (hlen - nlen) + 1, st + (u0 & 0), hay) in
    buf_u64(r, 0)
  );

/// Returns 1 if byte slice `p[0..plen]` starts with prefix `pre[0..prelen]`.
effect(mmap) fn ga_starts_with(ctx:int, p:int, plen:int, pre:int, prelen:int) -> int = plen < prelen ? 0 : ga_slices_eq(ctx, p, pre, prelen);

/// Fail-closed protected-path classifier (pure byte checks, zero string literals).
/// Returns: 0=unprotected, 1=entry_main, 2=ci_path, 3=bootstrap_path, 4=github_path,
///          5=githooks_path, 6=evolution_path, 7=agents_md, 8=sha256sums, 9=fleet_protected.
effect(mmap) fn ga_match_at(ctx:int, hay:int, hlen:int, pat:int, plen:int) -> int =
  let st = buf_u64(ctx, 144) + 46881280 + 256 in
  (plen <= 0 || hlen < plen) ? 0 : (
    let u0 = ga_put64(st, 0, 0) + ga_put64(st, 8, plen) + ga_put64(st, 16, pat) + ga_put64(st, 24, ctx) in
    let r = iterate(ga_contains_step, (hlen - plen) + 1, st + (u0 & 0), hay) in
    buf_u64(r, 0)
  );

/// Returns 1 if path slice matches a protected fleet-critical path pattern.
effect(mmap) fn ga_fleet_hit(ctx:int, p:int, plen:int, sb:int) -> int =
  let u0 = buf_set_u64(sb, 0, 6874584755139080820) + buf_set_u64(sb, 8, 6447468) in
  let h0 = ga_match_at(ctx, p, plen, sb + (u0 & 0), 11) in
  let u1 = buf_set_u64(sb, 0, 6392799909394484) + buf_set_u64(sb, 0, buf_u64(sb, 0) + 6392799909394485) in
  let h1 = ga_match_at(ctx, p, plen, sb + (u1 & 0), 7) in
  let u2 = buf_set_u64(sb, 0, 3275092674338515319) + buf_set_u64(sb, 8, 111550524584053) in
  let h2 = ga_match_at(ctx, p, plen, sb + (u2 & 0), 14) in
  let u3 = buf_set_u64(sb, 0, 7954814273320018275) + buf_set_u64(sb, 8, 1751345522) in
  let h3 = ga_match_at(ctx, p, plen, sb + (u3 & 0), 12) in
  let u4 = buf_set_u64(sb, 0, 3509909644509853241) + buf_set_u64(sb, 0, buf_u64(sb, 0) + 3509909644509853242) + buf_set_u64(sb, 8, 7564589) in
  let h4 = ga_match_at(ctx, p, plen, sb + (u4 & 0), 11) in
  let u5 = buf_set_u64(sb, 0, 8459856205143238003) + buf_set_u64(sb, 8, 7959102402054091361) + buf_set_u64(sb, 16, 7566181) in
  let h5 = ga_match_at(ctx, p, plen, sb + (u5 & 0), 19) in
  let u6 = buf_set_u64(sb, 0, 7578825225578899055) + buf_set_u64(sb, 8, 30506424478299246) in
  let h6 = ga_match_at(ctx, p, plen, sb + (u6 & 0), 15) in
  let u7 = buf_set_u64(sb, 0, 7867055601730610799) + buf_set_u64(sb, 8, 7104865) in
  let h7 = ga_match_at(ctx, p, plen, sb + (u7 & 0), 11) in
  let u8 = buf_set_u64(sb, 0, 7309955097532201325) + buf_set_u64(sb, 8, 435778905459) in
  let h8 = ga_match_at(ctx, p, plen, sb + (u8 & 0), 13) in
  (h0 + h1 + h2 + h3 + h4 + h5 + h6 + h7 + h8) > 0 ? 1 : 0;

/// Exact fail-closed protection for the 6 dynamically-referenced modules (DYNAMIC_KEEP).
effect(mmap) fn ga_dynamic_keep_hit(ctx:int, p:int, plen:int, sb:int) -> int =
  let d0 = plen == 26 ? (let u = buf_set_u64(sb, 0, 7380385434744091251) + buf_set_u64(sb, 8, 8314057432803536744) + buf_set_u64(sb, 16, 3346304734418056045) + buf_set_byte(sb, 24, 103) + buf_set_byte(sb, 25, 115) in ga_slices_eq(ctx, p, sb + (u & 0), 26)) : 0 in
  let d1 = plen == 23 ? (let u = buf_set_u64(sb, 0, 7380385434744091251) + buf_set_u64(sb, 8, 7596839400935485288) + buf_set_u64(sb, 16, 32483071507133556) in ga_slices_eq(ctx, p, sb + (u & 0), 23)) : 0 in
  let d2 = plen == 23 ? (let u = buf_set_u64(sb, 0, 7810495691832390259) + buf_set_u64(sb, 8, 8458427999680684649) + buf_set_u64(sb, 16, 32483071289484398) in ga_slices_eq(ctx, p, sb + (u & 0), 23)) : 0 in
  let d3 = plen == 36 ? (let u = buf_set_u64(sb, 0, 8315667409749897076) + buf_set_u64(sb, 8, 7002923072360702253) + buf_set_u64(sb, 16, 8026385814398068082) + buf_set_u64(sb, 24, 7308905025187571058) + buf_set_u64(sb, 32, 1936141932) in ga_slices_eq(ctx, p, sb + (u & 0), 36)) : 0 in
  let d4 = plen == 53 ? (let u = buf_set_u64(sb, 0, 8386109769549901417) + buf_set_u64(sb, 8, 7310587337101963113) + buf_set_u64(sb, 16, 8389206853219477619) + buf_set_u64(sb, 24, 7310291492170920805) + buf_set_u64(sb, 32, 7304690661510509923) + buf_set_u64(sb, 40, 3564141044359063406) + buf_set_u64(sb, 48, 495652319792) in ga_slices_eq(ctx, p, sb + (u & 0), 53)) : 0 in
  let d5 = plen == 48 ? (let u = buf_set_u64(sb, 0, 8241989088176924002) + buf_set_u64(sb, 8, 8389754650524349291) + buf_set_u64(sb, 16, 7020660411048223593) + buf_set_u64(sb, 24, 7016437169844412975) + buf_set_u64(sb, 32, 8458160732090819954) + buf_set_u64(sb, 40, 8315666305825399662) in ga_slices_eq(ctx, p, sb + (u & 0), 48)) : 0 in
  (d0 + d1 + d2 + d3 + d4 + d5) > 0 ? 1 : 0;

/// Classifies a path slice and returns a non-zero protection reason code if guarded.
effect(mmap) fn ga_protected_reason(ctx:int, p:int, plen:int, flags:int) -> int =
  let sb = buf_u64(ctx, 144) + 46881280 + 3000 in
  (flags & 1) == 1 ? 1 :
  (plen >= 3 && buf_byte(p,0)==99 && buf_byte(p,1)==105 && buf_byte(p,2)==47) ? 2 :
  (plen >= 10 && buf_u64(p, 0) == 7021802808247545698 && buf_byte(p, 8) == 112 && buf_byte(p, 9) == 47) ? 3 :
  (plen >= 8 && buf_u64(p, 0) == 3414420558990370606) ? 4 :
  (plen >= 10 && buf_u64(p, 0) == 7741528778893518638 && buf_byte(p, 8) == 115 && buf_byte(p, 9) == 47) ? 5 :
  (plen >= 10 && buf_u64(p, 0) == 8028075858443859557 && buf_byte(p, 8) == 110 && buf_byte(p, 9) == 47) ? 6 :
  (let ua = buf_set_u64(sb, 0, 7867317220618356545) + buf_set_byte(sb, 8, 100) in
   ga_match_at(ctx, p, plen, sb + (ua & 0), 9) == 1) ? 7 :
  (let us = buf_set_u64(sb, 0, 6148317518395164755) + buf_set_byte(sb, 8, 77) + buf_set_byte(sb, 9, 83) in
   ga_match_at(ctx, p, plen, sb + (us & 0), 10) == 1) ? 8 :
  ga_fleet_hit(ctx, p, plen, sb) == 1 ? 9 :
  ga_dynamic_keep_hit(ctx, p, plen, sb) == 1 ? 10 : 0;

/// Append human-readable protection reason code (byte-safe, zero string literals).
effect(mmap) fn ga_append_reason(buf:int, lp:int, cap:int, r:int) -> int =
  r == 0 ? (ga_append_b(buf,lp,cap,122)+ga_append_b(buf,lp,cap,101)+ga_append_b(buf,lp,cap,114)+ga_append_b(buf,lp,cap,111)+ga_append_b(buf,lp,cap,95)+ga_append_b(buf,lp,cap,114)+ga_append_b(buf,lp,cap,101)+ga_append_b(buf,lp,cap,102)) :
  r == 1 ? (ga_append_b(buf,lp,cap,101)+ga_append_b(buf,lp,cap,110)+ga_append_b(buf,lp,cap,116)+ga_append_b(buf,lp,cap,114)+ga_append_b(buf,lp,cap,121)+ga_append_b(buf,lp,cap,95)+ga_append_b(buf,lp,cap,109)+ga_append_b(buf,lp,cap,97)+ga_append_b(buf,lp,cap,105)+ga_append_b(buf,lp,cap,110)) :
  r == 2 ? (ga_append_b(buf,lp,cap,99)+ga_append_b(buf,lp,cap,105)+ga_append_b(buf,lp,cap,95)+ga_append_b(buf,lp,cap,112)+ga_append_b(buf,lp,cap,97)+ga_append_b(buf,lp,cap,116)+ga_append_b(buf,lp,cap,104)) :
  r == 3 ? (ga_append_b(buf,lp,cap,98)+ga_append_b(buf,lp,cap,111)+ga_append_b(buf,lp,cap,111)+ga_append_b(buf,lp,cap,116)+ga_append_b(buf,lp,cap,115)+ga_append_b(buf,lp,cap,116)+ga_append_b(buf,lp,cap,114)+ga_append_b(buf,lp,cap,97)+ga_append_b(buf,lp,cap,112)+ga_append_b(buf,lp,cap,95)+ga_append_b(buf,lp,cap,112)+ga_append_b(buf,lp,cap,97)+ga_append_b(buf,lp,cap,116)+ga_append_b(buf,lp,cap,104)) :
  r == 4 ? (ga_append_b(buf,lp,cap,103)+ga_append_b(buf,lp,cap,105)+ga_append_b(buf,lp,cap,116)+ga_append_b(buf,lp,cap,104)+ga_append_b(buf,lp,cap,117)+ga_append_b(buf,lp,cap,98)+ga_append_b(buf,lp,cap,95)+ga_append_b(buf,lp,cap,112)+ga_append_b(buf,lp,cap,97)+ga_append_b(buf,lp,cap,116)+ga_append_b(buf,lp,cap,104)) :
  r == 5 ? (ga_append_b(buf,lp,cap,103)+ga_append_b(buf,lp,cap,105)+ga_append_b(buf,lp,cap,116)+ga_append_b(buf,lp,cap,104)+ga_append_b(buf,lp,cap,111)+ga_append_b(buf,lp,cap,111)+ga_append_b(buf,lp,cap,107)+ga_append_b(buf,lp,cap,115)) :
  r == 6 ? (ga_append_b(buf,lp,cap,101)+ga_append_b(buf,lp,cap,118)+ga_append_b(buf,lp,cap,111)+ga_append_b(buf,lp,cap,108)+ga_append_b(buf,lp,cap,117)+ga_append_b(buf,lp,cap,116)+ga_append_b(buf,lp,cap,105)+ga_append_b(buf,lp,cap,111)+ga_append_b(buf,lp,cap,110)) :
  r == 7 ? (ga_append_b(buf,lp,cap,97)+ga_append_b(buf,lp,cap,103)+ga_append_b(buf,lp,cap,101)+ga_append_b(buf,lp,cap,110)+ga_append_b(buf,lp,cap,116)+ga_append_b(buf,lp,cap,115)+ga_append_b(buf,lp,cap,95)+ga_append_b(buf,lp,cap,109)+ga_append_b(buf,lp,cap,100)) :
  r == 8 ? (ga_append_b(buf,lp,cap,115)+ga_append_b(buf,lp,cap,104)+ga_append_b(buf,lp,cap,97)+ga_append_b(buf,lp,cap,50)+ga_append_b(buf,lp,cap,53)+ga_append_b(buf,lp,cap,54)) :
  r == 9 ? (ga_append_b(buf,lp,cap,102)+ga_append_b(buf,lp,cap,108)+ga_append_b(buf,lp,cap,101)+ga_append_b(buf,lp,cap,101)+ga_append_b(buf,lp,cap,116)+ga_append_b(buf,lp,cap,95)+ga_append_b(buf,lp,cap,112)+ga_append_b(buf,lp,cap,114)+ga_append_b(buf,lp,cap,111)+ga_append_b(buf,lp,cap,116)) :
  r == 10 ? (ga_append_b(buf,lp,cap,100)+ga_append_b(buf,lp,cap,121)+ga_append_b(buf,lp,cap,110)+ga_append_b(buf,lp,cap,97)+ga_append_b(buf,lp,cap,109)+ga_append_b(buf,lp,cap,105)+ga_append_b(buf,lp,cap,99)+ga_append_b(buf,lp,cap,95)+ga_append_b(buf,lp,cap,107)+ga_append_b(buf,lp,cap,101)+ga_append_b(buf,lp,cap,101)+ga_append_b(buf,lp,cap,112)) :
           (ga_append_b(buf,lp,cap,100)+ga_append_b(buf,lp,cap,105)+ga_append_b(buf,lp,cap,114)+ga_append_b(buf,lp,cap,116)+ga_append_b(buf,lp,cap,121)+ga_append_b(buf,lp,cap,95)+ga_append_b(buf,lp,cap,103)+ga_append_b(buf,lp,cap,105)+ga_append_b(buf,lp,cap,116));

/// Parse unsigned decimal integer from buf[s..e).
effect(mmap) fn ga_parse_u64_step(acc:int, i:int, s:int) -> int =
  let c = buf_byte(s, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : acc;

/// Parses an unsigned decimal integer from slice `s[0..n]`.
effect(mmap) fn ga_parse_u64(s:int, n:int) -> int = n <= 0 ? 0 : iterate(ga_parse_u64_step, n, 0, s);

/// O(1) hash index for previous first_seen_unused_ts (prev_ht = mem + 47000000, 4096 x 16B: h, ts).
effect(mmap) fn ga_prev_ht_ins_step(done:int, k:int, ctx:int) -> int =
  done == 1 ? 1 : (
    let ht = buf_u64(ctx, 144) + 47000000 in let h = buf_u64(ctx, 240) in
    let ts = buf_u64(ctx, 248) in let slot = ((h + k) & 4095) * 16 in
    let cur = buf_u64(ht, slot) in
    (cur == 0 || cur == h) ? (
      let u = ga_put64(ht, slot, h) + ga_put64(ht, slot + 8, ts) in
      1 + (u & 0)
    ) : 0
  );

/// Iteration step indexing a line of previous unused timestamps into `prev_ht`.
effect(mmap) fn ga_prev_ht_build_step(st:int, i:int, buf:int) -> int =
  let c = buf_byte(buf, i) in let ls = buf_u64(st, 8) in
  let t1 = buf_u64(st, 16) in let t2 = buf_u64(st, 24) in
  let u_t = c == 9 ? (
    t1 == 0 ? ga_put64(st, 16, i) : (t2 == 0 ? ga_put64(st, 24, i) : 0)
  ) : 0 in
  let u_nl = c == 10 ? (
    let nt1 = t1 in let nt2 = t2 > nt1 ? t2 : i in
    let ok = (nt1 > ls && nt2 > nt1 + 1 && buf_byte(buf, ls) != 35) ? 1 : 0 in
    let u_i = ok == 1 ? (
      let ctx = buf_u64(st, 48) in let h = ga_hash_slice(buf + ls, nt1 - ls) in
      let ts = ga_parse_u64(buf + nt1 + 1, nt2 - (nt1 + 1)) in let u0 = ga_put64(ctx, 240, h) + ga_put64(ctx, 248, ts) in
      let r = iterate(ga_prev_ht_ins_step, 32, 0, ctx + (u0 & 0)) in
      r & 0
    ) : 0 in
    let u_r = ga_put64(st, 8, i + 1) + ga_put64(st, 16, 0) + ga_put64(st, 24, 0) in
    (u_i + u_r) & 0
  ) : 0 in
  st + ((u_t + u_nl) & 0);

/// Clears and builds the O(1) hash index of previous `first_seen_unused_ts` entries.
effect(mmap) fn ga_build_prev_ht(ctx:int, ulen:int) -> int =
  let mem = buf_u64(ctx, 144) in let ic = iterate(ga_ht16_clear_step, 4096, 0, mem + 47000000) in
  ulen <= 0 ? (ic & 0) : (
    let st = mem + 46881280 + 512 in
    let u0 = ga_put64(st, 0, 0) + ga_put64(st, 8, 0) + ga_put64(st, 16, 0) + ga_put64(st, 24, 0) + ga_put64(st, 48, ctx) in
    let r = iterate(ga_prev_ht_build_step, ulen, st + ((ic + u0) & 0), mem + 43735552) in
    r & 0
  );

/// Iteration step probing `prev_ht` for a path's previous unused timestamp.
effect(mmap) fn ga_prev_ht_get_step(res:int, k:int, ctx:int) -> int =
  res != 0 ? res : (
    let ht = buf_u64(ctx, 144) + 47000000 in let h = buf_u64(ctx, 240) in
    let slot = ((h + k) & 4095) * 16 in let cur = buf_u64(ht, slot) in
    cur == 0 ? (0 - 1) : (cur == h ? buf_u64(ht, slot + 8) : 0)
  );

/// Looks up the prior `first_seen_unused_ts` value for path `p[0..plen]`.
effect(mmap) fn ga_lookup_prev_ts(ctx:int, p:int, plen:int) -> int =
  let ulen = buf_u64(ctx, 296) in
  (ulen <= 0 || plen <= 0) ? 0 : (
    let h = ga_hash_slice(p, plen) in let u0 = ga_put64(ctx, 240, h) in
    let r = iterate(ga_prev_ht_get_step, 32, 0, ctx + (u0 & 0)) in
    r > 0 ? r : 0
  );

/// Read Unix epoch seconds from CLOCK_REALTIME.
effect(mmap, clock_gettime) fn ga_now_epoch(mem:int) -> int =
  let ts = mem + 46881280 in let r = sys_clock_gettime(0, ts) in
  r == 0 ? buf_u64(ts, 0) : 0;

/// Fail-closed per-file git dirty check (only called in --gc-unused --apply).
/// Returns 0 if clean (or not a git repo), 1 if dirty or git check failed.
effect(mmap, fs_ro, fs_rw, read, write, close, proc, exit_group) fn ga_check_file_dirty_git(mem:int, path:int) -> int =
  let gsc = mem + 46881280 + 1024 in let gp = gsc + 480 in
  let ugp = buf_set_u64(gp, 0, 1953064750) in
  let gfd = sys_openat(0 - 100, gp + (ugp & 0), 131072, 0) in
  gfd < 0 ? 0 : (
    let gcl = sys_close(gfd) in let fds = gsc in
    let pr = sys_pipe2(fds, 0) in
    pr < 0 ? (1 + (gcl & 0)) : (
      let rfd = buf_byte(fds, 0) | (buf_byte(fds, 1) << 8) | (buf_byte(fds, 2) << 16) | (buf_byte(fds, 3) << 24) in
      let wfd = buf_byte(fds, 4) | (buf_byte(fds, 5) << 8) | (buf_byte(fds, 6) << 16) | (buf_byte(fds, 7) << 24) in let pid = sys_fork() in
      pid < 0 ? (let c0 = sys_close(rfd) + sys_close(wfd) in 1 + ((gcl + c0) & 0)) :
      pid == 0 ? (
        let d0 = sys_dup2(wfd, 1) in let d1 = sys_close(rfd) + sys_close(wfd) in
        let av = gsc + 64 in let ep = gsc + 128 in
        let sb = gsc + 512 in
        let us0 = buf_set_u64(sb, 0, 7955998172649846063) + buf_set_u64(sb, 8, 1953064751) in
        let us1 = buf_set_u64(sb, 16, 126948300911731) in
        let us2 = buf_set_u64(sb, 24, 7810758471891037485) + buf_set_u64(sb, 32, 7235937) in
        let us3 = buf_set_byte(sb, 40, 45) + buf_set_byte(sb, 41, 45) + buf_set_byte(sb, 42, 0) in
        let u0 = ga_put64(av, 0, sb) + ga_put64(av, 8, sb + 16) +
                 ga_put64(av, 16, sb + 24) + ga_put64(av, 24, sb + 40) +
                 ga_put64(av, 32, path) + ga_put64(av, 40, 0) + ga_put64(ep, 0, 0) in
        let ex = sys_execve(sb, av, ep + ((d0 + d1 + us0 + us1 + us2 + us3 + u0) & 0)) in
        sys_exit(127 + (ex & 0))
      ) : (
        let cw = sys_close(wfd) in let ob = gsc + 256 in
        let nr = sys_read(rfd, ob, 512) in let cr = sys_close(rfd) in
        let stp = gsc + 16 in let w = sys_wait4(pid, stp, 0, 0) in
        let wst = buf_byte(stp, 0) | (buf_byte(stp, 1) << 8) | (buf_byte(stp, 2) << 16) | (buf_byte(stp, 3) << 24) in
        let exc = (wst & 127) == 0 ? ((wst >> 8) & 255) : 127 in
        (w < 0 || exc != 0 || nr > 0) ? (1 + ((gcl + cw + cr) & 0)) : (0 + ((gcl + cw + cr) & 0))
      )
    )
  );

/// Check if directory name should be skipped during non-.gs reference walk (allows .githooks/.github).
effect(mmap) fn ga_ref_skip_dir(name:int, nlen:int) -> int =
  let c0 = buf_byte(name, 0) in
  c0 == 46 ? (
    (nlen == 9 && buf_u64(name, 1) == 8316863661154265447) ? 0 :
    (nlen == 7 && (buf_u64(name, 1) & 281474976710655) == 108256403155303) ? 0 : 1
  ) : ga_skip_dir(name, nlen);

/// Check if file is a generated atlas-* report (excluded from ref scan to avoid self-references).
effect(mmap) fn ga_is_self_atlas_report(dir_p:int, dlen:int, name_p:int, nlen:int) -> int =
  let off = (dlen == 11 && buf_byte(dir_p, 0) == 46 && buf_byte(dir_p, 1) == 47) ? 2 : (dlen == 9 ? 0 : 0 - 1) in
  let in_evo = off >= 0 &&
               buf_u64(dir_p, off) == 8028075858443859557 && buf_byte(dir_p, off + 8) == 110 ? 1 : 0 in
  let is_apre = in_evo == 1 && nlen >= 6 &&
                (buf_u64(name_p, 0) & 281474976710655) == 49973578986593 ? 1 : 0 in
  is_apre == 0 ? 0 : (
    let is_rm = nlen == 17 &&
                buf_u64(name_p, 6) == 3346281645599715186 && buf_byte(name_p, 14) == 116 && buf_byte(name_p, 15) == 115 && buf_byte(name_p, 16) == 118 ? 1 : 0 in
    is_rm == 1 ? 0 : 1
  );

/// Check if file is in root (.), .githooks, .github, ci/, or scripts/ where extensionless text/hooks live.
effect(mmap) fn ga_is_ref_dir_special(dir_p:int, dlen:int) -> int =
  dlen == 1 ? 1 : (
    let o = (dlen >= 2 && buf_byte(dir_p, 0) == 46 && buf_byte(dir_p, 1) == 47) ? 2 : 0 in let rem = dlen - o in
    (rem == 2 && buf_byte(dir_p, o) == 99 && buf_byte(dir_p, o + 1) == 105) ? 1 :
    (rem == 7 && (buf_u64(dir_p, o) & 72057594037927935) == 32497648475988851) ? 1 :
    (rem >= 7 && (buf_u64(dir_p, o) & 1099511627775) == 448629663534 &&
     (buf_byte(dir_p, o + 5) == 111 || buf_byte(dir_p, o + 5) == 117)) ? 1 : 0
  );

/// Check if filename has a binary suffix we must skip during ref scan.
effect(mmap) fn ga_is_bin_ref_ext(name:int, nlen:int) -> int =
  let b4 = nlen >= 4 && buf_byte(name, nlen - 4) == 46 && (
    (buf_byte(name, nlen - 3) == 101 && buf_byte(name, nlen - 2) == 108 && buf_byte(name, nlen - 1) == 102) ||
    (buf_byte(name, nlen - 3) == 98 && buf_byte(name, nlen - 2) == 105 && buf_byte(name, nlen - 1) == 110) ||
    (buf_byte(name, nlen - 3) == 112 && buf_byte(name, nlen - 2) == 110 && buf_byte(name, nlen - 1) == 103) ||
    (buf_byte(name, nlen - 3) == 116 && buf_byte(name, nlen - 2) == 97 && buf_byte(name, nlen - 1) == 114) ||
    (buf_byte(name, nlen - 3) == 122 && buf_byte(name, nlen - 2) == 105 && buf_byte(name, nlen - 1) == 112) ||
    (buf_byte(name, nlen - 3) == 105 && buf_byte(name, nlen - 2) == 100 && buf_byte(name, nlen - 1) == 120)
  ) ? 1 : 0 in
  let b3 = nlen >= 3 && buf_byte(name, nlen - 3) == 46 && (
    (buf_byte(name, nlen - 2) == 115 && buf_byte(name, nlen - 1) == 111) ||
    (buf_byte(name, nlen - 2) == 103 && buf_byte(name, nlen - 1) == 122) ||
    (buf_byte(name, nlen - 2) == 120 && buf_byte(name, nlen - 1) == 122)
  ) ? 1 : 0 in
  (b3 + b4) > 0 ? 1 : 0;

/// Check if non-.gs file should be scanned for .gs basename mentions.
effect(mmap) fn ga_is_ref_text_file(dir_p:int, dlen:int, name:int, nlen:int) -> int =
  (ga_is_gs_file(name, nlen) == 1 || ga_is_self_atlas_report(dir_p, dlen, name, nlen) == 1 ||
   ga_is_bin_ref_ext(name, nlen) == 1) ? 0 : (
    ga_is_ref_dir_special(dir_p, dlen) == 1 ? 1 : (
      let c1 = buf_byte(name, nlen - 1) in let c2 = buf_byte(name, nlen - 2) in
      let c3 = buf_byte(name, nlen - 3) in let c4 = nlen >= 4 ? buf_byte(name, nlen - 4) : 0 in
      let c5 = nlen >= 5 ? buf_byte(name, nlen - 5) : 0 in
      let e2 = nlen >= 4 && c3 == 46 && (
        (c2 == 106 && c1 == 115) || (c2 == 112 && c1 == 121) || (c2 == 115 && c1 == 104)
      ) ? 1 : 0 in
      let e3 = nlen >= 5 && c4 == 46 && (
        ((c3 == 109 || c3 == 99) && c2 == 106 && c1 == 115) ||
        (c3 == 116 && c2 == 115 && c1 == 118) ||
        (c3 == 121 && c2 == 109 && c1 == 108) ||
        (c3 == 116 && c2 == 120 && c1 == 116) ||
        (c3 == 99 && c2 == 102 && c1 == 103)
      ) ? 1 : 0 in
      let e4 = nlen >= 6 && c5 == 46 && (
        (c4 == 106 && c3 == 115 && c2 == 111 && c1 == 110) ||
        (c4 == 116 && c3 == 111 && c2 == 109 && c1 == 108) ||
        (c4 == 121 && c3 == 97 && c2 == 109 && c1 == 108) ||
        (c4 == 99 && c3 == 111 && c2 == 110 && c1 == 102)
      ) ? 1 : 0 in
      let e5 = nlen >= 7 && buf_byte(name, nlen - 6) == 46 &&
               c5 == 106 && c4 == 115 && c3 == 111 && c2 == 110 && c1 == 108 ? 1 : 0 in
      let e9 = nlen >= 10 && buf_byte(name, nlen - 9) == 46 &&
               buf_byte(name, nlen - 8) == 103 && buf_byte(name, nlen - 7) == 115 &&
               buf_byte(name, nlen - 6) == 98 && c5 == 117 && c4 == 110 &&
               c3 == 100 && c2 == 108 && c1 == 101 ? 1 : 0 in
      (e2 + e3 + e4 + e5 + e9) > 0 ? 1 : 0
    )
  );

/// Process one linux_dirent64 entry during non-.gs reference walk.
effect(mmap, fs_ro, fs_rw) fn ga_ref_dent_step(ctx:int, i:int, dbuf:int) -> int =
  let off = buf_u64(ctx, 192) in let dn = buf_u64(ctx, 200) in
  off >= dn ? ctx : (
    let reclen = buf_byte(dbuf, off + 16) | (buf_byte(dbuf, off + 17) << 8) in
    reclen <= 19 ? (let u = ga_put64(ctx, 192, dn) in ctx + (u & 0)) : (
      let dtype = buf_byte(dbuf, off + 18) in let name_p = dbuf + off + 19 in
      let mem = buf_u64(ctx, 144) in let sc = mem + 1052672 in
      let nlen = ga_strlen(name_p, 240, sc) in let head = buf_u64(ctx, 0) in
      let dir_p = mem + 4096 + (head * 256) in let dlen = buf_u64(ctx, 208) in
      let u_act =
        dtype == 4 ? (
          ga_ref_skip_dir(name_p, nlen) == 1 ? 0 : (
            let tail = buf_u64(ctx, 8) in
            (tail < 4095 && dlen + 1 + nlen < 250) ? (
              let slot = mem + 4096 + (tail * 256) in let clen = ga_join_path(slot, dir_p, dlen, name_p, nlen) in
              let ut = ga_put64(ctx, 8, tail + 1) in
              (clen + ut) & 0
            ) : 0
          )
        ) : (
          dtype == 8 ? (
            ga_is_ref_text_file(dir_p, dlen, name_p, nlen) == 1 ? (
              let cpath = sc + 256 in let clen = (dlen + 1 + nlen < 250) ? ga_join_path(cpath, dir_p, dlen, name_p, nlen) : 0 in
              clen > 0 ? ga_scan_ref_file(ctx, cpath, clen) : 0
            ) : 0
          ) : 0
        ) in
      let un = ga_put64(ctx, 192, off + reclen) in
      ctx + ((u_act + un) & 0)
    )
  );

/// Read one batch of getdents64 during non-.gs reference walk.
effect(mmap, fs_ro, fs_rw) fn ga_ref_dir_batch_step(ctx:int, i:int, dbuf:int) -> int =
  let fd = buf_u64(ctx, 216) in
  fd < 0 ? ctx : (
    let n = sys_getdents64(fd, dbuf, 65536) in
    n <= 0 ? (let u = ga_put64(ctx, 216, 0 - 1) in ctx + (u & 0)) : (
      let u0 = ga_put64(ctx, 192, 0) + ga_put64(ctx, 200, n) in
      iterate(ga_ref_dent_step, (n >> 4) + 2, ctx + (u0 & 0), dbuf)
    )
  );

/// Pop one directory from BFS queue and scan non-.gs reference files inside it.
effect(mmap, fs_ro, fs_rw) fn ga_ref_walk_step(ctx:int, i:int, dbuf:int) -> int =
  let head = buf_u64(ctx, 0) in let tail = buf_u64(ctx, 8) in
  head >= tail ? ctx : (
    let mem = buf_u64(ctx, 144) in let sc = mem + 1052672 in
    let dir_p = mem + 4096 + (head * 256) in let dlen = ga_strlen(dir_p, 250, sc) in
    let fd = sys_openat(0 - 100, dir_p, 196608, 0) in
    let u0 = fd < 0 ? 0 : (
      let ua = ga_put64(ctx, 208, dlen) + ga_put64(ctx, 216, fd) in let r = iterate(ga_ref_dir_batch_step, 16, ctx + (ua & 0), dbuf) in
      let cl = sys_close(fd) in
      (r + cl) & 0
    ) in
    let u1 = ga_put64(ctx, 0, head + 1) in
    ctx + ((u0 + u1) & 0)
  );

/// Scan reference files outside .gs (.mjs/.js/.py/.sh/.tsv/.json/.jsonl/.toml/.yml/.yaml/.txt, root, hooks, ci/).
effect(mmap, fs_ro, fs_rw) fn ga_scan_all_ref_files(ctx:int, rm_buf:int, rn:int) -> int =
  let mem = buf_u64(ctx, 144) in let u0 = rn > 0 ? ga_scan_mentions(ctx, rm_buf, rn, 0 - 1) : 0 in
  let iq = buf_set_byte(mem + 4096, 0, 46) + buf_set_byte(mem + 4096, 1, 0) in let ubc0 = ga_bc_init(ctx) in
  let uq = ga_put64(ctx, 0, 0) + ga_put64(ctx, 8, 1) in
  let rw = iterate(ga_ref_walk_step, 4096, ctx + ((u0 + iq + ubc0 + uq) & 0), mem + 1118208) in let ubc1 = ga_bc_save(ctx) in
  (rw + ubc1) & 0;

/// Process one file for unused detection & optional grace-period auto-GC.
effect(mmap, fs_ro, fs_rw, read, write, close, proc, unlinkat, exit_group) fn ga_unused_file_step(ctx:int, i:int, out_buf:int) -> int =
  let fcnt = buf_u64(ctx, 264) in
  i >= fcnt ? ctx : (
    let mem = buf_u64(ctx, 144) in let fm = mem + 193986560 + (i * 32) in
    let refs = buf_u64(fm, 8) in
    refs > 0 ? ctx : (
      let flags = buf_u64(fm, 0) in let plen = buf_u64(fm, 16) in
      let p = mem + 192937984 + (i * 256) in let pr = ga_protected_reason(ctx, p, plen, flags) in
      let now_ts = buf_u64(ctx, 288) in let prev_ts = ga_lookup_prev_ts(ctx, p, plen) in
      let fs_ts = prev_ts > 0 ? prev_ts : now_ts in let age = now_ts >= fs_ts ? (now_ts - fs_ts) : 0 in
      let gc_mode = buf_u64(ctx, 312) in let grace = buf_u64(ctx, 320) in
      let sc = mem + 1052672 + 16384 in
      let u_cnt = pr == 0 ? ga_put64(ctx, 280, buf_u64(ctx, 280) + 1) : ga_put64(ctx, 344, buf_u64(ctx, 344) + 1) in
      let dirty = (gc_mode == 2 && pr == 0 && age >= grace) ? ga_check_file_dirty_git(mem, p) : 0 in
      let deleted = (gc_mode == 2 && pr == 0 && age >= grace && dirty == 0) ? (sys_unlinkat(0 - 100, p, 0) == 0 ? 1 : 0) : 0 in
      let u_gc = gc_mode == 0 ? 0 : (
        pr != 0 ? (
          let w0 = sys_write(1, "PROTECTED path=", 15) + sys_write(1, p, plen) + sys_write(1, " reason=", 8) in let rlp = sc + 128 in
          let u_rl = ga_put64(rlp, 0, 0) in let u_rb = ga_append_reason(sc + 144, rlp, 32, pr) in
          let w1 = sys_write(1, sc + 144, buf_u64(rlp, 0)) + sys_write(1, "\n", 1) in
          (w0 + u_rl + u_rb + w1) & 0
        ) :
        age < grace ? (
          let u_q = ga_put64(ctx, 352, buf_u64(ctx, 352) + 1) in
          let w0 = sys_write(1, "QUARANTINE path=", 16) + sys_write(1, p, plen) +
                   sys_write(1, " age_sec=", 9) + ga_write_u64(1, age, sc) +
                   sys_write(1, " grace_sec=", 11) + ga_write_u64(1, grace, sc) +
                   sys_write(1, " UNUSED=1\n", 10) in
          (u_q + w0) & 0
        ) :
        dirty == 1 ? (
          let u_b = ga_put64(ctx, 360, buf_u64(ctx, 360) + 1) in
          let w0 = sys_write(1, "BLOCKED_DIRTY path=", 19) + sys_write(1, p, plen) +
                   sys_write(1, " reason=dirty_git\n", 18) in
          (u_b + w0) & 0
        ) :
        deleted == 1 ? (
          let u_d = ga_put64(ctx, 328, buf_u64(ctx, 328) + 1) in
          let w0 = sys_write(1, "GC_DELETED path=", 16) + sys_write(1, p, plen) +
                   sys_write(1, " age_sec=", 9) + ga_write_u64(1, age, sc) +
                   sys_write(1, "\n", 1) in
          (u_d + w0) & 0
        ) : (
          let u_e = ga_put64(ctx, 336, buf_u64(ctx, 336) + 1) in
          let w0 = sys_write(1, gc_mode == 2 ? "GC_ERROR path=" : "GC_DRY_RUN path=", gc_mode == 2 ? 14 : 16) +
                   sys_write(1, p, plen) +
                   sys_write(1, " age_sec=", 9) + ga_write_u64(1, age, sc) +
                   sys_write(1, " grace_sec=", 11) + ga_write_u64(1, grace, sc) +
                   sys_write(1, " UNUSED=1\n", 10) in
          (u_e + w0) & 0
        )
      ) in
      let u_row = deleted == 1 ? 0 : (
        let olp = ctx + 304 in let a0 = ga_append(out_buf, olp, 524000, p, plen) in
        let a1 = ga_append_b(out_buf, olp, 524000, 9) in let a2 = ga_append_u64(out_buf, olp, 524000, fs_ts, sc) in
        let a3 = ga_append_b(out_buf, olp, 524000, 9) in let a4 = ga_append_u64(out_buf, olp, 524000, refs, sc) in
        let a5 = ga_append_b(out_buf, olp, 524000, 9) in let a6 = ga_append_b(out_buf, olp, 524000, pr > 0 ? 49 : 48) in
        let a7 = ga_append_b(out_buf, olp, 524000, 9) in let a8 = ga_append_reason(out_buf, olp, 524000, pr) in
        let a9 = ga_append_b(out_buf, olp, 524000, 10) in
        (a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9) & 0
      ) in
      ctx + ((u_cnt + u_gc + u_row) & 0)
    )
  );

/// Parse --gc-unused flags: --dry-run (default), --apply, --grace-hours <N> (default 72).
effect(mmap) fn ga_parse_gc_arg_step(ctx:int, i:int, ac:int) -> int =
  let idx = i + 2 in
  idx >= ac ? ctx : (
    let p = cli_argv_ptr(idx) in let c0 = buf_byte(p, 0) in
    let c1 = buf_byte(p, 1) in let c2 = buf_byte(p, 2) in
    let u = (c0 == 45 && c1 == 45 && c2 == 100) ? ga_put64(ctx, 312, 1) :
            (c0 == 45 && c1 == 45 && c2 == 97) ? ga_put64(ctx, 312, 2) :
            (c0 == 45 && c1 == 45 && c2 == 103 && idx + 1 < ac) ? (
              let np = cli_argv_ptr(idx + 1) in let nlen = ga_strlen(np, 16, buf_u64(ctx, 144) + 46881280 + 768) in
              let hrs = ga_parse_u64(np, nlen) in
              ga_put64(ctx, 320, hrs * 3600)
            ) : 0 in
    ctx + (u & 0)
  );

/// Parses CLI arguments for atlas garbage-collection mode into `ctx`.
effect(mmap) fn ga_parse_gc_args(ac:int, ctx:int) -> int =
  let u0 = ga_put64(ctx, 144, ctx) + ga_put64(ctx, 312, 1) + ga_put64(ctx, 320, 72 * 3600) in
  let r = ac > 2 ? iterate(ga_parse_gc_arg_step, ac - 2, ctx + (u0 & 0), ac) : ctx in
  r & 0;

/// Filter compact binary raw call stream (header t=255, edge 1<=t<=96).
effect(mmap) fn ga_filter_bin_step(ctx:int, i:int, raw_buf:int) -> int =
  let pos = buf_u64(ctx, 400) in let rlen = buf_u64(ctx, 416) in
  pos >= rlen ? ctx : (
    let t = buf_byte(raw_buf, pos) in let mem = buf_u64(ctx, 144) in
    t == 255 ? (
      let hw = buf_u64(raw_buf, pos) in
      let fidx = (hw >> 8) & 65535 in
      let cln = (hw >> 24) & 4294967295 in
      let cflen = (hw >> 56) & 255 in let fm = mem + 193986560 + (fidx * 32) in
      let cp = mem + 192937984 + (fidx * 256) in let cpl = buf_u64(fm, 16) in
      let suf = mem + 21363200 in let suf_lp = ctx + 624 in
      let sc = mem + 1052672 + 16384 in let u0 = ga_put64(suf_lp, 0, 0) in
      let w0 = ga_append_b(suf, suf_lp, 512, 9) in let w1 = ga_append(suf, suf_lp, 512, cp, cpl) in
      let w2 = ga_append_b(suf, suf_lp, 512, 58) in let w3 = ga_append_u64(suf, suf_lp, 512, cln, sc + 64) in
      let w4 = ga_append_b(suf, suf_lp, 512, 9) in let w5 = ga_append(suf, suf_lp, 512, raw_buf + pos + 8, cflen) in
      let w6 = ga_append_b(suf, suf_lp, 512, 10) in
      let up = ga_put64(ctx, 400, pos + 8 + cflen) + ga_put64(ctx, 424, 0) + ga_put64(ctx, 632, cp) + ga_put64(ctx, 640, cpl) in
      ctx + ((u0 + w0 + w1 + w2 + w3 + w4 + w5 + w6 + up) & 0)
    ) : (
      let nlen = t in let name_ptr = raw_buf + pos + 1 in
      let h = (nlen >= 2 && nlen <= 96) ? ga_hash_slice(name_ptr, nlen) : 0 in
      let ht = mem + 41638400 in let s0 = (h & 131071) * 16 in
      let c0 = h != 0 ? buf_u64(ht, s0) : 0 in
      let hit_f =
        c0 == 0 ? (0 - 2) :
        c0 == h ? (buf_u64(ht, s0 + 8) - 1) : (
          let u0 = ga_put64(ctx, 240, h) in
          iterate(ga_def_file_find_step, 64, 0, ctx + (u0 & 0)) == 1 ? buf_u64(ctx, 648) : (0 - 2)
        ) in
      let def_h = hit_f != (0 - 2) ? h : 0 in
      let dup = (def_h != 0 && def_h == buf_u64(ctx, 424)) ? 1 : 0 in
      let u_w = (def_h != 0 && dup == 0) ? (
        let call_buf = mem + 83886080 in let c_cur = buf_u64(ctx, 448) in
        let suf_len = buf_u64(ctx, 624) in let tot = nlen + suf_len in
        let ov = (c_cur + tot >= 16000000) ? ga_mark_ovf(ctx, 2) : 0 in
        let a = ov == 0 ? (
          ga_memcpy(call_buf + c_cur, name_ptr, nlen) +
          ga_memcpy(call_buf + c_cur + nlen, mem + 21363200, suf_len) +
          ga_put64(ctx, 448, c_cur + tot)
        ) : 0 in
        let b = ga_put64(ctx, 424, def_h) in let d = ga_put64(ctx, 432, buf_u64(ctx, 432) + 1) in
        let cr = hit_f >= 0 ? (
          let callee_p = mem + 192937984 + (hit_f * 256) in
          let caller_p = buf_u64(ctx, 632) in
          let fm = mem + 193986560 + (hit_f * 32) in
          let same = caller_p == callee_p ? 1 : (
            let cpl = buf_u64(ctx, 640) in
            let callee_plen = buf_u64(fm, 16) in
            (cpl == callee_plen && ga_slices_eq(ctx, caller_p, callee_p, cpl) == 1) ? 1 : 0
          ) in
          same == 0 ? (ga_put64(fm, 8, buf_u64(fm, 8) + 1) & 0) : 0
        ) : 0 in
        (ov + a + b + d + cr) & 0
      ) : 0 in
      let up = ga_put64(ctx, 400, pos + 1 + nlen) in
      ctx + ((u_w + up) & 0)
    )
  );


/// Returns 1 if ASCII byte `c` is a decimal digit (`0`–`9`).
effect(mmap) fn ga_is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

/// Iteration step populating one byte entry of the identifier character lookup table.
effect(mmap) fn ga_init_id_lut_step(lut:int, i:int, z:int) -> int =
  let v = ((i >= 97 && i <= 122) || (i >= 65 && i <= 90) || (i >= 48 && i <= 57) || i == 95) ? 1 : 0 in
  lut + (ga_sb(lut, i, v) & 0);

/// Walks backwards up to 8 identifier bytes from `p` bounded by `s`.
effect(mmap) fn ga_back_id8(fbuf:int, p:int, s:int, lut:int) -> int =
  (p <= s || buf_byte(lut, buf_byte(fbuf, p - 1)) == 0) ? p :
  (p - 1 <= s || buf_byte(lut, buf_byte(fbuf, p - 2)) == 0) ? (p - 1) :
  (p - 2 <= s || buf_byte(lut, buf_byte(fbuf, p - 3)) == 0) ? (p - 2) :
  (p - 3 <= s || buf_byte(lut, buf_byte(fbuf, p - 4)) == 0) ? (p - 3) :
  (p - 4 <= s || buf_byte(lut, buf_byte(fbuf, p - 5)) == 0) ? (p - 4) :
  (p - 5 <= s || buf_byte(lut, buf_byte(fbuf, p - 6)) == 0) ? (p - 5) :
  (p - 6 <= s || buf_byte(lut, buf_byte(fbuf, p - 7)) == 0) ? (p - 6) :
  (p - 7 <= s || buf_byte(lut, buf_byte(fbuf, p - 8)) == 0) ? (p - 7) : (p - 8);

/// Skips forward up to 8 consecutive ASCII decimal digits from `p` bounded by `e`.
effect(mmap) fn ga_skip_dig8(fbuf:int, p:int, e:int) -> int =
  (p >= e || ga_is_dig(buf_byte(fbuf, p)) == 0) ? p :
  (p + 1 >= e || ga_is_dig(buf_byte(fbuf, p + 1)) == 0) ? (p + 1) :
  (p + 2 >= e || ga_is_dig(buf_byte(fbuf, p + 2)) == 0) ? (p + 2) :
  (p + 3 >= e || ga_is_dig(buf_byte(fbuf, p + 3)) == 0) ? (p + 3) :
  (p + 4 >= e || ga_is_dig(buf_byte(fbuf, p + 4)) == 0) ? (p + 4) :
  (p + 5 >= e || ga_is_dig(buf_byte(fbuf, p + 5)) == 0) ? (p + 5) :
  (p + 6 >= e || ga_is_dig(buf_byte(fbuf, p + 6)) == 0) ? (p + 6) :
  (p + 7 >= e || ga_is_dig(buf_byte(fbuf, p + 7)) == 0) ? (p + 7) : (p + 8);

/// Finds the starting offset of the identifier ending at `pos` within `[s, pos)`.
effect(mmap) fn ga_back_id_start(fbuf:int, pos:int, s:int, lut:int) -> int =
  let p0 = ga_back_id8(fbuf, pos, s, lut) in
  p0 != pos - 8 ? p0 : (
    let p1 = ga_back_id8(fbuf, p0, s, lut) in
    p1 != p0 - 8 ? p1 : (
      let p2 = ga_back_id8(fbuf, p1, s, lut) in
      p2 != p1 - 8 ? p2 : (
        let p3 = ga_back_id8(fbuf, p2, s, lut) in
        p3 != p2 - 8 ? p3 : (
          let p4 = ga_back_id8(fbuf, p3, s, lut) in
          p4 != p3 - 8 ? p4 : (
            let p5 = ga_back_id8(fbuf, p4, s, lut) in
            p5 != p4 - 8 ? p5 : (
              let p6 = ga_back_id8(fbuf, p5, s, lut) in
              p6 != p5 - 8 ? p6 : (
                let p7 = ga_back_id8(fbuf, p6, s, lut) in
                p7 != p6 - 8 ? p7 : (
                  let p8 = ga_back_id8(fbuf, p7, s, lut) in
                  p8 != p7 - 8 ? p8 : (
                    let p9 = ga_back_id8(fbuf, p8, s, lut) in
                    p9 != p8 - 8 ? p9 : (
                      let p10 = ga_back_id8(fbuf, p9, s, lut) in
                      p10 != p9 - 8 ? p10 : (
                        let p11 = ga_back_id8(fbuf, p10, s, lut) in
                        p11
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

/// Extracts the identifier immediately before `(` at `pos` and emits a call edge.
effect(mmap) fn ga_emit_call_at(ctx:int, fbuf:int, s:int, pos:int, lut:int) -> int =
  (pos <= s || buf_byte(lut, buf_byte(fbuf, pos - 1)) == 0) ? 0 : (
    let st0 = ga_back_id_start(fbuf, pos, s, lut) in let raw_len = pos - st0 in
    raw_len > 96 ? (0 - 1) : (
      let st1 = ga_is_dig(buf_byte(fbuf, st0)) == 1 ? ga_skip_dig8(fbuf, st0, pos) : st0 in
      let st2 = (st1 < pos && ga_is_dig(buf_byte(fbuf, st1)) == 1) ? ga_skip_dig8(fbuf, st1, pos) : st1 in
      (st2 < pos && ga_is_dig(buf_byte(fbuf, st2)) == 1) ? (0 - 1) : (
        let id_len = pos - st2 in
        id_len >= 2 ? ga_emit_raw_edge(ctx, fbuf + st2, id_len) : 0
      )
    )
  );

/// Iteration step scanning an 8-byte word for call-site delimiters.
effect(mmap) fn ga_scan_w_step(ctx:int, wi:int, fbuf:int) -> int =
  let st = buf_u64(ctx, 648) in
  st != 0 ? ctx : (
    let s = buf_u64(ctx, 392) in let pos = s + (wi * 8) in
    let w = buf_u64(fbuf, pos) in let ones = 72340172838076673 in let hbit = 128 * ones in
    let x1 = w ^ (34 * ones) in let x2 = w ^ (47 * ones) in
    let q_sl = (((x1 - ones) & (0 - 1 - x1)) | ((x2 - ones) & (0 - 1 - x2))) & hbit in
    q_sl != 0 ? (let u = ga_put64(ctx, 648, 1) in ctx + (u & 0)) : (
      let x0 = w ^ (40 * ones) in let hit = (x0 - ones) & (0 - 1 - x0) & hbit in
      hit == 0 ? ctx : (
        let lut = buf_u64(ctx, 144) + 1052672 + 8192 in
        let hlo = hit & 4294967295 in let hhi = hit >> 32 in
        let r0 = (hlo & 128) != 0 ? ga_emit_call_at(ctx, fbuf, s, pos, lut) : 0 in
        let r1 = (r0 >= 0 && (hlo & 32768) != 0) ? ga_emit_call_at(ctx, fbuf, s, pos + 1, lut) : r0 in
        let r2 = (r1 >= 0 && (hlo & 8388608) != 0) ? ga_emit_call_at(ctx, fbuf, s, pos + 2, lut) : r1 in
        let r3 = (r2 >= 0 && (hlo & 2147483648) != 0) ? ga_emit_call_at(ctx, fbuf, s, pos + 3, lut) : r2 in
        let r4 = (r3 >= 0 && (hhi & 128) != 0) ? ga_emit_call_at(ctx, fbuf, s, pos + 4, lut) : r3 in
        let r5 = (r4 >= 0 && (hhi & 32768) != 0) ? ga_emit_call_at(ctx, fbuf, s, pos + 5, lut) : r4 in
        let r6 = (r5 >= 0 && (hhi & 8388608) != 0) ? ga_emit_call_at(ctx, fbuf, s, pos + 6, lut) : r5 in
        let r7 = (r6 >= 0 && (hhi & 2147483648) != 0) ? ga_emit_call_at(ctx, fbuf, s, pos + 7, lut) : r6 in
        r7 < 0 ? (let u = ga_put64(ctx, 648, 1) in ctx + (u & 0)) : ctx
      )
    )
  );

/// Iteration step scanning trailing bytes for call-site delimiters.
effect(mmap) fn ga_scan_t_step(ctx:int, ti:int, fbuf:int) -> int =
  let st = buf_u64(ctx, 648) in
  st != 0 ? ctx : (
    let s = buf_u64(ctx, 392) in let pos = s + buf_u64(ctx, 656) + ti in
    let c = buf_byte(fbuf, pos) in
    (c == 34 || c == 47) ? (let u = ga_put64(ctx, 648, 1) in ctx + (u & 0)) :
    c != 40 ? ctx : (
      let lut = buf_u64(ctx, 144) + 1052672 + 8192 in
      let r = ga_emit_call_at(ctx, fbuf, s, pos, lut) in
      r < 0 ? (let u = ga_put64(ctx, 648, 1) in ctx + (u & 0)) : ctx
    )
  );

/// Scans `fbuf[s..s+n]` for function calls using word-level stepping plus tail.
effect(mmap) fn ga_scan_calls_slice(ctx:int, fbuf:int, s:int, n:int) -> int =
  n <= 0 ? 0 : (
    let ws = n >> 3 in let tl = n & 7 in
    let cur_saved = buf_u64(ctx, 472) in let rec_saved = buf_u64(ctx, 616) in
    let hf_saved = buf_u64(ctx, 600) in let hc_saved = buf_u64(ctx, 608) in
    let u3 = ga_put64(ctx, 384, fbuf) + ga_put64(ctx, 392, s) in
    let u4 = ga_put64(ctx, 648, 0) + ga_put64(ctx, 656, ws * 8) in
    let r0 = ws > 0 ? iterate(ga_scan_w_step, ws, ctx + ((u3 + u4) & 0), fbuf) : (ctx + ((u3 + u4) & 0)) in
    let r1 = (tl > 0 && buf_u64(r0, 648) == 0) ? iterate(ga_scan_t_step, tl, r0, fbuf) : r0 in
    buf_u64(r1, 648) == 0 ? 0 : (
      let ur = ga_put64(ctx, 472, cur_saved) + ga_put64(ctx, 616, rec_saved) +
               ga_put64(ctx, 600, hf_saved) + ga_put64(ctx, 608, hc_saved) in
      iterate(ga_call_line_step, n, 0, ctx + (ur & 0)) & 0
    )
  );

/// Processes a single source line slice `fbuf[ls..le]` for definitions and calls.
effect(mmap) fn ga_process_line(ctx:int, fbuf:int, ls:int, le:int) -> int =
  let mem = buf_u64(ctx, 144) in let sc = mem + 1052672 + 4096 in
  let lno = buf_u64(ctx, 160) in let s0 = (ls < le && buf_byte(fbuf, ls) == 32) ? (ls + 1) : ls in
  let s1 = (s0 < le && buf_byte(fbuf, s0) == 32) ? (s0 + 1) : s0 in let llen = le - s1 in
  llen <= 0 ? (let u = ga_put64(ctx, 176, 0) + ga_put64(ctx, 672, 0) in (u & 0)) : (
    let c0 = buf_byte(fbuf, s1) in let c1 = llen > 1 ? buf_byte(fbuf, s1 + 1) : 0 in
    (c0 == 47 && c1 == 47) ? (
      let c2 = llen > 2 ? buf_byte(fbuf, s1 + 2) : 0 in let p0 = c2 == 47 ? (s1 + 3) : (s1 + 2) in
      let p1 = (p0 < le && buf_byte(fbuf, p0) == 32) ? (p0 + 1) : p0 in let dlen0 = le - p1 in
      let dlen = dlen0 > 140 ? 140 : dlen0 in let fc = dlen > 0 ? buf_byte(fbuf, p1) : 0 in
      let keep = (dlen > 2 && fc != 61 && fc != 45) ? 1 : 0 in let u0 = ga_put64(ctx, 168, p1) + ga_put64(ctx, 176, keep == 1 ? dlen : 0) in
      let tag = ga_find_tag(fbuf, p1, le, sc) in
      let u1 = tag > 0 ? (
        let dt_buf = mem + 3543040 in let dt_lp = ctx + 88 in
        let dt_ov = buf_u64(dt_lp, 0) + 512 >= 524000 ? ga_mark_ovf(ctx, 8) : 0 in let cp = buf_u64(ctx, 96) in
        let cpl = buf_u64(ctx, 104) in let a0 = ga_append_tag_prefix(dt_buf, dt_lp, 524000, tag) in
        let a1 = ga_append(dt_buf, dt_lp, 524000, cp, cpl) in let a2 = ga_append_b(dt_buf, dt_lp, 524000, 58) in
        let a3 = ga_append_u64(dt_buf, dt_lp, 524000, lno, sc + 64) in let a4 = ga_append_b(dt_buf, dt_lp, 524000, 9) in
        let a5 = ga_append_san(dt_buf, dt_lp, 524000, fbuf + p1, dlen) in let a6 = ga_append_b(dt_buf, dt_lp, 524000, 10) in
        let a7 = tag == 1 ? ga_put64(ctx, 64, buf_u64(ctx, 64) + 1) : ga_put64(ctx, 72, buf_u64(ctx, 72) + 1) in
        (dt_ov + a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7) & 0
      ) : 0 in
      (u0 + u1) & 0
    ) : (
      let fn_pos = (c0 == 102 && c1 == 110 && llen > 2 && buf_byte(fbuf, s1 + 2) == 32) ? s1 :
                   (c0 == 101 && c1 == 102) ? ga_find_fn(fbuf, s1, le, sc) : (0 - 1) in
      fn_pos < 0 ? (
        let is_eff_only = (llen >= 7 && c0 == 101 && c1 == 102 && buf_byte(fbuf, s1 + 2) == 102 &&
                           buf_byte(fbuf, s1 + 3) == 101 && buf_byte(fbuf, s1 + 4) == 99 &&
                           buf_byte(fbuf, s1 + 5) == 116 && buf_byte(fbuf, s1 + 6) == 40) ? 1 : 0 in
        let pe_end = is_eff_only == 1 ? ga_find_ch(fbuf, s1 + 7, le, 41, sc) : (0 - 1) in
        let ud = is_eff_only == 1 ?
          (pe_end > s1 + 7 ? (ga_put64(ctx, 664, s1 + 7) + ga_put64(ctx, 672, pe_end - (s1 + 7))) : ga_put64(ctx, 672, 0)) :
          (ga_put64(ctx, 176, 0) + ga_put64(ctx, 672, 0)) in
        let ucf = (is_eff_only == 0 && llen > 0 && buf_u64(ctx, 456) > 0) ? ga_scan_calls_slice(ctx, fbuf, s1, llen) : 0 in
        (ud + ucf) & 0
      ) : (
        let name_s = fn_pos + 3 in let lp = ga_find_ch(fbuf, name_s, le, 40, sc) in
        lp <= name_s ? 0 : (
          let nlen = lp - name_s in let eqp = ga_find_ch(fbuf, lp, le, 61, sc) in
          let sig_e0 = eqp > lp ? eqp : le in let sig_e = (sig_e0 > lp && buf_byte(fbuf, sig_e0 - 1) == 32) ? (sig_e0 - 1) : sig_e0 in
          let slen0 = sig_e - lp in let slen = slen0 > 180 ? 180 : slen0 in
          let has_eff = (llen >= 8 && c0 == 101 && c1 == 102 && buf_byte(fbuf, s1 + 6) == 40) ? 1 : 0 in
          let eff_end = has_eff == 1 ? ga_find_ch(fbuf, s1 + 7, fn_pos, 41, sc) : (0 - 1) in let sym_buf = mem + 201326592 in
          let sym_lp = ctx + 80 in let sym_ov = buf_u64(sym_lp, 0) + 600 >= 50331648 ? ga_mark_ovf(ctx, 4) : 0 in
          let cp = buf_u64(ctx, 96) in let cpl = buf_u64(ctx, 104) in
          let d_off = buf_u64(ctx, 168) in let d_len = buf_u64(ctx, 176) in
          let w0 = ga_append(sym_buf, sym_lp, 50331648, cp, cpl) in let w1 = ga_append_b(sym_buf, sym_lp, 50331648, 58) in
          let w2 = ga_append_u64(sym_buf, sym_lp, 50331648, lno, sc + 64) in let w3 = ga_append_b(sym_buf, sym_lp, 50331648, 9) in
          let w4 = ga_append_san(sym_buf, sym_lp, 50331648, fbuf + name_s, nlen) in let w5 = ga_append_b(sym_buf, sym_lp, 50331648, 9) in
          let w6 = ga_append_san(sym_buf, sym_lp, 50331648, fbuf + lp, slen) in let w7 = ga_append_b(sym_buf, sym_lp, 50331648, 9) in
          let pe_off = buf_u64(ctx, 664) in let pe_len = buf_u64(ctx, 672) in
          let w8 = (has_eff == 1 && eff_end > s1 + 7) ? ga_append_san(sym_buf, sym_lp, 50331648, fbuf + s1 + 7, eff_end - (s1 + 7)) :
                   (has_eff == 0 && pe_len > 0) ? ga_append_san(sym_buf, sym_lp, 50331648, fbuf + pe_off, pe_len) :
                   ga_append_b(sym_buf, sym_lp, 50331648, 45) in
          let w9 = ga_append_b(sym_buf, sym_lp, 50331648, 9) in
          let w10 = d_len > 0 ? ga_append_san(sym_buf, sym_lp, 50331648, fbuf + d_off, d_len) : ga_append_b(sym_buf, sym_lp, 50331648, 45) in
          let w11 = ga_append_b(sym_buf, sym_lp, 50331648, 10) in let u0 = ga_put64(ctx, 48, buf_u64(ctx, 48) + 1) in
          let u1 = d_len > 0 ? ga_put64(ctx, 56, buf_u64(ctx, 56) + 1) : 0 in let u2 = ga_put64(ctx, 176, 0) + ga_put64(ctx, 672, 0) in
          let cflen = nlen > 96 ? 96 : nlen in
          let ufn = ga_memcpy(mem + 21363000, fbuf + name_s, cflen) + ga_put64(ctx, 456, cflen) + ga_put64(ctx, 464, lno) in
          let uht = ga_gc_rec_def(mem, fbuf + name_s, nlen) in let cur_fidx = buf_u64(ctx, 272) in
          let ufh = ga_def_file_insert(ctx, fbuf + name_s, nlen, cur_fidx) in
          let is_m = (nlen == 4 && (buf_u64(fbuf, name_s) & 4294967295) == 1852399981) ? 1 : 0 in
          let umf = (is_m == 1 && cur_fidx >= 0) ? (
            let fm = mem + 193986560 + (cur_fidx * 32) in
            ga_put64(fm, 0, buf_u64(fm, 0) | 1)
          ) : 0 in
          let ucb = (eqp > lp && eqp + 1 < le) ? ga_scan_calls_slice(ctx, fbuf, eqp + 1, le - (eqp + 1)) : 0 in
          (sym_ov + w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + u0 + u1 + u2 + ufn + uht + ufh + umf + ucb) & 0
        )
      )
    )
  );

/// SWAR u64 line scanner over file_buf: skips 8 bytes at a time when no '\n' is present.
effect(mmap) fn ga_file_byte_step(ctx:int, i:int, fbuf:int) -> int =
  let c = buf_byte(fbuf, i) in let flen = buf_u64(ctx, 152) in
  (c != 10 && i + 1 < flen) ? ctx : (
    let ls = buf_u64(ctx, 184) in let le0 = c == 10 ? i : (i + 1) in
    let le = (le0 > ls && buf_byte(fbuf, le0 - 1) == 13) ? (le0 - 1) : le0 in let u0 = ga_process_line(ctx, fbuf, ls, le) in
    let u1 = ga_put64(ctx, 184, i + 1) in let u2 = ga_put64(ctx, 160, buf_u64(ctx, 160) + 1) in
    ctx + ((u0 + u1 + u2) & 0)
  );

/// Iteration step scanning an 8-byte word of a `.gs` file for line boundaries.
effect(mmap) fn ga_file_word_step(ctx:int, wi:int, fbuf:int) -> int =
  let o = wi * 8 in let flen = buf_u64(ctx, 152) in
  let w = buf_u64(fbuf, o) in let ones = 72340172838076673 in
  let x = w ^ (10 * ones) in let hit = (x - ones) & (0 - 1 - x) & (128 * ones) in
  let at_end = o + 8 >= flen ? 1 : 0 in
  (hit == 0 && at_end == 0) ? ctx :
  at_end == 1 ? (
    let c0 = ga_file_byte_step(ctx, o, fbuf) in let c1 = ga_file_byte_step(c0, o + 1, fbuf) in
    let c2 = ga_file_byte_step(c1, o + 2, fbuf) in let c3 = ga_file_byte_step(c2, o + 3, fbuf) in
    let c4 = ga_file_byte_step(c3, o + 4, fbuf) in let c5 = ga_file_byte_step(c4, o + 5, fbuf) in
    let c6 = ga_file_byte_step(c5, o + 6, fbuf) in
    ga_file_byte_step(c6, o + 7, fbuf)
  ) : (
    let hlo = hit & 4294967295 in let hhi = hit >> 32 in
    let c0 = (hlo & 128) != 0 ? ga_file_byte_step(ctx, o, fbuf) : ctx in
    let c1 = (hlo & 32768) != 0 ? ga_file_byte_step(c0, o + 1, fbuf) : c0 in
    let c2 = (hlo & 8388608) != 0 ? ga_file_byte_step(c1, o + 2, fbuf) : c1 in
    let c3 = (hlo & 2147483648) != 0 ? ga_file_byte_step(c2, o + 3, fbuf) : c2 in
    let c4 = (hhi & 128) != 0 ? ga_file_byte_step(c3, o + 4, fbuf) : c3 in
    let c5 = (hhi & 32768) != 0 ? ga_file_byte_step(c4, o + 5, fbuf) : c4 in
    let c6 = (hhi & 8388608) != 0 ? ga_file_byte_step(c5, o + 6, fbuf) : c5 in
    (hhi & 2147483648) != 0 ? ga_file_byte_step(c6, o + 7, fbuf) : c6
  );

/// Iteration step scanning remaining tail bytes of a `.gs` file for line boundaries.
effect(mmap) fn ga_file_tail_step(ctx:int, ti:int, fbuf:int) -> int = ga_file_byte_step(ctx, buf_u64(ctx, 480) + ti, fbuf);

/// Write ".gs-cache/gs-atlas-gs.cache\0" into p and return p (works in git worktrees too).
effect(mmap) fn ga_gc_path(p:int) -> int =
  let u0 = buf_set_u64(p, 0, 7521962881231054638) + buf_set_u64(p, 8, 7814978101232217957) + buf_set_u64(p, 16, 7017503717560513377) + buf_set_byte(p, 24, 99) + buf_set_byte(p, 25, 104) + buf_set_byte(p, 26, 101) + buf_set_byte(p, 27, 0) in
  p + (u0 & 0);

/// Record a base_ht mention hit hash during a .gs cache miss.
effect(mmap) fn ga_gc_rec_men(mem:int, h:int) -> int =
  let gcs = mem + 133169152 in
  buf_u64(gcs, 48) == 0 ? 0 : (
    let mc = buf_u64(gcs, 72) in
    mc >= 32760 ? ga_put64(gcs, 40, 1) : (
      ga_put64(mem + 133238784, mc * 8, h) + ga_put64(gcs, 72, mc + 1)
    )
  );

/// Record a defined function name (u8 len + bytes) during a .gs cache miss.
effect(mmap) fn ga_gc_rec_def(mem:int, name_ptr:int, nlen:int) -> int =
  let gcs = mem + 133169152 in
  (buf_u64(gcs, 48) == 0 || nlen <= 0 || nlen > 250) ? 0 : (
    let dl = buf_u64(gcs, 56) in
    dl + 1 + nlen >= 65500 ? ga_put64(gcs, 40, 1) : (
      let db = mem + 133173248 in
      let u0 = ga_sb(db, dl, nlen) + ga_memcpy(db + dl + 1, name_ptr, nlen) in
      let u1 = ga_put64(gcs, 56, dl + 1 + nlen) + ga_put64(gcs, 64, buf_u64(gcs, 64) + 1) in
      (u0 + u1) & 0
    )
  );


/// Write ".gs-cache/gs-atlas-callers.cache" (32 bytes + NUL) into p.
effect(mmap) fn ga_cc_path(p:int) -> int =
  let u0 = buf_set_u64(p, 0, 7521962881231054638) + buf_set_byte(p, 8, 101) + buf_set_byte(p, 9, 47) in
  let u1 = buf_set_u64(p, 10, 8314045634205021031) + buf_set_byte(p, 18, 45) in
  let u2 = buf_set_u64(p, 19, 3347144728002716003) + buf_set_byte(p, 27, 99) + buf_set_byte(p, 28, 97) + buf_set_byte(p, 29, 99) + buf_set_byte(p, 30, 104) + buf_set_byte(p, 31, 101) + buf_set_byte(p, 32, 0) in
  p + ((u0 + u1 + u2) & 0);

/// Try opening & validating .gs-cache/gs-atlas-callers.cache when gc_old is valid.
effect(mmap, fs_ro) fn ga_cc_init(ctx:int, nfp:int, fcnt:int, idx_fp:int) -> int =
  let mem = buf_u64(ctx, 144) in let gcs = mem + 133169152 in
  let u0 = ga_put64(gcs, 320, 0) + ga_put64(gcs, 328, 0) + ga_put64(gcs, 336, 0) +
           ga_put64(gcs, 344, idx_fp) + ga_put64(gcs, 352, nfp) + ga_put64(gcs, 360, 0) in
  let fd = (buf_u64(gcs, 0) == 1 && fcnt > 0 && fcnt <= 4096) ? sys_openat(0 - 100, ga_cc_path(gcs + 384), 131072, 0) : (0 - 1) in
  fd < 0 ? (u0 & 0) : (
    let hdr = gcs + 512 in let hn = sys_read(fd, hdr, 64) in
    let rbytes = fcnt * 16 in
    let clen = hn == 64 ? buf_u64(hdr, 32) : 0 in
    let emit = hn == 64 ? buf_u64(hdr, 40) : 0 in
    let h_ok = (hn == 64 &&
                buf_u64(hdr, 0) == 5139525221647025718 &&
                buf_u64(hdr, 8) == nfp &&
                buf_u64(hdr, 16) == fcnt &&
                buf_u64(hdr, 24) == idx_fp &&
                clen > 0 && clen < 16000000 &&
                buf_u64(hdr, 48) == rbytes) ? 1 : 0 in
    let r_ok = h_ok == 1 ? (
      let rn = sys_read(fd, mem + 133505024, rbytes) in
      let cn = rn == rbytes ? sys_read(fd, mem + 83886080, clen) : (0 - 1) in
      let ex = cn == clen ? sys_read(fd, hdr, 1) : 1 in
      (rn == rbytes && cn == clen && ex == 0) ? 1 : 0
    ) : 0 in
    let cl = sys_close(fd) in
    let u1 = r_ok == 1 ? (ga_put64(gcs, 320, 1) + ga_put64(gcs, 328, clen) + ga_put64(gcs, 336, emit) + ga_put64(gcs, 360, 1)) : 0 in
    (u0 + cl + u1) & 0
  );

/// Iteration step serializing one file's cached reference metadata into `dst`.
effect(mmap, fs_rw) fn ga_cc_save_refs_step(ctx:int, i:int, dst:int) -> int =
  let mem = buf_u64(ctx, 144) in let fm = mem + 193986560 + (i * 32) in
  let off = i * 16 in
  ctx + ((ga_put64(dst, off, buf_u64(fm, 8)) + ga_put64(dst, off + 8, buf_u64(fm, 0))) & 0);

/// Iteration step restoring one file's cached reference metadata from `src`.
effect(mmap, fs_rw) fn ga_cc_apply_refs_step(ctx:int, i:int, src:int) -> int =
  let mem = buf_u64(ctx, 144) in let fm = mem + 193986560 + (i * 32) in
  let off = i * 16 in
  ctx + ((ga_put64(fm, 8, buf_u64(src, off)) + ga_put64(fm, 0, buf_u64(src, off + 8))) & 0);

/// Saves the incremental `.gs` atlas scan cache to disk.
effect(mmap, fs_ro, fs_rw, fsync, close, rename, unlinkat) fn ga_cc_save(ctx:int, call_len:int, emitted:int) -> int =
  let mem = buf_u64(ctx, 144) in let gcs = mem + 133169152 in
  let fcnt = buf_u64(gcs, 8) in
  let ok = (fcnt > 0 && fcnt <= 2048 && call_len > 0 && call_len < 16000000 &&
            buf_u64(gcs, 40) == 0 && buf_u64(ctx, 584) == 0) ? 1 : 0 in
  ok == 0 ? 0 : (
    let gc_src = buf_u64(gcs, 16) == 1 ? (mem + 117440512) : (mem + 100663296) in
    let idx_fp = ga_hash_slice(gc_src, 32 + (fcnt * 64)) in
    let nfp = buf_u64(gcs, 352) in let rbytes = fcnt * 16 in
    let hdr = gcs + 512 in
    let u0 = ga_put64(hdr, 0, 5139525221647025718) + ga_put64(hdr, 8, nfp) +
             ga_put64(hdr, 16, fcnt) + ga_put64(hdr, 24, idx_fp) +
             ga_put64(hdr, 32, call_len) + ga_put64(hdr, 40, emitted) +
             ga_put64(hdr, 48, rbytes) + ga_put64(hdr, 56, 0) in
    let ur = iterate(ga_cc_save_refs_step, fcnt, ctx + (u0 & 0), mem + 133505024) in
    let cp = ga_cc_path(gcs + 384) in
    let ctmp = ga_tmp_path(mem + 47710512, cp, mem + 1052672 + 16384) in
    let umk = buf_set_byte(cp, 9, 0) + sys_mkdirat(0 - 100, cp, 493) + buf_set_byte(cp, 9, 47) in
    let fd = sys_openat(0 - 100, ctmp + ((ur + umk) & 0), 131649, 420) in
    fd < 0 ? 0 : (
      let w0 = sys_write(fd, hdr, 64) in
      let w1 = sys_write(fd, mem + 133505024, rbytes) in
      let w2 = sys_write(fd, mem + 83886080, call_len) in
      let wok = (w0 == 64 && w1 == rbytes && w2 == call_len) ? 1 : 0 in
      let _cm = ga_atomic_commit_fd(fd, ctmp, cp, wok) in
      _cm & 0
    )
  );

/// Initialize fail-closed .gs-cache/gs-atlas-gs.cache before scanning sorted .gs files.
effect(mmap, fs_ro) fn ga_gc_init(ctx:int) -> int =
  let mem = buf_u64(ctx, 144) in let fcnt = buf_u64(ctx, 264) in
  let gc_old = mem + 100663296 in let gc_new = mem + 117440512 in
  let gcs = mem + 133169152 in
  let nfp = fcnt > 0 ? iterate(ga_bc_names_fp_step, fcnt, 1469598103934665603 ^ fcnt, mem) : 1469598103934665603 in
  let hdr_len = 32 + (fcnt * 64) in
  let u0 = ga_put64(gcs, 0, 0) + ga_put64(gcs, 8, fcnt) + ga_put64(gcs, 16, 0) +
           ga_put64(gcs, 24, hdr_len) + ga_put64(gcs, 32, 0) + ga_put64(gcs, 40, fcnt > 4096 ? 1 : 0) +
           ga_put64(gcs, 48, 0) + ga_put64(gcs, 56, 0) + ga_put64(gcs, 64, 0) + ga_put64(gcs, 72, 0) +
           ga_put64(gcs, 320, 0) + ga_put64(gcs, 352, nfp) + ga_put64(gcs, 360, 0) in
  let u1 = ga_put64(gc_new, 0, 5139525221647025715) + ga_put64(gc_new, 8, nfp) +
           ga_put64(gc_new, 16, fcnt) + ga_put64(gc_new, 24, hdr_len) in
  let fd = fcnt <= 4096 ? sys_openat(0 - 100, ga_gc_path(gcs + 256), 131072, 0) : (0 - 1) in
  fd < 0 ? ((u0 + u1) & 0) : (
    let n = sys_read(fd, gc_old, 16777216) in let cl = sys_close(fd) in
    let ok = (n >= hdr_len && n < 16777216 &&
              buf_u64(gc_old, 0) == 5139525221647025715 &&
              buf_u64(gc_old, 8) == nfp &&
              buf_u64(gc_old, 16) == fcnt &&
              buf_u64(gc_old, 24) == n) ? 1 : 0 in
    let u2 = ok == 1 ? (ga_put64(gcs, 0, 1) + ga_put64(gcs, 32, n)) : 0 in
    let ifp = ok == 1 ? ga_hash_slice(gc_old, hdr_len) : 0 in
    let ucc = ga_cc_init(ctx + ((u0 + u1 + cl + u2) & 0), nfp, fcnt, ifp) in
    (u0 + u1 + cl + u2 + ucc) & 0
  );

/// Save .gs-cache/gs-atlas-gs.cache if dirty and no overflow occurred.
effect(mmap, fs_ro, fs_rw, fsync, close, rename, unlinkat) fn ga_gc_save(ctx:int) -> int =
  let mem = buf_u64(ctx, 144) in let gcs = mem + 133169152 in
  let gc_new = mem + 117440512 in
  let need = (buf_u64(gcs, 16) == 1 && buf_u64(gcs, 40) == 0 && buf_u64(ctx, 584) == 0) ? 1 : 0 in
  need == 0 ? 0 : (
    let tot = buf_u64(gcs, 24) in
    tot <= 32 || tot > 15728640 ? 0 : (
      let u0 = ga_put64(gc_new, 24, tot) in
      let gp = ga_gc_path(gcs + 256) in
      let gtmp = ga_tmp_path(mem + 47710576, gp, mem + 1052672 + 16384) in
      let umk = buf_set_byte(gp, 9, 0) + sys_mkdirat(0 - 100, gp, 493) + buf_set_byte(gp, 9, 47) in
      let fd = sys_openat(0 - 100, gtmp + (umk & 0), 131649, 420) in
      fd < 0 ? (u0 & 0) : (
        let w = sys_write(fd, gc_new, tot) in
        let _cm = ga_atomic_commit_fd(fd, gtmp, gp, w == tot ? 1 : 0) in
        (u0 + _cm) & 0
      )
    )
  );

/// Replay cached def_bytes into def_ht, def_file_ht, and file_meta is_main bit.
effect(mmap) fn ga_gc_replay_def_step(off:int, i:int, ctx:int) -> int =
  off < 0 ? off : (
    let mem = buf_u64(ctx, 144) in let gcs = mem + 133169152 in
    let base = buf_u64(gcs, 232) in let def_len = buf_u64(gcs, 240) in
    off >= def_len ? (0 - 1) : (
      let nlen = buf_byte(base, off) in
      (nlen <= 0 || off + 1 + nlen > def_len) ? (0 - 1) : (
        let np = base + off + 1 in let fidx = buf_u64(ctx, 272) in
        let u0 = 0 in
        let u1 = ga_def_file_insert(ctx, np, nlen, fidx) in
        let is_m = (nlen == 4 && (buf_u64(np, 0) & 4294967295) == 1852399981) ? 1 : 0 in
        let u2 = (is_m == 1 && fidx >= 0) ? (
          let fm = mem + 193986560 + (fidx * 32) in
          ga_put64(fm, 0, buf_u64(fm, 0) | 1)
        ) : 0 in
        (off + 1 + nlen) + ((u0 + u1 + u2) & 0)
      )
    )
  );

/// Replay cached mention hashes into base_ht.
effect(mmap) fn ga_gc_replay_men_step(ctx:int, i:int, base:int) -> int =
  let h = buf_u64(base, i * 8) in
  let u = ga_hit_base_ht(ctx, h) in
  ctx + (u & 0);

/// Try hitting .gs-cache/gs-atlas-gs.cache for fidx; returns 1 on verified hit, 0 on miss.
effect(mmap) fn ga_gc_try_hit(ctx:int, ph:int, fidx:int) -> int =
  let mem = buf_u64(ctx, 144) in let gcs = mem + 133169152 in
  let old_ok = buf_u64(gcs, 0) in
  (old_ok == 0 || fidx < 0 || fidx >= buf_u64(gcs, 8)) ? 0 : (
    let gc_old = mem + 100663296 in let e = gc_old + 32 + (fidx * 64) in
    let st = gcs + 80 in
    let m_ok = (buf_u64(e, 0) == ph &&
                 buf_u64(e, 8) == buf_u64(st, 48) &&
                 buf_u64(e, 16) == buf_u64(st, 88) &&
                 buf_u64(e, 24) == buf_u64(st, 96)) ? 1 : 0 in
    m_ok == 0 ? 0 : (
      let roff = buf_u64(e, 32) in let rlen = buf_u64(e, 40) in
      let otot = buf_u64(gcs, 32) in
      (roff < 32 || rlen < 88 || roff + rlen > otot) ? 0 : (
        let pay = gc_old + roff in
        let slen = buf_u64(pay, 0) in let scnt = buf_u64(pay, 8) in let dcnt = buf_u64(pay, 16) in
        let dtlen = buf_u64(pay, 24) in let debtc = buf_u64(pay, 32) in let goalc = buf_u64(pay, 40) in
        let rawlen = buf_u64(pay, 48) in let rawrc = buf_u64(pay, 56) in
        let deflen = buf_u64(pay, 64) in let defcnt = buf_u64(pay, 72) in let mencnt = buf_u64(pay, 80) in
        let sym_cur = buf_u64(ctx, 80) in let dt_cur = buf_u64(ctx, 88) in let raw_cur = buf_u64(ctx, 472) in
        let sane = (88 + slen + dtlen + rawlen + deflen + (mencnt * 8) == rlen &&
                    sym_cur + slen < 50331648 &&
                    dt_cur + dtlen < 524000 &&
                    raw_cur + rawlen < 32000000) ? 1 : 0 in
        sane == 0 ? 0 : (
          let p_sym = pay + 88 in let p_dt = p_sym + slen in let p_raw = p_dt + dtlen in
          let p_def = p_raw + rawlen in let p_men = p_def + deflen in
          let fast = (buf_u64(gcs, 320) == 1 && buf_u64(gcs, 16) == 0) ? 1 : 0 in
          let u0 = (slen > 0 ? ga_memcpy(mem + 201326592 + sym_cur, p_sym, slen) : 0) +
                   (dtlen > 0 ? ga_memcpy(mem + 3543040 + dt_cur, p_dt, dtlen) : 0) +
                   (rawlen > 0 ? ga_memcpy(mem + 50331648 + raw_cur, p_raw, rawlen) : 0) in
          let u1 = ga_put64(ctx, 80, sym_cur + slen) +
                   ga_put64(ctx, 48, buf_u64(ctx, 48) + scnt) +
                   ga_put64(ctx, 56, buf_u64(ctx, 56) + dcnt) +
                   ga_put64(ctx, 88, dt_cur + dtlen) +
                   ga_put64(ctx, 64, buf_u64(ctx, 64) + debtc) +
                   ga_put64(ctx, 72, buf_u64(ctx, 72) + goalc) +
                   ga_put64(ctx, 472, raw_cur + rawlen) + ga_put64(ctx, 616, buf_u64(ctx, 616) + rawrc) +
                   ga_put64(ctx, 600, 0 - 1) + ga_put64(ctx, 608, 0 - 1) +
                   ga_put64(ctx, 272, fidx) + ga_put64(ctx, 376, fidx) in
          let u2 = ga_put64(gcs, 232, p_def) + ga_put64(gcs, 240, deflen) in
          let rd = (fast == 0 && defcnt > 0) ? iterate(ga_gc_replay_def_step, defcnt, 0, ctx + ((u0 + u1 + u2) & 0)) : ((u0 + u1 + u2) & 0) in
          let rm = mencnt > 0 ? iterate(ga_gc_replay_men_step, mencnt, ctx + (rd & 0), p_men) : (ctx + (rd & 0)) in
          let npos = buf_u64(gcs, 24) in
          let ucp = buf_u64(gcs, 16) == 0 ? 0 : (
            (npos + rlen <= 15728640) ? (
              let gc_new = mem + 117440512 in let ne = gc_new + 32 + (fidx * 64) in
              let cm = ga_memcpy(gc_new + npos, pay, rlen) in
              let ce = ga_put64(ne, 0, ph) + ga_put64(ne, 8, buf_u64(st, 48)) +
                       ga_put64(ne, 16, buf_u64(st, 88)) + ga_put64(ne, 24, buf_u64(st, 96)) +
                       ga_put64(ne, 32, npos) + ga_put64(ne, 40, rlen) +
                       ga_put64(ne, 48, buf_u64(e, 48)) + ga_put64(ne, 56, buf_u64(e, 56)) in
              ga_put64(gcs, 24, npos + rlen) + ((cm + ce) & 0)
            ) : ga_put64(gcs, 40, 1)
          ) in
          1 + ((rm + ucp) & 0)
        )
      )
    )
  );

/// Open and scan a single .gs file at relpath (fail-closed per-file incremental cache).
/// Materialize previously skipped gc_new copies (and def_file_ht when cc_ok was 1) on first miss.
effect(mmap) fn ga_gc_backfill_step(ctx:int, i:int, fidx:int) -> int =
  let mem = buf_u64(ctx, 144) in let gcs = mem + 133169152 in
  let gc_old = mem + 100663296 in let gc_new = mem + 117440512 in
  let oe = gc_old + 32 + (i * 64) in let roff = buf_u64(oe, 32) in let rlen = buf_u64(oe, 40) in
  let pay = gc_old + roff in
  let npos = buf_u64(gcs, 24) in
  let ucp = (npos + rlen <= 15728640) ? (
    let ne = gc_new + 32 + (i * 64) in
    let cm = ga_memcpy(gc_new + npos, pay, rlen) in
    let ce = ga_memcpy(ne, oe, 32) + ga_put64(ne, 32, npos) + ga_put64(ne, 40, rlen) + ga_put64(ne, 48, buf_u64(oe, 48)) + ga_put64(ne, 56, buf_u64(oe, 56)) in
    ga_put64(gcs, 24, npos + rlen) + ((cm + ce) & 0)
  ) : ga_put64(gcs, 40, 1) in
  let need_rd = buf_u64(gcs, 320) == 1 ? 1 : 0 in
  let urd = need_rd == 0 ? 0 : (
    let slen = buf_u64(pay, 0) in let dtlen = buf_u64(pay, 24) in
    let rawlen = buf_u64(pay, 48) in
    let deflen = buf_u64(pay, 64) in let defcnt = buf_u64(pay, 72) in
    let p_def = pay + 88 + slen + dtlen + rawlen in
    let u1 = ga_put64(ctx, 272, i) + ga_put64(gcs, 232, p_def) + ga_put64(gcs, 240, deflen) in
    let rd = defcnt > 0 ? iterate(ga_gc_replay_def_step, defcnt, 0, ctx + (u1 & 0)) : (u1 & 0) in
    rd & 0
  ) in
  ctx + ((ucp + urd) & 0);

/// Marks file index `fidx` dirty in the GC cache state when dirty tracking is active.
effect(mmap) fn ga_gc_ensure_dirty(ctx:int, fidx:int) -> int =
  let mem = buf_u64(ctx, 144) in let gcs = mem + 133169152 in
  (buf_u64(gcs, 16) == 0 && fidx > 0 && buf_u64(gcs, 0) == 1) ? (
    let u = iterate(ga_gc_backfill_step, fidx, ctx, fidx) in
    (u & 0) + (ga_put64(gcs, 320, 0) & 0)
  ) : (ga_put64(gcs, 320, 0) & 0);

/// Reads and scans a `.gs` source file for symbol definitions, calls, and mentions.
effect(mmap, fs_ro, fs_rw) fn ga_scan_gs_file(ctx:int, relpath:int, rlen:int, fidx:int) -> int =
  let mem = buf_u64(ctx, 144) in let gcs = mem + 133169152 in
  let st = gcs + 80 in let src = sys_stat(relpath, st) in
  let ph = ga_hash_slice(relpath, rlen) in
  let hit = src == 0 ? ga_gc_try_hit(ctx, ph, fidx) : 0 in
  hit == 1 ? 0 : (
    let ued = ga_gc_ensure_dirty(ctx, fidx) in
    let fbuf = mem + 1183744 in
    let fd = sys_openat(0 - 100, relpath, 131072, 0) in
    fd < 0 ? 0 : (
      let n = sys_read(fd, fbuf, 2097000) in let cl = sys_close(fd) in
      n <= 0 ? (cl & 0) : (
        let sc0 = buf_u64(ctx, 80) in let sct0 = buf_u64(ctx, 48) in let dct0 = buf_u64(ctx, 56) in
        let dt0 = buf_u64(ctx, 88) in let dbc0 = buf_u64(ctx, 64) in let glc0 = buf_u64(ctx, 72) in
        let rw0 = buf_u64(ctx, 472) in let rrc0 = buf_u64(ctx, 616) in
        let ucap = ga_put64(gcs, 48, 1) + ga_put64(gcs, 56, 0) + ga_put64(gcs, 64, 0) + ga_put64(gcs, 72, 0) in
        let uf = ga_put64(ctx, 272, fidx) in let words = n >> 3 in let tail = n & 7 in
        let u0 = ga_put64(ctx, 96, relpath) + ga_put64(ctx, 104, rlen) + ga_put64(ctx, 152, n) + ga_put64(ctx, 480, words * 8) in
        let u1 = ga_put64(ctx, 160, 1) + ga_put64(ctx, 176, 0) + ga_put64(ctx, 184, 0) + ga_put64(ctx, 456, 0) + ga_put64(ctx, 664, 0) + ga_put64(ctx, 672, 0) in
        let r0 = words > 0 ? iterate(ga_file_word_step, words, ctx + ((ucap + uf + u0 + u1) & 0), fbuf) : (ctx + ((ucap + uf + u0 + u1) & 0)) in
        let r = tail > 0 ? iterate(ga_file_tail_step, tail, r0, fbuf) : r0 in
        let um = ga_scan_mentions(ctx, fbuf, n, fidx) in
        let uoff = ga_put64(gcs, 48, 0) + ga_put64(gcs, 16, 1) in
        let slen = buf_u64(ctx, 80) - sc0 in let dtlen = buf_u64(ctx, 88) - dt0 in
        let rawlen = buf_u64(ctx, 472) - rw0 in
        let deflen = buf_u64(gcs, 56) in let defcnt = buf_u64(gcs, 64) in let mencnt = buf_u64(gcs, 72) in
        let rlen_p = 88 + slen + dtlen + rawlen + deflen + (mencnt * 8) in
        let npos = buf_u64(gcs, 24) in
        let usv = (src == 0 && buf_u64(gcs, 40) == 0 && buf_u64(ctx, 584) == 0 &&
                   fidx >= 0 && fidx < buf_u64(gcs, 8) && npos + rlen_p <= 15728640) ? (
          let gc_new = mem + 117440512 in let pay = gc_new + npos in
          let p0 = ga_put64(pay, 0, slen) + ga_put64(pay, 8, buf_u64(ctx, 48) - sct0) +
                   ga_put64(pay, 16, buf_u64(ctx, 56) - dct0) + ga_put64(pay, 24, dtlen) +
                   ga_put64(pay, 32, buf_u64(ctx, 64) - dbc0) + ga_put64(pay, 40, buf_u64(ctx, 72) - glc0) +
                   ga_put64(pay, 48, rawlen) + ga_put64(pay, 56, buf_u64(ctx, 616) - rrc0) +
                   ga_put64(pay, 64, deflen) + ga_put64(pay, 72, defcnt) + ga_put64(pay, 80, mencnt) in
          let q0 = pay + 88 in let q1 = q0 + slen in let q2 = q1 + dtlen in let q3 = q2 + rawlen in let q4 = q3 + deflen in
          let c0 = (slen > 0 ? ga_memcpy(q0, mem + 201326592 + sc0, slen) : 0) +
                   (dtlen > 0 ? ga_memcpy(q1, mem + 3543040 + dt0, dtlen) : 0) +
                   (rawlen > 0 ? ga_memcpy(q2, mem + 50331648 + rw0, rawlen) : 0) +
                   (deflen > 0 ? ga_memcpy(q3, mem + 133173248, deflen) : 0) +
                   (mencnt > 0 ? ga_memcpy(q4, mem + 133238784, mencnt * 8) : 0) in
          let code_fp = ga_hash_slice(q2, rawlen + deflen + (mencnt * 8)) in
          let doc_fp = ga_hash_slice(q0, slen + dtlen) in
          let oe = mem + 100663296 + 32 + (fidx * 64) in
          let same_code = (buf_u64(gcs, 0) == 1 && fidx >= 0 && fidx < buf_u64(gcs, 8) &&
                           buf_u64(oe, 0) == ph && buf_u64(oe, 48) != 0 && buf_u64(oe, 48) == code_fp) ? 1 : 0 in
          let udo = same_code == 0 ? ga_put64(gcs, 360, 0) : 0 in
          let ne = gc_new + 32 + (fidx * 64) in
          let ce = ga_put64(ne, 0, ph) + ga_put64(ne, 8, buf_u64(st, 48)) +
                   ga_put64(ne, 16, buf_u64(st, 88)) + ga_put64(ne, 24, buf_u64(st, 96)) +
                   ga_put64(ne, 32, npos) + ga_put64(ne, 40, rlen_p) +
                   ga_put64(ne, 48, code_fp) + ga_put64(ne, 56, doc_fp) in
          ga_put64(gcs, 24, npos + rlen_p) + ((p0 + c0 + udo + ce) & 0)
        ) : (ga_put64(gcs, 40, 1) + ga_put64(gcs, 360, 0)) in
        (r + um + cl + uoff + usv) & 0
      )
    )
  );

/// Build child path into dst: if dir is "." then name, else dir + "/" + name. Returns child len.
effect(mmap) fn ga_join_path(dst:int, dir_p:int, dlen:int, name_p:int, nlen:int) -> int =
  (dlen == 1 && buf_byte(dir_p, 0) == 46) ? (
    let u0 = ga_memcpy(dst, name_p, nlen) in let u1 = buf_set_byte(dst, nlen, 0) in
    nlen + ((u0 + u1) & 0)
  ) : (
    let u0 = ga_memcpy(dst, dir_p, dlen) in let u1 = buf_set_byte(dst, dlen, 47) in
    let u2 = ga_memcpy(dst + dlen + 1, name_p, nlen) in let tot = dlen + 1 + nlen in
    let u3 = buf_set_byte(dst, tot, 0) in
    tot + ((u0 + u1 + u2 + u3) & 0)
  );

/// Compare two NUL-terminated path strings using u64 words: returns 1 if a > b, 0 otherwise.
effect(mmap) fn ga_path_gt_b(st:int, k:int, ctx:int) -> int =
  st != 0 ? st : (
    let o = buf_u64(ctx, 512) + k in let ca = buf_byte(buf_u64(ctx, 496), o) in
    let cb = buf_byte(buf_u64(ctx, 504), o) in
    ca == cb ? (ca == 0 ? 2 : 0) : (ca > cb ? 1 : 2)
  );

/// Iteration step comparing two path buffers lexicographically 8 bytes at a time.
effect(mmap) fn ga_path_gt_w(st:int, wi:int, ctx:int) -> int =
  st != 0 ? st : (
    let o = wi * 8 in let wa = buf_u64(buf_u64(ctx, 496), o) in
    let wb = buf_u64(buf_u64(ctx, 504), o) in
    wa == wb ? (
      let ones = 72340172838076673 in
      ((wa - ones) & (0 - 1 - wa) & (128 * ones)) != 0 ? 2 : 0
    ) : (
      let u = ga_put64(ctx, 512, o) in
      iterate(ga_path_gt_b, 8, 0, ctx + (u & 0))
    )
  );

/// Returns 1 if path buffer `pa` sorts lexicographically after `pb`.
effect(mmap) fn ga_path_gt(ctx:int, pa:int, pb:int) -> int =
  let u0 = ga_put64(ctx, 496, pa) + ga_put64(ctx, 504, pb) in let r = iterate(ga_path_gt_w, 32, 0, ctx + (u0 & 0)) in
  r == 1 ? 1 : 0;

/// Bottom-up merge sort step writing one merged element from src into dst.
effect(mmap) fn ga_mrg_el(ctx:int, k:int, dst:int) -> int =
  let src = buf_u64(ctx, 520) in let l = buf_u64(ctx, 528) in
  let m = buf_u64(ctx, 536) in let r = buf_u64(ctx, 544) in
  let p = buf_u64(ctx, 552) in let q = buf_u64(ctx, 560) in
  let pbase = buf_u64(ctx, 144) + 194117632 in
  let take_r = p >= m ? 1 : q >= r ? 0 : (
    let ia = buf_u64(src, p * 8) in let ib = buf_u64(src, q * 8) in
    ga_path_gt(ctx, pbase + (ia * 256), pbase + (ib * 256))
  ) in
  let idx = take_r == 1 ? buf_u64(src, q * 8) : buf_u64(src, p * 8) in
  let u = ga_put64(dst, (l + k) * 8, idx) +
          (take_r == 1 ? ga_put64(ctx, 560, q + 1) : ga_put64(ctx, 552, p + 1)) in
  ctx + (u & 0);

/// Iteration step merging two adjacent sorted runs of path indices into `dst`.
effect(mmap) fn ga_mrg_run(ctx:int, ri:int, dst:int) -> int =
  let pcnt = buf_u64(ctx, 568) in let w = buf_u64(ctx, 576) in
  let l = ri * w * 2 in
  l >= pcnt ? ctx : (
    let m0 = l + w in let m = m0 < pcnt ? m0 : pcnt in
    let r0 = l + w * 2 in let r = r0 < pcnt ? r0 : pcnt in
    let u = ga_put64(ctx, 528, l) + ga_put64(ctx, 536, m) + ga_put64(ctx, 544, r) +
            ga_put64(ctx, 552, l) + ga_put64(ctx, 560, m) in
    iterate(ga_mrg_el, r - l, ctx + (u & 0), dst)
  );

/// Executes one bottom-up merge-sort pass of run width `w` over `pcnt` entries.
effect(mmap) fn ga_msort_pass(ctx:int, src:int, dst:int, pcnt:int, w:int) -> int =
  w >= pcnt ? ctx : (
    let runs = (pcnt + w * 2 - 1) / (w * 2) in let u = ga_put64(ctx, 520, src) + ga_put64(ctx, 568, pcnt) + ga_put64(ctx, 576, w) in
    iterate(ga_mrg_run, runs, ctx + (u & 0), dst)
  );

/// Sorts `pcnt` path indices in `ord` using scratch buffer `tmp` via bottom-up merge sort.
effect(mmap) fn ga_msort_all(ctx:int, ord:int, tmp:int, pcnt:int) -> int =
  let c0 = ga_msort_pass(ctx, ord, tmp, pcnt, 1) in let c1 = ga_msort_pass(c0, tmp, ord, pcnt, 2) in
  let c2 = ga_msort_pass(c1, ord, tmp, pcnt, 4) in let c3 = ga_msort_pass(c2, tmp, ord, pcnt, 8) in
  let c4 = ga_msort_pass(c3, ord, tmp, pcnt, 16) in let c5 = ga_msort_pass(c4, tmp, ord, pcnt, 32) in
  let c6 = ga_msort_pass(c5, ord, tmp, pcnt, 64) in let c7 = ga_msort_pass(c6, tmp, ord, pcnt, 128) in
  let c8 = ga_msort_pass(c7, ord, tmp, pcnt, 256) in let c9 = ga_msort_pass(c8, tmp, ord, pcnt, 512) in
  let c10 = ga_msort_pass(c9, ord, tmp, pcnt, 1024) in let c11 = ga_msort_pass(c10, tmp, ord, pcnt, 2048) in
  let need_cp = (pcnt <= 2 || (pcnt > 4 && pcnt <= 8) || (pcnt > 16 && pcnt <= 32) ||
                 (pcnt > 64 && pcnt <= 128) || (pcnt > 256 && pcnt <= 512) || (pcnt > 1024 && pcnt <= 2048)) ? 1 : 0 in
  let uc = need_cp == 1 ? buf_copy(ord, tmp, pcnt * 8) : 0 in
  c11 + (uc & 0);

/// Pass 1: register the i-th sorted .gs file into files_buf/file_meta/base_ht BEFORE mention scanning.
effect(mmap) fn ga_register_sorted_step(ctx:int, i:int, ord:int) -> int =
  let mem = buf_u64(ctx, 144) in let idx = buf_u64(ord, i * 8) in
  let cpath = mem + 194117632 + (idx * 256) in let clen = ga_strlen(cpath, 250, mem + 1052672) in
  let u = clen > 0 ? ga_register_gs_file(ctx, cpath, clen) : 0 in
  ctx + (u & 0);

/// Pass 2: scan the i-th sorted .gs path from pending_paths[order[i]] with complete base_ht.
effect(mmap, fs_ro, fs_rw) fn ga_scan_sorted_step(ctx:int, i:int, ord:int) -> int =
  let mem = buf_u64(ctx, 144) in let idx = buf_u64(ord, i * 8) in
  let cpath = mem + 194117632 + (idx * 256) in let clen = ga_strlen(cpath, 250, mem + 1052672) in
  let u = clen > 0 ? ga_scan_gs_file(ctx, cpath, clen, i) : 0 in
  ctx + (u & 0);

/// Collect a .gs file path into pending_paths (sorted after BFS walk for cross-host determinism).
effect(mmap) fn ga_collect_gs_path(ctx:int, cpath:int, clen:int) -> int =
  let pcnt = buf_u64(ctx, 488) in
  (clen <= 0 || clen >= 250) ? 0 : (pcnt >= 4096 ? ga_mark_ovf(ctx, 128) : (
    let mem = buf_u64(ctx, 144) in let dst = mem + 194117632 + (pcnt * 256) in
    let ord = mem + 195166208 in let u0 = ga_memcpy(dst, cpath, clen) + buf_set_byte(dst, clen, 0) in
    let u1 = ga_put64(ord, pcnt * 8, pcnt) + ga_put64(ctx, 488, pcnt + 1) in
    (u0 + u1) & 0
  ));

/// Process one linux_dirent64 entry inside dent_buf.
effect(mmap, fs_ro, fs_rw) fn ga_dent_entry_step(ctx:int, i:int, dbuf:int) -> int =
  let off = buf_u64(ctx, 192) in let dn = buf_u64(ctx, 200) in
  off >= dn ? ctx : (
    let reclen = buf_byte(dbuf, off + 16) | (buf_byte(dbuf, off + 17) << 8) in
    reclen <= 19 ? (let u = ga_put64(ctx, 192, dn) in ctx + (u & 0)) : (
      let dtype = buf_byte(dbuf, off + 18) in let name_p = dbuf + off + 19 in
      let mem = buf_u64(ctx, 144) in let sc = mem + 1052672 in
      let nlen = ga_strlen(name_p, 240, sc) in let head = buf_u64(ctx, 0) in
      let dir_p = mem + 4096 + (head * 256) in let dlen = buf_u64(ctx, 208) in
      let u_act =
        dtype == 4 ? (
          ga_skip_dir(name_p, nlen) == 1 ? 0 : (
            let is_p = ga_is_parts_dir(name_p, nlen) in let up = is_p == 1 ? ga_put64(ctx, 32, buf_u64(ctx, 32) + 1) : 0 in
            let tail = buf_u64(ctx, 8) in
            (tail < 4095 && dlen + 1 + nlen < 250) ? (
              let slot = mem + 4096 + (tail * 256) in let clen = ga_join_path(slot, dir_p, dlen, name_p, nlen) in
              let ut = ga_put64(ctx, 8, tail + 1) in
              (up + clen + ut) & 0
            ) : (up & 0)
          )
        ) : (
          dtype == 8 ? (
            let is_gs = ga_is_gs_file(name_p, nlen) in
            is_gs == 1 ? (
              let ug = ga_put64(ctx, 16, buf_u64(ctx, 16) + 1) in
              let us = ga_is_top_std(dir_p, dlen) == 1 ? ga_put64(ctx, 24, buf_u64(ctx, 24) + 1) : 0 in let cpath = sc + 256 in
              let clen = (dlen + 1 + nlen < 250) ? ga_join_path(cpath, dir_p, dlen, name_p, nlen) : 0 in
              let ucol = clen > 0 ? ga_collect_gs_path(ctx, cpath, clen) : 0 in
              (ug + us + ucol) & 0
            ) : (
              ga_is_foreign_file(name_p, nlen) == 1 ? ga_put64(ctx, 40, buf_u64(ctx, 40) + 1) : 0
            )
          ) : 0
        ) in
      let un = ga_put64(ctx, 192, off + reclen) in
      ctx + ((u_act + un) & 0)
    )
  );

/// Read one batch of getdents64 from cur_dir_fd.
effect(mmap, fs_ro, fs_rw) fn ga_dir_batch_step(ctx:int, i:int, dbuf:int) -> int =
  let fd = buf_u64(ctx, 216) in
  fd < 0 ? ctx : (
    let n = sys_getdents64(fd, dbuf, 65536) in
    n <= 0 ? (let u = ga_put64(ctx, 216, 0 - 1) in ctx + (u & 0)) : (
      let u0 = ga_put64(ctx, 192, 0) + ga_put64(ctx, 200, n) in let r = iterate(ga_dent_entry_step, (n >> 4) + 2, ctx + (u0 & 0), dbuf) in
      r
    )
  );

/// Pop one directory from BFS queue and scan it completely.
effect(mmap, fs_ro, fs_rw) fn ga_walk_step(ctx:int, i:int, dbuf:int) -> int =
  let head = buf_u64(ctx, 0) in let tail = buf_u64(ctx, 8) in
  head >= tail ? ctx : (
    let mem = buf_u64(ctx, 144) in let sc = mem + 1052672 in
    let dir_p = mem + 4096 + (head * 256) in let dlen = ga_strlen(dir_p, 250, sc) in
    let fd = sys_openat(0 - 100, dir_p, 196608, 0) in
    let u0 = fd < 0 ? 0 : (
      let ua = ga_put64(ctx, 208, dlen) + ga_put64(ctx, 216, fd) in let r = iterate(ga_dir_batch_step, 16, ctx + (ua & 0), dbuf) in
      let cl = sys_close(fd) in
      (r + cl) & 0
    ) in
    let u1 = ga_put64(ctx, 0, head + 1) in
    ctx + ((u0 + u1) & 0)
  );

/// Write evolution/atlas-summary.tsv directly from live counters.
effect(mmap, fs_ro, fs_rw, fsync, close) fn ga_emit_summary(wctx:int, rdone:int, ropen:int, dang:int, sc:int) -> int =
  let mem = buf_u64(wctx, 144) in let fd = sys_openat(0 - 100, ga_path_tmp_kind(mem, 3), 131649, 420) in
  fd < 0 ? 1 : (
    let w0 = sys_write(fd, "# key\tvalue\n", 12) +
             sys_write(fd, "gs_files\t", 9) + ga_write_u64(fd, buf_u64(wctx, 16), sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "std_modules\t", 12) + ga_write_u64(fd, buf_u64(wctx, 24), sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "parts_dirs\t", 11) + ga_write_u64(fd, buf_u64(wctx, 32), sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "foreign_files\t", 14) + ga_write_u64(fd, buf_u64(wctx, 40), sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "symbols\t", 8) + ga_write_u64(fd, buf_u64(wctx, 48), sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "documented_symbols\t", 19) + ga_write_u64(fd, buf_u64(wctx, 56), sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "code_debt_tags\t", 15) + ga_write_u64(fd, buf_u64(wctx, 64), sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "roadmap_done\t", 13) + ga_write_u64(fd, rdone, sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "roadmap_open\t", 13) + ga_write_u64(fd, ropen, sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "dangling_roadmap_refs\t", 22) + ga_write_u64(fd, dang, sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "callers\t", 8) + ga_write_u64(fd, buf_u64(wctx, 432), sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "unused_files\t", 13) + ga_write_u64(fd, buf_u64(wctx, 280), sc) + sys_write(fd, "\n", 1) +
             sys_write(fd, "north_star\t", 11) + ga_ns_write_val(fd, sc) + sys_write(fd, "\n", 1) +
             (ropen > 0 ? sys_write(fd, "peripheral_std_moratorium\tON\n", 29) : sys_write(fd, "peripheral_std_moratorium\tOFF\n", 30)) in
    let fin = ga_stage_finish(fd) in
    fin + (w0 & 0)
  );

/// Write evolution/atlas-debt.tsv directly from live counters + active debt tags.
effect(mmap, fs_ro, fs_rw, fsync, close) fn ga_emit_debt(wctx:int, dang:int, dt_buf:int, sc:int) -> int =
  let mem = buf_u64(wctx, 144) in let fd = sys_openat(0 - 100, ga_path_tmp_kind(mem, 2), 131649, 420) in
  fd < 0 ? 1 : (
    let for_f = buf_u64(wctx, 40) in let parts_d = buf_u64(wctx, 32) in
    let std_f = buf_u64(wctx, 24) in let dt_len = buf_u64(wctx, 88) in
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
    let fin = ga_stage_finish(fd) in
    fin + (w0 & 0)
  );

/// Bounded O(line_len) newline search using SWAR windows (avoids O(N^2) tail scans on large TSVs).
effect(mmap) fn ga_z_find_nl(buf:int, pos:int, flen:int, sc:int) -> int =
  let e1 = pos + 128 < flen ? (pos + 128) : flen in
  let r1 = ga_find_ch(buf, pos, e1, 10, sc) in
  r1 >= 0 ? r1 :
  e1 >= flen ? (0 - 1) : (
    let e2 = pos + 1024 < flen ? (pos + 1024) : flen in
    let r2 = ga_find_ch(buf, e1, e2, 10, sc) in
    r2 >= 0 ? r2 :
    e2 >= flen ? (0 - 1) : ga_find_ch(buf, e2, flen, 10, sc)
  );

/// Write only non-DONE roadmap rows (bounded to 2048 bytes) into boot capsule fd.
effect(mmap, fs_ro, fs_rw, fsync, close) fn ga_write_active_roadmap_step(st:int, i:int, rm_buf:int) -> int =
  let pos = buf_u64(st, 0) in let rn = buf_u64(st, 8) in
  let fd = buf_u64(st, 16) in let emitted = buf_u64(st, 24) in
  let sc = buf_u64(st, 32) in
  (pos >= rn || emitted >= 2048) ? st : (
    let nl = ga_z_find_nl(rm_buf, pos, rn, sc) in
    let le = nl < 0 ? rn : nl in
    let ll = le - pos in
    let is_hdr = (ll <= 0 || buf_byte(rm_buf, pos) == 35) ? 1 : 0 in
    let t1 = is_hdr == 1 ? (0 - 1) : ga_find_ch(rm_buf, pos, le, 9, sc) in
    let is_done = (t1 >= 0 && t1 + 5 <= le &&
                   buf_byte(rm_buf, t1 + 1) == 68 && buf_byte(rm_buf, t1 + 2) == 79 &&
                   buf_byte(rm_buf, t1 + 3) == 78 && buf_byte(rm_buf, t1 + 4) == 69 &&
                   (t1 + 5 == le || buf_byte(rm_buf, t1 + 5) == 9)) ? 1 : 0 in
    let t2 = (is_hdr == 0 && is_done == 0 && t1 >= 0) ? ga_find_ch(rm_buf, t1 + 1, le, 9, sc) : (0 - 1) in
    let t3 = t2 >= 0 ? ga_find_ch(rm_buf, t2 + 1, le, 9, sc) : (0 - 1) in
    let t4 = t3 >= 0 ? ga_find_ch(rm_buf, t3 + 1, le, 9, sc) : (0 - 1) in
    let plen = t4 >= 0 ? (t4 - pos) : ll in
    let do_w = (is_hdr == 0 && is_done == 0 && ll > 0) ? 1 : 0 in
    let w = do_w == 1 ? sys_write(fd, rm_buf + pos, plen) + sys_write(fd, "\n", 1) : 0 in
    let npos = nl < 0 ? rn : (nl + 1) in
    let u = ga_put64(st, 0, npos) + ga_put64(st, 24, emitted + (do_w == 1 ? (plen + 1) : 0)) in
    st + ((w + u) & 0)
  );

/// Emit compact non-DONE roadmap rows for evolution/atlas-boot.txt (<2K-token budget).
effect(mmap, fs_ro, fs_rw, fsync, close) fn ga_write_active_roadmap(fd:int, rm_buf:int, rn:int, sc:int) -> int =
  rn <= 0 ? 0 : (
    let st = sc + 64 in
    let u = ga_put64(st, 0, 0) + ga_put64(st, 8, rn) + ga_put64(st, 16, fd) +
            ga_put64(st, 24, 0) + ga_put64(st, 32, sc) in
    let r = iterate(ga_write_active_roadmap_step, 256, st + (u & 0), rm_buf) in
    buf_u64(r, 24) & 0
  );

/// Return start index of col-th tab-separated field (0-based) within [pos, le).
effect(mmap) fn ga_rm_col_start_step(st:int, i:int, rm_buf:int) -> int =
  let p = buf_u64(st, 0) in let le = buf_u64(st, 8) in let sc = buf_u64(st, 16) in
  p < 0 ? st : (
    let t = ga_find_ch(rm_buf, p, le, 9, sc) in
    let u = ga_put64(st, 0, t < 0 ? (0 - 1) : (t + 1)) in
    st + (u & 0)
  );

/// Return whether roadmap row [pos, le) has status DONE (col 1).
effect(mmap) fn ga_rm_row_is_done(rm_buf:int, pos:int, le:int, sc:int) -> int =
  let t1 = ga_find_ch(rm_buf, pos, le, 9, sc) in
  (t1 >= 0 && t1 + 5 <= le &&
   buf_byte(rm_buf, t1 + 1) == 68 && buf_byte(rm_buf, t1 + 2) == 79 &&
   buf_byte(rm_buf, t1 + 3) == 78 && buf_byte(rm_buf, t1 + 4) == 69 &&
   (t1 + 5 == le || buf_byte(rm_buf, t1 + 5) == 9)) ? 1 : 0;

/// Step over roadmap rows to check if target id [id_ptr, id_ptr+id_len) has status DONE.
effect(mmap) fn ga_rm_id_done_step(st:int, i:int, rm_buf:int) -> int =
  let pos = buf_u64(st, 0) in let rn = buf_u64(st, 8) in let found = buf_u64(st, 16) in
  (pos >= rn || found != 0) ? st : (
    let sc = buf_u64(st, 24) in
    let nl = ga_z_find_nl(rm_buf, pos, rn, sc) in
    let le = nl < 0 ? rn : nl in
    let is_hdr = (le <= pos || buf_byte(rm_buf, pos) == 35) ? 1 : 0 in
    let t1 = is_hdr == 1 ? (0 - 1) : ga_find_ch(rm_buf, pos, le, 9, sc) in
    let id_ptr = buf_u64(st, 32) in let id_len = buf_u64(st, 40) in
    let eq = (t1 >= 0 && (t1 - pos) == id_len && ga_slices_eq(st, rm_buf + pos, id_ptr, id_len) == 1) ? 1 : 0 in
    let done = (eq == 1 && ga_rm_row_is_done(rm_buf, pos, le, sc) == 1) ? 1 : 0 in
    let npos = nl < 0 ? rn : (nl + 1) in
    let u = ga_put64(st, 0, npos) + ga_put64(st, 16, done) in
    st + (u & 0)
  );

/// Return 1 if roadmap id [id_ptr, id_ptr+id_len) exists and has status DONE.
effect(mmap) fn ga_rm_id_is_done(rm_buf:int, rn:int, id_ptr:int, id_len:int, sc:int) -> int =
  let st = sc + 160 in
  let u = ga_put64(st, 0, 0) + ga_put64(st, 8, rn) + ga_put64(st, 16, 0) +
          ga_put64(st, 24, sc) + ga_put64(st, 32, id_ptr) + ga_put64(st, 40, id_len) in
  let r = iterate(ga_rm_id_done_step, 256, st + (u & 0), rm_buf) in
  buf_u64(r, 16);

/// Check each comma-separated dependency id inside [dep_s, dep_e).
effect(mmap) fn ga_rm_deps_step(st:int, i:int, rm_buf:int) -> int =
  let p = buf_u64(st, 0) in let dep_e = buf_u64(st, 8) in let ok = buf_u64(st, 16) in
  (p >= dep_e || ok == 0) ? st : (
    let sc = buf_u64(st, 24) in let rn = buf_u64(st, 32) in
    let cm = ga_find_ch(rm_buf, p, dep_e, 44, sc) in
    let e = cm < 0 ? dep_e : cm in
    let ilen = e - p in
    let id_ok = (ilen == 0 || (ilen == 1 && buf_byte(rm_buf, p) == 45)) ? 1 : ga_rm_id_is_done(rm_buf, rn, rm_buf + p, ilen, sc) in
    let u = ga_put64(st, 0, cm < 0 ? dep_e : (cm + 1)) + ga_put64(st, 16, id_ok) in
    st + (u & 0)
  );

/// Return 1 if depends_on slice [dep_s, dep_e) is "-" or all comma-separated ids are DONE.
effect(mmap) fn ga_rm_deps_done(rm_buf:int, rn:int, dep_s:int, dep_e:int, sc:int) -> int =
  let dlen = dep_e - dep_s in
  (dlen <= 0 || (dlen == 1 && buf_byte(rm_buf, dep_s) == 45)) ? 1 : (
    let st = sc + 224 in
    let u = ga_put64(st, 0, dep_s) + ga_put64(st, 8, dep_e) + ga_put64(st, 16, 1) +
            ga_put64(st, 24, sc) + ga_put64(st, 32, rn) in
    let r = iterate(ga_rm_deps_step, 16, st + (u & 0), rm_buf) in
    buf_u64(r, 16)
  );

/// Return 1 if slice ptr[0..len) equals "OPEN", "IN_PROGRESS", or "BLOCKED".
effect(mmap) fn ga_ns_is_active_status(ptr:int, len:int) -> int =
  (len == 4 && buf_byte(ptr, 0) == 79 && buf_byte(ptr, 1) == 80 && buf_byte(ptr, 2) == 69 && buf_byte(ptr, 3) == 78) ? 1 :
  (len == 11 && buf_byte(ptr, 0) == 73 && buf_byte(ptr, 1) == 78 && buf_byte(ptr, 2) == 95 && buf_byte(ptr, 3) == 80 && buf_byte(ptr, 4) == 82 && buf_byte(ptr, 5) == 79 && buf_byte(ptr, 6) == 71 && buf_byte(ptr, 7) == 82 && buf_byte(ptr, 8) == 69 && buf_byte(ptr, 9) == 83 && buf_byte(ptr, 10) == 83) ? 1 :
  (len == 7 && buf_byte(ptr, 0) == 66 && buf_byte(ptr, 1) == 76 && buf_byte(ptr, 2) == 79 && buf_byte(ptr, 3) == 67 && buf_byte(ptr, 4) == 75 && buf_byte(ptr, 5) == 69 && buf_byte(ptr, 6) == 68) ? 1 : 0;

/// Step through row bytes to detect standalone P0, BLOCKER, or CORE markers.
effect(mmap) fn ga_ns_pri_step(st:int, i:int, buf:int) -> int =
  let hit = buf_u64(st, 16) in
  hit == 1 ? st : (
    let pos = buf_u64(st, 0) + i in
    let le = buf_u64(st, 8) in
    pos >= le ? st : (
      let b0 = buf_byte(buf, pos) & 255 in
      let m_p0 = (b0 == 80 && pos + 1 < le && (buf_byte(buf, pos + 1) & 255) == 48) ? 1 : 0 in
      let m_co = (b0 == 67 && pos + 3 < le && (buf_byte(buf, pos + 1) & 255) == 79 && (buf_byte(buf, pos + 2) & 255) == 82 && (buf_byte(buf, pos + 3) & 255) == 69) ? 1 : 0 in
      let m_bl = (b0 == 66 && pos + 6 < le && (buf_byte(buf, pos + 1) & 255) == 76 && (buf_byte(buf, pos + 2) & 255) == 79 && (buf_byte(buf, pos + 3) & 255) == 67 && (buf_byte(buf, pos + 4) & 255) == 75 && (buf_byte(buf, pos + 5) & 255) == 69 && (buf_byte(buf, pos + 6) & 255) == 82) ? 1 : 0 in
      let u = (m_p0 == 1 || m_co == 1 || m_bl == 1) ? ga_put64(st, 16, 1) : 0 in
      st + (u & 0)
    )
  );

/// Return 1 if row buf[pos..le) contains a P0, BLOCKER, or CORE marker.
effect(mmap) fn ga_ns_row_is_priority(buf:int, pos:int, le:int, sc:int) -> int =
  let n = le - pos in
  n <= 0 ? 0 : (
    let st = sc + 512 in
    let lim = n > 256 ? 256 : n in
    let u = ga_put64(st, 0, pos) + ga_put64(st, 8, le) + ga_put64(st, 16, 0) in
    let r = iterate(ga_ns_pri_step, lim, st + (u & 0), buf) in
    buf_u64(r, 16)
  );

/// Advance scan state over goal/north-star text to extract first non-comment, non-empty line (<=120 B).
effect(mmap) fn ga_ns_line_step(st:int, i:int, buf:int) -> int =
  let done = buf_u64(st, 24) in
  done == 1 ? st : (
    let pos = buf_u64(st, 0) in let n = buf_u64(st, 8) in
    pos >= n ? (let u = ga_put64(st, 24, 1) in st + (u & 0)) : (
      let b = buf_byte(buf, pos) & 255 in
      let mode = buf_u64(st, 16) in
      let ln = buf_u64(st, 32) in
      let out = buf_u64(st, 40) in
      // mode 0=start of line, 1=skipping comment/blank line, 2=capturing line
      let act = mode == 0 ? (
        (b == 10 || b == 13 || b == 32 || b == 9) ? ga_put64(st, 0, pos + 1) :
        (b == 35 ? (ga_put64(st, 16, 1) + ga_put64(st, 0, pos + 1)) :
         (let c = buf_set_byte(out, 0, (b < 32 || b > 126) ? 32 : b) in
          ga_put64(st, 16, 2) + ga_put64(st, 32, 1) + ga_put64(st, 0, pos + 1) + (c & 0)))
      ) : mode == 1 ? (
        b == 10 ? (ga_put64(st, 16, 0) + ga_put64(st, 0, pos + 1)) : ga_put64(st, 0, pos + 1)
      ) : (
        (b == 10 || b == 13 || ln >= 120) ? ga_put64(st, 24, 1) :
        (let c = buf_set_byte(out, ln, (b < 32 || b > 126) ? 32 : b) in
         ga_put64(st, 32, ln + 1) + ga_put64(st, 0, pos + 1) + (c & 0))
      ) in
      st + ((act + i) & 0)
    )
  );

/// Read first non-comment line from kind (0=goal.txt, 1=evolution/north-star.txt, 2=evolution/global-goals.tsv) into out; return length.
effect(mmap, fs_ro, read, close) fn ga_ns_read_one(kind:int, out:int, sc:int) -> int =
  let path = sc + 576 in
  let zp = kind == 0 ? (buf_set_u64(path, 0, 8392585648340561767) + buf_set_byte(path, 8, 0)) : (kind == 2 ? (buf_set_u64(path, 0, 8028075858443859557) + buf_set_u64(path, 8, 7809631459536744302) + buf_set_u64(path, 16, 8371755666656683821) + buf_set_byte(path, 24, 115) + buf_set_byte(path, 25, 118) + buf_set_byte(path, 26, 0)) : (buf_set_u64(path, 0, 8028075858443859557) + buf_set_u64(path, 8, 3271993164129251182) + buf_set_u64(path, 16, 8392585648441226355) + buf_set_byte(path, 24, 0))) in
  let fd = sys_openat(0 - 100, path + (zp & 0), 131072, 0) in
  fd < 0 ? 0 : (
    let rbuf = sc + 640 in
    let n = sys_read(fd, rbuf, 512) in
    let cl = sys_close(fd) in
    n <= 0 ? (cl & 0) : (
      let st = sc + 1152 in
      let u = ga_put64(st, 0, 0) + ga_put64(st, 8, n) + ga_put64(st, 16, 0) +
              ga_put64(st, 24, 0) + ga_put64(st, 32, 0) + ga_put64(st, 40, out) in
      let r = iterate(ga_ns_line_step, 512, st + ((u + cl) & 0), rbuf) in
      buf_u64(r, 32)
    )
  );

/// Write active project primary goal from evolution/global-goals.tsv, legacy goal.txt, evolution/north-star.txt, or fallback PROJECT_P0_MILESTONES.
effect(mmap, fs_ro, read, write, fs_rw, close) fn ga_ns_write_val(fd:int, sc:int) -> int =
  let out = sc + 1216 in
  let ng = ga_ns_read_one(2, out, sc) in
  let n0 = ng > 0 ? ng : ga_ns_read_one(0, out, sc) in
  let n = n0 > 0 ? n0 : ga_ns_read_one(1, out, sc) in
  n > 0 ? sys_write(fd, out, n) : sys_write(fd, "PROJECT_P0_MILESTONES", 21);

/// Return 0 for peripheral std/ extension targets and 1 for core/Atlas/daemon/release targets.
effect(mmap) fn ga_nx_is_core_target(ptr:int, len:int) -> int =
  (len >= 4 && buf_byte(ptr, 0) == 115 && buf_byte(ptr, 1) == 116 &&
   buf_byte(ptr, 2) == 100 && buf_byte(ptr, 3) == 47) ? 0 : 1;

/// Find first unlocked OPEN/IN_PROGRESS roadmap row with all depends_on DONE and emit NEXT_READY.
effect(mmap, fs_rw) fn ga_next_ready_step(st:int, i:int, rm_buf:int) -> int =
  let pos = buf_u64(st, 0) in let rn = buf_u64(st, 8) in
  pos >= rn ? st : (
    let sc = buf_u64(st, 24) in
    let nl = ga_z_find_nl(rm_buf, pos, rn, sc) in
    let le = nl < 0 ? rn : nl in
    let is_hdr = (le <= pos || buf_byte(rm_buf, pos) == 35) ? 1 : 0 in
    let t1 = is_hdr == 1 ? (0 - 1) : ga_find_ch(rm_buf, pos, le, 9, sc) in
    let t2 = t1 < 0 ? (0 - 1) : ga_find_ch(rm_buf, t1 + 1, le, 9, sc) in
    let t3 = t2 < 0 ? (0 - 1) : ga_find_ch(rm_buf, t2 + 1, le, 9, sc) in
    let t4 = t3 < 0 ? (0 - 1) : ga_find_ch(rm_buf, t3 + 1, le, 9, sc) in
    let is_open = (t1 >= 0 && t2 == t1 + 5 &&
                   buf_byte(rm_buf, t1 + 1) == 79 && buf_byte(rm_buf, t1 + 2) == 80 &&
                   buf_byte(rm_buf, t1 + 3) == 69 && buf_byte(rm_buf, t1 + 4) == 78) ? 1 : 0 in
    let is_ip = (t1 >= 0 && t2 == t1 + 12 &&
                 buf_byte(rm_buf, t1 + 1) == 73 && buf_byte(rm_buf, t1 + 2) == 78 &&
                 buf_byte(rm_buf, t1 + 3) == 95 && buf_byte(rm_buf, t1 + 4) == 80) ? 1 : 0 in
    let is_open3 = (t2 >= 0 && t3 > t2 + 1) ? ga_ns_is_active_status(rm_buf + t2 + 1, t3 - t2 - 1) : 0 in
    let is_pri = ga_ns_row_is_priority(rm_buf, pos, le, sc) in
    let is_core = (is_pri == 1) ? 1 : ((t3 > t2 + 1) ? ga_nx_is_core_target(rm_buf + t2 + 1, t3 - t2 - 1) : 1) in
    let is_act_row = (is_open == 1 || is_ip == 1 || is_open3 == 1) ? 1 : 0 in
    let c_open = (is_act_row == 1 && (is_core == 1 || is_pri == 1)) ? ga_put64(st, 48, 1) : 0 in
    let cs = sc + 288 in
    let u0 = ga_put64(cs, 0, pos) + ga_put64(cs, 8, le) + ga_put64(cs, 16, sc) in
    let r8 = iterate(ga_rm_col_start_step, 8, cs + (u0 & 0), rm_buf) in
    let dep_s = buf_u64(r8, 0) in
    let dep_e = dep_s < 0 ? (0 - 1) : ga_find_ch(rm_buf, dep_s, le, 9, sc) in
    let own_s = dep_e < 0 ? (0 - 1) : (dep_e + 1) in
    let own_t = own_s < 0 ? (0 - 1) : ga_find_ch(rm_buf, own_s, le, 9, sc) in
    let own_e = own_t < 0 ? le : own_t in
    let d_ok = (dep_s >= 0 && dep_e > dep_s && ga_rm_deps_done(rm_buf, rn, dep_s, dep_e, sc) == 1) ? 1 : 0 in
    let unlk = (own_s >= 0 && own_e == own_s + 1 && buf_byte(rm_buf, own_s) == 45) ? 1 : 0 in
    let prio = d_ok == 0 ? 3 : (unlk == 0 ? 2 : (is_open == 1 ? 0 : 1)) in
    let rank = prio * 2 + (is_core == 1 ? 0 : 1) in
    let best_rank = buf_u64(st, 40) in
    let take = ((is_open == 1 || is_ip == 1) && t4 > t3 && prio < 2 && rank < best_rank) ? 1 : 0 in
    // Keep the saved display tuple beyond nested dependency comparison scratch (sc+400..423).
    let win = sc + 448 in
    let ub = take == 1 ? (
      ga_put64(st, 16, prio) + ga_put64(st, 40, rank) + ga_put64(win, 0, pos) + ga_put64(win, 8, t1) +
      ga_put64(win, 16, t2) + ga_put64(win, 24, t3) + ga_put64(win, 32, t4)
    ) : 0 in
    let npos = nl < 0 ? rn : (nl + 1) in
    let u = ga_put64(st, 0, npos) in
    st + ((ub + u + c_open) & 0)
  );

/// Emit highest-priority ready unlocked roadmap task (matching next P0>P1>P2>P3 rule, core before std/).
effect(mmap, fs_ro, fs_rw, read, write, fsync, close) fn ga_write_next_ready(fd:int, rm_buf:int, rn:int, sc:int) -> int =
  rn <= 0 ? 0 : (
    let st = sc + 96 in
    let u = ga_put64(st, 0, 0) + ga_put64(st, 8, rn) + ga_put64(st, 16, 99) +
            ga_put64(st, 24, sc) + ga_put64(st, 32, fd) +
            ga_put64(st, 40, 99) + ga_put64(st, 48, 0) in
    let r = iterate(ga_next_ready_step, 256, st + (u & 0), rm_buf) in
    let core_open = buf_u64(r, 48) in
    let wh = sys_write(fd, "\n  NORTH_STAR=", 14) + ga_ns_write_val(fd, sc) + (core_open > 0 ?
      sys_write(fd, " PERIPHERAL_STD_MORATORIUM=ON", 29) :
      sys_write(fd, " PERIPHERAL_STD_MORATORIUM=OFF", 30)) in
    buf_u64(r, 16) >= 2 ? (wh & 0) : (
      let win = sc + 448 in
      let bp = buf_u64(win, 0) in let bt1 = buf_u64(win, 8) in let bt2 = buf_u64(win, 16) in
      let bt3 = buf_u64(win, 24) in let bt4 = buf_u64(win, 32) in
      (wh +
       sys_write(fd, "\n  NEXT_READY: ", 15) +
       sys_write(fd, rm_buf + bp, bt1 - bp) +
       sys_write(fd, " | ", 3) +
       sys_write(fd, rm_buf + bt2 + 1, bt3 - bt2 - 1) +
       sys_write(fd, " | ", 3) +
       sys_write(fd, rm_buf + bt3 + 1, bt4 - bt3 - 1)) & 0
    )
  );

/// Write canonical implemented command list (single source for boot capsule and --help usage).
effect(fs_rw) fn ga_write_cmd_surface(fd:int) -> int =
  sys_write(fd, "boot|sync|roadmap|debt|summary|unused|find|callers|impact|contract|edit-target|query|next/connect|claim|resume|renew|confirm|leases|accept|accept-status|lifecycle-{check,selftest}|check|--gc-unused|--check-orphan|--roadmap-convergence-guard|exec-hash|project|critic|zf-loop|zf-selftest", 285);

/// Write canonical boot capsule evolution/atlas-boot.txt from live scan, invariants #8/#9,
/// Dumb-Agent-Proof Context Contract, Copy-Ready Skeletons, doc_cov, and full roadmap counters.
effect(mmap, fs_ro, fs_rw, read, write, fsync, close) fn ga_emit_boot(wctx:int, rdone:int, ropen:int, dang:int, rm_buf:int, rn:int) -> int =
  let mem = buf_u64(wctx, 144) in let sc = mem + 1052672 + 16384 in
  let fd = sys_openat(0 - 100, ga_path_tmp_kind(mem, 0), 131649, 420) in
  fd < 0 ? 1 : (
    let rip = buf_u64(wctx, 688) in let rrev = buf_u64(wctx, 696) in
    let rblk = buf_u64(wctx, 704) in let rv10 = buf_u64(wctx, 712) in
    let w0 = sys_write(fd, "=== GS LIVING ATLAS (COMPACT BOOT CAPSULE, <2K TOK) ===\n", 56) +
             sys_write(fd, "NORTH_STAR=", 11) + ga_ns_write_val(fd, sc) + ((rip > 0 || rblk > 0 || ropen > 0) ? sys_write(fd, " | PERIPHERAL_STD_MORATORIUM=ON\n", 32) : sys_write(fd, " | PERIPHERAL_STD_MORATORIUM=OFF\n", 33)) +
             sys_write(fd, "Commands (Zero-MD): ", 20) + ga_write_cmd_surface(fd) + sys_write(fd, "\n\n", 2) in
    let w1 = sys_write(fd, "Live Codebase Snapshot:\n  gs_files=", 35) + ga_write_u64(fd, buf_u64(wctx, 16), sc) +
             sys_write(fd, " | std/*.gs=", 12) + ga_write_u64(fd, buf_u64(wctx, 24), sc) +
             sys_write(fd, " | *-parts/=", 12) + ga_write_u64(fd, buf_u64(wctx, 32), sc) +
             sys_write(fd, " | foreign=", 11) + ga_write_u64(fd, buf_u64(wctx, 40), sc) +
             sys_write(fd, "\n  symbols=", 11) + ga_write_u64(fd, buf_u64(wctx, 48), sc) +
             sys_write(fd, " (documented=", 13) + ga_write_u64(fd, buf_u64(wctx, 56), sc) +
             sys_write(fd, ",", 1) + ga_write_doc_cov(fd, buf_u64(wctx, 56), buf_u64(wctx, 48), sc) +
             sys_write(fd, ") | debt_tags=", 14) + ga_write_u64(fd, buf_u64(wctx, 64), sc) +
             sys_write(fd, " | callers=", 11) + ga_write_u64(fd, buf_u64(wctx, 432), sc) +
             sys_write(fd, " | dangling_refs=", 17) + ga_write_u64(fd, dang, sc) +
             sys_write(fd, " | unused=", 10) + ga_write_u64(fd, buf_u64(wctx, 280), sc) +
             sys_write(fd, "\n  roadmap: DONE=", 17) + ga_write_u64(fd, rdone, sc) +
             sys_write(fd, " IN_PROGRESS=", 13) + ga_write_u64(fd, rip, sc) +
             sys_write(fd, " REVIEW=", 8) + ga_write_u64(fd, rrev, sc) +
             sys_write(fd, " BLOCKED=", 9) + ga_write_u64(fd, rblk, sc) +
             sys_write(fd, " OPEN=", 6) + ga_write_u64(fd, ropen, sc) +
             (rv10 == 1 ? sys_write(fd, " | schema=v10", 13) : sys_write(fd, " | schema=v6", 12)) + ga_write_next_ready(fd, rm_buf, rn, sc) in
    let w2 = sys_write(fd, "\n\nInvariants:\n  PQC-Only (ML-KEM-768/1024, ML-DSA-65/87, SHA3/SHAKE256, ChaCha20-Poly1305/AES-256)\n  Language freedom | MD-free (tsv/txt) | zero_libc=1 DET=2/2\n  Moratorium: TOTAL_FILES<800 STD_FILES<120 TRACKED_ELF=7 ASM_S=0 C=0 SH=0 PY=0\n  Invariant #8 (Engineering Before Optimization): guards before bytes/ms.\n  Invariant #9 (Revolutionary Engineer Mindset): fix bug classes at root.\nDumb-Agent-Proof Context Contract: see AGENTS.md (Zero-MD start, WHAT|WHY|FIX, pre-commit bans).\nCopy-Ready Skeletons: `fn: /// <doc>. -> fn f(a:int)->int=a;` | `cli: buf_byte(p,0)==45&&...==0` | `err: WHAT|WHY|FIX`.\nActive Roadmap (4-col; full: gs-atlas roadmap):\n", 653) +
             ga_write_active_roadmap(fd, rm_buf, rn, sc) +
             sys_write(fd, "Ext: gs-atlas sync\n", 19) in
    let fin = ga_stage_finish(fd) in
    fin + ((w0 + w1 + w2) & 0)
  );

/// Check whether argv[2..ac-1] contains a "--<c2>..." flag.
effect(mmap) fn ga_has_flag_step(found:int, i:int, c2:int) -> int =
  found != 0 ? 1 : (
    let p = cli_argv_ptr(i + 2) in
    (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && ((c2 == 102 && buf_byte(p, 2) == 102 && buf_byte(p, 3) == 117 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 108 && buf_byte(p, 6) == 0) || (c2 == 114 && buf_u64(p, 0) == 29400277126098221) || (c2 == 110 && buf_u64(p, 2) == 7020949527056969582 && buf_u64(p, 4) == 28254628858917421))) ? 1 : 0
  );

/// Check whether --full flag was passed anywhere in argv[2..ac-1].
effect(mmap) fn ga_has_full_flag(ac:int) -> int = ac < 3 ? 0 : iterate(ga_has_flag_step, ac - 2, 0, 102);

/// Check whether --no-reload flag was passed anywhere in argv[2..ac-1].
effect(mmap) fn ga_has_no_reload_flag(ac:int) -> int = ac < 3 ? 0 : iterate(ga_has_flag_step, ac - 2, 0, 110);

/// Mix 64-bit value into FNV-1a accumulator.
fn ga_fp_mix1(acc:int, v:int) -> int = (acc ^ v) * 1099511628211;

/// Mix 64-bit value into independent secondary accumulator.
fn ga_fp_mix2(acc:int, v:int) -> int = ((acc ^ v) * 2685821657736338717) & 4611686018427387903;

/// Stat one path and mix (plen, size, mtime_sec, mtime_nsec) into fp state at st (mem+4770000).
/// Layout at st: +0 sb(256), +384 h1, +392 h2, +400 miss.
effect(mmap, fs_ro) fn ga_fp_stat_mix(st:int, path_ptr:int, plen:int) -> int =
  let rc = sys_stat(path_ptr, st) in
  rc != 0 ? (let u = ga_put64(st, 400, 1) in (u & 0)) : (
    let ino = buf_u64(st, 8) in let sz = buf_u64(st, 48) in
    let mt_s = buf_u64(st, 88) in let mt_ns = buf_u64(st, 96) in
    let ph = ga_hash_slice(path_ptr, plen) in
    let h1 = ga_fp_mix1(ga_fp_mix1(ga_fp_mix1(ga_fp_mix1(ga_fp_mix1(buf_u64(st, 384), ph), ino), sz), mt_s), mt_ns) in
    let h2 = ga_fp_mix2(ga_fp_mix2(ga_fp_mix2(ga_fp_mix2(ga_fp_mix2(buf_u64(st, 392), plen), ino), mt_ns), sz), mt_s ^ ph) in
    (ga_put64(st, 384, h1) + ga_put64(st, 392, h2)) & 0
  );

/// Mix an optional file's stat metadata into fingerprint state at st without marking miss when absent.
effect(mmap, fs_ro) fn ga_fp_opt_stat_mix(st:int, path_ptr:int, plen:int) -> int =
  let rc = sys_stat(path_ptr, st) in
  let ph = ga_hash_slice(path_ptr, plen) in
  rc != 0 ? (
    let h1 = ga_fp_mix1(ga_fp_mix1(buf_u64(st, 384), ph), 0) in
    let h2 = ga_fp_mix2(ga_fp_mix2(buf_u64(st, 392), plen), ph) in
    (ga_put64(st, 384, h1) + ga_put64(st, 392, h2)) & 0
  ) : (
    let ino = buf_u64(st, 8) in let sz = buf_u64(st, 48) in
    let mt_s = buf_u64(st, 88) in let mt_ns = buf_u64(st, 96) in
    let h1 = ga_fp_mix1(ga_fp_mix1(ga_fp_mix1(ga_fp_mix1(ga_fp_mix1(buf_u64(st, 384), ph), ino), sz), mt_s), mt_ns) in
    let h2 = ga_fp_mix2(ga_fp_mix2(ga_fp_mix2(ga_fp_mix2(ga_fp_mix2(buf_u64(st, 392), plen), ino), mt_ns), sz), mt_s ^ ph) in
    (ga_put64(st, 384, h1) + ga_put64(st, 392, h2)) & 0
  );

/// Mix goal.txt and evolution/north-star.txt into fingerprint state at st so goal-only edits invalidate sync cache.
effect(mmap, fs_ro) fn ga_fp_goal_mix(st:int, mem:int) -> int =
  let p = mem + 4770352 in
  let _p1 = buf_set_u64(p, 0, 8392585648340561767) + buf_set_byte(p, 8, 0) in
  let u1 = ga_fp_opt_stat_mix(st, p + (_p1 & 0), 8) in
  let _p2 = buf_set_u64(p, 0, 8028075858443859557) + buf_set_u64(p, 8, 3271993164129251182) + buf_set_u64(p, 16, 8392585648441226355) + buf_set_byte(p, 24, 0) in
  let u2 = ga_fp_opt_stat_mix(st, p + (_p2 & 0), 24) in
  (u1 + u2) & 0;

/// Mix i-th sorted .gs file into fingerprint state at st.
effect(mmap, fs_ro) fn ga_fp_file_step(st:int, i:int, ord:int) -> int =
  buf_u64(st, 400) != 0 ? st : (
    let mem = buf_u64(st, 408) in let idx = buf_u64(ord, i * 8) in
    let cpath = mem + 194117632 + (idx * 256) in let clen = ga_strlen(cpath, 250, mem + 1052672) in
    let u = clen > 0 ? ga_fp_stat_mix(st, cpath, clen) : ga_put64(st, 400, 1) in
    st + (u & 0)
  );

/// Write ".gs-cache/gs-atlas-sync.fp\0" into p and return p (works in git worktrees too).
effect(mmap) fn ga_fp_cache_path(p:int) -> int =
  let u0 = buf_set_u64(p, 0, 7521962881231054638) in
  let u1 = buf_set_u64(p, 8, 7814978101232217957) in
  let u2 = buf_set_u64(p, 16, 3342636816341496673) in
  let u3 = buf_set_byte(p, 24, 102) + buf_set_byte(p, 25, 112) + buf_set_byte(p, 26, 0) in
  p + ((u0 + u1 + u2 + u3) & 0);

/// Write "/proc/self/exe\0" into p and return p.
effect(mmap) fn ga_fp_self_path(p:int) -> int =
  let u0 = buf_set_u64(p, 0, 7310238724270485551) in
  let u1 = buf_set_byte(p, 8, 108) + buf_set_byte(p, 9, 102) + buf_set_byte(p, 10, 47) + buf_set_byte(p, 11, 101) +
           buf_set_byte(p, 12, 120) + buf_set_byte(p, 13, 101) + buf_set_byte(p, 14, 0) in
  p + ((u0 + u1) & 0);

/// Compute self binary (/proc/self/exe) stat fingerprint into st+416 (h1) and st+424 (h2).
/// Returns 1 if stat succeeded, 0 otherwise.
effect(mmap, fs_ro) fn ga_fp_self_compute(st:int, mem:int) -> int =
  let rc = sys_stat(ga_fp_self_path(mem + 4770320), st) in
  rc != 0 ? (let u = ga_put64(st, 416, 0) + ga_put64(st, 424, 0) in 0 + (u & 0)) : (
    let ino = buf_u64(st, 8) in let sz = buf_u64(st, 48) in
    let mt_s = buf_u64(st, 88) in let mt_ns = buf_u64(st, 96) in
    let sh1 = ga_fp_mix1(ga_fp_mix1(ga_fp_mix1(ga_fp_mix1(1469598103934665603, ino), sz), mt_s), mt_ns) in
    let sh2 = ga_fp_mix2(ga_fp_mix2(ga_fp_mix2(ga_fp_mix2(1469598103934665603, ino), mt_ns), sz), mt_s) in
    1 + ((ga_put64(st, 416, sh1) + ga_put64(st, 424, sh2)) & 0)
  );

/// Compute snapshot fingerprint over roadmap and all sorted .gs files (v2 tree-only when mix_self==0; legacy v1 when mix_self==1).
/// Also writes /proc/self/exe stat fingerprint into st+416/st+424 so sync stays binary-aware without causing spurious check E_ATLAS_STALE.
/// Returns 1 if fingerprint computed cleanly (miss==0), 0 otherwise.
effect(mmap, fs_ro) fn ga_fp_compute(mem:int, ord:int, pcnt:int, mix_self:int) -> int =
  let st = mem + 47700000 in
  let u0 = ga_put64(st, 384, 1469598103934665603) + ga_put64(st, 392, 1469598103934665603 ^ pcnt) +
           ga_put64(st, 400, 0) + ga_put64(st, 408, mem) in
  let us = mix_self == 1 ? ga_fp_stat_mix(st, ga_fp_self_path(mem + 4770320), 14) : 0 in
  let u2 = ga_fp_stat_mix(st, ga_path_kind(mem + 2048, 1), 27) in
  let ug = ga_fp_goal_mix(st, mem) in
  let r = pcnt > 0 ? iterate(ga_fp_file_step, pcnt, st + ((u0 + us + u2 + ug) & 0), ord) : (st + ((u0 + us + u2 + ug) & 0)) in
  let sf = mix_self == 0 ? ga_fp_self_compute(st, mem) : 1 in
  (buf_u64(r, 400) == 0 && sf == 1) ? 1 : 0;

/// Check that a single atlas output file exists and is non-empty.
effect(mmap, fs_ro) fn ga_fp_one_ok(st:int, p:int, kind:int) -> int =
  let rc = sys_stat(ga_path_kind(p, kind), st) in
  (rc == 0 && buf_u64(st, 48) > 0) ? 1 : 0;

/// Verify all 6 generated atlas outputs exist and are non-empty.
effect(mmap, fs_ro) fn ga_fp_outputs_ok(mem:int) -> int =
  let st = mem + 47700000 in let p = mem + 2048 in
  (ga_fp_one_ok(st, p, 0) == 1 && ga_fp_one_ok(st, p, 2) == 1 &&
   ga_fp_one_ok(st, p, 3) == 1 && ga_fp_one_ok(st, p, 4) == 1 &&
   ga_fp_one_ok(st, p, 5) == 1 && ga_fp_one_ok(st, p, 6) == 1) ? 1 : 0;

/// Print compact integer-tenths ///-doc coverage metric (" doc_cov=X.Y%") to fd.
effect(mmap, fs_rw) fn ga_write_doc_cov(fd:int, docs:int, total:int, sc:int) -> int =
  let bp = total > 0 ? ((docs * 1000) / total) : 0 in
  let whole = bp / 10 in let frac = bp - (whole * 10) in
  sys_write(fd, " doc_cov=", 9) + ga_write_u64(fd, whole, sc) +
  sys_write(fd, ".", 1) + ga_write_u64(fd, frac, sc) +
  sys_write(fd, "%", 1);

/// Print "GS_ATLAS_SYNC=OK ..." line from 10 u64 counters at vals.
effect(mmap, fs_rw) fn ga_print_sync_vals(vals:int, sc:int) -> int =
  sys_write(1, "GS_ATLAS_SYNC=OK gs_files=", 26) + ga_write_u64(1, buf_u64(vals, 0), sc) +
  sys_write(1, " std=", 5) + ga_write_u64(1, buf_u64(vals, 8), sc) +
  sys_write(1, " parts=", 7) + ga_write_u64(1, buf_u64(vals, 16), sc) +
  sys_write(1, " foreign=", 9) + ga_write_u64(1, buf_u64(vals, 24), sc) +
  sys_write(1, " symbols=", 9) + ga_write_u64(1, buf_u64(vals, 32), sc) +
  sys_write(1, " docs=", 6) + ga_write_u64(1, buf_u64(vals, 40), sc) +
  ga_write_doc_cov(1, buf_u64(vals, 40), buf_u64(vals, 32), sc) +
  sys_write(1, " debt_tags=", 11) + ga_write_u64(1, buf_u64(vals, 48), sc) +
  sys_write(1, " callers=", 9) + ga_write_u64(1, buf_u64(vals, 56), sc) +
  sys_write(1, " unused=", 8) + ga_write_u64(1, buf_u64(vals, 64), sc) +
  sys_write(1, " dangling=", 10) + ga_write_u64(1, buf_u64(vals, 72), sc) +
  sys_write(1, "\n", 1);

/// Try loading and matching .gs-cache/gs-atlas-sync.fp (v2, 128B: tree fp + binary self fp).
/// On hit, prints cached summary line and returns 1.
effect(mmap, fs_ro, fs_rw) fn ga_fp_try_hit(mem:int, pcnt:int) -> int =
  ga_fp_outputs_ok(mem) == 0 ? 0 : (
    let st = mem + 47700000 in let rbuf = mem + 4770512 in
    let sc = mem + 1052672 + 16384 in let fd = sys_openat(0 - 100, ga_fp_cache_path(mem + 4770256), 131072, 0) in
    fd < 0 ? 0 : (
      let n = sys_read(fd, rbuf, 160) in let cl = sys_close(fd) in
      let ok = (n == 128 && buf_u64(rbuf, 0) == 5139525221647025714 &&
                buf_u64(rbuf, 8) == pcnt &&
                buf_u64(rbuf, 16) == buf_u64(st, 384) &&
                buf_u64(rbuf, 24) == buf_u64(st, 392) &&
                buf_u64(rbuf, 112) == buf_u64(st, 416) &&
                buf_u64(rbuf, 120) == buf_u64(st, 424)) ? 1 : 0 in
      ok == 1 ? (let w = ga_print_sync_vals(rbuf + 32, sc) in 1 + ((cl + w) & 0)) : (0 + (cl & 0))
    )
  );

/// Save snapshot fingerprint (v2 tree fp + binary self fp) and 10 u64 counters into .gs-cache/gs-atlas-sync.fp (128B).
effect(mmap, fs_ro, fs_rw, fsync, close, rename, unlinkat) fn ga_fp_save(mem:int, pcnt:int, wctx:int, fctx:int, uctx:int, dang:int) -> int =
  let st = mem + 47700000 in let rbuf = mem + 4770512 in
  let u0 = ga_put64(rbuf, 0, 5139525221647025714) + ga_put64(rbuf, 8, pcnt) +
           ga_put64(rbuf, 16, buf_u64(st, 384)) + ga_put64(rbuf, 24, buf_u64(st, 392)) in
  let u1 = ga_put64(rbuf, 32, buf_u64(wctx, 16)) + ga_put64(rbuf, 40, buf_u64(wctx, 24)) +
           ga_put64(rbuf, 48, buf_u64(wctx, 32)) + ga_put64(rbuf, 56, buf_u64(wctx, 40)) +
           ga_put64(rbuf, 64, buf_u64(wctx, 48)) in
  let u2 = ga_put64(rbuf, 72, buf_u64(wctx, 56)) + ga_put64(rbuf, 80, buf_u64(wctx, 64)) +
           ga_put64(rbuf, 88, buf_u64(fctx, 432)) + ga_put64(rbuf, 96, buf_u64(uctx, 280)) +
           ga_put64(rbuf, 104, dang) in
  let u3 = ga_put64(rbuf, 112, buf_u64(st, 416)) + ga_put64(rbuf, 120, buf_u64(st, 424)) in
  let fp_p = ga_fp_cache_path(mem + 4770256) in
  let fp_tmp = ga_tmp_path(mem + 47710448, fp_p, mem + 1052672 + 16384) in
  let umk = buf_set_byte(fp_p, 9, 0) + sys_mkdirat(0 - 100, fp_p, 493) + buf_set_byte(fp_p, 9, 47) in
  let fd = sys_openat(0 - 100, fp_tmp + (umk & 0), 131649, 420) in
  fd < 0 ? (0 + ((u0 + u1 + u2 + u3) & 0)) : (
    let w = sys_write(fd, rbuf, 128) in
    let _cm = ga_atomic_commit_fd(fd, fp_tmp, fp_p, w == 128 ? 1 : 0) in
    (u0 + u1 + u2 + u3 + _cm) & 0
  );

/// Execute full live self-syncing scan and regenerate all Living Atlas artifacts.

// --- Transitive mmap effect refinement (distinguishes OS mmap syscalls from buf_* ops) ---
/// Returns 1 if slice p[0..nlen] names an OS mmap-family syscall.
effect(mmap) fn ga_is_mmap_sys_call(p:int, nlen:int) -> int =
  nlen < 8 ? 0 : (
    let w0 = buf_u64(p, 0) in
    w0 == 8097873921509128563 ? 1 : (
      (nlen == 10 && w0 == 7885369110185605491 && (buf_u64(p, 8) & 65535) == 28769) ? 1 : (
        (nlen == 10 && w0 == 7882832536860326259 && (buf_u64(p, 8) & 65535) == 28769) ? 1 : (
          (nlen == 12 && w0 == 8030604700610165107 && (buf_u64(p, 8) & 4294967295) == 1952671092) ? 1 : (
            (nlen == 12 && w0 == 6875989896624044403 && (buf_u64(p, 8) & 4294967295) == 1885433197) ? 1 : 0
          )
        )
      )
    )
  );

/// Clears one slot in the 65536-slot mmap function hash set.
effect(mmap) fn ga_mht_clear_step(acc:int, i:int, ht:int) -> int =
  acc + (ga_put64(ht, i * 8, 0) & 0);

/// Linear-probe insert of non-zero hash st[8] into 65536-slot hash set st[0].
effect(mmap) fn ga_mht_ins_step(done:int, k:int, st:int) -> int =
  done != 0 ? 1 : (
    let ht = buf_u64(st, 0) in let h = buf_u64(st, 8) in
    let idx = (h + k) & 65535 in let cur = buf_u64(ht, idx * 8) in
    cur == h ? 1 : (
      cur == 0 ? (
        let u0 = ga_put64(ht, idx * 8, h) in
        let u1 = ga_put64(st, 16, buf_u64(st, 16) + 1) in
        1 + ((u0 + u1) & 0)
      ) : 0
    )
  );

/// Inserts non-zero hash h into hash set ht; increments st[16] if newly added.
effect(mmap) fn ga_mht_ins(ht:int, h:int, st:int) -> int =
  h == 0 ? 0 : (
    let s0 = h & 65535 in let c0 = buf_u64(ht, s0 * 8) in
    c0 == h ? 0 : (
      c0 == 0 ? (ga_put64(ht, s0 * 8, h) + ga_put64(st, 16, buf_u64(st, 16) + 1)) & 0 : (
        let u0 = ga_put64(st, 8, h) in
        iterate(ga_mht_ins_step, 128, 0, st + (u0 & 0)) & 0
      )
    )
  );

/// Linear-probe lookup of hash st[8] in 65536-slot hash set st[0]; returns 1 hit, 2 miss, 0 continue.
effect(mmap) fn ga_mht_has_step(res:int, k:int, st:int) -> int =
  res != 0 ? res : (
    let ht = buf_u64(st, 0) in let h = buf_u64(st, 8) in
    let cur = buf_u64(ht, ((h + k) & 65535) * 8) in
    cur == h ? 1 : (cur == 0 ? 2 : 0)
  );

/// Returns 1 if non-zero hash h is present in 65536-slot hash set ht.
effect(mmap) fn ga_mht_has(ht:int, h:int, st:int) -> int =
  h == 0 ? 0 : (
    let c0 = buf_u64(ht, (h & 65535) * 8) in
    c0 == h ? 1 : (
      c0 == 0 ? 0 : (
        let u0 = ga_put64(st, 8, h) in
        iterate(ga_mht_has_step, 128, 0, st + (u0 & 0)) == 1 ? 1 : 0
      )
    )
  );

/// One record step over raw_call_buf seeding (pass_mode=0) or propagating (pass_mode=1) mmap taint.
effect(mmap) fn ga_mmap_raw_step(st:int, i:int, raw_buf:int) -> int =
  let pos = buf_u64(st, 40) in let b0 = ga_ub(raw_buf, pos) in
  b0 == 255 ? (
    let cflen = (buf_u64(raw_buf, pos) >> 56) & 255 in
    let ch = ga_hash_slice(raw_buf + pos + 8, cflen) in
    let u0 = ga_put64(st, 32, ch) + ga_put64(st, 40, pos + 8 + cflen) in
    st + (u0 & 0)
  ) : (
    let ht = buf_u64(st, 0) in let caller_h = buf_u64(st, 32) in
    let pmode = buf_u64(st, 56) in let cptr = raw_buf + pos + 1 in
    let ui = (caller_h != 0) ? (
      pmode == 0 ? (ga_is_mmap_sys_call(cptr, b0) == 1 ? ga_mht_ins(ht, caller_h, st) : 0) : (
        ga_mht_has(ht, caller_h, st) == 1 ? 0 : (
          let eh = ga_hash_slice(cptr, b0) in
          ga_mht_has(ht, eh, st) == 1 ? ga_mht_ins(ht, caller_h, st) : 0
        )
      )
    ) : 0 in
    let u1 = ga_put64(st, 40, pos + 1 + b0) in
    st + ((ui + u1) & 0)
  );

/// One fixed-point propagation pass over raw_call_buf; exits early when changed==0.
effect(mmap) fn ga_mmap_prop_step(st:int, i:int, raw_rec_cnt:int) -> int =
  buf_u64(st, 16) == 0 ? st : (
    let u0 = ga_put64(st, 16, 0) + ga_put64(st, 32, 0) + ga_put64(st, 40, 0) + ga_put64(st, 56, 1) in
    iterate(ga_mmap_raw_step, raw_rec_cnt, st + (u0 & 0), buf_u64(st, 48))
  );

/// Finds exact comma-delimited token "mmap" inside buf[s..e); returns offset or -1.
effect(mmap) fn ga_find_mmap_tok_step(res:int, idx:int, st:int) -> int =
  res >= 0 ? res : (
    let s = buf_u64(st, 16) in let o = s + idx in
    let p = buf_u64(st, 0) + o in let e = buf_u64(st, 8) in
    o + 4 > e ? (0 - 1) : (
      (buf_u64(p, 0) & 4294967295) != 1885433197 ? (0 - 1) : (
        let lok = (o == s || ga_ub(buf_u64(st, 0), o - 1) == 32 || ga_ub(buf_u64(st, 0), o - 1) == 44) ? 1 : 0 in
        let rok = (o + 4 == e || ga_ub(buf_u64(st, 0), o + 4) == 32 || ga_ub(buf_u64(st, 0), o + 4) == 44) ? 1 : 0 in
        (lok == 1 && rok == 1) ? o : (0 - 1)
      )
    )
  );

/// Finds exact token "mmap" in sym_buf[eff_s..eff_e); returns offset or -1.
effect(mmap) fn ga_find_mmap_tok(sym_buf:int, eff_s:int, eff_e:int, st:int) -> int =
  eff_e - eff_s < 4 ? (0 - 1) : (
    let u0 = ga_put64(st, 0, sym_buf) + ga_put64(st, 8, eff_e) + ga_put64(st, 16, eff_s) in
    let span = eff_e - eff_s - 3 in
    iterate(ga_find_mmap_tok_step, span, (0 - 1) + (u0 & 0), st)
  );

/// Compacts sym_buf in-place: downgrades non-transitive mmap effect tokens to buf.
effect(mmap) fn ga_rewrite_sym_step(st:int, i:int, sym_buf:int) -> int =
  let ls = buf_u64(st, 48) in let wp = buf_u64(st, 24) in
  let c = ga_ub(sym_buf, i) in
  c != 10 ? st : (
    let le = i in let llen = le - ls + 1 in
    let sc = buf_u64(st, 56) in let msc = sc + 32 in let hst = buf_u64(st, 32) in
    let t1 = ga_find_ch(sym_buf, ls, le, 9, sc) in
    let t2 = t1 >= 0 ? ga_find_ch(sym_buf, t1 + 1, le, 9, sc) : (0 - 1) in
    let t3 = t2 >= 0 ? ga_find_ch(sym_buf, t2 + 1, le, 9, sc) : (0 - 1) in
    let t4 = t3 >= 0 ? ga_find_ch(sym_buf, t3 + 1, le, 9, sc) : (0 - 1) in
    let mtok = (t4 > t3 + 1) ? ga_find_mmap_tok(sym_buf, t3 + 1, t4, msc) : (0 - 1) in
    let keep = mtok < 0 ? 1 : ga_mht_has(buf_u64(hst, 0), ga_hash_slice(sym_buf + t1 + 1, t2 - t1 - 1), hst) in
    let nwp = keep == 1 ? (
      let ucp = wp != ls ? ga_memcpy(sym_buf + wp, sym_buf + ls, llen) : 0 in
      wp + llen + (ucp & 0)
    ) : (
      let pre_n = mtok - ls in let post_n = le - (mtok + 4) + 1 in
      let u1 = pre_n > 0 ? ga_memcpy(sym_buf + wp, sym_buf + ls, pre_n) : 0 in
      let u2 = ga_sb(sym_buf, wp + pre_n, 98) + ga_sb(sym_buf, wp + pre_n + 1, 117) + ga_sb(sym_buf, wp + pre_n + 2, 102) in
      let u3 = ga_memcpy(sym_buf + wp + pre_n + 3, sym_buf + mtok + 4, post_n) in
      wp + pre_n + 3 + post_n + ((u1 + u2 + u3) & 0)
    ) in
    let u0 = ga_put64(st, 24, nwp) + ga_put64(st, 48, le + 1) in
    st + (u0 & 0)
  );

/// Refines effect(mmap) in sym_buf using transitive raw_call_buf analysis; updates wctx[80].
effect(mmap) fn ga_refine_mmap_effects(mem:int, wctx:int) -> int =
  let slen = buf_u64(wctx, 80) in let raw_rec_cnt = buf_u64(wctx, 616) in
  (slen <= 0 || raw_rec_cnt <= 0) ? 0 : (
    let ht = mem + 48234496 in let hst = mem + 48758784 in
    let rst = mem + 48758848 in let sc = mem + 48758912 in
    let sym_buf = mem + 201326592 in let raw_buf = mem + 50331648 in
    let ucl = iterate(ga_mht_clear_step, 65536, 0, ht) in
    let u0 = ga_put64(hst, 0, ht) + ga_put64(hst, 8, 0) + ga_put64(hst, 16, 0) + ga_put64(hst, 24, 0) in
    let u1 = ga_put64(hst, 32, 0) + ga_put64(hst, 40, 0) + ga_put64(hst, 48, raw_buf) + ga_put64(hst, 56, 0) in
    let s1 = iterate(ga_mmap_raw_step, raw_rec_cnt, hst + ((ucl + u0 + u1) & 0), raw_buf) in
    let s2 = iterate(ga_mmap_prop_step, 12, s1, raw_rec_cnt) in
    let r0 = ga_put64(rst, 24, 0) + ga_put64(rst, 32, s2) + ga_put64(rst, 48, 0) + ga_put64(rst, 56, sc) in
    let r1 = iterate(ga_rewrite_sym_step, slen, rst + (r0 & 0), sym_buf) in
    ga_put64(wctx, 80, buf_u64(r1, 24)) & 0
  );

/// is_gc=0: normal sync (updates atlas-unused.tsv without deleting). is_gc=1: --gc-unused mode.
effect(mmap, fs_ro, fs_rw, net_tcp, read, write, close, clock_gettime, fsync, rename, unlinkat, proc, exit_group) fn ga_do_sync_mode(mem:int, is_gc:int) -> int =
  ga_cwd_has_git(mem + 2048) == 0 ? (
    let w = (let _edc_m19 = "E_ATLAS_NOT_REPO\n  WHAT: Current directory has no .git repository.\n  WHY:  gs-atlas sync never creates evolution/ outside a git repo (CWD=/ guard).\n  FIX:  cd to the repo root (e.g. $GS_REPO_ROOT) before running gs-atlas sync.\n" in sys_write(2, _edc_m19, 227)) in
    1 + (w & 0)
  ) : (
  let force_full = is_gc == 0 ? ga_has_full_flag(cli_argc()) : 1 in let no_reload = ga_has_no_reload_flag(cli_argc()) in
  let ctx = mem in let sc = mem + 1052672 + 16384 in
  let dbuf = mem + 1118208 in let sym_buf = mem + 201326592 in
  let dt_buf = mem + 3543040 in let rm_buf = mem + 188743680 in
  let now_ts = ga_now_epoch(mem) in let i0 = ga_put64(ctx, 0, 0) + ga_put64(ctx, 8, 1) + ga_put64(ctx, 16, 0) + ga_put64(ctx, 24, 0) in
  let i1 = ga_put64(ctx, 32, 0) + ga_put64(ctx, 40, 0) + ga_put64(ctx, 48, 0) + ga_put64(ctx, 56, 0) in
  let i2 = ga_put64(ctx, 64, 0) + ga_put64(ctx, 72, 0) + ga_put64(ctx, 80, 0) + ga_put64(ctx, 88, 0) in
  let i3 = ga_put64(ctx, 112, 0) + ga_put64(ctx, 120, 0) + ga_put64(ctx, 128, 0) + ga_put64(ctx, 144, mem) in
  let i4 = ga_put64(ctx, 448, 0) + ga_put64(ctx, 456, 0) + ga_put64(ctx, 464, 0) + ga_put64(ctx, 472, 0) in
  let i5 = ga_put64(ctx, 400, 0) + ga_put64(ctx, 408, 0) + ga_put64(ctx, 424, 0) + ga_put64(ctx, 432, 0) in
  let i7 = ga_put64(ctx, 264, 0) + ga_put64(ctx, 272, 0 - 1) + ga_put64(ctx, 280, 0) + ga_put64(ctx, 288, now_ts) in
  let i8 = ga_put64(ctx, 296, 0) + ga_put64(ctx, 304, 0) + ga_put64(ctx, 328, 0) + ga_put64(ctx, 336, 0) in
  let i9 = ga_put64(ctx, 344, 0) + ga_put64(ctx, 352, 0) + ga_put64(ctx, 360, 0) + ga_put64(ctx, 488, 0) + ga_put64(ctx, 584, 0) + ga_put64(ctx, 600, 0 - 1) + ga_put64(ctx, 608, 0 - 1) + ga_put64(ctx, 616, 0) + ga_put64(ctx, 624, 0) + ga_put64(ctx, 632, 0) + ga_put64(ctx, 640, 0) + (is_gc == 0 ? ga_put64(ctx, 312, 0) : 0) in
  let ilut = iterate(ga_init_id_lut_step, 256, mem + 1052672 + 8192, 0) in let i6 = (i4 + i5 + i7 + i8 + i9 + ilut) & 0 in let iq = buf_set_byte(mem + 4096, 0, 46) + buf_set_byte(mem + 4096, 1, 0) in
  let wctx0 = iterate(ga_walk_step, 4096, ctx + ((i0 + i1 + i2 + i3 + i6 + iq) & 0), dbuf) in let pcnt = buf_u64(wctx0, 488) in
  let ord = mem + 195166208 in let wctx1 = pcnt > 1 ? ga_msort_all(wctx0, ord, mem + 195198976, pcnt) : wctx0 in
  let fp_ok = is_gc == 0 ? ga_fp_compute(mem, ord, pcnt, 0) : 0 in
  let fp_hit = (force_full == 0 && fp_ok == 1) ? ga_fp_try_hit(mem, pcnt) : 0 in
  fp_hit == 1 ? 0 : (
    let wctx2 = pcnt > 0 ? iterate(ga_register_sorted_step, pcnt, wctx1, ord) : wctx1 in
    let ugc0 = ga_gc_init(wctx2) in
    let wctx = pcnt > 0 ? iterate(ga_scan_sorted_step, pcnt, wctx2 + (ugc0 & 0), ord) : (wctx2 + (ugc0 & 0)) in let ugc1 = ga_gc_save(wctx) in let p = mem + 2048 in
    let umk = sys_mkdirat(0 - 100, ga_path_evo_dir(p), 493) in let rchk = ga_fd_exists(sys_openat(0 - 100, ga_path_kind(p, 1), 131072, 0)) in
    let urinit = rchk == 1 ? (
      let rfd0 = sys_openat(0 - 100, ga_path_kind(p, 1), 131649, 420) in
      rfd0 < 0 ? 1 : (let rw = sys_write(rfd0, "# id\tstatus\ttarget_path\tgate\tgoal\tmetric_target\n", 48) in let rc0 = sys_close(rfd0) in (rw + rc0) & 0)
    ) : 0 in
    let rfd = sys_openat(0 - 100, ga_path_kind(p, 1), 131072, 0) in let rn = rfd >= 0 ? sys_read(rfd, rm_buf, 4194304) : 0 in
    let rcl = rfd >= 0 ? sys_close(rfd) : 0 in let rst = mem + 1536 in
    let rtbuf = mem + 768 in let ru0 = ga_put64(rst, 0, rn) + ga_put64(rst, 8, 0) + ga_put64(rst, 16, 0) + ga_put64(rst, 24, 0) in
    let ru1 = ga_put64(rst, 32, 0) + ga_put64(rst, 40, 1) + ga_put64(rst, 48, rtbuf) + ga_put64(rst, 56, 0) in
    let ru2 = ga_put64(rst, 64, 0) + ga_put64(rst, 72, 0) + ga_put64(rst, 80, 0) + ga_put64(rst, 88, 0) + ga_put64(rst, 96, 0) + ga_put64(rst, 104, 0) in
    let rres = rn > 0 ? iterate(ga_check_step, rn, rst + ((ru0 + ru1 + ru2) & 0), rm_buf) : rst in let dang = buf_u64(rres, 32) in
    let rdone = buf_u64(rres, 56) in let ropen = buf_u64(rres, 64) in
    let rip = buf_u64(rres, 80) in let rrev = buf_u64(rres, 88) in
    let rblk = buf_u64(rres, 96) in let rv10 = buf_u64(rres, 104) in
    let urs = ga_put64(wctx, 688, rip) + ga_put64(wctx, 696, rrev) + ga_put64(wctx, 704, rblk) + ga_put64(wctx, 712, rv10) in
    let uref = ga_refine_mmap_effects(mem, wctx) in
    let sfd = sys_openat(0 - 100, ga_path_tmp_kind(mem, 4), 131649, 420) in
    let ws = sfd < 0 ? 1 : (
      let wh = sys_write(sfd, "# location\tfunction\tsignature\teffect\tdoc\n", 41) in let sl = buf_u64(wctx, 80) in
      let wb = sl > 0 ? sys_write(sfd, sym_buf, sl) : 0 in let sfin = ga_stage_finish(sfd) in
      (wh != 41 || (sl > 0 && wb != sl) || sfin != 0) ? 1 : 0
    ) in
    let gcs_p2 = mem + 133169152 in
    let cc_hit = (((buf_u64(gcs_p2, 320) == 1 && buf_u64(gcs_p2, 16) == 0) || buf_u64(gcs_p2, 360) == 1) && buf_u64(gcs_p2, 40) == 0 && buf_u64(wctx, 584) == 0) ? 1 : 0 in
    let raw_len = buf_u64(wctx, 472) in let raw_rec_cnt = buf_u64(wctx, 616) in
    let ur = ga_put64(wctx, 416, raw_len) + ga_put64(wctx, 400, 0) + ga_put64(wctx, 424, 0) in
    let fctx = cc_hit == 1 ? (
      let ua = iterate(ga_cc_apply_refs_step, buf_u64(gcs_p2, 8), wctx + (ur & 0), mem + 133505024) in
      let ub = ga_put64(wctx, 448, buf_u64(gcs_p2, 328)) + ga_put64(wctx, 432, buf_u64(gcs_p2, 336)) in
      let us = buf_u64(gcs_p2, 16) == 1 ? ga_cc_save(ua + (ub & 0), buf_u64(gcs_p2, 328), buf_u64(gcs_p2, 336)) : 0 in
      ua + ((ub + us) & 0)
    ) : (
      let fc = raw_rec_cnt > 0 ? iterate(ga_filter_bin_step, raw_rec_cnt, wctx + (ur & 0), mem + 50331648) : (wctx + (ur & 0)) in
      let us = ga_cc_save(fc, buf_u64(fc, 448), buf_u64(fc, 432)) in
      fc + (us & 0)
    ) in
    let cfd = sys_openat(0 - 100, ga_path_tmp_kind(mem, 5), 131649, 420) in
    let wc = cfd < 0 ? 1 : (
      let whc = sys_write(cfd, "# callee\tcaller_loc\tcaller_fn\n", 30) in let cl = buf_u64(fctx, 448) in
      let wbc = cl > 0 ? sys_write(cfd, mem + 83886080, cl) : 0 in let cfin = ga_stage_finish(cfd) in
      (whc != 30 || (cl > 0 && wbc != cl) || cfin != 0) ? 1 : 0
    ) in
    let usref = ga_scan_all_ref_files(fctx, rm_buf, rn) in let pufd = sys_openat(0 - 100, ga_path_kind(p, 6), 131072, 0) in
    let pulen = pufd >= 0 ? sys_read(pufd, mem + 43735552, 524000) : 0 in let pucl = pufd >= 0 ? sys_close(pufd) : 0 in
    let pulen_ok = pulen > 0 ? pulen : 0 in
    let upul = ga_put64(fctx, 296, pulen_ok) + ga_put64(fctx, 304, 0) + ga_build_prev_ht(fctx, pulen_ok) in
    let uctx = iterate(ga_unused_file_step, buf_u64(fctx, 264), fctx + ((usref + pucl + upul) & 0), mem + 44259840) in
    let wu = ga_write_unused_tsv(mem, p, uctx) in let wsum = ga_emit_summary(uctx, rdone, ropen, dang, sc) in
    let wdebt = ga_emit_debt(wctx, dang, dt_buf, sc) in let wboot = ga_emit_boot(uctx + (urs & 0), rdone, ropen, dang, rm_buf, rn) in
    let wout = ga_print_sync_or_gc(is_gc, wctx, fctx, uctx, dang, sc) in let ovf = buf_u64(uctx, 584) in
    let uov_msg = ovf != 0 ? (
      sys_write(2, "ERR GS_ATLAS_OVERFLOW mask=", 27) + ga_write_u64(2, ovf, sc) + (let _edc_f20 = "\n  WHAT: One or more gs-atlas sync arena buffers overflowed.\n  WHY:  fail-closed overflow guard prevents silently truncated atlas indexes.\n  FIX:  Check mask bits or expand the corresponding arena buffer in gs_atlas.gs.\n" in sys_write(2, _edc_f20, 220))
    ) : 0 in
    let cguard = ga_check_callers_guard(wctx, fctx, sc) in
    let stage_err = ws + wc + wu + wsum + wdebt + wboot + (ovf != 0 ? 1 : 0) + cguard in
    let sw_ok = stage_err == 0 ? 1 : 0 in
    let r4 = ga_commit_or_abort(sw_ok, mem + 47710000 + (4 * 64), ga_path_kind(p, 4)) in
    let r5 = ga_commit_or_abort(sw_ok, mem + 47710000 + (5 * 64), ga_path_kind(p, 5)) in
    let r6 = ga_commit_or_abort(sw_ok, mem + 47710000 + (6 * 64), ga_path_kind(p, 6)) in
    let r3 = ga_commit_or_abort(sw_ok, mem + 47710000 + (3 * 64), ga_path_kind(p, 3)) in
    let r2 = ga_commit_or_abort(sw_ok, mem + 47710000 + (2 * 64), ga_path_kind(p, 2)) in
    let r0 = ga_commit_or_abort(sw_ok, mem + 47710000 + (0 * 64), ga_path_kind(p, 0)) in
    let err = stage_err + r4 + r5 + r6 + r3 + r2 + r0 + (dang > 0 ? 1 : 0) in
    let ufp = (is_gc == 0 && err == 0 && fp_ok == 1) ? ga_fp_save(mem, pcnt, wctx, fctx, uctx, dang) : 0 in
    let nr = no_reload == 1 ? 0 : ga_notify_gsd_reload(mem) in
    (err > 0 ? 1 : 0) + ((umk + urinit + rcl + wout + uov_msg + ufp + nr) & 0)
  )
  );

/// Fail-closed guard against empty or collapsed call graphs on non-trivial repos (symbols>=1000 && callers<1000).
effect(mmap, fs_rw) fn ga_check_callers_guard(wctx:int, fctx:int, sc:int) -> int =
  let syms = buf_u64(wctx, 48) in let callers = buf_u64(fctx, 432) in
  (syms >= 1000 && callers < 1000) ? (
    let m = sys_write(2, "ERR GS_ATLAS_EMPTY_CALLERS WHAT: callers=", 41) + ga_write_u64(2, callers, sc) +
            (let _edc_f21 = " with symbols=" in sys_write(2, _edc_f21, 14)) + ga_write_u64(2, syms, sc) +
            (let _edc_f22 = " | WHY: non-trivial GS repo (>=1000 symbols) must emit >=1000 call edges (Invariant #3/#4, guards rst/raw_rec_cnt overlap) | FIX: inspect ga_do_sync_mode ctx offsets and re-run gs-atlas sync --full\n" in sys_write(2, _edc_f22, 198)) in
    1 + (m & 0)
  ) : 0;

/// Stage evolution/atlas-unused.tsv.tmp from gc_out_buf.
effect(mmap, fs_ro, fs_rw, fsync, close) fn ga_write_unused_tsv(mem:int, p:int, uctx:int) -> int =
  let ufd = sys_openat(0 - 100, ga_path_tmp_kind(mem, 6), 131649, 420) in
  ufd < 0 ? 1 : (
    let whu = sys_write(ufd, "# path\tfirst_seen_unused_ts\trefs\tprotected\treason\n", 50) in let ul = buf_u64(uctx, 304) in
    let wbu = ul > 0 ? sys_write(ufd, mem + 44259840, ul) : 0 in
    let fin = ga_stage_finish(ufd) in
    (whu != 50 || (ul > 0 && wbu != ul) || fin != 0) ? 1 : 0
  );

/// Print final summary line for sync or --gc-unused.
effect(mmap, fs_rw) fn ga_print_sync_or_gc(is_gc:int, wctx:int, fctx:int, uctx:int, dang:int, sc:int) -> int =
  is_gc == 1 ? (
    let gm = buf_u64(uctx, 312) in
    sys_write(1, "GS_ATLAS_GC mode=", 17) +
    (gm == 2 ? sys_write(1, "apply", 5) : sys_write(1, "dry-run", 7)) +
    sys_write(1, " grace_hours=", 13) + ga_write_u64(1, buf_u64(uctx, 320) / 3600, sc) +
    sys_write(1, " unused=", 8) + ga_write_u64(1, buf_u64(uctx, 280), sc) +
    sys_write(1, " quarantined=", 13) + ga_write_u64(1, buf_u64(uctx, 352), sc) +
    sys_write(1, " eligible=", 10) + ga_write_u64(1, buf_u64(uctx, 336), sc) +
    sys_write(1, " protected=", 11) + ga_write_u64(1, buf_u64(uctx, 344), sc) +
    sys_write(1, " deleted=", 9) + ga_write_u64(1, buf_u64(uctx, 328), sc) +
    sys_write(1, " blocked_dirty=", 15) + ga_write_u64(1, buf_u64(uctx, 360), sc) +
    sys_write(1, "\n", 1)
  ) : (
    sys_write(1, "GS_ATLAS_SYNC=OK gs_files=", 26) + ga_write_u64(1, buf_u64(wctx, 16), sc) +
    sys_write(1, " std=", 5) + ga_write_u64(1, buf_u64(wctx, 24), sc) +
    sys_write(1, " parts=", 7) + ga_write_u64(1, buf_u64(wctx, 32), sc) +
    sys_write(1, " foreign=", 9) + ga_write_u64(1, buf_u64(wctx, 40), sc) +
    sys_write(1, " symbols=", 9) + ga_write_u64(1, buf_u64(wctx, 48), sc) +
    sys_write(1, " docs=", 6) + ga_write_u64(1, buf_u64(wctx, 56), sc) +
    ga_write_doc_cov(1, buf_u64(wctx, 56), buf_u64(wctx, 48), sc) +
    sys_write(1, " debt_tags=", 11) + ga_write_u64(1, buf_u64(wctx, 64), sc) +
    sys_write(1, " callers=", 9) + ga_write_u64(1, buf_u64(fctx, 432), sc) +
    sys_write(1, " unused=", 8) + ga_write_u64(1, buf_u64(uctx, 280), sc) +
    sys_write(1, " dangling=", 10) + ga_write_u64(1, dang, sc) +
    sys_write(1, "\n", 1)
  );

/// Open and connect an AF_UNIX stream socket (0=/run/gsd/gsd.sock, 1=/run/gsd/gsd-ipc.sock); returns fd or -1.
effect(mmap, net_tcp, close) fn ga_ipc_connect(mem:int, is_ipc:int) -> int =
  let sa = mem + 2560 in let u0 = buf_set_byte(sa, 0, 1) + buf_set_byte(sa, 1, 0) in
  let p = sa + 2 in
  let u1 = buf_set_u64(p, 0, 7238242479528833583) + buf_set_u64(p, 8, 1685284655) in
  let u2 = is_ipc == 0 ? buf_set_u64(p, 12, 461229749038) : (buf_set_u64(p, 12, 7165072175243749677) + buf_set_u64(p, 20, 107)) in
  let alen = is_ipc == 0 ? 20 : 24 in let fd = sys_socket(1, 1, 0) in
  fd < 0 ? ((0 - 1) + ((u0 + u1 + u2) & 0)) : (
    let rc = sys_connect(fd, sa + ((u0 + u1 + u2) & 0), alen) in
    rc == 0 ? fd : (let cl = sys_close(fd) in (0 - 1) + (cl & 0))
  );

/// Try hot-reload notification on one AF_UNIX path (0=/run/gsd/gsd.sock, 1=/run/gsd/gsd-ipc.sock).
effect(mmap, net_tcp, read, write, close) fn ga_try_reload_sock(mem:int, is_ipc:int) -> int =
  let fd = ga_ipc_connect(mem, is_ipc) in
  fd < 0 ? 0 : (
    let w = sys_write(fd, "ATLAS_RELOAD\n", 13) in
    let r = w > 0 ? sys_read(fd, mem + 2816, 128) : 0 in
    let ok = (w > 0 && r >= 2 && (buf_byte(mem + 2816, 0) & 255) != 69) ? 1 : 0 in
    let cl = sys_close(fd) in
    ok + (cl & 0)
  );

/// Best-effort hot-reload notification: primary /run/gsd/gsd-ipc.sock, fallback /run/gsd/gsd.sock.
effect(mmap, net_tcp, read, write, close) fn ga_notify_gsd_reload(mem:int) -> int =
  let ok0 = ga_try_reload_sock(mem, 1) in let ok1 = ok0 == 1 ? 1 : ga_try_reload_sock(mem, 0) in
  ok1 & 0;


/// Exact null-terminated match for "--check-orphan" (14 bytes + NUL).
effect(mmap) fn ga_og_is_check_orphan(p:int) -> int =
  (buf_u64(p, 0) == 3272818841408974125 && (buf_u64(p, 8) & 72057594037927935) == 121364643082863) ? 1 : 0;

/// Iterative read step: st+0=buf, st+8=off, st+16=cap, st+24=done.
effect(mmap, fs_ro, fs_rw, read) fn ga_og_read_step(st:int, i:int, fd:int) -> int =
  let done = buf_u64(st, 24) in
  done == 1 ? st : (
    let buf = buf_u64(st, 0) in let off = buf_u64(st, 8) in let cap = buf_u64(st, 16) in
    off >= cap ? (let u = ga_put64(st, 24, 1) in st + (u & 0)) : (
      let n = sys_read(fd, buf + off, cap - off) in
      n <= 0 ? (let u = ga_put64(st, 24, 1) in st + (u & 0)) :
      (let u = ga_put64(st, 8, off + n) in st + (u & 0))
    )
  );

/// Read fd into buf up to cap bytes (up to 64 chunks) and close fd.
effect(mmap, fs_ro, fs_rw, read, close) fn ga_og_read_all(fd:int, buf:int, cap:int, st:int) -> int =
  let u0 = ga_put64(st, 0, buf) in let u1 = ga_put64(st, 8, 0) in
  let u2 = ga_put64(st, 16, cap) in let u3 = ga_put64(st, 24, 0) in
  let r = iterate(ga_og_read_step, 64, st + ((u0 + u1 + u2 + u3) & 0), fd) in
  let cl = sys_close(fd) in buf_u64(r, 8) + (cl & 0);

/// Exact match step: st+0=pos, st+8=pat, st+16=ok.
effect(mmap) fn ga_og_match_step(st:int, i:int, buf:int) -> int =
  buf_u64(st, 16) == 0 ? st : (
    let pos = buf_u64(st, 0) in let pat = buf_u64(st, 8) in
    buf_byte(buf, pos + i) != buf_byte(pat, i) ?
      (let u = ga_put64(st, 16, 0) in st + (u & 0)) : st
  );

/// Check exact byte slice match buf[pos..pos+plen) == pat[0..plen). Caller ensures bounds.
effect(mmap) fn ga_og_match_at(buf:int, pos:int, pat:int, plen:int, st:int) -> int =
  plen <= 0 ? 0 : (
    let u0 = ga_put64(st, 0, pos) in let u1 = ga_put64(st, 8, pat) in let u2 = ga_put64(st, 16, 1) in
    let r = iterate(ga_og_match_step, plen, st + ((u0 + u1 + u2) & 0), buf) in
    buf_u64(r, 16)
  );

/// Substring search step: st+0=found(-1), st+8=pat, st+16=plen, st+24=p0.
effect(mmap) fn ga_og_find_step(st:int, i:int, buf:int) -> int =
  buf_u64(st, 0) >= 0 ? st : (
    buf_byte(buf, i) != buf_u64(st, 24) ? st : (
      let pat = buf_u64(st, 8) in let plen = buf_u64(st, 16) in
      ga_og_match_at(buf, i, pat, plen, st + 64) == 1 ?
        (let u = ga_put64(st, 0, i) in st + (u & 0)) : st
    )
  );

/// Return first index where pat[0..plen) occurs in buf[0..blen), or -1.
effect(mmap) fn ga_og_find(buf:int, blen:int, pat:int, plen:int, st:int) -> int =
  (plen <= 0 || plen > blen) ? (0 - 1) : (
    let span = blen - plen + 1 in
    let u0 = ga_put64(st, 0, 0 - 1) in let u1 = ga_put64(st, 8, pat) in
    let u2 = ga_put64(st, 16, plen) in let u3 = ga_put64(st, 24, buf_byte(pat, 0)) in
    let r = iterate(ga_og_find_step, span, st + ((u0 + u1 + u2 + u3) & 0), buf) in
    buf_u64(r, 0)
  );

/// Line end finder step: st+0=pos, st+8=eol, st+16=done.
effect(mmap) fn ga_og_eol_step(st:int, i:int, buf:int) -> int =
  buf_u64(st, 16) == 1 ? st : (
    let p = buf_u64(st, 0) + i in
    buf_byte(buf, p) == 10 ? (let u0 = ga_put64(st, 8, p) in let u1 = ga_put64(st, 16, 1) in st + ((u0 + u1) & 0)) : st
  );

/// Skip ASCII space/tab step: st+0=start, st+8=out, st+16=done.
effect(mmap) fn ga_og_ws_step(st:int, i:int, buf:int) -> int =
  buf_u64(st, 16) == 1 ? st : (
    let p = buf_u64(st, 0) + i in let c = buf_byte(buf, p) in
    (c == 32 || c == 9) ? (let u = ga_put64(st, 8, p + 1) in st + (u & 0)) :
      (let u = ga_put64(st, 16, 1) in st + (u & 0))
  );

/// Advances `pos` past ASCII whitespace bytes in `buf` up to `lim`.
effect(mmap) fn ga_og_skip_ws(buf:int, pos:int, lim:int, st:int) -> int =
  pos >= lim ? lim : (
    let u0 = ga_put64(st, 0, pos) in let u1 = ga_put64(st, 8, pos) in let u2 = ga_put64(st, 16, 0) in
    let r = iterate(ga_og_ws_step, lim - pos, st + ((u0 + u1 + u2) & 0), buf) in
    buf_u64(r, 8)
  );

/// Closing quote finder step: st+0=start, st+8=end(-1), st+16=esc, st+24=done.
effect(mmap) fn ga_og_strend_step(st:int, i:int, buf:int) -> int =
  buf_u64(st, 24) == 1 ? st : (
    let esc = buf_u64(st, 16) in
    esc == 1 ? (let u = ga_put64(st, 16, 0) in st + (u & 0)) : (
      let p = buf_u64(st, 0) + i in let c = buf_byte(buf, p) in
      c == 92 ? (let u = ga_put64(st, 16, 1) in st + (u & 0)) : (
        c == 34 ? (let u0 = ga_put64(st, 8, p) in let u1 = ga_put64(st, 24, 1) in st + ((u0 + u1) & 0)) : st
      )
    )
  );

/// Finds the closing quote offset of a JSON string starting at `pos`, or -1.
effect(mmap) fn ga_og_str_end(buf:int, pos:int, lim:int, st:int) -> int =
  pos >= lim ? (0 - 1) : (
    let u0 = ga_put64(st, 0, pos) in let u1 = ga_put64(st, 8, 0 - 1) in
    let u2 = ga_put64(st, 16, 0) in let u3 = ga_put64(st, 24, 0) in
    let r = iterate(ga_og_strend_step, lim - pos, st + ((u0 + u1 + u2 + u3) & 0), buf) in
    buf_u64(r, 8)
  );

/// Check JSON string value [vs, ve) is non-empty and not placeholder ("-", "TBD", "none").
effect(mmap) fn ga_og_val_ok(buf:int, vs:int, ve:int, st:int) -> int =
  let s = ga_og_skip_ws(buf, vs, ve, st) in
  let vlen = ve - s in
  vlen <= 0 ? 0 : (
    (vlen == 1 && buf_byte(buf, s) == 45) ? 0 : (
      (vlen == 3 &&
       (buf_byte(buf, s) == 84 || buf_byte(buf, s) == 116) &&
       (buf_byte(buf, s + 1) == 66 || buf_byte(buf, s + 1) == 98) &&
       (buf_byte(buf, s + 2) == 68 || buf_byte(buf, s + 2) == 100)) ? 0 : (
        (vlen == 4 &&
         (buf_byte(buf, s) == 78 || buf_byte(buf, s) == 110) &&
         (buf_byte(buf, s + 1) == 79 || buf_byte(buf, s + 1) == 111) &&
         (buf_byte(buf, s + 2) == 78 || buf_byte(buf, s + 2) == 110) &&
         (buf_byte(buf, s + 3) == 69 || buf_byte(buf, s + 3) == 101)) ? 0 : 1
      )
    )
  );

/// Find JSON key in base[0..llen) and return offset of value after opening quote, or -1.
effect(mmap) fn ga_og_json_val_s(base:int, llen:int, key:int, klen:int, st:int) -> int =
  let kp = ga_og_find(base, llen, key, klen, st) in
  kp < 0 ? (0 - 1) : (
    let p1 = ga_og_skip_ws(base, kp + klen, llen, st) in
    (p1 >= llen || buf_byte(base, p1) != 58) ? (0 - 1) : (
      let p2 = ga_og_skip_ws(base, p1 + 1, llen, st) in
      (p2 >= llen || buf_byte(base, p2) != 34) ? (0 - 1) : (p2 + 1)
    )
  );

/// Validate line base[0..llen) using target & keys stored in st+24..st+56 and scratch st+256.
/// Returns: -1 (no path match), 0 (ok), 2 (bad desc), 3 (bad ctx).
effect(mmap) fn ga_og_check_line(base:int, llen:int, st:int) -> int =
  let sc = st + 256 in
  let tptr = buf_u64(st, 24) in let tlen = buf_u64(st, 32) in
  let vs = ga_og_json_val_s(base, llen, buf_u64(st, 40), 6, sc) in
  vs < 0 ? (0 - 1) : (
    let ve = ga_og_str_end(base, vs, llen, sc) in
    (ve < 0 || (ve - vs) != tlen || ga_og_match_at(base, vs, tptr, tlen, sc) != 1) ? (0 - 1) : (
      let ds = ga_og_json_val_s(base, llen, buf_u64(st, 48), 13, sc) in
      let de = ds < 0 ? (0 - 1) : ga_og_str_end(base, ds, llen, sc) in
      (ds < 0 || de < 0 || ga_og_val_ok(base, ds, de, sc) != 1) ? 2 : (
        let cs = ga_og_json_val_s(base, llen, buf_u64(st, 56), 9, sc) in
        let ce = cs < 0 ? (0 - 1) : ga_og_str_end(base, cs, llen, sc) in
        (cs < 0 || ce < 0 || ga_og_val_ok(base, cs, ce, sc) != 1) ? 3 : 0
      )
    )
  );

/// JSONL scan step: st+0=pos, st+8=jlen, st+16=res(1), st+24=tptr, st+32=tlen, st+40=kp, st+48=kd, st+56=kc, st+64=done.
effect(mmap) fn ga_og_scan_step(st:int, i:int, buf:int) -> int =
  buf_u64(st, 64) == 1 ? st : (
    let pos = buf_u64(st, 0) in let jlen = buf_u64(st, 8) in
    pos >= jlen ? (let u = ga_put64(st, 64, 1) in st + (u & 0)) : (
      let es = st + 128 in
      let u0 = ga_put64(es, 0, pos) in let u1 = ga_put64(es, 8, jlen) in let u2 = ga_put64(es, 16, 0) in
      let er = iterate(ga_og_eol_step, jlen - pos, es + ((u0 + u1 + u2) & 0), buf) in
      let le = buf_u64(er, 8) in
      let r = ga_og_check_line(buf + pos, le - pos, st) in
      r >= 0 ? (let u3 = ga_put64(st, 16, r) in let u4 = ga_put64(st, 64, 1) in st + ((u3 + u4) & 0)) :
        (let u3 = ga_put64(st, 0, le + 1) in st + (u3 & 0))
    )
  );

/// Write JSON key patterns: "path" (6B at sc), "description" (13B at sc+32), "context" (9B at sc+64).
effect(mmap) fn ga_og_init_keys(sc:int) -> int =
  let a = buf_set_u64(sc, 0, 37832024485922) in
  let b = buf_set_u64(sc + 32, 0, 8100131176265901090) + buf_set_u64(sc + 32, 8, 147881683316) in
  let c = buf_set_u64(sc + 64, 0, 8392569456348324642) + buf_set_byte(sc + 64, 8, 34) in
  (a + b + c) & 0;

/// Write NUL-terminated path "apps/pure-gs/gs.projects.jsonl".
effect(mmap) fn ga_og_p_reg(p:int) -> int =
  let a = buf_set_u64(p, 0, 8247621641701453921) + buf_set_u64(p, 8, 3347132401563676005) + buf_set_u64(p, 16, 8319383698888684144) + buf_set_u64(p, 24, 119221572037166) in
  p + (a & 0);
/// Write NUL-terminated path "evolution/atlas-symbols.tsv".
effect(mmap) fn ga_og_p_sym(p:int) -> int =
  let a = ga_path_prefix(p) + buf_set_u64(p, 16, 3347138173714921843) + buf_set_u64(p, 24, 7762804) in
  p + (a & 0);
/// Write NUL-terminated path "evolution/atlas-summary.tsv".
effect(mmap) fn ga_og_p_sum(p:int) -> int =
  let a = ga_path_prefix(p) + buf_set_u64(p, 16, 3348833560699958643) + buf_set_u64(p, 24, 7762804) in
  p + (a & 0);
/// Write NUL-terminated path ".gs-cache/passport-shards".
effect(mmap) fn ga_og_p_shard_dir(p:int) -> int =
  let a = buf_set_u64(p, 0, 7521962881231054638) + buf_set_u64(p, 8, 8030045074994769765) + buf_set_u64(p, 16, 7237954652374660210) + buf_set_u64(p, 24, 115) in
  p + (a & 0);
/// Write NUL-terminated shard path ".gs-cache/passport-shards/<hex>.jsonl" for bucket b in 0..15.
effect(mmap) fn ga_og_p_shard_file(p:int, b:int) -> int =
  let a = buf_set_u64(p, 0, 7521962881231054638) + buf_set_u64(p, 8, 8030045074994769765) + buf_set_u64(p, 16, 7237954652374660210) + buf_set_u64(p, 24, 7957705966465593203) + buf_set_u64(p, 32, 108) in
  let hch = b < 10 ? (48 + b) : (87 + b) in
  let w = buf_set_u64(p, 26, hch + 30520722441514496) in
  p + ((a + w) & 0);
/// Iterate step loading passport shard bucket i (0..15) into contiguous buffer; fails closed on missing shard.
effect(mmap, fs_ro, fs_rw, read, close) fn ga_og_shard_step(st:int, i:int, cap:int) -> int =
  buf_u64(st, 24) != 0 ? st : (
    let buf = buf_u64(st, 0) in
    let pos = buf_u64(st, 8) in
    let pbuf = buf_u64(st, 16) in
    let sp = ga_og_p_shard_file(pbuf, i) in
    let sfd = sys_openat(0 - 100, sp, 131072, 0) in
    sfd < 0 ? (let u = ga_put64(st, 24, 1) in st + (u & 0)) : (
      let rem = cap - pos in
      let n = rem > 0 ? ga_og_read_all(sfd, buf + pos, rem, st + 32) : (let cl = sys_close(sfd) in 0 + (cl & 0)) in
      let u = ga_put64(st, 8, pos + n) in
      st + (u & 0)
    )
  );
/// Load canonical 16-bucket passport shards when directory exists; fall back to monolithic gs.projects.jsonl only if absent.
effect(mmap, fs_ro, fs_rw, read, close) fn ga_og_load_registry(buf:int, cap:int, pbuf:int, st:int) -> int =
  let dfd = sys_openat(0 - 100, ga_og_p_shard_dir(pbuf), 65536, 0) in
  dfd >= 0 ? (
    let cl = sys_close(dfd) in
    let u0 = ga_put64(st, 0, buf) in
    let u1 = ga_put64(st, 8, 0) in
    let u2 = ga_put64(st, 16, pbuf) in
    let u3 = ga_put64(st, 24, 0) in
    let rr = iterate(ga_og_shard_step, 16, st + ((cl + u0 + u1 + u2 + u3) & 0), cap) in
    buf_u64(rr, 24) != 0 ? (0 - 1) : buf_u64(rr, 8)
  ) : (
    let jfd = sys_openat(0 - 100, ga_og_p_reg(pbuf), 131072, 0) in
    jfd < 0 ? (0 - 1) : ga_og_read_all(jfd, buf, cap, st)
  );

/// Fail-closed guard verifying a .gs script has a valid project passport and atlas entry.
effect(mmap, fs_ro, fs_rw, read, write, close) fn ga_check_orphan_guard(ac:int, mem:int) -> int =
  ac < 3 ? (let w = (let _edc_f23 = "ORPHAN_GUARD FAIL\n  WHAT: missing or invalid script path argument (expected 1..256 bytes)\n  WHY:  every script must bind to a project passport and atlas entry.\n  FIX:  run gs-atlas --check-orphan <rel_path.gs>\n" in sys_write(2, _edc_f23, 210)) in 2 + (w & 0)) : (
    let tptr = cli_argv_ptr(2) in
    let tlen = ga_strlen(tptr, 257, mem + 131072) in
    (tlen <= 0 || tlen > 256 || buf_byte(tptr, tlen) != 0) ? (let w = (let _edc_f24 = "ORPHAN_GUARD FAIL\n  WHAT: missing or invalid script path argument (expected 1..256 bytes)\n  WHY:  every script must bind to a project passport and atlas entry.\n  FIX:  run gs-atlas --check-orphan <rel_path.gs>\n" in sys_write(2, _edc_f24, 210)) in 2 + (w & 0)) : (
      let pbuf = mem + 270336 in let sc = mem + 262144 in let st = mem + 266240 in
      let jbuf = mem + 1048576 in let abuf = mem + 5242880 in
      let jlen = ga_og_load_registry(jbuf, 4194304, pbuf, st) in
      jlen < 0 ? (let w = (let _edc_f25 = "ORPHAN_GUARD FAIL\n  WHAT: cannot read passport registry (shards or apps/pure-gs/gs.projects.jsonl)\n  WHY:  fail-closed orphan guard requires the canonical project registry.\n  FIX:  run from repo root with complete shards or monolithic registry\n" in sys_write(2, _edc_f25, 244)) in 1 + (w & 0)) : (
        let ik = ga_og_init_keys(sc) in
        let u0 = ga_put64(st, 0, 0) in let u1 = ga_put64(st, 8, jlen) in
        let u2 = ga_put64(st, 16, 1) in let u3 = ga_put64(st, 24, tptr) in
        let u4 = ga_put64(st, 32, tlen) in let u5 = ga_put64(st, 40, sc) in
        let u6 = ga_put64(st, 48, sc + 32) in let u7 = ga_put64(st, 56, sc + 64) in
        let u8 = ga_put64(st, 64, 0) in
        let sr = iterate(ga_og_scan_step, 16384, st + ((ik + u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8) & 0), jbuf) in
        let jrv = buf_u64(sr, 16) in
        jrv == 1 ? (let w = (let _edc_f26 = "ORPHAN_GUARD FAIL\n  WHAT: script has no passport entry in apps/pure-gs/gs.projects.jsonl\n  WHY:  standalone orphan scripts without a project owner are forbidden.\n  FIX:  add JSONL entry with exact path, description, context to apps/pure-gs/gs.projects.jsonl\n" in sys_write(2, _edc_f26, 258)) in 1 + (w & 0)) : (
          jrv == 2 ? (let w = (let _edc_f27 = "ORPHAN_GUARD FAIL\n  WHAT: script passport has empty or placeholder description\n  WHY:  every project-bound script must state its purpose.\n  FIX:  set non-empty non-placeholder \"description\" in apps/pure-gs/gs.projects.jsonl\n" in sys_write(2, _edc_f27, 224)) in 1 + (w & 0)) : (
            jrv == 3 ? (let w = (let _edc_f28 = "ORPHAN_GUARD FAIL\n  WHAT: script passport has empty or placeholder context\n  WHY:  every project-bound script must state its project context.\n  FIX:  set non-empty non-placeholder \"context\" in apps/pure-gs/gs.projects.jsonl\n" in sys_write(2, _edc_f28, 224)) in 1 + (w & 0)) : (
              let sfd = sys_openat(0 - 100, ga_og_p_sym(pbuf), 131072, 0) in
              let slen = sfd < 0 ? 0 : ga_og_read_all(sfd, abuf, 16777216, st) in
              let in_sym = slen > 0 ? (ga_og_find(abuf, slen, tptr, tlen, st) >= 0 ? 1 : 0) : 0 in
              in_sym == 1 ? 0 : (
                let yfd = sys_openat(0 - 100, ga_og_p_sum(pbuf), 131072, 0) in
                let ylen = yfd < 0 ? 0 : ga_og_read_all(yfd, abuf, 16777216, st) in
                let in_sum = ylen > 0 ? (ga_og_find(abuf, ylen, tptr, tlen, st) >= 0 ? 1 : 0) : 0 in
                in_sum == 1 ? 0 : (let w = (let _edc_f29 = "ORPHAN_GUARD FAIL\n  WHAT: script missing from evolution/atlas-symbols.tsv and evolution/atlas-summary.tsv\n  WHY:  every project-bound script must be indexed in the live Atlas.\n  FIX:  run gs-atlas sync before committing\n" in sys_write(2, _edc_f29, 220)) in 1 + (w & 0))
              )
            )
          )
        )
      )
    )
  );


/// Exact null-terminated match for "--check-orphans-batch" (21 bytes + NUL).
effect(mmap) fn ga_og_is_check_orphans_batch(p:int) -> int =
  (buf_u64(p, 0) == 3272818841408974125 && buf_u64(p, 8) == 3275082718671565423 && buf_u64(p, 14) == 29382749079088499) ? 1 : 0;

/// Check a single script path against already-loaded passport/atlas mmap buffers (zero extra I/O).
effect(mmap, write) fn ga_og_check_one_loaded(mem:int, tptr:int, slen:int, ylen:int) -> int =
  let tlen = ga_strlen(tptr, 257, mem + 131072) in
  (tlen <= 0 || tlen > 256 || buf_byte(tptr, tlen) != 0) ? (let w = (let _edc_f30 = "ORPHAN_GUARD FAIL\n  WHAT: missing or invalid script path argument (expected 1..256 bytes)\n  WHY:  every script must bind to a project passport and atlas entry.\n  FIX:  run gs-atlas --check-orphan <rel_path.gs>\n" in sys_write(2, _edc_f30, 210)) in 2 + (w & 0)) : (
    let sc = mem + 262144 in
    let st = mem + 266240 in
    let jbuf = mem + 1048576 in
    let abuf = mem + 5242880 in
    let ybuf = mem + 22020096 in
    let jlen = buf_u64(mem + 268288, 0) in
    let u0 = ga_put64(st, 0, 0) in let u1 = ga_put64(st, 8, jlen) in
    let u2 = ga_put64(st, 16, 1) in let u3 = ga_put64(st, 24, tptr) in
    let u4 = ga_put64(st, 32, tlen) in let u5 = ga_put64(st, 40, sc) in
    let u6 = ga_put64(st, 48, sc + 32) in let u7 = ga_put64(st, 56, sc + 64) in
    let u8 = ga_put64(st, 64, 0) in
    let sr = iterate(ga_og_scan_step, 16384, st + ((u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8) & 0), jbuf) in
    let jrv = buf_u64(sr, 16) in
    jrv == 1 ? (let w = (let _edc_f31 = "ORPHAN_GUARD FAIL\n  WHAT: script has no passport entry in apps/pure-gs/gs.projects.jsonl\n  WHY:  standalone orphan scripts without a project owner are forbidden.\n  FIX:  add JSONL entry with exact path, description, context to apps/pure-gs/gs.projects.jsonl\n" in sys_write(2, _edc_f31, 258)) in 1 + (w & 0)) : (
      jrv == 2 ? (let w = (let _edc_f32 = "ORPHAN_GUARD FAIL\n  WHAT: script passport has empty or placeholder description\n  WHY:  every project-bound script must state its purpose.\n  FIX:  set non-empty non-placeholder \"description\" in apps/pure-gs/gs.projects.jsonl\n" in sys_write(2, _edc_f32, 224)) in 1 + (w & 0)) : (
        jrv == 3 ? (let w = (let _edc_f33 = "ORPHAN_GUARD FAIL\n  WHAT: script passport has empty or placeholder context\n  WHY:  every project-bound script must state its project context.\n  FIX:  set non-empty non-placeholder \"context\" in apps/pure-gs/gs.projects.jsonl\n" in sys_write(2, _edc_f33, 224)) in 1 + (w & 0)) : (
          let in_sym = slen > 0 ? (ga_og_find(abuf, slen, tptr, tlen, st) >= 0 ? 1 : 0) : 0 in
          in_sym == 1 ? 0 : (
            let in_sum = ylen > 0 ? (ga_og_find(ybuf, ylen, tptr, tlen, st) >= 0 ? 1 : 0) : 0 in
            in_sum == 1 ? 0 : (let w = (let _edc_f34 = "ORPHAN_GUARD FAIL\n  WHAT: script missing from evolution/atlas-symbols.tsv and evolution/atlas-summary.tsv\n  WHY:  every project-bound script must be indexed in the live Atlas.\n  FIX:  run gs-atlas sync before committing\n" in sys_write(2, _edc_f34, 220)) in 1 + (w & 0))
          )
        )
      )
    )
  );

/// Iterate step validating argv[2+i] against preloaded passport/atlas index buffers.
effect(mmap, write) fn ga_og_batch_step(mem:int, i:int, ac:int) -> int =
  (2 + i) >= ac ? mem : (
    let st = mem + 266240 in
    let tptr = cli_argv_ptr(2 + i) in
    let bst = mem + 268288 in
    let slen = buf_u64(bst, 8) in
    let ylen = buf_u64(bst, 16) in
    let rc = ga_og_check_one_loaded(mem, tptr, slen, ylen) in
    rc == 0 ? mem : (
      let tlen = ga_strlen(tptr, 257, mem + 131072) in
      let w1 = (let _edc_f35 = "PRE-COMMIT FAIL (ORPHAN_SCRIPT_GUARD: " in sys_write(2, _edc_f35, 38)) in
      let w2 = (tlen > 0 && tlen <= 256) ? sys_write(2, tptr, tlen) : 0 in
      let w3 = (let _edc_f36 = ")\n" in sys_write(2, _edc_f36, 2)) in
      let prev = buf_u64(bst, 24) in
      let u = prev == 0 ? ga_put64(bst, 24, rc) : 0 in
      mem + ((w1 + w2 + w3 + u) & 0)
    )
  );

/// Batched fail-closed orphan guard: loads registry and atlas TSVs once, validates all argv script paths.
effect(mmap, fs_ro, fs_rw, read, write, close) fn ga_check_orphans_batch(ac:int, mem:int) -> int =
  ac < 3 ? (let w = (let _edc_f37 = "ORPHAN_GUARD FAIL\n  WHAT: missing script path arguments\n  WHY:  every script must bind to a project passport and atlas entry.\n  FIX:  run gs-atlas --check-orphans-batch <rel_path.gs> [...]\n" in sys_write(2, _edc_f37, 190)) in 2 + (w & 0)) : (
    let pbuf = mem + 270336 in let sc = mem + 262144 in let st = mem + 266240 in
    let jbuf = mem + 1048576 in let abuf = mem + 5242880 in let ybuf = mem + 22020096 in
    let jlen = ga_og_load_registry(jbuf, 4194304, pbuf, st) in
    jlen < 0 ? (let w = (let _edc_f38 = "ORPHAN_GUARD FAIL\n  WHAT: cannot read passport registry (shards or apps/pure-gs/gs.projects.jsonl)\n  WHY:  fail-closed orphan guard requires the canonical project registry.\n  FIX:  run from repo root with complete shards or monolithic registry\n" in sys_write(2, _edc_f38, 244)) in 1 + (w & 0)) : (
      let ik = ga_og_init_keys(sc) in
      let sfd = sys_openat(0 - 100, ga_og_p_sym(pbuf), 131072, 0) in
      let slen = sfd < 0 ? 0 : ga_og_read_all(sfd, abuf, 16777216, st) in
      let yfd = sys_openat(0 - 100, ga_og_p_sum(pbuf), 131072, 0) in
      let ylen = yfd < 0 ? 0 : ga_og_read_all(yfd, ybuf, 16777216, st) in
      let bst = mem + 268288 in
      let u0 = ga_put64(bst, 0, jlen) in
      let u1 = ga_put64(bst, 8, slen) in
      let u2 = ga_put64(bst, 16, ylen) in
      let u3 = ga_put64(bst, 24, 0) in
      let rr = iterate(ga_og_batch_step, ac - 2, mem + ((ik + u0 + u1 + u2 + u3) & 0), ac) in
      buf_u64(rr + 268288, 24)
    )
  );

/// Check exact NUL-terminated "--roadmap-convergence-guard" CLI flag.
effect(mmap) fn ga_rm_is_flag(p:int) -> int =
  (buf_u64(p, 0) == 7020377763784830253 && buf_u64(p, 8) == 8243124909658811760 && buf_u64(p, 16) == 8459780338521892199 && (buf_u64(p, 24) & 4294967295) == 6582881) ? 1 : 0;

/// Compare two byte slices in mmap buffers for exact equality.
effect(mmap) fn ga_rm_eq_step(st:int, i:int, dummy:int) -> int =
  buf_u64(st, 32) == 0 ? st : (
    let a = buf_u64(st, 0) in let b = buf_u64(st, 8) in
    let u = buf_byte(a, i) == buf_byte(b, i) ? 0 : ga_put64(st, 32, 0) in
    st + (u & 0)
  );

/// Return 1 if slice (a, alen) equals slice (b, blen).
effect(mmap) fn ga_rm_slice_eq(a:int, alen:int, b:int, blen:int, sc:int) -> int =
  alen != blen ? 0 :
  alen == 0 ? 1 : (
    let u0 = ga_put64(sc, 0, a) + ga_put64(sc, 8, b) + ga_put64(sc, 32, 1) in
    let sr = iterate(ga_rm_eq_step, alen, sc + (u0 & 0), 0) in
    buf_u64(sr, 32)
  );

/// Initialize NUL-terminated constant strings used by roadmap convergence guard.
effect(mmap) fn ga_rm_init_strs(tmp:int) -> int =
  let u0 = buf_set_u64(tmp, 0, 8028075858443859557) + buf_set_u64(tmp, 8, 3275068472465370990) + buf_set_u64(tmp, 16, 3346281645599715186) + buf_set_u64(tmp, 24, 7762804) in
  let u1 = buf_set_u64(tmp, 64, 8028075858443859557) + buf_set_u64(tmp, 72, 3275068472465370990) + buf_set_u64(tmp, 80, 8392585648475696994) + buf_set_byte(tmp, 88, 0) in
  let u2 = buf_set_u64(tmp, 128, 7955998172649846063) + buf_set_u64(tmp, 136, 1953064751) in
  let u3 = buf_set_u64(tmp, 160, 7308332182885654883) + buf_set_byte(tmp, 168, 0) in
  let u4 = buf_set_byte(tmp, 176, 45) + buf_set_byte(tmp, 177, 101) + buf_set_byte(tmp, 178, 0) in
  let u5 = buf_set_u64(tmp, 192, 7018986666910639918) + buf_set_u64(tmp, 200, 2003790956) in
  let u6 = buf_set_u64(tmp, 224, 8388356097741912926) + buf_set_byte(tmp, 232, 125) + buf_set_byte(tmp, 233, 0) in
  let u7 = buf_set_u64(tmp, 1152, 7815273878500238383) + buf_set_byte(tmp, 1160, 108) + buf_set_byte(tmp, 1161, 0) in
  (u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7) & 0;

/// Format unsigned decimal integer into dst buffer, returning bytes written.
effect(mmap) fn ga_rm_fmt_u_step(st:int, i:int, dst:int) -> int =
  let rem = buf_u64(st, 0) in let n = buf_u64(st, 8) in
  rem == 0 ? st : (
    let q = rem / 10 in let d = rem - q * 10 in
    let u0 = ga_sb(dst, n, 48 + d) + ga_put64(st, 0, q) + ga_put64(st, 8, n + 1) in
    st + (u0 & 0)
  );

/// Reverse formatted decimal digits into out buffer, returning bytes written.
effect(mmap) fn ga_rm_rev_step(out:int, i:int, st:int) -> int =
  let src = buf_u64(st, 16) in let n = buf_u64(st, 8) in
  let u = ga_sb(out, i, buf_byte(src, n - 1 - i)) in
  out + (u & 0);

/// Append unsigned decimal integer v into (buf, len_ptr) with cap check.
effect(mmap) fn ga_rm_app_u(buf:int, lptr:int, cap:int, v:int, tmp:int) -> int =
  let cur = buf_u64(lptr, 0) in
  v == 0 ? ga_append_b(buf, lptr, cap, 48) : (
    let rev = tmp + 2048 in let fs = tmp + 2112 in
    let u0 = ga_put64(fs, 0, v) + ga_put64(fs, 8, 0) + ga_put64(fs, 16, rev) in
    let sr = iterate(ga_rm_fmt_u_step, 20, fs + (u0 & 0), rev) in
    let n = buf_u64(sr, 8) in
    cur + n >= cap ? 0 : (
      let r1 = iterate(ga_rm_rev_step, n, buf + cur, sr) in
      let u1 = ga_put64(lptr, 0, cur + n) in
      (r1 + u1) & 0
    )
  );

/// Check if line [s, e) is blank (spaces/tabs/CR only).
effect(mmap) fn ga_rm_blank_step(st:int, i:int, buf:int) -> int =
  buf_u64(st, 8) == 0 ? st : (
    let c = buf_byte(buf, buf_u64(st, 0) + i) in
    (c == 32 || c == 9 || c == 13) ? st : (let u = ga_put64(st, 8, 0) in st + (u & 0))
  );

/// Find newline position starting at pos in (buf, len).
effect(mmap) fn ga_rm_eol_step(st:int, i:int, buf:int) -> int =
  buf_u64(st, 16) == 1 ? st : (
    let p = buf_u64(st, 0) + i in let n = buf_u64(st, 8) in
    p >= n ? (let u = ga_put64(st, 24, n) + ga_put64(st, 16, 1) in st + (u & 0)) :
    buf_byte(buf, p) == 10 ? (let u = ga_put64(st, 24, p) + ga_put64(st, 16, 1) in st + (u & 0)) :
    st
  );

/// Split line [s, e) by tab (ASCII 9) into up to 12 columns (cs=starts, cl=lens).
effect(mmap) fn ga_rm_split_step(st:int, i:int, buf:int) -> int =
  let s = buf_u64(st, 0) in let e = buf_u64(st, 8) in
  let p = s + i in
  p >= e ? st : (
    let c = buf_byte(buf, p) in let nf = buf_u64(st, 16) in
    let cs = buf_u64(st, 24) in let cl = buf_u64(st, 32) in
    let cstart = buf_u64(st, 40) in
    c == 9 ? (
      let u0 = nf < 12 ? (ga_put64(cs, nf * 8, cstart) + ga_put64(cl, nf * 8, p - cstart)) : 0 in
      let u1 = ga_put64(st, 16, nf + 1) + ga_put64(st, 40, p + 1) in
      st + ((u0 + u1) & 0)
    ) : st
  );

/// Print standard 3-part ROADMAP_CONVERGENCE_GUARD_FAIL trailer.
effect(write) fn ga_rm_fail_tail() -> int =
  let w0 = (let _edc_f39 = "\n  WHY:  evolution/atlas-roadmap.tsv must follow the 10-col schema with unique IDs, valid statuses, and real DONE evidence (Invariant #2/#3/#9).\n  FIX:  Update evolution/atlas-roadmap.tsv and evolution/atlas-boot.txt to match, then git add and re-commit.\n" in sys_write(2, _edc_f39, 255)) in
  1 + (w0 & 0);

/// Print error when header fails 10-col schema check.
effect(write) fn ga_rm_err_hdr() -> int =
  let w0 = (let _edc_m40 = "ROADMAP_CONVERGENCE_GUARD_FAIL\n  WHAT: Invalid 10-column header in evolution/atlas-roadmap.tsv" in sys_write(2, _edc_m40, 94)) in
  ga_rm_fail_tail() + (w0 & 0);

/// Check if roadmap id already exists in seen table (up to seen_cnt).
effect(mmap) fn ga_rm_seen_step(st:int, i:int, rbuf:int) -> int =
  buf_u64(st, 32) == 1 ? st : (
    let seen = buf_u64(st, 0) in
    let ioff = buf_u64(seen, i * 16) in let ilen = buf_u64(seen, i * 16 + 8) in
    let qoff = buf_u64(st, 8) in let qlen = buf_u64(st, 16) in
    let sc = buf_u64(st, 24) in
    ga_rm_slice_eq(rbuf + ioff, ilen, rbuf + qoff, qlen, sc) == 1 ?
      (let u = ga_put64(st, 32, 1) in st + (u & 0)) : st
  );

/// Return 1 if verify_ref is empty or one of the forbidden generic values.
effect(mmap) fn ga_rm_bad_vref(buf:int, off:int, ln:int) -> int =
  ln == 0 ? 1 :
  ((ln) == 1 && buf_byte(buf, (off) + 0) == 45) ? 1 :
  ((ln) == 4 && buf_byte(buf, (off) + 0) == 110 && buf_byte(buf, (off) + 1) == 111 && buf_byte(buf, (off) + 2) == 110 && buf_byte(buf, (off) + 3) == 101) ? 1 :
  ((ln) == 14 && buf_byte(buf, (off) + 0) == 103 && buf_byte(buf, (off) + 1) == 115 && buf_byte(buf, (off) + 2) == 45 && buf_byte(buf, (off) + 3) == 97 && buf_byte(buf, (off) + 4) == 116 && buf_byte(buf, (off) + 5) == 108 && buf_byte(buf, (off) + 6) == 97 && buf_byte(buf, (off) + 7) == 115 && buf_byte(buf, (off) + 8) == 32 && buf_byte(buf, (off) + 9) == 99 && buf_byte(buf, (off) + 10) == 104 && buf_byte(buf, (off) + 11) == 101 && buf_byte(buf, (off) + 12) == 99 && buf_byte(buf, (off) + 13) == 107) ? 1 :
  ((ln) == 14 && buf_byte(buf, (off) + 0) == 103 && buf_byte(buf, (off) + 1) == 115 && buf_byte(buf, (off) + 2) == 100 && buf_byte(buf, (off) + 3) == 45 && buf_byte(buf, (off) + 4) == 99 && buf_byte(buf, (off) + 5) == 116 && buf_byte(buf, (off) + 6) == 108 && buf_byte(buf, (off) + 7) == 32 && buf_byte(buf, (off) + 8) == 115 && buf_byte(buf, (off) + 9) == 116 && buf_byte(buf, (off) + 10) == 97 && buf_byte(buf, (off) + 11) == 116 && buf_byte(buf, (off) + 12) == 117 && buf_byte(buf, (off) + 13) == 115) ? 1 :
  ((ln) == 19 && buf_byte(buf, (off) + 0) == 103 && buf_byte(buf, (off) + 1) == 115 && buf_byte(buf, (off) + 2) == 45 && buf_byte(buf, (off) + 3) == 114 && buf_byte(buf, (off) + 4) == 117 && buf_byte(buf, (off) + 5) == 110 && buf_byte(buf, (off) + 6) == 110 && buf_byte(buf, (off) + 7) == 101 && buf_byte(buf, (off) + 8) == 114 && buf_byte(buf, (off) + 9) == 32 && buf_byte(buf, (off) + 10) == 45 && buf_byte(buf, (off) + 11) == 45 && buf_byte(buf, (off) + 12) == 114 && buf_byte(buf, (off) + 13) == 117 && buf_byte(buf, (off) + 14) == 110 && buf_byte(buf, (off) + 15) == 45 && buf_byte(buf, (off) + 16) == 116 && buf_byte(buf, (off) + 17) == 115 && buf_byte(buf, (off) + 18) == 118) ? 1 :
  ((ln) == 13 && buf_byte(buf, (off) + 0) == 103 && buf_byte(buf, (off) + 1) == 115 && buf_byte(buf, (off) + 2) == 45 && buf_byte(buf, (off) + 3) == 112 && buf_byte(buf, (off) + 4) == 114 && buf_byte(buf, (off) + 5) == 101 && buf_byte(buf, (off) + 6) == 45 && buf_byte(buf, (off) + 7) == 99 && buf_byte(buf, (off) + 8) == 111 && buf_byte(buf, (off) + 9) == 109 && buf_byte(buf, (off) + 10) == 109 && buf_byte(buf, (off) + 11) == 105 && buf_byte(buf, (off) + 12) == 116) ? 1 :
  0;

/// Return 1 if slice starts with "FUTURE:".
effect(mmap) fn ga_rm_is_future(buf:int, off:int, ln:int) -> int =
  (ln >= 7 && (buf_u64(buf, off) & 72057594037927935) == 16401768570443078) ? 1 : 0;

/// Verify git commit reachability via /usr/bin/git cat-file -e <sha>^{commit}.
effect(mmap, fs_ro, read, write, close, proc, exit_group) fn ga_rm_check_sha(rbuf:int, soff:int, slen:int, idoff:int, idlen:int, tmp:int) -> int =
  (slen <= 0 || slen > 80) ? 1 : (
    let sbuf = tmp + 768 in
    let u0 = ga_memcpy(sbuf, rbuf + soff, slen) in
    let u1 = ga_memcpy(sbuf + slen, tmp + 224, 10) in
    let pid = sys_fork() in
    pid < 0 ? 1 :
    pid == 0 ? (
      let nfd = sys_openat(0 - 100, tmp + 1152, 131074, 0) in
      let d1 = nfd >= 0 ? sys_dup2(nfd, 1) : 0 in
      let d2 = nfd >= 0 ? sys_dup2(nfd, 2) : 0 in
      let cl = nfd >= 0 ? sys_close(nfd) : 0 in
      let av = tmp + 1024 in let ep = tmp + 1088 in
      let ua = ga_put64(av, 0, tmp + 128) + ga_put64(av, 8, tmp + 160) +
               ga_put64(av, 16, tmp + 176) + ga_put64(av, 24, sbuf) +
               ga_put64(av, 32, 0) + ga_put64(ep, 0, 0) in
      let ex = sys_execve(tmp + 128, av, ep + ((u0 + u1 + d1 + d2 + cl + ua) & 0)) in
      sys_exit(127 + (ex & 0))
    ) : (
      let stp = tmp + 1120 in
      let w = sys_wait4(pid, stp, 0, 0) in
      let wst = buf_byte(stp, 0) | (buf_byte(stp, 1) << 8) | (buf_byte(stp, 2) << 16) | (buf_byte(stp, 3) << 24) in
      let exc = (wst & 127) == 0 ? ((wst >> 8) & 255) : 127 in
      (w >= 0 && exc == 0) ? 0 : (
        let sfd = sys_openat(0 - 100, tmp + 192, 131072, 0) in
        let is_sh = sfd >= 0 ? (let c0 = sys_close(sfd) in 1 + (c0 & 0)) : 0 in
        let w0 = (let _edc_m41 = "ROADMAP_CONVERGENCE_GUARD_FAIL\n  WHAT: Stage " in sys_write(2, _edc_m41, 45)) in
        let w1 = sys_write(2, rbuf + idoff, idlen) in
        let w2 = is_sh == 1 ?
          ((let _edc_f42 = " evidence_sha=" in sys_write(2, _edc_f42, 14)) + sys_write(2, rbuf + soff, slen) + (let _edc_f43 = " is unreachable in this shallow clone\n  WHY:  Fail-closed guard cannot verify commit reachability without enough history (Invariant #3/#6).\n  FIX:  Run git fetch --deepen=200 origin main (or --unshallow); only replace it if missing on full history.\n" in sys_write(2, _edc_f43, 249))) :
          ((let _edc_f44 = " has invalid/unreachable evidence_sha=" in sys_write(2, _edc_f44, 38)) + sys_write(2, rbuf + soff, slen) + (let _edc_f45 = "\n  WHY:  Every non-empty evidence_sha in evolution/atlas-roadmap.tsv must resolve to a reachable git commit (Invariant #3/#6).\n  FIX:  Replace it with a reachable commit SHA on origin/main (verify via git cat-file -e <sha>^{commit}).\n" in sys_write(2, _edc_f45, 234))) in
        1 + ((w0 + w1 + w2) & 0)
      )
    )
  );

/// Check target_path existence using O_NOFOLLOW (tolerating -ELOOP symlink existence).
effect(mmap, fs_ro, write, close) fn ga_rm_check_target(rbuf:int, toff:int, tlen:int, idoff:int, idlen:int, tmp:int) -> int =
  tlen >= 510 ? (
    let w0 = (let _edc_m46 = "ROADMAP_CONVERGENCE_GUARD_FAIL\n  WHAT: Stage " in sys_write(2, _edc_m46, 45)) in
    let w1 = sys_write(2, rbuf + idoff, idlen) in
    let w2 = (let _edc_f47 = " target_path exceeds 510 bytes\n  WHY:  Every roadmap row must bind to an existing path or use FUTURE: prefix (Invariant #2/#3).\n  FIX:  Shorten target_path or prefix planned paths with FUTURE:.\n" in sys_write(2, _edc_f47, 194)) in
    1 + ((w0 + w1 + w2) & 0)
  ) : (
    let tp = tmp + 256 in
    let u0 = ga_memcpy(tp, rbuf + toff, tlen) + buf_set_byte(tp, tlen, 0) in
    let fd = sys_openat(0 - 100, tp + (u0 & 0), 131072, 0) in
    (fd >= 0) ? (let cl = sys_close(fd) in 0 + (cl & 0)) :
    (fd == (0 - 40)) ? 0 : (
      let w0 = (let _edc_m48 = "ROADMAP_CONVERGENCE_GUARD_FAIL\n  WHAT: Stage " in sys_write(2, _edc_m48, 45)) in
      let w1 = sys_write(2, rbuf + idoff, idlen) in
      let w2 = (let _edc_f49 = " references missing target_path=" in sys_write(2, _edc_f49, 32)) in
      let w3 = sys_write(2, tp, tlen) in
      let w4 = (let _edc_f50 = "\n  WHY:  Every roadmap row must bind to an existing path or use FUTURE: prefix (Invariant #2/#3).\n  FIX:  Point target_path to an existing repo path or prefix planned paths with FUTURE:.\n" in sys_write(2, _edc_f50, 187)) in
      1 + ((w0 + w1 + w2 + w3 + w4) & 0)
    )
  );

/// Process one line of evolution/atlas-roadmap.tsv.
effect(mmap, fs_ro, read, write, close, proc, exit_group) fn ga_rm_line_step(st:int, i:int, rbuf:int) -> int =
  (buf_u64(st, 80) == 1 || buf_u64(st, 136) == 1) ? st : (
    let pos = buf_u64(st, 0) in let rlen = buf_u64(st, 8) in
    pos >= rlen ? (let u = ga_put64(st, 136, 1) in st + (u & 0)) : (
      let tmp = buf_u64(st, 120) in
      let nr = buf_u64(st, 24) + 1 in
      let es = tmp + 2240 in
      let ue = ga_put64(es, 0, pos) + ga_put64(es, 8, rlen) + ga_put64(es, 16, 0) + ga_put64(es, 24, rlen) in
      let er = iterate(ga_rm_eol_step, rlen - pos + 1, es + (ue & 0), rbuf) in
      let eol = buf_u64(er, 24) in
      let raw_len = eol - pos in
      let lend = (raw_len > 0 && buf_byte(rbuf, eol - 1) == 13) ? (eol - 1) : eol in
      let llen = lend - pos in
      let adv = ga_put64(st, 0, eol < rlen ? (eol + 1) : rlen) + ga_put64(st, 24, nr) in
      let cs = tmp + 1600 in let cl = tmp + 1728 in
      let sp = tmp + 2176 in
      let us = ga_put64(sp, 0, pos) + ga_put64(sp, 8, lend) + ga_put64(sp, 16, 0) +
               ga_put64(sp, 24, cs) + ga_put64(sp, 32, cl) + ga_put64(sp, 40, pos) in
      let sr = llen > 0 ? iterate(ga_rm_split_step, llen, sp + (us & 0), rbuf) : sp in
      let nf0 = buf_u64(sr, 16) in
      let cstart = buf_u64(sr, 40) in
      let uf = nf0 < 12 ? (ga_put64(cs, nf0 * 8, cstart) + ga_put64(cl, nf0 * 8, lend - cstart)) : 0 in
      let nf = nf0 + 1 in
      let hdr = buf_u64(st, 128) in
      hdr == 0 ? (
        let uh = ga_put64(st, 128, 1) in
        let ok = (nf == 10 &&
          ((buf_u64(cl, 0)) == 4 && buf_byte(rbuf, (buf_u64(cs, 0)) + 0) == 35 && buf_byte(rbuf, (buf_u64(cs, 0)) + 1) == 32 && buf_byte(rbuf, (buf_u64(cs, 0)) + 2) == 105 && buf_byte(rbuf, (buf_u64(cs, 0)) + 3) == 100) &&
          ((buf_u64(cl, 8)) == 6 && buf_byte(rbuf, (buf_u64(cs, 8)) + 0) == 115 && buf_byte(rbuf, (buf_u64(cs, 8)) + 1) == 116 && buf_byte(rbuf, (buf_u64(cs, 8)) + 2) == 97 && buf_byte(rbuf, (buf_u64(cs, 8)) + 3) == 116 && buf_byte(rbuf, (buf_u64(cs, 8)) + 4) == 117 && buf_byte(rbuf, (buf_u64(cs, 8)) + 5) == 115) &&
          ((buf_u64(cl, 16)) == 11 && buf_byte(rbuf, (buf_u64(cs, 16)) + 0) == 116 && buf_byte(rbuf, (buf_u64(cs, 16)) + 1) == 97 && buf_byte(rbuf, (buf_u64(cs, 16)) + 2) == 114 && buf_byte(rbuf, (buf_u64(cs, 16)) + 3) == 103 && buf_byte(rbuf, (buf_u64(cs, 16)) + 4) == 101 && buf_byte(rbuf, (buf_u64(cs, 16)) + 5) == 116 && buf_byte(rbuf, (buf_u64(cs, 16)) + 6) == 95 && buf_byte(rbuf, (buf_u64(cs, 16)) + 7) == 112 && buf_byte(rbuf, (buf_u64(cs, 16)) + 8) == 97 && buf_byte(rbuf, (buf_u64(cs, 16)) + 9) == 116 && buf_byte(rbuf, (buf_u64(cs, 16)) + 10) == 104) &&
          ((buf_u64(cl, 24)) == 4 && buf_byte(rbuf, (buf_u64(cs, 24)) + 0) == 103 && buf_byte(rbuf, (buf_u64(cs, 24)) + 1) == 97 && buf_byte(rbuf, (buf_u64(cs, 24)) + 2) == 116 && buf_byte(rbuf, (buf_u64(cs, 24)) + 3) == 101) &&
          ((buf_u64(cl, 32)) == 5 && buf_byte(rbuf, (buf_u64(cs, 32)) + 0) == 116 && buf_byte(rbuf, (buf_u64(cs, 32)) + 1) == 105 && buf_byte(rbuf, (buf_u64(cs, 32)) + 2) == 116 && buf_byte(rbuf, (buf_u64(cs, 32)) + 3) == 108 && buf_byte(rbuf, (buf_u64(cs, 32)) + 4) == 101) &&
          ((buf_u64(cl, 40)) == 13 && buf_byte(rbuf, (buf_u64(cs, 40)) + 0) == 109 && buf_byte(rbuf, (buf_u64(cs, 40)) + 1) == 101 && buf_byte(rbuf, (buf_u64(cs, 40)) + 2) == 116 && buf_byte(rbuf, (buf_u64(cs, 40)) + 3) == 114 && buf_byte(rbuf, (buf_u64(cs, 40)) + 4) == 105 && buf_byte(rbuf, (buf_u64(cs, 40)) + 5) == 99 && buf_byte(rbuf, (buf_u64(cs, 40)) + 6) == 95 && buf_byte(rbuf, (buf_u64(cs, 40)) + 7) == 116 && buf_byte(rbuf, (buf_u64(cs, 40)) + 8) == 97 && buf_byte(rbuf, (buf_u64(cs, 40)) + 9) == 114 && buf_byte(rbuf, (buf_u64(cs, 40)) + 10) == 103 && buf_byte(rbuf, (buf_u64(cs, 40)) + 11) == 101 && buf_byte(rbuf, (buf_u64(cs, 40)) + 12) == 116) &&
          ((buf_u64(cl, 48)) == 12 && buf_byte(rbuf, (buf_u64(cs, 48)) + 0) == 101 && buf_byte(rbuf, (buf_u64(cs, 48)) + 1) == 118 && buf_byte(rbuf, (buf_u64(cs, 48)) + 2) == 105 && buf_byte(rbuf, (buf_u64(cs, 48)) + 3) == 100 && buf_byte(rbuf, (buf_u64(cs, 48)) + 4) == 101 && buf_byte(rbuf, (buf_u64(cs, 48)) + 5) == 110 && buf_byte(rbuf, (buf_u64(cs, 48)) + 6) == 99 && buf_byte(rbuf, (buf_u64(cs, 48)) + 7) == 101 && buf_byte(rbuf, (buf_u64(cs, 48)) + 8) == 95 && buf_byte(rbuf, (buf_u64(cs, 48)) + 9) == 115 && buf_byte(rbuf, (buf_u64(cs, 48)) + 10) == 104 && buf_byte(rbuf, (buf_u64(cs, 48)) + 11) == 97) &&
          ((buf_u64(cl, 56)) == 10 && buf_byte(rbuf, (buf_u64(cs, 56)) + 0) == 118 && buf_byte(rbuf, (buf_u64(cs, 56)) + 1) == 101 && buf_byte(rbuf, (buf_u64(cs, 56)) + 2) == 114 && buf_byte(rbuf, (buf_u64(cs, 56)) + 3) == 105 && buf_byte(rbuf, (buf_u64(cs, 56)) + 4) == 102 && buf_byte(rbuf, (buf_u64(cs, 56)) + 5) == 121 && buf_byte(rbuf, (buf_u64(cs, 56)) + 6) == 95 && buf_byte(rbuf, (buf_u64(cs, 56)) + 7) == 114 && buf_byte(rbuf, (buf_u64(cs, 56)) + 8) == 101 && buf_byte(rbuf, (buf_u64(cs, 56)) + 9) == 102) &&
          ((buf_u64(cl, 64)) == 10 && buf_byte(rbuf, (buf_u64(cs, 64)) + 0) == 100 && buf_byte(rbuf, (buf_u64(cs, 64)) + 1) == 101 && buf_byte(rbuf, (buf_u64(cs, 64)) + 2) == 112 && buf_byte(rbuf, (buf_u64(cs, 64)) + 3) == 101 && buf_byte(rbuf, (buf_u64(cs, 64)) + 4) == 110 && buf_byte(rbuf, (buf_u64(cs, 64)) + 5) == 100 && buf_byte(rbuf, (buf_u64(cs, 64)) + 6) == 115 && buf_byte(rbuf, (buf_u64(cs, 64)) + 7) == 95 && buf_byte(rbuf, (buf_u64(cs, 64)) + 8) == 111 && buf_byte(rbuf, (buf_u64(cs, 64)) + 9) == 110) &&
          ((buf_u64(cl, 72)) == 10 && buf_byte(rbuf, (buf_u64(cs, 72)) + 0) == 111 && buf_byte(rbuf, (buf_u64(cs, 72)) + 1) == 119 && buf_byte(rbuf, (buf_u64(cs, 72)) + 2) == 110 && buf_byte(rbuf, (buf_u64(cs, 72)) + 3) == 101 && buf_byte(rbuf, (buf_u64(cs, 72)) + 4) == 114 && buf_byte(rbuf, (buf_u64(cs, 72)) + 5) == 95 && buf_byte(rbuf, (buf_u64(cs, 72)) + 6) == 108 && buf_byte(rbuf, (buf_u64(cs, 72)) + 7) == 111 && buf_byte(rbuf, (buf_u64(cs, 72)) + 8) == 99 && buf_byte(rbuf, (buf_u64(cs, 72)) + 9) == 107)) ? 1 : 0 in
        ok == 1 ? (st + ((adv + uf + uh) & 0)) : (
          let er0 = ga_rm_err_hdr() in
          let uerr = ga_put64(st, 80, 1) in
          st + ((adv + uf + uh + er0 + uerr) & 0)
        )
      ) : (
        let bs = tmp + 2304 in
        let ub = ga_put64(bs, 0, pos) + ga_put64(bs, 8, 1) in
        let br = llen > 0 ? iterate(ga_rm_blank_step, llen, bs + (ub & 0), rbuf) : bs in
        buf_u64(br, 8) == 1 ? (st + ((adv + uf) & 0)) : (
          let ur = ga_put64(st, 72, buf_u64(st, 72) + 1) in
          nf != 10 ? (
            let w0 = (let _edc_m51 = "ROADMAP_CONVERGENCE_GUARD_FAIL\n  WHAT: Row " in sys_write(2, _edc_m51, 43)) in
            let l0 = tmp + 2368 in let ul = ga_put64(l0, 0, 0) in
            let fa = ga_rm_app_u(tmp + 2400, l0, 32, nr, tmp) in
            let w1 = sys_write(2, tmp + 2400, buf_u64(l0, 0)) in
            let w2 = (let _edc_f52 = " has " in sys_write(2, _edc_f52, 5)) in
            let ul2 = ga_put64(l0, 0, 0) in
            let fa2 = ga_rm_app_u(tmp + 2400, l0, 32, nf, tmp) in
            let w3 = sys_write(2, tmp + 2400, buf_u64(l0, 0)) in
            let w4 = (let _edc_f53 = " columns (expected 10)" in sys_write(2, _edc_f53, 22)) in
            let ft = ga_rm_fail_tail() in
            let uerr = ga_put64(st, 80, 1) in
            st + ((adv + uf + ur + w0 + ul + fa + w1 + w2 + ul2 + fa2 + w3 + w4 + ft + uerr) & 0)
          ) : (
            let idoff = buf_u64(cs, 0) in let idlen = buf_u64(cl, 0) in
            let stoff = buf_u64(cs, 8) in let stlen = buf_u64(cl, 8) in
            let tpoff = buf_u64(cs, 16) in let tplen = buf_u64(cl, 16) in
            let shoff = buf_u64(cs, 48) in let shlen = buf_u64(cl, 48) in
            let vroff = buf_u64(cs, 56) in let vrlen = buf_u64(cl, 56) in
            let seen = buf_u64(st, 112) in let scnt = buf_u64(st, 88) in
            let ss = tmp + 2464 in
            let uss = ga_put64(ss, 0, seen) + ga_put64(ss, 8, idoff) + ga_put64(ss, 16, idlen) +
                      ga_put64(ss, 24, tmp + 1920) + ga_put64(ss, 32, 0) in
            let ssr = scnt > 0 ? iterate(ga_rm_seen_step, scnt, ss + (uss & 0), rbuf) : ss in
            buf_u64(ssr, 32) == 1 ? (
              let w0 = (let _edc_m54 = "ROADMAP_CONVERGENCE_GUARD_FAIL\n  WHAT: Duplicate roadmap id: " in sys_write(2, _edc_m54, 61)) in
              let w1 = sys_write(2, rbuf + idoff, idlen) in
              let ft = ga_rm_fail_tail() in
              let uerr = ga_put64(st, 80, 1) in
              st + ((adv + uf + ur + w0 + w1 + ft + uerr) & 0)
            ) : (
              scnt >= 2048 ? (
                let w0 = (let _edc_m55 = "ROADMAP_CONVERGENCE_GUARD_FAIL\n  WHAT: Duplicate index cap 2048 exceeded" in sys_write(2, _edc_m55, 72)) in
                let ft = ga_rm_fail_tail() in
                let uerr = ga_put64(st, 80, 1) in
                st + ((adv + uf + ur + w0 + ft + uerr) & 0)
              ) : (
              let useen = ga_put64(seen, scnt * 16, idoff) + ga_put64(seen, scnt * 16 + 8, idlen) + ga_put64(st, 88, scnt + 1) in
              let is_done = ((stlen) == 4 && buf_byte(rbuf, (stoff) + 0) == 68 && buf_byte(rbuf, (stoff) + 1) == 79 && buf_byte(rbuf, (stoff) + 2) == 78 && buf_byte(rbuf, (stoff) + 3) == 69) ? 1 : 0 in
              let is_inp  = ((stlen) == 11 && buf_byte(rbuf, (stoff) + 0) == 73 && buf_byte(rbuf, (stoff) + 1) == 78 && buf_byte(rbuf, (stoff) + 2) == 95 && buf_byte(rbuf, (stoff) + 3) == 80 && buf_byte(rbuf, (stoff) + 4) == 82 && buf_byte(rbuf, (stoff) + 5) == 79 && buf_byte(rbuf, (stoff) + 6) == 71 && buf_byte(rbuf, (stoff) + 7) == 82 && buf_byte(rbuf, (stoff) + 8) == 69 && buf_byte(rbuf, (stoff) + 9) == 83 && buf_byte(rbuf, (stoff) + 10) == 83) ? 1 : 0 in
              let is_rev  = ((stlen) == 6 && buf_byte(rbuf, (stoff) + 0) == 82 && buf_byte(rbuf, (stoff) + 1) == 69 && buf_byte(rbuf, (stoff) + 2) == 86 && buf_byte(rbuf, (stoff) + 3) == 73 && buf_byte(rbuf, (stoff) + 4) == 69 && buf_byte(rbuf, (stoff) + 5) == 87) ? 1 : 0 in
              let is_blk  = ((stlen) == 7 && buf_byte(rbuf, (stoff) + 0) == 66 && buf_byte(rbuf, (stoff) + 1) == 76 && buf_byte(rbuf, (stoff) + 2) == 79 && buf_byte(rbuf, (stoff) + 3) == 67 && buf_byte(rbuf, (stoff) + 4) == 75 && buf_byte(rbuf, (stoff) + 5) == 69 && buf_byte(rbuf, (stoff) + 6) == 68) ? 1 : 0 in
              let is_opn  = ((stlen) == 4 && buf_byte(rbuf, (stoff) + 0) == 79 && buf_byte(rbuf, (stoff) + 1) == 80 && buf_byte(rbuf, (stoff) + 2) == 69 && buf_byte(rbuf, (stoff) + 3) == 78) ? 1 : 0 in
              (is_done + is_inp + is_rev + is_blk + is_opn) == 0 ? (
                let w0 = (let _edc_m56 = "ROADMAP_CONVERGENCE_GUARD_FAIL\n  WHAT: Invalid status " in sys_write(2, _edc_m56, 54)) in
                let w1 = sys_write(2, rbuf + stoff, stlen) in
                let w2 = (let _edc_f57 = " on row " in sys_write(2, _edc_f57, 8)) in
                let w3 = sys_write(2, rbuf + idoff, idlen) in
                let w4 = (let _edc_f58 = " (allowed: DONE|IN_PROGRESS|REVIEW|BLOCKED|OPEN)" in sys_write(2, _edc_f58, 48)) in
                let ft = ga_rm_fail_tail() in
                let uerr = ga_put64(st, 80, 1) in
                st + ((adv + uf + ur + useen + w0 + w1 + w2 + w3 + w4 + ft + uerr) & 0)
              ) : (
                let uc = (is_done == 1 ? ga_put64(st, 32, buf_u64(st, 32) + 1) : 0) +
                         (is_inp  == 1 ? ga_put64(st, 40, buf_u64(st, 40) + 1) : 0) +
                         (is_rev  == 1 ? ga_put64(st, 48, buf_u64(st, 48) + 1) : 0) +
                         (is_blk  == 1 ? ga_put64(st, 56, buf_u64(st, 56) + 1) : 0) +
                         (is_opn  == 1 ? ga_put64(st, 64, buf_u64(st, 64) + 1) : 0) in
                let no_sha = (shlen == 0 || (shlen == 1 && buf_byte(rbuf, shoff) == 45)) ? 1 : 0 in
                let bad_done_sha = (is_done == 1 && no_sha == 1) ? 1 : 0 in
                let bad_done_vr = (is_done == 1 && bad_done_sha == 0 && ga_rm_bad_vref(rbuf, vroff, vrlen) == 1) ? 1 : 0 in
                bad_done_sha == 1 ? (
                  let w0 = (let _edc_m59 = "ROADMAP_CONVERGENCE_GUARD_FAIL\n  WHAT: DONE stage " in sys_write(2, _edc_m59, 50)) in
                  let w1 = sys_write(2, rbuf + idoff, idlen) in
                  let w2 = (let _edc_f60 = " missing required evidence_sha" in sys_write(2, _edc_f60, 30)) in
                  let ft = ga_rm_fail_tail() in
                  let uerr = ga_put64(st, 80, 1) in
                  st + ((adv + uf + ur + useen + uc + w0 + w1 + w2 + ft + uerr) & 0)
                ) :
                bad_done_vr == 1 ? (
                  let w0 = (let _edc_m61 = "ROADMAP_CONVERGENCE_GUARD_FAIL\n  WHAT: DONE stage " in sys_write(2, _edc_m61, 50)) in
                  let w1 = sys_write(2, rbuf + idoff, idlen) in
                  let w2 = (let _edc_f62 = " uses generic/empty verify_ref=" in sys_write(2, _edc_f62, 31)) in
                  let w3 = sys_write(2, rbuf + vroff, vrlen) in
                  let ft = ga_rm_fail_tail() in
                  let uerr = ga_put64(st, 80, 1) in
                  st + ((adv + uf + ur + useen + uc + w0 + w1 + w2 + w3 + ft + uerr) & 0)
                ) : (
                  let tp_err = (tplen > 0 && ga_rm_is_future(rbuf, tpoff, tplen) == 0) ?
                    ga_rm_check_target(rbuf, tpoff, tplen, idoff, idlen, tmp) : 0 in
                  tp_err != 0 ? (let uerr = ga_put64(st, 80, 1) in st + ((adv + uf + ur + useen + uc + uerr) & 0)) : (
                    let sh_err = no_sha == 0 ? ga_rm_check_sha(rbuf, shoff, shlen, idoff, idlen, tmp) : 0 in
                    sh_err != 0 ? (let uerr = ga_put64(st, 80, 1) in st + ((adv + uf + ur + useen + uc + uerr) & 0)) :
                    st + ((adv + uf + ur + useen + uc) & 0)
                  )
                )
              )
            )
          )
        )
      )
    )
  )
  );

/// Build expected "roadmap: DONE=<d> IN_PROGRESS=<i> REVIEW=<r> BLOCKED=<b> OPEN=<o>" line in dst.
effect(mmap) fn ga_rm_build_counts(dst:int, lptr:int, cap:int, st:int, tmp:int) -> int =
  let u0 = ga_put64(lptr, 0, 0) in
  let u1 = ga_append_b(dst, lptr, cap, 114) + ga_append_b(dst, lptr, cap, 111) + ga_append_b(dst, lptr, cap, 97) + ga_append_b(dst, lptr, cap, 100) + ga_append_b(dst, lptr, cap, 109) + ga_append_b(dst, lptr, cap, 97) + ga_append_b(dst, lptr, cap, 112) + ga_append_b(dst, lptr, cap, 58) + ga_append_b(dst, lptr, cap, 32) + ga_append_b(dst, lptr, cap, 68) + ga_append_b(dst, lptr, cap, 79) + ga_append_b(dst, lptr, cap, 78) + ga_append_b(dst, lptr, cap, 69) + ga_append_b(dst, lptr, cap, 61) in
  let u2 = ga_rm_app_u(dst, lptr, cap, buf_u64(st, 32), tmp) in
  let u3 = ga_append_b(dst, lptr, cap, 32) + ga_append_b(dst, lptr, cap, 73) + ga_append_b(dst, lptr, cap, 78) + ga_append_b(dst, lptr, cap, 95) + ga_append_b(dst, lptr, cap, 80) + ga_append_b(dst, lptr, cap, 82) + ga_append_b(dst, lptr, cap, 79) + ga_append_b(dst, lptr, cap, 71) + ga_append_b(dst, lptr, cap, 82) + ga_append_b(dst, lptr, cap, 69) + ga_append_b(dst, lptr, cap, 83) + ga_append_b(dst, lptr, cap, 83) + ga_append_b(dst, lptr, cap, 61) in
  let u4 = ga_rm_app_u(dst, lptr, cap, buf_u64(st, 40), tmp) in
  let u5 = ga_append_b(dst, lptr, cap, 32) + ga_append_b(dst, lptr, cap, 82) + ga_append_b(dst, lptr, cap, 69) + ga_append_b(dst, lptr, cap, 86) + ga_append_b(dst, lptr, cap, 73) + ga_append_b(dst, lptr, cap, 69) + ga_append_b(dst, lptr, cap, 87) + ga_append_b(dst, lptr, cap, 61) in
  let u6 = ga_rm_app_u(dst, lptr, cap, buf_u64(st, 48), tmp) in
  let u7 = ga_append_b(dst, lptr, cap, 32) + ga_append_b(dst, lptr, cap, 66) + ga_append_b(dst, lptr, cap, 76) + ga_append_b(dst, lptr, cap, 79) + ga_append_b(dst, lptr, cap, 67) + ga_append_b(dst, lptr, cap, 75) + ga_append_b(dst, lptr, cap, 69) + ga_append_b(dst, lptr, cap, 68) + ga_append_b(dst, lptr, cap, 61) in
  let u8 = ga_rm_app_u(dst, lptr, cap, buf_u64(st, 56), tmp) in
  let u9 = ga_append_b(dst, lptr, cap, 32) + ga_append_b(dst, lptr, cap, 79) + ga_append_b(dst, lptr, cap, 80) + ga_append_b(dst, lptr, cap, 69) + ga_append_b(dst, lptr, cap, 78) + ga_append_b(dst, lptr, cap, 61) in
  let u10 = ga_rm_app_u(dst, lptr, cap, buf_u64(st, 64), tmp) in
  (u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8 + u9 + u10) & 0;

/// Fail-closed pure-GS ROADMAP_CONVERGENCE_GUARD verifying schema, IDs, targets, SHAs, and boot parity.
effect(mmap, fs_ro, read, write, close, proc, exit_group) fn ga_roadmap_convergence_guard(ac:int, mem:int) -> int =
  ac != 2 ? (
    let w = (let _edc_m63 = "ROADMAP_CONVERGENCE_GUARD_FAIL\n  WHAT: unexpected extra argument(s)\n  WHY:  --roadmap-convergence-guard accepts no additional flags.\n  FIX:  run gs-atlas --roadmap-convergence-guard from repository root.\n" in sys_write(2, _edc_m63, 204)) in
    64 + (w & 0)
  ) : (
    let tmp = mem + 307200 in
    let uinit = ga_rm_init_strs(tmp) in
    let rfd = sys_openat(0 - 100, tmp + uinit, 131072, 0) in
    rfd < 0 ? 0 : (
      let bfd = sys_openat(0 - 100, tmp + 64, 131072, 0) in
      bfd < 0 ? (let cl = sys_close(rfd) in 0 + (cl & 0)) : (
        let rbuf = mem + 1048576 in let bbuf = mem + 5242880 in
        let st = mem + 262144 in let seen = mem + 266240 in
        let rlen = ga_og_read_all(rfd, rbuf, 4194304, tmp + 2560) in
        let blen = ga_og_read_all(bfd, bbuf, 1048576, tmp + 2560) in
        let ust = ga_put64(st, 0, 0) + ga_put64(st, 8, rlen) + ga_put64(st, 16, blen) +
                  ga_put64(st, 24, 0) + ga_put64(st, 32, 0) + ga_put64(st, 40, 0) +
                  ga_put64(st, 48, 0) + ga_put64(st, 56, 0) + ga_put64(st, 64, 0) +
                  ga_put64(st, 72, 0) + ga_put64(st, 80, 0) + ga_put64(st, 88, 0) +
                  ga_put64(st, 96, rbuf) + ga_put64(st, 104, bbuf) + ga_put64(st, 112, seen) +
                  ga_put64(st, 120, tmp) + ga_put64(st, 128, 0) + ga_put64(st, 136, 0) in
        let sr = iterate(ga_rm_line_step, 4096, st + (ust & 0), rbuf) in
        buf_u64(sr, 80) == 1 ? 1 : (
          buf_u64(sr, 0) < rlen ? (
            let w0 = (let _edc_m64 = "ROADMAP_CONVERGENCE_GUARD_FAIL\n  WHAT: Roadmap line iteration cap 4096 exceeded before EOF" in sys_write(2, _edc_m64, 90)) in
            ga_rm_fail_tail() + (w0 & 0)
          ) : (
          buf_u64(sr, 128) == 0 ? ga_rm_err_hdr() : (
            let cbuf = tmp + 1280 in let clp = tmp + 2624 in
            let ub = ga_rm_build_counts(cbuf, clp, 240, sr, tmp) in
            let clen = buf_u64(clp, 0) in
            let found = blen > 0 ? (ga_og_find(bbuf, blen, cbuf, clen, tmp + 2688) >= 0 ? 1 : 0) : 0 in
            found == 0 ? (
              let w0 = (let _edc_m65 = "ROADMAP_CONVERGENCE_GUARD_FAIL\n  WHAT: Boot counter drift in evolution/atlas-boot.txt (expected " in sys_write(2, _edc_m65, 96)) in
              let w1 = sys_write(2, cbuf, clen) in
              let w2 = (let _edc_f66 = ")\n  WHY:  Honest separate counters must match evolution/atlas-roadmap.tsv exactly (Invariant #2/#6).\n  FIX:  Update the snapshot line in evolution/atlas-boot.txt to match.\n" in sys_write(2, _edc_f66, 172)) in
              1 + ((ub + w0 + w1 + w2) & 0)
            ) : (
              let obuf = tmp + 2752 in let olp = tmp + 2624 in
              let uo0 = ga_put64(olp, 0, 0) in
              let uo1 = ga_append_b(obuf, olp, 256, 82) + ga_append_b(obuf, olp, 256, 79) + ga_append_b(obuf, olp, 256, 65) + ga_append_b(obuf, olp, 256, 68) + ga_append_b(obuf, olp, 256, 77) + ga_append_b(obuf, olp, 256, 65) + ga_append_b(obuf, olp, 256, 80) + ga_append_b(obuf, olp, 256, 95) + ga_append_b(obuf, olp, 256, 67) + ga_append_b(obuf, olp, 256, 79) + ga_append_b(obuf, olp, 256, 78) + ga_append_b(obuf, olp, 256, 86) + ga_append_b(obuf, olp, 256, 69) + ga_append_b(obuf, olp, 256, 82) + ga_append_b(obuf, olp, 256, 71) + ga_append_b(obuf, olp, 256, 69) + ga_append_b(obuf, olp, 256, 78) + ga_append_b(obuf, olp, 256, 67) + ga_append_b(obuf, olp, 256, 69) + ga_append_b(obuf, olp, 256, 95) + ga_append_b(obuf, olp, 256, 71) + ga_append_b(obuf, olp, 256, 85) + ga_append_b(obuf, olp, 256, 65) + ga_append_b(obuf, olp, 256, 82) + ga_append_b(obuf, olp, 256, 68) + ga_append_b(obuf, olp, 256, 61) + ga_append_b(obuf, olp, 256, 80) + ga_append_b(obuf, olp, 256, 65) + ga_append_b(obuf, olp, 256, 83) + ga_append_b(obuf, olp, 256, 83) + ga_append_b(obuf, olp, 256, 32) + ga_append_b(obuf, olp, 256, 114) + ga_append_b(obuf, olp, 256, 111) + ga_append_b(obuf, olp, 256, 119) + ga_append_b(obuf, olp, 256, 115) + ga_append_b(obuf, olp, 256, 61) in
              let uo2 = ga_rm_app_u(obuf, olp, 256, buf_u64(sr, 72), tmp) in
              let uo3 = ga_append_b(obuf, olp, 256, 32) in
              let uo4 = ga_append(obuf, olp, 256, cbuf, clen) in
              let uo5 = ga_append_b(obuf, olp, 256, 10) in
              let w0 = sys_write(1, obuf, buf_u64(olp, 0)) in
              0 + ((ub + uo0 + uo1 + uo2 + uo3 + uo4 + uo5 + w0) & 0)
            )
          )
        )
      )
    )
  )
  );

/// Single-byte executable-code hash step skipping // comments (including comment EOL) outside strings.
effect(mmap) fn ga_eh_step(acc:int, i:int, st:int) -> int =
  let n = buf_u64(st, 0) in
  let h = buf_u64(st, 8) in
  let ebytes = buf_u64(st, 16) in
  let in_str = buf_u64(st, 24) in
  let esc = buf_u64(st, 32) in
  let in_cmt = buf_u64(st, 40) in
  let buf = buf_u64(st, 48) in
  let c = buf_byte(buf, i) in
  in_cmt == 1 ? (
    (c == 10 ? ga_put64(st, 40, 0) : 0) + (acc & 0)
  ) :
  in_str == 1 ? (
    let nh = ((h * 1099511628211) + c + 1) & 9223372036854775807 in
    let u0 = ga_put64(st, 8, nh) in
    let u1 = ga_put64(st, 16, ebytes + 1) in
    let u2 = esc == 1 ? ga_put64(st, 32, 0) :
             c == 92 ? ga_put64(st, 32, 1) :
             c == 34 ? ga_put64(st, 24, 0) : 0 in
    (u0 + u1 + u2 + acc) & 0
  ) :
  (c == 47 && i + 1 < n && buf_byte(buf, i + 1) == 47) ? (
    ga_put64(st, 40, 1) + (acc & 0)
  ) : (
    let nh = ((h * 1099511628211) + c + 1) & 9223372036854775807 in
    let u0 = ga_put64(st, 8, nh) in
    let u1 = ga_put64(st, 16, ebytes + 1) in
    let u2 = c == 34 ? (ga_put64(st, 24, 1) + ga_put64(st, 32, 0)) : 0 in
    (u0 + u1 + u2 + acc) & 0
  );

/// Appends one nibble (0..15) as lowercase ASCII hex byte.
effect(mmap) fn ga_eh_app_nib(obuf:int, olp:int, cap:int, nib:int) -> int =
  let ch = nib < 10 ? (48 + nib) : (87 + nib) in
  ga_append_b(obuf, olp, cap, ch);

/// Appends 64-bit integer as 16 lowercase hex digits (MSB first).
effect(mmap) fn ga_eh_app_hex16(obuf:int, olp:int, cap:int, h:int) -> int =
  let u0 = ga_eh_app_nib(obuf, olp, cap, (h >> 60) & 15) in
  let u1 = ga_eh_app_nib(obuf, olp, cap, (h >> 56) & 15) in
  let u2 = ga_eh_app_nib(obuf, olp, cap, (h >> 52) & 15) in
  let u3 = ga_eh_app_nib(obuf, olp, cap, (h >> 48) & 15) in
  let u4 = ga_eh_app_nib(obuf, olp, cap, (h >> 44) & 15) in
  let u5 = ga_eh_app_nib(obuf, olp, cap, (h >> 40) & 15) in
  let u6 = ga_eh_app_nib(obuf, olp, cap, (h >> 36) & 15) in
  let u7 = ga_eh_app_nib(obuf, olp, cap, (h >> 32) & 15) in
  let u8 = ga_eh_app_nib(obuf, olp, cap, (h >> 28) & 15) in
  let u9 = ga_eh_app_nib(obuf, olp, cap, (h >> 24) & 15) in
  let u10 = ga_eh_app_nib(obuf, olp, cap, (h >> 20) & 15) in
  let u11 = ga_eh_app_nib(obuf, olp, cap, (h >> 16) & 15) in
  let u12 = ga_eh_app_nib(obuf, olp, cap, (h >> 12) & 15) in
  let u13 = ga_eh_app_nib(obuf, olp, cap, (h >> 8) & 15) in
  let u14 = ga_eh_app_nib(obuf, olp, cap, (h >> 4) & 15) in
  let u15 = ga_eh_app_nib(obuf, olp, cap, h & 15) in
  (u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8 + u9 + u10 + u11 + u12 + u13 + u14 + u15) & 0;

/// Read-only executable-code hash (O_RDONLY|O_NOFOLLOW=131072, 0 writes, skips // comments outside strings).
effect(mmap, fs_ro, read, write, close) fn ga_exec_hash(ac:int, mem:int) -> int =
  ac < 3 ? (
    let w = sys_write(2, "Usage: gs-atlas exec-hash <path.gs>\n", 36) in
    2 + (w & 0)
  ) : (
    let path = cli_argv_ptr(2) in
    let fd = sys_openat(0 - 100, path, 131072, 0) in
    fd < 0 ? (
      let w = (let _edc_m68 = "EXEC_HASH=FAIL reason=open_nofollow\n  WHAT: Cannot open target path without following symlinks.\n  WHY:  exec-hash enforces O_RDONLY|O_NOFOLLOW to prevent symlink redirection.\n  FIX:  Pass a regular readable .gs file path instead of a symlink or missing file.\n" in sys_write(2, _edc_m68, 259)) in
      2 + (w & 0)
    ) : (
      let cap = 67108864 in
      let fbuf = mem + 16777216 in
      let st = mem + 1024 in
      let n = ga_og_read_all(fd, fbuf, cap, st) in
      let _cl = sys_close(fd) in
      (n < 0 || n >= cap) ? (
        let w = (let _edc_m69 = "EXEC_HASH=FAIL reason=read_or_size\n  WHAT: Failed reading target file or file exceeds 64 MiB limit.\n  WHY:  exec-hash uses a bounded 64 MiB read buffer and fails closed on truncation.\n  FIX:  Verify file readability and keep target source file below 64 MiB.\n" in sys_write(2, _edc_m69, 258)) in
        2 + ((w + _cl) & 0)
      ) : (
        let z0 = ga_put64(st, 0, n) + ga_put64(st, 8, 6625525030059213605) + ga_put64(st, 16, 0) in
        let z1 = ga_put64(st, 24, 0) + ga_put64(st, 32, 0) + ga_put64(st, 40, 0) + ga_put64(st, 48, fbuf) in
        let _it = iterate(ga_eh_step, n, (z0 + z1 + _cl) & 0, st) in
        let h = buf_u64(st, 8) in
        let eb = buf_u64(st, 16) in
        let obuf = mem + 2048 in
        let olp = mem + 2560 in
        let tmp = mem + 2624 in
        let u0 = ga_put64(olp, 0, 0) in
        let u1 = ga_eh_app_hex16(obuf, olp, 256, h) in
        let w0 = sys_write(1, "EXEC_HASH=", 10) in
        let w1 = sys_write(1, obuf, buf_u64(olp, 0)) in
        let u2 = ga_put64(olp, 0, 0) in
        let u3 = ga_rm_app_u(obuf, olp, 256, eb, tmp) in
        let w2 = sys_write(1, " exec_bytes=", 12) in
        let w3 = sys_write(1, obuf, buf_u64(olp, 0)) in
        let w4 = sys_write(1, " doc_only_exec_hash_unchanged=1\n", 32) in
        0 + ((u0 + u1 + u2 + u3 + w0 + w1 + w2 + w3 + w4 + _it) & 0)
      )
    )
  );


// ============================================================================
// GS-ATLAS-ZERO-MD: Compact Graph Query Subcommands
// (callers, impact, contract, edit-target) — >8 MiB capable, zero-libc.
// ============================================================================

/// Check whether ebuf[pos..pos+13] equals "GS_STATE_DIR=".
effect(mmap) fn ga_z_env_eq_key(ebuf:int, pos:int, elen:int) -> int =
  (pos + 13 > elen) ? 0 :
  (buf_byte(ebuf, pos) == 71 && buf_byte(ebuf, pos + 1) == 83 && buf_byte(ebuf, pos + 2) == 95 &&
   buf_byte(ebuf, pos + 3) == 83 && buf_byte(ebuf, pos + 4) == 84 && buf_byte(ebuf, pos + 5) == 65 &&
   buf_byte(ebuf, pos + 6) == 84 && buf_byte(ebuf, pos + 7) == 69 && buf_byte(ebuf, pos + 8) == 95 &&
   buf_byte(ebuf, pos + 9) == 68 && buf_byte(ebuf, pos + 10) == 73 && buf_byte(ebuf, pos + 11) == 82 &&
   buf_byte(ebuf, pos + 12) == 61) ? 1 : 0;

/// Scan one byte of /proc/self/environ buffer for matching GS_STATE_DIR= entry.
effect(mmap) fn ga_z_env_scan_step(acc:int, k:int, ebuf:int) -> int =
  let st = acc / 1048576 in
  let pos = acc % 1048576 in
  (st == 1 || st == 3) ? acc :
  let elen = buf_u64(ebuf, 65520) in
  pos >= elen ? (3145728 + pos) :
  st == 2 ? (
    buf_byte(ebuf, pos) == 0 ? (pos + 1) : (2097152 + pos + 1)
  ) : (
    ga_z_env_eq_key(ebuf, pos, elen) == 1 ? (1048576 + pos + 13) :
    buf_byte(ebuf, pos) == 0 ? (pos + 1) : (2097152 + pos + 1)
  );

/// Copy one byte of env value up to NUL (stop marker encoded as negative offset).
effect(mmap) fn ga_z_env_cpy_step(acc:int, i:int, ebuf:int) -> int =
  acc < 0 ? acc :
  let start = buf_u64(ebuf, 65504) in
  let dst = buf_u64(ebuf, 65512) in
  let elen = buf_u64(ebuf, 65520) in
  (start + i >= elen) ? (0 - 1 - acc) :
  let ch = buf_byte(ebuf, start + i) in
  ch == 0 ? (0 - 1 - acc) :
  let u = buf_set_byte(dst, i, ch) in
  (acc + 1) + (u & 0);

/// Write "/atlas-<kind>.tsv" (NUL-terminated) at dst+off and return 0.
effect(mmap) fn ga_z_env_put_suffix(dst:int, off:int, kind:int) -> int =
  let u0 = buf_set_byte(dst, off + 0, 47) + buf_set_byte(dst, off + 1, 97) + buf_set_byte(dst, off + 2, 116) +
           buf_set_byte(dst, off + 3, 108) + buf_set_byte(dst, off + 4, 97) + buf_set_byte(dst, off + 5, 115) +
           buf_set_byte(dst, off + 6, 45) in
  let u1 = kind == 1 ? (
             buf_set_byte(dst, off + 7, 114) + buf_set_byte(dst, off + 8, 111) + buf_set_byte(dst, off + 9, 97) +
             buf_set_byte(dst, off + 10, 100) + buf_set_byte(dst, off + 11, 109) + buf_set_byte(dst, off + 12, 97) +
             buf_set_byte(dst, off + 13, 112)
           ) : (kind == 4 ? (
             buf_set_byte(dst, off + 7, 115) + buf_set_byte(dst, off + 8, 121) + buf_set_byte(dst, off + 9, 109) +
             buf_set_byte(dst, off + 10, 98) + buf_set_byte(dst, off + 11, 111) + buf_set_byte(dst, off + 12, 108) +
             buf_set_byte(dst, off + 13, 115)
           ) : (
             buf_set_byte(dst, off + 7, 99) + buf_set_byte(dst, off + 8, 97) + buf_set_byte(dst, off + 9, 108) +
             buf_set_byte(dst, off + 10, 108) + buf_set_byte(dst, off + 11, 101) + buf_set_byte(dst, off + 12, 114) +
             buf_set_byte(dst, off + 13, 115)
           )) in
  let u2 = buf_set_byte(dst, off + 14, 46) + buf_set_byte(dst, off + 15, 116) + buf_set_byte(dst, off + 16, 115) +
           buf_set_byte(dst, off + 17, 118) + buf_set_byte(dst, off + 18, 0) in
  (u0 + u1 + u2) & 0;

/// Write "/proc/self/environ" (NUL-terminated) into p.
effect(mmap) fn ga_z_proc_env_path(p:int) -> int =
  let u = buf_set_byte(p, 0, 47) + buf_set_byte(p, 1, 112) + buf_set_byte(p, 2, 114) + buf_set_byte(p, 3, 111) +
          buf_set_byte(p, 4, 99) + buf_set_byte(p, 5, 47) + buf_set_byte(p, 6, 115) + buf_set_byte(p, 7, 101) +
          buf_set_byte(p, 8, 108) + buf_set_byte(p, 9, 102) + buf_set_byte(p, 10, 47) + buf_set_byte(p, 11, 101) +
          buf_set_byte(p, 12, 110) + buf_set_byte(p, 13, 118) + buf_set_byte(p, 14, 105) + buf_set_byte(p, 15, 114) +
          buf_set_byte(p, 16, 111) + buf_set_byte(p, 17, 110) + buf_set_byte(p, 18, 0) in
  p + (u & 0);

/// Resolve $GS_STATE_DIR/atlas-<kind>.tsv from /proc/self/environ; returns dst or 0 if unset.
effect(mmap, fs_ro, read, close) fn ga_z_state_dir_path(dst:int, kind:int) -> int =
  let fd = sys_openat(0 - 100, ga_z_proc_env_path(dst), 131072, 0) in
  fd < 0 ? 0 : (
    let ebuf = sys_mmap_rw(65536) in
    let elen = sys_read(fd, ebuf, 65500) in
    let cl = sys_close(fd) in
    elen <= 0 ? (0 + (cl & 0)) : (
      let s0 = buf_set_u64(ebuf, 65520, elen) in
      let res = iterate(ga_z_env_scan_step, 65500, 0, ebuf + (s0 & 0)) in
      let st = res / 1048576 in
      let start = res % 1048576 in
      st != 1 ? 0 : (
        let s1 = buf_set_u64(ebuf, 65504, start) + buf_set_u64(ebuf, 65512, dst) in
        let raw = iterate(ga_z_env_cpy_step, 192, 0, ebuf + (s1 & 0)) in
        let vlen = raw < 0 ? (0 - 1 - raw) : raw in
        vlen <= 0 ? 0 : (
          let trim = (vlen > 1 && buf_byte(dst, vlen - 1) == 47) ? (vlen - 1) : vlen in
          let u = ga_z_env_put_suffix(dst, trim, kind) in
          dst + (u & 0)
        )
      )
    )
  );

/// Write ".gs-cache/atlas-callers.tsv" (NUL-terminated) into p.
effect(mmap) fn ga_z_gsd_callers_path(p:int) -> int =
  let u = buf_set_byte(p, 0, 46) + buf_set_byte(p, 1, 103) + buf_set_byte(p, 2, 115) + buf_set_byte(p, 3, 45) +
          buf_set_byte(p, 4, 99) + buf_set_byte(p, 5, 97) + buf_set_byte(p, 6, 99) + buf_set_byte(p, 7, 104) +
          buf_set_byte(p, 8, 101) + buf_set_byte(p, 9, 47) + buf_set_byte(p, 10, 97) + buf_set_byte(p, 11, 116) +
          buf_set_byte(p, 12, 108) + buf_set_byte(p, 13, 97) + buf_set_byte(p, 14, 115) + buf_set_byte(p, 15, 45) +
          buf_set_byte(p, 16, 99) + buf_set_byte(p, 17, 97) + buf_set_byte(p, 18, 108) + buf_set_byte(p, 19, 108) +
          buf_set_byte(p, 20, 101) + buf_set_byte(p, 21, 114) + buf_set_byte(p, 22, 115) + buf_set_byte(p, 23, 46) +
          buf_set_byte(p, 24, 116) + buf_set_byte(p, 25, 115) + buf_set_byte(p, 26, 118) + buf_set_byte(p, 27, 0) in
  p + (u & 0);

/// Write ".gs-cache/atlas-symbols.tsv" (NUL-terminated) into p.
effect(mmap) fn ga_z_gsd_symbols_path(p:int) -> int =
  let u = buf_set_byte(p, 0, 46) + buf_set_byte(p, 1, 103) + buf_set_byte(p, 2, 115) + buf_set_byte(p, 3, 45) +
          buf_set_byte(p, 4, 99) + buf_set_byte(p, 5, 97) + buf_set_byte(p, 6, 99) + buf_set_byte(p, 7, 104) +
          buf_set_byte(p, 8, 101) + buf_set_byte(p, 9, 47) + buf_set_byte(p, 10, 97) + buf_set_byte(p, 11, 116) +
          buf_set_byte(p, 12, 108) + buf_set_byte(p, 13, 97) + buf_set_byte(p, 14, 115) + buf_set_byte(p, 15, 45) +
          buf_set_byte(p, 16, 115) + buf_set_byte(p, 17, 121) + buf_set_byte(p, 18, 109) + buf_set_byte(p, 19, 98) +
          buf_set_byte(p, 20, 111) + buf_set_byte(p, 21, 108) + buf_set_byte(p, 22, 115) + buf_set_byte(p, 23, 46) +
          buf_set_byte(p, 24, 116) + buf_set_byte(p, 25, 115) + buf_set_byte(p, 26, 118) + buf_set_byte(p, 27, 0) in
  p + (u & 0);

/// Open evolution/atlas-callers.tsv when CWD has .git, else $GS_STATE_DIR/atlas-callers.tsv or .gs-cache/atlas-callers.tsv.
effect(mmap, fs_ro, read, close) fn ga_z_open_callers(mem:int) -> int =
  let fd = ga_cwd_has_git(mem + 2048) == 1 ? sys_openat(0 - 100, ga_path_kind(mem + 2048, 5), 131072, 0) : (0 - 1) in
  fd >= 0 ? fd : (let sp = ga_z_state_dir_path(mem + 2112, 5) in sys_openat(0 - 100, sp != 0 ? sp : ga_z_gsd_callers_path(mem + 2112), 131072, 0));

/// Open evolution/atlas-symbols.tsv when CWD has .git, else $GS_STATE_DIR/atlas-symbols.tsv or .gs-cache/atlas-symbols.tsv.
effect(mmap, fs_ro, read, close) fn ga_z_open_symbols(mem:int) -> int =
  let fd = ga_cwd_has_git(mem + 2048) == 1 ? sys_openat(0 - 100, ga_path_kind(mem + 2048, 4), 131072, 0) : (0 - 1) in
  fd >= 0 ? fd : (let sp = ga_z_state_dir_path(mem + 2112, 4) in sys_openat(0 - 100, sp != 0 ? sp : ga_z_gsd_symbols_path(mem + 2112), 131072, 0));

/// Write ".gs-cache/atlas-roadmap.tsv" (NUL-terminated) into p.
effect(mmap) fn ga_z_gsd_roadmap_path(p:int) -> int =
  let u = buf_set_byte(p, 0, 46) + buf_set_byte(p, 1, 103) + buf_set_byte(p, 2, 115) + buf_set_byte(p, 3, 45) +
          buf_set_byte(p, 4, 99) + buf_set_byte(p, 5, 97) + buf_set_byte(p, 6, 99) + buf_set_byte(p, 7, 104) +
          buf_set_byte(p, 8, 101) + buf_set_byte(p, 9, 47) + buf_set_byte(p, 10, 97) + buf_set_byte(p, 11, 116) +
          buf_set_byte(p, 12, 108) + buf_set_byte(p, 13, 97) + buf_set_byte(p, 14, 115) + buf_set_byte(p, 15, 45) +
          buf_set_byte(p, 16, 114) + buf_set_byte(p, 17, 111) + buf_set_byte(p, 18, 97) + buf_set_byte(p, 19, 100) +
          buf_set_byte(p, 20, 109) + buf_set_byte(p, 21, 97) + buf_set_byte(p, 22, 112) + buf_set_byte(p, 23, 46) +
          buf_set_byte(p, 24, 116) + buf_set_byte(p, 25, 115) + buf_set_byte(p, 26, 118) + buf_set_byte(p, 27, 0) in
  p + (u & 0);

/// Open evolution/atlas-roadmap.tsv when CWD has .git, else $GS_STATE_DIR/atlas-roadmap.tsv or .gs-cache/atlas-roadmap.tsv.
effect(mmap, fs_ro, read, close) fn ga_z_open_roadmap(mem:int) -> int =
  let fd = ga_cwd_has_git(mem + 2048) == 1 ? sys_openat(0 - 100, ga_path_kind(mem + 2048, 1), 131072, 0) : (0 - 1) in
  fd >= 0 ? fd : (let sp = ga_z_state_dir_path(mem + 2112, 1) in sys_openat(0 - 100, sp != 0 ? sp : ga_z_gsd_roadmap_path(mem + 2112), 131072, 0));

/// Byte-equality step comparing buf[p1+i] against buf2[p2+i].
effect(mmap) fn ga_z_eq_step(ok:int, i:int, st:int) -> int =
  ok == 0 ? 0 : (buf_byte(buf_u64(st, 0), i) == buf_byte(buf_u64(st, 8), i) ? 1 : 0);

/// Fast exact equality for two byte slices (rejects on len, first byte, last byte first).
effect(mmap) fn ga_z_eq(p1:int, l1:int, p2:int, l2:int, sc:int) -> int =
  l1 != l2 ? 0 :
  l1 <= 0 ? 1 :
  buf_byte(p1, 0) != buf_byte(p2, 0) ? 0 :
  (l1 > 1 && buf_byte(p1, l1 - 1) != buf_byte(p2, l1 - 1)) ? 0 : (
    let u = ga_put64(sc, 0, p1) + ga_put64(sc, 8, p2) in
    iterate(ga_z_eq_step, l1, 1 + (u & 0), sc)
  );

/// Check whether slice p1[0..l1) starts with prefix p2[0..l2).
effect(mmap) fn ga_z_starts_with(p1:int, l1:int, p2:int, l2:int, sc:int) -> int =
  l1 < l2 ? 0 : ga_z_eq(p1, l2, p2, l2, sc);

/// FNV-1a hash step for byte slice.
effect(mmap) fn ga_z_fnv_step(h:int, i:int, p:int) -> int =
  ((h ^ buf_byte(p, i)) * 1099511628211) & 4611686018427387903;

/// Compute bounded 62-bit FNV-1a hash of byte slice p[0..n).
effect(mmap) fn ga_z_fnv(p:int, n:int) -> int =
  n <= 0 ? 1469598103934665603 : iterate(ga_z_fnv_step, n, 1469598103934665603, p);

/// Probe step for open-addressing slice hash set (16 bytes/slot: off+1, len).
effect(mmap) fn ga_z_set_step(st:int, probe:int, dummy:int) -> int =
  buf_u64(st, 48) != 0 ? st : (
    let tbl = buf_u64(st, 0) in let mask = buf_u64(st, 8) in
    let slot = ((buf_u64(st, 40) + probe) & mask) * 16 in
    let eo = buf_u64(tbl, slot) in
    let el = buf_u64(tbl, slot + 8) in
    eo == 0 ? (
      buf_u64(st, 56) == 1 ? (
        let base = buf_u64(st, 16) in let p = buf_u64(st, 24) in let n = buf_u64(st, 32) in
        let u = ga_put64(tbl, slot, (p - base) + 1) + ga_put64(tbl, slot + 8, n) + ga_put64(st, 48, 2) in
        st + (u & 0)
      ) : (let u = ga_put64(st, 48, 3) in st + (u & 0))
    ) : (
      let base = buf_u64(st, 16) in let p = buf_u64(st, 24) in let n = buf_u64(st, 32) in
      let sc = buf_u64(st, 64) in
      ga_z_eq(base + (eo - 1), el, p, n, sc) == 1 ? (
        let u = ga_put64(st, 48, 1) in st + (u & 0)
      ) : st
    )
  );

/// Lookup (insert=0) or insert (insert=1) slice p[0..n) inside base in open-addressing set tbl.
effect(mmap) fn ga_z_set_op(tbl:int, base:int, p:int, n:int, insert:int, sc:int) -> int =
  let h = ga_z_fnv(p, n) in
  let st = sc + 128 in
  let u = ga_put64(st, 0, tbl) + ga_put64(st, 8, 4095) + ga_put64(st, 16, base) +
          ga_put64(st, 24, p) + ga_put64(st, 32, n) + ga_put64(st, 40, h) +
          ga_put64(st, 48, 0) + ga_put64(st, 56, insert) + ga_put64(st, 64, sc) in
  let r = iterate(ga_z_set_step, 128, st + (u & 0), 0) in
  buf_u64(r, 48);

/// Clear u64 array of count words starting at ptr.
effect(mmap) fn ga_z_zero_step(ptr:int, i:int, dummy:int) -> int =
  let u = ga_put64(ptr, i * 8, 0) in ptr + (u & 0);

/// Extract length of path prefix before ':' in loc[0..llen).
effect(mmap) fn ga_z_loc_file_len(loc:int, llen:int, sc:int) -> int =
  let c = ga_find_ch(loc, 0, llen, 58, sc) in c < 0 ? llen : c;

/// Scan step for `gs-atlas callers <symbol>`.
effect(mmap) fn ga_z_callers_step(st:int, i:int, fbuf:int) -> int =
  let pos = buf_u64(st, 0) in let flen = buf_u64(st, 8) in
  pos >= flen ? st : (
    let sc = buf_u64(st, 64) in
    let nl = ga_z_find_nl(fbuf, pos, flen, sc) in
    let le = nl < 0 ? flen : nl in
    let npos = nl < 0 ? flen : (nl + 1) in
    let hit = (le <= pos || buf_byte(fbuf, pos) == 35) ? 0 : (
      let t1 = ga_find_ch(fbuf, pos, le, 9, sc) in
      t1 < 0 ? 0 : (
        let cl = t1 - pos in
        ga_z_eq(fbuf + pos, cl, buf_u64(st, 16), buf_u64(st, 24), sc) == 1 ? (
          let cnt = buf_u64(st, 32) in let shown = buf_u64(st, 40) in
          let obuf = buf_u64(st, 48) in let olp = buf_u64(st, 56) in
          let rest_p = fbuf + t1 + 1 in let rest_l = le - (t1 + 1) in
          let ua = shown < 50 ? (ga_append(obuf, olp, 32000, rest_p, rest_l) + ga_append_b(obuf, olp, 32000, 10)) : 0 in
          let ub = ga_put64(st, 32, cnt + 1) + ga_put64(st, 40, shown < 50 ? (shown + 1) : shown) in
          1 + ((ua + ub) & 0)
        ) : 0
      )
    ) in
    let u = ga_put64(st, 0, npos) in
    st + ((hit + u) & 0)
  );

/// Execute `gs-atlas callers <symbol>` returning compact exact caller list.
effect(mmap, fs_ro, read, write, close) fn ga_do_callers(ac:int, mem:int) -> int =
  ac < 3 ? (let w = sys_write(2, "Usage: gs-atlas callers <symbol>\n", 33) in 2 + (w & 0)) : (
    let q = cli_argv_ptr(2) in let qlen = ga_strlen(q, 128, mem + 256) in
    qlen <= 0 ? 2 : (
      let fd = ga_z_open_callers(mem) in
      fd < 0 ? (
        let w = (let _edc_m71 = "CALLERS=FAIL\n  WHAT: Missing atlas-callers.tsv.\n  WHY:  callers requires evolution/atlas-callers.tsv or $GS_STATE_DIR/atlas-callers.tsv.\n  FIX:  Run gs-atlas sync to generate evolution/atlas-callers.tsv.\n" in sys_write(2, _edc_m71, 204)) in
        1 + (w & 0)
      ) : (
        let fbuf = mem + 1048576 in let st = mem + 8192 in
        let obuf = mem + 16384 in let olp = mem + 49152 in
        let tmp = mem + 49216 in let sc = mem + 49600 in
        let flen = ga_og_read_all(fd, fbuf, 67108864, sc) in
        let uz = ga_put64(olp, 0, 0) + ga_put64(st, 0, 0) + ga_put64(st, 8, flen) +
                 ga_put64(st, 16, q) + ga_put64(st, 24, qlen) + ga_put64(st, 32, 0) +
                 ga_put64(st, 40, 0) + ga_put64(st, 48, obuf) + ga_put64(st, 56, olp) +
                 ga_put64(st, 64, sc) in
        let r = iterate(ga_z_callers_step, 500000, st + (uz & 0), fbuf) in
        let cnt = buf_u64(r, 32) in let shown = buf_u64(r, 40) in
        let hbuf = mem + 50176 in let hlp = mem + 51200 in
        let uh0 = ga_put64(hlp, 0, 0) + ga_append_b(hbuf, hlp, 512, 67) + ga_append_b(hbuf, hlp, 512, 65) + ga_append_b(hbuf, hlp, 512, 76) + ga_append_b(hbuf, hlp, 512, 76) + ga_append_b(hbuf, hlp, 512, 69) + ga_append_b(hbuf, hlp, 512, 82) + ga_append_b(hbuf, hlp, 512, 83) + ga_append_b(hbuf, hlp, 512, 61) +
                  ga_rm_app_u(hbuf, hlp, 512, cnt, tmp) + ga_append_b(hbuf, hlp, 512, 32) + ga_append_b(hbuf, hlp, 512, 115) + ga_append_b(hbuf, hlp, 512, 121) + ga_append_b(hbuf, hlp, 512, 109) + ga_append_b(hbuf, hlp, 512, 98) + ga_append_b(hbuf, hlp, 512, 111) + ga_append_b(hbuf, hlp, 512, 108) + ga_append_b(hbuf, hlp, 512, 61) +
                  ga_append(hbuf, hlp, 512, q, qlen) + ga_append_b(hbuf, hlp, 512, 10) in
        let w0 = sys_write(1, hbuf, buf_u64(hlp, 0)) in
        let w1 = sys_write(1, obuf, buf_u64(olp, 0)) in
        let w2 = cnt > shown ? (
          let ut = ga_put64(hlp, 0, 0) + ga_append_b(hbuf, hlp, 512, 84) + ga_append_b(hbuf, hlp, 512, 82) + ga_append_b(hbuf, hlp, 512, 85) + ga_append_b(hbuf, hlp, 512, 78) + ga_append_b(hbuf, hlp, 512, 67) + ga_append_b(hbuf, hlp, 512, 65) + ga_append_b(hbuf, hlp, 512, 84) + ga_append_b(hbuf, hlp, 512, 69) + ga_append_b(hbuf, hlp, 512, 68) + ga_append_b(hbuf, hlp, 512, 61) +
                   ga_rm_app_u(hbuf, hlp, 512, cnt - shown, tmp) + ga_append_b(hbuf, hlp, 512, 10) in
          sys_write(1, hbuf, buf_u64(hlp, 0)) + (ut & 0)
        ) : 0 in
        0 + ((uh0 + w0 + w1 + w2) & 0)
      )
    )
  );

/// Hash-chained d=1/d=2 edge walk step for `gs-atlas impact` using shared graph engine.
/// st: [0]=eidx [8]=qptr [16]=qlen [24]=direct [32]=edges [40]=nodes [48]=files
///     [56]=d1_tbl [64]=node_tbl [72]=file_tbl [80]=d1_buf [88]=d1_lp [96]=d1_shown
///     [104]=d2_buf [112]=d2_lp [120]=d2_shown [128]=d1q [136]=d1q_cnt [144]=cbuf
///     [152]=edges_arr [160]=sc [168]=eqsc [176]=hop (1 or 2) [184]=htc
effect(mmap) fn ga_imp_impact_edge_step(st:int, _i:int, _u:int) -> int =
  let eidx = buf_u64(st, 0) in
  eidx <= 0 ? st : (
    let eo = buf_u64(st, 152) + ((eidx - 1) * 40) in
    let kpk = buf_u64(eo, 0) in let vpk = buf_u64(eo, 8) in let lpk = buf_u64(eo, 16) in
    let nxt = buf_u64(eo, 24) in
    let un = ga_put64(st, 0, nxt) in
    let cbuf = buf_u64(st, 144) in let sc = buf_u64(st, 160) in let eqsc = buf_u64(st, 168) in
    let qlen = buf_u64(st, 16) in
    (ga_imp_len(kpk) != qlen || ga_imp_eq(cbuf + ga_imp_off(kpk), buf_u64(st, 8), qlen, eqsc) == 0) ? (st + (un & 0)) : (
      let voff = ga_imp_off(vpk) in let vlen = ga_imp_len(vpk) in
      let loff = ga_imp_off(lpk) in let llen = ga_imp_len(lpk) in
      let fl_l = ga_z_loc_file_len(cbuf + loff, llen, eqsc) in
      let hop = buf_u64(st, 176) in
      let rn = ga_imp_vis_add(buf_u64(st, 64), cbuf, voff, vlen, sc) in
      let rf = ga_imp_vis_add(buf_u64(st, 72), cbuf, loff, fl_l, sc) in
      let u1 = hop == 1 ? (
        let rd1 = ga_imp_vis_add(buf_u64(st, 56), cbuf, voff, vlen, sc) in
        let qc = buf_u64(st, 136) in
        let uq = (rd1 == 1 && qc < 4096) ? (
          let qo = buf_u64(st, 128) + (qc * 16) in
          ga_put64(qo, 0, voff) + ga_put64(qo, 8, vlen) + ga_put64(st, 136, qc + 1)
        ) : 0 in
        let lst = buf_u64(st, 96) in
        let ua = (rd1 == 1 && lst < 12) ? (
          let db = buf_u64(st, 80) in let dlp = buf_u64(st, 88) in
          (lst > 0 ? ga_append_b(db, dlp, 2048, 44) : 0) + ga_append(db, dlp, 2048, cbuf + voff, vlen) +
          ga_put64(st, 96, lst + 1)
        ) : 0 in
        ga_put64(st, 24, buf_u64(st, 24) + 1) + uq + ua
      ) : (
        let lst2 = buf_u64(st, 120) in
        (rn == 1 && lst2 < 12) ? (
          let db2 = buf_u64(st, 104) in let dlp2 = buf_u64(st, 112) in
          (lst2 > 0 ? ga_append_b(db2, dlp2, 2048, 44) : 0) + ga_append(db2, dlp2, 2048, cbuf + voff, vlen) +
          ga_put64(st, 120, lst2 + 1)
        ) : 0
      ) in
      let ub = ga_put64(st, 32, buf_u64(st, 32) + 1) +
               ga_put64(st, 40, buf_u64(st, 40) + (rn == 1 ? 1 : 0)) +
               ga_put64(st, 48, buf_u64(st, 48) + (rf == 1 ? 1 : 0)) in
      st + ((un + u1 + ub) & 0)
    )
  );

/// Walk hop-2 reverse callers for each unique d=1 caller in d1q[i].
effect(mmap) fn ga_imp_impact_p2_node_step(st:int, i:int, _u:int) -> int =
  i >= buf_u64(st, 136) ? st : (
    let cbuf = buf_u64(st, 144) in
    let qo = buf_u64(st, 128) + (i * 16) in
    let uptr = cbuf + buf_u64(qo, 0) in let ulen = buf_u64(qo, 8) in
    let h = ga_hash_slice(uptr, ulen) & 65535 in
    let eidx = buf_u64(buf_u64(st, 184), h * 8) in
    eidx <= 0 ? st : (
      let u = ga_put64(st, 0, eidx) + ga_put64(st, 8, uptr) + ga_put64(st, 16, ulen) + ga_put64(st, 176, 2) in
      iterate(ga_imp_impact_edge_step, 4096, st + (u & 0), 0)
    )
  );

/// Execute `gs-atlas impact <symbol>` on the shared hash-chained graph engine (deduplicated 2-hop blast radius).
effect(mmap, fs_ro, fs_rw, fstat, read, write, fsync, close, rename, unlinkat) fn ga_do_impact(ac:int, mem:int) -> int =
  ac < 3 ? (let w = sys_write(2, "Usage: gs-atlas impact <symbol>\n", 32) in 2 + (w & 0)) : (
    let q = cli_argv_ptr(2) in let qlen = ga_strlen(q, 128, mem + 256) in
    qlen <= 0 ? 2 : (
      let fd0 = ga_cwd_has_git(mem + 2048) == 1 ? sys_openat(0 - 100, ga_path_kind(mem + 2048, 5), 131072, 0) : (0 - 1) in
      let use_gsd = fd0 < 0 ? 1 : 0 in
      let fd = fd0 >= 0 ? fd0 : (let sp = ga_z_state_dir_path(mem + 2112, 5) in sys_openat(0 - 100, sp != 0 ? sp : ga_z_gsd_callers_path(mem + 2112), 131072, 0)) in
      fd < 0 ? (
        let w = (let _edc_m73 = "IMPACT=FAIL\n  WHAT: Missing atlas-callers.tsv.\n  WHY:  impact requires evolution/atlas-callers.tsv or $GS_STATE_DIR/atlas-callers.tsv.\n  FIX:  Run gs-atlas sync to generate evolution/atlas-callers.tsv.\n" in sys_write(2, _edc_m73, 202)) in
        1 + (w & 0)
      ) : (
        let cbuf = mem + 8392704 in let cn = sys_read(fd, cbuf, 16777000) in let fst_ok = sys_fstat(fd, mem + 26214784) == 0 ? 1 : 0 in let ccl = sys_close(fd) in
        let edges = mem + 31461376 in let htc = mem + 39849984 in
        let d1q = mem + 40898560 in
        let d1_tbl = mem + 41029632 in let node_tbl = mem + 41160704 in let file_tbl = mem + 41291776 in
        let st = mem + 8192 in
        let d1_buf = mem + 327680 in let d1_lp = mem + 331776 in
        let d2_buf = mem + 335872 in let d2_lp = mem + 339968 in
        let hbuf = mem + 50176 in let hlp = mem + 51200 in
        let tmp = mem + 49216 in let sc = mem + 49600 in let eqsc = mem + 49920 in
        let pr = ga_cal_idx_load_or_build(mem, cbuf, cn, use_gsd, sc, fst_ok) in
        let h0 = ga_hash_slice(q, qlen) & 65535 in
        let e0 = buf_u64(htc, h0 * 8) in
        let us = ga_put64(d1_lp, 0, 0) + ga_put64(d2_lp, 0, 0) +
                 ga_put64(st, 0, e0) + ga_put64(st, 8, q) + ga_put64(st, 16, qlen) +
                 ga_put64(st, 24, 0) + ga_put64(st, 32, 0) + ga_put64(st, 40, 0) + ga_put64(st, 48, 0) +
                 ga_put64(st, 56, d1_tbl) + ga_put64(st, 64, node_tbl) + ga_put64(st, 72, file_tbl) +
                 ga_put64(st, 80, d1_buf) + ga_put64(st, 88, d1_lp) + ga_put64(st, 96, 0) +
                 ga_put64(st, 104, d2_buf) + ga_put64(st, 112, d2_lp) + ga_put64(st, 120, 0) +
                 ga_put64(st, 128, d1q) + ga_put64(st, 136, 0) + ga_put64(st, 144, cbuf) +
                 ga_put64(st, 152, edges) + ga_put64(st, 160, sc) + ga_put64(st, 168, eqsc) +
                 ga_put64(st, 176, 1) + ga_put64(st, 184, htc) in
        let r1 = e0 > 0 ? iterate(ga_imp_impact_edge_step, 4096, st + ((pr + us) & 0), 0) : (st + ((pr + us) & 0)) in
        let d1q_n = buf_u64(r1, 136) in
        let r2 = d1q_n > 0 ? iterate(ga_imp_impact_p2_node_step, d1q_n, r1, 0) : r1 in
        let uh = ga_put64(hlp, 0, 0) +
                 ga_append_b(hbuf, hlp, 512, 73) + ga_append_b(hbuf, hlp, 512, 77) + ga_append_b(hbuf, hlp, 512, 80) + ga_append_b(hbuf, hlp, 512, 65) + ga_append_b(hbuf, hlp, 512, 67) + ga_append_b(hbuf, hlp, 512, 84) + ga_append_b(hbuf, hlp, 512, 32) + ga_append_b(hbuf, hlp, 512, 115) + ga_append_b(hbuf, hlp, 512, 121) + ga_append_b(hbuf, hlp, 512, 109) + ga_append_b(hbuf, hlp, 512, 98) + ga_append_b(hbuf, hlp, 512, 111) + ga_append_b(hbuf, hlp, 512, 108) + ga_append_b(hbuf, hlp, 512, 61) + ga_append(hbuf, hlp, 512, q, qlen) +
                 ga_append_b(hbuf, hlp, 512, 32) + ga_append_b(hbuf, hlp, 512, 100) + ga_append_b(hbuf, hlp, 512, 61) + ga_append_b(hbuf, hlp, 512, 50) + ga_append_b(hbuf, hlp, 512, 32) + ga_append_b(hbuf, hlp, 512, 100) + ga_append_b(hbuf, hlp, 512, 105) + ga_append_b(hbuf, hlp, 512, 114) + ga_append_b(hbuf, hlp, 512, 101) + ga_append_b(hbuf, hlp, 512, 99) + ga_append_b(hbuf, hlp, 512, 116) + ga_append_b(hbuf, hlp, 512, 61) + ga_rm_app_u(hbuf, hlp, 512, buf_u64(r2, 24), tmp) +
                 ga_append_b(hbuf, hlp, 512, 32) + ga_append_b(hbuf, hlp, 512, 110) + ga_append_b(hbuf, hlp, 512, 111) + ga_append_b(hbuf, hlp, 512, 100) + ga_append_b(hbuf, hlp, 512, 101) + ga_append_b(hbuf, hlp, 512, 115) + ga_append_b(hbuf, hlp, 512, 61) + ga_rm_app_u(hbuf, hlp, 512, buf_u64(r2, 40), tmp) +
                 ga_append_b(hbuf, hlp, 512, 32) + ga_append_b(hbuf, hlp, 512, 101) + ga_append_b(hbuf, hlp, 512, 100) + ga_append_b(hbuf, hlp, 512, 103) + ga_append_b(hbuf, hlp, 512, 101) + ga_append_b(hbuf, hlp, 512, 115) + ga_append_b(hbuf, hlp, 512, 61) + ga_rm_app_u(hbuf, hlp, 512, buf_u64(r2, 32), tmp) +
                 ga_append_b(hbuf, hlp, 512, 32) + ga_append_b(hbuf, hlp, 512, 102) + ga_append_b(hbuf, hlp, 512, 105) + ga_append_b(hbuf, hlp, 512, 108) + ga_append_b(hbuf, hlp, 512, 101) + ga_append_b(hbuf, hlp, 512, 115) + ga_append_b(hbuf, hlp, 512, 61) + ga_rm_app_u(hbuf, hlp, 512, buf_u64(r2, 48), tmp) +
                 ga_append_b(hbuf, hlp, 512, 10) in
        let w0 = sys_write(1, hbuf, buf_u64(hlp, 0)) in
        let d1l = buf_u64(d1_lp, 0) in
        let w1 = d1l > 0 ? (sys_write(1, "D1: ", 4) + sys_write(1, d1_buf, d1l) + sys_write(1, "\n", 1)) : 0 in
        let d2l = buf_u64(d2_lp, 0) in
        let w2 = d2l > 0 ? (sys_write(1, "D2: ", 4) + sys_write(1, d2_buf, d2l) + sys_write(1, "\n", 1)) : 0 in
        0 + ((ccl + uh + w0 + w1 + w2) & 0)
      )
    )
  );

/// Scan step for `gs-atlas contract <symbol>` over evolution/atlas-symbols.tsv.
effect(mmap) fn ga_z_contract_step(st:int, i:int, fbuf:int) -> int =
  let pos = buf_u64(st, 0) in let flen = buf_u64(st, 8) in
  (pos >= flen || buf_u64(st, 32) >= 5) ? st : (
    let sc = buf_u64(st, 56) in
    let nl = ga_z_find_nl(fbuf, pos, flen, sc) in
    let le = nl < 0 ? flen : nl in
    let npos = nl < 0 ? flen : (nl + 1) in
    let hit = (le <= pos || buf_byte(fbuf, pos) == 35) ? 0 : (
      let t1 = ga_find_ch(fbuf, pos, le, 9, sc) in
      t1 < 0 ? 0 : (
        let t2 = ga_find_ch(fbuf, t1 + 1, le, 9, sc) in
        t2 < 0 ? 0 : (
          ga_z_eq(fbuf + t1 + 1, t2 - (t1 + 1), buf_u64(st, 16), buf_u64(st, 24), sc) == 0 ? 0 : (
            let t3 = ga_find_ch(fbuf, t2 + 1, le, 9, sc) in
            let t4 = t3 < 0 ? (0 - 1) : ga_find_ch(fbuf, t3 + 1, le, 9, sc) in
            let obuf = buf_u64(st, 40) in let olp = buf_u64(st, 48) in
            let ua = ga_append_b(obuf, olp, 32000, 67) + ga_append_b(obuf, olp, 32000, 79) + ga_append_b(obuf, olp, 32000, 78) + ga_append_b(obuf, olp, 32000, 84) + ga_append_b(obuf, olp, 32000, 82) + ga_append_b(obuf, olp, 32000, 65) + ga_append_b(obuf, olp, 32000, 67) + ga_append_b(obuf, olp, 32000, 84) + ga_append_b(obuf, olp, 32000, 32) +
                     ga_append(obuf, olp, 32000, fbuf + pos, t1 - pos) +
                     ga_append_b(obuf, olp, 32000, 32) +
                     ga_append(obuf, olp, 32000, fbuf + t1 + 1, t2 - (t1 + 1)) +
                     ga_append_b(obuf, olp, 32000, 32) +
                     (t3 >= 0 ? ga_append(obuf, olp, 32000, fbuf + t2 + 1, t3 - (t2 + 1)) : 0) +
                     ga_append_b(obuf, olp, 32000, 32) + ga_append_b(obuf, olp, 32000, 101) + ga_append_b(obuf, olp, 32000, 102) + ga_append_b(obuf, olp, 32000, 102) + ga_append_b(obuf, olp, 32000, 101) + ga_append_b(obuf, olp, 32000, 99) + ga_append_b(obuf, olp, 32000, 116) + ga_append_b(obuf, olp, 32000, 61) +
                     (t3 >= 0 && t4 >= 0 ? ga_append(obuf, olp, 32000, fbuf + t3 + 1, t4 - (t3 + 1)) : ga_append_b(obuf, olp, 32000, 45)) +
                     ga_append_b(obuf, olp, 32000, 10) + ga_append_b(obuf, olp, 32000, 100) + ga_append_b(obuf, olp, 32000, 111) + ga_append_b(obuf, olp, 32000, 99) + ga_append_b(obuf, olp, 32000, 58) + ga_append_b(obuf, olp, 32000, 32) +
                     (t4 >= 0 ? ga_append(obuf, olp, 32000, fbuf + t4 + 1, le - (t4 + 1)) : ga_append_b(obuf, olp, 32000, 45)) +
                     ga_append_b(obuf, olp, 32000, 10) +
                     ga_put64(st, 32, buf_u64(st, 32) + 1) in
            1 + (ua & 0)
          )
        )
      )
    ) in
    let u = ga_put64(st, 0, npos) in
    st + ((hit + u) & 0)
  );

/// Write NUL-terminated path "/usr/local/bin/gs-atlas-bin-cache" into sb.
effect(mmap) fn ga_bc_bin_path(sb:int) -> int =
  let w0 = buf_set_u64(sb, 0, 7165064483209180463) in
  let w1 = buf_set_u64(sb, 8, 7435282908709874785) in
  let w2 = buf_set_u64(sb, 16, 3275068472465370483) in
  let w3 = buf_set_u64(sb, 24, 7521962881230727522) in
  let w4 = buf_set_byte(sb, 32, 101) in
  let w5 = buf_set_byte(sb, 33, 0) in
  sb + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);

/// Write NUL-terminated "lookup" argument into a1.
effect(mmap) fn ga_bc_arg_lookup(a1:int) -> int =
  let w0 = buf_set_u64(a1, 0, 1802465132) in
  let w1 = buf_set_byte(a1, 4, 117) in
  let w2 = buf_set_byte(a1, 5, 112) in
  let w3 = buf_set_byte(a1, 6, 0) in
  a1 + ((w0 + w1 + w2 + w3) & 0);

/// Write NUL-terminated path ".gs-cache/atlas-symbols.gsbi" into a2.
effect(mmap) fn ga_bc_gsbi_path(a2:int) -> int =
  let w0 = buf_set_u64(a2, 0, 7521962881231054638) in
  let w1 = buf_set_u64(a2, 8, 3275068472465370981) in
  let w2 = buf_set_u64(a2, 16, 3347138173714921843) in
  let w3 = buf_set_u64(a2, 24, 1768059751) in
  let w4 = buf_set_byte(a2, 28, 0) in
  a2 + ((w0 + w1 + w2 + w3 + w4) & 0);

/// Format one TSV row returned by gs-atlas-bin-cache lookup into contract output buffer.
effect(mmap) fn ga_bc_fmt_step(st:int, i:int, raw:int) -> int =
  let pos = buf_u64(st, 0) in let flen = buf_u64(st, 8) in
  (pos >= flen || buf_u64(st, 32) >= 5) ? st : (
    let sc = buf_u64(st, 56) in
    let nl = ga_z_find_nl(raw, pos, flen, sc) in
    let le = nl < 0 ? flen : nl in
    let npos = nl < 0 ? flen : (nl + 1) in
    let hit = (le <= pos || buf_byte(raw, pos) == 35) ? 0 : (
      let t1 = ga_find_ch(raw, pos, le, 9, sc) in
      t1 < 0 ? 0 : (
        let t2 = ga_find_ch(raw, t1 + 1, le, 9, sc) in
        t2 < 0 ? 0 : (
          let t3 = ga_find_ch(raw, t2 + 1, le, 9, sc) in
          let t4 = t3 < 0 ? (0 - 1) : ga_find_ch(raw, t3 + 1, le, 9, sc) in
          let obuf = buf_u64(st, 40) in let olp = buf_u64(st, 48) in
          let ua = ga_append_b(obuf, olp, 32000, 67) + ga_append_b(obuf, olp, 32000, 79) + ga_append_b(obuf, olp, 32000, 78) + ga_append_b(obuf, olp, 32000, 84) + ga_append_b(obuf, olp, 32000, 82) + ga_append_b(obuf, olp, 32000, 65) + ga_append_b(obuf, olp, 32000, 67) + ga_append_b(obuf, olp, 32000, 84) + ga_append_b(obuf, olp, 32000, 32) +
                   ga_append(obuf, olp, 32000, raw + pos, t1 - pos) +
                   ga_append_b(obuf, olp, 32000, 32) +
                   ga_append(obuf, olp, 32000, raw + t1 + 1, t2 - (t1 + 1)) +
                   ga_append_b(obuf, olp, 32000, 32) +
                   (t3 >= 0 ? ga_append(obuf, olp, 32000, raw + t2 + 1, t3 - (t2 + 1)) : 0) +
                   ga_append_b(obuf, olp, 32000, 32) + ga_append_b(obuf, olp, 32000, 101) + ga_append_b(obuf, olp, 32000, 102) + ga_append_b(obuf, olp, 32000, 102) + ga_append_b(obuf, olp, 32000, 101) + ga_append_b(obuf, olp, 32000, 99) + ga_append_b(obuf, olp, 32000, 116) + ga_append_b(obuf, olp, 32000, 61) +
                   (t3 >= 0 && t4 >= 0 ? ga_append(obuf, olp, 32000, raw + t3 + 1, t4 - (t3 + 1)) : ga_append_b(obuf, olp, 32000, 45)) +
                   ga_append_b(obuf, olp, 32000, 10) + ga_append_b(obuf, olp, 32000, 100) + ga_append_b(obuf, olp, 32000, 111) + ga_append_b(obuf, olp, 32000, 99) + ga_append_b(obuf, olp, 32000, 58) + ga_append_b(obuf, olp, 32000, 32) +
                   (t4 >= 0 ? ga_append(obuf, olp, 32000, raw + t4 + 1, le - (t4 + 1)) : ga_append_b(obuf, olp, 32000, 45)) +
                   ga_append_b(obuf, olp, 32000, 10) +
                   ga_put64(st, 32, buf_u64(st, 32) + 1) in
          1 + (ua & 0)
        )
      )
    ) in
    let u = ga_put64(st, 0, npos) in
    st + ((hit + u) & 0)
  );

/// Optional fast path for `gs-atlas contract`: invoke gs-atlas-bin-cache when present; return 1 on hit else 0.
effect(mmap, fs_ro, read, write, close) fn ga_bc_contract_try(mem:int, q:int, qlen:int) -> int =
  let gsc = mem + 53248 in
  let sb = ga_bc_bin_path(gsc + 512) in
  let a1 = ga_bc_arg_lookup(gsc + 640) in
  let a2 = ga_bc_gsbi_path(gsc + 704) in
  let bfd = sys_openat(0 - 100, sb, 131072, 0) in
  bfd < 0 ? 0 : (
    let bcl = sys_close(bfd) in
    let cfd = sys_openat(0 - 100, a2, 131072, 0) in
    cfd < 0 ? (0 + (bcl & 0)) : (
      let ccl = sys_close(cfd) in
      let fds = gsc in
      let pr = sys_pipe2(fds, 0) in
      pr < 0 ? (0 + ((bcl + ccl) & 0)) : (
        let rfd = buf_byte(fds, 0) | (buf_byte(fds, 1) << 8) | (buf_byte(fds, 2) << 16) | (buf_byte(fds, 3) << 24) in
        let wfd = buf_byte(fds, 4) | (buf_byte(fds, 5) << 8) | (buf_byte(fds, 6) << 16) | (buf_byte(fds, 7) << 24) in
        let pid = sys_fork() in
        pid < 0 ? (let c0 = sys_close(rfd) + sys_close(wfd) in 0 + ((bcl + ccl + c0) & 0)) :
        pid == 0 ? (
          let d0 = sys_dup2(wfd, 1) in let d1 = sys_close(rfd) + sys_close(wfd) in
          let av = gsc + 64 in let ep = gsc + 128 in
          let u0 = ga_put64(av, 0, sb) + ga_put64(av, 8, a1) + ga_put64(av, 16, a2) + ga_put64(av, 24, q) + ga_put64(av, 32, 0) + ga_put64(ep, 0, 0) in
          let ex = sys_execve(sb, av, ep + ((d0 + d1 + u0) & 0)) in
          sys_exit(127 + (ex & 0))
        ) : (
          let cw = sys_close(wfd) in
          let raw = mem + 1048576 in let sc = mem + 49600 in
          let nr = sys_read(rfd, raw, 8192) in
          let cr = sys_close(rfd) in
          let stp = gsc + 16 in let w = sys_wait4(pid, stp, 0, 0) in
          let wst = buf_byte(stp, 0) | (buf_byte(stp, 1) << 8) | (buf_byte(stp, 2) << 16) | (buf_byte(stp, 3) << 24) in
          let exc = (wst & 127) == 0 ? ((wst >> 8) & 255) : 127 in
          (w < 0 || exc != 0 || nr <= 0) ? (0 + ((bcl + ccl + cw + cr) & 0)) : (
            let st = mem + 8192 in let obuf = mem + 16384 in let olp = mem + 49152 in
            let uz = ga_put64(olp, 0, 0) + ga_put64(st, 0, 0) + ga_put64(st, 8, nr) +
                     ga_put64(st, 16, q) + ga_put64(st, 24, qlen) + ga_put64(st, 32, 0) +
                     ga_put64(st, 40, obuf) + ga_put64(st, 48, olp) + ga_put64(st, 56, sc) in
            let r = iterate(ga_bc_fmt_step, 16, st + ((uz + bcl + ccl + cw + cr) & 0), raw) in
            buf_u64(r, 32) == 0 ? 0 : (
              let ww = sys_write(1, obuf, buf_u64(olp, 0)) in
              1 + (ww & 0)
            )
          )
        )
      )
    )
  );

/// Execute `gs-atlas contract <symbol>` returning compact signature, effect, and doc.
effect(mmap, fs_ro, read, write, close) fn ga_do_contract(ac:int, mem:int) -> int =
  ac < 3 ? (let w = sys_write(2, "Usage: gs-atlas contract <symbol>\n", 34) in 2 + (w & 0)) : (
    let q = cli_argv_ptr(2) in let qlen = ga_strlen(q, 128, mem + 256) in
    qlen <= 0 ? 2 : (
      ga_bc_contract_try(mem, q, qlen) == 1 ? 0 : (
      let fd = ga_z_open_symbols(mem) in
      fd < 0 ? (
        let w = (let _edc_m75 = "CONTRACT=FAIL\n  WHAT: Missing atlas-symbols.tsv.\n  WHY:  contract requires evolution/atlas-symbols.tsv.\n  FIX:  Run gs-atlas sync.\n" in sys_write(2, _edc_m75, 131)) in
        1 + (w & 0)
      ) : (
        let fbuf = mem + 1048576 in let st = mem + 8192 in
        let obuf = mem + 16384 in let olp = mem + 49152 in
        let sc = mem + 49600 in
        let flen = ga_og_read_all(fd, fbuf, 33554432, sc) in
        let uz = ga_put64(olp, 0, 0) + ga_put64(st, 0, 0) + ga_put64(st, 8, flen) +
                 ga_put64(st, 16, q) + ga_put64(st, 24, qlen) + ga_put64(st, 32, 0) +
                 ga_put64(st, 40, obuf) + ga_put64(st, 48, olp) + ga_put64(st, 56, sc) in
        let r = iterate(ga_z_contract_step, 200000, st + (uz & 0), fbuf) in
        let cnt = buf_u64(r, 32) in
        cnt == 0 ? (
          let w = sys_write(1, "CONTRACT_NOT_FOUND symbol=", 26) + sys_write(1, q, qlen) + sys_write(1, "\n", 1) in
          1 + (w & 0)
        ) : (
          let w = sys_write(1, obuf, buf_u64(olp, 0)) in
          0 + (w & 0)
        )
      )
      )
    )
  );

/// Scan step for `gs-atlas edit-target <path>` over evolution/atlas-unused.tsv.
effect(mmap) fn ga_z_et_unused_step(st:int, i:int, ubuf:int) -> int =
  let pos = buf_u64(st, 0) in let flen = buf_u64(st, 8) in
  (pos >= flen || buf_u64(st, 32) == 1) ? st : (
    let sc = buf_u64(st, 88) in
    let nl = ga_z_find_nl(ubuf, pos, flen, sc) in
    let le = nl < 0 ? flen : nl in
    let npos = nl < 0 ? flen : (nl + 1) in
    let u = (le <= pos || buf_byte(ubuf, pos) == 35) ? 0 : (
      let t1 = ga_find_ch(ubuf, pos, le, 9, sc) in
      t1 < 0 ? 0 : (
        ga_z_eq(ubuf + pos, t1 - pos, buf_u64(st, 16), buf_u64(st, 24), sc) == 0 ? 0 : (
          let t2 = ga_find_ch(ubuf, t1 + 1, le, 9, sc) in
          let t3 = t2 < 0 ? (0 - 1) : ga_find_ch(ubuf, t2 + 1, le, 9, sc) in
          let t4 = t3 < 0 ? (0 - 1) : ga_find_ch(ubuf, t3 + 1, le, 9, sc) in
          ga_put64(st, 32, 1) +
          (t2 >= 0 && t3 >= 0 ? (ga_put64(st, 40, ubuf + t2 + 1) + ga_put64(st, 48, t3 - (t2 + 1))) : 0) +
          (t3 >= 0 && t4 >= 0 ? (ga_put64(st, 56, ubuf + t3 + 1) + ga_put64(st, 64, t4 - (t3 + 1))) : 0) +
          (t4 >= 0 ? (ga_put64(st, 72, ubuf + t4 + 1) + ga_put64(st, 80, le - (t4 + 1))) : 0)
        )
      )
    ) in
    let up = ga_put64(st, 0, npos) in
    st + ((u + up) & 0)
  );

/// Scan step counting symbols in `<path>:` inside evolution/atlas-symbols.tsv.
effect(mmap) fn ga_z_et_sym_step(st:int, i:int, sbuf:int) -> int =
  let pos = buf_u64(st, 0) in let flen = buf_u64(st, 8) in
  pos >= flen ? st : (
    let sc = buf_u64(st, 40) in
    let nl = ga_z_find_nl(sbuf, pos, flen, sc) in
    let le = nl < 0 ? flen : nl in
    let npos = nl < 0 ? flen : (nl + 1) in
    let add = (le <= pos || buf_byte(sbuf, pos) == 35) ? 0 : (
      let ql = buf_u64(st, 24) in
      (pos + ql < le && buf_byte(sbuf, pos + ql) == 58 && ga_z_starts_with(sbuf + pos, le - pos, buf_u64(st, 16), ql, sc) == 1) ? 1 : 0
    ) in
    let u = ga_put64(st, 0, npos) + ga_put64(st, 32, buf_u64(st, 32) + add) in
    st + (u & 0)
  );

/// Execute `gs-atlas edit-target <path>` returning safety verdict from unused.tsv + symbol count.
effect(mmap, fs_ro, read, write, close) fn ga_do_edit_target(ac:int, mem:int) -> int =
  ac < 3 ? (let w = sys_write(2, "Usage: gs-atlas edit-target <path>\n", 35) in 2 + (w & 0)) : (
    let q = cli_argv_ptr(2) in let qlen = ga_strlen(q, 240, mem + 256) in
    qlen <= 0 ? 2 : (
      let ubuf = mem + 1048576 in let sbuf = mem + 68157440 in
      let ust = mem + 8192 in let sst = mem + 8448 in
      let obuf = mem + 16384 in let olp = mem + 49152 in
      let tmp = mem + 49216 in let sc = mem + 49600 in
      let ufd = sys_openat(0 - 100, ga_path_kind(mem + 2048, 6), 131072, 0) in
      let ulen = ufd >= 0 ? ga_og_read_all(ufd, ubuf, 1048576, sc) : 0 in
      let uz = ga_put64(ust, 0, 0) + ga_put64(ust, 8, ulen) + ga_put64(ust, 16, q) + ga_put64(ust, 24, qlen) +
               ga_put64(ust, 32, 0) + ga_put64(ust, 40, 0) + ga_put64(ust, 48, 0) +
               ga_put64(ust, 56, 0) + ga_put64(ust, 64, 0) + ga_put64(ust, 72, 0) + ga_put64(ust, 80, 0) +
               ga_put64(ust, 88, sc) in
      let ur = ulen > 0 ? iterate(ga_z_et_unused_step, 4096, ust + (uz & 0), ubuf) : (ust + (uz & 0)) in
      let sfd = ga_z_open_symbols(mem) in
      let slen = sfd >= 0 ? ga_og_read_all(sfd, sbuf, 33554432, sc) : 0 in
      let sz = ga_put64(sst, 0, 0) + ga_put64(sst, 8, slen) + ga_put64(sst, 16, q) + ga_put64(sst, 24, qlen) +
               ga_put64(sst, 32, 0) + ga_put64(sst, 40, sc) in
      let sr = slen > 0 ? iterate(ga_z_et_sym_step, 200000, sst + (sz & 0), sbuf) : (sst + (sz & 0)) in
      let found = buf_u64(ur, 32) in let syms = buf_u64(sr, 32) in
      let prot_c0 = (found == 1 && buf_u64(ur, 64) > 0) ? buf_byte(buf_u64(ur, 56), 0) : 0 in
      let refs_c0 = (found == 1 && buf_u64(ur, 48) > 0) ? buf_byte(buf_u64(ur, 40), 0) : 0 in
      let uo = ga_put64(olp, 0, 0) +
               ga_append_b(obuf, olp, 1024, 69) + ga_append_b(obuf, olp, 1024, 68) + ga_append_b(obuf, olp, 1024, 73) + ga_append_b(obuf, olp, 1024, 84) + ga_append_b(obuf, olp, 1024, 95) + ga_append_b(obuf, olp, 1024, 84) + ga_append_b(obuf, olp, 1024, 65) + ga_append_b(obuf, olp, 1024, 82) + ga_append_b(obuf, olp, 1024, 71) + ga_append_b(obuf, olp, 1024, 69) + ga_append_b(obuf, olp, 1024, 84) + ga_append_b(obuf, olp, 1024, 32) + ga_append_b(obuf, olp, 1024, 112) + ga_append_b(obuf, olp, 1024, 97) + ga_append_b(obuf, olp, 1024, 116) + ga_append_b(obuf, olp, 1024, 104) + ga_append_b(obuf, olp, 1024, 61) + ga_append(obuf, olp, 1024, q, qlen) +
               ga_append_b(obuf, olp, 1024, 32) + ga_append_b(obuf, olp, 1024, 118) + ga_append_b(obuf, olp, 1024, 101) + ga_append_b(obuf, olp, 1024, 114) + ga_append_b(obuf, olp, 1024, 100) + ga_append_b(obuf, olp, 1024, 105) + ga_append_b(obuf, olp, 1024, 99) + ga_append_b(obuf, olp, 1024, 116) + ga_append_b(obuf, olp, 1024, 61) +
               (found == 1 && prot_c0 == 49 ? ga_append_b(obuf, olp, 1024, 80) + ga_append_b(obuf, olp, 1024, 82) + ga_append_b(obuf, olp, 1024, 79) + ga_append_b(obuf, olp, 1024, 84) + ga_append_b(obuf, olp, 1024, 69) + ga_append_b(obuf, olp, 1024, 67) + ga_append_b(obuf, olp, 1024, 84) + ga_append_b(obuf, olp, 1024, 69) + ga_append_b(obuf, olp, 1024, 68) :
                found == 1 && refs_c0 == 48 ? ga_append_b(obuf, olp, 1024, 83) + ga_append_b(obuf, olp, 1024, 65) + ga_append_b(obuf, olp, 1024, 70) + ga_append_b(obuf, olp, 1024, 69) + ga_append_b(obuf, olp, 1024, 95) + ga_append_b(obuf, olp, 1024, 68) + ga_append_b(obuf, olp, 1024, 69) + ga_append_b(obuf, olp, 1024, 65) + ga_append_b(obuf, olp, 1024, 68) + ga_append_b(obuf, olp, 1024, 95) + ga_append_b(obuf, olp, 1024, 67) + ga_append_b(obuf, olp, 1024, 65) + ga_append_b(obuf, olp, 1024, 78) + ga_append_b(obuf, olp, 1024, 68) + ga_append_b(obuf, olp, 1024, 73) + ga_append_b(obuf, olp, 1024, 68) + ga_append_b(obuf, olp, 1024, 65) + ga_append_b(obuf, olp, 1024, 84) + ga_append_b(obuf, olp, 1024, 69) :
                syms > 0 ? ga_append_b(obuf, olp, 1024, 65) + ga_append_b(obuf, olp, 1024, 67) + ga_append_b(obuf, olp, 1024, 84) + ga_append_b(obuf, olp, 1024, 73) + ga_append_b(obuf, olp, 1024, 86) + ga_append_b(obuf, olp, 1024, 69) + ga_append_b(obuf, olp, 1024, 95) + ga_append_b(obuf, olp, 1024, 83) + ga_append_b(obuf, olp, 1024, 72) + ga_append_b(obuf, olp, 1024, 65) + ga_append_b(obuf, olp, 1024, 82) + ga_append_b(obuf, olp, 1024, 69) + ga_append_b(obuf, olp, 1024, 68) :
                ga_append_b(obuf, olp, 1024, 85) + ga_append_b(obuf, olp, 1024, 78) + ga_append_b(obuf, olp, 1024, 75) + ga_append_b(obuf, olp, 1024, 78) + ga_append_b(obuf, olp, 1024, 79) + ga_append_b(obuf, olp, 1024, 87) + ga_append_b(obuf, olp, 1024, 78) + ga_append_b(obuf, olp, 1024, 95) + ga_append_b(obuf, olp, 1024, 79) + ga_append_b(obuf, olp, 1024, 82) + ga_append_b(obuf, olp, 1024, 95) + ga_append_b(obuf, olp, 1024, 78) + ga_append_b(obuf, olp, 1024, 79) + ga_append_b(obuf, olp, 1024, 84) + ga_append_b(obuf, olp, 1024, 95) + ga_append_b(obuf, olp, 1024, 73) + ga_append_b(obuf, olp, 1024, 78) + ga_append_b(obuf, olp, 1024, 68) + ga_append_b(obuf, olp, 1024, 69) + ga_append_b(obuf, olp, 1024, 88) + ga_append_b(obuf, olp, 1024, 69) + ga_append_b(obuf, olp, 1024, 68)) +
               ga_append_b(obuf, olp, 1024, 32) + ga_append_b(obuf, olp, 1024, 114) + ga_append_b(obuf, olp, 1024, 101) + ga_append_b(obuf, olp, 1024, 102) + ga_append_b(obuf, olp, 1024, 115) + ga_append_b(obuf, olp, 1024, 61) +
               (found == 1 && buf_u64(ur, 48) > 0 ? ga_append(obuf, olp, 1024, buf_u64(ur, 40), buf_u64(ur, 48)) : ga_append_b(obuf, olp, 1024, 45)) +
               ga_append_b(obuf, olp, 1024, 32) + ga_append_b(obuf, olp, 1024, 112) + ga_append_b(obuf, olp, 1024, 114) + ga_append_b(obuf, olp, 1024, 111) + ga_append_b(obuf, olp, 1024, 116) + ga_append_b(obuf, olp, 1024, 101) + ga_append_b(obuf, olp, 1024, 99) + ga_append_b(obuf, olp, 1024, 116) + ga_append_b(obuf, olp, 1024, 101) + ga_append_b(obuf, olp, 1024, 100) + ga_append_b(obuf, olp, 1024, 61) +
               (found == 1 && buf_u64(ur, 64) > 0 ? ga_append(obuf, olp, 1024, buf_u64(ur, 56), buf_u64(ur, 64)) : ga_append_b(obuf, olp, 1024, 48)) +
               ga_append_b(obuf, olp, 1024, 32) + ga_append_b(obuf, olp, 1024, 114) + ga_append_b(obuf, olp, 1024, 101) + ga_append_b(obuf, olp, 1024, 97) + ga_append_b(obuf, olp, 1024, 115) + ga_append_b(obuf, olp, 1024, 111) + ga_append_b(obuf, olp, 1024, 110) + ga_append_b(obuf, olp, 1024, 61) +
               (found == 1 && buf_u64(ur, 80) > 0 ? ga_append(obuf, olp, 1024, buf_u64(ur, 72), buf_u64(ur, 80)) : ga_append_b(obuf, olp, 1024, 45)) +
               ga_append_b(obuf, olp, 1024, 32) + ga_append_b(obuf, olp, 1024, 115) + ga_append_b(obuf, olp, 1024, 121) + ga_append_b(obuf, olp, 1024, 109) + ga_append_b(obuf, olp, 1024, 115) + ga_append_b(obuf, olp, 1024, 61) + ga_rm_app_u(obuf, olp, 1024, syms, tmp) +
               ga_append_b(obuf, olp, 1024, 10) in
      let w = sys_write(1, obuf, buf_u64(olp, 0)) in
      0 + ((uo + w) & 0)
    )
  );


// =====================================================================
// ATLAS-GRAPH-DEPENDENCY-AND-IMPACT-QUERY (gs-atlas impact|query <sym>)
// ============================================================================

/// Return byte offset of first match of tgt inside 8-byte word at buf+p (when SWAR hit != 0).
effect(mmap) fn ga_imp_fch_idx(buf:int, p:int, tgt:int) -> int =
  buf_byte(buf, p) == tgt ? p :
  buf_byte(buf, p + 1) == tgt ? (p + 1) :
  buf_byte(buf, p + 2) == tgt ? (p + 2) :
  buf_byte(buf, p + 3) == tgt ? (p + 3) :
  buf_byte(buf, p + 4) == tgt ? (p + 4) :
  buf_byte(buf, p + 5) == tgt ? (p + 5) :
  buf_byte(buf, p + 6) == tgt ? (p + 6) : (p + 7);

/// Fast bounded ga_find_ch: inline-probes 6x8B SWAR words before falling back to ga_find_ch.
effect(mmap) fn ga_imp_fch(buf:int, start:int, end:int, tgt:int, sc:int) -> int =
  start >= end ? (0 - 1) :
  start + 8 > end ? ga_find_ch(buf, start, end, tgt, sc) : (
    let ones = 72340172838076673 in let hi = 128 * ones in let mask = tgt * ones in
    let x0 = buf_u64(buf, start) ^ mask in
    ((x0 - ones) & (0 - 1 - x0) & hi) != 0 ? ga_imp_fch_idx(buf, start, tgt) :
    start + 16 > end ? ga_find_ch(buf, start + 8, end, tgt, sc) : (
      let x1 = buf_u64(buf, start + 8) ^ mask in
      ((x1 - ones) & (0 - 1 - x1) & hi) != 0 ? ga_imp_fch_idx(buf, start + 8, tgt) :
      start + 24 > end ? ga_find_ch(buf, start + 16, end, tgt, sc) : (
        let x2 = buf_u64(buf, start + 16) ^ mask in
        ((x2 - ones) & (0 - 1 - x2) & hi) != 0 ? ga_imp_fch_idx(buf, start + 16, tgt) :
        start + 32 > end ? ga_find_ch(buf, start + 24, end, tgt, sc) : (
          let x3 = buf_u64(buf, start + 24) ^ mask in
          ((x3 - ones) & (0 - 1 - x3) & hi) != 0 ? ga_imp_fch_idx(buf, start + 24, tgt) :
          start + 40 > end ? ga_find_ch(buf, start + 32, end, tgt, sc) : (
            let x4 = buf_u64(buf, start + 32) ^ mask in
            ((x4 - ones) & (0 - 1 - x4) & hi) != 0 ? ga_imp_fch_idx(buf, start + 32, tgt) :
            start + 48 > end ? ga_find_ch(buf, start + 40, end, tgt, sc) : (
              let x5 = buf_u64(buf, start + 40) ^ mask in
              ((x5 - ones) & (0 - 1 - x5) & hi) != 0 ? ga_imp_fch_idx(buf, start + 40, tgt) : (
                let p6 = start + 48 in
                let lim1 = (p6 + 128 < end) ? (p6 + 128) : end in
                let r1 = ga_find_ch(buf, p6, lim1, tgt, sc) in
                (r1 >= 0 || lim1 >= end) ? r1 : (
                  let lim2 = (p6 + 1024 < end) ? (p6 + 1024) : end in
                  let r2 = ga_find_ch(buf, lim1, lim2, tgt, sc) in
                  (r2 >= 0 || lim2 >= end) ? r2 : (
                    let lim3 = (p6 + 4096 < end) ? (p6 + 4096) : end in
                    let r3 = ga_find_ch(buf, lim2, lim3, tgt, sc) in
                    (r3 >= 0 || lim3 >= end) ? r3 : (
                      let lim4 = (p6 + 16384 < end) ? (p6 + 16384) : end in
                      let r4 = ga_find_ch(buf, lim3, lim4, tgt, sc) in
                      (r4 >= 0 || lim4 >= end) ? r4 : (
                        let lim5 = (p6 + 65536 < end) ? (p6 + 65536) : end in
                        let r5 = ga_find_ch(buf, lim4, lim5, tgt, sc) in
                        (r5 >= 0 || lim5 >= end) ? r5 : ga_find_ch(buf, lim5, end, tgt, sc)
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

/// Write NUL-terminated path ".gs-cache/atlas-callers.tsv" (27B) into p.
effect(mmap) fn ga_imp_gsd_callers_path(p:int) -> int =
  let u =
    buf_set_u64(p, 0, 7521962881231054638) +
    buf_set_u64(p, 8, 3275068472465370981) +
    buf_set_u64(p, 16, 3347144728002716003) +
    buf_set_byte(p, 24, 116) + buf_set_byte(p, 25, 115) +
    buf_set_byte(p, 26, 118) + ga_sb(p, 27, 0) in
  p + (u & 0);

/// Write NUL-terminated path "ci/checks.tsv" (13B) into p.
effect(mmap) fn ga_imp_checks_path(p:int) -> int =
  let u =
    buf_set_u64(p, 0, 7738140083767699811) +
    buf_set_u64(p, 8, 508743134835) +
    ga_sb(p, 13, 0) in
  p + (u & 0);

/// Pack (off, len) into a single u64: (off << 24) | (len & 0xFFFFFF).
fn ga_imp_pack(off:int, len:int) -> int = (off << 24) | (len & 16777215);
/// Unpack byte offset from packed (off<<24 | len) slice key.
fn ga_imp_off(pk:int) -> int = pk >> 24;
/// Unpack byte length from packed (off<<24 | len) slice key.
fn ga_imp_len(pk:int) -> int = pk & 16777215;

/// Iteration step comparing one byte of two packed slices for equality.
effect(mmap) fn ga_imp_eq_step(st:int, i:int, _u:int) -> int =
  buf_u64(st, 16) == 0 ? st : (
    let a = buf_u64(st, 0) in let b = buf_u64(st, 8) in
    buf_byte(a, i) == buf_byte(b, i) ? st : (st + (ga_put64(st, 16, 0) & 0))
  );

/// Compare two byte slices a[0..n) and b[0..n) with inline u64 fast path; returns 1 if equal.
effect(mmap) fn ga_imp_eq(a:int, b:int, n:int, sc:int) -> int =
  n <= 0 ? 1 :
  n >= 8 ? (
    buf_u64(a, 0) != buf_u64(b, 0) ? 0 :
    n == 8 ? 1 :
    n <= 16 ? (buf_u64(a, n - 8) == buf_u64(b, n - 8) ? 1 : 0) : (
      let u0 = ga_put64(sc, 0, a) + ga_put64(sc, 8, b) + ga_put64(sc, 16, 1) in
      let r = iterate(ga_imp_eq_step, n, sc + (u0 & 0), 0) in
      buf_u64(r, 16)
    )
  ) : (
    let u0 = ga_put64(sc, 0, a) + ga_put64(sc, 8, b) + ga_put64(sc, 16, 1) in
    let r = iterate(ga_imp_eq_step, n, sc + (u0 & 0), 0) in
    buf_u64(r, 16)
  );

/// Check single candidate offset p < max_i against needle using optional u64 prefix.
effect(mmap) fn ga_imp_cont_at(st:int, p:int, eqsc:int) -> int =
  let max_i = buf_u64(st, 40) in
  p >= max_i ? 0 : (
    let hay = buf_u64(st, 0) in
    let nlen = buf_u64(st, 16) in
    let needle = buf_u64(st, 8) in
    nlen >= 8 ? (
      buf_u64(hay, p) == buf_u64(st, 48) ? ga_imp_eq(hay + p, needle, nlen, eqsc) : 0
    ) : (
      buf_byte(hay, p) == buf_u64(st, 32) ? ga_imp_eq(hay + p, needle, nlen, eqsc) : 0
    )
  );

/// SWAR 8-byte word step checking haystack words for the needle first byte before probing candidates.
effect(mmap) fn ga_imp_cont_w(st:int, wi:int, eqsc:int) -> int =
  buf_u64(st, 24) == 1 ? st : (
    let base = wi * 8 in
    let hay = buf_u64(st, 0) in
    let ones = 72340172838076673 in
    let hi = 128 * ones in
    let x = buf_u64(hay, base) ^ (buf_u64(st, 32) * ones) in
    ((x - ones) & (0 - 1 - x) & hi) == 0 ? st : (
      let hit =
        ga_imp_cont_at(st, base, eqsc) == 1 ? 1 :
        ga_imp_cont_at(st, base + 1, eqsc) == 1 ? 1 :
        ga_imp_cont_at(st, base + 2, eqsc) == 1 ? 1 :
        ga_imp_cont_at(st, base + 3, eqsc) == 1 ? 1 :
        ga_imp_cont_at(st, base + 4, eqsc) == 1 ? 1 :
        ga_imp_cont_at(st, base + 5, eqsc) == 1 ? 1 :
        ga_imp_cont_at(st, base + 6, eqsc) == 1 ? 1 :
        ga_imp_cont_at(st, base + 7, eqsc) == 1 ? 1 : 0 in
      hit == 1 ? (st + (ga_put64(st, 24, 1) & 0)) : st
    )
  );

/// Tail-byte iteration step checking remaining haystack offsets after 8-byte SWAR word pass.
effect(mmap) fn ga_imp_cont_step(st:int, i:int, eqsc:int) -> int =
  buf_u64(st, 24) == 1 ? st : (
    let p = buf_u64(st, 56) + i in
    ga_imp_cont_at(st, p, eqsc) == 1 ? (st + (ga_put64(st, 24, 1) & 0)) : st
  );

/// Return 1 if needle[0..nlen) occurs anywhere inside hay[0..hlen) using SWAR 8-byte word scanning.
effect(mmap) fn ga_imp_contains(hay:int, hlen:int, needle:int, nlen:int, sc:int) -> int =
  (nlen <= 0 || hlen < nlen) ? 0 : (
    let max_i = (hlen - nlen) + 1 in
    let ws = max_i >> 3 in
    let tl = max_i & 7 in
    let nw0 = nlen >= 8 ? buf_u64(needle, 0) : 0 in
    let u0 = ga_put64(sc, 0, hay) + ga_put64(sc, 8, needle) + ga_put64(sc, 16, nlen) +
             ga_put64(sc, 24, 0) + ga_put64(sc, 32, buf_byte(needle, 0)) +
             ga_put64(sc, 40, max_i) + ga_put64(sc, 48, nw0) + ga_put64(sc, 56, ws * 8) in
    let r0 = ws > 0 ? iterate(ga_imp_cont_w, ws, sc + (u0 & 0), sc + 64) : (sc + (u0 & 0)) in
    (buf_u64(r0, 24) == 1 || tl == 0) ? buf_u64(r0, 24) : (
      let r1 = iterate(ga_imp_cont_step, tl, r0, sc + 64) in
      buf_u64(r1, 24)
    )
  );

/// Find exact symbol row in evolution/atlas-symbols.tsv.
/// st: [0]=sym_ptr [8]=sym_len [16]=n [24]=pos [32]=found_start [40]=found_end [48]=other_defs [56]=eqsc [64]=sc [72]=q0
effect(mmap) fn ga_imp_find_sym_step(st:int, _iter:int, sbuf:int) -> int =
  let pos = buf_u64(st, 24) in let n = buf_u64(st, 16) in
  pos >= n ? st : (
    let sc = buf_u64(st, 64) in
    let nl0 = ga_imp_fch(sbuf, pos, n, 10, sc) in
    let lend = nl0 >= 0 ? nl0 : n in
    let is_hdr = buf_byte(sbuf, pos) == 35 ? 1 : 0 in
    let t1 = is_hdr == 1 ? (0 - 1) : ga_imp_fch(sbuf, pos, lend, 9, sc) in
    let t2 = t1 >= 0 ? ga_imp_fch(sbuf, t1 + 1, lend, 9, sc) : (0 - 1) in
    let flen = (t1 >= 0 && t2 >= 0) ? (t2 - (t1 + 1)) : (0 - 1) in
    let slen = buf_u64(st, 8) in
    let hit = (flen == slen && buf_byte(sbuf, t1 + 1) == buf_u64(st, 72)) ?
              ga_imp_eq(sbuf + t1 + 1, buf_u64(st, 0), slen, buf_u64(st, 56)) : 0 in
    let fs = buf_u64(st, 32) in
    let u1 = (hit == 1 && fs < 0) ? (ga_put64(st, 32, pos) + ga_put64(st, 40, lend)) :
             (hit == 1 ? ga_put64(st, 48, buf_u64(st, 48) + 1) : 0) in
    let u2 = ga_put64(st, 24, lend + 1) in
    st + ((u1 + u2) & 0)
  );

/// Parse atlas-callers.tsv line-by-line into flat edge table + dual hash tables.
/// ctx: [0]=cal_buf [8]=cal_n [16]=edges [24]=edge_cnt [32]=ht_callee [40]=ht_caller [48]=sc [56]=pos
effect(mmap) fn ga_imp_parse_cal_step(ctx:int, _iter:int, _u:int) -> int =
  let pos = buf_u64(ctx, 56) in let n = buf_u64(ctx, 8) in
  pos >= n ? ctx : (
    let cbuf = buf_u64(ctx, 0) in let sc = buf_u64(ctx, 48) in
    let ec = buf_u64(ctx, 24) in
    let c0 = buf_byte(cbuf, pos) in
    let is_hdr = (c0 == 35 || c0 == 10 || ec >= 199999) ? 1 : 0 in
    let t1 = is_hdr == 1 ? (0 - 1) : ga_imp_fch(cbuf, pos, n, 9, sc) in
    let t2 = t1 > pos ? ga_imp_fch(cbuf, t1 + 1, n, 9, sc) : (0 - 1) in
    let nl0 = t2 > t1 + 1 ? ga_imp_fch(cbuf, t2 + 1, n, 10, sc) : ga_imp_fch(cbuf, pos, n, 10, sc) in
    let lend = nl0 >= 0 ? nl0 : n in
    let ok = (is_hdr == 0 && t1 > pos && t1 < lend && t2 > t1 + 1 && t2 < lend && lend > t2 + 1) ? 1 : 0 in
    let u_add = ok == 0 ? 0 : (
      let clen = t1 - pos in let lstart = t1 + 1 in let llen = t2 - lstart in
      let fstart = t2 + 1 in let flen = lend - fstart in
      let eidx = ec + 1 in let eo = buf_u64(ctx, 16) + (ec * 40) in
      let hc = ga_hash_slice(cbuf + pos, clen) & 65535 in
      let htc = buf_u64(ctx, 32) in let htf = buf_u64(ctx, 40) in
      let prev_c = buf_u64(htc, hc * 8) in
      let prev_f = htf == 0 ? 0 : (
        let hf = ga_hash_slice(cbuf + fstart, flen) & 65535 in
        let pf = buf_u64(htf, hf * 8) in
        let uf = ga_put64(htf, hf * 8, eidx) in
        pf + (uf & 0)
      ) in
      let w0 = ga_put64(eo, 0, ga_imp_pack(pos, clen)) +
               ga_put64(eo, 8, ga_imp_pack(fstart, flen)) +
               ga_put64(eo, 16, ga_imp_pack(lstart, llen)) +
               ga_put64(eo, 24, prev_c) +
               ga_put64(eo, 32, prev_f) in
      let w1 = ga_put64(htc, hc * 8, eidx) + ga_put64(ctx, 24, eidx) in
      (w0 + w1) & 0
    ) in
    let u_p = ga_put64(ctx, 56, lend + 1) in
    ctx + ((u_add + u_p) & 0)
  );

/// Iteration step probing the visited-symbol table during impact BFS.
effect(mmap) fn ga_imp_vis_step(st:int, k:int, eqsc:int) -> int =
  buf_u64(st, 32) != 0 ? st : (
    let vis = buf_u64(st, 48) in let s = (buf_u64(st, 24) + k) & 8191 in
    let p = vis + (s * 16) in let cur = buf_u64(p, 0) in
    cur == 0 ? (
      let w = ga_put64(p, 0, buf_u64(st, 0)) + ga_put64(p, 8, ga_imp_pack(buf_u64(st, 8), buf_u64(st, 16))) + ga_put64(st, 32, 1) in
      st + (w & 0)
    ) : (
      cur != buf_u64(st, 0) ? st : (
        let pk = buf_u64(p, 8) in let len = buf_u64(st, 16) in
        (ga_imp_len(pk) == len && ga_imp_eq(buf_u64(st, 40) + ga_imp_off(pk), buf_u64(st, 40) + buf_u64(st, 8), len, eqsc) == 1) ?
          (st + (ga_put64(st, 32, 2) & 0)) : st
      )
    )
  );

/// Visited set (8192 slots x 16B). Returns 1 if newly inserted, 2 if already seen.
effect(mmap) fn ga_imp_vis_add(vis:int, cbuf:int, off:int, len:int, sc:int) -> int =
  let h = ga_hash_slice(cbuf + off, len) in let tag = h + 1 in
  let slot0 = h & 8191 in
  let u0 = ga_put64(sc, 0, tag) + ga_put64(sc, 8, off) + ga_put64(sc, 16, len) + ga_put64(sc, 24, slot0) + ga_put64(sc, 32, 0) + ga_put64(sc, 40, cbuf) + ga_put64(sc, 48, vis) in
  let r = iterate(ga_imp_vis_step, 64, sc + (u0 & 0), sc + 64) in
  buf_u64(r, 32);

/// Iteration step zeroing one 64-bit word in an impact scratch buffer.
effect(mmap) fn ga_imp_zero_step(buf:int, i:int, _u:int) -> int =
  buf + (ga_put64(buf, i * 8, 0) & 0);

/// Iteration step zeroing eight 64-bit words in an impact scratch buffer.
effect(mmap) fn ga_imp_zero8_step(buf:int, ci:int, _u:int) -> int =
  let o = ci * 64 in
  let u = ga_put64(buf, o, 0) + ga_put64(buf, o + 8, 0) +
          ga_put64(buf, o + 16, 0) + ga_put64(buf, o + 24, 0) +
          ga_put64(buf, o + 32, 0) + ga_put64(buf, o + 40, 0) +
          ga_put64(buf, o + 48, 0) + ga_put64(buf, o + 56, 0) in
  buf + (u & 0);

/// Zero words u64s starting at buf using an 8x unrolled loop.
effect(mmap) fn ga_imp_zero_u64(buf:int, words:int) -> int =
  let chunks = words >> 3 in let rem = words & 7 in
  let r0 = chunks > 0 ? iterate(ga_imp_zero8_step, chunks, buf, 0) : buf in
  rem > 0 ? iterate(ga_imp_zero_step, rem, r0 + (chunks * 64), 0) : r0;

/// Write NUL-terminated project-local path ".gs-cache/atlas-callers.idx" (27B) into p.
effect(mmap) fn ga_cal_idx_path(p:int, use_gsd:int) -> int =
  let u =
    buf_set_u64(p, 0, 7521962881231054638) +
    buf_set_u64(p, 8, 3275068472465370981) +
    buf_set_u64(p, 16, 3347144728002716003) +
    buf_set_byte(p, 24, 105) + buf_set_byte(p, 25, 100) +
    buf_set_byte(p, 26, 120) + buf_set_byte(p, 27, 0) in
  p + ((u + (use_gsd & 0)) & 0);

/// Write NUL-terminated project-local temp path ".gs-cache/atlas-callers.idx.tmp" into p.
effect(mmap) fn ga_cal_idx_tmp_path(p:int, use_gsd:int) -> int =
  let u =
    buf_set_u64(p, 0, 7521962881231054638) +
    buf_set_u64(p, 8, 3275068472465370981) +
    buf_set_u64(p, 16, 3347144728002716003) +
    buf_set_u64(p, 24, 31645543154869353) in
  p + ((u + (use_gsd & 0)) & 0);

/// Mix one 64-byte block (8 u64 words) of atlas-callers.tsv into dual content hashes (h1, h2) at st[0]/st[8].
effect(mmap) fn ga_cal_idx_h64_step(st:int, bi:int, cbuf:int) -> int =
  let o = bi * 64 in
  let h1 = buf_u64(st, 0) in let h2 = buf_u64(st, 8) in
  let w0 = buf_u64(cbuf, o) in let w1 = buf_u64(cbuf, o + 8) in
  let w2 = buf_u64(cbuf, o + 16) in let w3 = buf_u64(cbuf, o + 24) in
  let w4 = buf_u64(cbuf, o + 32) in let w5 = buf_u64(cbuf, o + 40) in
  let w6 = buf_u64(cbuf, o + 48) in let w7 = buf_u64(cbuf, o + 56) in
  let a0 = ga_fp_mix1(ga_fp_mix1(ga_fp_mix1(ga_fp_mix1(h1, w0), w1), w2), w3) in
  let a1 = ga_fp_mix1(ga_fp_mix1(ga_fp_mix1(ga_fp_mix1(a0, w4), w5), w6), w7) in
  let b0 = ga_fp_mix2(ga_fp_mix2(ga_fp_mix2(ga_fp_mix2(h2, w0 ^ w4), w1 ^ w5), w2 ^ w6), w3 ^ w7) in
  let u = ga_put64(st, 0, a1) + ga_put64(st, 8, b0) in
  st + (u & 0);

/// Mix one trailing byte of atlas-callers.tsv into dual content hashes (h1, h2) at st[0]/st[8].
effect(mmap) fn ga_cal_idx_htail_step(st:int, ti:int, cbuf:int) -> int =
  let b = buf_byte(cbuf, buf_u64(st, 16) + ti) in
  let u = ga_put64(st, 0, ga_fp_mix1(buf_u64(st, 0), b)) +
          ga_put64(st, 8, ga_fp_mix2(buf_u64(st, 8), b + ti)) in
  st + (u & 0);

/// Compute dual 64-bit content fingerprints of cbuf[0..cn] into st[0] and st[8].
effect(mmap) fn ga_cal_idx_hash(cbuf:int, cn:int, st:int) -> int =
  let nblk = cn >> 6 in let rem = cn - (nblk * 64) in
  let u0 = ga_put64(st, 0, 1469598103934665603) +
           ga_put64(st, 8, 2862933555777941757) +
           ga_put64(st, 16, nblk * 64) in
  let r0 = nblk > 0 ? iterate(ga_cal_idx_h64_step, nblk, st + (u0 & 0), cbuf) : (st + (u0 & 0)) in
  rem > 0 ? iterate(ga_cal_idx_htail_step, rem, r0, cbuf) : r0;

/// Iteration step reading up to remaining bytes from fd into buf until need is reached or EOF/error.
effect(mmap, read) fn ga_cal_idx_rd_step(rwst:int, _i:int, _u:int) -> int =
  let pos = buf_u64(rwst, 16) in let need = buf_u64(rwst, 24) in
  (pos >= need || buf_u64(rwst, 32) != 0) ? rwst : (
    let r = sys_read(buf_u64(rwst, 0), buf_u64(rwst, 8) + pos, need - pos) in
    r <= 0 ? (rwst + (ga_put64(rwst, 32, 1) & 0)) : (rwst + (ga_put64(rwst, 16, pos + r) & 0))
  );

/// Read exactly need bytes from fd into buf. Returns 1 on full read, 0 on EOF/error.
effect(mmap, read) fn ga_cal_idx_read_all(fd:int, buf:int, need:int, rwst:int) -> int =
  need <= 0 ? 1 : (
    let u = ga_put64(rwst, 0, fd) + ga_put64(rwst, 8, buf) + ga_put64(rwst, 16, 0) +
            ga_put64(rwst, 24, need) + ga_put64(rwst, 32, 0) in
    let r = iterate(ga_cal_idx_rd_step, 64, rwst + (u & 0), 0) in
    (buf_u64(r, 32) == 0 && buf_u64(r, 16) == need) ? 1 : 0
  );

/// Iteration step writing up to remaining bytes from buf to fd until need is reached or error.
effect(mmap, fs_rw) fn ga_cal_idx_wr_step(rwst:int, _i:int, _u:int) -> int =
  let pos = buf_u64(rwst, 16) in let need = buf_u64(rwst, 24) in
  (pos >= need || buf_u64(rwst, 32) != 0) ? rwst : (
    let w = sys_write(buf_u64(rwst, 0), buf_u64(rwst, 8) + pos, need - pos) in
    w <= 0 ? (rwst + (ga_put64(rwst, 32, 1) & 0)) : (rwst + (ga_put64(rwst, 16, pos + w) & 0))
  );

/// Write exactly need bytes from buf to fd. Returns 1 on full write, 0 on error.
effect(mmap, fs_rw) fn ga_cal_idx_write_all(fd:int, buf:int, need:int, rwst:int) -> int =
  need <= 0 ? 1 : (
    let u = ga_put64(rwst, 0, fd) + ga_put64(rwst, 8, buf) + ga_put64(rwst, 16, 0) +
            ga_put64(rwst, 24, need) + ga_put64(rwst, 32, 0) in
    let r = iterate(ga_cal_idx_wr_step, 64, rwst + (u & 0), 0) in
    (buf_u64(r, 32) == 0 && buf_u64(r, 16) == need) ? 1 : 0
  );

/// Try loading pre-indexed callers graph (htc, htf, edges) from v2 .idx cache when header and fstat metadata (inode, size, mtime_sec, mtime_nsec) match.
/// Returns edge count >= 0 on hit, -1 if missing, or -2 on stale/mismatch/corrupt.
effect(mmap, fs_ro, read, close) fn ga_cal_idx_try_load(mem:int, idx_p:int, cn:int) -> int =
  let edges = mem + 31461376 in
  let htc = mem + 39849984 in
  let htf = mem + 40374272 in
  let base = mem + 26214400 in
  let hdr = base in
  let rwst = base + 320 in
  let sb = base + 384 in
  let f_ino = buf_u64(sb, 8) in
  let f_sz = buf_u64(sb, 48) in
  let f_ms = buf_u64(sb, 88) in
  let f_mns = buf_u64(sb, 96) in
  let fd = sys_openat(0 - 100, idx_p, 131072, 0) in
  fd < 0 ? (0 - 1) : (
    let ok_h = ga_cal_idx_read_all(fd, hdr, 96, rwst) in
    let valid = (ok_h == 1 &&
                 buf_u64(hdr, 0) == 3555666987411788615 &&
                 buf_u64(hdr, 8) == 2 &&
                 buf_u64(hdr, 16) == cn &&
                 buf_u64(hdr, 24) >= 0 &&
                 buf_u64(hdr, 24) <= 199999 &&
                 buf_u64(hdr, 48) == 1 &&
                 buf_u64(hdr, 56) == f_ino &&
                 buf_u64(hdr, 64) == f_sz &&
                 buf_u64(hdr, 72) == f_ms &&
                 buf_u64(hdr, 80) == f_mns &&
                 buf_u64(hdr, 88) == 0) ? 1 : 0 in
    let ec = valid == 1 ? buf_u64(hdr, 24) : 0 in
    let ok_c = valid == 1 ? ga_cal_idx_read_all(fd, htc, 524288, rwst) : 0 in
    let ok_f = ok_c == 1 ? ga_cal_idx_read_all(fd, htf, 524288, rwst) : 0 in
    let ok_e = ok_f == 1 ? ga_cal_idx_read_all(fd, edges, ec * 40, rwst) : 0 in
    let ok_eof = ok_e == 1 ? (sys_read(fd, hdr, 1) == 0 ? 1 : 0) : 0 in
    let cl = sys_close(fd) in
    ok_eof == 1 ? (ec + (cl & 0)) : ((0 - 2) + (cl & 0))
  );

/// Atomically persist pre-indexed callers graph (96B v2 header with dual content hashes + fstat tuple, htc, htf, edges) into idx_p.
/// Failures (e.g. read-only cache dir) are ignored cleanly.
effect(mmap, fs_ro, fs_rw, fsync, close, rename, unlinkat) fn ga_cal_idx_save(mem:int, use_gsd:int, cn:int, ec:int, stat_ok:int) -> int =
  let edges = mem + 31461376 in
  let htc = mem + 39849984 in
  let htf = mem + 40374272 in
  let base = mem + 26214400 in
  let hdr = base in
  let idx_p = base + 128 in
  let tmp_p = base + 192 in
  let hst = base + 256 in
  let rwst = base + 320 in
  let sb = base + 384 in
  let h1 = buf_u64(hst, 0) in
  let h2 = buf_u64(hst, 8) in
  let f_ino = stat_ok == 1 ? buf_u64(sb, 8) : 0 in
  let f_sz = stat_ok == 1 ? buf_u64(sb, 48) : 0 in
  let f_ms = stat_ok == 1 ? buf_u64(sb, 88) : 0 in
  let f_mns = stat_ok == 1 ? buf_u64(sb, 96) : 0 in
  let umk = use_gsd == 0 ? (buf_set_byte(idx_p, 9, 0) + sys_mkdirat(0 - 100, idx_p, 493) + buf_set_byte(idx_p, 9, 47)) : 0 in
  let fd = sys_openat(0 - 100, tmp_p + (umk & 0), 131649, 420) in
  fd < 0 ? 0 : (
    let uh = ga_put64(hdr, 0, 3555666987411788615) + ga_put64(hdr, 8, 2) +
             ga_put64(hdr, 16, cn) + ga_put64(hdr, 24, ec) +
             ga_put64(hdr, 32, h1) + ga_put64(hdr, 40, h2) +
             ga_put64(hdr, 48, 1) + ga_put64(hdr, 56, f_ino) +
             ga_put64(hdr, 64, f_sz) + ga_put64(hdr, 72, f_ms) +
             ga_put64(hdr, 80, f_mns) + ga_put64(hdr, 88, 0) in
    let w0 = ga_cal_idx_write_all(fd, hdr + (uh & 0), 96, rwst) in
    let w1 = w0 == 1 ? ga_cal_idx_write_all(fd, htc, 524288, rwst) : 0 in
    let w2 = w1 == 1 ? ga_cal_idx_write_all(fd, htf, 524288, rwst) : 0 in
    let w3 = w2 == 1 ? ga_cal_idx_write_all(fd, edges, ec * 40, rwst) : 0 in
    let _cm = ga_atomic_commit_fd(fd, tmp_p, idx_p, w3) in
    _cm & 0
  );

/// Load dual callers graph (htc, htf, edges) from v2 pre-indexed cache when fstat metadata (inode, size, mtime_sec, mtime_nsec) matches;
/// otherwise fail closed, compute full content hash, parse TSV, and atomically rebuild v2 cache.
effect(mmap, fs_ro, fs_rw, read, fsync, close, rename, unlinkat) fn ga_cal_idx_load_or_build(mem:int, cbuf:int, cn:int, use_gsd:int, sc:int, fst_ok:int) -> int =
  let edges = mem + 31461376 in
  let htc = mem + 39849984 in
  let htf = mem + 40374272 in
  let base = mem + 26214400 in
  let hdr = base in
  let idx_p = ga_cal_idx_path(base + 128, use_gsd) in
  let tmp_p = ga_cal_idx_tmp_path(base + 192, use_gsd) in
  let rwst = base + 320 in
  let sb = base + 384 in
  let f_ino = fst_ok == 1 ? buf_u64(sb, 8) : 0 in
  let f_sz = fst_ok == 1 ? buf_u64(sb, 48) : 0 in
  let f_ms = fst_ok == 1 ? buf_u64(sb, 88) : 0 in
  let f_mns = fst_ok == 1 ? buf_u64(sb, 96) : 0 in
  let stat_ok = (fst_ok == 1 && f_sz == cn && f_ino != 0) ? 1 : 0 in
  let hit_ec = stat_ok == 1 ? ga_cal_idx_try_load(mem, idx_p, cn) : (0 - 2) in
  hit_ec >= 0 ? hit_ec : (
    let hst = ga_cal_idx_hash(cbuf, cn, base + 256) in
    let h1 = buf_u64(hst, 0) in let h2 = buf_u64(hst, 8) in
    let uz = hit_ec == (0 - 2) ? (ga_imp_zero_u64(htc, 65536) + ga_imp_zero_u64(htf, 65536)) : 0 in
    let pctx = mem + 2048 in
    let up = ga_put64(pctx, 0, cbuf) + ga_put64(pctx, 8, cn) + ga_put64(pctx, 16, edges) +
             ga_put64(pctx, 24, 0) + ga_put64(pctx, 32, htc) + ga_put64(pctx, 40, htf) +
             ga_put64(pctx, 48, sc) + ga_put64(pctx, 56, 0) in
    let pr = iterate(ga_imp_parse_cal_step, 200000, pctx + ((uz + up) & 0), 0) in
    let ec = buf_u64(pr, 24) in
    let sv_ino = stat_ok == 1 ? f_ino : 0 in
    let sv_sz = stat_ok == 1 ? f_sz : 0 in
    let sv_ms = stat_ok == 1 ? f_ms : 0 in
    let sv_mns = stat_ok == 1 ? f_mns : 0 in
    let _sv = ga_cal_idx_save(mem, use_gsd, cn, ec, stat_ok) in
    ec + (_sv & 0)
  );

/// Iteration step expanding one outgoing caller edge during impact BFS.
effect(mmap) fn ga_imp_bfs_edge_step(st:int, _i:int, _u:int) -> int =
  let eidx = buf_u64(st, 96) in let tail = buf_u64(st, 8) in
  (eidx <= 0 || tail >= buf_u64(st, 32)) ? st : (
    let dir = buf_u64(st, 16) in let cbuf = buf_u64(st, 40) in
    let eo = buf_u64(st, 48) + ((eidx - 1) * 40) in
    let kpk = dir == 0 ? buf_u64(eo, 0) : buf_u64(eo, 8) in
    let vpk = dir == 0 ? buf_u64(eo, 8) : buf_u64(eo, 0) in
    let lpk = buf_u64(eo, 16) in
    let nxt = dir == 0 ? buf_u64(eo, 24) : buf_u64(eo, 32) in
    let u_n = ga_put64(st, 96, nxt) in
    let klen = ga_imp_len(kpk) in let nlen = buf_u64(st, 112) in
    (klen == nlen && ga_imp_eq(cbuf + ga_imp_off(kpk), buf_u64(st, 104), nlen, buf_u64(st, 88)) == 1) ? (
      let voff = ga_imp_off(vpk) in let vlen = ga_imp_len(vpk) in
      let added = ga_imp_vis_add(buf_u64(st, 72), cbuf, voff, vlen, buf_u64(st, 80)) in
      added == 1 ? (
        let qo = buf_u64(st, 64) + (tail * 32) in
        let w = ga_put64(qo, 0, vpk) + ga_put64(qo, 8, lpk) + ga_put64(qo, 16, buf_u64(st, 120)) + ga_put64(qo, 24, 0) +
                ga_put64(st, 8, tail + 1) in
        st + ((u_n + w) & 0)
      ) : (st + (u_n & 0))
    ) : (st + (u_n & 0))
  );

/// Iteration step popping one queued node and scanning its reverse-caller edges in impact BFS.
effect(mmap) fn ga_imp_bfs_node_step(st:int, _i:int, _u:int) -> int =
  let head = buf_u64(st, 0) in let tail = buf_u64(st, 8) in
  head >= tail ? st : (
    let q = buf_u64(st, 64) in let qo = q + (head * 32) in
    let depth = buf_u64(qo, 16) in let max_d = buf_u64(st, 24) in
    let u_h = ga_put64(st, 0, head + 1) in
    depth >= max_d ? (st + (u_h & 0)) : (
      let cbuf = buf_u64(st, 40) in
      let nptr = head == 0 ? buf_u64(qo, 0) : (cbuf + ga_imp_off(buf_u64(qo, 0))) in
      let nlen = head == 0 ? buf_u64(qo, 8) : ga_imp_len(buf_u64(qo, 0)) in
      let h = ga_hash_slice(nptr, nlen) & 65535 in
      let ht = buf_u64(st, 56) in let eidx = buf_u64(ht, h * 8) in
      let u_e = ga_put64(st, 96, eidx) + ga_put64(st, 104, nptr) + ga_put64(st, 112, nlen) + ga_put64(st, 120, depth + 1) in
      iterate(ga_imp_bfs_edge_step, 1024, st + ((u_h + u_e) & 0), 0)
    )
  );

/// Run bounded BFS in direction dir (0=callers/reverse via ht_callee, 1=deps/forward via ht_caller).
/// Returns number of nodes found (excluding root at index 0).
effect(mmap) fn ga_imp_bfs(mem:int, dir:int, root_ptr:int, root_len:int, max_depth:int, max_nodes:int) -> int =
  let cbuf = mem + 8392704 in let edges = mem + 31461376 in
  let ht = dir == 0 ? (mem + 39849984) : (mem + 40374272) in
  let q = mem + 40898560 in let vis = mem + 41029632 in
  let sc = mem + 1024 in let eqsc = mem + 1280 in
  let uz = ga_imp_zero_u64(vis, 16384) in
  let uq0 = ga_put64(q, 0, root_ptr) + ga_put64(q, 8, root_len) + ga_put64(q, 16, 0) + ga_put64(q, 24, 0) in
  let st = mem + 1536 in
  let us = ga_put64(st, 0, 0) + ga_put64(st, 8, 1) + ga_put64(st, 16, dir) +
           ga_put64(st, 24, max_depth) + ga_put64(st, 32, max_nodes) +
           ga_put64(st, 40, cbuf) + ga_put64(st, 48, edges) + ga_put64(st, 56, ht) +
           ga_put64(st, 64, q) + ga_put64(st, 72, vis) + ga_put64(st, 80, sc) + ga_put64(st, 88, eqsc) in
  let sr = iterate(ga_imp_bfs_node_step, max_nodes, st + ((uz + uq0 + us) & 0), 0) in
  buf_u64(sr, 8) - 1;

/// Iteration step counting BFS-reachable impact nodes at a target depth.
effect(mmap) fn ga_imp_cnt_bfs_step(st:int, i:int, _u:int) -> int =
  let q = buf_u64(st, 16) in let d = buf_u64(q + ((i + 1) * 32), 16) in
  d == 1 ? (st + (ga_put64(st, 0, buf_u64(st, 0) + 1) & 0)) :
           (st + (ga_put64(st, 8, buf_u64(st, 8) + 1) & 0));

/// Iteration step printing one BFS-reachable impact node at a target depth.
effect(mmap, fs_rw) fn ga_imp_prt_bfs_step(st:int, i:int, _u:int) -> int =
  let q = buf_u64(st, 0) in let qo = q + ((i + 1) * 32) in
  let d = buf_u64(qo, 16) in let mode = buf_u64(st, 24) in
  let shown = buf_u64(st, 40) in
  let ok = ((mode == 1 && d == 1 && shown < 24) || (mode == 2 && d >= 2 && shown < 32)) ? 1 : 0 in
  ok == 0 ? st : (
    let cbuf = buf_u64(st, 8) in let vpk = buf_u64(qo, 0) in let lpk = buf_u64(qo, 8) in
    let sc = buf_u64(st, 32) in
    let w0 = sys_write(1, "  ", 2) + sys_write(1, cbuf + ga_imp_off(vpk), ga_imp_len(vpk)) in
    let w1 = mode == 2 ? (sys_write(1, " (d=", 4) + ga_write_u64(1, d, sc) + sys_write(1, ")", 1)) : 0 in
    let w2 = buf_u64(st, 16) == 1 ? (sys_write(1, " @ ", 3) + sys_write(1, cbuf + ga_imp_off(lpk), ga_imp_len(lpk))) : 0 in
    let w3 = sys_write(1, "\n", 1) + ga_put64(st, 40, shown + 1) in
    st + ((w0 + w1 + w2 + w3) & 0)
  );

/// Emit direct (d==1) and transitive (d>=2) BFS results into fd=1.
effect(mmap, fs_rw) fn ga_imp_emit_bfs(mem:int, q_cnt:int, is_callers:int, sc:int) -> int =
  let q = mem + 40898560 in let cbuf = mem + 8392704 in
  let st = mem + 1792 in
  let u0 = ga_put64(st, 0, 0) + ga_put64(st, 8, 0) + ga_put64(st, 16, q) in
  let cr = iterate(ga_imp_cnt_bfs_step, q_cnt, st + (u0 & 0), 0) in
  let nd = buf_u64(cr, 0) in let nt = buf_u64(cr, 8) in
  let w0 = is_callers == 1 ?
    (sys_write(1, "callers_direct: ", 16) + ga_write_u64(1, nd, sc) + sys_write(1, "\n", 1)) :
    (sys_write(1, "deps_direct: ", 13) + ga_write_u64(1, nd, sc) + sys_write(1, "\n", 1)) in
  let u1 = ga_put64(st, 0, q) + ga_put64(st, 8, cbuf) + ga_put64(st, 16, is_callers) + ga_put64(st, 24, 1) + ga_put64(st, 32, sc) + ga_put64(st, 40, 0) in
  let e1 = iterate(ga_imp_prt_bfs_step, q_cnt, st + ((w0 + u1) & 0), 0) in
  let w1 = is_callers == 1 ?
    (sys_write(1, "callers_transitive: ", 20) + ga_write_u64(1, nt, sc) + sys_write(1, "\n", 1)) :
    (sys_write(1, "deps_transitive: ", 17) + ga_write_u64(1, nt, sc) + sys_write(1, "\n", 1)) in
  let u2 = ga_put64(st, 24, 2) + ga_put64(st, 40, 0) in
  let e2 = iterate(ga_imp_prt_bfs_step, q_cnt, st + ((w1 + u2) & 0), 0) in
  (e1 + e2) & 0;

/// Iteration step accumulating one decimal ASCII digit into a u64 value.
effect(mmap) fn ga_imp_pu64_step(acc:int, i:int, buf:int) -> int =
  let c = buf_byte(buf, i) in (c >= 48 && c <= 57) ? ((acc * 10) + (c - 48)) : acc;

/// Parse decimal u64 from buf[0..n).
effect(mmap) fn ga_imp_parse_u64(buf:int, n:int) -> int =
  iterate(ga_imp_pu64_step, n, 0, buf);

/// Iteration step parsing one edge line into the impact reverse-caller index.
effect(mmap) fn ga_imp_inv_step(st:int, _i:int, src_buf:int) -> int =
  let pos = buf_u64(st, 0) in let n = buf_u64(st, 32) in let ln = buf_u64(st, 8) in
  (pos >= n || ln > buf_u64(st, 24)) ? st : (
    let sc = buf_u64(st, 40) in
    let nl0 = ga_imp_fch(src_buf, pos, n, 10, sc) in
    let lend = nl0 >= 0 ? nl0 : n in let llen = lend - pos in
    let in_win = ln >= buf_u64(st, 16) ? 1 : 0 in
    let kw = sc + 160 in
    let uk0 = buf_set_u64(kw, 0, 8315178084276987250) in
    let uk1 = buf_set_u64(kw, 8, 32481164592901733) in
    let uk2 = buf_set_u64(kw, 16, 7953754356895346281) + ga_sb(kw, 24, 116) in
    let uk3 = buf_set_u64(kw, 32, 11387033745584993) in
    let match_kw = (in_win == 1 && llen > 4 && (
      ga_imp_contains(src_buf + pos, llen, kw, 8, sc + 64) == 1 ||
      ga_imp_contains(src_buf + pos, llen, kw + 8, 7, sc + 64) == 1 ||
      ga_imp_contains(src_buf + pos, llen, kw + 16, 9, sc + 64) == 1 ||
      ga_imp_contains(src_buf + pos, llen, kw + 32, 7, sc + 64) == 1
    )) ? 1 : 0 in
    let u_o = match_kw == 1 ? (
      let obuf = buf_u64(st, 56) in let olen = buf_u64(st, 64) in
      let clen = llen > 180 ? 180 : llen in
      let a0 = (olen + clen + 16 < 32768) ? (
        ga_sb(obuf, olen, 32) + ga_sb(obuf, olen + 1, 32) +
        ga_memcpy(obuf + olen + 2, src_buf + pos, clen) +
        ga_sb(obuf, olen + 2 + clen, 10) +
        ga_put64(st, 64, olen + 3 + clen) +
        ga_put64(st, 48, buf_u64(st, 48) + 1)
      ) : 0 in
      a0 & 0
    ) : 0 in
    let u_p = ga_put64(st, 0, lend + 1) + ga_put64(st, 8, ln + 1) in
    st + ((uk0 + uk1 + uk2 + uk3 + u_o + u_p) & 0)
  );

/// Scan source file around def_line and emit requires/ensures/invariant/assert lines.
effect(mmap, fs_ro, fs_rw) fn ga_imp_emit_invariants(mem:int, file_ptr:int, file_len:int, def_line:int, sc:int) -> int =
  let p = mem + 3072 in let u_cp = ga_memcpy(p, file_ptr, file_len) + ga_sb(p, file_len, 0) in
  let fd = sys_openat(0 - 100, p + (u_cp & 0), 131072, 0) in
  fd < 0 ? sys_write(1, "invariants: unavailable\n", 24) : (
    let src_buf = mem + 27267072 in let n = sys_read(fd, src_buf, 4194300) in let cl = sys_close(fd) in
    n <= 0 ? (sys_write(1, "invariants: 0\n", 14) + (cl & 0)) : (
      let lo = def_line > 6 ? (def_line - 6) : 1 in let hi = def_line + 18 in
      let st = mem + 1792 in
      let u0 = ga_put64(st, 0, 0) + ga_put64(st, 8, 1) + ga_put64(st, 16, lo) + ga_put64(st, 24, hi) +
               ga_put64(st, 32, n) + ga_put64(st, 40, sc) + ga_put64(st, 48, 0) + ga_put64(st, 56, mem + 41160704) +
               ga_put64(st, 64, 0) in
      let sr = iterate(ga_imp_inv_step, 4096, st + (u0 & 0), src_buf) in
      let cnt = buf_u64(sr, 48) in let olen = buf_u64(sr, 64) in
      let w0 = sys_write(1, "invariants: ", 12) + ga_write_u64(1, cnt, sc) + sys_write(1, "\n", 1) in
      let w1 = olen > 0 ? sys_write(1, mem + 41160704, olen) : 0 in
      (w0 + w1 + cl) & 0
    )
  );

/// Iteration step scanning one line for caller-impact graph membership checks.
effect(mmap) fn ga_imp_chk_step(st:int, _i:int, cbuf:int) -> int =
  let pos = buf_u64(st, 0) in let n = buf_u64(st, 8) in
  pos >= n ? st : (
    let sc = buf_u64(st, 32) in
    let nl0 = ga_imp_fch(cbuf, pos, n, 10, sc) in
    let lend = nl0 >= 0 ? nl0 : n in
    let is_hdr = (lend <= pos || buf_byte(cbuf, pos) == 35) ? 1 : 0 in
    let t1 = is_hdr == 1 ? (0 - 1) : ga_imp_fch(cbuf, pos, lend, 9, sc) in
    let t2 = t1 >= 0 ? ga_imp_fch(cbuf, t1 + 1, lend, 9, sc) : (0 - 1) in
    let t3 = t2 >= 0 ? ga_imp_fch(cbuf, t2 + 1, lend, 9, sc) : (0 - 1) in
    let t4 = t3 >= 0 ? ga_imp_fch(cbuf, t3 + 1, lend, 9, sc) : (0 - 1) in
    let t5 = t4 >= 0 ? ga_imp_fch(cbuf, t4 + 1, lend, 9, sc) : (0 - 1) in
    let t6 = t5 >= 0 ? ga_imp_fch(cbuf, t5 + 1, lend, 9, sc) : (0 - 1) in
    let fp = buf_u64(st, 16) in let fl = buf_u64(st, 24) in
    let hit_src = (t4 >= 0 && t5 > t4) ? ga_imp_contains(cbuf + t4 + 1, t5 - (t4 + 1), fp, fl, sc + 64) : 0 in
    let hit_inp = (hit_src == 0 && t5 >= 0 && t6 > t5) ? ga_imp_contains(cbuf + t5 + 1, t6 - (t5 + 1), fp, fl, sc + 64) : 0 in
    let hit = (hit_src == 1 || hit_inp == 1) ? 1 : 0 in
    let u_o = (hit == 1 && buf_u64(st, 40) < 20) ? (
      let obuf = buf_u64(st, 48) in let olen = buf_u64(st, 56) in
      let idlen = t1 - pos in
      let role_len = hit_src == 1 ? 9 : 8 in
      let a0 = (olen + idlen + 16 < 32768) ? (
        ga_sb(obuf, olen, 32) + ga_sb(obuf, olen + 1, 32) +
        ga_memcpy(obuf + olen + 2, cbuf + pos, idlen) +
        ga_sb(obuf, olen + 2 + idlen, 32) +
        ga_sb(obuf, olen + 3 + idlen, 40) +
        (hit_src == 1 ? (
          ga_sb(obuf, olen + 4 + idlen, 115) + ga_sb(obuf, olen + 5 + idlen, 111) +
          ga_sb(obuf, olen + 6 + idlen, 117) + ga_sb(obuf, olen + 7 + idlen, 114) +
          ga_sb(obuf, olen + 8 + idlen, 99) + ga_sb(obuf, olen + 9 + idlen, 101) +
          ga_sb(obuf, olen + 10 + idlen, 41)
        ) : (
          ga_sb(obuf, olen + 4 + idlen, 105) + ga_sb(obuf, olen + 5 + idlen, 110) +
          ga_sb(obuf, olen + 6 + idlen, 112) + ga_sb(obuf, olen + 7 + idlen, 117) +
          ga_sb(obuf, olen + 8 + idlen, 116) + ga_sb(obuf, olen + 9 + idlen, 41)
        )) +
        ga_sb(obuf, olen + 2 + idlen + role_len, 10) +
        ga_put64(st, 56, olen + 3 + idlen + role_len) +
        ga_put64(st, 40, buf_u64(st, 40) + 1)
      ) : 0 in
      a0 & 0
    ) : 0 in
    let u_p = ga_put64(st, 0, lend + 1) in
    st + ((u_o + u_p) & 0)
  );

/// Scan ci/checks.tsv and emit checks whose source or inputs contain file_ptr[0..file_len).
effect(mmap, fs_ro, fs_rw) fn ga_imp_emit_checks(mem:int, file_ptr:int, file_len:int, sc:int) -> int =
  let fd = sys_openat(0 - 100, ga_imp_checks_path(mem + 3072), 131072, 0) in
  fd < 0 ? sys_write(1, "checks: unavailable\n", 20) : (
    let cbuf = mem + 25169920 in let n = sys_read(fd, cbuf, 2097150) in let cl = sys_close(fd) in
    n <= 0 ? (sys_write(1, "checks: 0\n", 10) + (cl & 0)) : (
      let st = mem + 1792 in
      let u0 = ga_put64(st, 0, 0) + ga_put64(st, 8, n) + ga_put64(st, 16, file_ptr) + ga_put64(st, 24, file_len) +
               ga_put64(st, 32, sc) + ga_put64(st, 40, 0) + ga_put64(st, 48, mem + 41160704) + ga_put64(st, 56, 0) in
      let sr = iterate(ga_imp_chk_step, 1024, st + (u0 & 0), cbuf) in
      let cnt = buf_u64(sr, 40) in let olen = buf_u64(sr, 56) in
      let w0 = sys_write(1, "checks: ", 8) + ga_write_u64(1, cnt, sc) + sys_write(1, "\n", 1) in
      let w1 = olen > 0 ? sys_write(1, mem + 41160704, olen) : 0 in
      (w0 + w1 + cl) & 0
    )
  );

/// Scan backward up to 512 bytes from p to find start of line (byte after previous LF, or 0).
effect(mmap) fn ga_q_bol_step(pos:int, i:int, buf:int) -> int =
  pos >= 0 ? pos : (
    let idx = buf_u64(buf, 0) - 1 - i in
    idx < 0 ? 0 : (buf_byte(buf_u64(buf, 8), idx) == 10 ? (idx + 1) : pos)
  );

/// Check candidate exact-symbol match at byte offset p in sbuf for column-2 \t<sym>\t.
/// st: [0]=sym_ptr [8]=sym_len [16]=n [24]=pos [32]=found_start [40]=found_end [48]=other_defs [56]=eqsc [64]=sc [72]=q0 [80]=q0m
effect(mmap) fn ga_q_sym_check_pos(st:int, sbuf:int, p:int) -> int =
  let n = buf_u64(st, 16) in let slen = buf_u64(st, 8) in
  (p <= 0 || p + slen >= n) ? st :
  (buf_byte(sbuf, p) != buf_u64(st, 72) || buf_byte(sbuf, p - 1) != 9 || buf_byte(sbuf, p + slen) != 9) ? st :
  ga_imp_eq(sbuf + p, buf_u64(st, 0), slen, buf_u64(st, 56)) == 0 ? st : (
    let sc = buf_u64(st, 64) in
    let u_b = ga_put64(sc, 0, p) + ga_put64(sc, 8, sbuf) in
    let ls0 = iterate(ga_q_bol_step, 512, 0 - 1, sc + (u_b & 0)) in
    let ls = ls0 < 0 ? 0 : ls0 in
    let is_hdr = buf_byte(sbuf, ls) == 35 ? 1 : 0 in
    let t1 = is_hdr == 1 ? (0 - 1) : ga_imp_fch(sbuf, ls, p, 9, sc) in
    t1 != (p - 1) ? st : (
      let nl0 = ga_imp_fch(sbuf, p + slen + 1, n, 10, sc) in
      let le = nl0 >= 0 ? nl0 : n in
      let fs = buf_u64(st, 32) in
      let u1 = fs < 0 ? (ga_put64(st, 32, ls) + ga_put64(st, 40, le)) :
                        ga_put64(st, 48, buf_u64(st, 48) + 1) in
      st + (u1 & 0)
    )
  );

/// Check all 8 bytes of a word at sbuf+off when SWAR mask hit != 0 for exact symbol match.
effect(mmap) fn ga_q_sym_check_w(st:int, sbuf:int, off:int, hit:int) -> int =
  let s0 = (hit & 128) == 0 ? st : ga_q_sym_check_pos(st, sbuf, off) in
  let s1 = (hit & 32768) == 0 ? s0 : ga_q_sym_check_pos(s0, sbuf, off + 1) in
  let s2 = (hit & 8388608) == 0 ? s1 : ga_q_sym_check_pos(s1, sbuf, off + 2) in
  let s3 = (hit & 2147483648) == 0 ? s2 : ga_q_sym_check_pos(s2, sbuf, off + 3) in
  let s4 = (hit & 549755813888) == 0 ? s3 : ga_q_sym_check_pos(s3, sbuf, off + 4) in
  let s5 = (hit & 140737488355328) == 0 ? s4 : ga_q_sym_check_pos(s4, sbuf, off + 5) in
  let s6 = (hit & 36028797018963968) == 0 ? s5 : ga_q_sym_check_pos(s5, sbuf, off + 6) in
  (hit & (0 - 9223372036854775808)) == 0 ? s6 : ga_q_sym_check_pos(s6, sbuf, off + 7);

/// 64-byte unrolled SWAR block scan over atlas-symbols.tsv for exact column-2 symbol match.
effect(mmap) fn ga_q_sym_blk64_step(st:int, bi:int, sbuf:int) -> int =
  let off = bi * 64 in
  let ones = 72340172838076673 in let hi = 128 * ones in let q0m = buf_u64(st, 80) in
  let x0 = buf_u64(sbuf, off) ^ q0m in let h0 = (x0 - ones) & (0 - 1 - x0) & hi in
  let x1 = buf_u64(sbuf, off + 8) ^ q0m in let h1 = (x1 - ones) & (0 - 1 - x1) & hi in
  let x2 = buf_u64(sbuf, off + 16) ^ q0m in let h2 = (x2 - ones) & (0 - 1 - x2) & hi in
  let x3 = buf_u64(sbuf, off + 24) ^ q0m in let h3 = (x3 - ones) & (0 - 1 - x3) & hi in
  let x4 = buf_u64(sbuf, off + 32) ^ q0m in let h4 = (x4 - ones) & (0 - 1 - x4) & hi in
  let x5 = buf_u64(sbuf, off + 40) ^ q0m in let h5 = (x5 - ones) & (0 - 1 - x5) & hi in
  let x6 = buf_u64(sbuf, off + 48) ^ q0m in let h6 = (x6 - ones) & (0 - 1 - x6) & hi in
  let x7 = buf_u64(sbuf, off + 56) ^ q0m in let h7 = (x7 - ones) & (0 - 1 - x7) & hi in
  (h0 | h1 | h2 | h3 | h4 | h5 | h6 | h7) == 0 ? st : (
    let s0 = h0 == 0 ? st : ga_q_sym_check_w(st, sbuf, off, h0) in
    let s1 = h1 == 0 ? s0 : ga_q_sym_check_w(s0, sbuf, off + 8, h1) in
    let s2 = h2 == 0 ? s1 : ga_q_sym_check_w(s1, sbuf, off + 16, h2) in
    let s3 = h3 == 0 ? s2 : ga_q_sym_check_w(s2, sbuf, off + 24, h3) in
    let s4 = h4 == 0 ? s3 : ga_q_sym_check_w(s3, sbuf, off + 32, h4) in
    let s5 = h5 == 0 ? s4 : ga_q_sym_check_w(s4, sbuf, off + 40, h5) in
    let s6 = h6 == 0 ? s5 : ga_q_sym_check_w(s5, sbuf, off + 48, h6) in
    h7 == 0 ? s6 : ga_q_sym_check_w(s6, sbuf, off + 56, h7)
  );

/// Tail byte check step after 64-byte SWAR blocks in atlas-symbols.tsv exact-symbol lookup.
effect(mmap) fn ga_q_sym_tail_step(st:int, ti:int, sbuf:int) -> int =
  ga_q_sym_check_pos(st, sbuf, buf_u64(st, 88) + ti);

/// Copy one byte of caller line buffer when building ATLAS_QUERY request.
effect(mmap) fn ga_q_ipc_copy_step(off:int, i:int, ctx:int) -> int =
  let dst = buf_u64(ctx, 0) in let src = buf_u64(ctx, 8) in
  let u = ga_sb(dst, off, buf_byte(src, i) & 255) in
  off + 1 + (u & 0);

/// Loop-read ATLAS_QUERY reply from AF_UNIX socket fd into rbuf until EOF or cap.
effect(mmap, read) fn ga_q_ipc_read_step(st:int, i:int, fd:int) -> int =
  let rbuf = buf_u64(st, 0) in let pos = buf_u64(st, 8) in let done = buf_u64(st, 16) in
  (done != 0 || pos >= 16300) ? st : (
    let r = sys_read(fd, rbuf + pos, 16300 - pos) in
    r <= 0 ? (let u = ga_put64(st, 16, 1) in st + (u & 0)) :
    (let u = ga_put64(st, 8, pos + r) in st + (u & 0))
  );

/// Emit one graph row from gsd ATLAS_QUERY --graph reply; mode 0=dep, 1=dep_trans, 2=caller, 3=caller_trans.
effect(mmap, write) fn ga_q_ipc_graph_row_step(pos:int, i:int, ctx:int) -> int =
  let rbuf = buf_u64(ctx, 0) in let rn = buf_u64(ctx, 8) in let sc = buf_u64(ctx, 16) in
  let mode = buf_u64(ctx, 24) in
  let stop = buf_u64(ctx, 32) in
  (stop != 0 || pos >= rn) ? pos : (
    let nl0 = ga_imp_fch(rbuf, pos, rn, 10, sc) in
    let le = nl0 >= 0 ? nl0 : rn in
    let c0 = buf_byte(rbuf, pos) in
    let is_hdr = (ga_imp_fch(rbuf, pos, le, 61, sc) >= 0 &&
                  (c0 == 68 || c0 == 67 || c0 == 71)) ? 1 : 0 in
    is_hdr == 1 ? (pos + (ga_put64(ctx, 32, 1) & 0)) : (
      let w = mode == 0 ? (
        sys_write(1, "  ", 2) + sys_write(1, rbuf + pos, le - pos) + sys_write(1, "\n", 1)
      ) : mode == 1 ? (
        let t1 = ga_imp_fch(rbuf, pos, le, 9, sc) in
        (t1 > pos && t1 + 1 < le) ? (
          sys_write(1, "  ", 2) + sys_write(1, rbuf + pos, t1 - pos) +
          sys_write(1, " (d=", 4) + sys_write(1, rbuf + t1 + 1, le - (t1 + 1)) +
          sys_write(1, ")\n", 2)
        ) : 0
      ) : mode == 2 ? (
        let t1 = ga_imp_fch(rbuf, pos, le, 9, sc) in
        (t1 > pos && t1 + 1 < le) ? (
          sys_write(1, "  ", 2) + sys_write(1, rbuf + t1 + 1, le - (t1 + 1)) +
          sys_write(1, " @ ", 3) + sys_write(1, rbuf + pos, t1 - pos) + sys_write(1, "\n", 1)
        ) : 0
      ) : (
        let t1 = ga_imp_fch(rbuf, pos, le, 9, sc) in
        let t2 = t1 >= 0 ? ga_imp_fch(rbuf, t1 + 1, le, 9, sc) : (0 - 1) in
        (t1 > pos && t2 > t1 && t2 + 1 < le) ? (
          sys_write(1, "  ", 2) + sys_write(1, rbuf + t1 + 1, t2 - (t1 + 1)) +
          sys_write(1, " (d=", 4) + sys_write(1, rbuf + t2 + 1, le - (t2 + 1)) +
          sys_write(1, ") @ ", 4) + sys_write(1, rbuf + pos, t1 - pos) + sys_write(1, "\n", 1)
        ) : 0
      ) in
      (le + 1) + (w & 0)
    )
  );

/// Emit one KEY=<count> graph section from gsd ATLAS_QUERY --graph reply; returns next byte offset.
effect(mmap, write) fn ga_q_ipc_emit_graph_sec(mem:int, rbuf:int, rn:int, pos:int, mode:int, sc:int) -> int =
  pos >= rn ? rn : (
    let nl0 = ga_imp_fch(rbuf, pos, rn, 10, sc) in
    let le = nl0 >= 0 ? nl0 : rn in
    let eq = ga_imp_fch(rbuf, pos, le, 61, sc) in
    eq < 0 ? pos : (
      let cnt = ga_imp_parse_u64(rbuf + eq + 1, le - (eq + 1)) in
      let wh = mode == 0 ? (sys_write(1, "deps_direct: ", 13) + ga_write_u64(1, cnt, sc) + sys_write(1, "\n", 1)) :
               mode == 1 ? (sys_write(1, "deps_transitive: ", 17) + ga_write_u64(1, cnt, sc) + sys_write(1, "\n", 1)) :
               mode == 2 ? (sys_write(1, "callers_direct: ", 16) + ga_write_u64(1, cnt, sc) + sys_write(1, "\n", 1)) :
                           (sys_write(1, "callers_transitive: ", 20) + ga_write_u64(1, cnt, sc) + sys_write(1, "\n", 1)) in
      let rctx = mem + 3840 in
      let uq = ga_put64(rctx, 0, rbuf) + ga_put64(rctx, 8, rn) + ga_put64(rctx, 16, sc) +
               ga_put64(rctx, 24, mode) + ga_put64(rctx, 32, 0) in
      iterate(ga_q_ipc_graph_row_step, 128, le + 1 + ((wh + uq) & 0), rctx)
    )
  );

/// Emit one direct-caller row from gsd ATLAS_QUERY reply as "  <caller> @ <file>:<line>\n".
effect(mmap, write) fn ga_q_ipc_caller_step(pos:int, i:int, ctx:int) -> int =
  let rbuf = buf_u64(ctx, 0) in let rn = buf_u64(ctx, 8) in let sc = buf_u64(ctx, 16) in
  pos >= rn ? rn : (
    let nl0 = ga_imp_fch(rbuf, pos, rn, 10, sc) in
    let le = nl0 >= 0 ? nl0 : rn in
    let tab = ga_imp_fch(rbuf, pos, le, 9, sc) in
    let w = (tab > pos && tab + 1 < le) ?
      (sys_write(1, "  ", 2) + sys_write(1, rbuf + tab + 1, le - (tab + 1)) +
       sys_write(1, " @ ", 3) + sys_write(1, rbuf + pos, tab - pos) + sys_write(1, "\n", 1)) : 0 in
    (le + 1) + (w & 0)
  );

/// Try fast O(1) graph query against resident gsd socket (0=gsd.sock, 1=gsd-ipc.sock); returns 1 on graph hit else 0.
effect(mmap, fs_ro, net_tcp, read, write, close) fn ga_q_ipc_try_sock(mem:int, sym:int, slen:int, is_ipc:int) -> int =
  let fd = ga_ipc_connect(mem, is_ipc) in
  fd < 0 ? 0 : (
    let req = mem + 3072 in
    let u0 = buf_set_u64(req, 0, 6147799777519883329) + buf_set_u64(req, 8, 542724677) in
    let cctx = mem + 3328 in
    let uc = ga_put64(cctx, 0, req) + ga_put64(cctx, 8, sym) in
    let endp = iterate(ga_q_ipc_copy_step, slen, 12 + ((u0 + uc) & 0), cctx) in
    let uf = buf_set_u64(req, endp, 7525622121321278752) in
    let un = ga_sb(req, endp + 8, 10) in
    let rlen = endp + 9 + ((uf + un) & 0) in
    let w = sys_write(fd, req, rlen) in
    let rbuf = mem + 65536 in
    let rst = mem + 3584 in
    let ur = ga_put64(rst, 0, rbuf) + ga_put64(rst, 8, 0) + ga_put64(rst, 16, 0) in
    let rf = w == rlen ? iterate(ga_q_ipc_read_step, 16, rst + (ur & 0), fd) : (rst + (ur & 0)) in
    let rn = buf_u64(rf, 8) in
    let cl = sys_close(fd) in
    let is_def = (rn >= 16 && buf_byte(rbuf, 0) == 68 && buf_byte(rbuf, 1) == 69 &&
                  buf_byte(rbuf, 2) == 70 && buf_byte(rbuf, 3) == 32) ? 1 : 0 in
    is_def == 0 ? (0 + (cl & 0)) : (
      let sc = mem + 1024 in
      let nl0 = ga_imp_fch(rbuf, 4, rn, 10, sc) in
      let fe = nl0 >= 0 ? nl0 : rn in
      let cp0 = fe + 1 in
      let has_graph = (cp0 + 7 < rn &&
                       buf_byte(rbuf, cp0) == 71 && buf_byte(rbuf, cp0 + 1) == 82 &&
                       buf_byte(rbuf, cp0 + 2) == 65 && buf_byte(rbuf, cp0 + 3) == 80 &&
                       buf_byte(rbuf, cp0 + 4) == 72 && buf_byte(rbuf, cp0 + 5) == 61) ? 1 : 0 in
      has_graph == 0 ? (0 + (cl & 0)) : (
        let t1 = ga_imp_fch(rbuf, 4, fe, 9, sc) in
        let t2 = t1 >= 0 ? ga_imp_fch(rbuf, t1 + 1, fe, 9, sc) : (0 - 1) in
        let t3 = t2 >= 0 ? ga_imp_fch(rbuf, t2 + 1, fe, 9, sc) : (0 - 1) in
        let t4 = t3 >= 0 ? ga_imp_fch(rbuf, t3 + 1, fe, 9, sc) : (0 - 1) in
        (t1 < 0 || t2 < 0 || t3 < 0 || t4 < 0) ? (0 + (cl & 0)) : (
          let col0 = ga_imp_fch(rbuf, 4, t1, 58, sc) in
          let fptr = rbuf + 4 in let flen = col0 >= 0 ? (col0 - 4) : (t1 - 4) in
          let def_line = col0 >= 0 ? ga_imp_parse_u64(rbuf + col0 + 1, t1 - (col0 + 1)) : 1 in
          let wi =
            sys_write(1, "symbol: ", 8) + sys_write(1, sym, slen) + sys_write(1, "\n", 1) +
            sys_write(1, "location: ", 10) + sys_write(1, rbuf + 4, t1 - 4) + sys_write(1, "\n", 1) +
            sys_write(1, "file: ", 6) + sys_write(1, fptr, flen) + sys_write(1, "\n", 1) +
            sys_write(1, "signature: ", 11) + sys_write(1, rbuf + t2 + 1, t3 - (t2 + 1)) + sys_write(1, "\n", 1) +
            sys_write(1, "effects: ", 9) + sys_write(1, rbuf + t3 + 1, t4 - (t3 + 1)) + sys_write(1, "\n", 1) +
            sys_write(1, "doc: ", 5) + sys_write(1, rbuf + t4 + 1, fe - (t4 + 1)) + sys_write(1, "\n", 1) in
          let ws = is_ipc == 0 ?
            sys_write(1, "callers_source: gsd.sock\n", 25) :
            sys_write(1, "callers_source: gsd-ipc.sock\n", 29) in
          let gnl0 = ga_imp_fch(rbuf, cp0, rn, 10, sc) in
          let gnl = gnl0 >= 0 ? gnl0 : rn in
          let gedg = ga_imp_parse_u64(rbuf + cp0 + 6, gnl - (cp0 + 6)) in
          let we = sys_write(1, "graph_edges: ", 13) + ga_write_u64(1, gedg, sc) + sys_write(1, "\n", 1) in
          let p1 = ga_q_ipc_emit_graph_sec(mem, rbuf, rn, gnl + 1, 0, sc) in
          let p2 = ga_q_ipc_emit_graph_sec(mem, rbuf, rn, p1, 1, sc) in
          let p3 = ga_q_ipc_emit_graph_sec(mem, rbuf, rn, p2, 2, sc) in
          let p4 = ga_q_ipc_emit_graph_sec(mem, rbuf, rn, p3, 3, sc) in
          let w_inv = ga_imp_emit_invariants(mem, fptr, flen, def_line, sc) in
          let w_chk = ga_imp_emit_checks(mem, fptr, flen, sc) in
          1 + ((cl + wi + ws + we + p4 + w_inv + w_chk) & 0)
        )
      )
    )
  );

/// Primary fast path for ga_do_query: try gsd-ipc.sock (<1ms), then gsd.sock; return 1 on hit else 0.
effect(mmap, fs_ro, net_tcp, read, write, close) fn ga_q_ipc_try(mem:int, sym:int, slen:int) -> int =
  let h0 = ga_q_ipc_try_sock(mem, sym, slen, 1) in
  h0 == 1 ? 1 : ga_q_ipc_try_sock(mem, sym, slen, 0);

/// Count newline bytes in raw GSBI lookup buffer for other_defs calculation.
effect(mmap) fn ga_bc_nl_cnt_step(st:int, i:int, raw:int) -> int =
  let n = buf_u64(st, 0) in
  i >= n ? st : (
    let c = buf_u64(st, 8) in
    let u = buf_byte(raw, i) == 10 ? ga_put64(st, 8, c + 1) : 0 in
    st + (u & 0)
  );

/// Invoke gs-atlas-bin-cache lookup into raw buffer; return bytes read on exit 0 else 0.
effect(mmap, fs_ro, read, write, close) fn ga_bc_exec_raw(mem:int, q:int, raw:int, maxl:int) -> int =
  let gsc = mem + 53248 in
  let sb = ga_bc_bin_path(gsc + 512) in
  let a1 = ga_bc_arg_lookup(gsc + 640) in
  let a2 = ga_bc_gsbi_path(gsc + 704) in
  let bfd = sys_openat(0 - 100, sb, 131072, 0) in
  bfd < 0 ? 0 : (
    let bcl = sys_close(bfd) in
    let cfd = sys_openat(0 - 100, a2, 131072, 0) in
    cfd < 0 ? (0 + (bcl & 0)) : (
      let ccl = sys_close(cfd) in
      let fds = gsc in
      let pr = sys_pipe2(fds, 0) in
      pr < 0 ? (0 + ((bcl + ccl) & 0)) : (
        let rfd = buf_byte(fds, 0) | (buf_byte(fds, 1) << 8) | (buf_byte(fds, 2) << 16) | (buf_byte(fds, 3) << 24) in
        let wfd = buf_byte(fds, 4) | (buf_byte(fds, 5) << 8) | (buf_byte(fds, 6) << 16) | (buf_byte(fds, 7) << 24) in
        let pid = sys_fork() in
        pid < 0 ? (let c0 = sys_close(rfd) + sys_close(wfd) in 0 + ((bcl + ccl + c0) & 0)) :
        pid == 0 ? (
          let d0 = sys_dup2(wfd, 1) in let d1 = sys_close(rfd) + sys_close(wfd) in
          let av = gsc + 64 in let ep = gsc + 128 in
          let u0 = ga_put64(av, 0, sb) + ga_put64(av, 8, a1) + ga_put64(av, 16, a2) + ga_put64(av, 24, q) + ga_put64(av, 32, 0) + ga_put64(ep, 0, 0) in
          let ex = sys_execve(sb, av, ep + ((d0 + d1 + u0) & 0)) in
          sys_exit(127 + (ex & 0))
        ) : (
          let cw = sys_close(wfd) in let sc = mem + 49600 in
          let nr = ga_og_read_all(rfd, raw, maxl, sc) in
          let cr = sys_close(rfd) in
          let stp = gsc + 16 in let w = sys_wait4(pid, stp, 0, 0) in
          let wst = buf_byte(stp, 0) | (buf_byte(stp, 1) << 8) | (buf_byte(stp, 2) << 16) | (buf_byte(stp, 3) << 24) in
          let exc = (wst & 127) == 0 ? ((wst >> 8) & 255) : 127 in
          (w < 0 || exc != 0 || nr <= 0) ? (0 + ((bcl + ccl + cw + cr) & 0)) : (nr + ((bcl + ccl + cw + cr) & 0))
        )
      )
    )
  );

/// Fast-path `gs-atlas query <sym>` symbol lookup using gs-atlas-bin-cache; return 1 on hit else 0.
effect(mmap, fs_ro, fs_rw, net_tcp, fstat, read, write, fsync, close, rename, unlinkat) fn ga_bc_query_try(mem:int, sym:int, slen:int) -> int =
  let raw = mem + 4096 in
  let nr = ga_bc_exec_raw(mem, sym, raw, 262144) in
  nr <= 0 ? 0 : (
    let sc = mem + 1024 in let cst = mem + 512 in
    let nl0 = ga_imp_fch(raw, 0, nr, 10, sc) in
    let fe = nl0 >= 0 ? nl0 : nr in
    let t1 = ga_imp_fch(raw, 0, fe, 9, sc) in
    let t2 = t1 >= 0 ? ga_imp_fch(raw, t1 + 1, fe, 9, sc) : (0 - 1) in
    let t3 = t2 >= 0 ? ga_imp_fch(raw, t2 + 1, fe, 9, sc) : (0 - 1) in
    let t4 = t3 >= 0 ? ga_imp_fch(raw, t3 + 1, fe, 9, sc) : (0 - 1) in
    (t1 < 0 || t2 < 0 || t3 < 0 || t4 < 0) ? 0 : (
      let uz = ga_put64(cst, 0, nr) + ga_put64(cst, 8, 0) in
      let cr = iterate(ga_bc_nl_cnt_step, 262144, cst + (uz & 0), raw) in
      let nlines = buf_u64(cr, 8) in
      let odefs = nlines > 1 ? (nlines - 1) : 0 in
      let col0 = ga_imp_fch(raw, 0, t1, 58, sc) in
      let fptr = raw in let flen = col0 >= 0 ? col0 : t1 in
      let def_line = col0 >= 0 ? ga_imp_parse_u64(raw + col0 + 1, t1 - (col0 + 1)) : 1 in
      let wi =
        sys_write(1, "symbol: ", 8) + sys_write(1, sym, slen) + sys_write(1, "\n", 1) +
        sys_write(1, "location: ", 10) + sys_write(1, raw, t1) + sys_write(1, "\n", 1) +
        sys_write(1, "file: ", 6) + sys_write(1, fptr, flen) + sys_write(1, "\n", 1) +
        sys_write(1, "signature: ", 11) + sys_write(1, raw + t2 + 1, t3 - (t2 + 1)) + sys_write(1, "\n", 1) +
        sys_write(1, "effects: ", 9) + sys_write(1, raw + t3 + 1, t4 - (t3 + 1)) + sys_write(1, "\n", 1) +
        sys_write(1, "doc: ", 5) + sys_write(1, raw + t4 + 1, fe - (t4 + 1)) + sys_write(1, "\n", 1) in
      let w_od = odefs > 0 ? (sys_write(1, "other_defs: ", 12) + ga_write_u64(1, odefs, sc) + sys_write(1, "\n", 1)) : 0 in
      let cfd0 = ga_cwd_has_git(mem + 2048) == 1 ? sys_openat(0 - 100, ga_path_kind(mem + 2048, 5), 131072, 0) : (0 - 1) in
      let use_gsd = cfd0 < 0 ? 1 : 0 in
      let cfd = cfd0 >= 0 ? cfd0 : (let sp = ga_z_state_dir_path(mem + 2560, 5) in sys_openat(0 - 100, sp != 0 ? sp : ga_imp_gsd_callers_path(mem + 2560), 131072, 0)) in
      let wg = cfd < 0 ? sys_write(1, "callers_source: unavailable\n", 28) : (
        let cbuf = mem + 8392704 in let cn = sys_read(cfd, cbuf, 16777000) in let fst_ok = sys_fstat(cfd, mem + 26214784) == 0 ? 1 : 0 in let ccl = sys_close(cfd) in
        let ws = use_gsd == 0 ?
          sys_write(1, "callers_source: evolution/atlas-callers.tsv\n", 44) :
          sys_write(1, "callers_source: $GS_STATE_DIR/atlas-callers.tsv\n", 48) in
        let ec = ga_cal_idx_load_or_build(mem, cbuf, cn, use_gsd, sc, fst_ok) in
        let we = sys_write(1, "graph_edges: ", 13) + ga_write_u64(1, ec, sc) + sys_write(1, "\n", 1) in
        let ndep = ga_imp_bfs(mem, 1, sym, slen, 4, 64) in
        let wd = ga_imp_emit_bfs(mem, ndep, 0, sc) in
        let ncal = ga_imp_bfs(mem, 0, sym, slen, 4, 64) in
        let wc = ga_imp_emit_bfs(mem, ncal, 1, sc) in
        (ccl + ws + we + wd + wc) & 0
      ) in
      let w_inv = ga_imp_emit_invariants(mem, fptr, flen, def_line, sc) in
      let w_chk = ga_imp_emit_checks(mem, fptr, flen, sc) in
      1 + ((wi + w_od + wg + w_inv + w_chk) & 0)
    )
  );

/// Single concise dependency/consumer/impact query for an unfamiliar agent (gs-atlas impact|query <sym>).
effect(mmap, fs_ro, fs_rw, net_tcp, fstat, read, write, fsync, close, rename, unlinkat) fn ga_do_query(ac:int, mem:int) -> int =
  ac < 3 ? (let w = sys_write(2, "Usage: gs-atlas query <symbol>\n", 31) in 2 + (w & 0)) : (
    let sym = cli_argv_ptr(2) in let slen = ga_strlen(sym, 128, mem + 256) in
    slen <= 0 ? 2 : (
      ga_q_ipc_try(mem, sym, slen) == 1 ? 0 : (
      ga_bc_query_try(mem, sym, slen) == 1 ? 0 : (
      let sfd = ga_z_open_symbols(mem) in
      sfd < 0 ? (let w = sys_write(2, "ERR missing evolution/atlas-symbols.tsv and $GS_STATE_DIR/atlas-symbols.tsv\n", 76) in 1 + (w & 0)) : (
        let sbuf = mem + 4096 in let sn = sys_read(sfd, sbuf, 8388600) in let scl = sys_close(sfd) in
        sn <= 0 ? (1 + (scl & 0)) : (
          let st = mem + 512 in let sc = mem + 1024 in let eqsc = mem + 1280 in
          let u0 = ga_put64(st, 0, sym) + ga_put64(st, 8, slen) + ga_put64(st, 16, sn) +
                   ga_put64(st, 24, 0) + ga_put64(st, 32, 0 - 1) + ga_put64(st, 40, 0) +
                   ga_put64(st, 48, 0) + ga_put64(st, 56, eqsc) + ga_put64(st, 64, sc) +
                   ga_put64(st, 72, buf_byte(sym, 0)) in
          let nblk_s = sn >> 6 in let rem_s = sn - (nblk_s * 64) in
          let u_sw = ga_put64(st, 80, buf_byte(sym, 0) * 72340172838076673) + ga_put64(st, 88, nblk_s * 64) in
          let sr0 = nblk_s > 0 ? iterate(ga_q_sym_blk64_step, nblk_s, st + ((u0 + u_sw) & 0), sbuf) : (st + ((u0 + u_sw) & 0)) in
          let sr = rem_s > 0 ? iterate(ga_q_sym_tail_step, rem_s, sr0, sbuf) : sr0 in
          let fs = buf_u64(sr, 32) in let fe = buf_u64(sr, 40) in
          fs < 0 ? (
            let w = sys_write(2, "ERR_NOT_FOUND ", 14) + sys_write(2, sym, slen) + (let _edc_f79 = "\n" in sys_write(2, _edc_f79, 1)) in
            1 + ((w + scl) & 0)
          ) : (
            let t1 = ga_imp_fch(sbuf, fs, fe, 9, sc) in
            let t2 = ga_imp_fch(sbuf, t1 + 1, fe, 9, sc) in
            let t3 = ga_imp_fch(sbuf, t2 + 1, fe, 9, sc) in
            let t4 = ga_imp_fch(sbuf, t3 + 1, fe, 9, sc) in
            let col0 = ga_imp_fch(sbuf, fs, t1, 58, sc) in
            let fptr = sbuf + fs in let flen = col0 >= 0 ? (col0 - fs) : (t1 - fs) in
            let def_line = col0 >= 0 ? ga_imp_parse_u64(sbuf + col0 + 1, t1 - (col0 + 1)) : 1 in
            let wi =
              sys_write(1, "symbol: ", 8) + sys_write(1, sym, slen) + sys_write(1, "\n", 1) +
              sys_write(1, "location: ", 10) + sys_write(1, sbuf + fs, t1 - fs) + sys_write(1, "\n", 1) +
              sys_write(1, "file: ", 6) + sys_write(1, fptr, flen) + sys_write(1, "\n", 1) +
              sys_write(1, "signature: ", 11) + sys_write(1, sbuf + t2 + 1, t3 - (t2 + 1)) + sys_write(1, "\n", 1) +
              sys_write(1, "effects: ", 9) + sys_write(1, sbuf + t3 + 1, t4 - (t3 + 1)) + sys_write(1, "\n", 1) +
              sys_write(1, "doc: ", 5) + sys_write(1, sbuf + t4 + 1, fe - (t4 + 1)) + sys_write(1, "\n", 1) in
            let w_od = buf_u64(sr, 48) > 0 ?
              (sys_write(1, "other_defs: ", 12) + ga_write_u64(1, buf_u64(sr, 48), sc) + sys_write(1, "\n", 1)) : 0 in
            let cfd0 = ga_cwd_has_git(mem + 2048) == 1 ? sys_openat(0 - 100, ga_path_kind(mem + 2048, 5), 131072, 0) : (0 - 1) in
            let use_gsd = cfd0 < 0 ? 1 : 0 in
            let cfd = cfd0 >= 0 ? cfd0 : (let sp = ga_z_state_dir_path(mem + 2560, 5) in sys_openat(0 - 100, sp != 0 ? sp : ga_imp_gsd_callers_path(mem + 2560), 131072, 0)) in
            let wg = cfd < 0 ? sys_write(1, "callers_source: unavailable\n", 28) : (
              let cbuf = mem + 8392704 in let cn = sys_read(cfd, cbuf, 16777000) in let fst_ok = sys_fstat(cfd, mem + 26214784) == 0 ? 1 : 0 in let ccl = sys_close(cfd) in
              let ws = use_gsd == 0 ?
                sys_write(1, "callers_source: evolution/atlas-callers.tsv\n", 44) :
                sys_write(1, "callers_source: $GS_STATE_DIR/atlas-callers.tsv\n", 48) in
              let ec = ga_cal_idx_load_or_build(mem, cbuf, cn, use_gsd, sc, fst_ok) in
              let we = sys_write(1, "graph_edges: ", 13) + ga_write_u64(1, ec, sc) + sys_write(1, "\n", 1) in
              let ndep = ga_imp_bfs(mem, 1, sym, slen, 4, 64) in
              let wd = ga_imp_emit_bfs(mem, ndep, 0, sc) in
              let ncal = ga_imp_bfs(mem, 0, sym, slen, 4, 64) in
              let wc = ga_imp_emit_bfs(mem, ncal, 1, sc) in
              (ccl + ws + we + wd + wc) & 0
            ) in
            let w_inv = ga_imp_emit_invariants(mem, fptr, flen, def_line, sc) in
            let w_chk = ga_imp_emit_checks(mem, fptr, flen, sc) in
            0 + ((scl + wi + w_od + wg + w_inv + w_chk) & 0)
          )
        )
      )
      )
      )
    )
  );

// --- 9-state task lifecycle & receipt binding (Atlas Addendum §3, salt 140060) ---
/// Scans one byte for NUL terminator when measuring CLI string length.
effect(mmap) fn ga_lc_nul_step(pos:int, i:int, p:int) -> int =
  pos >= 0 ? pos : (buf_byte(p, i) == 0 ? i : pos);

/// Returns NUL-terminated string length capped at max_n.
effect(mmap) fn ga_lc_len(p:int, max_n:int) -> int =
  let r = iterate(ga_lc_nul_step, max_n, 0 - 1, p) in r < 0 ? max_n : r;

/// Maps canonical Atlas 9-state name to integer ID 0..8, or -1 if unknown.
effect(mmap) fn ga_lc_state_id(p:int, n:int) -> int =
  (n == 7 && buf_byte(p, 0) == 99 && buf_byte(p, 1) == 108 && buf_byte(p, 2) == 97 &&
   buf_byte(p, 3) == 105 && buf_byte(p, 4) == 109 && buf_byte(p, 5) == 101 && buf_byte(p, 6) == 100) ? 0 :
  (n == 8 && buf_u64(p, 0) == 7234318571485226354) ? 1 :
  (n == 9 && buf_u64(p, 0) == 7956018264254281829 && buf_u64(p, 1) == 7453010382251320696) ? 2 :
  (n == 9 && buf_u64(p, 0) == 7310596091284714867 && buf_u64(p, 1) == 7234316419774374517) ? 3 :
  (n == 8 && buf_u64(p, 0) == 7234304265017255286) ? 4 :
  (n == 8 && buf_u64(p, 0) == 7234316402526741345) ? 5 :
  (n == 12 && buf_u64(p, 0) == 7809639168886464877 && buf_u64(p, 4) == 7234322969649047922) ? 6 :
  (n == 9 && buf_u64(p, 0) == 7310575256332428129 && buf_u64(p, 1) == 7234316338387842147) ? 7 :
  (n == 8 && buf_u64(p, 0) == 7234308727655788387) ? 8 :
  (0 - 1);

/// Returns required evidence bitmask for entering state id 0..8.
fn ga_lc_req_mask(st:int) -> int =
  st == 0 ? 1 :
  st == 1 ? 3 :
  st == 2 ? 7 :
  st == 3 ? 15 :
  st == 4 ? 31 :
  st == 5 ? 63 :
  st == 6 ? 127 :
  st == 7 ? 255 :
  st == 8 ? 511 : 0;

/// Maps one evidence token slice to its bit flag; heartbeat/exit0 use non-promoting bits 512/1024.
effect(mmap) fn ga_lc_tok_bit(p:int, n:int) -> int =
  (n == 5 && buf_byte(p, 0) == 108 && buf_byte(p, 1) == 101 && buf_byte(p, 2) == 97 && buf_byte(p, 3) == 115 && buf_byte(p, 4) == 101) ? 1 :
  (n == 3 && buf_byte(p, 0) == 97 && buf_byte(p, 1) == 99 && buf_byte(p, 2) == 107) ? 2 :
  (n == 4 && buf_byte(p, 0) == 101 && buf_byte(p, 1) == 120 && buf_byte(p, 2) == 101 && buf_byte(p, 3) == 99) ? 4 :
  (n == 6 && buf_byte(p, 0) == 115 && buf_byte(p, 1) == 117 && buf_byte(p, 2) == 98 && buf_byte(p, 3) == 109 && buf_byte(p, 4) == 105 && buf_byte(p, 5) == 116) ? 8 :
  (n == 5 && buf_byte(p, 0) == 112 && buf_byte(p, 1) == 114 && buf_byte(p, 2) == 111 && buf_byte(p, 3) == 111 && buf_byte(p, 4) == 102) ? 16 :
  (n == 6 && buf_byte(p, 0) == 97 && buf_byte(p, 1) == 99 && buf_byte(p, 2) == 99 && buf_byte(p, 3) == 101 && buf_byte(p, 4) == 112 && buf_byte(p, 5) == 116) ? 32 :
  (n == 3 && buf_byte(p, 0) == 109 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 116) ? 64 :
  (n == 3 && buf_byte(p, 0) == 97 && buf_byte(p, 1) == 99 && buf_byte(p, 2) == 116) ? 128 :
  (n == 3 && buf_byte(p, 0) == 111 && buf_byte(p, 1) == 98 && buf_byte(p, 2) == 115) ? 256 :
  (n == 9 && buf_u64(p, 0) == 7018123846601500008 && buf_u64(p, 1) == 8386095454675427685) ? 512 :
  (n == 5 && buf_byte(p, 0) == 101 && buf_byte(p, 1) == 120 && buf_byte(p, 2) == 105 && buf_byte(p, 3) == 116 && buf_byte(p, 4) == 48) ? 1024 : 0;

/// Iteration step splitting comma-separated evidence tokens into a bitmask.
effect(mmap) fn ga_lc_ev_step(st:int, i:int, src:int) -> int =
  let tot = buf_u64(st, 0) in
  let start = buf_u64(st, 8) in
  let mask = buf_u64(st, 16) in
  let is_end = i == tot ? 1 : (buf_byte(src, i) == 44 ? 1 : 0) in
  is_end == 0 ? st : (
    let tlen = i - start in
    let bit = tlen > 0 ? ga_lc_tok_bit(src + start, tlen) : 0 in
    let u = ga_put64(st, 8, i + 1) + ga_put64(st, 16, mask | bit) in
    st + (u & 0)
  );

/// Parses comma-separated evidence string into a bitmask.
effect(mmap) fn ga_lc_parse_ev(p:int, n:int, st:int) -> int =
  let u = ga_put64(st, 0, n) + ga_put64(st, 8, 0) + ga_put64(st, 16, 0) in
  let r = iterate(ga_lc_ev_step, n + 1, st + (u & 0), p) in
  buf_u64(r, 16);

/// Returns 1 when a receipt binding field is present and not a placeholder.
effect(mmap) fn ga_lc_present(p:int, n:int, min_len:int) -> int =
  n < min_len ? 0 :
  (n == 1 && buf_byte(p, 0) == 45) ? 0 :
  (n == 4 && buf_byte(p, 0) == 110 && buf_byte(p, 1) == 111 && buf_byte(p, 2) == 110 && buf_byte(p, 3) == 101) ? 0 :
  (n == 3 && buf_byte(p, 0) == 84 && buf_byte(p, 1) == 66 && buf_byte(p, 2) == 68) ? 0 : 1;

/// Mixes one byte slice into rolling FNV-1a receipt binding digest.
effect(mmap) fn ga_lc_mix_step(h:int, i:int, p:int) -> int =
  (h ^ buf_byte(p, i)) * 1099511628211;

/// Mixes delimiter byte 0x09 and slice bytes into digest h.
effect(mmap) fn ga_lc_mix_field(h:int, p:int, n:int) -> int =
  let h0 = (h ^ 9) * 1099511628211 in
  n <= 0 ? h0 : iterate(ga_lc_mix_step, n, h0, p);

/// Computes deterministic 64-bit receipt digest bound to state, source, compiler, proofs, artifact, obs, and idem key.
effect(mmap) fn ga_lc_digest(ctx:int, to_s:int) -> int =
  let h0 = ((1469598103934665603 ^ 140060) * 1099511628211) ^ to_s in
  let h1 = ga_lc_mix_field(h0, buf_u64(ctx, 0), buf_u64(ctx, 8)) in
  let h2 = ga_lc_mix_field(h1, buf_u64(ctx, 16), buf_u64(ctx, 24)) in
  let h3 = ga_lc_mix_field(h2, buf_u64(ctx, 32), buf_u64(ctx, 40)) in
  let h4 = ga_lc_mix_field(h3, buf_u64(ctx, 48), buf_u64(ctx, 56)) in
  let h5 = ga_lc_mix_field(h4, buf_u64(ctx, 64), buf_u64(ctx, 72)) in
  ga_lc_mix_field(h5, buf_u64(ctx, 80), buf_u64(ctx, 88));

/// Evaluates one 9-state lifecycle transition and receipt binding.
/// Returns: 0=OK, 100=IDEMPOTENT_NOOP, 1..12=reject code.
effect(mmap) fn ga_lc_eval(from_s:int, to_s:int, ev:int, ctx:int, sc:int) -> int =
  (from_s < 0 || from_s > 8 || to_s < 0 || to_s > 8) ? 1 :
  from_s == to_s ? (
    let ik_p = buf_u64(ctx, 80) in let ik_n = buf_u64(ctx, 88) in
    let pi_p = buf_u64(ctx, 96) in let pi_n = buf_u64(ctx, 104) in
    let pd_p = buf_u64(ctx, 112) in let pd_n = buf_u64(ctx, 120) in
    ga_lc_present(ik_p, ik_n, 1) == 0 ? 12 :
    ga_lc_present(pi_p, pi_n, 1) == 0 ? 11 :
    ga_z_eq(ik_p, ik_n, pi_p, pi_n, sc) == 0 ? 11 : (
      let h = ga_lc_digest(ctx, to_s) in
      let lp = sc + 64 in let u0 = ga_put64(lp, 0, 0) in
      let u1 = ga_eh_app_hex16(sc + 128, lp, 32, h) in
      (pd_n == 16 && ga_z_eq(pd_p, pd_n, sc + 128, 16, sc + 192) == 1) ? (100 + ((u0 + u1) & 0)) : (11 + ((u0 + u1) & 0))
    )
  ) :
  to_s > from_s + 1 ? 2 :
  to_s < from_s ? 3 : (
    let req = ga_lc_req_mask(to_s) in
    let ev_ok = (ev & req) == req ? 1 : 0 in
    ev_ok == 0 ? (
      (to_s >= 3 && (ev & 1536) != 0 && (ev & (1 << to_s)) == 0) ? 4 : 5
    ) :
    (to_s >= 3 && ga_lc_present(buf_u64(ctx, 0), buf_u64(ctx, 8), 7) == 0) ? 6 :
    (to_s >= 3 && ga_lc_present(buf_u64(ctx, 16), buf_u64(ctx, 24), 1) == 0) ? 7 :
    (to_s >= 3 && ga_lc_present(buf_u64(ctx, 48), buf_u64(ctx, 56), 8) == 0) ? 8 :
    (to_s >= 4 && ga_lc_present(buf_u64(ctx, 32), buf_u64(ctx, 40), 1) == 0) ? 9 :
    (to_s >= 8 && ga_lc_present(buf_u64(ctx, 64), buf_u64(ctx, 72), 1) == 0) ? 10 : (
      let pd_p = buf_u64(ctx, 112) in let pd_n = buf_u64(ctx, 120) in
      ga_lc_present(pd_p, pd_n, 1) == 1 ? (
        let h = ga_lc_digest(ctx, to_s) in
        let lp = sc + 64 in let u0 = ga_put64(lp, 0, 0) in
        let u1 = ga_eh_app_hex16(sc + 128, lp, 32, h) in
        (pd_n == 16 && ga_z_eq(pd_p, pd_n, sc + 128, 16, sc + 192) == 1) ? (0 + ((u0 + u1) & 0)) : (13 + ((u0 + u1) & 0))
      ) : 0
    )
  );

/// Writes ASCII verdict for ga_lc_eval code to stdout buffer.
effect(mmap, write) fn ga_lc_print_result(code:int, digest:int, mem:int) -> int =
  let ob = mem + 16384 in let lp = mem + 20480 in let tmp = mem + 20544 in
  let u0 = ga_put64(lp, 0, 0) +
           ga_append_b(ob, lp, 512, 76) + ga_append_b(ob, lp, 512, 73) + ga_append_b(ob, lp, 512, 70) + ga_append_b(ob, lp, 512, 69) +
           ga_append_b(ob, lp, 512, 67) + ga_append_b(ob, lp, 512, 89) + ga_append_b(ob, lp, 512, 67) + ga_append_b(ob, lp, 512, 76) +
           ga_append_b(ob, lp, 512, 69) + ga_append_b(ob, lp, 512, 61) +
           (code == 0 ? ga_append_b(ob, lp, 512, 79) + ga_append_b(ob, lp, 512, 75) :
            code == 100 ? ga_append_b(ob, lp, 512, 73) + ga_append_b(ob, lp, 512, 68) + ga_append_b(ob, lp, 512, 69) + ga_append_b(ob, lp, 512, 77) + ga_append_b(ob, lp, 512, 80) + ga_append_b(ob, lp, 512, 79) + ga_append_b(ob, lp, 512, 84) + ga_append_b(ob, lp, 512, 69) + ga_append_b(ob, lp, 512, 78) + ga_append_b(ob, lp, 512, 84) + ga_append_b(ob, lp, 512, 95) + ga_append_b(ob, lp, 512, 78) + ga_append_b(ob, lp, 512, 79) + ga_append_b(ob, lp, 512, 79) + ga_append_b(ob, lp, 512, 80) :
            ga_append_b(ob, lp, 512, 82) + ga_append_b(ob, lp, 512, 69) + ga_append_b(ob, lp, 512, 74) + ga_append_b(ob, lp, 512, 69) + ga_append_b(ob, lp, 512, 67) + ga_append_b(ob, lp, 512, 84)) +
           ga_append_b(ob, lp, 512, 32) + ga_append_b(ob, lp, 512, 99) + ga_append_b(ob, lp, 512, 111) + ga_append_b(ob, lp, 512, 100) + ga_append_b(ob, lp, 512, 101) + ga_append_b(ob, lp, 512, 61) +
           ga_rm_app_u(ob, lp, 512, code, tmp) +
           ga_append_b(ob, lp, 512, 32) + ga_append_b(ob, lp, 512, 100) + ga_append_b(ob, lp, 512, 105) + ga_append_b(ob, lp, 512, 103) + ga_append_b(ob, lp, 512, 101) + ga_append_b(ob, lp, 512, 115) + ga_append_b(ob, lp, 512, 116) + ga_append_b(ob, lp, 512, 61) +
           ga_eh_app_hex16(ob, lp, 512, digest) +
           ga_append_b(ob, lp, 512, 32) + ga_append_b(ob, lp, 512, 97) + ga_append_b(ob, lp, 512, 112) + ga_append_b(ob, lp, 512, 112) + ga_append_b(ob, lp, 512, 108) + ga_append_b(ob, lp, 512, 105) + ga_append_b(ob, lp, 512, 101) + ga_append_b(ob, lp, 512, 100) + ga_append_b(ob, lp, 512, 61) +
           ga_append_b(ob, lp, 512, code == 0 ? 49 : 48) +
           ga_append_b(ob, lp, 512, 10) in
  let w = sys_write(1, ob, buf_u64(lp, 0)) in
  ((code == 0 || code == 100) ? 0 : 1) + ((u0 + w) & 0);

/// CLI handler for: gs-atlas lifecycle-check <from> <to> <evidence_csv> <src_rev> <compiler_gen> <proofs> <artifact_sha> <consumer_obs> <idem_key> [prev_idem] [prev_digest]
effect(mmap, write) fn ga_do_lifecycle_check(ac:int, mem:int) -> int =
  ac < 11 ? (let w = sys_write(2, "Usage: gs-atlas lifecycle-check <from> <to> <evidence_csv> <src_rev> <compiler_gen> <proofs> <artifact_sha> <consumer_obs> <idem_key> [prev_idem] [prev_digest]\n", 160) in 2 + (w & 0)) : (
    let fp = cli_argv_ptr(2) in let fl = ga_lc_len(fp, 64) in
    let tp = cli_argv_ptr(3) in let tl = ga_lc_len(tp, 64) in
    let ep = cli_argv_ptr(4) in let el = ga_lc_len(ep, 256) in
    let ctx = mem + 8192 in let sc = mem + 9216 in let evst = mem + 9984 in
    let srp = cli_argv_ptr(5) in let cgp = cli_argv_ptr(6) in
    let prp = cli_argv_ptr(7) in let arp = cli_argv_ptr(8) in
    let obp = cli_argv_ptr(9) in let ikp = cli_argv_ptr(10) in
    let pip = ac >= 12 ? cli_argv_ptr(11) : 0 in
    let pdp = ac >= 13 ? cli_argv_ptr(12) : 0 in
    let u = ga_put64(ctx, 0, srp) + ga_put64(ctx, 8, ga_lc_len(srp, 128)) +
            ga_put64(ctx, 16, cgp) + ga_put64(ctx, 24, ga_lc_len(cgp, 128)) +
            ga_put64(ctx, 32, prp) + ga_put64(ctx, 40, ga_lc_len(prp, 256)) +
            ga_put64(ctx, 48, arp) + ga_put64(ctx, 56, ga_lc_len(arp, 128)) +
            ga_put64(ctx, 64, obp) + ga_put64(ctx, 72, ga_lc_len(obp, 256)) +
            ga_put64(ctx, 80, ikp) + ga_put64(ctx, 88, ga_lc_len(ikp, 128)) +
            ga_put64(ctx, 96, pip) + ga_put64(ctx, 104, ac >= 12 ? ga_lc_len(pip, 128) : 0) +
            ga_put64(ctx, 112, pdp) + ga_put64(ctx, 120, ac >= 13 ? ga_lc_len(pdp, 64) : 0) in
    let from_s = ga_lc_state_id(fp, fl) in
    let to_s = ga_lc_state_id(tp, tl) in
    let ev = ga_lc_parse_ev(ep, el, evst) in
    let code = ga_lc_eval(from_s, to_s, ev, ctx + (u & 0), sc) in
    let dig = (from_s >= 0 && to_s >= 0) ? ga_lc_digest(ctx, to_s) : 0 in
    ga_lc_print_result(code, dig, mem)
  );

/// Writes N-byte ASCII fixture string directly into buf at offset off using fixed seed pattern.
effect(mmap) fn ga_lc_fill_fx(ctx:int, fx:int) -> int =
  let u0 = ga_sb(fx, 0, 51) + ga_sb(fx, 1, 53) + ga_sb(fx, 2, 49) + ga_sb(fx, 3, 57) + ga_sb(fx, 4, 49) + ga_sb(fx, 5, 102) + ga_sb(fx, 6, 48) + ga_sb(fx, 7, 99) + // "35191f0c"
           ga_sb(fx, 16, 103) + ga_sb(fx, 17, 101) + ga_sb(fx, 18, 110) + ga_sb(fx, 19, 52) + // "gen4"
           ga_sb(fx, 32, 100) + ga_sb(fx, 33, 101) + ga_sb(fx, 34, 116) + ga_sb(fx, 35, 50) + // "det2"
           ga_sb(fx, 48, 97) + ga_sb(fx, 49, 98) + ga_sb(fx, 50, 99) + ga_sb(fx, 51, 100) + ga_sb(fx, 52, 49) + ga_sb(fx, 53, 50) + ga_sb(fx, 54, 51) + ga_sb(fx, 55, 52) + // "abcd1234"
           ga_sb(fx, 64, 111) + ga_sb(fx, 65, 98) + ga_sb(fx, 66, 115) + ga_sb(fx, 67, 49) + // "obs1"
           ga_sb(fx, 80, 105) + ga_sb(fx, 81, 100) + ga_sb(fx, 82, 101) + ga_sb(fx, 83, 109) + ga_sb(fx, 84, 49) + // "idem1"
           ga_sb(fx, 96, 105) + ga_sb(fx, 97, 100) + ga_sb(fx, 98, 101) + ga_sb(fx, 99, 109) + ga_sb(fx, 100, 50) + // "idem2"
           ga_sb(fx, 112, 45) in // "-"
  let u1 = ga_put64(ctx, 0, fx) + ga_put64(ctx, 8, 8) +
           ga_put64(ctx, 16, fx + 16) + ga_put64(ctx, 24, 4) +
           ga_put64(ctx, 32, fx + 32) + ga_put64(ctx, 40, 4) +
           ga_put64(ctx, 48, fx + 48) + ga_put64(ctx, 56, 8) +
           ga_put64(ctx, 64, fx + 64) + ga_put64(ctx, 72, 4) +
           ga_put64(ctx, 80, fx + 80) + ga_put64(ctx, 88, 5) +
           ga_put64(ctx, 96, 0) + ga_put64(ctx, 104, 0) +
           ga_put64(ctx, 112, 0) + ga_put64(ctx, 120, 0) in
  (u0 + u1) & 0;

/// Built-in positive, idempotency, and negative transition matrix self-test for gs-atlas lifecycle.
effect(mmap, write) fn ga_do_lifecycle_selftest(mem:int) -> int =
  let ctx = mem + 8192 in let fx = mem + 8704 in let sc = mem + 9216 in
  let uf = ga_lc_fill_fx(ctx, fx) in
  let pos =
    (ga_lc_eval(0, 1, 3, ctx, sc) == 0 ? 1 : 0) +
    (ga_lc_eval(1, 2, 7, ctx, sc) == 0 ? 1 : 0) +
    (ga_lc_eval(2, 3, 15, ctx, sc) == 0 ? 1 : 0) +
    (ga_lc_eval(3, 4, 31, ctx, sc) == 0 ? 1 : 0) +
    (ga_lc_eval(4, 5, 63, ctx, sc) == 0 ? 1 : 0) +
    (ga_lc_eval(5, 6, 127, ctx, sc) == 0 ? 1 : 0) +
    (ga_lc_eval(6, 7, 255, ctx, sc) == 0 ? 1 : 0) +
    (ga_lc_eval(7, 8, 511, ctx, sc) == 0 ? 1 : 0) + (uf & 0) in
  // Compute real hex16 digests for states 4, 7, 8 for idempotency checks
  let d4 = ga_lc_digest(ctx, 4) in let lp = sc + 512 in
  let ud4 = ga_put64(lp, 0, 0) + ga_eh_app_hex16(fx + 128, lp, 32, d4) in
  let d7 = ga_lc_digest(ctx, 7) in
  let ud7 = ga_put64(lp, 0, 0) + ga_eh_app_hex16(fx + 160, lp, 32, d7) in
  let d8 = ga_lc_digest(ctx, 8) in
  let ud8 = ga_put64(lp, 0, 0) + ga_eh_app_hex16(fx + 192, lp, 32, d8) in
  let uid = ga_put64(ctx, 96, fx + 80) + ga_put64(ctx, 104, 5) + ga_put64(ctx, 120, 16) in
  let id1 = ga_lc_eval(4, 4, 31, ctx + (ga_put64(ctx, 112, fx + 128) & 0), sc) in
  let id2 = ga_lc_eval(7, 7, 255, ctx + (ga_put64(ctx, 112, fx + 160) & 0), sc) in
  let id3 = ga_lc_eval(8, 8, 511, ctx + (ga_put64(ctx, 112, fx + 192) & 0), sc) in
  let idem = (id1 == 100 ? 1 : 0) + (id2 == 100 ? 1 : 0) + (id3 == 100 ? 1 : 0) + ((ud4 + ud7 + ud8 + uid) & 0) in
  // Negative tests: bad state, skips, regressions, heartbeat/exit0-only, missing bindings, idem conflict
  let ur = ga_put64(ctx, 96, 0) + ga_put64(ctx, 104, 0) + ga_put64(ctx, 112, 0) + ga_put64(ctx, 120, 0) in
  let n_bad_state = (ga_lc_eval(0 - 1, 0, 1, ctx, sc) == 1 ? 1 : 0) + (ga_lc_eval(0, 9, 511, ctx, sc) == 1 ? 1 : 0) in
  let n_skip =
    (ga_lc_eval(0, 2, 7, ctx, sc) == 2 ? 1 : 0) +
    (ga_lc_eval(2, 5, 63, ctx, sc) == 2 ? 1 : 0) +
    (ga_lc_eval(2, 8, 511, ctx, sc) == 2 ? 1 : 0) +
    (ga_lc_eval(3, 6, 127, ctx, sc) == 2 ? 1 : 0) +
    (ga_lc_eval(4, 8, 511, ctx, sc) == 2 ? 1 : 0) +
    (ga_lc_eval(6, 8, 511, ctx, sc) == 2 ? 1 : 0) in
  let n_reg =
    (ga_lc_eval(8, 7, 255, ctx, sc) == 3 ? 1 : 0) +
    (ga_lc_eval(5, 2, 7, ctx, sc) == 3 ? 1 : 0) +
    (ga_lc_eval(3, 0, 1, ctx, sc) == 3 ? 1 : 0) in
  let n_hb =
    (ga_lc_eval(2, 3, 512, ctx, sc) == 4 ? 1 : 0) +
    (ga_lc_eval(3, 4, 1024, ctx, sc) == 4 ? 1 : 0) +
    (ga_lc_eval(4, 5, 1536, ctx, sc) == 4 ? 1 : 0) +
    (ga_lc_eval(7, 8, 512 | 255, ctx, sc) == 4 ? 1 : 0) in
  let n_bind =
    (ga_lc_eval(2, 3, 15, ctx + (ga_put64(ctx, 0, fx + 112) + ga_put64(ctx, 8, 1) & 0), sc) == 6 ? 1 : 0) +
    (ga_lc_eval(2, 3, 15, ctx + (ga_put64(ctx, 0, fx) + ga_put64(ctx, 8, 8) + ga_put64(ctx, 16, fx + 112) + ga_put64(ctx, 24, 1) & 0), sc) == 7 ? 1 : 0) +
    (ga_lc_eval(2, 3, 15, ctx + (ga_put64(ctx, 16, fx + 16) + ga_put64(ctx, 24, 4) + ga_put64(ctx, 48, fx + 112) + ga_put64(ctx, 56, 1) & 0), sc) == 8 ? 1 : 0) +
    (ga_lc_eval(3, 4, 31, ctx + (ga_put64(ctx, 48, fx + 48) + ga_put64(ctx, 56, 8) + ga_put64(ctx, 32, fx + 112) + ga_put64(ctx, 40, 1) & 0), sc) == 9 ? 1 : 0) +
    (ga_lc_eval(7, 8, 511, ctx + (ga_put64(ctx, 32, fx + 32) + ga_put64(ctx, 40, 4) + ga_put64(ctx, 64, fx + 112) + ga_put64(ctx, 72, 1) & 0), sc) == 10 ? 1 : 0) in
  let n_idem_bad =
    (ga_lc_eval(8, 8, 511, ctx + (ga_put64(ctx, 64, fx + 64) + ga_put64(ctx, 72, 4) + ga_put64(ctx, 96, fx + 80) + ga_put64(ctx, 104, 5) + ga_put64(ctx, 112, fx + 128) + ga_put64(ctx, 120, 16) & 0), sc) == 11 ? 1 : 0) +
    (ga_lc_eval(8, 8, 511, ctx + (ga_put64(ctx, 96, fx + 96) + ga_put64(ctx, 104, 5) + ga_put64(ctx, 112, fx + 192) + ga_put64(ctx, 120, 16) & 0), sc) == 11 ? 1 : 0) +
    (ga_lc_eval(2, 3, 15, ctx + (ga_put64(ctx, 96, fx + 112) + ga_put64(ctx, 104, 1) + ga_put64(ctx, 112, fx + 128) + ga_put64(ctx, 120, 16) & 0), sc) == 13 ? 1 : 0) +
    (ga_lc_eval(2, 3, 15, ctx + (ga_put64(ctx, 96, fx + 80) + ga_put64(ctx, 104, 5) + ga_put64(ctx, 112, fx + 128) + ga_put64(ctx, 120, 16) & 0), sc) == 13 ? 1 : 0) in
  let neg = n_bad_state + n_skip + n_reg + n_hb + n_bind + n_idem_bad + (ur & 0) in
  let ok = (pos == 8 && idem == 3 && neg == 24) ? 1 : 0 in
  let ob = mem + 16384 in let lp2 = mem + 20480 in let tmp = mem + 20544 in
  let w0 = sys_write(1, "ATLAS_LIFECYCLE_SELFTEST=", 25) in
  let w1 = ok == 1 ? sys_write(1, "PASS", 4) : sys_write(1, "FAIL", 4) in
  let uout = ga_put64(lp2, 0, 0) +
             ga_append_b(ob, lp2, 512, 32) + ga_append_b(ob, lp2, 512, 112) + ga_append_b(ob, lp2, 512, 111) + ga_append_b(ob, lp2, 512, 115) + ga_append_b(ob, lp2, 512, 61) +
             ga_rm_app_u(ob, lp2, 512, pos, tmp) +
             ga_append_b(ob, lp2, 512, 47) + ga_append_b(ob, lp2, 512, 56) + ga_append_b(ob, lp2, 512, 32) +
             ga_append_b(ob, lp2, 512, 105) + ga_append_b(ob, lp2, 512, 100) + ga_append_b(ob, lp2, 512, 101) + ga_append_b(ob, lp2, 512, 109) + ga_append_b(ob, lp2, 512, 61) +
             ga_rm_app_u(ob, lp2, 512, idem, tmp) +
             ga_append_b(ob, lp2, 512, 47) + ga_append_b(ob, lp2, 512, 51) + ga_append_b(ob, lp2, 512, 32) +
             ga_append_b(ob, lp2, 512, 110) + ga_append_b(ob, lp2, 512, 101) + ga_append_b(ob, lp2, 512, 103) + ga_append_b(ob, lp2, 512, 61) +
             ga_rm_app_u(ob, lp2, 512, neg, tmp) +
             ga_append_b(ob, lp2, 512, 47) + ga_append_b(ob, lp2, 512, 50) + ga_append_b(ob, lp2, 512, 52) + ga_append_b(ob, lp2, 512, 32) +
             ga_append_b(ob, lp2, 512, 115) + ga_append_b(ob, lp2, 512, 97) + ga_append_b(ob, lp2, 512, 108) + ga_append_b(ob, lp2, 512, 116) + ga_append_b(ob, lp2, 512, 61) +
             ga_append_b(ob, lp2, 512, 49) + ga_append_b(ob, lp2, 512, 52) + ga_append_b(ob, lp2, 512, 48) + ga_append_b(ob, lp2, 512, 48) + ga_append_b(ob, lp2, 512, 54) + ga_append_b(ob, lp2, 512, 48) + ga_append_b(ob, lp2, 512, 10) in
  let w = sys_write(1, ob, buf_u64(lp2, 0)) + ((w0 + w1) & 0) in
  (ok == 1 ? 0 : 1) + ((uout + w) & 0);


// --- Project-entry task dispatch (`gs-atlas next <project> [identity]`) ---
/// Check whether slice q[0..qlen) is a wildcard scope ("*", "all", or "gs-code").
effect(mmap) fn ga_nx_is_wild(q:int, qlen:int) -> int =
  (qlen == 1 && buf_byte(q, 0) == 42) ? 1 :
  (qlen == 3 && buf_byte(q, 0) == 97 && buf_byte(q, 1) == 108 && buf_byte(q, 2) == 108) ? 1 :
  (qlen == 7 && buf_byte(q, 0) == 103 && buf_byte(q, 1) == 115 && buf_byte(q, 2) == 45 &&
   buf_byte(q, 3) == 99 && buf_byte(q, 4) == 111 && buf_byte(q, 5) == 100 && buf_byte(q, 6) == 101) ? 1 : 0;

/// Check whether slice f[0..flen) is empty or "-".
effect(mmap) fn ga_nx_is_dash(f:int, flen:int) -> int =
  flen <= 0 ? 1 : (flen == 1 && buf_byte(f, 0) == 45) ? 1 : 0;

/// Check whether slice id[0..idlen) exists in DONE task table (arr of [off,len] pairs).
effect(mmap) fn ga_nx_done_step(found:int, i:int, st:int) -> int =
  found == 1 ? 1 : (
    let cnt = buf_u64(st, 0) in
    i >= cnt ? 0 : (
      let arr = buf_u64(st, 8) in
      let rbuf = buf_u64(st, 16) in
      let eoff = buf_u64(arr, i * 16) in
      let elen = buf_u64(arr, i * 16 + 8) in
      ga_z_eq(rbuf + eoff, elen, buf_u64(st, 24), buf_u64(st, 32), buf_u64(st, 40))
    )
  );

/// Check whether every comma-separated dependency ID in deps[0..dlen) is DONE.
effect(mmap) fn ga_nx_deps_step(st:int, i:int, rbuf:int) -> int =
  let pos = buf_u64(st, 0) in let endp = buf_u64(st, 8) in
  (pos >= endp || buf_u64(st, 16) == 0) ? st : (
    let sc = buf_u64(st, 40) in
    let cm = ga_find_ch(rbuf, pos, endp, 44, sc) in
    let tok_end = cm < 0 ? endp : cm in
    let tok_len = tok_end - pos in
    let tok_ok = ga_nx_is_dash(rbuf + pos, tok_len) == 1 ? 1 : (
      let dst = buf_u64(st, 24) in
      let u = ga_put64(dst, 24, rbuf + pos) + ga_put64(dst, 32, tok_len) in
      iterate(ga_nx_done_step, 128, 0 + (u & 0), dst)
    ) in
    let np = cm < 0 ? endp : (cm + 1) in
    let u2 = ga_put64(st, 0, np) + (tok_ok == 0 ? ga_put64(st, 16, 0) : 0) in
    st + (u2 & 0)
  );

/// Return 1 if all deps in rbuf[doff..doff+dlen) are in DONE set (or "-").
effect(mmap) fn ga_nx_deps_ready(rbuf:int, doff:int, dlen:int, done_arr:int, done_cnt:int, sc:int) -> int =
  ga_nx_is_dash(rbuf + doff, dlen) == 1 ? 1 : (
    let dst = sc + 256 in
    let st = sc + 320 in
    let u = ga_put64(dst, 0, done_cnt) + ga_put64(dst, 8, done_arr) + ga_put64(dst, 16, rbuf) + ga_put64(dst, 40, sc) +
            ga_put64(st, 0, doff) + ga_put64(st, 8, doff + dlen) + ga_put64(st, 16, 1) +
            ga_put64(st, 24, dst) + ga_put64(st, 32, done_cnt) + ga_put64(st, 40, sc) in
    let r = iterate(ga_nx_deps_step, 16, st + (u & 0), rbuf) in
    buf_u64(r, 16)
  );

/// Locate TSV column boundaries (up to 10 cols) in rbuf[pos..le). Writes (off,len) pairs at cols_ptr.
effect(mmap) fn ga_nx_col_step(st:int, i:int, rbuf:int) -> int =
  let cur = buf_u64(st, 0) in let le = buf_u64(st, 8) in
  let cols = buf_u64(st, 16) in let sc = buf_u64(st, 24) in
  i >= 10 ? st : (
    let t = cur < le ? ga_find_ch(rbuf, cur, le, 9, sc) : (0 - 1) in
    let ce = t < 0 ? le : t in
    let cl = ce > cur ? (ce - cur) : 0 in
    let nc = t < 0 ? le : (t + 1) in
    let u = ga_put64(cols, i * 16, cur) + ga_put64(cols, i * 16 + 8, cl) + ga_put64(st, 0, nc) in
    st + (u & 0)
  );

/// Pass 1 over atlas-roadmap.tsv: collect DONE task IDs into done_arr.
effect(mmap) fn ga_nx_rm_p1_step(st:int, i:int, rbuf:int) -> int =
  let pos = buf_u64(st, 0) in let rlen = buf_u64(st, 8) in
  pos >= rlen ? st : (
    let sc = buf_u64(st, 32) in
    let nl = ga_z_find_nl(rbuf, pos, rlen, sc) in
    let le = nl < 0 ? rlen : nl in
    let npos = nl < 0 ? rlen : (nl + 1) in
    let u_add = (le <= pos || buf_byte(rbuf, pos) == 35) ? 0 : (
      let cols = buf_u64(st, 24) in
      let cst = sc + 384 in
      let uc = ga_put64(cst, 0, pos) + ga_put64(cst, 8, le) + ga_put64(cst, 16, cols) + ga_put64(cst, 24, sc) in
      let _cr = iterate(ga_nx_col_step, 10, cst + (uc & 0), rbuf) in
      let slen = buf_u64(cols, 24) in let soff = buf_u64(cols, 16) in
      let is_done = (slen == 4 && buf_byte(rbuf, soff) == 68 && buf_byte(rbuf, soff + 1) == 79 &&
                     buf_byte(rbuf, soff + 2) == 78 && buf_byte(rbuf, soff + 3) == 69) ? 1 : 0 in
      let cnt = buf_u64(st, 16) in
      is_done == 1 && cnt < 256 ? (
        let arr = buf_u64(st, 40) in
        ga_put64(arr, cnt * 16, buf_u64(cols, 0)) + ga_put64(arr, cnt * 16 + 8, buf_u64(cols, 8)) +
        ga_put64(st, 16, cnt + 1)
      ) : 0
    ) in
    let u = ga_put64(st, 0, npos) in
    st + ((u_add + u) & 0)
  );

/// Check whether parsed roadmap row cols matches project q[0..qlen) on id, target_path, title, or verify_ref (excludes gate column to avoid false matches on shared gate names like "gs-atlas check").
effect(mmap) fn ga_nx_row_matches(rbuf:int, cols:int, q:int, qlen:int, wild:int, sc:int) -> int =
  wild == 1 ? 1 : (
    ga_og_find(rbuf + buf_u64(cols, 0), buf_u64(cols, 8), q, qlen, sc + 448) >= 0 ? 1 :
    ga_og_find(rbuf + buf_u64(cols, 32), buf_u64(cols, 40), q, qlen, sc + 448) >= 0 ? 1 :
    ga_og_find(rbuf + buf_u64(cols, 64), buf_u64(cols, 72), q, qlen, sc + 448) >= 0 ? 1 :
    ga_og_find(rbuf + buf_u64(cols, 112), buf_u64(cols, 120), q, qlen, sc + 448) >= 0 ? 1 : 0
  );

/// Copy 10 column pairs (160 B) from src_cols into dst_cols.
effect(mmap) fn ga_nx_copy_cols_step(dst:int, i:int, src:int) -> int =
  let u = ga_put64(dst, i * 8, buf_u64(src, i * 8)) in dst + (u & 0);

/// Pass 2 over atlas-roadmap.tsv: select highest-priority ready useful task for project.
/// Priority: 0=READY_OPEN, 1=READY_CONTINUE (IN_PROGRESS), 2=LEASED (ready but locked), 3=BLOCKED (unmet deps).
effect(mmap) fn ga_nx_rm_p2_step(st:int, i:int, rbuf:int) -> int =
  let pos = buf_u64(st, 0) in let rlen = buf_u64(st, 8) in
  pos >= rlen ? st : (
    let sc = buf_u64(st, 32) in
    let nl = ga_z_find_nl(rbuf, pos, rlen, sc) in
    let le = nl < 0 ? rlen : nl in
    let npos = nl < 0 ? rlen : (nl + 1) in
    let u_ev = (le <= pos || buf_byte(rbuf, pos) == 35) ? 0 : (
      let cols = buf_u64(st, 48) in
      let cst = sc + 384 in
      let uc = ga_put64(cst, 0, pos) + ga_put64(cst, 8, le) + ga_put64(cst, 16, cols) + ga_put64(cst, 24, sc) in
      let _cr = iterate(ga_nx_col_step, 10, cst + (uc & 0), rbuf) in
      let q = buf_u64(st, 16) in let qlen = buf_u64(st, 24) in let wild = buf_u64(st, 56) in
      ga_nx_row_matches(rbuf, cols, q, qlen, wild, sc) == 0 ? 0 : (
        let m_tot = buf_u64(st, 64) in
        let um = ga_put64(st, 64, m_tot + 1) in
        let soff = buf_u64(cols, 16) in let slen = buf_u64(cols, 24) in
        let is_done = (slen == 4 && buf_byte(rbuf, soff) == 68 && buf_byte(rbuf, soff + 1) == 79 &&
                       buf_byte(rbuf, soff + 2) == 78 && buf_byte(rbuf, soff + 3) == 69) ? 1 : 0 in
        let ev_off = buf_u64(cols, 96) in let ev_len = buf_u64(cols, 104) in
        let vr_off = buf_u64(cols, 112) in let vr_len = buf_u64(cols, 120) in
        let ev_ok = ga_nx_is_dash(rbuf + ev_off, ev_len) == 0 ? 1 : 0 in
        let vr_ok = ga_nx_is_dash(rbuf + vr_off, vr_len) == 0 ? 1 : 0 in
        let h_shown = buf_u64(st, 184) in
        let uh = h_shown < 6 ? (
          let hbuf = buf_u64(st, 136) in let hlp = buf_u64(st, 144) in
          (h_shown > 0 ? ga_append_b(hbuf, hlp, 4096, 59) : 0) +
          ga_append(hbuf, hlp, 4096, rbuf + soff, slen) +
          ga_append_b(hbuf, hlp, 4096, 58) +
          ga_append(hbuf, hlp, 4096, rbuf + buf_u64(cols, 0), buf_u64(cols, 8)) +
          ga_append_b(hbuf, hlp, 4096, 64) +
          ga_append(hbuf, hlp, 4096, rbuf + ev_off, ev_len) +
          ga_put64(st, 184, h_shown + 1)
        ) : 0 in
        is_done == 1 ? (
          let ua = ev_ok == 1 ? ga_put64(st, 168, buf_u64(st, 168) + 1) : 0 in
          let uv = vr_ok == 1 ? (
            let v_shown = buf_u64(st, 192) in
            let uv_app = v_shown < 6 ? (
              let vbuf = buf_u64(st, 152) in let vlp = buf_u64(st, 160) in
              (v_shown > 0 ? ga_append_b(vbuf, vlp, 2048, 59) : 0) +
              ga_append(vbuf, vlp, 2048, rbuf + vr_off, vr_len) +
              ga_append_b(vbuf, vlp, 2048, 64) +
              ga_append(vbuf, vlp, 2048, rbuf + ev_off, ev_len) +
              ga_put64(st, 192, v_shown + 1)
            ) : 0 in
            ga_put64(st, 176, buf_u64(st, 176) + 1) + uv_app
          ) : 0 in
          ga_put64(st, 72, buf_u64(st, 72) + 1) + ((um + uh + ua + uv) & 0)
        ) : (
          let is_open = (slen == 4 && buf_byte(rbuf, soff) == 79 && buf_byte(rbuf, soff + 1) == 80 &&
                         buf_byte(rbuf, soff + 2) == 69 && buf_byte(rbuf, soff + 3) == 78) ? 1 : 0 in
          let is_act2 = ga_ns_is_active_status(rbuf + soff, slen) in
          let is_act3 = ga_ns_is_active_status(rbuf + buf_u64(cols, 32), buf_u64(cols, 40)) in
          let is_pri = ga_ns_row_is_priority(rbuf, pos, le, sc) in
          let is_core = (is_pri == 1) ? 1 : ga_nx_is_core_target(rbuf + buf_u64(cols, 32), buf_u64(cols, 40)) in
          let ucore = ((is_open == 1 || is_act2 == 1 || is_act3 == 1) && (is_core == 1 || is_pri == 1)) ? ga_put64(st, 208, 1) : 0 in
          let d_ok = ga_nx_deps_ready(rbuf, buf_u64(cols, 128), buf_u64(cols, 136), buf_u64(st, 40), buf_u64(st, 88), sc) in
          let unlk = ga_nx_is_dash(rbuf + buf_u64(cols, 144), buf_u64(cols, 152)) in
          let prio = d_ok == 0 ? 3 : (unlk == 0 ? 2 : (is_open == 1 ? 0 : 1)) in
          let rank = prio * 2 + (is_core == 1 ? 0 : 1) in
          let un = ga_put64(st, 80, buf_u64(st, 80) + 1) +
                   ((d_ok == 1 && unlk == 1) ? ga_put64(st, 96, buf_u64(st, 96) + 1) : 0) in
          let best_rank = buf_u64(st, 200) in
          rank < best_rank ? (
            let best_cols = buf_u64(st, 112) in
            let _cc = iterate(ga_nx_copy_cols_step, 20, best_cols, cols) in
            ga_put64(st, 104, prio) + ga_put64(st, 200, rank) + ga_put64(st, 120, d_ok) + ga_put64(st, 128, unlk) + um + un + uh + ucore
          ) : (um + un + uh + ucore)
        )
      )
    ) in
    let u = ga_put64(st, 0, npos) in
    st + ((u_ev + u) & 0)
  );

/// Scan apps/pure-gs/gs.projects.jsonl for a matching passport line for target or project.
effect(mmap) fn ga_nx_pass_step(st:int, i:int, pbuf:int) -> int =
  let pos = buf_u64(st, 0) in let plen = buf_u64(st, 8) in
  (pos >= plen || buf_u64(st, 32) == 1) ? st : (
    let sc = buf_u64(st, 40) in
    let nl = ga_z_find_nl(pbuf, pos, plen, sc) in
    let le = nl < 0 ? plen : nl in
    let npos = nl < 0 ? plen : (nl + 1) in
    let hit = (le <= pos) ? 0 : (
      let tptr = buf_u64(st, 16) in let tlen = buf_u64(st, 24) in
      let qptr = buf_u64(st, 48) in let qlen = buf_u64(st, 56) in
      let m1 = tlen > 0 ? (ga_og_find(pbuf + pos, le - pos, tptr, tlen, sc + 448) >= 0 ? 1 : 0) : 0 in
      let m2 = (m1 == 0 && qlen > 0) ? (ga_og_find(pbuf + pos, le - pos, qptr, qlen, sc + 448) >= 0 ? 1 : 0) : 0 in
      (m1 == 1 || m2 == 1) ? (
        ga_put64(st, 32, 1) + ga_put64(st, 64, pos) + ga_put64(st, 72, le - pos)
      ) : 0
    ) in
    let u = ga_put64(st, 0, npos) in
    st + ((hit + u) & 0)
  );

/// Write JSON string value for key inside base[0..llen) directly to stdout (or "-" if absent).
effect(mmap, write) fn ga_nx_w_jstr(base:int, llen:int, key:int, klen:int, sc:int) -> int =
  let vs = ga_og_json_val_s(base, llen, key, klen, sc + 448) in
  vs < 0 ? sys_write(1, "-", 1) : (
    let ve = ga_og_str_end(base, vs, llen, sc + 448) in
    ve <= vs ? sys_write(1, "-", 1) : sys_write(1, base + vs, ve - vs)
  );

/// Write unsigned integer v to stdout using scratch tmp/obuf (tmp+2048..tmp+2176 reserved by ga_rm_app_u).
effect(mmap, write) fn ga_nx_w_u(v:int, buf:int, lptr:int, tmp:int) -> int =
  let u = ga_put64(lptr, 0, 0) + ga_rm_app_u(buf, lptr, 64, v, tmp) in
  sys_write(1, buf, buf_u64(lptr, 0)) + (u & 0);

/// Write JSON key literals into ks (mem+2240) for ga_og_json_val_s.
/// Offsets: +0="path"(6), +16="id"(4), +32="version"(9), +48="entry_fn"(10), +64="source_sha256"(15), +96="description"(13), +128="unspecified"(11).
effect(mmap) fn ga_nx_init_keys(ks:int) -> int =
  let a = buf_set_byte(ks, 0, 34) + buf_set_byte(ks, 1, 112) + buf_set_byte(ks, 2, 97) + buf_set_byte(ks, 3, 116) + buf_set_byte(ks, 4, 104) + buf_set_byte(ks, 5, 34) +
          buf_set_byte(ks, 16, 34) + buf_set_byte(ks, 17, 105) + buf_set_byte(ks, 18, 100) + buf_set_byte(ks, 19, 34) +
          buf_set_byte(ks, 32, 34) + buf_set_byte(ks, 33, 118) + buf_set_byte(ks, 34, 101) + buf_set_byte(ks, 35, 114) + buf_set_byte(ks, 36, 115) + buf_set_byte(ks, 37, 105) + buf_set_byte(ks, 38, 111) + buf_set_byte(ks, 39, 110) + buf_set_byte(ks, 40, 34) +
          buf_set_byte(ks, 48, 34) + buf_set_byte(ks, 49, 101) + buf_set_byte(ks, 50, 110) + buf_set_byte(ks, 51, 116) + buf_set_byte(ks, 52, 114) + buf_set_byte(ks, 53, 121) + buf_set_byte(ks, 54, 95) + buf_set_byte(ks, 55, 102) + buf_set_byte(ks, 56, 110) + buf_set_byte(ks, 57, 34) +
          buf_set_byte(ks, 64, 34) + buf_set_byte(ks, 65, 115) + buf_set_byte(ks, 66, 111) + buf_set_byte(ks, 67, 117) + buf_set_byte(ks, 68, 114) + buf_set_byte(ks, 69, 99) + buf_set_byte(ks, 70, 101) + buf_set_byte(ks, 71, 95) + buf_set_byte(ks, 72, 115) + buf_set_byte(ks, 73, 104) + buf_set_byte(ks, 74, 97) + buf_set_byte(ks, 75, 50) + buf_set_byte(ks, 76, 53) + buf_set_byte(ks, 77, 54) + buf_set_byte(ks, 78, 34) +
          buf_set_byte(ks, 96, 34) + buf_set_byte(ks, 97, 100) + buf_set_byte(ks, 98, 101) + buf_set_byte(ks, 99, 115) + buf_set_byte(ks, 100, 99) + buf_set_byte(ks, 101, 114) + buf_set_byte(ks, 102, 105) + buf_set_byte(ks, 103, 112) + buf_set_byte(ks, 104, 116) + buf_set_byte(ks, 105, 105) + buf_set_byte(ks, 106, 111) + buf_set_byte(ks, 107, 110) + buf_set_byte(ks, 108, 34) +
          buf_set_byte(ks, 128, 117) + buf_set_byte(ks, 129, 110) + buf_set_byte(ks, 130, 115) + buf_set_byte(ks, 131, 112) + buf_set_byte(ks, 132, 101) + buf_set_byte(ks, 133, 99) + buf_set_byte(ks, 134, 105) + buf_set_byte(ks, 135, 102) + buf_set_byte(ks, 136, 105) + buf_set_byte(ks, 137, 101) + buf_set_byte(ks, 138, 100) in
  ks + (a & 0);

/// Scan evolution/atlas-symbols.tsv for target path prefix: count syms/docs, sample sigs/effects, populate fn set.
effect(mmap) fn ga_nx_sym_step(st:int, i:int, sbuf:int) -> int =
  let pos = buf_u64(st, 0) in let slen = buf_u64(st, 8) in
  pos >= slen ? st : (
    let sc = buf_u64(st, 32) in
    let nl = ga_z_find_nl(sbuf, pos, slen, sc) in
    let le = nl < 0 ? slen : nl in
    let npos = nl < 0 ? slen : (nl + 1) in
    let uh = (le <= pos || buf_byte(sbuf, pos) == 35) ? 0 : (
      let t1 = ga_find_ch(sbuf, pos, le, 9, sc) in
      t1 < 0 ? 0 : (
        let loc_l = ga_z_loc_file_len(sbuf + pos, t1 - pos, sc) in
        ga_z_eq(sbuf + pos, loc_l, buf_u64(st, 16), buf_u64(st, 24), sc) == 0 ? 0 : (
          let t2 = ga_find_ch(sbuf, t1 + 1, le, 9, sc) in
          let t3 = t2 >= 0 ? ga_find_ch(sbuf, t2 + 1, le, 9, sc) : (0 - 1) in
          let t4 = t3 >= 0 ? ga_find_ch(sbuf, t3 + 1, le, 9, sc) : (0 - 1) in
          let fn_p = sbuf + t1 + 1 in let fn_l = t2 >= 0 ? (t2 - (t1 + 1)) : 0 in
          let sig_p = t2 >= 0 ? (sbuf + t2 + 1) : fn_p in
          let sig_l = (t2 >= 0 && t3 >= 0) ? (t3 - (t2 + 1)) : 0 in
          let eff_p = t3 >= 0 ? (sbuf + t3 + 1) : fn_p in
          let eff_l = (t3 >= 0 && t4 >= 0) ? (t4 - (t3 + 1)) : 0 in
          let doc_l = t4 >= 0 ? (le - (t4 + 1)) : 0 in
          let tbl_fns = buf_u64(st, 40) in
          let _ins = fn_l > 0 ? ga_z_set_op(tbl_fns, sbuf, fn_p, fn_l, 1, sc) : 0 in
          let scnt = buf_u64(st, 48) in let dcnt = buf_u64(st, 56) in
          let tbuf = buf_u64(st, 64) in let tlp = buf_u64(st, 72) in
          let ebuf = buf_u64(st, 80) in let elp = buf_u64(st, 88) in
          let tbl_eff = buf_u64(st, 96) in
          let shown = buf_u64(st, 104) in
          let ua = (shown < 3 && fn_l > 0) ? (
            (shown > 0 ? ga_append_b(tbuf, tlp, 512, 59) + ga_append_b(tbuf, tlp, 512, 32) : 0) +
            ga_append(tbuf, tlp, 512, fn_p, fn_l) +
            (sig_l > 0 ? (ga_append_b(tbuf, tlp, 512, 58) + ga_append(tbuf, tlp, 512, sig_p, sig_l)) : 0) +
            ga_put64(st, 104, shown + 1)
          ) : 0 in
          let ue = (eff_l > 0 && ga_nx_is_dash(eff_p, eff_l) == 0) ? (
            let er = ga_z_set_op(tbl_eff, sbuf, eff_p, eff_l, 1, sc) in
            er == 2 ? (
              (buf_u64(elp, 0) > 0 ? ga_append_b(ebuf, elp, 512, 59) : 0) +
              ga_append(ebuf, elp, 512, eff_p, eff_l)
            ) : 0
          ) : 0 in
          let uc = ga_put64(st, 48, scnt + 1) + ga_put64(st, 56, doc_l > 0 ? (dcnt + 1) : dcnt) in
          1 + ((_ins + ua + ue + uc) & 0)
        )
      )
    ) in
    let u = ga_put64(st, 0, npos) in
    st + ((uh + u) & 0)
  );

/// Scan evolution/atlas-callers.tsv: count edges & unique consumer files calling symbols in tbl_fns.
effect(mmap) fn ga_nx_con_step(st:int, i:int, cbuf:int) -> int =
  let pos = buf_u64(st, 0) in let clen = buf_u64(st, 8) in
  pos >= clen ? st : (
    let sc = buf_u64(st, 16) in
    let nl = ga_z_find_nl(cbuf, pos, clen, sc) in
    let le = nl < 0 ? clen : nl in
    let npos = nl < 0 ? clen : (nl + 1) in
    let uh = (le <= pos || buf_byte(cbuf, pos) == 35) ? 0 : (
      let t1 = ga_find_ch(cbuf, pos, le, 9, sc) in
      t1 < 0 ? 0 : (
        let tbl_fns = buf_u64(st, 24) in let sbuf = buf_u64(st, 32) in
        ga_z_set_op(tbl_fns, sbuf, cbuf + pos, t1 - pos, 0, sc) != 1 ? 0 : (
          let t2 = ga_find_ch(cbuf, t1 + 1, le, 9, sc) in
          let loc_l = ga_z_loc_file_len(cbuf + t1 + 1, (t2 >= 0 ? t2 : le) - (t1 + 1), sc) in
          let fp = cbuf + t1 + 1 in
          let tbl_files = buf_u64(st, 40) in
          let f_ins = loc_l > 0 ? ga_z_set_op(tbl_files, cbuf, fp, loc_l, 1, sc) : 0 in
          let edges = buf_u64(st, 48) in let ufiles = buf_u64(st, 56) in
          let fbuf = buf_u64(st, 64) in let flp = buf_u64(st, 72) in
          let shown = buf_u64(st, 80) in
          let ua = (f_ins == 2 && shown < 6) ? (
            (shown > 0 ? ga_append_b(fbuf, flp, 1024, 44) : 0) +
            ga_append(fbuf, flp, 1024, fp, loc_l) +
            ga_put64(st, 80, shown + 1)
          ) : 0 in
          let uc = ga_put64(st, 48, edges + 1) + ga_put64(st, 56, f_ins == 2 ? (ufiles + 1) : ufiles) in
          1 + ((ua + uc) & 0)
        )
      )
    ) in
    let u = ga_put64(st, 0, npos) in
    st + ((uh + u) & 0)
  );

/// Populate constant string table in kt (336B) for exact-projection probes.
/// Offsets: +0=".git/HEAD\0"(9), +16=".git/"(5), +32="atlas"(5), +48="gs-atlas"(8), +64="seed"(4), +80="selfhost"(8), +96="gs-cli"(6), +112="gs-code"(7), +160=".gs-cache/atlas.bin\0"(19), +192="/usr/local/bin/gs-seed\0"(22), +224="/usr/local/bin/gs\0"(17), +256="/usr/local/libexec/gs/gs_atlas.elf\0"(34), +304="/commondir\0"(10), +320="/\0"(1).
effect(mmap) fn ga_nx_init_proj_strs(kt:int) -> int =
  let u0 = buf_set_byte(kt, 0, 46) + buf_set_byte(kt, 1, 103) + buf_set_byte(kt, 2, 105) + buf_set_byte(kt, 3, 116) + buf_set_byte(kt, 4, 47) + buf_set_byte(kt, 5, 72) + buf_set_byte(kt, 6, 69) + buf_set_byte(kt, 7, 65) + buf_set_byte(kt, 8, 68) + buf_set_byte(kt, 9, 0) in
  let u1 = buf_set_byte(kt, 16, 46) + buf_set_byte(kt, 17, 103) + buf_set_byte(kt, 18, 105) + buf_set_byte(kt, 19, 116) + buf_set_byte(kt, 20, 47) + buf_set_byte(kt, 32, 97) + buf_set_byte(kt, 33, 116) + buf_set_byte(kt, 34, 108) + buf_set_byte(kt, 35, 97) + buf_set_byte(kt, 36, 115) + buf_set_byte(kt, 48, 103) + buf_set_byte(kt, 49, 115) + buf_set_byte(kt, 50, 45) + buf_set_byte(kt, 51, 97) + buf_set_byte(kt, 52, 116) + buf_set_byte(kt, 53, 108) + buf_set_byte(kt, 54, 97) + buf_set_byte(kt, 55, 115) in
  let u2 = buf_set_byte(kt, 64, 115) + buf_set_byte(kt, 65, 101) + buf_set_byte(kt, 66, 101) + buf_set_byte(kt, 67, 100) + buf_set_byte(kt, 80, 115) + buf_set_byte(kt, 81, 101) + buf_set_byte(kt, 82, 108) + buf_set_byte(kt, 83, 102) + buf_set_byte(kt, 84, 104) + buf_set_byte(kt, 85, 111) + buf_set_byte(kt, 86, 115) + buf_set_byte(kt, 87, 116) + buf_set_byte(kt, 96, 103) + buf_set_byte(kt, 97, 115) + buf_set_byte(kt, 98, 45) + buf_set_byte(kt, 99, 99) + buf_set_byte(kt, 100, 108) + buf_set_byte(kt, 101, 105) + buf_set_byte(kt, 112, 103) + buf_set_byte(kt, 113, 115) + buf_set_byte(kt, 114, 45) + buf_set_byte(kt, 115, 99) + buf_set_byte(kt, 116, 111) + buf_set_byte(kt, 117, 100) + buf_set_byte(kt, 118, 101) in
  let u3 = buf_set_byte(kt, 160, 46) + buf_set_byte(kt, 161, 103) + buf_set_byte(kt, 162, 115) + buf_set_byte(kt, 163, 45) + buf_set_byte(kt, 164, 99) + buf_set_byte(kt, 165, 97) + buf_set_byte(kt, 166, 99) + buf_set_byte(kt, 167, 104) + buf_set_byte(kt, 168, 101) + buf_set_byte(kt, 169, 47) + buf_set_byte(kt, 170, 97) + buf_set_byte(kt, 171, 116) + buf_set_byte(kt, 172, 108) + buf_set_byte(kt, 173, 97) + buf_set_byte(kt, 174, 115) + buf_set_byte(kt, 175, 46) + buf_set_byte(kt, 176, 98) + buf_set_byte(kt, 177, 105) + buf_set_byte(kt, 178, 110) + buf_set_byte(kt, 179, 0) in
  let u4 = buf_set_byte(kt, 192, 47) + buf_set_byte(kt, 193, 117) + buf_set_byte(kt, 194, 115) + buf_set_byte(kt, 195, 114) + buf_set_byte(kt, 196, 47) + buf_set_byte(kt, 197, 108) + buf_set_byte(kt, 198, 111) + buf_set_byte(kt, 199, 99) + buf_set_byte(kt, 200, 97) + buf_set_byte(kt, 201, 108) + buf_set_byte(kt, 202, 47) + buf_set_byte(kt, 203, 98) + buf_set_byte(kt, 204, 105) + buf_set_byte(kt, 205, 110) + buf_set_byte(kt, 206, 47) + buf_set_byte(kt, 207, 103) + buf_set_byte(kt, 208, 115) + buf_set_byte(kt, 209, 45) + buf_set_byte(kt, 210, 115) + buf_set_byte(kt, 211, 101) + buf_set_byte(kt, 212, 101) + buf_set_byte(kt, 213, 100) + buf_set_byte(kt, 214, 0) in
  let u5 = buf_set_byte(kt, 224, 47) + buf_set_byte(kt, 225, 117) + buf_set_byte(kt, 226, 115) + buf_set_byte(kt, 227, 114) + buf_set_byte(kt, 228, 47) + buf_set_byte(kt, 229, 108) + buf_set_byte(kt, 230, 111) + buf_set_byte(kt, 231, 99) + buf_set_byte(kt, 232, 97) + buf_set_byte(kt, 233, 108) + buf_set_byte(kt, 234, 47) + buf_set_byte(kt, 235, 98) + buf_set_byte(kt, 236, 105) + buf_set_byte(kt, 237, 110) + buf_set_byte(kt, 238, 47) + buf_set_byte(kt, 239, 103) + buf_set_byte(kt, 240, 115) + buf_set_byte(kt, 241, 0) in
  let u6 = buf_set_byte(kt, 256, 47) + buf_set_byte(kt, 257, 117) + buf_set_byte(kt, 258, 115) + buf_set_byte(kt, 259, 114) + buf_set_byte(kt, 260, 47) + buf_set_byte(kt, 261, 108) + buf_set_byte(kt, 262, 111) + buf_set_byte(kt, 263, 99) + buf_set_byte(kt, 264, 97) + buf_set_byte(kt, 265, 108) + buf_set_byte(kt, 266, 47) + buf_set_byte(kt, 267, 108) + buf_set_byte(kt, 268, 105) + buf_set_byte(kt, 269, 98) + buf_set_byte(kt, 270, 101) + buf_set_byte(kt, 271, 120) + buf_set_byte(kt, 272, 101) + buf_set_byte(kt, 273, 99) + buf_set_byte(kt, 274, 47) + buf_set_byte(kt, 275, 103) + buf_set_byte(kt, 276, 115) + buf_set_byte(kt, 277, 47) + buf_set_byte(kt, 278, 103) + buf_set_byte(kt, 279, 115) + buf_set_byte(kt, 280, 95) + buf_set_byte(kt, 281, 97) + buf_set_byte(kt, 282, 116) + buf_set_byte(kt, 283, 108) + buf_set_byte(kt, 284, 97) + buf_set_byte(kt, 285, 115) + buf_set_byte(kt, 286, 46) + buf_set_byte(kt, 287, 101) + buf_set_byte(kt, 288, 108) + buf_set_byte(kt, 289, 102) + buf_set_byte(kt, 290, 0) in
  let u7 = buf_set_byte(kt, 304, 47) + buf_set_byte(kt, 305, 99) + buf_set_byte(kt, 306, 111) + buf_set_byte(kt, 307, 109) + buf_set_byte(kt, 308, 109) + buf_set_byte(kt, 309, 111) + buf_set_byte(kt, 310, 110) + buf_set_byte(kt, 311, 100) + buf_set_byte(kt, 312, 105) + buf_set_byte(kt, 313, 114) + buf_set_byte(kt, 314, 0) + buf_set_byte(kt, 320, 47) + buf_set_byte(kt, 321, 0) in
  kt + ((u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7) & 0);

/// One step trimming trailing CR/LF/space byte from gbuf[0..n).
effect(mmap) fn ga_nx_trim_step(n:int, i:int, gbuf:int) -> int =
  n <= 0 ? 0 : (
    let c = buf_byte(gbuf, n - 1) & 255 in
    (c == 10 || c == 13 || c == 32) ? (n - 1) : n
  );

/// Trim trailing CR/LF/space bytes from gbuf[0..n) without recursion.
effect(mmap) fn ga_nx_trim_end(gbuf:int, n:int) -> int =
  iterate(ga_nx_trim_step, 16, n, gbuf);

/// Read exact current git HEAD revision SHA (normal .git/HEAD and worktree gitdir file) into gbuf; returns byte length or 0.
effect(mmap, fs_ro, read, close) fn ga_nx_read_rev(kt:int, gp:int, gbuf:int, glp:int, sc:int) -> int =
  let fd0 = sys_openat(0 - 100, kt, 655360, 0) in
  let fd = fd0 >= 0 ? fd0 : (
    let uz0 = buf_set_byte(gp, 0, 46) + buf_set_byte(gp, 1, 103) + buf_set_byte(gp, 2, 105) + buf_set_byte(gp, 3, 116) + buf_set_byte(gp, 4, 0) in
    let gf = sys_openat(0 - 100, gp + (uz0 & 0), 655360, 0) in
    gf < 0 ? (0 - 1) : (
      let gn = ga_og_read_all(gf, gbuf, 256, sc) in
      let gtl = ga_nx_trim_end(gbuf, gn) in
      (gtl > 8 && buf_byte(gbuf, 0) == 103 && buf_byte(gbuf, 1) == 105 && buf_byte(gbuf, 2) == 116 &&
       buf_byte(gbuf, 3) == 100 && buf_byte(gbuf, 4) == 105 && buf_byte(gbuf, 5) == 114 &&
       buf_byte(gbuf, 6) == 58 && buf_byte(gbuf, 7) == 32) ? (
        let uz1 = ga_put64(glp, 0, 0) in
        let ga1 = ga_append(gp, glp, 232, gbuf + 8, gtl - 8) in
        let ga2 = ga_append(gp, glp, 232, kt + 4, 5) in
        let gl1 = buf_u64(glp, 0) in
        let gz1 = buf_set_byte(gp, gl1, 0) in
        sys_openat(0 - 100, gp + ((uz1 + ga1 + ga2 + gz1) & 0), 655360, 0)
      ) : (0 - 1)
    )
  ) in
  fd < 0 ? 0 : (
    let n = ga_og_read_all(fd, gbuf, 256, sc) in
    let tl = ga_nx_trim_end(gbuf, n) in
    (tl > 5 && buf_byte(gbuf, 0) == 114 && buf_byte(gbuf, 1) == 101 &&
     buf_byte(gbuf, 2) == 102 && buf_byte(gbuf, 3) == 58 && buf_byte(gbuf, 4) == 32) ? (
      let uz = ga_put64(glp, 0, 0) in
      let r1 = ga_append(gp, glp, 240, kt + 16, 5) in
      let r2 = ga_append(gp, glp, 240, gbuf + 5, tl - 5) in
      let rlen = buf_u64(glp, 0) in
      let rz = buf_set_byte(gp, rlen, 0) in
      let rfd = sys_openat(0 - 100, gp + ((uz + r1 + r2 + rz) & 0), 655360, 0) in
      rfd < 0 ? 0 : (
        let rn = ga_og_read_all(rfd, gbuf, 256, sc) in
        ga_nx_trim_end(gbuf, rn)
      )
    ) : tl
  );

/// Probe one NUL-terminated live artifact path via O_RDONLY|O_CLOEXEC; appends path to abuf if present, returns 1 or 0.
effect(mmap, fs_ro, close) fn ga_nx_probe_one(path:int, plen:int, abuf:int, alp:int, cnt:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 : (
    let _cl = sys_close(fd) in
    let u = (cnt > 0 ? ga_append_b(abuf, alp, 1024, 44) : 0) + ga_append(abuf, alp, 1024, path, plen) in
    1 + ((_cl + u) & 0)
  );

/// Check live active artifacts for matched project/target; returns count of verified live artifacts.
effect(mmap, fs_ro, close) fn ga_nx_probe_artifacts(kt:int, q:int, abuf:int, alp:int, sc:int) -> int =
  let qlen = buf_u64(sc, 384) in
  let tptr = buf_u64(sc, 392) in
  let tlen = buf_u64(sc, 400) in
  let m_atlas = (ga_og_find(q, qlen, kt + 32, 5, sc + 448) >= 0 || (tlen > 0 && ga_og_find(tptr, tlen, kt + 48, 8, sc + 448) >= 0)) ? 1 : 0 in
  let m_seed = (ga_og_find(q, qlen, kt + 64, 4, sc + 448) >= 0 || (tlen > 0 && ga_og_find(tptr, tlen, kt + 80, 8, sc + 448) >= 0)) ? 1 : 0 in
  let m_gs = (ga_og_find(q, qlen, kt + 96, 6, sc + 448) >= 0 || ga_og_find(q, qlen, kt + 112, 7, sc + 448) >= 0) ? 1 : 0 in
  let c0 = m_atlas == 1 ? ga_nx_probe_one(kt + 256, 34, abuf, alp, 0) : 0 in
  let c1 = c0 + (m_atlas == 1 ? ga_nx_probe_one(kt + 160, 19, abuf, alp, c0) : 0) in
  let c2 = c1 + (m_seed == 1 ? ga_nx_probe_one(kt + 192, 22, abuf, alp, c1) : 0) in
  let c3 = c2 + (m_gs == 1 ? ga_nx_probe_one(kt + 224, 17, abuf, alp, c2) : 0) in
  c3;

/// Execute `gs-atlas next <project> [identity]` (alias: `enter`): canonical single project-entry dispatch.
effect(mmap, fs_ro, read, write, close) fn ga_do_next(ac:int, mem:int) -> int =
  ac < 3 ? (let w = sys_write(2, "GS_ATLAS_ERR\n  WHAT: missing project name\nWHY: canonical project-entry dispatch requires a project name\nFIX: gs-atlas next <project> [identity]\n", 144) in 2 + (w & 0)) : (
    let q = cli_argv_ptr(2) in let sc = mem + 33280 in
    let qlen = ga_strlen(q, 128, sc) in
    qlen <= 0 ? 2 : (
      let ks = ga_nx_init_keys(mem + 2240) in
      let idp = ac >= 4 ? cli_argv_ptr(3) : (ks + 128) in
      let idlen = ac >= 4 ? ga_strlen(idp, 96, sc) : 11 in
      let wild = ga_nx_is_wild(q, qlen) in
      let rbuf = mem + 1048576 in
      let pbuf = mem + 2097152 in
      let sbuf = mem + 10485760 in
      let cbuf = mem + 44040192 in
      let done_arr = mem + 112640000 in
      let tbl_fns = mem + 112644096 in
      let tbl_files = mem + 112709632 in
      let tbl_eff = mem + 112775168 in
      let cols_tmp = mem + 112840704 in
      let best_cols = mem + 112841024 in
      let nbuf = mem + 16384 in let nlp = mem + 16512 in
      let tmp = mem + 17408 in
      let rfd = ga_z_open_roadmap(mem) in
      let rlen = rfd >= 0 ? ga_og_read_all(rfd, rbuf, 1048576, sc) : 0 in
      let plen_r = ga_og_load_registry(pbuf, 8388608, mem + 2176, sc) in
      let plen = plen_r >= 0 ? plen_r : 0 in
      let st1 = mem + 8192 in
      let u1 = ga_put64(st1, 0, 0) + ga_put64(st1, 8, rlen) + ga_put64(st1, 16, 0) +
               ga_put64(st1, 24, cols_tmp) + ga_put64(st1, 32, sc) + ga_put64(st1, 40, done_arr) in
      let r1 = rlen > 0 ? iterate(ga_nx_rm_p1_step, 512, st1 + (u1 & 0), rbuf) : (st1 + (u1 & 0)) in
      let done_cnt = buf_u64(r1, 16) in
      let st2 = mem + 8448 in
      let hbuf = mem + 37120 in let hlp = mem + 41216 in
      let vbuf = mem + 41280 in let vlp = mem + 43328 in
      let abuf = mem + 43392 in let alp = mem + 44416 in
      let gbuf = mem + 44480 in let glp = mem + 44992 in
      let gp1 = mem + 45056 in let gp2 = mem + 45312 in
      let uhz = ga_put64(hlp, 0, 0) + ga_put64(vlp, 0, 0) + ga_put64(alp, 0, 0) + ga_put64(glp, 0, 0) in
      let u2 = ga_put64(st2, 0, 0) + ga_put64(st2, 8, rlen) + ga_put64(st2, 16, q) +
               ga_put64(st2, 24, qlen) + ga_put64(st2, 32, sc) + ga_put64(st2, 40, done_arr) +
               ga_put64(st2, 48, cols_tmp) + ga_put64(st2, 56, wild) + ga_put64(st2, 64, 0) +
               ga_put64(st2, 72, 0) + ga_put64(st2, 80, 0) + ga_put64(st2, 88, done_cnt) +
               ga_put64(st2, 96, 0) + ga_put64(st2, 104, 99) + ga_put64(st2, 112, best_cols) +
               ga_put64(st2, 120, 0) + ga_put64(st2, 128, 0) +
               ga_put64(st2, 136, hbuf) + ga_put64(st2, 144, hlp) +
               ga_put64(st2, 152, vbuf) + ga_put64(st2, 160, vlp) +
               ga_put64(st2, 168, 0) + ga_put64(st2, 176, 0) +
               ga_put64(st2, 184, 0) + ga_put64(st2, 192, 0) + ga_put64(st2, 200, 99) + ga_put64(st2, 208, 0) + (uhz & 0) in
      let r2 = rlen > 0 ? iterate(ga_nx_rm_p2_step, 512, st2 + (u2 & 0), rbuf) : (st2 + (u2 & 0)) in
      let m_tot = buf_u64(r2, 64) in
      let m_done = buf_u64(r2, 72) in
      let m_nondone = buf_u64(r2, 80) in
      let m_ready = buf_u64(r2, 96) in
      let best_p = buf_u64(r2, 104) in
      let b_dok = buf_u64(r2, 120) in
      let b_unlk = buf_u64(r2, 128) in
      let n_accepted = buf_u64(r2, 168) in
      let n_verified = buf_u64(r2, 176) in
      let core_open = buf_u64(r2, 208) in
      let has_task = best_p < 99 ? 1 : 0 in
      let t_off = has_task == 1 ? buf_u64(best_cols, 32) : 0 in
      let t_len = has_task == 1 ? buf_u64(best_cols, 40) : 0 in
      let stp = mem + 8704 in
      let up = ga_put64(stp, 0, 0) + ga_put64(stp, 8, plen) +
               ga_put64(stp, 16, rbuf + t_off) + ga_put64(stp, 24, t_len) +
               ga_put64(stp, 32, 0) + ga_put64(stp, 40, sc) +
               ga_put64(stp, 48, q) + ga_put64(stp, 56, qlen) +
               ga_put64(stp, 64, 0) + ga_put64(stp, 72, 0) in
      let rp = plen > 0 ? iterate(ga_nx_pass_step, 16384, stp + (up & 0), pbuf) : (stp + (up & 0)) in
      let has_pass = buf_u64(rp, 32) in
      let pass_off = buf_u64(rp, 64) in let pass_len = buf_u64(rp, 72) in
      (rfd < 0 && has_pass == 0) ? (
        let w = sys_write(2, "GS_ATLAS_ERR\n  WHAT: atlas roadmap not found\nWHY: neither evolution/atlas-roadmap.tsv nor $GS_STATE_DIR/atlas-roadmap.tsv is readable\nFIX: run from repo root or run gs-atlas sync to refresh $GS_STATE_DIR/atlas-roadmap.tsv\n", 222) in
        1 + (w & 0)
      ) : (m_tot == 0 && has_pass == 0) ? (
        let w = sys_write(2, "GS_ATLAS_ERR\n  WHAT: project not found in atlas roadmap or passports\nWHY: zero fabricated statuses (Atlas Addendum §1)\nFIX: pass a valid project/task/path id or '*' for repo scope\n", 181) in
        1 + (w & 0)
      ) : (
        let p_vs = (has_task == 0 && has_pass == 1) ? ga_og_json_val_s(pbuf + pass_off, pass_len, ks, 6, sc + 448) : (0 - 1) in
        let p_ve = p_vs >= 0 ? ga_og_str_end(pbuf + pass_off, p_vs, pass_len, sc + 448) : 0 in
        let eff_tptr = has_task == 1 ? (rbuf + t_off) : (p_vs >= 0 ? (pbuf + pass_off + p_vs) : rbuf) in
        let eff_tlen = has_task == 1 ? t_len : (p_vs >= 0 ? (p_ve - p_vs) : 0) in
        let _z1 = iterate(ga_z_zero_step, 8192, tbl_fns, 0) in
        let _z2 = iterate(ga_z_zero_step, 8192, tbl_files, 0) in
        let _z3 = iterate(ga_z_zero_step, 8192, tbl_eff, 0) in
        let tbuf = mem + 34816 in let tlp = mem + 35328 in
        let ebuf = mem + 35392 in let elp = mem + 35904 in
        let fbuf = mem + 35968 in let flp = mem + 36992 in
        let uz_lp = ga_put64(tlp, 0, 0) + ga_put64(elp, 0, 0) + ga_put64(flp, 0, 0) in
        let sfd = eff_tlen > 0 ? ga_z_open_symbols(mem) : (0 - 1) in
        let slen = sfd >= 0 ? ga_og_read_all(sfd, sbuf, 33554432, sc) : 0 in
        let sts = mem + 8960 in
        let us = ga_put64(sts, 0, 0) + ga_put64(sts, 8, slen) + ga_put64(sts, 16, eff_tptr) +
                 ga_put64(sts, 24, eff_tlen) + ga_put64(sts, 32, sc) + ga_put64(sts, 40, tbl_fns) +
                 ga_put64(sts, 48, 0) + ga_put64(sts, 56, 0) + ga_put64(sts, 64, tbuf) +
                 ga_put64(sts, 72, tlp) + ga_put64(sts, 80, ebuf) + ga_put64(sts, 88, elp) +
                 ga_put64(sts, 96, tbl_eff) + ga_put64(sts, 104, 0) in
        let rs = slen > 0 ? iterate(ga_nx_sym_step, 200000, sts + ((us + _z1 + _z3 + uz_lp) & 0), sbuf) : (sts + ((us + _z1 + _z3 + uz_lp) & 0)) in
        let sym_cnt = buf_u64(rs, 48) in let doc_cnt = buf_u64(rs, 56) in
        let cfd = sym_cnt > 0 ? ga_z_open_callers(mem) : (0 - 1) in
        let clen = cfd >= 0 ? ga_og_read_all(cfd, cbuf, 67108864, sc) : 0 in
        let stc = mem + 9216 in
        let uc = ga_put64(stc, 0, 0) + ga_put64(stc, 8, clen) + ga_put64(stc, 16, sc) +
                 ga_put64(stc, 24, tbl_fns) + ga_put64(stc, 32, sbuf) + ga_put64(stc, 40, tbl_files) +
                 ga_put64(stc, 48, 0) + ga_put64(stc, 56, 0) + ga_put64(stc, 64, fbuf) +
                 ga_put64(stc, 72, flp) + ga_put64(stc, 80, 0) in
        let rc = clen > 0 ? iterate(ga_nx_con_step, 500000, stc + ((uc + _z2) & 0), cbuf) : (stc + ((uc + _z2) & 0)) in
        let c_edges = buf_u64(rc, 48) in let c_files = buf_u64(rc, 56) in
        let kt = ga_nx_init_proj_strs(gp2) in
        let rev_len = ga_nx_read_rev(kt, gp1, gbuf, glp, sc) in
        let _nxp = ga_put64(sc, 384, qlen) + ga_put64(sc, 392, eff_tptr) + ga_put64(sc, 400, eff_tlen) in
        let act_cnt = ga_nx_probe_artifacts(kt, q, abuf, alp, sc + (_nxp & 0)) in
        let w0 = sys_write(1, "ATLAS_DISPATCH project=", 23) + sys_write(1, q, qlen) +
                 sys_write(1, " identity=", 10) + sys_write(1, idp, idlen) +
                 sys_write(1, " state=", 7) +
                 (has_task == 0 ? (m_tot > 0 ? sys_write(1, "IDLE_ALL_DONE\n", 14) : sys_write(1, "PASSPORT_ONLY\n", 14)) :
                  best_p == 0 ? sys_write(1, "READY_OPEN\n", 11) :
                  best_p == 1 ? sys_write(1, "READY_CONTINUE\n", 15) :
                  best_p == 2 ? sys_write(1, "LEASED\n", 7) :
                  sys_write(1, "BLOCKED\n", 8)) +
                 sys_write(1, "NORTH_STAR=", 11) + ga_ns_write_val(1, sc) + (core_open > 0 ? sys_write(1, " PERIPHERAL_STD_MORATORIUM=ON\n", 30) : sys_write(1, " PERIPHERAL_STD_MORATORIUM=OFF\n", 31)) +
                 sys_write(1, "CURRENT_REV=", 12) +
                 (rev_len > 0 ? sys_write(1, gbuf, rev_len) : sys_write(1, "-", 1)) +
                 sys_write(1, " release_proof=explicit_receipt_only hash_or_commit_is_release=false\n", 69) +
                 sys_write(1, "STATES PENDING=", 15) + ga_nx_w_u(m_nondone, nbuf, nlp, tmp) +
                 sys_write(1, " VERIFIED=", 10) + ga_nx_w_u(n_verified, nbuf, nlp, tmp) +
                 sys_write(1, " ACCEPTED=", 10) + ga_nx_w_u(n_accepted, nbuf, nlp, tmp) +
                 sys_write(1, " ACTIVE=", 8) + ga_nx_w_u(act_cnt, nbuf, nlp, tmp) + sys_write(1, "\n", 1) +
                 sys_write(1, "SOURCES target=", 15) +
                 (eff_tlen > 0 ? sys_write(1, eff_tptr, eff_tlen) : sys_write(1, "-", 1)) +
                 sys_write(1, " source_sha=", 12) +
                 (has_pass == 1 ? ga_nx_w_jstr(pbuf + pass_off, pass_len, ks + 64, 15, sc) : sys_write(1, "-", 1)) +
                 sys_write(1, "\n", 1) +
                 sys_write(1, "ACTIVE_ARTIFACTS=", 17) +
                 (buf_u64(alp, 0) > 0 ? sys_write(1, abuf, buf_u64(alp, 0)) : sys_write(1, "none", 4)) + sys_write(1, "\n", 1) +
                 sys_write(1, "DECISION_HISTORY=", 17) +
                 (buf_u64(hlp, 0) > 0 ? sys_write(1, hbuf, buf_u64(hlp, 0)) : sys_write(1, "none", 4)) + sys_write(1, "\n", 1) +
                 sys_write(1, "VERIFIED_PROPS=", 15) +
                 (buf_u64(vlp, 0) > 0 ? sys_write(1, vbuf, buf_u64(vlp, 0)) : sys_write(1, "none", 4)) + sys_write(1, "\n", 1) in
        let w1 = has_task == 1 ? (
          sys_write(1, "TASK id=", 8) + sys_write(1, rbuf + buf_u64(best_cols, 0), buf_u64(best_cols, 8)) +
          sys_write(1, " status=", 8) + sys_write(1, rbuf + buf_u64(best_cols, 16), buf_u64(best_cols, 24)) +
          sys_write(1, " priority=", 10) +
          (best_p == 0 ? sys_write(1, "P0_READY_OPEN", 13) :
           best_p == 1 ? sys_write(1, "P1_READY_CONTINUE", 17) :
           best_p == 2 ? sys_write(1, "P2_LEASED", 9) :
           sys_write(1, "P3_BLOCKED", 10)) +
          sys_write(1, " target=", 8) + sys_write(1, rbuf + t_off, t_len) + sys_write(1, "\n", 1) +
          sys_write(1, "PURPOSE=", 8) + sys_write(1, rbuf + buf_u64(best_cols, 64), buf_u64(best_cols, 72)) + sys_write(1, "\n", 1) +
          sys_write(1, "RATIONALE=matched=", 18) + ga_nx_w_u(m_tot, nbuf, nlp, tmp) +
          sys_write(1, " done=", 6) + ga_nx_w_u(m_done, nbuf, nlp, tmp) +
          sys_write(1, " open_or_wip=", 13) + ga_nx_w_u(m_nondone, nbuf, nlp, tmp) +
          sys_write(1, " ready=", 7) + ga_nx_w_u(m_ready, nbuf, nlp, tmp) +
          sys_write(1, " deps_ready=", 12) + ga_nx_w_u(b_dok, nbuf, nlp, tmp) +
          sys_write(1, " leased=", 8) + ga_nx_w_u(b_unlk == 0 ? 1 : 0, nbuf, nlp, tmp) +
          sys_write(1, " rule=P0>P1>P2>P3\n", 18) +
          sys_write(1, "REV=", 4) + sys_write(1, rbuf + buf_u64(best_cols, 96), buf_u64(best_cols, 104)) +
          sys_write(1, " gate=", 6) + sys_write(1, rbuf + buf_u64(best_cols, 48), buf_u64(best_cols, 56)) +
          sys_write(1, " verify=", 8) + sys_write(1, rbuf + buf_u64(best_cols, 112), buf_u64(best_cols, 120)) + sys_write(1, "\n", 1) +
          sys_write(1, "DEPS=", 5) + sys_write(1, rbuf + buf_u64(best_cols, 128), buf_u64(best_cols, 136)) +
          sys_write(1, " deps_ready=", 12) + ga_nx_w_u(b_dok, nbuf, nlp, tmp) +
          sys_write(1, " OWNER_LEASE=", 13) + sys_write(1, rbuf + buf_u64(best_cols, 144), buf_u64(best_cols, 152)) + sys_write(1, "\n", 1)
        ) : (
          sys_write(1, "TASK=none matched=", 18) + ga_nx_w_u(m_tot, nbuf, nlp, tmp) +
          sys_write(1, " done=", 6) + ga_nx_w_u(m_done, nbuf, nlp, tmp) +
          sys_write(1, " ready=0 target=", 16) +
          (eff_tlen > 0 ? sys_write(1, eff_tptr, eff_tlen) : sys_write(1, "-", 1)) + sys_write(1, "\n", 1)
        ) in
        let w2 = has_pass == 1 ? (
          sys_write(1, "PASSPORT=", 9) + ga_nx_w_jstr(pbuf + pass_off, pass_len, ks + 16, 4, sc) +
          sys_write(1, " version=", 9) + ga_nx_w_jstr(pbuf + pass_off, pass_len, ks + 32, 9, sc) +
          sys_write(1, " entry=", 7) + ga_nx_w_jstr(pbuf + pass_off, pass_len, ks + 48, 10, sc) +
          sys_write(1, " sha=", 5) + ga_nx_w_jstr(pbuf + pass_off, pass_len, ks + 64, 15, sc) + sys_write(1, "\n", 1) +
          (has_task == 0 ? (sys_write(1, "PURPOSE=", 8) + ga_nx_w_jstr(pbuf + pass_off, pass_len, ks + 96, 13, sc) + sys_write(1, "\n", 1)) : 0)
        ) : sys_write(1, "PASSPORT=none\n", 14) in
        let w3 = sys_write(1, "TYPES syms=", 11) + ga_nx_w_u(sym_cnt, nbuf, nlp, tmp) +
                 sys_write(1, " documented=", 12) + ga_nx_w_u(doc_cnt, nbuf, nlp, tmp) +
                 sys_write(1, " sample=", 8) +
                 (buf_u64(tlp, 0) > 0 ? sys_write(1, tbuf, buf_u64(tlp, 0)) : sys_write(1, "-", 1)) + sys_write(1, "\n", 1) +
                 sys_write(1, "EFFECTS=", 8) +
                 (buf_u64(elp, 0) > 0 ? sys_write(1, ebuf, buf_u64(elp, 0)) : sys_write(1, "-", 1)) + sys_write(1, "\n", 1) +
                 sys_write(1, "CONSUMERS files=", 16) + ga_nx_w_u(c_files, nbuf, nlp, tmp) +
                 sys_write(1, " edges=", 7) + ga_nx_w_u(c_edges, nbuf, nlp, tmp) +
                 sys_write(1, " sample=", 8) +
                 (buf_u64(flp, 0) > 0 ? sys_write(1, fbuf, buf_u64(flp, 0)) : sys_write(1, "-", 1)) + sys_write(1, "\n", 1) +
                 sys_write(1, "CONSTRAINTS=no_permanent_owners;lease_on_conflict_only;zero_libc;DET=2/2\n", 73) +
                 sys_write(1, "ACCEPTANCE=", 11) +
                 (has_task == 1 ? sys_write(1, rbuf + buf_u64(best_cols, 80), buf_u64(best_cols, 88)) : sys_write(1, "-", 1)) +
                 sys_write(1, "\n", 1) in
        0 + ((w0 + w1 + w2 + w3) & 0)
      )
    )
  );

/// Copy byte i from src into dst using scratch pair (st+0=dst, st+8=src).
effect(mmap) fn ga_ls_copy_step(acc:int, i:int, st:int) -> int =
  let u = buf_set_byte(buf_u64(st, 0), acc + i, buf_byte(buf_u64(st, 8), i) & 255) in
  acc + (u & 0);

/// Append src[0..slen] to dst[pos..] and return pos + slen.
effect(mmap) fn ga_ls_app(mem:int, dst:int, pos:int, src:int, slen:int) -> int =
  let st = mem + 3072 in
  let u0 = buf_set_u64(st, 0, dst) + buf_set_u64(st, 8, src) in
  let r = iterate(ga_ls_copy_step, slen, pos, st + (u0 & 0)) in
  r + slen;

/// Send one IPC request over gsd-ipc.sock (fallback gsd.sock), print reply, return 0 on OK else 1.
effect(mmap, fs_ro, fs_rw, net_tcp, read, write, close) fn ga_ipc_send_print(mem:int, req:int, rlen:int) -> int =
  let fd0 = ga_ipc_connect(mem, 1) in
  let fd = fd0 >= 0 ? fd0 : ga_ipc_connect(mem, 0) in
  fd < 0 ? (let w = sys_write(2, "ERR gsd_ipc_connect\n", 20) in 1 + (w & 0)) : (
    let w = sys_write(fd, req, rlen) in
    let rx = mem + 65536 in
    let st = mem + 3200 in
    let n = w == rlen ? ga_og_read_all(fd, rx, 32768, st) : (let cl = sys_close(fd) in 0 + (cl & 0)) in
    n <= 0 ? (let e = sys_write(2, "ERR gsd_ipc_empty\n", 18) in 1 + (e & 0)) : (
      let wo = sys_write(1, rx, n) in
      let is_ok = (n >= 2 && (buf_byte(rx, 0) & 255) == 79 && (buf_byte(rx, 1) & 255) == 75) ? 1 : 0 in
      (is_ok == 1 ? 0 : 1) + (wo & 0)
    )
  );

/// CLI: gs-atlas claim <holder_id> [ttl_s] -> ATLAS_CLAIM <holder_id>[ <ttl_s>]\n.
effect(mmap, fs_ro, fs_rw, net_tcp, read, write, close) fn ga_do_claim(ac:int, mem:int) -> int =
  (ac != 3 && ac != 4) ? (let w = sys_write(2, "Usage: gs-atlas claim <holder_id> [ttl_s]\n", 42) in 2 + (w & 0)) : (
    let hp = cli_argv_ptr(2) in let hl = ga_lc_len(hp, 128) in
    let tl = ac == 4 ? ga_lc_len(cli_argv_ptr(3), 128) : 0 in
    (hl <= 0 || hl >= 128 || (ac == 4 && (tl <= 0 || tl >= 128))) ? (let w = sys_write(2, "ERR bad_arg\n", 12) in 2 + (w & 0)) : (
      let req = mem + 3584 in
      let u0 = buf_set_u64(req, 0, 5495340781504582721) + buf_set_u64(req, 8, 541935937) in
      let p = ga_ls_app(mem, req + (u0 & 0), 12, hp, hl) in
      let p = ac == 4 ? (let q = buf_set_byte(req, p, 32) in ga_ls_app(mem, req, p + 1 + (q & 0), cli_argv_ptr(3), tl)) : p in
      let u = buf_set_byte(req, p, 10) in
      ga_ipc_send_print(mem + (u & 0), req, p + 1)
    )
  );

/// CLI: gs-atlas resume <holder_id> <task_id> [ttl_s] -> ATLAS_RESUME <holder_id> <task_id>[ <ttl_s>]\n.
effect(mmap, fs_ro, fs_rw, net_tcp, read, write, close) fn ga_do_resume(ac:int, mem:int) -> int =
  (ac != 4 && ac != 5) ? (let w = sys_write(2, "Usage: gs-atlas resume <holder_id> <task_id> [ttl_s]\n", 53) in 2 + (w & 0)) : (
    let hp = cli_argv_ptr(2) in let hl = ga_lc_len(hp, 128) in
    let tp = cli_argv_ptr(3) in let tl = ga_lc_len(tp, 128) in
    let xl = ac == 5 ? ga_lc_len(cli_argv_ptr(4), 128) : 0 in
    (hl <= 0 || hl >= 128 || tl <= 0 || tl >= 128 || (ac == 5 && (xl <= 0 || xl >= 128))) ? (let w = sys_write(2, "ERR bad_arg\n", 12) in 2 + (w & 0)) : (
      let req = mem + 3584 in
      let u0 = buf_set_u64(req, 0, 4995159747889747009) + buf_set_u64(req, 8, 138601649491) in
      let p = ga_ls_app(mem, req + (u0 & 0), 13, hp, hl) in
      let u1 = buf_set_byte(req, p, 32) in
      let p = ga_ls_app(mem, req, p + 1 + (u1 & 0), tp, tl) in
      let p = ac == 5 ? (let q = buf_set_byte(req, p, 32) in ga_ls_app(mem, req, p + 1 + (q & 0), cli_argv_ptr(4), xl)) : p in
      let u = buf_set_byte(req, p, 10) in
      ga_ipc_send_print(mem + (u & 0), req, p + 1)
    )
  );

/// CLI: gs-atlas renew <holder_id> <task_id> <req_ep> [ttl_s] -> ATLAS_RENEW <holder_id> <task_id> <req_ep>[ <ttl_s>]\n.
effect(mmap, fs_ro, fs_rw, net_tcp, read, write, close) fn ga_do_renew(ac:int, mem:int) -> int =
  (ac != 5 && ac != 6) ? (let w = sys_write(2, "Usage: gs-atlas renew <holder_id> <task_id> <req_ep> [ttl_s]\n", 61) in 2 + (w & 0)) : (
    let hp = cli_argv_ptr(2) in let hl = ga_lc_len(hp, 128) in
    let tp = cli_argv_ptr(3) in let tl = ga_lc_len(tp, 128) in
    let ep = cli_argv_ptr(4) in let el = ga_lc_len(ep, 128) in
    let xl = ac == 6 ? ga_lc_len(cli_argv_ptr(5), 128) : 0 in
    (hl <= 0 || hl >= 128 || tl <= 0 || tl >= 128 || el <= 0 || el >= 128 || (ac == 6 && (xl <= 0 || xl >= 128))) ? (let w = sys_write(2, "ERR bad_arg\n", 12) in 2 + (w & 0)) : (
      let req = mem + 3584 in
      let u0 = buf_set_u64(req, 0, 4995159747889747009) + buf_set_u64(req, 8, 542590286) in
      let p = ga_ls_app(mem, req + (u0 & 0), 12, hp, hl) in
      let u1 = buf_set_byte(req, p, 32) in let p = ga_ls_app(mem, req, p + 1 + (u1 & 0), tp, tl) in
      let u2 = buf_set_byte(req, p, 32) in let p = ga_ls_app(mem, req, p + 1 + (u2 & 0), ep, el) in
      let p = ac == 6 ? (let q = buf_set_byte(req, p, 32) in ga_ls_app(mem, req, p + 1 + (q & 0), cli_argv_ptr(5), xl)) : p in
      let u = buf_set_byte(req, p, 10) in
      ga_ipc_send_print(mem + (u & 0), req, p + 1)
    )
  );

/// CLI: gs-atlas confirm <task_id> <req_epoch> <new_state> -> ATLAS_CONFIRM <task_id> <req_epoch> <new_state>\n.
effect(mmap, fs_ro, fs_rw, net_tcp, read, write, close) fn ga_do_confirm(ac:int, mem:int) -> int =
  ac != 5 ? (let w = sys_write(2, "Usage: gs-atlas confirm <task_id> <req_epoch> <new_state>\n", 58) in 2 + (w & 0)) : (
    let tp = cli_argv_ptr(2) in let tl = ga_lc_len(tp, 128) in
    let ep = cli_argv_ptr(3) in let el = ga_lc_len(ep, 128) in
    let sp = cli_argv_ptr(4) in let sl = ga_lc_len(sp, 128) in
    (tl <= 0 || tl >= 128 || el <= 0 || el >= 128 || sl <= 0 || sl >= 128) ? (let w = sys_write(2, "ERR bad_arg\n", 12) in 2 + (w & 0)) : (
      let req = mem + 3584 in
      let u0 = buf_set_u64(req, 0, 5711513563618366529) + buf_set_u64(req, 8, 35516465104462) in
      let p = ga_ls_app(mem, req + (u0 & 0), 14, tp, tl) in
      let u1 = buf_set_byte(req, p, 32) in
      let p = ga_ls_app(mem, req, p + 1 + (u1 & 0), ep, el) in
      let u2 = buf_set_byte(req, p, 32) in
      let p = ga_ls_app(mem, req, p + 1 + (u2 & 0), sp, sl) in
      let u = buf_set_byte(req, p, 10) in
      ga_ipc_send_print(mem + (u & 0), req, p + 1)
    )
  );

/// CLI: gs-atlas leases -> ATLAS_LEASE_LIST\n.
effect(mmap, fs_ro, fs_rw, net_tcp, read, write, close) fn ga_do_leases(ac:int, mem:int) -> int =
  ac != 2 ? (let w = sys_write(2, "Usage: gs-atlas leases\n", 23) in 2 + (w & 0)) : (
    let req = mem + 3584 in
    let u = buf_set_u64(req, 0, 4993470898029483073) + buf_set_u64(req, 8, 6076280914617652033) + buf_set_byte(req, 16, 10) in
    ga_ipc_send_print(mem + (u & 0), req, 17)
  );

/// CLI: gs-atlas accept <task_id> <req_epoch> <state> <src_rev> <receipt_sha> <passport_sha> <idem_key> [expected_root]
effect(mmap, fs_ro, fs_rw, net_tcp, read, write, close) fn ga_do_accept(ac:int, mem:int) -> int =
  (ac != 9 && ac != 10) ? (let w = sys_write(2, "Usage: gs-atlas accept <task_id> <req_epoch> <state> <src_rev> <receipt_sha> <passport_sha> <idem_key> [expected_root]\n", 119) in 2 + (w & 0)) : (
    let tp = cli_argv_ptr(2) in let tl = ga_lc_len(tp, 128) in
    let ep = cli_argv_ptr(3) in let el = ga_lc_len(ep, 128) in
    let sp = cli_argv_ptr(4) in let sl = ga_lc_len(sp, 128) in
    let rp = cli_argv_ptr(5) in let rl = ga_lc_len(rp, 128) in
    let cp = cli_argv_ptr(6) in let cl = ga_lc_len(cp, 128) in
    let pp = cli_argv_ptr(7) in let pl = ga_lc_len(pp, 128) in
    let ip = cli_argv_ptr(8) in let il = ga_lc_len(ip, 128) in
    let xl = ac == 10 ? ga_lc_len(cli_argv_ptr(9), 128) : 0 in
    (tl <= 0 || tl >= 128 || el <= 0 || el >= 128 || sl <= 0 || sl >= 128 ||
     rl <= 0 || rl >= 128 || cl <= 0 || cl >= 128 || pl <= 0 || pl >= 128 || il <= 0 || il >= 128 ||
     (ac == 10 && (xl <= 0 || xl >= 128))) ? (let w = sys_write(2, "ERR bad_arg\n", 12) in 2 + (w & 0)) : (
      let req = mem + 3584 in
      let u0 = buf_set_u64(req, 0, 4846259485209809985) + buf_set_u64(req, 8, 138853500227) in
      let p = ga_ls_app(mem, req + (u0 & 0), 13, tp, tl) in
      let u1 = buf_set_byte(req, p, 32) in let p = ga_ls_app(mem, req, p + 1 + (u1 & 0), ep, el) in
      let u2 = buf_set_byte(req, p, 32) in let p = ga_ls_app(mem, req, p + 1 + (u2 & 0), sp, sl) in
      let u3 = buf_set_byte(req, p, 32) in let p = ga_ls_app(mem, req, p + 1 + (u3 & 0), rp, rl) in
      let u4 = buf_set_byte(req, p, 32) in let p = ga_ls_app(mem, req, p + 1 + (u4 & 0), cp, cl) in
      let u5 = buf_set_byte(req, p, 32) in let p = ga_ls_app(mem, req, p + 1 + (u5 & 0), pp, pl) in
      let u6 = buf_set_byte(req, p, 32) in let p = ga_ls_app(mem, req, p + 1 + (u6 & 0), ip, il) in
      let p = ac == 10 ? (let q = buf_set_byte(req, p, 32) in ga_ls_app(mem, req, p + 1 + (q & 0), cli_argv_ptr(9), xl)) : p in
      let u = buf_set_byte(req, p, 10) in
      ga_ipc_send_print(mem + (u & 0), req, p + 1)
    )
  );

/// CLI: gs-atlas accept-status -> ATLAS_ACCEPT_LIST\n.
effect(mmap, fs_ro, fs_rw, net_tcp, read, write, close) fn ga_do_accept_status(ac:int, mem:int) -> int =
  ac != 2 ? (let w = sys_write(2, "Usage: gs-atlas accept-status\n", 30) in 2 + (w & 0)) : (
    let req = mem + 3584 in
    let u = buf_set_u64(req, 0, 4846259485209809985) + buf_set_u64(req, 8, 6001411950768047427) + buf_set_byte(req, 16, 84) + buf_set_byte(req, 17, 10) in
    ga_ipc_send_print(mem + (u & 0), req, 18)
  );

/// Return length of NUL-terminated string at p up to cap bytes.
effect(mmap) fn ga_pj_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : ((buf_byte(p, i) & 255) == 0 ? i : (0 - 1));

/// Return length of NUL-terminated string at p bounded by cap.
effect(mmap) fn ga_pj_len(p:int, cap:int) -> int =
  let r = iterate(ga_pj_len_step, cap, 0 - 1, p) in r >= 0 ? r : cap;

/// Compare two byte slices of length n for equality (1=equal, 0=diff).
effect(mmap) fn ga_pj_eq_step(ok:int, i:int, a:int, b:int) -> int =
  ok == 0 ? 0 : ((buf_byte(a, i) & 255) == (buf_byte(b, i) & 255) ? 1 : 0);

/// Compare two byte slices (ap, al) and (bp, bl) for exact equality.
effect(mmap) fn ga_pj_eq(ap:int, al:int, bp:int, bl:int) -> int =
  al != bl ? 0 : (al == 0 ? 1 : iterate(ga_pj_eq_step, al, 1, ap, bp));

/// Copy byte i from src to dst at dst_off.
effect(mmap) fn ga_pj_cp_step(dst:int, i:int, src:int, off:int) -> int =
  let z = buf_set_byte(dst, off + i, buf_byte(src, i) & 255) in dst + (z & 0);

/// Copy n bytes from src to dst[off..off+n) and return off + n.
effect(mmap) fn ga_pj_cp(dst:int, off:int, src:int, n:int) -> int =
  n <= 0 ? off : (let d = iterate(ga_pj_cp_step, n, dst, src, off) in off + n + (d & 0));

/// Write NUL byte at dst[off] and return off.
effect(mmap) fn ga_pj_nul(dst:int, off:int) -> int =
  let z = buf_set_byte(dst, off, 0) in off + (z & 0);

/// Validate one project-ID byte (a-z, 0-9, ., _, -).
effect(pure) fn ga_pj_id_char(b:int) -> int =
  ((b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 46 || b == 95 || b == 45) ? 1 : 0;

/// Fold validator checking all bytes of a project ID.
effect(mmap) fn ga_pj_id_step(ok:int, i:int, p:int) -> int =
  ok == 0 ? 0 : ga_pj_id_char(buf_byte(p, i) & 255);

/// Validate project ID: 1..64 bytes, [a-z0-9._-], no leading '.' or '-'.
effect(mmap) fn ga_pj_valid_id(p:int, n:int) -> int =
  (n <= 0 || n > 64) ? 0 :
  let b0 = buf_byte(p, 0) & 255 in
  (b0 == 46 || b0 == 45) ? 0 : iterate(ga_pj_id_step, n, 1, p);

/// Validate repo/root path byte (no NUL, CTL, CR, LF, TAB).
effect(mmap) fn ga_pj_path_step(ok:int, i:int, p:int) -> int =
  ok == 0 ? 0 : (let b = buf_byte(p, i) & 255 in (b >= 32 && b != 127) ? 1 : 0);

/// Validate repo or root path: 1..256 printable bytes, no control chars.
effect(mmap) fn ga_pj_valid_path(p:int, n:int) -> int =
  (n <= 0 || n > 256) ? 0 : iterate(ga_pj_path_step, n, 1, p);

/// Write default project-local federation root ".gs-cache/projects" (18 B) and return length.
effect(mmap) fn ga_pj_def_root(dst:int) -> int =
  let z0 = buf_set_u64(dst, 0, 7521962881231054638) in
  let z1 = buf_set_u64(dst, 8, 7162247809296510821) in
  let z2 = buf_set_byte(dst, 16, 116) in
  let z3 = buf_set_byte(dst, 17, 115) in
  let z4 = buf_set_byte(dst, 18, 0) in
  18 + ((z0 + z1 + z2 + z3 + z4) & 0);

/// Check whether argv pointer matches "--root".
effect(mmap) fn ga_pj_is_root_flag(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114 &&
   buf_byte(p, 3) == 111 && buf_byte(p, 4) == 111 && buf_byte(p, 5) == 116 &&
   buf_byte(p, 6) == 0) ? 1 : 0;

/// Decode project subcommand id: 1=init, 2=register, 3=list, 4=dep, 5=resolve, 0=invalid.
effect(mmap) fn ga_pj_sub_id(p:int) -> int =
  let b0 = buf_byte(p, 0) in let b1 = buf_byte(p, 1) in
  (b0 == 105 && b1 == 110 && buf_byte(p, 2) == 105 && buf_byte(p, 3) == 116 && buf_byte(p, 4) == 0) ? 1 :
  (b0 == 114 && b1 == 101 && buf_byte(p, 2) == 103 && buf_byte(p, 3) == 105 && buf_byte(p, 4) == 115 && buf_byte(p, 5) == 116 && buf_byte(p, 6) == 101 && buf_byte(p, 7) == 114 && buf_byte(p, 8) == 0) ? 2 :
  (b0 == 108 && b1 == 105 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 116 && buf_byte(p, 4) == 0) ? 3 :
  (b0 == 100 && b1 == 101 && buf_byte(p, 2) == 112 && buf_byte(p, 3) == 0) ? 4 :
  (b0 == 114 && b1 == 101 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 111 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 118 && buf_byte(p, 6) == 101 && buf_byte(p, 7) == 0) ? 5 : 0;

/// Read entire file at path into buf (up to cap) and return bytes read (0 if missing/unreadable).
effect(mmap, fs_ro, read, close) fn ga_pj_rd_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 : (let n = sys_read(fd, buf, cap) in let z = sys_close(fd) in (n > 0 ? n : 0) + (z & 0));

/// Write buf[0..n) atomically to path using tmp path (O_WRONLY|O_CREAT|O_TRUNC, 0644 + fsync + rename).
effect(mmap, fs_rw, write, fsync, rename, close) fn ga_pj_atomic_write(path:int, plen:int, tmp:int, buf:int, n:int) -> int =
  let o = ga_pj_cp(tmp, 0, path, plen) in
  let z0 = buf_set_byte(tmp, o, 46) + buf_set_byte(tmp, o + 1, 116) + buf_set_byte(tmp, o + 2, 109) + buf_set_byte(tmp, o + 3, 112) + buf_set_byte(tmp, o + 4, 0) in
  let fd = sys_openat(0 - 100, tmp + (z0 & 0), 131649, 420) in
  fd < 0 ? 1 : (
    let nw = n > 0 ? sys_write(fd, buf, n) : 0 in
    let fs = sys_fsync(fd) in
    let cl = sys_close(fd) in
    (nw == n && fs == 0 && cl == 0 && sys_rename(tmp, path) == 0) ? 0 : 1
  );

/// Ensure stub file at path exists (create empty if missing).
effect(mmap, fs_rw, close) fn ga_pj_ensure_stub(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131137, 420) in
  fd < 0 ? 1 : (let z = sys_close(fd) in z & 0);

/// Build "<base>/<suffix>\0" in dst and return length.
effect(mmap) fn ga_pj_join(dst:int, base:int, blen:int, suf:int, slen:int) -> int =
  let o = ga_pj_cp(dst, 0, base, blen) in
  let z = buf_set_byte(dst, o, 47) in
  let o2 = ga_pj_cp(dst, o + 1 + (z & 0), suf, slen) in
  ga_pj_nul(dst, o2);

/// Append constant filename by kind (0=symbols,1=roadmap,2=leases,3=atlas-deps,4=history,5=registry,6=deps,7=goal.txt) at dst[o..).
effect(mmap) fn ga_pj_join_k(dst:int, base:int, blen:int, kind:int) -> int =
  let o0 = ga_pj_cp(dst, 0, base, blen) in
  let zs = buf_set_byte(dst, o0, 47) in
  let o = o0 + 1 + (zs & 0) in
  let n =
    kind == 0 ? (let z = buf_set_u64(dst, o, 8751388474489992289) + buf_set_u64(dst, o + 8, 8319325484935504493) + buf_set_byte(dst, o + 16, 118) in 17 + (z & 0)) :
    kind == 1 ? (let z = buf_set_u64(dst, o, 8030531059134002273) + buf_set_u64(dst, o + 8, 8319325471865922657) + buf_set_byte(dst, o + 16, 118) in 17 + (z & 0)) :
    kind == 2 ? (let z = buf_set_u64(dst, o, 7308266268894458977) + buf_set_u64(dst, o + 8, 8535293461650568033) in 16 + (z & 0)) :
    kind == 3 ? (let z = buf_set_u64(dst, o, 7306014469080773729) + buf_set_byte(dst, o + 8, 112) + buf_set_byte(dst, o + 9, 115) + buf_set_byte(dst, o + 10, 46) + buf_set_byte(dst, o + 11, 116) + buf_set_byte(dst, o + 12, 115) + buf_set_byte(dst, o + 13, 118) in 14 + (z & 0)) :
    kind == 4 ? (let z = buf_set_u64(dst, o, 3348833620947331432) + buf_set_byte(dst, o + 8, 116) + buf_set_byte(dst, o + 9, 115) + buf_set_byte(dst, o + 10, 118) in 11 + (z & 0)) :
    kind == 5 ? (let z = buf_set_u64(dst, o, 8751185064972739954) + buf_set_byte(dst, o + 8, 46) + buf_set_byte(dst, o + 9, 116) + buf_set_byte(dst, o + 10, 115) + buf_set_byte(dst, o + 11, 118) in 12 + (z & 0)) :
    kind == 7 ? (let z = buf_set_u64(dst, o, 8392585648340561767) in 8 + (z & 0)) :
    (let z = buf_set_u64(dst, o, 8535293461651285348) in 8 + (z & 0)) in
  ga_pj_nul(dst, o + n);

/// Seed atlas-roadmap.tsv with canonical 10-col header and starter P0 North Star row only when empty.
effect(mmap, fs_ro, fs_rw, read, write, fsync, close) fn ga_pj_seed_roadmap(fp:int, idp:int, ilen:int, rbuf:int) -> int =
  ga_pj_rd_file(fp, rbuf, 1) > 0 ? 0 : (
    let fd = sys_openat(0 - 100, fp, 131649, 420) in
    fd < 0 ? 1 : (
      let w1 = sys_write(fd, "# id\tstatus\ttarget_path\tgate\ttitle\tmetric_target\tevidence_sha\tverify_ref\tdepends_on\towner_lock\n", 95) in
      let w2 = sys_write(fd, idp, ilen) in
      let w3 = sys_write(fd, "-P0-NORTH-STAR\tOPEN\tgoal.txt\tP0\tDefine project North Star and P0 milestones\tverified\t-\t-\t-\t-\n", 93) in
      let fs = sys_fsync(fd) in
      let cl = sys_close(fd) in
      ((w1 + w2 + w3 + fs + cl) & 0)
    )
  );

/// Seed goal.txt with the universal P0-first North Star contract only when empty.
effect(mmap, fs_ro, fs_rw, read, write, fsync, close) fn ga_pj_seed_goal(fp:int, rbuf:int) -> int =
  ga_pj_rd_file(fp, rbuf, 1) > 0 ? 0 : (
    let fd = sys_openat(0 - 100, fp, 131649, 420) in
    fd < 0 ? 1 : (
      let w = sys_write(fd, "# Universal Project North Star Contract\nRULE_1=Pick active P0 and blocker rows from atlas-roadmap.tsv first.\nRULE_2=Pause peripheral sprawl until active P0 rows are DONE.\nRULE_3=Enforce nargs<=6, iterate() nargs<=6, doc_cov=100%, debt=0, strict W^X zero-libc.\n", 260) in
      let fs = sys_fsync(fd) in
      let cl = sys_close(fd) in
      ((w + fs + cl) & 0)
    )
  );

/// Append "AGENTS.md" onto base[0..blen) into dst with NUL terminator.
effect(mmap) fn ga_pj_join_agents(dst:int, base:int, blen:int) -> int =
  let o0 = ga_pj_cp(dst, 0, base, blen) in
  let z0 = buf_set_byte(dst, o0, 47) in
  let o = o0 + 1 + (z0 & 0) in
  let b0 = buf_set_byte(dst, o + 0, 65) in
  let b1 = buf_set_byte(dst, o + 1, 71) in
  let b2 = buf_set_byte(dst, o + 2, 69) in
  let b3 = buf_set_byte(dst, o + 3, 78) in
  let b4 = buf_set_byte(dst, o + 4, 84) in
  let b5 = buf_set_byte(dst, o + 5, 83) in
  let b6 = buf_set_byte(dst, o + 6, 46) in
  let b7 = buf_set_byte(dst, o + 7, 109) in
  let b8 = buf_set_byte(dst, o + 8, 100) in
  ga_pj_nul(dst, o + 9 + ((((((((((0 + b0) + b1) + b2) + b3) + b4) + b5) + b6) + b7) + b8) & 0));

/// Append "CLAUDE.md" onto base[0..blen) into dst with NUL terminator.
effect(mmap) fn ga_pj_join_claude(dst:int, base:int, blen:int) -> int =
  let o0 = ga_pj_cp(dst, 0, base, blen) in
  let z0 = buf_set_byte(dst, o0, 47) in
  let o = o0 + 1 + (z0 & 0) in
  let b0 = buf_set_byte(dst, o + 0, 67) in
  let b1 = buf_set_byte(dst, o + 1, 76) in
  let b2 = buf_set_byte(dst, o + 2, 65) in
  let b3 = buf_set_byte(dst, o + 3, 85) in
  let b4 = buf_set_byte(dst, o + 4, 68) in
  let b5 = buf_set_byte(dst, o + 5, 69) in
  let b6 = buf_set_byte(dst, o + 6, 46) in
  let b7 = buf_set_byte(dst, o + 7, 109) in
  let b8 = buf_set_byte(dst, o + 8, 100) in
  ga_pj_nul(dst, o + 9 + ((((((((((0 + b0) + b1) + b2) + b3) + b4) + b5) + b6) + b7) + b8) & 0));

/// Append ".githooks" onto base[0..blen) into dst with NUL terminator.
effect(mmap) fn ga_pj_join_hooks(dst:int, base:int, blen:int) -> int =
  let o0 = ga_pj_cp(dst, 0, base, blen) in
  let z0 = buf_set_byte(dst, o0, 47) in
  let o = o0 + 1 + (z0 & 0) in
  let b0 = buf_set_byte(dst, o + 0, 46) in
  let b1 = buf_set_byte(dst, o + 1, 103) in
  let b2 = buf_set_byte(dst, o + 2, 105) in
  let b3 = buf_set_byte(dst, o + 3, 116) in
  let b4 = buf_set_byte(dst, o + 4, 104) in
  let b5 = buf_set_byte(dst, o + 5, 111) in
  let b6 = buf_set_byte(dst, o + 6, 111) in
  let b7 = buf_set_byte(dst, o + 7, 107) in
  let b8 = buf_set_byte(dst, o + 8, 115) in
  ga_pj_nul(dst, o + 9 + ((((((((((0 + b0) + b1) + b2) + b3) + b4) + b5) + b6) + b7) + b8) & 0));

/// Append ".githooks/pre-commit" onto base[0..blen) into dst with NUL terminator.
effect(mmap) fn ga_pj_join_precommit(dst:int, base:int, blen:int) -> int =
  let o0 = ga_pj_cp(dst, 0, base, blen) in
  let z0 = buf_set_byte(dst, o0, 47) in
  let o = o0 + 1 + (z0 & 0) in
  let b0 = buf_set_byte(dst, o + 0, 46) in
  let b1 = buf_set_byte(dst, o + 1, 103) in
  let b2 = buf_set_byte(dst, o + 2, 105) in
  let b3 = buf_set_byte(dst, o + 3, 116) in
  let b4 = buf_set_byte(dst, o + 4, 104) in
  let b5 = buf_set_byte(dst, o + 5, 111) in
  let b6 = buf_set_byte(dst, o + 6, 111) in
  let b7 = buf_set_byte(dst, o + 7, 107) in
  let b8 = buf_set_byte(dst, o + 8, 115) in
  let b9 = buf_set_byte(dst, o + 9, 47) in
  let b10 = buf_set_byte(dst, o + 10, 112) in
  let b11 = buf_set_byte(dst, o + 11, 114) in
  let b12 = buf_set_byte(dst, o + 12, 101) in
  let b13 = buf_set_byte(dst, o + 13, 45) in
  let b14 = buf_set_byte(dst, o + 14, 99) in
  let b15 = buf_set_byte(dst, o + 15, 111) in
  let b16 = buf_set_byte(dst, o + 16, 109) in
  let b17 = buf_set_byte(dst, o + 17, 109) in
  let b18 = buf_set_byte(dst, o + 18, 105) in
  let b19 = buf_set_byte(dst, o + 19, 116) in
  ga_pj_nul(dst, o + 20 + (((((((((((((((((((((0 + b0) + b1) + b2) + b3) + b4) + b5) + b6) + b7) + b8) + b9) + b10) + b11) + b12) + b13) + b14) + b15) + b16) + b17) + b18) + b19) & 0));

/// Seed universal AGENTS.md, CLAUDE.md, and .githooks/pre-commit into project dir dp[0..dl) when absent.
effect(mmap, fs_ro, fs_rw, read, write, fsync, close) fn ga_pj_seed_docs(dp:int, dl:int, fp:int, rbuf:int) -> int =
  let l1 = ga_pj_join_agents(fp, dp, dl) in
  let s1 = ga_pj_rd_file(fp + (l1 & 0), rbuf, 1) > 0 ? 0 : (let fd = sys_openat(0 - 100, fp + (l1 & 0), 131649, 420) in fd < 0 ? 1 : ((sys_write(fd, "# Project Agent Guidelines\n1. Read goal.txt and atlas-roadmap.tsv before making changes.\n2. Work on active P0 rows first; pause peripheral std/ sprawl until P0 is DONE.\n3. Keep functions <= 6 args, iterate() <= 6 args, doc_cov=100%, debt=0.\n4. Run gs-atlas check before committing; never use --no-verify.\n", 305) + sys_fsync(fd) + sys_close(fd)) & 0)) in
  let l2 = ga_pj_join_claude(fp + (s1 & 0), dp, dl) in
  let s2 = ga_pj_rd_file(fp + (l2 & 0), rbuf, 1) > 0 ? 0 : (let fd = sys_openat(0 - 100, fp + (l2 & 0), 131649, 420) in fd < 0 ? 1 : ((sys_write(fd, "# Project Assistant Contract\nFollow AGENTS.md, goal.txt, and atlas-roadmap.tsv as the single source of truth.\nPrioritize active P0 rows and keep commits verified with gs-atlas check.\n", 183) + sys_fsync(fd) + sys_close(fd)) & 0)) in
  let l3 = ga_pj_join_hooks(fp + (s2 & 0), dp, dl) in
  let mk = sys_mkdirat(0 - 100, fp + (l3 & 0), 493) in
  let l4 = ga_pj_join_precommit(fp + (mk & 0), dp, dl) in
  let s4 = ga_pj_rd_file(fp + (l4 & 0), rbuf, 1) > 0 ? 0 : (let fd = sys_openat(0 - 100, fp + (l4 & 0), 131649, 493) in fd < 0 ? 1 : ((sys_write(fd, "#!/bin/sh\nset -eu\nGA=\"${GS_ATLAS_BIN:-gs-atlas}\"\nif command -v \"$GA\" >/dev/null 2>&1 || [ -x \"$GA\" ]; then\n  \"$GA\" check\nfi\n", 124) + sys_fsync(fd) + sys_close(fd)) & 0)) in
  ((s1 + s2 + mk + s4) & 0);

/// Build "<root>/<id>\0" directory path and initialize isolated project stubs with universal North Star defaults.
effect(mmap, fs_ro, fs_rw, read, write, fsync, close) fn ga_pj_init_dir(mem:int, rlen:int, ilen:int) -> int =
  let rp = mem + 65536 in let idp = mem + 66048 in
  let dp = mem + 67072 in let fp = mem + 67584 in let rbuf = mem + 68096 in
  let z0 = sys_mkdirat(0 - 100, rp, 493) in
  let dl = ga_pj_join(dp, rp, rlen, idp, ilen) in
  let z1 = sys_mkdirat(0 - 100, dp, 493) in
  let l1 = ga_pj_join_k(fp, dp, dl, 0) in
  let e1 = ga_pj_ensure_stub(fp + (l1 & 0)) in
  let l2 = ga_pj_join_k(fp, dp, dl, 1) in
  let e2 = ga_pj_ensure_stub(fp + (l2 & 0)) in
  let sr = ga_pj_seed_roadmap(fp + (e2 & 0), idp, ilen, rbuf) in
  let l3 = ga_pj_join_k(fp, dp, dl, 2) in
  let e3 = ga_pj_ensure_stub(fp + (l3 & 0)) in
  let l4 = ga_pj_join_k(fp, dp, dl, 3) in
  let e4 = ga_pj_ensure_stub(fp + (l4 & 0)) in
  let l5 = ga_pj_join_k(fp, dp, dl, 4) in
  let e5 = ga_pj_ensure_stub(fp + (l5 & 0)) in
  let l6 = ga_pj_join_k(fp, dp, dl, 7) in
  let sg = ga_pj_seed_goal(fp + (l6 & 0), rbuf) in
  let sd = ga_pj_seed_docs(dp, dl, fp + (sg & 0), rbuf) in
  ((z0 + z1 + e1 + e2 + sr + e3 + e4 + e5 + sg + sd) & 0) + dl;

/// Match "critic" (6 bytes) or "--role=critic" (13 bytes) command token.
effect(mmap) fn ga_zf_is_critic(p:int) -> int =
  let is_c = (buf_byte(p, 0) == 99 && buf_byte(p, 1) == 114 && buf_byte(p, 2) == 105 &&
              buf_byte(p, 3) == 116 && buf_byte(p, 4) == 105 && buf_byte(p, 5) == 99 &&
              buf_byte(p, 6) == 0) ? 1 : 0 in
  let is_r = (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114 &&
              buf_byte(p, 3) == 111 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 101 &&
              buf_byte(p, 6) == 61 && buf_byte(p, 7) == 99 && buf_byte(p, 8) == 114 &&
              buf_byte(p, 9) == 105 && buf_byte(p, 10) == 116 && buf_byte(p, 11) == 105 &&
              buf_byte(p, 12) == 99 && buf_byte(p, 13) == 0) ? 1 : 0 in
  (is_c == 1 || is_r == 1) ? 1 : 0;

/// Match "zf-loop" (7 bytes) command token.
effect(mmap) fn ga_zf_is_loop(p:int) -> int =
  (buf_byte(p, 0) == 122 && buf_byte(p, 1) == 102 && buf_byte(p, 2) == 45 &&
   buf_byte(p, 3) == 108 && buf_byte(p, 4) == 111 && buf_byte(p, 5) == 111 &&
   buf_byte(p, 6) == 112 && buf_byte(p, 7) == 0) ? 1 : 0;

/// Match "zf-selftest" (11 bytes) command token.
effect(mmap) fn ga_zf_is_selftest(p:int) -> int =
  (buf_byte(p, 0) == 122 && buf_byte(p, 1) == 102 && buf_byte(p, 2) == 45 &&
   buf_byte(p, 3) == 115 && buf_byte(p, 4) == 101 && buf_byte(p, 5) == 108 &&
   buf_byte(p, 6) == 102 && buf_byte(p, 7) == 116 && buf_byte(p, 8) == 101 &&
   buf_byte(p, 9) == 115 && buf_byte(p, 10) == 116 && buf_byte(p, 11) == 0) ? 1 : 0;

/// Match "propose" (7 bytes) subcommand token.
effect(mmap) fn ga_zf_is_propose(p:int) -> int =
  (buf_byte(p, 0) == 112 && buf_byte(p, 1) == 114 && buf_byte(p, 2) == 111 &&
   buf_byte(p, 3) == 112 && buf_byte(p, 4) == 111 && buf_byte(p, 5) == 115 &&
   buf_byte(p, 6) == 101 && buf_byte(p, 7) == 0) ? 1 : 0;

/// Check bounded ASCII token (non-empty, < max_len, no CR/LF/TAB/NUL) for safe zero-friction output.
effect(mmap) fn ga_zf_tok_ok(p:int, max_len:int) -> int =
  let n = ga_lc_len(p, max_len) in
  (n <= 0 || n >= max_len) ? 0 : n;

/// Emit one deterministic critic proposal line (read-only contract; zero external writes).
effect(write) fn ga_zf_emit_critic(target_p:int, target_n:int, sum_p:int, sum_n:int) -> int =
  let w0 = sys_write(1, "CRITIC_PROPOSE role=critic mode=dry_run target=", 47) in
  let w1 = sys_write(1, target_p, target_n) in
  let w2 = sys_write(1, " summary=", 9) in
  let w3 = sys_write(1, sum_p, sum_n) in
  let w4 = sys_write(1, " status=PROPOSED\n", 17) in
  0 + ((w0 + w1 + w2 + w3 + w4) & 0);

/// CLI: gs-atlas critic propose <target> <summary> (or --role=critic propose <target> <summary>).
effect(mmap, write) fn ga_do_critic(ac:int, mem:int) -> int =
  ac != 5 ? (let w = sys_write(2, "Usage: gs-atlas critic propose <target> <summary>\n", 50) in 2 + (w & 0)) : (
    let sub = cli_argv_ptr(2) in
    ga_zf_is_propose(sub) == 0 ? (let w = sys_write(2, "ERR critic_subcmd\n", 18) in 2 + (w & 0)) : (
      let tp = cli_argv_ptr(3) in let tn = ga_zf_tok_ok(tp, 128) in
      let sp = cli_argv_ptr(4) in let sn = ga_zf_tok_ok(sp, 192) in
      (tn == 0 || sn == 0) ? (let w = sys_write(2, "ERR bad_arg\n", 12) in 2 + (w & 0)) :
        ga_zf_emit_critic(tp + (mem & 0), tn, sp, sn)
    )
  );

/// Emit structured executor lifecycle dry-run contract (CLAIM -> RENEW -> SUBMIT).
effect(mmap, write) fn ga_zf_emit_loop(hp:int, hn:int, tp:int, tn:int, ep:int, en:int) -> int =
  let w0 = sys_write(1, "ZF_LOOP mode=dry_run holder=", 28) + sys_write(1, hp, hn) in
  let w1 = sys_write(1, " task=", 6) + sys_write(1, tp, tn) in
  let w2 = sys_write(1, " epoch=", 7) + sys_write(1, ep, en) in
  let w3 = sys_write(1, " ttl_s=90 steps=CLAIM,RENEW,SUBMIT status=OK\n", 45) in
  0 + ((w0 + w1 + w2 + w3) & 0);

/// CLI: gs-atlas zf-loop <holder_id> <task_id> <epoch> [ttl_s] (bounded dry-run executor contract).
effect(mmap, write) fn ga_do_zf_loop(ac:int, mem:int) -> int =
  (ac != 5 && ac != 6) ? (let w = sys_write(2, "Usage: gs-atlas zf-loop <holder_id> <task_id> <epoch> [ttl_s]\n", 62) in 2 + (w & 0)) : (
    let hp = cli_argv_ptr(2) in let hn = ga_zf_tok_ok(hp, 128) in
    let tp = cli_argv_ptr(3) in let tn = ga_zf_tok_ok(tp, 128) in
    let ep = cli_argv_ptr(4) in let en = ga_zf_tok_ok(ep, 64) in
    let ok_ttl = ac == 6 ? (ga_zf_tok_ok(cli_argv_ptr(5), 32) > 0 ? 1 : 0) : 1 in
    (hn == 0 || tn == 0 || en == 0 || ok_ttl == 0) ? (let w = sys_write(2, "ERR bad_arg\n", 12) in 2 + (w & 0)) :
      ga_zf_emit_loop(hp + (mem & 0), hn, tp, tn, ep, en)
  );

/// Deterministic selftest for zero-friction critic propose and executor lifecycle contract (zero writes).
effect(mmap, write) fn ga_do_zf_selftest(mem:int) -> int =
  let b = mem + 3584 in
  let u0 = buf_set_u64(b, 0, 109304575783523) in
  let c1 = ga_zf_is_critic(b + (u0 & 0)) in
  let u1 = buf_set_u64(b, 0, 28555895112692336) in
  let c2 = ga_zf_is_propose(b + (u1 & 0)) in
  let c_bad = ga_zf_is_propose(b + 32) in
  let u2 = buf_set_u64(b, 64, 31647721738561146) in
  let l1 = ga_zf_is_loop(b + 64 + (u2 & 0)) in
  let t_ok = ga_zf_tok_ok(b, 128) > 0 ? 1 : 0 in
  let t_bad = ga_zf_tok_ok(b + 32, 128) == 0 ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c_bad == 0 && l1 == 1 && t_ok == 1 && t_bad == 1) ? 1 : 0 in
  let w = ok == 1 ?
    sys_write(1, "ZF_SELFTEST=PASS critic=2/2 loop=3/3\n", 37) :
    (let _edc_m93 = "ZF_SELFTEST=FAIL\n" in sys_write(2, _edc_m93, 17)) in
  (ok == 1 ? 0 : 1) + (w & 0);

/// Execute "gs-atlas project [--root dir] init <id>".
effect(mmap, fs_ro, fs_rw, read, write, fsync, close) fn ga_pj_cmd_init(mem:int, rlen:int, ip:int) -> int =
  let ilen = ga_pj_len(ip, 128) in
  ga_pj_valid_id(ip, ilen) == 0 ?
    (let w = sys_write(2, "ERR PROJECT_BAD_ID\n", 19) in 2 + (w & 0)) :
  let idp = mem + 66048 in
  let zc = ga_pj_nul(idp, ga_pj_cp(idp, 0, ip, ilen)) in
  let dl = ga_pj_init_dir(mem + (zc & 0), rlen, ilen) in
  let w = sys_write(1, "PROJECT_INIT=OK id=", 19) + sys_write(1, idp, ilen) +
          sys_write(1, " dir=", 5) + sys_write(1, mem + 67072, dl) + sys_write(1, "\n", 1) in
  w & 0;

/// Find index of newline or return limit n.
effect(mmap) fn ga_pj_nl_step(pos:int, i:int, buf:int, off:int) -> int =
  pos >= 0 ? pos : ((buf_byte(buf, off + i) & 255) == 10 ? (off + i) : (0 - 1));

/// Find newline in buf[off..n) or return n.
effect(mmap) fn ga_pj_find_nl(buf:int, off:int, n:int) -> int =
  off >= n ? n : (let r = iterate(ga_pj_nl_step, n - off, 0 - 1, buf, off) in r >= 0 ? r : n);

/// Find tab byte in buf[off..end) or return -1.
effect(mmap) fn ga_pj_tab_step(pos:int, i:int, buf:int, off:int) -> int =
  pos >= 0 ? pos : ((buf_byte(buf, off + i) & 255) == 9 ? (off + i) : (0 - 1));

/// Find tab separator in buf[off..end) or return -1.
effect(mmap) fn ga_pj_find_tab(buf:int, off:int, end:int) -> int =
  off >= end ? (0 - 1) : iterate(ga_pj_tab_step, end - off, 0 - 1, buf, off);

/// Fold step copying all registry lines whose key != idp into wbuf.
/// State st at mem+199168: +0 off, +8 rlen, +16 woff, +24 rbuf, +32 wbuf, +40 idp, +48 ilen.
effect(mmap) fn ga_pj_reg_filter_step(st:int, i:int) -> int =
  let off = buf_u64(st, 0) in let n = buf_u64(st, 8) in
  off >= n ? st : (
    let rbuf = buf_u64(st, 24) in let wbuf = buf_u64(st, 32) in
    let nl = ga_pj_find_nl(rbuf, off, n) in
    let tab = ga_pj_find_tab(rbuf, off, nl) in
    let klen = tab > off ? (tab - off) : 0 in
    let same = (klen > 0 && ga_pj_eq(rbuf + off, klen, buf_u64(st, 40), buf_u64(st, 48)) == 1) ? 1 : 0 in
    let woff = buf_u64(st, 16) in
    let nw = (same == 0 && nl > off) ?
      (let o1 = ga_pj_cp(wbuf, woff, rbuf + off, nl - off) in
       let z = buf_set_byte(wbuf, o1, 10) in o1 + 1 + (z & 0)) : woff in
    let u0 = buf_set_u64(st, 0, nl + 1) in
    let u1 = buf_set_u64(st, 16, nw) in
    st + ((u0 + u1 + i) & 0)
  );

/// Execute "gs-atlas project [--root dir] register <id> <repo_path>".
effect(mmap, fs_ro, fs_rw, read, write, fsync, rename, close) fn ga_pj_cmd_register(mem:int, rlen:int, ip:int, ppath:int) -> int =
  let ilen = ga_pj_len(ip, 128) in let plen = ga_pj_len(ppath, 512) in
  ga_pj_valid_id(ip, ilen) == 0 ?
    (let w = sys_write(2, "ERR PROJECT_BAD_ID\n", 19) in 2 + (w & 0)) :
  ga_pj_valid_path(ppath, plen) == 0 ?
    (let w = sys_write(2, "ERR PROJECT_BAD_PATH\n", 21) in 2 + (w & 0)) :
  let idp = mem + 66048 in
  let zc = ga_pj_nul(idp, ga_pj_cp(idp, 0, ip, ilen)) in
  let dl = ga_pj_init_dir(mem + (zc & 0), rlen, ilen) in
  let regp = mem + 67072 in let tmpp = mem + 67584 in
  let reglen = ga_pj_join_k(regp, mem + 65536, rlen, 5) in
  let rbuf = mem + 68096 in let wbuf = mem + 133632 in
  let rn = ga_pj_rd_file(regp, rbuf, 65000) in
  let st = mem + 199168 in
  let u0 = buf_set_u64(st, 0, 0) + buf_set_u64(st, 8, rn) + buf_set_u64(st, 16, 0) +
           buf_set_u64(st, 24, rbuf) + buf_set_u64(st, 32, wbuf) +
           buf_set_u64(st, 40, idp) + buf_set_u64(st, 48, ilen) in
  let st2 = rn > 0 ? iterate(ga_pj_reg_filter_step, 512, st + (u0 & 0)) : st in
  let woff = buf_u64(st2, 16) in
  let o1 = ga_pj_cp(wbuf, woff, idp, ilen) in
  let z1 = buf_set_byte(wbuf, o1, 9) in
  let o2 = ga_pj_cp(wbuf, o1 + 1 + (z1 & 0), ppath, plen) in
  let z2 = buf_set_byte(wbuf, o2, 10) in
  let wr = ga_pj_atomic_write(regp, reglen, tmpp, wbuf, o2 + 1 + (z2 & 0)) in
  wr != 0 ? (let w = sys_write(2, "ERR PROJECT_IO\n", 15) in 1 + (w & 0)) :
  (let w = sys_write(1, "PROJECT_REGISTER=OK id=", 23) + sys_write(1, idp, ilen) +
           sys_write(1, " path=", 6) + sys_write(1, ppath, plen) + sys_write(1, "\n", 1) + (dl & 0) in w & 0);

/// Execute "gs-atlas project [--root dir] list".
effect(mmap, fs_ro, read, write, close) fn ga_pj_cmd_list(mem:int, rlen:int) -> int =
  let regp = mem + 67072 in let rbuf = mem + 68096 in
  let z = ga_pj_join_k(regp, mem + 65536, rlen, 5) in
  let rn = ga_pj_rd_file(regp + (z & 0), rbuf, 65000) in
  rn <= 0 ? 0 : (let w = sys_write(1, rbuf, rn) in (w == rn ? 0 : 1));

/// Check whether node slice (np, nl) already exists in table base (64B slots, count cnt).
effect(mmap) fn ga_pj_has_node_step(found:int, i:int, base:int, np:int, nl:int) -> int =
  found == 1 ? 1 : (
    let slot = base + (i * 64) in
    let sl = ga_pj_len(slot, 64) in
    ga_pj_eq(slot, sl, np, nl)
  );

/// Return 1 if node (np, nl) is present in node table base[0..cnt).
effect(mmap) fn ga_pj_has_node(base:int, cnt:int, np:int, nl:int) -> int =
  cnt <= 0 ? 0 : iterate(ga_pj_has_node_step, cnt, 0, base, np, nl);

/// Append node (np, nl) into table base[cnt] and return cnt + 1 (if not full).
effect(mmap) fn ga_pj_add_node(base:int, cnt:int, np:int, nl:int) -> int =
  cnt >= 256 ? cnt : (
    let slot = base + (cnt * 64) in
    let z = ga_pj_nul(slot, ga_pj_cp(slot, 0, np, nl)) in
    cnt + 1 + (z & 0)
  );

/// Scan one edge line in rbuf starting at st[0] and enqueue dst if src matches cur node.
/// st at mem+199168: +0 off, +8 rn, +16 rbuf, +24 qbase, +32 qcnt, +40 cur_ptr, +48 cur_len.
effect(mmap) fn ga_pj_scan_edge_step(st:int, i:int) -> int =
  let off = buf_u64(st, 0) in let rn = buf_u64(st, 8) in
  off >= rn ? st : (
    let rbuf = buf_u64(st, 16) in
    let nl = ga_pj_find_nl(rbuf, off, rn) in
    let tab = ga_pj_find_tab(rbuf, off, nl) in
    let slen = tab > off ? (tab - off) : 0 in
    let dlen = (tab > off && nl > tab + 1) ? (nl - tab - 1) : 0 in
    let qbase = buf_u64(st, 24) in let qcnt = buf_u64(st, 32) in
    let hit = (slen > 0 && dlen > 0 &&
               ga_pj_eq(rbuf + off, slen, buf_u64(st, 40), buf_u64(st, 48)) == 1 &&
               ga_pj_has_node(qbase, qcnt, rbuf + tab + 1, dlen) == 0) ? 1 : 0 in
    let ncnt = hit == 1 ? ga_pj_add_node(qbase, qcnt, rbuf + tab + 1, dlen) : qcnt in
    let u0 = buf_set_u64(st, 0, nl + 1) in
    let u1 = buf_set_u64(st, 32, ncnt) in
    st + ((u0 + u1 + i) & 0)
  );

/// BFS step expanding queue node idx over edges in rbuf.
/// st at mem+199168: +0..+48 scan state, +56 qidx.
effect(mmap) fn ga_pj_bfs_step(st:int, i:int) -> int =
  let qidx = buf_u64(st, 56) in let qcnt = buf_u64(st, 32) in
  qidx >= qcnt ? st : (
    let qbase = buf_u64(st, 24) in
    let cur = qbase + (qidx * 64) in
    let clen = ga_pj_len(cur, 64) in
    let u0 = buf_set_u64(st, 0, 0) + buf_set_u64(st, 40, cur) + buf_set_u64(st, 48, clen) in
    let st2 = iterate(ga_pj_scan_edge_step, 512, st + (u0 & 0)) in
    let u1 = buf_set_u64(st2, 56, qidx + 1) in
    st2 + ((u1 + i) & 0)
  );

/// Populate BFS queue starting at (sp, sl) over edge file buffer rbuf[0..rn) and return qcnt.
effect(mmap) fn ga_pj_bfs_run(mem:int, rn:int, sp:int, sl:int) -> int =
  let qbase = mem + 200192 in let st = mem + 199168 in
  let c0 = ga_pj_add_node(qbase, 0, sp, sl) in
  let u = buf_set_u64(st, 0, 0) + buf_set_u64(st, 8, rn) + buf_set_u64(st, 16, mem + 68096) +
          buf_set_u64(st, 24, qbase) + buf_set_u64(st, 32, c0) + buf_set_u64(st, 56, 0) in
  let st2 = rn > 0 ? iterate(ga_pj_bfs_step, 256, st + (u & 0)) : st in
  buf_u64(st2, 32);

/// Check whether exact edge "<fp>\t<tp>" already exists in rbuf[0..rn).
effect(mmap) fn ga_pj_edge_has_step(st:int, i:int) -> int =
  let off = buf_u64(st, 0) in let rn = buf_u64(st, 8) in
  (off >= rn || buf_u64(st, 16) == 1) ? st : (
    let rbuf = buf_u64(st, 24) in
    let nl = ga_pj_find_nl(rbuf, off, rn) in
    let tab = ga_pj_find_tab(rbuf, off, nl) in
    let slen = tab > off ? (tab - off) : 0 in
    let dlen = (tab > off && nl > tab + 1) ? (nl - tab - 1) : 0 in
    let hit = (slen > 0 && dlen > 0 &&
               ga_pj_eq(rbuf + off, slen, buf_u64(st, 32), buf_u64(st, 40)) == 1 &&
               ga_pj_eq(rbuf + tab + 1, dlen, buf_u64(st, 48), buf_u64(st, 56)) == 1) ? 1 : 0 in
    let u = buf_set_u64(st, 0, nl + 1) + buf_set_u64(st, 16, hit) in
    st + ((u + i) & 0)
  );

/// Execute "gs-atlas project [--root dir] dep <from_id> <to_id>".
effect(mmap, fs_ro, fs_rw, read, write, fsync, rename, close) fn ga_pj_cmd_dep(mem:int, rlen:int, fp:int, tp:int) -> int =
  let fl = ga_pj_len(fp, 128) in let tl = ga_pj_len(tp, 128) in
  (ga_pj_valid_id(fp, fl) == 0 || ga_pj_valid_id(tp, tl) == 0) ?
    (let w = sys_write(2, "ERR PROJECT_BAD_ID\n", 19) in 2 + (w & 0)) :
  ga_pj_eq(fp, fl, tp, tl) == 1 ?
    (let w = sys_write(2, "ERR PROJECT_CYCLE\n", 18) in 3 + (w & 0)) :
  let depp = mem + 67072 in let tmpp = mem + 67584 in
  let dplen = ga_pj_join_k(depp, mem + 65536, rlen, 6) in
  let rbuf = mem + 68096 in
  let rn = ga_pj_rd_file(depp, rbuf, 65000) in
  let qcnt = ga_pj_bfs_run(mem, rn, tp, tl) in
  ga_pj_has_node(mem + 200192, qcnt, fp, fl) == 1 ?
    (let w = sys_write(2, "ERR PROJECT_CYCLE\n", 18) in 3 + (w & 0)) :
  let st = mem + 199168 in
  let u = buf_set_u64(st, 0, 0) + buf_set_u64(st, 8, rn) + buf_set_u64(st, 16, 0) +
          buf_set_u64(st, 24, rbuf) + buf_set_u64(st, 32, fp) + buf_set_u64(st, 40, fl) +
          buf_set_u64(st, 48, tp) + buf_set_u64(st, 56, tl) in
  let st2 = rn > 0 ? iterate(ga_pj_edge_has_step, 512, st + (u & 0)) : st in
  let dup = buf_u64(st2, 16) in
  let wr = dup == 1 ? 0 : (
    let o1 = ga_pj_cp(rbuf, rn, fp, fl) in
    let z1 = buf_set_byte(rbuf, o1, 9) in
    let o2 = ga_pj_cp(rbuf, o1 + 1 + (z1 & 0), tp, tl) in
    let z2 = buf_set_byte(rbuf, o2, 10) in
    ga_pj_atomic_write(depp, dplen, tmpp, rbuf, o2 + 1 + (z2 & 0))
  ) in
  wr != 0 ? (let w = sys_write(2, "ERR PROJECT_IO\n", 15) in 1 + (w & 0)) :
  (let w = sys_write(1, "PROJECT_DEP=OK from=", 20) + sys_write(1, fp, fl) +
           sys_write(1, " to=", 4) + sys_write(1, tp, tl) + sys_write(1, "\n", 1) in w & 0);

/// Print resolved dependency node i (skipping index 0 which is the root project itself).
effect(mmap, write) fn ga_pj_emit_res_step(acc:int, i:int, qbase:int) -> int =
  let cur = qbase + ((i + 1) * 64) in
  let clen = ga_pj_len(cur, 64) in
  let w = sys_write(1, cur, clen) + sys_write(1, "\n", 1) in
  acc + (w & 0);

/// Execute "gs-atlas project [--root dir] resolve <id>".
effect(mmap, fs_ro, read, write, close) fn ga_pj_cmd_resolve(mem:int, rlen:int, ip:int) -> int =
  let ilen = ga_pj_len(ip, 128) in
  ga_pj_valid_id(ip, ilen) == 0 ?
    (let w = sys_write(2, "ERR PROJECT_BAD_ID\n", 19) in 2 + (w & 0)) :
  let depp = mem + 67072 in let rbuf = mem + 68096 in
  let z = ga_pj_join_k(depp, mem + 65536, rlen, 6) in
  let rn = ga_pj_rd_file(depp + (z & 0), rbuf, 65000) in
  let qcnt = ga_pj_bfs_run(mem, rn, ip, ilen) in
  qcnt <= 1 ? 0 : iterate(ga_pj_emit_res_step, qcnt - 1, 0, mem + 200192);

/// CLI: gs-atlas project [--root <dir>] {init|register|list|dep|resolve} ...
effect(mmap, fs_ro, fs_rw, read, write, fsync, rename, close) fn ga_do_project(ac:int, mem:int) -> int =
  ac < 3 ? (let w = sys_write(2, "Usage: gs-atlas project [--root <dir>] {init <id>|register <id> <path>|list|dep <from> <to>|resolve <id>}\n", 106) in 2 + (w & 0)) :
  let has_root = ga_pj_is_root_flag(cli_argv_ptr(2)) in
  let sidx = has_root == 1 ? 4 : 2 in
  (has_root == 1 && ac < 5) ? (let w = sys_write(2, "ERR PROJECT_BAD_ROOT\n", 21) in 2 + (w & 0)) :
  let rp = mem + 65536 in
  let rlen = has_root == 1 ? (
    let arp = cli_argv_ptr(3) in let al = ga_pj_len(arp, 512) in
    ga_pj_valid_path(arp, al) == 0 ? (0 - 1) :
    ga_pj_nul(rp, ga_pj_cp(rp, 0, arp, al))
  ) : ga_pj_def_root(rp) in
  rlen <= 0 ? (let w = sys_write(2, "ERR PROJECT_BAD_ROOT\n", 21) in 2 + (w & 0)) :
  let sub = ga_pj_sub_id(cli_argv_ptr(sidx)) in
  sub == 1 ? (ac != sidx + 2 ? 2 : ga_pj_cmd_init(mem, rlen, cli_argv_ptr(sidx + 1))) :
  sub == 2 ? (ac != sidx + 3 ? 2 : ga_pj_cmd_register(mem, rlen, cli_argv_ptr(sidx + 1), cli_argv_ptr(sidx + 2))) :
  sub == 3 ? (ac != sidx + 1 ? 2 : ga_pj_cmd_list(mem, rlen)) :
  sub == 4 ? (ac != sidx + 3 ? 2 : ga_pj_cmd_dep(mem, rlen, cli_argv_ptr(sidx + 1), cli_argv_ptr(sidx + 2))) :
  sub == 5 ? (ac != sidx + 2 ? 2 : ga_pj_cmd_resolve(mem, rlen, cli_argv_ptr(sidx + 1))) :
  (let w = sys_write(2, "Usage: gs-atlas project [--root <dir>] {init <id>|register <id> <path>|list|dep <from> <to>|resolve <id>}\n", 106) in 2 + (w & 0));

/// CLI entry point for gs-atlas.
effect(mmap, fs_ro, fs_rw, net_tcp, fstat, read, write, close, clock_gettime, fsync, rename, unlinkat, proc, exit_group) fn main() -> int =
  let ac = cli_argc() in
  let cmd = ga_cmd_id(ac) in
  let arena_sz = cmd == 31 ? 268435456 :
                 (cmd <= 3 || cmd == 7 || cmd >= 20) ? 1048576 :
                 cmd == 4 ? 67125248 :
                 (cmd == 5 || cmd == 13 || cmd == 16) ? 268435456 : 268435456 in
  let mem = sys_mmap_rw(arena_sz) in let buf = mem + 4096 in
  let p = mem + 2048 in
  let rc =
    cmd == 0 ? ga_cat_fd(sys_openat(0 - 100, ga_path_kind(p, 0), 131072, 0), buf, 65535) :
    cmd == 1 ? ga_cat_fd(sys_openat(0 - 100, ga_path_kind(p, 1), 131072, 0), buf, 65535) :
    cmd == 2 ? ga_cat_fd(sys_openat(0 - 100, ga_path_kind(p, 2), 131072, 0), buf, 65535) :
    cmd == 3 ? ga_cat_fd(sys_openat(0 - 100, ga_path_kind(p, 3), 131072, 0), buf, 65535) :
    cmd == 4 ? ga_do_find(ac, mem, buf) :
    cmd == 5 ? ga_do_check(mem, buf) :
    cmd == 6 ? ga_do_sync_mode(mem, 0) :
    cmd == 7 ? ga_cat_fd(sys_openat(0 - 100, ga_path_kind(p, 6), 131072, 0), buf, 524000) :
    cmd == 8 ? (let ua = ga_parse_gc_args(ac, mem) in ga_do_sync_mode(mem + (ua & 0), 1)) :
    cmd == 9 ? ga_check_orphan_guard(ac, mem) :
    cmd == 10 ? ga_roadmap_convergence_guard(ac, mem) :
    cmd == 11 ? ga_exec_hash(ac, mem) :
    cmd == 12 ? ga_do_callers(ac, mem) :
    cmd == 13 ? ga_do_impact(ac, mem) :
    cmd == 14 ? ga_do_contract(ac, mem) :
    cmd == 15 ? ga_do_edit_target(ac, mem) :
    cmd == 16 ? ga_do_query(ac, mem) :
    cmd == 17 ? ga_do_next(ac, mem) :
    cmd == 18 ? ga_do_lifecycle_check(ac, mem) :
    cmd == 19 ? ga_do_lifecycle_selftest(mem) :
    cmd == 20 ? ga_do_claim(ac, mem) :
    cmd == 21 ? ga_do_resume(ac, mem) :
    cmd == 22 ? ga_do_confirm(ac, mem) :
    cmd == 23 ? ga_do_leases(ac, mem) :
    cmd == 24 ? ga_do_accept(ac, mem) :
    cmd == 25 ? ga_do_accept_status(ac, mem) :
    cmd == 26 ? ga_do_renew(ac, mem) :
    cmd == 27 ? ga_do_project(ac, mem) :
    cmd == 28 ? ga_do_critic(ac, mem) :
    cmd == 29 ? ga_do_zf_loop(ac, mem) :
    cmd == 30 ? ga_do_zf_selftest(mem) :
    cmd == 31 ? ga_check_orphans_batch(ac, mem) :
    (let w = sys_write(2, "Usage: gs-atlas {", 17) + ga_write_cmd_surface(2) + (let _edc_f97 = "}\n" in sys_write(2, _edc_f97, 2)) in 2 + (w & 0)) in
  sys_exit(rc);
