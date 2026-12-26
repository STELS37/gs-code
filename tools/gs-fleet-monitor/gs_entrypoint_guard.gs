// tools/gs-fleet-monitor/gs_entrypoint_guard.gs
// Pure-GS zero-libc hidden entry-point registry guard (read-only).
// Prevents zero-caller cleanup waves from removing active SSH forced-command targets.
// Modes:
//   --selftest
//   --check-protected <candidate_path>   (exit 78 if protected, 0 if unreferenced)
//   (no args)                            (JSON audit of host authorized_keys forced commands)

effect(mmap) fn eg_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn eg_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn eg_rd64(b:int, o:int) -> int = buf_u64(b, o);
effect(mmap) fn eg_wr64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);

effect(mmap)
fn eg_cstr_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (eg_ub(p, i) == 0 ? i : (0 - 1));

effect(mmap)
fn eg_cstr_len(p:int, cap:int) -> int =
  let r = iterate(eg_cstr_step, cap, 0 - 1, p) in
  r < 0 ? cap : r;

effect(mmap)
fn eg_streq_step(acc:int, i:int, cfg:int) -> int =
  acc == 0 ? 0 : (
    let a = eg_rd64(cfg, 0) in
    let b = eg_rd64(cfg, 8) in
    eg_ub(a, i) == eg_ub(b, i) ? 1 : 0);

effect(mmap)
fn eg_streq_n(a:int, b:int, n:int, sc:int) -> int =
  let z = eg_wr64(sc, 0, a) + eg_wr64(sc, 8, b) in
  iterate(eg_streq_step, n, 1, sc) + (z & 0);

effect(mmap)
fn eg_match_at_step(acc:int, i:int, cfg:int) -> int =
  acc == 0 ? 0 : (
    let hay = eg_rd64(cfg, 0) in
    let pos = eg_rd64(cfg, 8) in
    let ndl = eg_rd64(cfg, 16) in
    eg_ub(hay, pos + i) == eg_ub(ndl, i) ? 1 : 0);

effect(mmap)
fn eg_match_at(hay:int, pos:int, ndl:int, nlen:int, sc:int) -> int =
  let z = eg_wr64(sc, 0, hay) + eg_wr64(sc, 8, pos) + eg_wr64(sc, 16, ndl) in
  iterate(eg_match_at_step, nlen, 1, sc) + (z & 0);

effect(mmap)
fn eg_find_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (
    let hay = eg_rd64(cfg, 0) in
    let ndl = eg_rd64(cfg, 8) in
    let nlen = eg_rd64(cfg, 16) in
    let sc = eg_rd64(cfg, 24) in
    eg_match_at(hay, i, ndl, nlen, sc) == 1 ? i : (0 - 1));

effect(mmap)
fn eg_find(hay:int, hlen:int, ndl:int, nlen:int, cfg:int, sc:int) -> int =
  (nlen <= 0 || hlen < nlen) ? (0 - 1) : (
    let z = eg_wr64(cfg, 0, hay) + eg_wr64(cfg, 8, ndl) + eg_wr64(cfg, 16, nlen) + eg_wr64(cfg, 24, sc) in
    iterate(eg_find_step, hlen - nlen + 1, 0 - 1, cfg) + (z & 0));

// Returns 1 if active (non-commented) line contains `command="` followed by needle
effect(mmap)
fn eg_line_has_cmd_target(line:int, llen:int, ndl:int, nlen:int, cmdlit:int, cfg:int, sc:int) -> int =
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
effect(mmap)
fn eg_put_cmdlit(p:int) -> int = // command="
  let z = eg_sb(p, 0, 99) + eg_sb(p, 1, 111) + eg_sb(p, 2, 109) + eg_sb(p, 3, 109) +
          eg_sb(p, 4, 97) + eg_sb(p, 5, 110) + eg_sb(p, 6, 100) + eg_sb(p, 7, 61) +
          eg_sb(p, 8, 34) + eg_sb(p, 9, 0) in z & 0;

effect(mmap)
fn eg_put_p1(p:int) -> int = // /var/lib/serverguard-witness/.ssh/authorized_keys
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

effect(mmap)
fn eg_put_p2(p:int) -> int = // /etc/ssh/authorized_keys/myvpnops
  let z = eg_sb(p, 0, 47) + eg_sb(p, 1, 101) + eg_sb(p, 2, 116) + eg_sb(p, 3, 99) +
          eg_sb(p, 4, 47) + eg_sb(p, 5, 115) + eg_sb(p, 6, 115) + eg_sb(p, 7, 104) +
          eg_sb(p, 8, 47) + eg_sb(p, 9, 97) + eg_sb(p, 10, 117) + eg_sb(p, 11, 116) +
          eg_sb(p, 12, 104) + eg_sb(p, 13, 111) + eg_sb(p, 14, 114) + eg_sb(p, 15, 105) +
          eg_sb(p, 16, 122) + eg_sb(p, 17, 101) + eg_sb(p, 18, 100) + eg_sb(p, 19, 95) +
          eg_sb(p, 20, 107) + eg_sb(p, 21, 101) + eg_sb(p, 22, 121) + eg_sb(p, 23, 115) +
          eg_sb(p, 24, 47) + eg_sb(p, 25, 109) + eg_sb(p, 26, 121) + eg_sb(p, 27, 118) +
          eg_sb(p, 28, 112) + eg_sb(p, 29, 110) + eg_sb(p, 30, 111) + eg_sb(p, 31, 112) +
          eg_sb(p, 32, 115) + eg_sb(p, 33, 0) in z & 0;

effect(mmap)
fn eg_put_p3(p:int) -> int = // /root/.ssh/authorized_keys
  let z = eg_sb(p, 0, 47) + eg_sb(p, 1, 114) + eg_sb(p, 2, 111) + eg_sb(p, 3, 111) +
          eg_sb(p, 4, 116) + eg_sb(p, 5, 47) + eg_sb(p, 6, 46) + eg_sb(p, 7, 115) +
          eg_sb(p, 8, 115) + eg_sb(p, 9, 104) + eg_sb(p, 10, 47) + eg_sb(p, 11, 97) +
          eg_sb(p, 12, 117) + eg_sb(p, 13, 116) + eg_sb(p, 14, 104) + eg_sb(p, 15, 111) +
          eg_sb(p, 16, 114) + eg_sb(p, 17, 105) + eg_sb(p, 18, 122) + eg_sb(p, 19, 101) +
          eg_sb(p, 20, 100) + eg_sb(p, 21, 95) + eg_sb(p, 22, 107) + eg_sb(p, 23, 101) +
          eg_sb(p, 24, 121) + eg_sb(p, 25, 115) + eg_sb(p, 26, 0) in z & 0;

effect(mmap)
fn eg_put_t_witness(p:int) -> int = // /usr/local/sbin/serverguard-witness
  let z = eg_sb(p, 0, 47) + eg_sb(p, 1, 117) + eg_sb(p, 2, 115) + eg_sb(p, 3, 114) +
          eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 111) + eg_sb(p, 7, 99) +
          eg_sb(p, 8, 97) + eg_sb(p, 9, 108) + eg_sb(p, 10, 47) + eg_sb(p, 11, 115) +
          eg_sb(p, 12, 98) + eg_sb(p, 13, 105) + eg_sb(p, 14, 110) + eg_sb(p, 15, 47) +
          eg_sb(p, 16, 115) + eg_sb(p, 17, 101) + eg_sb(p, 18, 114) + eg_sb(p, 19, 118) +
          eg_sb(p, 20, 101) + eg_sb(p, 21, 114) + eg_sb(p, 22, 103) + eg_sb(p, 23, 117) +
          eg_sb(p, 24, 97) + eg_sb(p, 25, 114) + eg_sb(p, 26, 100) + eg_sb(p, 27, 45) +
          eg_sb(p, 28, 119) + eg_sb(p, 29, 105) + eg_sb(p, 30, 116) + eg_sb(p, 31, 110) +
          eg_sb(p, 32, 101) + eg_sb(p, 33, 115) + eg_sb(p, 34, 115) + eg_sb(p, 35, 0) in z & 0;

effect(mmap)
fn eg_put_t_proxy(p:int) -> int = // /usr/local/libexec/myvpn-fleet-proxy-command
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

effect(mmap)
fn eg_put_selftest(p:int) -> int = // --selftest
  let z = eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 115) + eg_sb(p, 3, 101) +
          eg_sb(p, 4, 108) + eg_sb(p, 5, 102) + eg_sb(p, 6, 116) + eg_sb(p, 7, 101) +
          eg_sb(p, 8, 115) + eg_sb(p, 9, 116) + eg_sb(p, 10, 0) in z & 0;

effect(mmap)
fn eg_put_checkflag(p:int) -> int = // --check-protected
  let z = eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 99) + eg_sb(p, 3, 104) +
          eg_sb(p, 4, 101) + eg_sb(p, 5, 99) + eg_sb(p, 6, 107) + eg_sb(p, 7, 45) +
          eg_sb(p, 8, 112) + eg_sb(p, 9, 114) + eg_sb(p, 10, 111) + eg_sb(p, 11, 116) +
          eg_sb(p, 12, 101) + eg_sb(p, 13, 99) + eg_sb(p, 14, 116) + eg_sb(p, 15, 101) +
          eg_sb(p, 16, 100) + eg_sb(p, 17, 0) in z & 0;

effect(mmap)
fn eg_scan_buf_step(acc:int, i:int, cfg:int) -> int =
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

effect(mmap)
fn eg_scan_buf(buf:int, blen:int, ndl:int, nlen:int, cmdlit:int, cfg:int, sc:int, lcfg:int) -> int =
  blen <= 0 ? 0 : (
    let z = eg_wr64(cfg, 0, buf) + eg_wr64(cfg, 8, blen) + eg_wr64(cfg, 16, ndl) +
            eg_wr64(cfg, 24, nlen) + eg_wr64(cfg, 32, cmdlit) + eg_wr64(cfg, 40, sc) +
            eg_wr64(cfg, 48, lcfg) + eg_wr64(cfg, 56, 0) + eg_wr64(cfg, 64, 0) in
    iterate(eg_scan_buf_step, blen, 0, cfg) + (z & 0));

effect(mmap, fs_ro, openat, read, close)
fn eg_scan_file(path:int, buf:int, ndl:int, nlen:int, cmdlit:int, cfg:int, sc:int, lcfg:int) -> int =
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

effect(mmap)
fn eg_line_has_plain_target(line:int, llen:int, ndl:int, nlen:int, cfg:int, sc:int) -> int =
  llen <= 0 ? 0 : (
    let ws = eg_first_non_ws(line, llen, sc) in
    ws >= llen ? 0 : (
      let c0 = eg_ub(line, ws) in
      (c0 == 35 || c0 == 10 || c0 == 0) ? 0 : (
        let tp = eg_find(line + ws, llen - ws, ndl, nlen, cfg, sc) in
        tp >= 0 ? 1 : 0)));

effect(mmap)
fn eg_scan_plain_step(acc:int, i:int, cfg:int) -> int =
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

effect(mmap)
fn eg_scan_plain_buf(buf:int, blen:int, ndl:int, nlen:int, cfg:int, sc:int, lcfg:int) -> int =
  blen <= 0 ? 0 : (
    let z = eg_wr64(cfg, 0, buf) + eg_wr64(cfg, 8, blen) + eg_wr64(cfg, 16, ndl) +
            eg_wr64(cfg, 24, nlen) + eg_wr64(cfg, 40, sc) + eg_wr64(cfg, 48, lcfg) +
            eg_wr64(cfg, 56, 0) + eg_wr64(cfg, 64, 0) in
    iterate(eg_scan_plain_step, blen, 0, cfg) + (z & 0));

effect(mmap, fs_ro, openat, read, close)
fn eg_scan_plain_file(path:int, buf:int, ndl:int, nlen:int, cfg:int, sc:int, lcfg:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 : (
    let nr = sys_read(fd, buf, 32767) in
    let cl = sys_close(fd) in
    nr <= 0 ? (0 + (cl & 0)) : (
      let z = eg_sb(buf, nr, 0) in
      eg_scan_plain_buf(buf, nr, ndl, nlen, cfg, sc, lcfg) + ((cl + z) & 0)));

effect(mmap, fs_ro, openat, read, close)
fn eg_scan_elf_file(path:int, buf:int, ndl:int, nlen:int, lcfg:int, sc:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 : (
    let nr = sys_read(fd, buf, 524288) in
    let cl = sys_close(fd) in
    (nr < 4 || nlen <= 0) ? (0 + (cl & 0)) : (
      let is_elf = (eg_ub(buf, 0) == 127 && eg_ub(buf, 1) == 69 && eg_ub(buf, 2) == 76 && eg_ub(buf, 3) == 70) ? 1 : 0 in
      is_elf == 0 ? (0 + (cl & 0)) : (
        let p = eg_find(buf, nr, ndl, nlen, lcfg, sc) in
        (p >= 0 ? 1 : 0) + (cl & 0))));

effect(mmap, fs_ro, openat, read, close)
fn eg_scan_dirent_step(acc:int, i:int, dctx:int) -> int =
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

effect(mmap, fs_ro, openat, read, close, getdents64)
fn eg_scan_dir(dpath:int, dlen:int, dctx:int) -> int =
  let fd = sys_openat(0 - 100, dpath, 65536, 0) in
  fd < 0 ? 0 : (
    let dbuf = eg_rd64(dctx, 0) in
    let nb = sys_getdents64(fd, dbuf, 8192) in
    let cl = sys_close(fd) in
    nb <= 0 ? (0 + (cl & 0)) : (
      let z = eg_wr64(dctx, 8, nb) + eg_wr64(dctx, 16, dpath) + eg_wr64(dctx, 24, dlen) + eg_wr64(dctx, 88, 0) in
      iterate(eg_scan_dirent_step, 128, 0, dctx) + ((z + cl) & 0)));

effect(mmap, fs_ro, openat, read, close)
fn eg_scan_elf_dirent_step(acc:int, i:int, dctx:int) -> int =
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

effect(mmap, fs_ro, openat, read, close, getdents64)
fn eg_scan_elf_dir_chunk(acc:int, i:int, dctx:int) -> int =
  acc != 0 ? 1 : (
    let fd = eg_rd64(dctx, 96) in
    let dbuf = eg_rd64(dctx, 0) in
    let nb = sys_getdents64(fd, dbuf, 8192) in
    nb <= 0 ? (0 + (i & 0)) : (
      let z = eg_wr64(dctx, 8, nb) + eg_wr64(dctx, 88, 0) in
      iterate(eg_scan_elf_dirent_step, 512, 0, dctx) + ((z + i) & 0)));

effect(mmap, fs_ro, openat, read, close, getdents64)
fn eg_scan_elf_dir(dpath:int, dlen:int, dctx:int) -> int =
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

effect(mmap, write, exit_group)
fn eg_selftest(mem:int) -> int =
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

effect(mmap, fs_ro, openat, read, write, close, getdents64, exit_group)
fn main() -> int =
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
  let is_st = argc >= 2 ? eg_streq_n(cli_argv_ptr(1), stlit, 10, sc) : 0 in
  is_st == 1 ? eg_selftest(mem) : (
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
    let is_se = argc >= 4 ? eg_streq_n(cli_argv_ptr(1), selit, 10, sc) : 0 in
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
    let is_cf = argc >= 3 ? eg_streq_n(cli_argv_ptr(1), cflit, 17, sc) : 0 in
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
    )));
