// tools/gs-atlas/gs_atlas.gs
// Pure-GS zero-libc Living Atlas CLI (Single Source of Truth for docs, roadmap & symbols).
// Usage:
//   gs-atlas boot             (compact Agent Boot Capsule)
//   gs-atlas roadmap          (live code-bound roadmap)
//   gs-atlas debt             (live computed tech debt)
//   gs-atlas summary          (machine-readable snapshot)
//   gs-atlas find <substr>    (live search over evolution/atlas-symbols.tsv)
//   gs-atlas check            (fail-closed verifier: all atlas files + roadmap target paths exist)

effect(mmap) fn ga_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn ga_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

effect(mmap) fn ga_put64(b:int, o:int, v:int) -> int =
  let a = ga_sb(b, o, v & 255) + ga_sb(b, o + 1, (v >> 8) & 255) + ga_sb(b, o + 2, (v >> 16) & 255) + ga_sb(b, o + 3, (v >> 24) & 255) in
  let c = ga_sb(b, o + 4, (v >> 32) & 255) + ga_sb(b, o + 5, (v >> 40) & 255) + ga_sb(b, o + 6, (v >> 48) & 255) + ga_sb(b, o + 7, (v >> 56) & 255) in
  (a + c) & 0;

effect(mmap) fn ga_get64(b:int, o:int) -> int =
  ga_ub(b, o) | (ga_ub(b, o + 1) << 8) | (ga_ub(b, o + 2) << 16) | (ga_ub(b, o + 3) << 24) |
  (ga_ub(b, o + 4) << 32) | (ga_ub(b, o + 5) << 40) | (ga_ub(b, o + 6) << 48) | (ga_ub(b, o + 7) << 56);

// Path writers ("evolution/atlas-*.tsv|txt\0")
effect(mmap) fn ga_path_prefix(p:int) -> int =
  // "evolution/atlas-" (16 bytes)
  let a = ga_sb(p, 0, 101) + ga_sb(p, 1, 118) + ga_sb(p, 2, 111) + ga_sb(p, 3, 108) in
  let b = ga_sb(p, 4, 117) + ga_sb(p, 5, 116) + ga_sb(p, 6, 105) + ga_sb(p, 7, 111) in
  let c = ga_sb(p, 8, 110) + ga_sb(p, 9, 47) + ga_sb(p, 10, 97) + ga_sb(p, 11, 116) in
  let d = ga_sb(p, 12, 108) + ga_sb(p, 13, 97) + ga_sb(p, 14, 115) + ga_sb(p, 15, 45) in
  (a + b + c + d) & 0;

effect(mmap) fn ga_path_boot(p:int) -> int =
  let u = ga_path_prefix(p) in
  let a = ga_sb(p, 16, 98) + ga_sb(p, 17, 111) + ga_sb(p, 18, 111) + ga_sb(p, 19, 116) in
  let b = ga_sb(p, 20, 46) + ga_sb(p, 21, 116) + ga_sb(p, 22, 120) + ga_sb(p, 23, 116) + ga_sb(p, 24, 0) in
  (u + a + b) & 0;

effect(mmap) fn ga_path_roadmap(p:int) -> int =
  let u = ga_path_prefix(p) in
  let a = ga_sb(p, 16, 114) + ga_sb(p, 17, 111) + ga_sb(p, 18, 97) + ga_sb(p, 19, 100) in
  let b = ga_sb(p, 20, 109) + ga_sb(p, 21, 97) + ga_sb(p, 22, 112) + ga_sb(p, 23, 46) in
  let c = ga_sb(p, 24, 116) + ga_sb(p, 25, 115) + ga_sb(p, 26, 118) + ga_sb(p, 27, 0) in
  (u + a + b + c) & 0;

effect(mmap) fn ga_path_debt(p:int) -> int =
  let u = ga_path_prefix(p) in
  let a = ga_sb(p, 16, 100) + ga_sb(p, 17, 101) + ga_sb(p, 18, 98) + ga_sb(p, 19, 116) in
  let b = ga_sb(p, 20, 46) + ga_sb(p, 21, 116) + ga_sb(p, 22, 115) + ga_sb(p, 23, 118) + ga_sb(p, 24, 0) in
  (u + a + b) & 0;

effect(mmap) fn ga_path_summary(p:int) -> int =
  let u = ga_path_prefix(p) in
  let a = ga_sb(p, 16, 115) + ga_sb(p, 17, 117) + ga_sb(p, 18, 109) + ga_sb(p, 19, 109) in
  let b = ga_sb(p, 20, 97) + ga_sb(p, 21, 114) + ga_sb(p, 22, 121) + ga_sb(p, 23, 46) in
  let c = ga_sb(p, 24, 116) + ga_sb(p, 25, 115) + ga_sb(p, 26, 118) + ga_sb(p, 27, 0) in
  (u + a + b + c) & 0;

effect(mmap) fn ga_path_symbols(p:int) -> int =
  let u = ga_path_prefix(p) in
  let a = ga_sb(p, 16, 115) + ga_sb(p, 17, 121) + ga_sb(p, 18, 109) + ga_sb(p, 19, 98) in
  let b = ga_sb(p, 20, 111) + ga_sb(p, 21, 108) + ga_sb(p, 22, 115) + ga_sb(p, 23, 46) in
  let c = ga_sb(p, 24, 116) + ga_sb(p, 25, 115) + ga_sb(p, 26, 118) + ga_sb(p, 27, 0) in
  (u + a + b + c) & 0;

effect(mmap, fs_ro, fs_rw) fn ga_cat_path(p:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, p, 0, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, cap) in
    let cl = sys_close(fd) in
    n <= 0 ? (1 + (cl & 0)) : (
      let w = sys_write(1, buf, n) in
      w < 0 ? 1 : 0
    )
  );

// Subcommand dispatch: 0=boot, 1=roadmap, 2=debt, 3=summary, 4=find, 5=check, 9=unknown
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
    (c0 == 99 && c1 == 104) ? 5 : 9
  );

// State for check_roadmap_refs:
//   st+0  = data_len
//   st+8  = col (0-based tab column)
//   st+16 = tlen (length of col 2 target_path)
//   st+24 = is_comment (1 if line starts with '#')
//   st+32 = dangling_count
//   st+40 = line_start (1 at start of line)
//   st+48 = tbuf_ptr (256B scratch for null-terminated target_path)
//   st+56 = row_count
effect(mmap, fs_ro, fs_rw) fn ga_check_step(st:int, i:int, buf:int) -> int =
  let c = ga_ub(buf, i) in
  let lstart = ga_get64(st, 40) in
  let is_c = lstart == 1 ? ((c == 35 || c == 10) ? 1 : 0) : ga_get64(st, 24) in
  let col = lstart == 1 ? 0 : ga_get64(st, 8) in
  let tlen = lstart == 1 ? 0 : ga_get64(st, 16) in
  let tbuf = ga_get64(st, 48) in
  let dangling = ga_get64(st, 32) in
  let rows = ga_get64(st, 56) in
  // Capture col 2 bytes into tbuf
  let u_cap = (is_c == 0 && col == 2 && c != 9 && c != 10 && tlen < 240) ? ga_sb(tbuf, tlen, c) : 0 in
  let ntlen = (is_c == 0 && col == 2 && c != 9 && c != 10 && tlen < 240) ? (tlen + 1) : tlen in
  // Verify target_path on tab after col 2 or newline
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
  let u0 = ga_put64(st, 8, nl == 1 ? 0 : (c == 9 ? (col + 1) : col)) in
  let u1 = ga_put64(st, 16, nl == 1 ? 0 : ntlen) in
  let u2 = ga_put64(st, 24, is_c) in
  let u3 = ga_put64(st, 32, dangling + bad) in
  let u4 = ga_put64(st, 40, nl) in
  let u5 = ga_put64(st, 56, rows + ((lstart == 1 && is_c == 0) ? 1 : 0)) in
  st + ((u_cap + u_nul + u_cl + u_err + u0 + u1 + u2 + u3 + u4 + u5) & 0);

effect(mmap, fs_ro, fs_rw) fn ga_check_exists(p:int) -> int =
  let fd = sys_openat(0 - 100, p, 0, 0) in
  fd < 0 ? 1 : (let cl = sys_close(fd) in (cl & 0));

effect(mmap, fs_ro, fs_rw) fn ga_do_check(mem:int, p:int, buf:int) -> int =
  let e0 = ga_check_exists(p + ((ga_path_boot(p)) & 0)) in
  let e1 = ga_check_exists(p + ((ga_path_debt(p)) & 0)) in
  let e2 = ga_check_exists(p + ((ga_path_summary(p)) & 0)) in
  let e3 = ga_check_exists(p + ((ga_path_symbols(p)) & 0)) in
  let u_rm = ga_path_roadmap(p) in
  let fd = sys_openat(0 - 100, p + (u_rm & 0), 0, 0) in
  fd < 0 ? (let w = sys_write(2, "E_ATLAS_MISSING_FILE\n", 21) in 1 + (w & 0)) : (
    let n = sys_read(fd, buf, 65535) in
    let cl = sys_close(fd) in
    let miss = e0 + e1 + e2 + e3 in
    (n <= 0 || miss > 0) ? (let w = sys_write(2, "E_ATLAS_MISSING_FILE\n", 21) in 1 + ((cl + w) & 0)) : (
      let st = mem + 512 in
      let tbuf = mem + 768 in
      let u0 = ga_put64(st, 0, n) in
      let u1 = ga_put64(st, 8, 0) in
      let u2 = ga_put64(st, 16, 0) in
      let u3 = ga_put64(st, 24, 0) in
      let u4 = ga_put64(st, 32, 0) in
      let u5 = ga_put64(st, 40, 1) in
      let u6 = ga_put64(st, 48, tbuf) in
      let u7 = ga_put64(st, 56, 0) in
      let sr = iterate(ga_check_step, n, st + ((u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7) & 0), buf) in
      let dang = ga_get64(sr, 32) in
      dang > 0 ? 1 : (
        let w = sys_write(1, "GS_ATLAS=PASS\n", 14) in
        0 + ((cl + w) & 0)
      )
    )
  );

// Line-oriented substring search over evolution/atlas-symbols.tsv
// st+0=qptr, st+8=qlen, st+16=lstart_off, st+24=matches, st+32=match_pos, st+40=line_matched, st+48=n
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

effect(mmap) fn ga_qlen_step(st:int, i:int, q:int) -> int =
  let done = ga_get64(st, 8) in
  done == 1 ? st : (
    let c = ga_ub(q, i) in
    c == 0 ? (let u = ga_put64(st, 8, 1) in st + (u & 0)) :
             (let u = ga_put64(st, 0, ga_get64(st, 0) + 1) in st + (u & 0))
  );

effect(mmap, fs_ro, fs_rw) fn ga_do_find(ac:int, mem:int, p:int, buf:int) -> int =
  ac < 3 ? (let w = sys_write(2, "usage: gs-atlas find <substr>\n", 30) in 2 + (w & 0)) : (
    let q = cli_argv_ptr(2) in
    let qs = mem + 256 in
    let uq0 = ga_put64(qs, 0, 0) in
    let uq1 = ga_put64(qs, 8, 0) in
    let qr = iterate(ga_qlen_step, 128, qs + ((uq0 + uq1) & 0), q) in
    let qlen = ga_get64(qr, 0) in
    qlen <= 0 ? 2 : (
      let u_s = ga_path_symbols(p) in
      let fd = sys_openat(0 - 100, p + (u_s & 0), 0, 0) in
      fd < 0 ? 1 : (
        let n = sys_read(fd, buf, 2000000) in
        let cl = sys_close(fd) in
        n <= 0 ? (1 + (cl & 0)) : (
          let st = mem + 512 in
          let u0 = ga_put64(st, 0, q) in
          let u1 = ga_put64(st, 8, qlen) in
          let u2 = ga_put64(st, 16, 0) in
          let u3 = ga_put64(st, 24, 0) in
          let u4 = ga_put64(st, 32, 0) in
          let u5 = ga_put64(st, 40, 0) in
          let sr = iterate(ga_find_step, n, st + ((u0 + u1 + u2 + u3 + u4 + u5) & 0), buf) in
          let m = ga_get64(sr, 24) in
          m >= 0 ? (0 + (cl & 0)) : 1
        )
      )
    )
  );

effect(mmap, fs_ro, fs_rw) fn main() -> int =
  let mem = sys_mmap_rw(2097152) in
  let p = mem in
  let buf = mem + 4096 in
  let ac = cli_argc() in
  let cmd = ga_cmd_id(ac) in
  let rc =
    cmd == 0 ? ga_cat_path(p + (ga_path_boot(p) & 0), buf, 65535) :
    cmd == 1 ? ga_cat_path(p + (ga_path_roadmap(p) & 0), buf, 65535) :
    cmd == 2 ? ga_cat_path(p + (ga_path_debt(p) & 0), buf, 65535) :
    cmd == 3 ? ga_cat_path(p + (ga_path_summary(p) & 0), buf, 65535) :
    cmd == 4 ? ga_do_find(ac, mem, p, buf) :
    cmd == 5 ? ga_do_check(mem, p, buf) :
    (let w = sys_write(2, "usage: gs-atlas {boot|roadmap|debt|summary|find <q>|check}\n", 59) in 2 + (w & 0)) in
  sys_exit(rc);
