// tools/gs-logistics-guard/de3_manager_project_namespace_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-PURE-GS-B2 (salt=135862)
// Pure-GS zero-libc O_NOFOLLOW fast-path guard for office-manager-project-namespace.timer (1min).
// Mirrors manager_project_namespace.py top-level namespace check (11 forbidden prefixes, canonical allowlist).
// Modes:
//   --selftest
//   (no args)         -> canonical /srv/projects (target of /a0/usr/projects symlink)
//   <projects_root>   -> explicit projects directory (testing/parity)
// Exit: 0=CLEAN/PASS, 1=DRIFT (forbidden prefix found -> fallback to Python), 2=IO_ERR/SYMLINK/ARGS.

effect(mmap) fn pn_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn pn_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn pn_r64(b:int, o:int) -> int = buf_u64(b, o);
effect(mmap) fn pn_w64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);

effect(mmap) fn pn_is_selftest(p:int) -> int =
  (pn_ub(p, 0) == 45 && pn_ub(p, 1) == 45 && pn_ub(p, 2) == 115 &&
   pn_ub(p, 3) == 101 && pn_ub(p, 4) == 108 && pn_ub(p, 5) == 102 &&
   pn_ub(p, 6) == 116 && pn_ub(p, 7) == 101 && pn_ub(p, 8) == 115 &&
   pn_ub(p, 9) == 116 && pn_ub(p, 10) == 0) ? 1 : 0;

effect(mmap) fn pn_is_dot_or_dotdot(b:int, o:int) -> int =
  pn_ub(b, o) != 46 ? 0 :
  pn_ub(b, o + 1) == 0 ? 1 :
  (pn_ub(b, o + 1) == 46 && pn_ub(b, o + 2) == 0) ? 1 : 0;

effect(mmap) fn pn_is_canonical(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 79 && pn_ub(b, o + 1) == 102 && pn_ub(b, o + 2) == 102 &&
   pn_ub(b, o + 3) == 105 && pn_ub(b, o + 4) == 99 && pn_ub(b, o + 5) == 101 &&
   pn_ub(b, o + 6) == 32 && pn_ub(b, o + 7) == 77 && pn_ub(b, o + 8) == 97 &&
   pn_ub(b, o + 9) == 110 && pn_ub(b, o + 10) == 97 && pn_ub(b, o + 11) == 103 &&
   pn_ub(b, o + 12) == 101 && pn_ub(b, o + 13) == 114 && pn_ub(b, o + 14) == 115 &&
   pn_ub(b, o + 15) == 0) ? 1 : 0;

/// Lowercase ASCII alnum byte, or 0 for separator/non-alnum bytes.
fn pn_to_alnum_lower(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) :
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57)) ? c : 0;

effect(mmap) fn pn_norm_step(acc:int, _k:int, st:int) -> int =
  pn_r64(st, 48) != 0 ? acc : (
    let idx = pn_r64(st, 24) in
    let olen = pn_r64(st, 32) in
    let c = pn_ub(pn_r64(st, 0), pn_r64(st, 8) + idx) in
    (c == 0 || olen >= 250) ? (let _d = pn_w64(st, 48, 1) in acc + (_d & 0)) : (
      let al = pn_to_alnum_lower(c) in
      let _ni = pn_w64(st, 24, idx + 1) in
      al != 0 ? (
        let _w = pn_sb(pn_r64(st, 16), olen, al) in
        let _l = pn_w64(st, 32, olen + 1) in
        let _f = pn_w64(st, 40, 0) in
        acc + ((_ni + _w + _l + _f) & 0)
      ) : (
        (olen == 0 || pn_r64(st, 40) == 1) ? (acc + (_ni & 0)) : (
          let _w = pn_sb(pn_r64(st, 16), olen, 45) in
          let _l = pn_w64(st, 32, olen + 1) in
          let _f = pn_w64(st, 40, 1) in
          acc + ((_ni + _w + _l + _f) & 0)
        )
      )
    )
  );

effect(mmap) fn pn_normalize(st:int, src:int, soff:int, nbuf:int) -> int =
  let _0 = pn_w64(st, 0, src) in
  let _1 = pn_w64(st, 8, soff) in
  let _2 = pn_w64(st, 16, nbuf) in
  let _3 = pn_w64(st, 24, 0) in
  let _4 = pn_w64(st, 32, 0) in
  let _5 = pn_w64(st, 40, 0) in
  let _6 = pn_w64(st, 48, 0) in
  let _r = iterate(pn_norm_step, 255, 0 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0), st) in
  let raw_len = pn_r64(st, 32) in
  let nlen = (raw_len > 0 && pn_ub(nbuf, raw_len - 1) == 45) ? (raw_len - 1) : raw_len in
  let _z = pn_sb(nbuf, nlen, 0) in
  nlen + ((_r + _z) & 0);

effect(mmap) fn pn_bnd(b:int, nlen:int, plen:int) -> int =
  (nlen == plen || (nlen > plen && pn_ub(b, plen) == 45)) ? 1 : 0;

effect(mmap) fn pn_m_office_mgr(b:int, n:int) -> int =
  (pn_ub(b, 0) == 111 && pn_ub(b, 1) == 102 && pn_ub(b, 2) == 102 && pn_ub(b, 3) == 105 &&
   pn_ub(b, 4) == 99 && pn_ub(b, 5) == 101 && pn_ub(b, 6) == 45 && pn_ub(b, 7) == 109 &&
   pn_ub(b, 8) == 97 && pn_ub(b, 9) == 110 && pn_ub(b, 10) == 97 && pn_ub(b, 11) == 103 &&
   pn_ub(b, 12) == 101 && pn_ub(b, 13) == 114 &&
   (pn_bnd(b, n, 14) == 1 || (n >= 15 && pn_ub(b, 14) == 115 && pn_bnd(b, n, 15) == 1))) ? 1 : 0;

effect(mmap) fn pn_m_office_mail(b:int, n:int) -> int =
  (pn_ub(b, 0) == 111 && pn_ub(b, 1) == 102 && pn_ub(b, 2) == 102 && pn_ub(b, 3) == 105 &&
   pn_ub(b, 4) == 99 && pn_ub(b, 5) == 101 && pn_ub(b, 6) == 45 && pn_ub(b, 7) == 109 &&
   pn_ub(b, 8) == 97 && pn_ub(b, 9) == 105 && pn_ub(b, 10) == 108 && pn_bnd(b, n, 11) == 1) ? 1 : 0;

effect(mmap) fn pn_m_logistics_mgr(b:int, n:int) -> int =
  (pn_ub(b, 0) == 108 && pn_ub(b, 1) == 111 && pn_ub(b, 2) == 103 && pn_ub(b, 3) == 105 &&
   pn_ub(b, 4) == 115 && pn_ub(b, 5) == 116 && pn_ub(b, 6) == 105 && pn_ub(b, 7) == 99 &&
   pn_ub(b, 8) == 115 && pn_ub(b, 9) == 45 && pn_ub(b, 10) == 109 && pn_ub(b, 11) == 97 &&
   pn_ub(b, 12) == 110 && pn_ub(b, 13) == 97 && pn_ub(b, 14) == 103 && pn_ub(b, 15) == 101 &&
   pn_ub(b, 16) == 114 &&
   (pn_bnd(b, n, 17) == 1 || (n >= 18 && pn_ub(b, 17) == 115 && pn_bnd(b, n, 18) == 1))) ? 1 : 0;

effect(mmap) fn pn_m_sales_mgr(b:int, n:int) -> int =
  (pn_ub(b, 0) == 115 && pn_ub(b, 1) == 97 && pn_ub(b, 2) == 108 && pn_ub(b, 3) == 101 &&
   pn_ub(b, 4) == 115 && pn_ub(b, 5) == 45 && pn_ub(b, 6) == 109 && pn_ub(b, 7) == 97 &&
   pn_ub(b, 8) == 110 && pn_ub(b, 9) == 97 && pn_ub(b, 10) == 103 && pn_ub(b, 11) == 101 &&
   pn_ub(b, 12) == 114 &&
   (pn_bnd(b, n, 13) == 1 || (n >= 14 && pn_ub(b, 13) == 115 && pn_bnd(b, n, 14) == 1))) ? 1 : 0;

effect(mmap) fn pn_m_bank_account_mgr(b:int, n:int) -> int =
  (pn_ub(b, 0) == 98 && pn_ub(b, 1) == 97 && pn_ub(b, 2) == 110 && pn_ub(b, 3) == 107 &&
   pn_ub(b, 4) == 45 && pn_ub(b, 5) == 97 && pn_ub(b, 6) == 99 && pn_ub(b, 7) == 99 &&
   pn_ub(b, 8) == 111 && pn_ub(b, 9) == 117 && pn_ub(b, 10) == 110 && pn_ub(b, 11) == 116 &&
   pn_ub(b, 12) == 45 && pn_ub(b, 13) == 109 && pn_ub(b, 14) == 97 && pn_ub(b, 15) == 110 &&
   pn_ub(b, 16) == 97 && pn_ub(b, 17) == 103 && pn_ub(b, 18) == 101 && pn_ub(b, 19) == 114 &&
   pn_bnd(b, n, 20) == 1) ? 1 : 0;

effect(mmap) fn pn_m_bank_credit_mgr(b:int, n:int) -> int =
  (pn_ub(b, 0) == 98 && pn_ub(b, 1) == 97 && pn_ub(b, 2) == 110 && pn_ub(b, 3) == 107 &&
   pn_ub(b, 4) == 45 && pn_ub(b, 5) == 99 && pn_ub(b, 6) == 114 && pn_ub(b, 7) == 101 &&
   pn_ub(b, 8) == 100 && pn_ub(b, 9) == 105 && pn_ub(b, 10) == 116 && pn_ub(b, 11) == 45 &&
   pn_ub(b, 12) == 109 && pn_ub(b, 13) == 97 && pn_ub(b, 14) == 110 && pn_ub(b, 15) == 97 &&
   pn_ub(b, 16) == 103 && pn_ub(b, 17) == 101 && pn_ub(b, 18) == 114 && pn_bnd(b, n, 19) == 1) ? 1 : 0;

effect(mmap) fn pn_m_banking_mgrs(b:int, n:int) -> int =
  (pn_ub(b, 0) == 98 && pn_ub(b, 1) == 97 && pn_ub(b, 2) == 110 && pn_ub(b, 3) == 107 &&
   pn_ub(b, 4) == 105 && pn_ub(b, 5) == 110 && pn_ub(b, 6) == 103 && pn_ub(b, 7) == 45 &&
   pn_ub(b, 8) == 109 && pn_ub(b, 9) == 97 && pn_ub(b, 10) == 110 && pn_ub(b, 11) == 97 &&
   pn_ub(b, 12) == 103 && pn_ub(b, 13) == 101 && pn_ub(b, 14) == 114 && pn_ub(b, 15) == 115 &&
   pn_bnd(b, n, 16) == 1) ? 1 : 0;

effect(mmap) fn pn_m_exec_mgr(b:int, n:int) -> int =
  (pn_ub(b, 0) == 101 && pn_ub(b, 1) == 120 && pn_ub(b, 2) == 101 && pn_ub(b, 3) == 99 &&
   pn_ub(b, 4) == 117 && pn_ub(b, 5) == 116 && pn_ub(b, 6) == 105 && pn_ub(b, 7) == 118 &&
   pn_ub(b, 8) == 101 && pn_ub(b, 9) == 45 && pn_ub(b, 10) == 109 && pn_ub(b, 11) == 97 &&
   pn_ub(b, 12) == 110 && pn_ub(b, 13) == 97 && pn_ub(b, 14) == 103 && pn_ub(b, 15) == 101 &&
   pn_ub(b, 16) == 114 && pn_bnd(b, n, 17) == 1) ? 1 : 0;

effect(mmap) fn pn_is_forbidden(b:int, n:int) -> int =
  n < 11 ? 0 :
  pn_m_office_mgr(b, n) == 1 ? 1 :
  pn_m_office_mail(b, n) == 1 ? 1 :
  pn_m_logistics_mgr(b, n) == 1 ? 1 :
  pn_m_sales_mgr(b, n) == 1 ? 1 :
  pn_m_bank_account_mgr(b, n) == 1 ? 1 :
  pn_m_bank_credit_mgr(b, n) == 1 ? 1 :
  pn_m_banking_mgrs(b, n) == 1 ? 1 :
  pn_m_exec_mgr(b, n) == 1 ? 1 : 0;

effect(mmap) fn pn_scan_dents_step(acc:int, _k:int, st:int) -> int =
  acc != 0 ? acc : (
    let pos = pn_r64(st, 112) in
    let nbytes = pn_r64(st, 104) in
    pos >= nbytes ? 0 : (
      let dbuf = pn_r64(st, 96) in
      let reclen = pn_ub(dbuf, pos + 16) + (pn_ub(dbuf, pos + 17) * 256) in
      reclen < 20 ? 2 : (
        let noff = pos + 19 in
        let _p = pn_w64(st, 112, pos + reclen) in
        (pn_is_dot_or_dotdot(dbuf, noff) == 1 || pn_is_canonical(dbuf, noff) == 1) ? (0 + (_p & 0)) : (
          let nbuf = pn_r64(st, 120) in
          let nlen = pn_normalize(st, dbuf, noff, nbuf) in
          (pn_is_forbidden(nbuf, nlen) == 1 ? 1 : 0) + (_p & 0)
        )
      )
    )
  );

effect(mmap) fn pn_scan_dents_buf(st:int, dbuf:int, nbytes:int, nbuf:int) -> int =
  let _0 = pn_w64(st, 96, dbuf) in
  let _1 = pn_w64(st, 104, nbytes) in
  let _2 = pn_w64(st, 112, 0) in
  let _3 = pn_w64(st, 120, nbuf) in
  iterate(pn_scan_dents_step, 1024, 0 + ((_0 + _1 + _2 + _3) & 0), st);

effect(openat, read, mmap) fn pn_dir_loop_step(acc:int, _k:int, st:int) -> int =
  acc != 0 ? acc : (
    let fd = pn_r64(st, 128) in
    let dbuf = pn_r64(st, 136) in
    let nb = sys_getdents64(fd, dbuf, 16384) in
    nb == 0 ? 3 : (
      nb < 0 ? 2 : pn_scan_dents_buf(st, dbuf, nb, pn_r64(st, 144))
    )
  );

effect(openat, read, close, mmap, write, exit_group) fn pn_check_root_fd(st:int, rfd:int, dbuf:int, nbuf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_manager_project_namespace_guard\",\"salt\":135862,\"state\":\"IO_ERR\"}\n", 90) in
    sys_exit(2 + (w & 0))
  ) : (
    let cfd = sys_openat(rfd, "Office Managers\0", 196608, 0) in
    cfd < 0 ? (
      let _cr = sys_close(rfd) in
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_manager_project_namespace_guard\",\"salt\":135862,\"state\":\"IO_ERR\"}\n", 90) in
      sys_exit(2 + ((w + _cr) & 0))
    ) : (
      let _cc = sys_close(cfd) in
      let _0 = pn_w64(st, 128, rfd) in
      let _1 = pn_w64(st, 136, dbuf) in
      let _2 = pn_w64(st, 144, nbuf) in
      let res = iterate(pn_dir_loop_step, 128, 0 + ((_0 + _1 + _2 + _cc) & 0), st) in
      let _cr = sys_close(rfd) in
      res == 3 ? (
        let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_manager_project_namespace_guard\",\"salt\":135862,\"state\":\"CLEAN\"}\n", 88) in
        sys_exit(0 + ((w + _cr) & 0))
      ) :
      res == 1 ? (
        let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_manager_project_namespace_guard\",\"salt\":135862,\"state\":\"DRIFT\"}\n", 89) in
        sys_exit(1 + ((w + _cr) & 0))
      ) : (
        let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_manager_project_namespace_guard\",\"salt\":135862,\"state\":\"IO_ERR\"}\n", 90) in
        sys_exit(2 + ((w + _cr) & 0))
      )
    )
  );

effect(mmap, write, exit_group) fn pn_selftest(st:int, dbuf:int, nbuf:int) -> int =
  let _0 = pn_sb(dbuf, 0, 83) in
  let _1 = pn_sb(dbuf, 1, 97) in
  let _2 = pn_sb(dbuf, 2, 108) in
  let _3 = pn_sb(dbuf, 3, 101) in
  let _4 = pn_sb(dbuf, 4, 115) in
  let _5 = pn_sb(dbuf, 5, 95) in
  let _6 = pn_sb(dbuf, 6, 77) in
  let _7 = pn_sb(dbuf, 7, 97) in
  let _8 = pn_sb(dbuf, 8, 110) in
  let _9 = pn_sb(dbuf, 9, 97) in
  let _a = pn_sb(dbuf, 10, 103) in
  let _b = pn_sb(dbuf, 11, 101) in
  let _c = pn_sb(dbuf, 12, 114) in
  let _d = pn_sb(dbuf, 13, 115) in
  let _e = pn_sb(dbuf, 14, 0) in
  let l1 = pn_normalize(st, dbuf, 0 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e) & 0), nbuf) in
  let t1 = pn_is_forbidden(nbuf, l1) in
  let _g0 = pn_sb(dbuf, 0, 103) in
  let _g1 = pn_sb(dbuf, 1, 115) in
  let _g2 = pn_sb(dbuf, 2, 45) in
  let _g3 = pn_sb(dbuf, 3, 99) in
  let _g4 = pn_sb(dbuf, 4, 111) in
  let _g5 = pn_sb(dbuf, 5, 100) in
  let _g6 = pn_sb(dbuf, 6, 101) in
  let _g7 = pn_sb(dbuf, 7, 0) in
  let l2 = pn_normalize(st, dbuf, 0 + ((_g0+_g1+_g2+_g3+_g4+_g5+_g6+_g7) & 0), nbuf) in
  let t2 = pn_is_forbidden(nbuf, l2) in
  (t1 == 1 && t2 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_manager_project_namespace_guard\",\"salt\":135862,\"selftest\":\"PASS\"}\n", 90) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_manager_project_namespace_guard\",\"salt\":135862,\"selftest\":\"FAIL\"}\n", 91) in
    sys_exit(1 + (w & 0))
  );

effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(32768) in
  mem <= 0 ? sys_exit(2) :
  let st = mem in
  let nbuf = mem + 2048 in
  let dbuf = mem + 4096 in
  let argc = cli_argc() in
  (argc == 2 && pn_is_selftest(cli_argv_ptr(1)) == 1) ? pn_selftest(st, dbuf, nbuf) :
  argc == 1 ? pn_check_root_fd(st, sys_openat(0 - 100, "/srv/projects\0", 196608, 0), dbuf, nbuf) :
  argc == 2 ? pn_check_root_fd(st, sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), dbuf, nbuf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_manager_project_namespace_guard\",\"salt\":135862,\"state\":\"ARGS_ERR\"}\n", 92) in
    sys_exit(2 + (w & 0))
  );
