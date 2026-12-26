// tools/gs-fleet-monitor/gs_entrypoint_guard.gs
// Pure-GS zero-libc hidden entry-point registry guard (read-only).
// Prevents zero-caller cleanup waves from removing active SSH forced-command targets.
// Modes:
//   --selftest
//   --check-protected <candidate_path>   (exit 78 if protected, 0 if unreferenced)
//   (no args)                            (JSON audit of host authorized_keys forced commands)

import "std/sha256_fast_stream.gs"

effect(mmap) fn eg_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn eg_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn eg_rd64(b:int, o:int) -> int = buf_u64(b, o);
effect(mmap) fn eg_wr64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);

effect(mmap) fn eg_cstr_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (eg_ub(p, i) == 0 ? i : (0 - 1));

effect(mmap) fn eg_cstr_len(p:int, cap:int) -> int =
  let r = iterate(eg_cstr_step, cap, 0 - 1, p) in
  r < 0 ? cap : r;

effect(mmap) fn eg_streq_step(acc:int, i:int, cfg:int) -> int =
  acc == 0 ? 0 : (
    let a = eg_rd64(cfg, 0) in
    let b = eg_rd64(cfg, 8) in
    eg_ub(a, i) == eg_ub(b, i) ? 1 : 0);

effect(mmap) fn eg_streq_n(a:int, b:int, n:int, sc:int) -> int =
  let z = eg_wr64(sc, 0, a) + eg_wr64(sc, 8, b) in
  iterate(eg_streq_step, n, 1, sc) + (z & 0);

effect(mmap) fn eg_match_at_step(acc:int, i:int, cfg:int) -> int =
  acc == 0 ? 0 : (
    let hay = eg_rd64(cfg, 0) in
    let pos = eg_rd64(cfg, 8) in
    let ndl = eg_rd64(cfg, 16) in
    eg_ub(hay, pos + i) == eg_ub(ndl, i) ? 1 : 0);

effect(mmap) fn eg_match_at(hay:int, pos:int, ndl:int, nlen:int, sc:int) -> int =
  let z = eg_wr64(sc, 0, hay) + eg_wr64(sc, 8, pos) + eg_wr64(sc, 16, ndl) in
  iterate(eg_match_at_step, nlen, 1, sc) + (z & 0);

effect(mmap) fn eg_find_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (
    let hay = eg_rd64(cfg, 0) in
    let ndl = eg_rd64(cfg, 8) in
    let nlen = eg_rd64(cfg, 16) in
    let sc = eg_rd64(cfg, 24) in
    eg_match_at(hay, i, ndl, nlen, sc) == 1 ? i : (0 - 1));

effect(mmap) fn eg_find(hay:int, hlen:int, ndl:int, nlen:int, cfg:int, sc:int) -> int =
  (nlen <= 0 || hlen < nlen) ? (0 - 1) : (
    let z = eg_wr64(cfg, 0, hay) + eg_wr64(cfg, 8, ndl) + eg_wr64(cfg, 16, nlen) + eg_wr64(cfg, 24, sc) in
    iterate(eg_find_step, hlen - nlen + 1, 0 - 1, cfg) + (z & 0));

// Returns 1 if active (non-commented) line contains `command="` followed by needle
effect(mmap) fn eg_line_has_cmd_target(line:int, llen:int, ndl:int, nlen:int, cmdlit:int, cfg:int, sc:int) -> int =
  llen <= 0 ? 0 : (
    let c0 = eg_ub(line, 0) in
    (c0 == 35 || c0 == 10 || c0 == 0) ? 0 : (
      let cp = eg_find(line, llen, cmdlit, 9, cfg, sc) in
      cp < 0 ? 0 : (
        let rest_len = llen - (cp + 9) in
        let tp = eg_find(line + cp + 9, rest_len, ndl, nlen, cfg, sc) in
        tp >= 0 ? 1 : 0)));

// Arena layout (65536 B):
//   0..255     cfg/scratch
//   256..511   strings (cmdlit, selftest, check-protected, paths)
//   4096..36863 file read buffer (32768 B)
//   36864..38911 output buffer
effect(mmap) fn eg_put_cmdlit(p:int) -> int = // command="
  let z = eg_sb(p, 0, 99) + eg_sb(p, 1, 111) + eg_sb(p, 2, 109) + eg_sb(p, 3, 109) +
          eg_sb(p, 4, 97) + eg_sb(p, 5, 110) + eg_sb(p, 6, 100) + eg_sb(p, 7, 61) +
          eg_sb(p, 8, 34) + eg_sb(p, 9, 0) in z & 0;

effect(mmap) fn eg_put_p1(p:int) -> int = // /var/lib/serverguard-witness/.ssh/authorized_keys
  let z = eg_sb(p, 0, 47) + eg_sb(p, 1, 118) + eg_sb(p, 2, 97) + eg_sb(p, 3, 114) +
          eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 105) + eg_sb(p, 7, 98) +
          eg_sb(p, 8, 47) + eg_sb(p, 9, 115) + eg_sb(p, 10, 101) + eg_sb(p, 11, 114) +
          eg_sb(p, 12, 118) + eg_sb(p, 13, 101) + eg_sb(p, 14, 114) + eg_sb(p, 15, 103) +
          eg_sb(p, 16, 117) + eg_sb(p, 17, 97) + eg_sb(p, 18, 114) + eg_sb(p, 19, 100) +
          eg_sb(p, 20, 45) + eg_sb(p, 21, 119) + eg_sb(p, 22, 105) + eg_sb(p, 23, 116) +
          eg_sb(p, 24, 110) + eg_sb(p, 25, 101) + eg_sb(p, 26, 115) + eg_sb(p, 27, 115) +
          eg_sb(p, 28, 47) + eg_sb(p, 29, 46) + eg_sb(p, 30, 115) + eg_sb(p, 31, 115) +
          eg_sb(p, 32, 104) + eg_sb(p, 33, 47) + eg_sb(p, 34, 97) + eg_sb(p, 35, 117) +
          eg_sb(p, 36, 116) + eg_sb(p, 37, 104) + eg_sb(p, 38, 111) + eg_sb(p, 39, 114) +
          eg_sb(p, 40, 105) + eg_sb(p, 41, 122) + eg_sb(p, 42, 101) + eg_sb(p, 43, 100) +
          eg_sb(p, 44, 95) + eg_sb(p, 45, 107) + eg_sb(p, 46, 101) + eg_sb(p, 47, 121) +
          eg_sb(p, 48, 115) + eg_sb(p, 49, 0) in z & 0;

effect(mmap) fn eg_put_p2(p:int) -> int = // /etc/ssh/authorized_keys/myvpnops
  let z = eg_sb(p, 0, 47) + eg_sb(p, 1, 101) + eg_sb(p, 2, 116) + eg_sb(p, 3, 99) +
          eg_sb(p, 4, 47) + eg_sb(p, 5, 115) + eg_sb(p, 6, 115) + eg_sb(p, 7, 104) +
          eg_sb(p, 8, 47) + eg_sb(p, 9, 97) + eg_sb(p, 10, 117) + eg_sb(p, 11, 116) +
          eg_sb(p, 12, 104) + eg_sb(p, 13, 111) + eg_sb(p, 14, 114) + eg_sb(p, 15, 105) +
          eg_sb(p, 16, 122) + eg_sb(p, 17, 101) + eg_sb(p, 18, 100) + eg_sb(p, 19, 95) +
          eg_sb(p, 20, 107) + eg_sb(p, 21, 101) + eg_sb(p, 22, 121) + eg_sb(p, 23, 115) +
          eg_sb(p, 24, 47) + eg_sb(p, 25, 109) + eg_sb(p, 26, 121) + eg_sb(p, 27, 118) +
          eg_sb(p, 28, 112) + eg_sb(p, 29, 110) + eg_sb(p, 30, 111) + eg_sb(p, 31, 112) +
          eg_sb(p, 32, 115) + eg_sb(p, 33, 0) in z & 0;

effect(mmap) fn eg_put_p3(p:int) -> int = // /root/.ssh/authorized_keys
  let z = eg_sb(p, 0, 47) + eg_sb(p, 1, 114) + eg_sb(p, 2, 111) + eg_sb(p, 3, 111) +
          eg_sb(p, 4, 116) + eg_sb(p, 5, 47) + eg_sb(p, 6, 46) + eg_sb(p, 7, 115) +
          eg_sb(p, 8, 115) + eg_sb(p, 9, 104) + eg_sb(p, 10, 47) + eg_sb(p, 11, 97) +
          eg_sb(p, 12, 117) + eg_sb(p, 13, 116) + eg_sb(p, 14, 104) + eg_sb(p, 15, 111) +
          eg_sb(p, 16, 114) + eg_sb(p, 17, 105) + eg_sb(p, 18, 122) + eg_sb(p, 19, 101) +
          eg_sb(p, 20, 100) + eg_sb(p, 21, 95) + eg_sb(p, 22, 107) + eg_sb(p, 23, 101) +
          eg_sb(p, 24, 121) + eg_sb(p, 25, 115) + eg_sb(p, 26, 0) in z & 0;

effect(mmap) fn eg_put_t_witness(p:int) -> int = // /usr/local/sbin/serverguard-witness
  let z = eg_sb(p, 0, 47) + eg_sb(p, 1, 117) + eg_sb(p, 2, 115) + eg_sb(p, 3, 114) +
          eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 111) + eg_sb(p, 7, 99) +
          eg_sb(p, 8, 97) + eg_sb(p, 9, 108) + eg_sb(p, 10, 47) + eg_sb(p, 11, 115) +
          eg_sb(p, 12, 98) + eg_sb(p, 13, 105) + eg_sb(p, 14, 110) + eg_sb(p, 15, 47) +
          eg_sb(p, 16, 115) + eg_sb(p, 17, 101) + eg_sb(p, 18, 114) + eg_sb(p, 19, 118) +
          eg_sb(p, 20, 101) + eg_sb(p, 21, 114) + eg_sb(p, 22, 103) + eg_sb(p, 23, 117) +
          eg_sb(p, 24, 97) + eg_sb(p, 25, 114) + eg_sb(p, 26, 100) + eg_sb(p, 27, 45) +
          eg_sb(p, 28, 119) + eg_sb(p, 29, 105) + eg_sb(p, 30, 116) + eg_sb(p, 31, 110) +
          eg_sb(p, 32, 101) + eg_sb(p, 33, 115) + eg_sb(p, 34, 115) + eg_sb(p, 35, 0) in z & 0;

effect(mmap) fn eg_put_t_proxy(p:int) -> int = // /usr/local/libexec/myvpn-fleet-proxy-command
  let z = eg_sb(p, 0, 47) + eg_sb(p, 1, 117) + eg_sb(p, 2, 115) + eg_sb(p, 3, 114) +
          eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 111) + eg_sb(p, 7, 99) +
          eg_sb(p, 8, 97) + eg_sb(p, 9, 108) + eg_sb(p, 10, 47) + eg_sb(p, 11, 108) +
          eg_sb(p, 12, 105) + eg_sb(p, 13, 98) + eg_sb(p, 14, 101) + eg_sb(p, 15, 120) +
          eg_sb(p, 16, 101) + eg_sb(p, 17, 99) + eg_sb(p, 18, 47) + eg_sb(p, 19, 109) +
          eg_sb(p, 20, 121) + eg_sb(p, 21, 118) + eg_sb(p, 22, 112) + eg_sb(p, 23, 110) +
          eg_sb(p, 24, 45) + eg_sb(p, 25, 102) + eg_sb(p, 26, 108) + eg_sb(p, 27, 101) +
          eg_sb(p, 28, 101) + eg_sb(p, 29, 116) + eg_sb(p, 30, 45) + eg_sb(p, 31, 112) +
          eg_sb(p, 32, 114) + eg_sb(p, 33, 111) + eg_sb(p, 34, 120) + eg_sb(p, 35, 121) +
          eg_sb(p, 36, 45) + eg_sb(p, 37, 99) + eg_sb(p, 38, 111) + eg_sb(p, 39, 109) +
          eg_sb(p, 40, 109) + eg_sb(p, 41, 97) + eg_sb(p, 42, 110) + eg_sb(p, 43, 100) +
          eg_sb(p, 44, 0) in z & 0;

effect(mmap) fn eg_put_selftest(p:int) -> int = // --selftest
  let z = eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 115) + eg_sb(p, 3, 101) +
          eg_sb(p, 4, 108) + eg_sb(p, 5, 102) + eg_sb(p, 6, 116) + eg_sb(p, 7, 101) +
          eg_sb(p, 8, 115) + eg_sb(p, 9, 116) + eg_sb(p, 10, 0) in z & 0;

effect(mmap) fn eg_put_checkflag(p:int) -> int = // --check-protected
  let z = eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 99) + eg_sb(p, 3, 104) +
          eg_sb(p, 4, 101) + eg_sb(p, 5, 99) + eg_sb(p, 6, 107) + eg_sb(p, 7, 45) +
          eg_sb(p, 8, 112) + eg_sb(p, 9, 114) + eg_sb(p, 10, 111) + eg_sb(p, 11, 116) +
          eg_sb(p, 12, 101) + eg_sb(p, 13, 99) + eg_sb(p, 14, 116) + eg_sb(p, 15, 101) +
          eg_sb(p, 16, 100) + eg_sb(p, 17, 0) in z & 0;

effect(mmap) fn eg_scan_buf_step(acc:int, i:int, cfg:int) -> int =
  let buf = eg_rd64(cfg, 0) in
  let blen = eg_rd64(cfg, 8) in
  let ndl = eg_rd64(cfg, 16) in
  let nlen = eg_rd64(cfg, 24) in
  let cmdlit = eg_rd64(cfg, 32) in
  let sc = eg_rd64(cfg, 40) in
  let lcfg = eg_rd64(cfg, 48) in
  let start = eg_rd64(cfg, 56) in
  let pos = eg_rd64(cfg, 64) in
  acc != 0 ? 1 : (
    pos >= blen ? 0 : (
      let c = eg_ub(buf, pos) in
      (c == 10 || pos == blen - 1) ? (
        let llen = (c == 10 ? pos - start : pos - start + 1) in
        let hit = eg_line_has_cmd_target(buf + start, llen, ndl, nlen, cmdlit, lcfg, sc) in
        let z = eg_wr64(cfg, 56, pos + 1) + eg_wr64(cfg, 64, pos + 1) in
        hit + (z & 0) + (i & 0)
      ) : (
        let z = eg_wr64(cfg, 64, pos + 1) in
        (z & 0) + (i & 0))));

effect(mmap) fn eg_scan_buf(buf:int, blen:int, ndl:int, nlen:int, cmdlit:int, cfg:int, sc:int, lcfg:int) -> int =
  blen <= 0 ? 0 : (
    let z = eg_wr64(cfg, 0, buf) + eg_wr64(cfg, 8, blen) + eg_wr64(cfg, 16, ndl) +
            eg_wr64(cfg, 24, nlen) + eg_wr64(cfg, 32, cmdlit) + eg_wr64(cfg, 40, sc) +
            eg_wr64(cfg, 48, lcfg) + eg_wr64(cfg, 56, 0) + eg_wr64(cfg, 64, 0) in
    iterate(eg_scan_buf_step, blen, 0, cfg) + (z & 0));

effect(mmap, fs_ro, openat, read, close) fn eg_scan_file(path:int, buf:int, ndl:int, nlen:int, cmdlit:int, cfg:int, sc:int, lcfg:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 : (
    let nr = sys_read(fd, buf, 32767) in
    let cl = sys_close(fd) in
    nr <= 0 ? (0 + (cl & 0)) : (
      let z = eg_sb(buf, nr, 0) in
      eg_scan_buf(buf, nr, ndl, nlen, cmdlit, cfg, sc, lcfg) + ((cl + z) & 0)));


effect(mmap) fn eg_u16(b:int, o:int) -> int = eg_ub(b, o) | (eg_ub(b, o + 1) << 8);
effect(mmap) fn eg_skip_ws_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (let p = eg_rd64(cfg, 0) in let c = eg_ub(p, i) in (c == 32 || c == 9) ? (0 - 1) : i);
effect(mmap) fn eg_first_non_ws(line:int, llen:int, sc:int) -> int =
  let z = eg_wr64(sc, 0, line) in let r = iterate(eg_skip_ws_step, llen, 0 - 1, sc) in (r < 0 ? llen : r) + (z & 0);
effect(mmap) fn eg_cp_step(acc:int, i:int, cfg:int) -> int =
  let dst = eg_rd64(cfg, 0) in let src = eg_rd64(cfg, 8) in let off = eg_rd64(cfg, 16) in acc + (eg_sb(dst, off + i, eg_ub(src, i)) & 0);
effect(mmap) fn eg_join_path(dst:int, dir:int, dlen:int, name:int, nlen:int, sc:int) -> int =
  let z0 = eg_wr64(sc, 0, dst) + eg_wr64(sc, 8, dir) + eg_wr64(sc, 16, 0) in
  let z1 = iterate(eg_cp_step, dlen, 0, sc) in
  let z2 = eg_sb(dst, dlen, 47) in
  let z3 = eg_wr64(sc, 0, dst) + eg_wr64(sc, 8, name) + eg_wr64(sc, 16, dlen + 1) in
  let z4 = iterate(eg_cp_step, nlen, 0, sc) in
  let z5 = eg_sb(dst, dlen + 1 + nlen, 0) in
  dlen + 1 + nlen + ((z0 + z1 + z2 + z3 + z4 + z5) & 0);
effect(mmap) fn eg_is_dot(name:int) -> int =
  eg_ub(name, 0) == 46 && (eg_ub(name, 1) == 0 || (eg_ub(name, 1) == 46 && eg_ub(name, 2) == 0)) ? 1 : 0;

effect(mmap) fn eg_line_has_plain_target(line:int, llen:int, ndl:int, nlen:int, cfg:int, sc:int) -> int =
  llen <= 0 ? 0 : (
    let ws = eg_first_non_ws(line, llen, sc) in
    ws >= llen ? 0 : (
      let c0 = eg_ub(line, ws) in
      (c0 == 35 || c0 == 10 || c0 == 0) ? 0 : (
        let tp = eg_find(line + ws, llen - ws, ndl, nlen, cfg, sc) in
        tp >= 0 ? 1 : 0)));

effect(mmap) fn eg_scan_plain_step(acc:int, i:int, cfg:int) -> int =
  let buf = eg_rd64(cfg, 0) in
  let blen = eg_rd64(cfg, 8) in
  let ndl = eg_rd64(cfg, 16) in
  let nlen = eg_rd64(cfg, 24) in
  let sc = eg_rd64(cfg, 40) in
  let lcfg = eg_rd64(cfg, 48) in
  let start = eg_rd64(cfg, 56) in
  let pos = eg_rd64(cfg, 64) in
  acc != 0 ? 1 : (
    pos >= blen ? 0 : (
      let c = eg_ub(buf, pos) in
      (c == 10 || pos == blen - 1) ? (
        let llen = (c == 10 ? pos - start : pos - start + 1) in
        let hit = eg_line_has_plain_target(buf + start, llen, ndl, nlen, lcfg, sc) in
        let z = eg_wr64(cfg, 56, pos + 1) + eg_wr64(cfg, 64, pos + 1) in
        hit + (z & 0) + (i & 0)
      ) : (
        let z = eg_wr64(cfg, 64, pos + 1) in
        (z & 0) + (i & 0))));

effect(mmap) fn eg_scan_plain_buf(buf:int, blen:int, ndl:int, nlen:int, cfg:int, sc:int, lcfg:int) -> int =
  blen <= 0 ? 0 : (
    let z = eg_wr64(cfg, 0, buf) + eg_wr64(cfg, 8, blen) + eg_wr64(cfg, 16, ndl) +
            eg_wr64(cfg, 24, nlen) + eg_wr64(cfg, 40, sc) + eg_wr64(cfg, 48, lcfg) +
            eg_wr64(cfg, 56, 0) + eg_wr64(cfg, 64, 0) in
    iterate(eg_scan_plain_step, blen, 0, cfg) + (z & 0));

effect(mmap, fs_ro, openat, read, close) fn eg_scan_plain_file(path:int, buf:int, ndl:int, nlen:int, cfg:int, sc:int, lcfg:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 : (
    let nr = sys_read(fd, buf, 32767) in
    let cl = sys_close(fd) in
    nr <= 0 ? (0 + (cl & 0)) : (
      let z = eg_sb(buf, nr, 0) in
      eg_scan_plain_buf(buf, nr, ndl, nlen, cfg, sc, lcfg) + ((cl + z) & 0)));

effect(mmap, fs_ro, openat, read, close) fn eg_scan_elf_file(path:int, buf:int, ndl:int, nlen:int, lcfg:int, sc:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 : (
    let nr = sys_read(fd, buf, 524288) in
    let cl = sys_close(fd) in
    (nr < 4 || nlen <= 0) ? (0 + (cl & 0)) : (
      let is_elf = (eg_ub(buf, 0) == 127 && eg_ub(buf, 1) == 69 && eg_ub(buf, 2) == 76 && eg_ub(buf, 3) == 70) ? 1 : 0 in
      is_elf == 0 ? (0 + (cl & 0)) : (
        let p = eg_find(buf, nr, ndl, nlen, lcfg, sc) in
        (p >= 0 ? 1 : 0) + (cl & 0))));

effect(mmap, fs_ro, openat, read, close) fn eg_scan_dirent_step(acc:int, i:int, dctx:int) -> int =
  acc != 0 ? 1 : (
    let off = eg_rd64(dctx, 88) in
    let nbytes = eg_rd64(dctx, 8) in
    off + 19 >= nbytes ? 0 : (
      let dbuf = eg_rd64(dctx, 0) in
      let reclen = eg_u16(dbuf, off + 16) in
      reclen < 19 ? 0 : (
        let zoff = eg_wr64(dctx, 88, off + reclen) in
        let dtype = eg_ub(dbuf, off + 18) in
        let name = dbuf + off + 19 in
        (eg_is_dot(name) == 1 || dtype == 4) ? ((zoff + i) & 0) : (
          let dpath = eg_rd64(dctx, 16) in
          let dlen = eg_rd64(dctx, 24) in
          let fpath = eg_rd64(dctx, 32) in
          let fbuf = eg_rd64(dctx, 40) in
          let ndl = eg_rd64(dctx, 48) in
          let nlen = eg_rd64(dctx, 56) in
          let cfg = eg_rd64(dctx, 64) in
          let sc = eg_rd64(dctx, 72) in
          let lcfg = eg_rd64(dctx, 80) in
          let nm_len = eg_cstr_len(name, 200) in
          let jp = eg_join_path(fpath, dpath, dlen, name, nm_len, sc) in
          let h = eg_scan_plain_file(fpath, fbuf, ndl, nlen, cfg, sc, lcfg) in
          h + ((zoff + jp + i) & 0)))));

effect(mmap, fs_ro, openat, read, close, getdents64) fn eg_scan_dir(dpath:int, dlen:int, dctx:int) -> int =
  let fd = sys_openat(0 - 100, dpath, 65536, 0) in
  fd < 0 ? 0 : (
    let dbuf = eg_rd64(dctx, 0) in
    let nb = sys_getdents64(fd, dbuf, 8192) in
    let cl = sys_close(fd) in
    nb <= 0 ? (0 + (cl & 0)) : (
      let z = eg_wr64(dctx, 8, nb) + eg_wr64(dctx, 16, dpath) + eg_wr64(dctx, 24, dlen) + eg_wr64(dctx, 88, 0) in
      iterate(eg_scan_dirent_step, 128, 0, dctx) + ((z + cl) & 0)));

effect(mmap, fs_ro, openat, read, close) fn eg_scan_elf_dirent_step(acc:int, i:int, dctx:int) -> int =
  acc != 0 ? 1 : (
    let off = eg_rd64(dctx, 88) in
    let nbytes = eg_rd64(dctx, 8) in
    off + 19 >= nbytes ? 0 : (
      let dbuf = eg_rd64(dctx, 0) in
      let reclen = eg_u16(dbuf, off + 16) in
      reclen < 19 ? 0 : (
        let zoff = eg_wr64(dctx, 88, off + reclen) in
        let dtype = eg_ub(dbuf, off + 18) in
        let name = dbuf + off + 19 in
        (eg_is_dot(name) == 1 || dtype == 4) ? ((zoff + i) & 0) : (
          let dpath = eg_rd64(dctx, 16) in
          let dlen = eg_rd64(dctx, 24) in
          let fpath = eg_rd64(dctx, 32) in
          let fbuf = eg_rd64(dctx, 40) in
          let ndl = eg_rd64(dctx, 48) in
          let nlen = eg_rd64(dctx, 56) in
          let sc = eg_rd64(dctx, 72) in
          let lcfg = eg_rd64(dctx, 80) in
          let nm_len = eg_cstr_len(name, 200) in
          let jp = eg_join_path(fpath, dpath, dlen, name, nm_len, sc) in
          let h = eg_scan_elf_file(fpath, fbuf, ndl, nlen, lcfg, sc) in
          h + ((zoff + jp + i) & 0)))));

effect(mmap, fs_ro, openat, read, close, getdents64) fn eg_scan_elf_dir_chunk(acc:int, i:int, dctx:int) -> int =
  acc != 0 ? 1 : (
    let fd = eg_rd64(dctx, 96) in
    let dbuf = eg_rd64(dctx, 0) in
    let nb = sys_getdents64(fd, dbuf, 8192) in
    nb <= 0 ? (0 + (i & 0)) : (
      let z = eg_wr64(dctx, 8, nb) + eg_wr64(dctx, 88, 0) in
      iterate(eg_scan_elf_dirent_step, 512, 0, dctx) + ((z + i) & 0)));

effect(mmap, fs_ro, openat, read, close, getdents64) fn eg_scan_elf_dir(dpath:int, dlen:int, dctx:int) -> int =
  let fd = sys_openat(0 - 100, dpath, 65536, 0) in
  fd < 0 ? 0 : (
    let z = eg_wr64(dctx, 16, dpath) + eg_wr64(dctx, 24, dlen) + eg_wr64(dctx, 96, fd) in
    let h = iterate(eg_scan_elf_dir_chunk, 16, 0, dctx) in
    let cl = sys_close(fd) in
    h + ((z + cl) & 0));

effect(mmap) fn eg_put_crontab(p:int) -> int =
  let z = eg_sb(p, 0, 47) + eg_sb(p, 1, 101) + eg_sb(p, 2, 116) + eg_sb(p, 3, 99) +
          eg_sb(p, 4, 47) + eg_sb(p, 5, 99) + eg_sb(p, 6, 114) + eg_sb(p, 7, 111) +
          eg_sb(p, 8, 110) + eg_sb(p, 9, 116) + eg_sb(p, 10, 97) + eg_sb(p, 11, 98) + eg_sb(p, 12, 0) in z & 0;

effect(mmap) fn eg_put_rcron(p:int) -> int =
  let z = eg_sb(p, 0, 47) + eg_sb(p, 1, 118) + eg_sb(p, 2, 97) + eg_sb(p, 3, 114) +
          eg_sb(p, 4, 47) + eg_sb(p, 5, 115) + eg_sb(p, 6, 112) + eg_sb(p, 7, 111) +
          eg_sb(p, 8, 111) + eg_sb(p, 9, 108) + eg_sb(p, 10, 47) + eg_sb(p, 11, 99) +
          eg_sb(p, 12, 114) + eg_sb(p, 13, 111) + eg_sb(p, 14, 110) + eg_sb(p, 15, 47) +
          eg_sb(p, 16, 99) + eg_sb(p, 17, 114) + eg_sb(p, 18, 111) + eg_sb(p, 19, 110) +
          eg_sb(p, 20, 116) + eg_sb(p, 21, 97) + eg_sb(p, 22, 98) + eg_sb(p, 23, 115) +
          eg_sb(p, 24, 47) + eg_sb(p, 25, 114) + eg_sb(p, 26, 111) + eg_sb(p, 27, 111) +
          eg_sb(p, 28, 116) + eg_sb(p, 29, 0) in z & 0;

effect(mmap) fn eg_put_crond(p:int) -> int =
  let z = eg_sb(p, 0, 47) + eg_sb(p, 1, 101) + eg_sb(p, 2, 116) + eg_sb(p, 3, 99) +
          eg_sb(p, 4, 47) + eg_sb(p, 5, 99) + eg_sb(p, 6, 114) + eg_sb(p, 7, 111) +
          eg_sb(p, 8, 110) + eg_sb(p, 9, 46) + eg_sb(p, 10, 100) + eg_sb(p, 11, 0) in z & 0;

effect(mmap) fn eg_put_udev(p:int) -> int =
  let z = eg_sb(p, 0, 47) + eg_sb(p, 1, 101) + eg_sb(p, 2, 116) + eg_sb(p, 3, 99) +
          eg_sb(p, 4, 47) + eg_sb(p, 5, 117) + eg_sb(p, 6, 100) + eg_sb(p, 7, 101) +
          eg_sb(p, 8, 118) + eg_sb(p, 9, 47) + eg_sb(p, 10, 114) + eg_sb(p, 11, 117) +
          eg_sb(p, 12, 108) + eg_sb(p, 13, 101) + eg_sb(p, 14, 115) + eg_sb(p, 15, 46) +
          eg_sb(p, 16, 100) + eg_sb(p, 17, 0) in z & 0;

effect(mmap) fn eg_put_scanelf(p:int) -> int =
  let z = eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 115) + eg_sb(p, 3, 99) +
          eg_sb(p, 4, 97) + eg_sb(p, 5, 110) + eg_sb(p, 6, 45) + eg_sb(p, 7, 101) +
          eg_sb(p, 8, 108) + eg_sb(p, 9, 102) + eg_sb(p, 10, 0) in z & 0;

effect(mmap, write, exit_group) fn eg_selftest(mem:int) -> int =
  let cmdlit = mem + 256 in
  let tw = mem + 512 in
  let cfg = mem + 0 in
  let sc = mem + 80 in
  let lcfg = mem + 128 in
  let s1 = mem + 4096 in
  let z = eg_put_cmdlit(cmdlit) + eg_put_t_witness(tw) in
  // Positive: command="/usr/local/sbin/serverguard-witness"
  let z1 = eg_sb(s1, 0, 99) + eg_sb(s1, 1, 111) + eg_sb(s1, 2, 109) + eg_sb(s1, 3, 109) +
           eg_sb(s1, 4, 97) + eg_sb(s1, 5, 110) + eg_sb(s1, 6, 100) + eg_sb(s1, 7, 61) +
           eg_sb(s1, 8, 34) + eg_put_t_witness(s1 + 9) + eg_sb(s1, 44, 34) + eg_sb(s1, 45, 10) in
  let h1 = eg_scan_buf(s1, 46, tw, 35, cmdlit, cfg, sc, lcfg) in
  // Negative: commented line #command="/usr/local/sbin/serverguard-witness"
  let s2 = mem + 4200 in
  let z2 = eg_sb(s2, 0, 35) + eg_put_cmdlit(s2 + 1) + eg_put_t_witness(s2 + 10) + eg_sb(s2, 45, 34) + eg_sb(s2, 46, 10) in
  let h2 = eg_scan_buf(s2, 47, tw, 35, cmdlit, cfg, sc, lcfg) in
  let s3 = mem + 4400 in
  let z3 = eg_sb(s3, 0, 32) + eg_sb(s3, 1, 9) + eg_put_t_witness(s3 + 2) + eg_sb(s3, 37, 10) in
  let h3 = eg_scan_plain_buf(s3, 38, tw, 35, cfg, sc, lcfg) in
  let s4 = mem + 4600 in
  let z4 = eg_sb(s4, 0, 32) + eg_sb(s4, 1, 35) + eg_put_t_witness(s4 + 2) + eg_sb(s4, 37, 10) in
  let h4 = eg_scan_plain_buf(s4, 38, tw, 35, cfg, sc, lcfg) in
  let s5 = mem + 4800 in
  let z5 = eg_sb(s5, 0, 127) + eg_sb(s5, 1, 69) + eg_sb(s5, 2, 76) + eg_sb(s5, 3, 70) + eg_put_t_witness(s5 + 8) in
  let p5 = eg_find(s5, 48, tw, 35, lcfg, sc) in
  let h5 = p5 >= 0 ? 1 : 0 in
  let ok = (h1 == 1 && h2 == 0 && h3 == 1 && h4 == 0 && h5 == 1) ? 1 : 0 + ((z3 + z4 + z5) & 0) in
  let w = ok == 1 ? sys_write(1, "GS_ENTRYPOINT_GUARD_SELFTEST=PASS\n", 34) : sys_write(2, "GS_ENTRYPOINT_GUARD_SELFTEST=FAIL\n", 34) in
  sys_exit(ok == 1 && w == 34 ? 0 : 1 + ((z + z1 + z2) & 0));


// --- Native zero-libc --sweep / --sweep-init support ---

effect(mmap) fn eg_hex_nibble(v:int) -> int =
  v < 10 ? (48 + v) : (87 + v);

effect(mmap) fn eg_hex32_step(acc:int, i:int, cfg:int) -> int =
  let h32 = eg_rd64(cfg, 0) in
  let dst = eg_rd64(cfg, 8) in
  let b = eg_ub(h32, i) in
  let z1 = eg_sb(dst, i << 1, eg_hex_nibble((b >> 4) & 15)) in
  let z2 = eg_sb(dst, (i << 1) + 1, eg_hex_nibble(b & 15)) in
  acc + ((z1 + z2) & 0);

effect(mmap) fn eg_copy_bytes_step(acc:int, i:int, cfg:int) -> int =
  let dst = eg_rd64(cfg, 0) in
  let src = eg_rd64(cfg, 8) in
  let z = eg_sb(dst, i, eg_ub(src, i)) in
  acc + (z & 0);

effect(mmap) fn eg_copy_bytes(dst:int, src:int, n:int, sc:int) -> int =
  let z = eg_wr64(sc, 0, dst) + eg_wr64(sc, 8, src) in
  iterate(eg_copy_bytes_step, n, 0, sc) + (z & 0);

effect(mmap) fn eg_cmp_bytes_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? acc : (
    let a = eg_rd64(cfg, 0) in
    let b = eg_rd64(cfg, 8) in
    let ba = eg_ub(a, i) in
    let bb = eg_ub(b, i) in
    ba < bb ? (0 - 1) : (ba > bb ? 1 : 0));

effect(mmap) fn eg_cmp_entry(raw:int, aoff:int, alen:int, boff:int, blen:int, sc:int) -> int =
  let m = alen < blen ? alen : blen in
  let z = eg_wr64(sc, 0, raw + aoff) + eg_wr64(sc, 8, raw + boff) in
  let r = iterate(eg_cmp_bytes_step, m, 0, sc) + (z & 0) in
  r != 0 ? r : (alen < blen ? (0 - 1) : (alen > blen ? 1 : 0));

effect(mmap) fn eg_put_str_sw(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 115) + eg_sb(p, 3, 119) +
  eg_sb(p, 4, 101) + eg_sb(p, 5, 101) + eg_sb(p, 6, 112) + eg_sb(p, 7, 0);

effect(mmap) fn eg_put_str_swi(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 115) + eg_sb(p, 3, 119) +
  eg_sb(p, 4, 101) + eg_sb(p, 5, 101) + eg_sb(p, 6, 112) + eg_sb(p, 7, 45) +
  eg_sb(p, 8, 105) + eg_sb(p, 9, 110) + eg_sb(p, 10, 105) + eg_sb(p, 11, 116) +
  eg_sb(p, 12, 0);

effect(mmap) fn eg_put_dir_gs(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 117) + eg_sb(p, 2, 115) + eg_sb(p, 3, 114) +
  eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 111) + eg_sb(p, 7, 99) +
  eg_sb(p, 8, 97) + eg_sb(p, 9, 108) + eg_sb(p, 10, 47) + eg_sb(p, 11, 108) +
  eg_sb(p, 12, 105) + eg_sb(p, 13, 98) + eg_sb(p, 14, 101) + eg_sb(p, 15, 120) +
  eg_sb(p, 16, 101) + eg_sb(p, 17, 99) + eg_sb(p, 18, 47) + eg_sb(p, 19, 103) +
  eg_sb(p, 20, 115) + eg_sb(p, 21, 0);

effect(mmap) fn eg_put_dir_sbin(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 117) + eg_sb(p, 2, 115) + eg_sb(p, 3, 114) +
  eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 111) + eg_sb(p, 7, 99) +
  eg_sb(p, 8, 97) + eg_sb(p, 9, 108) + eg_sb(p, 10, 47) + eg_sb(p, 11, 115) +
  eg_sb(p, 12, 98) + eg_sb(p, 13, 105) + eg_sb(p, 14, 110) + eg_sb(p, 15, 0);

effect(mmap) fn eg_put_m_prot(p:int) -> int =
  eg_sb(p, 0, 80) + eg_sb(p, 1, 82) + eg_sb(p, 2, 79) + eg_sb(p, 3, 84) +
  eg_sb(p, 4, 69) + eg_sb(p, 5, 67) + eg_sb(p, 6, 84) + eg_sb(p, 7, 69) +
  eg_sb(p, 8, 68) + eg_sb(p, 9, 95) + eg_sb(p, 10, 69) + eg_sb(p, 11, 78) +
  eg_sb(p, 12, 84) + eg_sb(p, 13, 82) + eg_sb(p, 14, 89) + eg_sb(p, 15, 80) +
  eg_sb(p, 16, 79) + eg_sb(p, 17, 73) + eg_sb(p, 18, 78) + eg_sb(p, 19, 84) +
  eg_sb(p, 20, 61) + eg_sb(p, 21, 49) + eg_sb(p, 22, 0);

effect(mmap) fn eg_put_m_nonex(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 110) + eg_sb(p, 2, 111) + eg_sb(p, 3, 110) +
  eg_sb(p, 4, 101) + eg_sb(p, 5, 120) + eg_sb(p, 6, 105) + eg_sb(p, 7, 115) +
  eg_sb(p, 8, 116) + eg_sb(p, 9, 101) + eg_sb(p, 10, 110) + eg_sb(p, 11, 116) +
  eg_sb(p, 12, 95) + eg_sb(p, 13, 120) + eg_sb(p, 14, 121) + eg_sb(p, 15, 122) +
  eg_sb(p, 16, 0);

effect(mmap) fn eg_put_p_base(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 118) + eg_sb(p, 2, 97) + eg_sb(p, 3, 114) +
  eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 105) + eg_sb(p, 7, 98) +
  eg_sb(p, 8, 47) + eg_sb(p, 9, 103) + eg_sb(p, 10, 115) + eg_sb(p, 11, 45) +
  eg_sb(p, 12, 101) + eg_sb(p, 13, 110) + eg_sb(p, 14, 116) + eg_sb(p, 15, 114) +
  eg_sb(p, 16, 121) + eg_sb(p, 17, 112) + eg_sb(p, 18, 111) + eg_sb(p, 19, 105) +
  eg_sb(p, 20, 110) + eg_sb(p, 21, 116) + eg_sb(p, 22, 45) + eg_sb(p, 23, 103) +
  eg_sb(p, 24, 117) + eg_sb(p, 25, 97) + eg_sb(p, 26, 114) + eg_sb(p, 27, 100) +
  eg_sb(p, 28, 47) + eg_sb(p, 29, 98) + eg_sb(p, 30, 97) + eg_sb(p, 31, 115) +
  eg_sb(p, 32, 101) + eg_sb(p, 33, 108) + eg_sb(p, 34, 105) + eg_sb(p, 35, 110) +
  eg_sb(p, 36, 101) + eg_sb(p, 37, 46) + eg_sb(p, 38, 83) + eg_sb(p, 39, 72) +
  eg_sb(p, 40, 65) + eg_sb(p, 41, 50) + eg_sb(p, 42, 53) + eg_sb(p, 43, 54) +
  eg_sb(p, 44, 83) + eg_sb(p, 45, 85) + eg_sb(p, 46, 77) + eg_sb(p, 47, 83) +
  eg_sb(p, 48, 0);

effect(mmap) fn eg_put_p_latest(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 118) + eg_sb(p, 2, 97) + eg_sb(p, 3, 114) +
  eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 105) + eg_sb(p, 7, 98) +
  eg_sb(p, 8, 47) + eg_sb(p, 9, 103) + eg_sb(p, 10, 115) + eg_sb(p, 11, 45) +
  eg_sb(p, 12, 101) + eg_sb(p, 13, 110) + eg_sb(p, 14, 116) + eg_sb(p, 15, 114) +
  eg_sb(p, 16, 121) + eg_sb(p, 17, 112) + eg_sb(p, 18, 111) + eg_sb(p, 19, 105) +
  eg_sb(p, 20, 110) + eg_sb(p, 21, 116) + eg_sb(p, 22, 45) + eg_sb(p, 23, 103) +
  eg_sb(p, 24, 117) + eg_sb(p, 25, 97) + eg_sb(p, 26, 114) + eg_sb(p, 27, 100) +
  eg_sb(p, 28, 47) + eg_sb(p, 29, 108) + eg_sb(p, 30, 97) + eg_sb(p, 31, 116) +
  eg_sb(p, 32, 101) + eg_sb(p, 33, 115) + eg_sb(p, 34, 116) + eg_sb(p, 35, 46) +
  eg_sb(p, 36, 83) + eg_sb(p, 37, 72) + eg_sb(p, 38, 65) + eg_sb(p, 39, 50) +
  eg_sb(p, 40, 53) + eg_sb(p, 41, 54) + eg_sb(p, 42, 83) + eg_sb(p, 43, 85) +
  eg_sb(p, 44, 77) + eg_sb(p, 45, 83) + eg_sb(p, 46, 0);

effect(mmap) fn eg_put_p_guard_elf(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 117) + eg_sb(p, 2, 115) + eg_sb(p, 3, 114) +
  eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 111) + eg_sb(p, 7, 99) +
  eg_sb(p, 8, 97) + eg_sb(p, 9, 108) + eg_sb(p, 10, 47) + eg_sb(p, 11, 108) +
  eg_sb(p, 12, 105) + eg_sb(p, 13, 98) + eg_sb(p, 14, 101) + eg_sb(p, 15, 120) +
  eg_sb(p, 16, 101) + eg_sb(p, 17, 99) + eg_sb(p, 18, 47) + eg_sb(p, 19, 103) +
  eg_sb(p, 20, 115) + eg_sb(p, 21, 47) + eg_sb(p, 22, 103) + eg_sb(p, 23, 115) +
  eg_sb(p, 24, 95) + eg_sb(p, 25, 101) + eg_sb(p, 26, 110) + eg_sb(p, 27, 116) +
  eg_sb(p, 28, 114) + eg_sb(p, 29, 121) + eg_sb(p, 30, 112) + eg_sb(p, 31, 111) +
  eg_sb(p, 32, 105) + eg_sb(p, 33, 110) + eg_sb(p, 34, 116) + eg_sb(p, 35, 95) +
  eg_sb(p, 36, 103) + eg_sb(p, 37, 117) + eg_sb(p, 38, 97) + eg_sb(p, 39, 114) +
  eg_sb(p, 40, 100) + eg_sb(p, 41, 46) + eg_sb(p, 42, 101) + eg_sb(p, 43, 108) +
  eg_sb(p, 44, 102) + eg_sb(p, 45, 0);

effect(mmap) fn eg_put_p_gc_elf(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 117) + eg_sb(p, 2, 115) + eg_sb(p, 3, 114) +
  eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 111) + eg_sb(p, 7, 99) +
  eg_sb(p, 8, 97) + eg_sb(p, 9, 108) + eg_sb(p, 10, 47) + eg_sb(p, 11, 108) +
  eg_sb(p, 12, 105) + eg_sb(p, 13, 98) + eg_sb(p, 14, 101) + eg_sb(p, 15, 120) +
  eg_sb(p, 16, 101) + eg_sb(p, 17, 99) + eg_sb(p, 18, 47) + eg_sb(p, 19, 103) +
  eg_sb(p, 20, 115) + eg_sb(p, 21, 47) + eg_sb(p, 22, 103) + eg_sb(p, 23, 115) +
  eg_sb(p, 24, 95) + eg_sb(p, 25, 102) + eg_sb(p, 26, 108) + eg_sb(p, 27, 101) +
  eg_sb(p, 28, 101) + eg_sb(p, 29, 116) + eg_sb(p, 30, 95) + eg_sb(p, 31, 109) +
  eg_sb(p, 32, 97) + eg_sb(p, 33, 110) + eg_sb(p, 34, 105) + eg_sb(p, 35, 102) +
  eg_sb(p, 36, 101) + eg_sb(p, 37, 115) + eg_sb(p, 38, 116) + eg_sb(p, 39, 95) +
  eg_sb(p, 40, 103) + eg_sb(p, 41, 99) + eg_sb(p, 42, 46) + eg_sb(p, 43, 101) +
  eg_sb(p, 44, 108) + eg_sb(p, 45, 102) + eg_sb(p, 46, 0);

effect(mmap) fn eg_put_p_wit(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 117) + eg_sb(p, 2, 115) + eg_sb(p, 3, 114) +
  eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 111) + eg_sb(p, 7, 99) +
  eg_sb(p, 8, 97) + eg_sb(p, 9, 108) + eg_sb(p, 10, 47) + eg_sb(p, 11, 115) +
  eg_sb(p, 12, 98) + eg_sb(p, 13, 105) + eg_sb(p, 14, 110) + eg_sb(p, 15, 47) +
  eg_sb(p, 16, 115) + eg_sb(p, 17, 101) + eg_sb(p, 18, 114) + eg_sb(p, 19, 118) +
  eg_sb(p, 20, 101) + eg_sb(p, 21, 114) + eg_sb(p, 22, 103) + eg_sb(p, 23, 117) +
  eg_sb(p, 24, 97) + eg_sb(p, 25, 114) + eg_sb(p, 26, 100) + eg_sb(p, 27, 45) +
  eg_sb(p, 28, 119) + eg_sb(p, 29, 105) + eg_sb(p, 30, 116) + eg_sb(p, 31, 110) +
  eg_sb(p, 32, 101) + eg_sb(p, 33, 115) + eg_sb(p, 34, 115) + eg_sb(p, 35, 0);

effect(mmap, fs_ro, openat, read, close) fn eg_read_all_step(acc:int, i:int, rctx:int) -> int =
  let done = eg_rd64(rctx, 24) in
  done != 0 ? acc : (
    let fd = eg_rd64(rctx, 0) in
    let buf = eg_rd64(rctx, 8) in
    let cap = eg_rd64(rctx, 16) in
    let rem = cap - acc in
    rem <= 0 ? (eg_wr64(rctx, 24, 1) & 0) + acc : (
      let n = sys_read(fd, buf + acc, rem) in
      n <= 0 ? (eg_wr64(rctx, 24, n < 0 ? 2 : 1) & 0) + acc : acc + n));

effect(mmap, fs_ro, openat, read, close) fn eg_read_all(path:int, buf:int, cap:int, rctx:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) : (
    let z = eg_wr64(rctx, 0, fd) + eg_wr64(rctx, 8, buf) + eg_wr64(rctx, 16, cap) + eg_wr64(rctx, 24, 0) in
    let tot = iterate(eg_read_all_step, 1024, 0, rctx) in
    let st = eg_rd64(rctx, 24) in
    let zc = sys_close(fd) in
    st == 2 ? (0 - 1) : (tot + ((z + zc) & 0)));

effect(mmap, fs_ro, openat, read, close) fn eg_append_sha(path:int, plen:int, sctx:int, rctx:int) -> int =
  let raw = eg_rd64(sctx, 0) in
  let rlen = eg_rd64(sctx, 8) in
  let ents = eg_rd64(sctx, 16) in
  let nents = eg_rd64(sctx, 24) in
  let sbuf = eg_rd64(sctx, 32) in
  let h32 = eg_rd64(sctx, 40) in
  let sc = eg_rd64(sctx, 48) in
  let line_len = 66 + plen + 1 in
  (nents >= 256 || rlen + line_len > 65000) ? (0 - 1) : (
    let flen = eg_read_all(path, sbuf, 2097152, rctx) in
    flen < 0 ? 0 : (
      let zd = s256f_digest_buf(sbuf, flen, h32) in
      let zc0 = eg_wr64(sc, 0, h32) + eg_wr64(sc, 8, raw + rlen) in
      let zh = iterate(eg_hex32_step, 32, 0, sc) in
      let zs = eg_sb(raw, rlen + 64, 32) + eg_sb(raw, rlen + 65, 32) in
      let zp = eg_copy_bytes(raw + rlen + 66, path, plen, sc) in
      let zn = eg_sb(raw, rlen + 66 + plen, 10) in
      let eoff = nents << 4 in
      let ze = eg_wr64(ents, eoff, rlen) + eg_wr64(ents, eoff + 8, plen) in
      let zu = eg_wr64(sctx, 8, rlen + line_len) + eg_wr64(sctx, 24, nents + 1) in
      0 + ((zd + zc0 + zh + zs + zp + zn + ze + zu) & 0)));

effect(mmap, fs_ro, openat, read, close, getdents64) fn eg_sweep_dirent_step(off:int, i:int, cfg:int) -> int =
  let dlen = eg_rd64(cfg, 8) in
  off >= dlen ? off : (
    let dbuf = eg_rd64(cfg, 0) in
    let reclen = eg_ub(dbuf, off + 16) | (eg_ub(dbuf, off + 17) << 8) in
    reclen <= 0 ? dlen : (
      let dtype = eg_ub(dbuf, off + 18) in
      let name = dbuf + off + 19 in
      let nlen = eg_cstr_len(name, 200) in
      let is_dot = (nlen == 1 && eg_ub(name, 0) == 46) ? 1 : 0 in
      let is_dd = (nlen == 2 && eg_ub(name, 0) == 46 && eg_ub(name, 1) == 46) ? 1 : 0 in
      let skip = (is_dot != 0 || is_dd != 0 || dtype == 4) ? 1 : 0 in
      let z = skip == 1 ? 0 : (
        let dirp = eg_rd64(cfg, 16) in
        let dirlen = eg_rd64(cfg, 24) in
        let fpath = eg_rd64(cfg, 32) in
        let sctx = eg_rd64(cfg, 40) in
        let rctx = eg_rd64(cfg, 48) in
        let z1 = eg_copy_bytes(fpath, dirp, dirlen, eg_rd64(sctx, 48)) in
        let z2 = eg_sb(fpath, dirlen, 47) in
        let z3 = eg_copy_bytes(fpath + dirlen + 1, name, nlen, eg_rd64(sctx, 48)) in
        let z4 = eg_sb(fpath, dirlen + 1 + nlen, 0) in
        let z5 = eg_append_sha(fpath, dirlen + 1 + nlen, sctx, rctx) in
        (z1 + z2 + z3 + z4 + z5) & 0
      ) in
      off + reclen + (z & 0)));

effect(mmap, fs_ro, openat, read, close, getdents64) fn eg_sweep_dir_chunk(acc:int, i:int, cfg:int) -> int =
  let dfd = eg_rd64(cfg, 56) in
  let dbuf = eg_rd64(cfg, 0) in
  let n = sys_getdents64(dfd, dbuf, 8192) in
  n <= 0 ? acc : (
    let z = eg_wr64(cfg, 8, n) in
    let z2 = iterate(eg_sweep_dirent_step, 512, 0, cfg) in
    acc + ((z + z2) & 0));

effect(mmap, fs_ro, openat, read, close, getdents64) fn eg_sweep_dir(dirp:int, dirlen:int, cfg:int, sctx:int, rctx:int, dbuf:int, fpath:int) -> int =
  let dfd = sys_openat(0 - 100, dirp, 65536, 0) in
  dfd < 0 ? 0 : (
    let z = eg_wr64(cfg, 0, dbuf) + eg_wr64(cfg, 16, dirp) + eg_wr64(cfg, 24, dirlen) +
            eg_wr64(cfg, 32, fpath) + eg_wr64(cfg, 40, sctx) + eg_wr64(cfg, 48, rctx) +
            eg_wr64(cfg, 56, dfd) in
    let z2 = iterate(eg_sweep_dir_chunk, 32, 0, cfg) in
    let zc = sys_close(dfd) in
    0 + ((z + z2 + zc) & 0));

effect(mmap) fn eg_sort_inner_step(acc:int, j:int, sctx:int) -> int =
  let i = eg_rd64(sctx, 64) in
  let n = eg_rd64(sctx, 24) in
  j <= i || j >= n ? acc : (
    let raw = eg_rd64(sctx, 0) in
    let ents = eg_rd64(sctx, 16) in
    let sc = eg_rd64(sctx, 48) in
    let ai = i << 4 in
    let aj = j << 4 in
    let ao = eg_rd64(ents, ai) in
    let al = eg_rd64(ents, ai + 8) in
    let bo = eg_rd64(ents, aj) in
    let bl = eg_rd64(ents, aj + 8) in
    let c = eg_cmp_entry(raw, ao + 66, al, bo + 66, bl, sc) in
    c <= 0 ? acc : (
      let z = eg_wr64(ents, ai, bo) + eg_wr64(ents, ai + 8, bl) +
              eg_wr64(ents, aj, ao) + eg_wr64(ents, aj + 8, al) in
      acc + (z & 0)));

effect(mmap) fn eg_sort_outer_step(acc:int, i:int, sctx:int) -> int =
  let n = eg_rd64(sctx, 24) in
  i >= n ? acc : (
    let z = eg_wr64(sctx, 64, i) in
    let z2 = iterate(eg_sort_inner_step, n, 0, sctx) in
    acc + ((z + z2) & 0));

effect(mmap) fn eg_emit_sorted_step(pos:int, i:int, sctx:int) -> int =
  let raw = eg_rd64(sctx, 0) in
  let ents = eg_rd64(sctx, 16) in
  let sc = eg_rd64(sctx, 48) in
  let outbuf = eg_rd64(sctx, 56) in
  let ei = i << 4 in
  let loff = eg_rd64(ents, ei) in
  let plen = eg_rd64(ents, ei + 8) in
  let llen = 66 + plen + 1 in
  let z = eg_copy_bytes(outbuf + pos, raw + loff, llen, sc) in
  pos + llen + (z & 0);

effect(mmap, fs_rw, openat, read, write, close) fn eg_write_all(path:int, buf:int, len:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, 384) in
  fd < 0 ? (0 - 1) : (
    let w = sys_write(fd, buf, len) in
    let zc = sys_close(fd) in
    w == len ? (0 + (zc & 0)) : (0 - 1));


// --- Canonical self-verifying status.json publication & --verify-status ---

effect(mmap) fn eg_put_p_status(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 118) + eg_sb(p, 2, 97) + eg_sb(p, 3, 114) +
  eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 105) + eg_sb(p, 7, 98) +
  eg_sb(p, 8, 47) + eg_sb(p, 9, 103) + eg_sb(p, 10, 115) + eg_sb(p, 11, 45) +
  eg_sb(p, 12, 101) + eg_sb(p, 13, 110) + eg_sb(p, 14, 116) + eg_sb(p, 15, 114) +
  eg_sb(p, 16, 121) + eg_sb(p, 17, 112) + eg_sb(p, 18, 111) + eg_sb(p, 19, 105) +
  eg_sb(p, 20, 110) + eg_sb(p, 21, 116) + eg_sb(p, 22, 45) + eg_sb(p, 23, 103) +
  eg_sb(p, 24, 117) + eg_sb(p, 25, 97) + eg_sb(p, 26, 114) + eg_sb(p, 27, 100) +
  eg_sb(p, 28, 47) + eg_sb(p, 29, 115) + eg_sb(p, 30, 116) + eg_sb(p, 31, 97) +
  eg_sb(p, 32, 116) + eg_sb(p, 33, 117) + eg_sb(p, 34, 115) + eg_sb(p, 35, 46) +
  eg_sb(p, 36, 106) + eg_sb(p, 37, 115) + eg_sb(p, 38, 111) + eg_sb(p, 39, 110) +
  eg_sb(p, 40, 0);

effect(mmap) fn eg_put_str_vs(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 118) + eg_sb(p, 3, 101) +
  eg_sb(p, 4, 114) + eg_sb(p, 5, 105) + eg_sb(p, 6, 102) + eg_sb(p, 7, 121) +
  eg_sb(p, 8, 45) + eg_sb(p, 9, 115) + eg_sb(p, 10, 116) + eg_sb(p, 11, 97) +
  eg_sb(p, 12, 116) + eg_sb(p, 13, 117) + eg_sb(p, 14, 115) + eg_sb(p, 15, 0);

effect(mmap) fn eg_put_j_pre(p:int) -> int =
  let z = eg_sb(p, 0, 123) + eg_sb(p, 1, 34) + eg_sb(p, 2, 115) + eg_sb(p, 3, 99) +
  eg_sb(p, 4, 104) + eg_sb(p, 5, 101) + eg_sb(p, 6, 109) + eg_sb(p, 7, 97) +
  eg_sb(p, 8, 95) + eg_sb(p, 9, 118) + eg_sb(p, 10, 101) + eg_sb(p, 11, 114) +
  eg_sb(p, 12, 115) + eg_sb(p, 13, 105) + eg_sb(p, 14, 111) + eg_sb(p, 15, 110) +
  eg_sb(p, 16, 34) + eg_sb(p, 17, 58) + eg_sb(p, 18, 49) + eg_sb(p, 19, 44) +
  eg_sb(p, 20, 34) + eg_sb(p, 21, 115) + eg_sb(p, 22, 116) + eg_sb(p, 23, 97) +
  eg_sb(p, 24, 116) + eg_sb(p, 25, 117) + eg_sb(p, 26, 115) + eg_sb(p, 27, 34) +
  eg_sb(p, 28, 58) + eg_sb(p, 29, 34) in 30 + (z & 0);

effect(mmap) fn eg_put_j_ent(p:int) -> int =
  let z = eg_sb(p, 0, 34) + eg_sb(p, 1, 44) + eg_sb(p, 2, 34) + eg_sb(p, 3, 101) +
  eg_sb(p, 4, 110) + eg_sb(p, 5, 116) + eg_sb(p, 6, 114) + eg_sb(p, 7, 105) +
  eg_sb(p, 8, 101) + eg_sb(p, 9, 115) + eg_sb(p, 10, 34) + eg_sb(p, 11, 58) in 12 + (z & 0);

effect(mmap) fn eg_put_j_rsha(p:int) -> int =
  let z = eg_sb(p, 0, 44) + eg_sb(p, 1, 34) + eg_sb(p, 2, 114) + eg_sb(p, 3, 101) +
  eg_sb(p, 4, 103) + eg_sb(p, 5, 105) + eg_sb(p, 6, 115) + eg_sb(p, 7, 116) +
  eg_sb(p, 8, 114) + eg_sb(p, 9, 121) + eg_sb(p, 10, 95) + eg_sb(p, 11, 115) +
  eg_sb(p, 12, 104) + eg_sb(p, 13, 97) + eg_sb(p, 14, 50) + eg_sb(p, 15, 53) +
  eg_sb(p, 16, 54) + eg_sb(p, 17, 34) + eg_sb(p, 18, 58) + eg_sb(p, 19, 34) in 20 + (z & 0);

effect(mmap) fn eg_put_j_bsha(p:int) -> int =
  let z = eg_sb(p, 0, 34) + eg_sb(p, 1, 44) + eg_sb(p, 2, 34) + eg_sb(p, 3, 98) +
  eg_sb(p, 4, 97) + eg_sb(p, 5, 115) + eg_sb(p, 6, 101) + eg_sb(p, 7, 108) +
  eg_sb(p, 8, 105) + eg_sb(p, 9, 110) + eg_sb(p, 10, 101) + eg_sb(p, 11, 95) +
  eg_sb(p, 12, 115) + eg_sb(p, 13, 104) + eg_sb(p, 14, 97) + eg_sb(p, 15, 50) +
  eg_sb(p, 16, 53) + eg_sb(p, 17, 54) + eg_sb(p, 18, 34) + eg_sb(p, 19, 58) +
  eg_sb(p, 20, 34) in 21 + (z & 0);

effect(mmap) fn eg_put_j_end(p:int) -> int =
  let z = eg_sb(p, 0, 34) + eg_sb(p, 1, 125) + eg_sb(p, 2, 10) in 3 + (z & 0);

effect(mmap) fn eg_put_j_ok(p:int) -> int =
  let z = eg_sb(p, 0, 79) + eg_sb(p, 1, 75) in 2 + (z & 0);

effect(mmap) fn eg_put_j_init(p:int) -> int =
  let z = eg_sb(p, 0, 66) + eg_sb(p, 1, 65) + eg_sb(p, 2, 83) + eg_sb(p, 3, 69) +
  eg_sb(p, 4, 76) + eg_sb(p, 5, 73) + eg_sb(p, 6, 78) + eg_sb(p, 7, 69) +
  eg_sb(p, 8, 95) + eg_sb(p, 9, 73) + eg_sb(p, 10, 78) + eg_sb(p, 11, 73) +
  eg_sb(p, 12, 84) in 13 + (z & 0);

effect(mmap) fn eg_put_j_drift(p:int) -> int =
  let z = eg_sb(p, 0, 68) + eg_sb(p, 1, 82) + eg_sb(p, 2, 73) + eg_sb(p, 3, 70) +
  eg_sb(p, 4, 84) in 5 + (z & 0);

effect(mmap) fn eg_wr_dec_u(dst:int, v:int) -> int =
  v >= 100 ? (
    let z = eg_sb(dst, 0, 48 + (v / 100)) +
            eg_sb(dst, 1, 48 + ((v / 10) % 10)) +
            eg_sb(dst, 2, 48 + (v % 10)) in
    3 + (z & 0)
  ) : (
    v >= 10 ? (
      let z = eg_sb(dst, 0, 48 + (v / 10)) +
              eg_sb(dst, 1, 48 + (v % 10)) in
      2 + (z & 0)
    ) : (
      let z = eg_sb(dst, 0, 48 + v) in
      1 + (z & 0)
    )
  );

effect(mmap) fn eg_build_status_json(jbuf:int, st:int, nents:int, rhex:int, bhex:int, sc:int) -> int =
  let o1 = eg_put_j_pre(jbuf) in
  let o2 = o1 + (st == 0 ? eg_put_j_ok(jbuf + o1) : (st == 1 ? eg_put_j_init(jbuf + o1) : eg_put_j_drift(jbuf + o1))) in
  let o3 = o2 + eg_put_j_ent(jbuf + o2) in
  let o4 = o3 + eg_wr_dec_u(jbuf + o3, nents) in
  let o5 = o4 + eg_put_j_rsha(jbuf + o4) in
  let z1 = eg_copy_bytes(jbuf + o5, rhex, 64, sc) in
  let o6 = o5 + 64 in
  let o7 = o6 + eg_put_j_bsha(jbuf + o6) in
  let z2 = eg_copy_bytes(jbuf + o7, bhex, 64, sc) in
  let o8 = o7 + 64 in
  let o9 = o8 + eg_put_j_end(jbuf + o8) in
  o9 + ((z1 + z2) & 0);

effect(mmap, fs_ro, openat, read, write, close, exit_group) fn eg_verify_status(mem:int) -> int =
  let big = sys_mmap_rw(262144) in
  let sc = mem + 80 in
  let lcfg = mem + 128 in
  let pbase = mem + 540928 in
  let plat = mem + 541008 in
  let pstat = mem + 541288 in
  let rctx = mem + 541408 in
  let h32 = mem + 541552 in
  let rhex = mem + 541584 in
  let bhex = mem + 541648 in
  let bbuf = big in
  let lbuf = big + 65536 in
  let sbuf = big + 131072 in
  let zp = eg_put_p_base(pbase) + eg_put_p_latest(plat) + eg_put_p_status(pstat) in
  let blen = eg_read_all(pbase, bbuf, 65536, rctx) in
  let llen = eg_read_all(plat, lbuf, 65536, rctx) in
  let slen = eg_read_all(pstat, sbuf, 65536, rctx) in
  (blen <= 0 || llen <= 0 || slen <= 0) ? (
    let wf = sys_write(2, "GS_ENTRYPOINT_STATUS=MISSING\n", 29) in
    sys_exit(78 + ((zp + wf) & 0))
  ) : (
    let zhr = s256f_digest_buf(lbuf, llen, h32) + eg_wr64(sc, 0, h32) + eg_wr64(sc, 8, rhex) + iterate(eg_hex32_step, 32, 0, sc) in
    let zhb = s256f_digest_buf(bbuf, blen, h32) + eg_wr64(sc, 0, h32) + eg_wr64(sc, 8, bhex) + iterate(eg_hex32_step, 32, 0, sc) in
    let eq_bl = (blen == llen && eg_streq_n(bbuf, lbuf, llen, sc) == 1) ? 1 : 0 in
    let pr = eg_find(sbuf, slen, rhex, 64, lcfg, sc) in
    let pb = eg_find(sbuf, slen, bhex, 64, lcfg, sc) in
    let ok = (eq_bl == 1 && pr >= 0 && pb >= 0) ? 1 : 0 in
    let w = ok == 1 ? sys_write(1, "GS_ENTRYPOINT_STATUS=OK\n", 24) : sys_write(2, "GS_ENTRYPOINT_STATUS=FAIL\n", 26) in
    sys_exit(ok == 1 && w == 24 ? 0 : 78 + ((zhr + zhb) & 0))
  );

effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, exit_group) fn eg_sweep(mem:int, force_init:int) -> int =
  let big = sys_mmap_rw(2359296) in
  let sc = mem + 80 in
  let cfg = mem + 0 in
  let lcfg = mem + 128 in
  let dctx = mem + 896 in
  let fpath = mem + 1024 in
  let dbuf = mem + 2048 in
  let buf2 = mem + 16384 in
  let p1 = mem + 384 in
  let p2 = mem + 448 in
  let p3 = mem + 512 in
  let pcrontab = mem + 736 in
  let prcron = mem + 768 in
  let pcrond = mem + 816 in
  let pudev = mem + 848 in
  let dgs = mem + 540672 in
  let dsbin = mem + 540736 in
  let mprot = mem + 540800 in
  let mnonex = mem + 540864 in
  let pbase = mem + 540928 in
  let plat = mem + 541008 in
  let pge = mem + 541088 in
  let pgc = mem + 541168 in
  let pwit = mem + 541248 in
  let sctx = mem + 541328 in
  let rctx = mem + 541408 in
  let swcfg = mem + 541472 in
  let pstat = mem + 541288 in
  let h32 = mem + 541552 in
  let rhex = mem + 541584 in
  let bhex = mem + 541648 in
  let jbuf = mem + 541712 in
  let ents = mem + 542208 in
  let rawbuf = big in
  let outbuf = big + 65536 in
  let bbuf = big + 131072 in
  let sbuf = big + 196608 in
  let zp = eg_put_dir_gs(dgs) + eg_put_dir_sbin(dsbin) + eg_put_m_prot(mprot) +
           eg_put_m_nonex(mnonex) + eg_put_p_base(pbase) + eg_put_p_latest(plat) +
           eg_put_p_guard_elf(pge) + eg_put_p_gc_elf(pgc) + eg_put_p_wit(pwit) + eg_put_p_status(pstat) in
  let zd1 = eg_wr64(dctx, 0, dbuf) + eg_wr64(dctx, 32, fpath) + eg_wr64(dctx, 40, buf2) +
            eg_wr64(dctx, 48, mprot) + eg_wr64(dctx, 56, 22) + eg_wr64(dctx, 64, cfg) +
            eg_wr64(dctx, 72, sc) + eg_wr64(dctx, 80, lcfg) in
  let hgs = eg_scan_elf_dir(dgs, 21, dctx) in
  let zd2 = eg_wr64(dctx, 48, mnonex) + eg_wr64(dctx, 56, 16) in
  let hsb = eg_scan_elf_dir(dsbin, 15, dctx) in
  (hgs != 1 || hsb != 0) ? (
    let wf = sys_write(2, "GS_ENTRYPOINT_SWEEP=SCAN_FAIL\n", 30) in
    sys_exit(78 + ((zp + zd1 + zd2 + wf) & 0))
  ) : (
    let zs = eg_wr64(sctx, 0, rawbuf) + eg_wr64(sctx, 8, 0) + eg_wr64(sctx, 16, ents) +
             eg_wr64(sctx, 24, 0) + eg_wr64(sctx, 32, sbuf) + eg_wr64(sctx, 40, h32) +
             eg_wr64(sctx, 48, sc) + eg_wr64(sctx, 56, outbuf) in
    let za = eg_append_sha(pcrontab, 12, sctx, rctx) +
             eg_append_sha(prcron, 28, sctx, rctx) +
             eg_append_sha(p1, eg_cstr_len(p1, 64), sctx, rctx) +
             eg_append_sha(p2, eg_cstr_len(p2, 64), sctx, rctx) +
             eg_append_sha(p3, eg_cstr_len(p3, 64), sctx, rctx) +
             eg_append_sha(pge, 45, sctx, rctx) +
             eg_append_sha(pgc, 46, sctx, rctx) +
             eg_append_sha(pwit, 35, sctx, rctx) in
    let zd = eg_sweep_dir(pcrond, 11, swcfg, sctx, rctx, dbuf, fpath) +
             eg_sweep_dir(pudev, 17, swcfg, sctx, rctx, dbuf, fpath) in
    let nents = eg_rd64(sctx, 24) in
    let zso = iterate(eg_sort_outer_step, nents, 0, sctx) in
    let outlen = iterate(eg_emit_sorted_step, nents, 0, sctx) in
    let zwl = eg_write_all(plat, outbuf, outlen) in
    zwl != 0 ? (
      let wf = sys_write(2, "GS_ENTRYPOINT_SWEEP=WRITE_FAIL\n", 31) in
      sys_exit(78 + ((zs + za + zd + zso + wf) & 0))
    ) : (
      let blen = eg_read_all(pbase, bbuf, 65536, rctx) in
      let zhr = s256f_digest_buf(outbuf, outlen, h32) + eg_wr64(sc, 0, h32) + eg_wr64(sc, 8, rhex) + iterate(eg_hex32_step, 32, 0, sc) in
      (force_init == 1 || blen < 0) ? (
        let zwb = eg_write_all(pbase, outbuf, outlen) in
        let jlen = eg_build_status_json(jbuf, 1, nents, rhex, rhex, sc) in
        let zws = eg_write_all(pstat, jbuf, jlen) in
        let w = (zwb == 0 && zws == 0) ? sys_write(1, "GS_ENTRYPOINT_SWEEP=BASELINE_INIT\n", 34) : sys_write(2, "GS_ENTRYPOINT_SWEEP=WRITE_FAIL\n", 31) in
        sys_exit(zwb == 0 && zws == 0 && w == 34 ? 0 : 78 + (zhr & 0))
      ) : (
        let zhb = s256f_digest_buf(bbuf, blen, h32) + eg_wr64(sc, 0, h32) + eg_wr64(sc, 8, bhex) + iterate(eg_hex32_step, 32, 0, sc) in
        let eq = (blen == outlen && eg_streq_n(bbuf, outbuf, outlen, sc) == 1) ? 1 : 0 in
        let jlen = eg_build_status_json(jbuf, eq == 1 ? 0 : 2, nents, rhex, bhex, sc) in
        let zws = eg_write_all(pstat, jbuf, jlen) in
        let w = (eq == 1 && zws == 0) ? sys_write(1, "GS_ENTRYPOINT_SWEEP=OK\n", 23) : sys_write(2, "GS_ENTRYPOINT_SWEEP=DRIFT\n", 26) in
        sys_exit(eq == 1 && zws == 0 && w == 23 ? 0 : 78 + ((zhr + zhb) & 0))
      )
    )
  );

effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(1048576) in
  let cmdlit = mem + 256 in
  let stlit = mem + 288 in
  let cflit = mem + 320 in
  let p1 = mem + 384 in
  let p2 = mem + 448 in
  let p3 = mem + 512 in
  let tw = mem + 576 in
  let tp = mem + 640 in
  let cfg = mem + 0 in
  let sc = mem + 80 in
  let lcfg = mem + 128 in
  let buf = mem + 4096 in
  let z = eg_put_cmdlit(cmdlit) + eg_put_selftest(stlit) + eg_put_checkflag(cflit) +
          eg_put_p1(p1) + eg_put_p2(p2) + eg_put_p3(p3) + eg_put_t_witness(tw) + eg_put_t_proxy(tp) in
  let argc = cli_argc() in
  let hlit = mem + 1312 in
  let shlit = mem + 1328 in
  let zhl = eg_sb(hlit, 0, 45) + eg_sb(hlit, 1, 45) + eg_sb(hlit, 2, 104) + eg_sb(hlit, 3, 101) +
            eg_sb(hlit, 4, 108) + eg_sb(hlit, 5, 112) + eg_sb(hlit, 6, 0) +
            eg_sb(shlit, 0, 45) + eg_sb(shlit, 1, 104) + eg_sb(shlit, 2, 0) in
  let is_help = (argc == 2 && (eg_streq_n(cli_argv_ptr(1), hlit, 6, sc) == 1 || eg_streq_n(cli_argv_ptr(1), shlit, 2, sc) == 1)) ? 1 : 0 in
  is_help == 1 ? (
    let wh = sys_write(1, "Usage: gs_entrypoint_guard [--selftest|--verify-status|--sweep|--sweep-init|--check-protected <path>|--scan-elf <elf_or_dir> <target>|--help]\n", 142) in
    sys_exit(wh == 142 ? 0 : 1 + ((z + zhl) & 0))
  ) : (
  let is_st = argc >= 2 ? eg_streq_n(cli_argv_ptr(1), stlit, 10, sc) : 0 in
  is_st == 1 ? (argc == 2 ? eg_selftest(mem) : (let we = sys_write(2, "GS_ENTRYPOINT_GUARD=ERR reason=invalid_args\n", 44) in sys_exit(2 + (we & 0)))) : (
    let selit = mem + 704 in
    let pcrontab = mem + 736 in
    let prcron = mem + 768 in
    let pcrond = mem + 816 in
    let pudev = mem + 848 in
    let dctx = mem + 896 in
    let fpath = mem + 1024 in
    let dbuf = mem + 2048 in
    let buf2 = mem + 16384 in
    let zx = eg_put_scanelf(selit) + eg_put_crontab(pcrontab) + eg_put_rcron(prcron) + eg_put_crond(pcrond) + eg_put_udev(pudev) in
    let swlit = mem + 1216 in
    let swilit = mem + 1248 in
    let zsw = eg_put_str_sw(swlit) + eg_put_str_swi(swilit) in
    let is_swi = argc >= 2 ? eg_streq_n(cli_argv_ptr(1), swilit, 13, sc) : 0 in
    let is_sw = argc >= 2 ? eg_streq_n(cli_argv_ptr(1), swlit, 8, sc) : 0 in
    let vslit = mem + 1280 in
    let zvsl = eg_put_str_vs(vslit) in
    let is_vs = argc >= 2 ? eg_streq_n(cli_argv_ptr(1), vslit, 16, sc) : 0 in
    is_vs == 1 ? (argc == 2 ? eg_verify_status(mem) + ((zvsl + zsw + zx) & 0) : (let we = sys_write(2, "GS_ENTRYPOINT_GUARD=ERR reason=invalid_args\n", 44) in sys_exit(2 + (we & 0)))) : (
    (is_swi == 1 || is_sw == 1) ? (argc == 2 ? eg_sweep(mem, is_swi) + ((zvsl + zsw + zx) & 0) : (let we = sys_write(2, "GS_ENTRYPOINT_GUARD=ERR reason=invalid_args\n", 44) in sys_exit(2 + (we & 0)))) : (
    let is_se = argc >= 2 ? eg_streq_n(cli_argv_ptr(1), selit, 10, sc) : 0 in
    is_se == 1 && argc != 4 ? (let we = sys_write(2, "GS_ENTRYPOINT_GUARD=ERR reason=invalid_args\n", 44) in sys_exit(2 + (we & 0))) : (
    is_se == 1 ? (
      let elfp = cli_argv_ptr(2) in
      let tgt = cli_argv_ptr(3) in
      let tlen = eg_cstr_len(tgt, 200) in
      let dfd = sys_openat(0 - 100, elfp, 65536, 0) in
      let hit = dfd >= 0 ? (
        let zcl = sys_close(dfd) in
        let elen = eg_cstr_len(elfp, 200) in
        let zd2 = eg_wr64(dctx, 0, dbuf) + eg_wr64(dctx, 32, fpath) + eg_wr64(dctx, 40, buf2) +
                  eg_wr64(dctx, 48, tgt) + eg_wr64(dctx, 56, tlen) + eg_wr64(dctx, 64, cfg) +
                  eg_wr64(dctx, 72, sc) + eg_wr64(dctx, 80, lcfg) in
        eg_scan_elf_dir(elfp, elen, dctx) + ((zcl + zd2) & 0)
      ) : eg_scan_elf_file(elfp, buf2, tgt, tlen, lcfg, sc) in
      let w = hit == 1 ? sys_write(1, "PROTECTED_ENTRYPOINT=1\n", 23) : sys_write(1, "PROTECTED_ENTRYPOINT=0\n", 23) in
      sys_exit(hit == 1 ? 78 : (w == 23 ? 0 : 1 + ((z + zx) & 0)))
    ) : (
    let is_cf = argc >= 2 ? eg_streq_n(cli_argv_ptr(1), cflit, 17, sc) : 0 in
    is_cf == 1 && argc != 3 ? (let we = sys_write(2, "GS_ENTRYPOINT_GUARD=ERR reason=invalid_args\n", 44) in sys_exit(2 + (we & 0))) : (
    is_cf == 1 ? (
      let tgt = cli_argv_ptr(2) in
      let tlen = eg_cstr_len(tgt, 200) in
      let zd = eg_wr64(dctx, 0, dbuf) + eg_wr64(dctx, 32, fpath) + eg_wr64(dctx, 40, buf2) +
               eg_wr64(dctx, 48, tgt) + eg_wr64(dctx, 56, tlen) + eg_wr64(dctx, 64, cfg) +
               eg_wr64(dctx, 72, sc) + eg_wr64(dctx, 80, lcfg) in
      let h1 = eg_scan_file(p1, buf2, tgt, tlen, cmdlit, cfg, sc, lcfg) in
      let h2 = eg_scan_file(p2, buf2, tgt, tlen, cmdlit, cfg, sc, lcfg) in
      let h3 = eg_scan_file(p3, buf2, tgt, tlen, cmdlit, cfg, sc, lcfg) in
      let hc1 = eg_scan_plain_file(pcrontab, buf2, tgt, tlen, cfg, sc, lcfg) in
      let hc2 = eg_scan_plain_file(prcron, buf2, tgt, tlen, cfg, sc, lcfg) in
      let hcd = eg_scan_dir(pcrond, 11, dctx) in
      let huv = eg_scan_dir(pudev, 17, dctx) in
      let prot = (h1 != 0 || h2 != 0 || h3 != 0 || hc1 != 0 || hc2 != 0 || hcd != 0 || huv != 0) ? 1 : 0 in
      let w = prot == 1 ? sys_write(1, "PROTECTED_ENTRYPOINT=1\n", 23) : sys_write(1, "PROTECTED_ENTRYPOINT=0\n", 23) in
      sys_exit(prot == 1 ? 78 : (w == 23 ? 0 : 1 + ((z + zx + zd) & 0)))
    ) : argc >= 2 ? (
      let we = sys_write(2, "GS_ENTRYPOINT_GUARD=ERR reason=invalid_args\n", 44) in
      sys_exit(2 + ((we + z + zx + zsw + zvsl + zhl) & 0))
    ) : (
      let hw1 = eg_scan_file(p1, buf, tw, 35, cmdlit, cfg, sc, lcfg) in
      let hw3 = eg_scan_file(p3, buf, tw, 35, cmdlit, cfg, sc, lcfg) in
      let hp2 = eg_scan_file(p2, buf, tp, 44, cmdlit, cfg, sc, lcfg) in
      let hw = (hw1 != 0 || hw3 != 0) ? 1 : 0 in
      let hp = hp2 != 0 ? 1 : 0 in
      let w = hw == 1 ? (
        hp == 1 ? sys_write(1, "{\"schema_version\":1,\"witness_forced_cmd\":1,\"proxy_forced_cmd\":1}\n", 65) :
                  sys_write(1, "{\"schema_version\":1,\"witness_forced_cmd\":1,\"proxy_forced_cmd\":0}\n", 65)
      ) : (
        hp == 1 ? sys_write(1, "{\"schema_version\":1,\"witness_forced_cmd\":0,\"proxy_forced_cmd\":1}\n", 65) :
                  sys_write(1, "{\"schema_version\":1,\"witness_forced_cmd\":0,\"proxy_forced_cmd\":0}\n", 65)
      ) in
      sys_exit(w == 65 ? 0 : 1 + ((z + zx) & 0))
    ))))))));
