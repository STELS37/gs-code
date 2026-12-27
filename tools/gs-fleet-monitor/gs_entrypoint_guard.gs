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
  let fd = sys_openat(0 - 100, path, 131072, 0) in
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
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 : (
    let nr = sys_read(fd, buf, 32767) in
    let cl = sys_close(fd) in
    nr <= 0 ? (0 + (cl & 0)) : (
      let z = eg_sb(buf, nr, 0) in
      eg_scan_plain_buf(buf, nr, ndl, nlen, cfg, sc, lcfg) + ((cl + z) & 0)));

/// Streaming overlap step for eg_scan_elf_file (reads remaining ELF chunks up to ~128 MiB without silent 512 KiB truncation).
effect(mmap, fs_ro, read) fn eg_scan_elf_more_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc : (
    let fd = eg_rd64(st, 0) in
    let buf = eg_rd64(st, 8) in
    let ndl = eg_rd64(st, 16) in
    let nlen = eg_rd64(st, 24) in
    let lcfg = eg_rd64(st, 32) in
    let sc = eg_rd64(st, 40) in
    let ov = eg_rd64(st, 48) in
    let last_len = eg_rd64(st, 56) in
    let cap = 524032 in
    let zov = ov > 0 ? eg_copy_bytes(buf, buf + last_len - ov, ov, sc) : 0 in
    let want = cap - ov in
    let nr = sys_read(fd, buf + ov, want) in
    nr <= 0 ? (2 + ((zov + i) & 0)) : (
      let tot = ov + nr in
      let hit = eg_find(buf, tot, ndl, nlen, lcfg, sc) in
      hit >= 0 ? (1 + ((zov + i) & 0)) : (
        nr < want ? (2 + ((zov + i) & 0)) : (
          let zl = eg_wr64(st, 56, tot) in
          0 + ((zov + zl + i) & 0)))));

/// Streams an ELF file in 511.75 KiB chunks with needle-length overlap (context stored at buf+524032, zero extra mmap).
effect(mmap, fs_ro, openat, read, close) fn eg_scan_elf_file(path:int, buf:int, ndl:int, nlen:int, lcfg:int, sc:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 : (
    let cap = 524032 in
    let nr = sys_read(fd, buf, cap) in
    (nr < 4 || nlen <= 0) ? (let cl = sys_close(fd) in 0 + (cl & 0)) : (
      let is_elf = (eg_ub(buf, 0) == 127 && eg_ub(buf, 1) == 69 && eg_ub(buf, 2) == 76 && eg_ub(buf, 3) == 70) ? 1 : 0 in
      is_elf == 0 ? (let cl = sys_close(fd) in 0 + (cl & 0)) : (
        let p = eg_find(buf, nr, ndl, nlen, lcfg, sc) in
        p >= 0 ? (let cl = sys_close(fd) in 1 + (cl & 0)) : (
          nr < cap ? (let cl = sys_close(fd) in 0 + (cl & 0)) : (
            let ov_raw = nlen > 1 ? nlen - 1 : 0 in
            let ov = ov_raw > 256 ? 256 : ov_raw in
            let st = buf + cap in
            let zs = eg_wr64(st, 0, fd) + eg_wr64(st, 8, buf) + eg_wr64(st, 16, ndl) +
                     eg_wr64(st, 24, nlen) + eg_wr64(st, 32, lcfg) + eg_wr64(st, 40, sc) +
                     eg_wr64(st, 48, ov) + eg_wr64(st, 56, nr) in
            let h = iterate(eg_scan_elf_more_step, 256, 0, st) in
            let cl = sys_close(fd) in
            (h == 1 ? 1 : 0) + ((zs + cl) & 0))))));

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
  let fd = sys_openat(0 - 100, dpath, 196608, 0) in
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
  acc != 0 ? acc : (
    let fd = eg_rd64(dctx, 96) in
    let dbuf = eg_rd64(dctx, 0) in
    let nb = sys_getdents64(fd, dbuf, 8192) in
    nb <= 0 ? (2 + (i & 0)) : (
      let z = eg_wr64(dctx, 8, nb) + eg_wr64(dctx, 88, 0) in
      let h = iterate(eg_scan_elf_dirent_step, 512, 0, dctx) in
      (h != 0 ? 1 : 0) + ((z + i) & 0)));

effect(mmap, fs_ro, openat, read, close, getdents64) fn eg_scan_elf_dir(dpath:int, dlen:int, dctx:int) -> int =
  let fd = sys_openat(0 - 100, dpath, 196608, 0) in
  fd < 0 ? 0 : (
    let z = eg_wr64(dctx, 16, dpath) + eg_wr64(dctx, 24, dlen) + eg_wr64(dctx, 96, fd) in
    let h = iterate(eg_scan_elf_dir_chunk, 256, 0, dctx) in
    let cl = sys_close(fd) in
    (h == 1 ? 1 : 0) + ((z + cl) & 0));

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
  let fd = sys_openat(0 - 100, path, 131072, 0) in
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
  let dfd = sys_openat(0 - 100, dirp, 196608, 0) in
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
  let fd = sys_openat(0 - 100, path, 131649, 384) in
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

effect(mmap) fn eg_put_f_adg(p:int) -> int =
  let z = eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 97) + eg_sb(p, 3, 117) + eg_sb(p, 4, 116) + eg_sb(p, 5, 111) + eg_sb(p, 6, 45) + eg_sb(p, 7, 100) + eg_sb(p, 8, 101) + eg_sb(p, 9, 115) + eg_sb(p, 10, 116) + eg_sb(p, 11, 114) + eg_sb(p, 12, 117) + eg_sb(p, 13, 99) + eg_sb(p, 14, 116) + eg_sb(p, 15, 105) + eg_sb(p, 16, 118) + eg_sb(p, 17, 101) + eg_sb(p, 18, 45) + eg_sb(p, 19, 103) + eg_sb(p, 20, 97) + eg_sb(p, 21, 116) + eg_sb(p, 22, 101) + eg_sb(p, 23, 0) in 23 + (z & 0);

effect(mmap) fn eg_put_f_drp(p:int) -> int =
  let z = eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 100) + eg_sb(p, 3, 105) + eg_sb(p, 4, 114) + eg_sb(p, 5, 101) + eg_sb(p, 6, 99) + eg_sb(p, 7, 116) + eg_sb(p, 8, 45) + eg_sb(p, 9, 114) + eg_sb(p, 10, 101) + eg_sb(p, 11, 99) + eg_sb(p, 12, 108) + eg_sb(p, 13, 97) + eg_sb(p, 14, 105) + eg_sb(p, 15, 109) + eg_sb(p, 16, 45) + eg_sb(p, 17, 112) + eg_sb(p, 18, 114) + eg_sb(p, 19, 105) + eg_sb(p, 20, 111) + eg_sb(p, 21, 114) + eg_sb(p, 22, 105) + eg_sb(p, 23, 116) + eg_sb(p, 24, 121) + eg_sb(p, 25, 0) in 25 + (z & 0);

effect(mmap) fn eg_put_f_policy(p:int) -> int =
  let z = eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 112) + eg_sb(p, 3, 111) + eg_sb(p, 4, 108) + eg_sb(p, 5, 105) + eg_sb(p, 6, 99) + eg_sb(p, 7, 121) + eg_sb(p, 8, 0) in 8 + (z & 0);

effect(mmap) fn eg_put_f_rjson(p:int) -> int =
  let z = eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 114) + eg_sb(p, 3, 101) + eg_sb(p, 4, 97) + eg_sb(p, 5, 100) + eg_sb(p, 6, 105) + eg_sb(p, 7, 110) + eg_sb(p, 8, 101) + eg_sb(p, 9, 115) + eg_sb(p, 10, 115) + eg_sb(p, 11, 45) + eg_sb(p, 12, 106) + eg_sb(p, 13, 115) + eg_sb(p, 14, 111) + eg_sb(p, 15, 110) + eg_sb(p, 16, 0) in 16 + (z & 0);

effect(mmap) fn eg_put_f_status(p:int) -> int =
  let z = eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 115) + eg_sb(p, 3, 116) + eg_sb(p, 4, 97) + eg_sb(p, 5, 116) + eg_sb(p, 6, 117) + eg_sb(p, 7, 115) + eg_sb(p, 8, 0) in 8 + (z & 0);

effect(mmap) fn eg_put_f_stale(p:int) -> int =
  let z = eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 115) + eg_sb(p, 3, 116) + eg_sb(p, 4, 97) + eg_sb(p, 5, 108) + eg_sb(p, 6, 101) + eg_sb(p, 7, 45) + eg_sb(p, 8, 115) + eg_sb(p, 9, 116) + eg_sb(p, 10, 97) + eg_sb(p, 11, 116) + eg_sb(p, 12, 101) + eg_sb(p, 13, 0) in 13 + (z & 0);

effect(mmap) fn eg_put_f_json(p:int) -> int =
  let z = eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 106) + eg_sb(p, 3, 115) + eg_sb(p, 4, 111) + eg_sb(p, 5, 110) + eg_sb(p, 6, 0) in 6 + (z & 0);

effect(mmap) fn eg_put_f_reqact(p:int) -> int =
  let z = eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 114) + eg_sb(p, 3, 101) + eg_sb(p, 4, 113) + eg_sb(p, 5, 117) + eg_sb(p, 6, 105) + eg_sb(p, 7, 114) + eg_sb(p, 8, 101) + eg_sb(p, 9, 45) + eg_sb(p, 10, 97) + eg_sb(p, 11, 99) + eg_sb(p, 12, 116) + eg_sb(p, 13, 105) + eg_sb(p, 14, 118) + eg_sb(p, 15, 101) + eg_sb(p, 16, 0) in 16 + (z & 0);

effect(mmap) fn eg_put_f_rootbp(p:int) -> int =
  let z = eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 114) + eg_sb(p, 3, 111) + eg_sb(p, 4, 111) + eg_sb(p, 5, 116) + eg_sb(p, 6, 45) + eg_sb(p, 7, 117) + eg_sb(p, 8, 115) + eg_sb(p, 9, 101) + eg_sb(p, 10, 100) + eg_sb(p, 11, 45) + eg_sb(p, 12, 98) + eg_sb(p, 13, 112) + eg_sb(p, 14, 0) in 14 + (z & 0);

effect(mmap) fn eg_put_f_chkpath(p:int) -> int =
  let z = eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 99) + eg_sb(p, 3, 104) + eg_sb(p, 4, 101) + eg_sb(p, 5, 99) + eg_sb(p, 6, 107) + eg_sb(p, 7, 45) + eg_sb(p, 8, 112) + eg_sb(p, 9, 97) + eg_sb(p, 10, 116) + eg_sb(p, 11, 104) + eg_sb(p, 12, 0) in 12 + (z & 0);

effect(mmap) fn eg_put_d_policy(p:int) -> int =
  let z = eg_sb(p, 0, 47) + eg_sb(p, 1, 111) + eg_sb(p, 2, 112) + eg_sb(p, 3, 116) + eg_sb(p, 4, 47) + eg_sb(p, 5, 115) + eg_sb(p, 6, 101) + eg_sb(p, 7, 114) + eg_sb(p, 8, 118) + eg_sb(p, 9, 101) + eg_sb(p, 10, 114) + eg_sb(p, 11, 45) + eg_sb(p, 12, 115) + eg_sb(p, 13, 116) + eg_sb(p, 14, 111) + eg_sb(p, 15, 114) + eg_sb(p, 16, 97) + eg_sb(p, 17, 103) + eg_sb(p, 18, 101) + eg_sb(p, 19, 45) + eg_sb(p, 20, 103) + eg_sb(p, 21, 99) + eg_sb(p, 22, 47) + eg_sb(p, 23, 112) + eg_sb(p, 24, 111) + eg_sb(p, 25, 108) + eg_sb(p, 26, 105) + eg_sb(p, 27, 99) + eg_sb(p, 28, 121) + eg_sb(p, 29, 46) + eg_sb(p, 30, 121) + eg_sb(p, 31, 97) + eg_sb(p, 32, 109) + eg_sb(p, 33, 108) + eg_sb(p, 34, 0) in 34 + (z & 0);

effect(mmap) fn eg_put_d_status(p:int) -> int =
  let z = eg_sb(p, 0, 47) + eg_sb(p, 1, 118) + eg_sb(p, 2, 97) + eg_sb(p, 3, 114) + eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 105) + eg_sb(p, 7, 98) + eg_sb(p, 8, 47) + eg_sb(p, 9, 115) + eg_sb(p, 10, 101) + eg_sb(p, 11, 114) + eg_sb(p, 12, 118) + eg_sb(p, 13, 101) + eg_sb(p, 14, 114) + eg_sb(p, 15, 45) + eg_sb(p, 16, 115) + eg_sb(p, 17, 116) + eg_sb(p, 18, 111) + eg_sb(p, 19, 114) + eg_sb(p, 20, 97) + eg_sb(p, 21, 103) + eg_sb(p, 22, 101) + eg_sb(p, 23, 45) + eg_sb(p, 24, 103) + eg_sb(p, 25, 99) + eg_sb(p, 26, 47) + eg_sb(p, 27, 115) + eg_sb(p, 28, 116) + eg_sb(p, 29, 97) + eg_sb(p, 30, 116) + eg_sb(p, 31, 117) + eg_sb(p, 32, 115) + eg_sb(p, 33, 46) + eg_sb(p, 34, 106) + eg_sb(p, 35, 115) + eg_sb(p, 36, 111) + eg_sb(p, 37, 110) + eg_sb(p, 38, 0) in 38 + (z & 0);

effect(mmap) fn eg_put_d_stale(p:int) -> int =
  let z = eg_sb(p, 0, 47) + eg_sb(p, 1, 118) + eg_sb(p, 2, 97) + eg_sb(p, 3, 114) + eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 105) + eg_sb(p, 7, 98) + eg_sb(p, 8, 47) + eg_sb(p, 9, 115) + eg_sb(p, 10, 101) + eg_sb(p, 11, 114) + eg_sb(p, 12, 118) + eg_sb(p, 13, 101) + eg_sb(p, 14, 114) + eg_sb(p, 15, 45) + eg_sb(p, 16, 115) + eg_sb(p, 17, 116) + eg_sb(p, 18, 111) + eg_sb(p, 19, 114) + eg_sb(p, 20, 97) + eg_sb(p, 21, 103) + eg_sb(p, 22, 101) + eg_sb(p, 23, 45) + eg_sb(p, 24, 103) + eg_sb(p, 25, 99) + eg_sb(p, 26, 47) + eg_sb(p, 27, 119) + eg_sb(p, 28, 111) + eg_sb(p, 29, 114) + eg_sb(p, 30, 107) + eg_sb(p, 31, 115) + eg_sb(p, 32, 112) + eg_sb(p, 33, 97) + eg_sb(p, 34, 99) + eg_sb(p, 35, 101) + eg_sb(p, 36, 45) + eg_sb(p, 37, 115) + eg_sb(p, 38, 116) + eg_sb(p, 39, 97) + eg_sb(p, 40, 108) + eg_sb(p, 41, 101) + eg_sb(p, 42, 45) + eg_sb(p, 43, 103) + eg_sb(p, 44, 99) + eg_sb(p, 45, 46) + eg_sb(p, 46, 106) + eg_sb(p, 47, 115) + eg_sb(p, 48, 111) + eg_sb(p, 49, 110) + eg_sb(p, 50, 0) in 50 + (z & 0);

effect(mmap) fn eg_put_s_safety(p:int) -> int =
  let z = eg_sb(p, 0, 115) + eg_sb(p, 1, 97) + eg_sb(p, 2, 102) + eg_sb(p, 3, 101) + eg_sb(p, 4, 116) + eg_sb(p, 5, 121) + eg_sb(p, 6, 0) in 6 + (z & 0);

effect(mmap) fn eg_put_s_tpdg(p:int) -> int =
  let z = eg_sb(p, 0, 116) + eg_sb(p, 1, 114) + eg_sb(p, 2, 97) + eg_sb(p, 3, 100) + eg_sb(p, 4, 105) + eg_sb(p, 5, 110) + eg_sb(p, 6, 103) + eg_sb(p, 7, 95) + eg_sb(p, 8, 112) + eg_sb(p, 9, 117) + eg_sb(p, 10, 98) + eg_sb(p, 11, 108) + eg_sb(p, 12, 105) + eg_sb(p, 13, 99) + eg_sb(p, 14, 95) + eg_sb(p, 15, 100) + eg_sb(p, 16, 97) + eg_sb(p, 17, 116) + eg_sb(p, 18, 97) + eg_sb(p, 19, 95) + eg_sb(p, 20, 103) + eg_sb(p, 21, 99) + eg_sb(p, 22, 0) in 22 + (z & 0);

effect(mmap) fn eg_put_s_wsgc(p:int) -> int =
  let z = eg_sb(p, 0, 119) + eg_sb(p, 1, 111) + eg_sb(p, 2, 114) + eg_sb(p, 3, 107) + eg_sb(p, 4, 115) + eg_sb(p, 5, 112) + eg_sb(p, 6, 97) + eg_sb(p, 7, 99) + eg_sb(p, 8, 101) + eg_sb(p, 9, 95) + eg_sb(p, 10, 115) + eg_sb(p, 11, 116) + eg_sb(p, 12, 97) + eg_sb(p, 13, 108) + eg_sb(p, 14, 101) + eg_sb(p, 15, 95) + eg_sb(p, 16, 103) + eg_sb(p, 17, 99) + eg_sb(p, 18, 0) in 18 + (z & 0);

effect(mmap) fn eg_put_k_destr(p:int) -> int =
  let z = eg_sb(p, 0, 100) + eg_sb(p, 1, 101) + eg_sb(p, 2, 115) + eg_sb(p, 3, 116) + eg_sb(p, 4, 114) + eg_sb(p, 5, 117) + eg_sb(p, 6, 99) + eg_sb(p, 7, 116) + eg_sb(p, 8, 105) + eg_sb(p, 9, 118) + eg_sb(p, 10, 101) + eg_sb(p, 11, 95) + eg_sb(p, 12, 101) + eg_sb(p, 13, 110) + eg_sb(p, 14, 97) + eg_sb(p, 15, 98) + eg_sb(p, 16, 108) + eg_sb(p, 17, 101) + eg_sb(p, 18, 100) + eg_sb(p, 19, 0) in 19 + (z & 0);

effect(mmap) fn eg_put_k_repro(p:int) -> int =
  let z = eg_sb(p, 0, 114) + eg_sb(p, 1, 101) + eg_sb(p, 2, 112) + eg_sb(p, 3, 114) + eg_sb(p, 4, 111) + eg_sb(p, 5, 100) + eg_sb(p, 6, 117) + eg_sb(p, 7, 99) + eg_sb(p, 8, 105) + eg_sb(p, 9, 98) + eg_sb(p, 10, 108) + eg_sb(p, 11, 101) + eg_sb(p, 12, 95) + eg_sb(p, 13, 100) + eg_sb(p, 14, 101) + eg_sb(p, 15, 115) + eg_sb(p, 16, 116) + eg_sb(p, 17, 114) + eg_sb(p, 18, 117) + eg_sb(p, 19, 99) + eg_sb(p, 20, 116) + eg_sb(p, 21, 105) + eg_sb(p, 22, 118) + eg_sb(p, 23, 101) + eg_sb(p, 24, 95) + eg_sb(p, 25, 101) + eg_sb(p, 26, 110) + eg_sb(p, 27, 97) + eg_sb(p, 28, 98) + eg_sb(p, 29, 108) + eg_sb(p, 30, 101) + eg_sb(p, 31, 100) + eg_sb(p, 32, 0) in 32 + (z & 0);

effect(mmap) fn eg_put_k_recov(p:int) -> int =
  let z = eg_sb(p, 0, 97) + eg_sb(p, 1, 103) + eg_sb(p, 2, 103) + eg_sb(p, 3, 114) + eg_sb(p, 4, 101) + eg_sb(p, 5, 115) + eg_sb(p, 6, 115) + eg_sb(p, 7, 105) + eg_sb(p, 8, 118) + eg_sb(p, 9, 101) + eg_sb(p, 10, 95) + eg_sb(p, 11, 114) + eg_sb(p, 12, 101) + eg_sb(p, 13, 99) + eg_sb(p, 14, 111) + eg_sb(p, 15, 118) + eg_sb(p, 16, 101) + eg_sb(p, 17, 114) + eg_sb(p, 18, 121) + eg_sb(p, 19, 95) + eg_sb(p, 20, 101) + eg_sb(p, 21, 110) + eg_sb(p, 22, 97) + eg_sb(p, 23, 98) + eg_sb(p, 24, 108) + eg_sb(p, 25, 101) + eg_sb(p, 26, 100) + eg_sb(p, 27, 0) in 27 + (z & 0);

effect(mmap) fn eg_put_k_en(p:int) -> int =
  let z = eg_sb(p, 0, 101) + eg_sb(p, 1, 110) + eg_sb(p, 2, 97) + eg_sb(p, 3, 98) + eg_sb(p, 4, 108) + eg_sb(p, 5, 101) + eg_sb(p, 6, 100) + eg_sb(p, 7, 0) in 7 + (z & 0);

effect(mmap) fn eg_put_k_prp(p:int) -> int =
  let z = eg_sb(p, 0, 112) + eg_sb(p, 1, 114) + eg_sb(p, 2, 105) + eg_sb(p, 3, 111) + eg_sb(p, 4, 114) + eg_sb(p, 5, 105) + eg_sb(p, 6, 116) + eg_sb(p, 7, 121) + eg_sb(p, 8, 95) + eg_sb(p, 9, 114) + eg_sb(p, 10, 111) + eg_sb(p, 11, 111) + eg_sb(p, 12, 116) + eg_sb(p, 13, 95) + eg_sb(p, 14, 112) + eg_sb(p, 15, 101) + eg_sb(p, 16, 114) + eg_sb(p, 17, 99) + eg_sb(p, 18, 101) + eg_sb(p, 19, 110) + eg_sb(p, 20, 116) + eg_sb(p, 21, 0) in 21 + (z & 0);

effect(mmap) fn eg_put_k_pbb(p:int) -> int =
  let z = eg_sb(p, 0, 112) + eg_sb(p, 1, 114) + eg_sb(p, 2, 105) + eg_sb(p, 3, 111) + eg_sb(p, 4, 114) + eg_sb(p, 5, 105) + eg_sb(p, 6, 116) + eg_sb(p, 7, 121) + eg_sb(p, 8, 95) + eg_sb(p, 9, 98) + eg_sb(p, 10, 97) + eg_sb(p, 11, 99) + eg_sb(p, 12, 107) + eg_sb(p, 13, 108) + eg_sb(p, 14, 111) + eg_sb(p, 15, 103) + eg_sb(p, 16, 95) + eg_sb(p, 17, 98) + eg_sb(p, 18, 121) + eg_sb(p, 19, 116) + eg_sb(p, 20, 101) + eg_sb(p, 21, 115) + eg_sb(p, 22, 0) in 22 + (z & 0);

effect(mmap) fn eg_put_k_psma(p:int) -> int =
  let z = eg_sb(p, 0, 112) + eg_sb(p, 1, 114) + eg_sb(p, 2, 105) + eg_sb(p, 3, 111) + eg_sb(p, 4, 114) + eg_sb(p, 5, 105) + eg_sb(p, 6, 116) + eg_sb(p, 7, 121) + eg_sb(p, 8, 95) + eg_sb(p, 9, 115) + eg_sb(p, 10, 116) + eg_sb(p, 11, 97) + eg_sb(p, 12, 116) + eg_sb(p, 13, 101) + eg_sb(p, 14, 95) + eg_sb(p, 15, 109) + eg_sb(p, 16, 97) + eg_sb(p, 17, 120) + eg_sb(p, 18, 95) + eg_sb(p, 19, 97) + eg_sb(p, 20, 103) + eg_sb(p, 21, 101) + eg_sb(p, 22, 95) + eg_sb(p, 23, 109) + eg_sb(p, 24, 105) + eg_sb(p, 25, 110) + eg_sb(p, 26, 117) + eg_sb(p, 27, 116) + eg_sb(p, 28, 101) + eg_sb(p, 29, 115) + eg_sb(p, 30, 0) in 30 + (z & 0);

effect(mmap) fn eg_put_k_prd(p:int) -> int =
  let z = eg_sb(p, 0, 112) + eg_sb(p, 1, 114) + eg_sb(p, 2, 105) + eg_sb(p, 3, 111) + eg_sb(p, 4, 114) + eg_sb(p, 5, 105) + eg_sb(p, 6, 116) + eg_sb(p, 7, 121) + eg_sb(p, 8, 95) + eg_sb(p, 9, 114) + eg_sb(p, 10, 101) + eg_sb(p, 11, 99) + eg_sb(p, 12, 101) + eg_sb(p, 13, 110) + eg_sb(p, 14, 116) + eg_sb(p, 15, 95) + eg_sb(p, 16, 100) + eg_sb(p, 17, 101) + eg_sb(p, 18, 108) + eg_sb(p, 19, 101) + eg_sb(p, 20, 116) + eg_sb(p, 21, 105) + eg_sb(p, 22, 111) + eg_sb(p, 23, 110) + eg_sb(p, 24, 115) + eg_sb(p, 25, 0) in 25 + (z & 0);

effect(mmap) fn eg_put_k_prdb(p:int) -> int =
  let z = eg_sb(p, 0, 112) + eg_sb(p, 1, 114) + eg_sb(p, 2, 105) + eg_sb(p, 3, 111) + eg_sb(p, 4, 114) + eg_sb(p, 5, 105) + eg_sb(p, 6, 116) + eg_sb(p, 7, 121) + eg_sb(p, 8, 95) + eg_sb(p, 9, 114) + eg_sb(p, 10, 101) + eg_sb(p, 11, 99) + eg_sb(p, 12, 101) + eg_sb(p, 13, 110) + eg_sb(p, 14, 116) + eg_sb(p, 15, 95) + eg_sb(p, 16, 100) + eg_sb(p, 17, 101) + eg_sb(p, 18, 108) + eg_sb(p, 19, 101) + eg_sb(p, 20, 116) + eg_sb(p, 21, 101) + eg_sb(p, 22, 100) + eg_sb(p, 23, 95) + eg_sb(p, 24, 98) + eg_sb(p, 25, 121) + eg_sb(p, 26, 116) + eg_sb(p, 27, 101) + eg_sb(p, 28, 115) + eg_sb(p, 29, 0) in 29 + (z & 0);

effect(mmap) fn eg_put_jk_ready(p:int) -> int =
  let z = eg_sb(p, 0, 114) + eg_sb(p, 1, 101) + eg_sb(p, 2, 97) + eg_sb(p, 3, 100) + eg_sb(p, 4, 121) + eg_sb(p, 5, 0) in 5 + (z & 0);

effect(mmap) fn eg_put_jk_failed(p:int) -> int =
  let z = eg_sb(p, 0, 102) + eg_sb(p, 1, 97) + eg_sb(p, 2, 105) + eg_sb(p, 3, 108) + eg_sb(p, 4, 101) + eg_sb(p, 5, 100) + eg_sb(p, 6, 0) in 6 + (z & 0);

effect(mmap) fn eg_put_jk_reason(p:int) -> int =
  let z = eg_sb(p, 0, 114) + eg_sb(p, 1, 101) + eg_sb(p, 2, 97) + eg_sb(p, 3, 115) + eg_sb(p, 4, 111) + eg_sb(p, 5, 110) + eg_sb(p, 6, 0) in 6 + (z & 0);

effect(mmap) fn eg_put_jk_rup(p:int) -> int =
  let z = eg_sb(p, 0, 114) + eg_sb(p, 1, 111) + eg_sb(p, 2, 111) + eg_sb(p, 3, 116) + eg_sb(p, 4, 95) + eg_sb(p, 5, 117) + eg_sb(p, 6, 115) + eg_sb(p, 7, 101) + eg_sb(p, 8, 100) + eg_sb(p, 9, 95) + eg_sb(p, 10, 112) + eg_sb(p, 11, 101) + eg_sb(p, 12, 114) + eg_sb(p, 13, 99) + eg_sb(p, 14, 101) + eg_sb(p, 15, 110) + eg_sb(p, 16, 116) + eg_sb(p, 17, 0) in 17 + (z & 0);

effect(mmap) fn eg_put_jk_gen(p:int) -> int =
  let z = eg_sb(p, 0, 103) + eg_sb(p, 1, 101) + eg_sb(p, 2, 110) + eg_sb(p, 3, 101) + eg_sb(p, 4, 114) + eg_sb(p, 5, 97) + eg_sb(p, 6, 116) + eg_sb(p, 7, 101) + eg_sb(p, 8, 100) + eg_sb(p, 9, 95) + eg_sb(p, 10, 117) + eg_sb(p, 11, 116) + eg_sb(p, 12, 99) + eg_sb(p, 13, 0) in 13 + (z & 0);

effect(mmap) fn eg_put_jk_del(p:int) -> int =
  let z = eg_sb(p, 0, 100) + eg_sb(p, 1, 101) + eg_sb(p, 2, 108) + eg_sb(p, 3, 101) + eg_sb(p, 4, 116) + eg_sb(p, 5, 101) + eg_sb(p, 6, 100) + eg_sb(p, 7, 0) in 7 + (z & 0);

effect(mmap) fn eg_put_jk_delb(p:int) -> int =
  let z = eg_sb(p, 0, 100) + eg_sb(p, 1, 101) + eg_sb(p, 2, 108) + eg_sb(p, 3, 101) + eg_sb(p, 4, 116) + eg_sb(p, 5, 101) + eg_sb(p, 6, 100) + eg_sb(p, 7, 95) + eg_sb(p, 8, 98) + eg_sb(p, 9, 121) + eg_sb(p, 10, 116) + eg_sb(p, 11, 101) + eg_sb(p, 12, 115) + eg_sb(p, 13, 0) in 13 + (z & 0);

effect(mmap) fn eg_put_r1(p:int) -> int =
  let z = eg_sb(p, 0, 103) + eg_sb(p, 1, 105) + eg_sb(p, 2, 116) + eg_sb(p, 3, 104) + eg_sb(p, 4, 117) + eg_sb(p, 5, 98) + eg_sb(p, 6, 95) + eg_sb(p, 7, 114) + eg_sb(p, 8, 101) + eg_sb(p, 9, 99) + eg_sb(p, 10, 111) + eg_sb(p, 11, 118) + eg_sb(p, 12, 101) + eg_sb(p, 13, 114) + eg_sb(p, 14, 121) + eg_sb(p, 15, 95) + eg_sb(p, 16, 98) + eg_sb(p, 17, 97) + eg_sb(p, 18, 99) + eg_sb(p, 19, 107) + eg_sb(p, 20, 101) + eg_sb(p, 21, 110) + eg_sb(p, 22, 100) + eg_sb(p, 23, 95) + eg_sb(p, 24, 97) + eg_sb(p, 25, 99) + eg_sb(p, 26, 116) + eg_sb(p, 27, 105) + eg_sb(p, 28, 118) + eg_sb(p, 29, 101) + eg_sb(p, 30, 0) in 30 + (z & 0);

effect(mmap) fn eg_put_r2(p:int) -> int =
  let z = eg_sb(p, 0, 99) + eg_sb(p, 1, 114) + eg_sb(p, 2, 105) + eg_sb(p, 3, 116) + eg_sb(p, 4, 105) + eg_sb(p, 5, 99) + eg_sb(p, 6, 97) + eg_sb(p, 7, 108) + eg_sb(p, 8, 95) + eg_sb(p, 9, 103) + eg_sb(p, 10, 105) + eg_sb(p, 11, 116) + eg_sb(p, 12, 104) + eg_sb(p, 13, 117) + eg_sb(p, 14, 98) + eg_sb(p, 15, 95) + eg_sb(p, 16, 98) + eg_sb(p, 17, 97) + eg_sb(p, 18, 99) + eg_sb(p, 19, 107) + eg_sb(p, 20, 117) + eg_sb(p, 21, 112) + eg_sb(p, 22, 95) + eg_sb(p, 23, 118) + eg_sb(p, 24, 101) + eg_sb(p, 25, 114) + eg_sb(p, 26, 105) + eg_sb(p, 27, 102) + eg_sb(p, 28, 105) + eg_sb(p, 29, 101) + eg_sb(p, 30, 100) + eg_sb(p, 31, 0) in 31 + (z & 0);

effect(mmap) fn eg_put_r3(p:int) -> int =
  let z = eg_sb(p, 0, 114) + eg_sb(p, 1, 101) + eg_sb(p, 2, 99) + eg_sb(p, 3, 111) + eg_sb(p, 4, 118) + eg_sb(p, 5, 101) + eg_sb(p, 6, 114) + eg_sb(p, 7, 121) + eg_sb(p, 8, 95) + eg_sb(p, 9, 99) + eg_sb(p, 10, 97) + eg_sb(p, 11, 110) + eg_sb(p, 12, 97) + eg_sb(p, 13, 114) + eg_sb(p, 14, 121) + eg_sb(p, 15, 95) + eg_sb(p, 16, 118) + eg_sb(p, 17, 101) + eg_sb(p, 18, 114) + eg_sb(p, 19, 105) + eg_sb(p, 20, 102) + eg_sb(p, 21, 105) + eg_sb(p, 22, 101) + eg_sb(p, 23, 100) + eg_sb(p, 24, 0) in 24 + (z & 0);

effect(mmap) fn eg_put_r4(p:int) -> int =
  let z = eg_sb(p, 0, 114) + eg_sb(p, 1, 101) + eg_sb(p, 2, 99) + eg_sb(p, 3, 111) + eg_sb(p, 4, 118) + eg_sb(p, 5, 101) + eg_sb(p, 6, 114) + eg_sb(p, 7, 121) + eg_sb(p, 8, 95) + eg_sb(p, 9, 107) + eg_sb(p, 10, 101) + eg_sb(p, 11, 121) + eg_sb(p, 12, 95) + eg_sb(p, 13, 108) + eg_sb(p, 14, 111) + eg_sb(p, 15, 99) + eg_sb(p, 16, 97) + eg_sb(p, 17, 108) + eg_sb(p, 18, 95) + eg_sb(p, 19, 115) + eg_sb(p, 20, 101) + eg_sb(p, 21, 99) + eg_sb(p, 22, 117) + eg_sb(p, 23, 114) + eg_sb(p, 24, 101) + eg_sb(p, 25, 0) in 25 + (z & 0);

effect(mmap) fn eg_put_r5(p:int) -> int =
  let z = eg_sb(p, 0, 116) + eg_sb(p, 1, 114) + eg_sb(p, 2, 97) + eg_sb(p, 3, 100) + eg_sb(p, 4, 105) + eg_sb(p, 5, 110) + eg_sb(p, 6, 103) + eg_sb(p, 7, 95) + eg_sb(p, 8, 108) + eg_sb(p, 9, 97) + eg_sb(p, 10, 98) + eg_sb(p, 11, 95) + eg_sb(p, 12, 112) + eg_sb(p, 13, 114) + eg_sb(p, 14, 111) + eg_sb(p, 15, 118) + eg_sb(p, 16, 101) + eg_sb(p, 17, 110) + eg_sb(p, 18, 97) + eg_sb(p, 19, 110) + eg_sb(p, 20, 99) + eg_sb(p, 21, 101) + eg_sb(p, 22, 95) + eg_sb(p, 23, 102) + eg_sb(p, 24, 114) + eg_sb(p, 25, 101) + eg_sb(p, 26, 115) + eg_sb(p, 27, 104) + eg_sb(p, 28, 95) + eg_sb(p, 29, 118) + eg_sb(p, 30, 101) + eg_sb(p, 31, 114) + eg_sb(p, 32, 105) + eg_sb(p, 33, 102) + eg_sb(p, 34, 105) + eg_sb(p, 35, 101) + eg_sb(p, 36, 100) + eg_sb(p, 37, 0) in 37 + (z & 0);

effect(mmap) fn eg_put_r6(p:int) -> int =
  let z = eg_sb(p, 0, 102) + eg_sb(p, 1, 117) + eg_sb(p, 2, 108) + eg_sb(p, 3, 108) + eg_sb(p, 4, 95) + eg_sb(p, 5, 105) + eg_sb(p, 6, 110) + eg_sb(p, 7, 118) + eg_sb(p, 8, 101) + eg_sb(p, 9, 110) + eg_sb(p, 10, 116) + eg_sb(p, 11, 111) + eg_sb(p, 12, 114) + eg_sb(p, 13, 121) + eg_sb(p, 14, 95) + eg_sb(p, 15, 102) + eg_sb(p, 16, 114) + eg_sb(p, 17, 101) + eg_sb(p, 18, 115) + eg_sb(p, 19, 104) + eg_sb(p, 20, 95) + eg_sb(p, 21, 99) + eg_sb(p, 22, 111) + eg_sb(p, 23, 109) + eg_sb(p, 24, 112) + eg_sb(p, 25, 108) + eg_sb(p, 26, 101) + eg_sb(p, 27, 116) + eg_sb(p, 28, 101) + eg_sb(p, 29, 0) in 29 + (z & 0);

effect(mmap) fn eg_put_r7(p:int) -> int =
  let z = eg_sb(p, 0, 112) + eg_sb(p, 1, 111) + eg_sb(p, 2, 115) + eg_sb(p, 3, 116) + eg_sb(p, 4, 95) + eg_sb(p, 5, 100) + eg_sb(p, 6, 101) + eg_sb(p, 7, 108) + eg_sb(p, 8, 101) + eg_sb(p, 9, 116) + eg_sb(p, 10, 101) + eg_sb(p, 11, 95) + eg_sb(p, 12, 114) + eg_sb(p, 13, 101) + eg_sb(p, 14, 115) + eg_sb(p, 15, 116) + eg_sb(p, 16, 111) + eg_sb(p, 17, 114) + eg_sb(p, 18, 101) + eg_sb(p, 19, 95) + eg_sb(p, 20, 102) + eg_sb(p, 21, 114) + eg_sb(p, 22, 101) + eg_sb(p, 23, 115) + eg_sb(p, 24, 104) + eg_sb(p, 25, 95) + eg_sb(p, 26, 118) + eg_sb(p, 27, 101) + eg_sb(p, 28, 114) + eg_sb(p, 29, 105) + eg_sb(p, 30, 102) + eg_sb(p, 31, 105) + eg_sb(p, 32, 101) + eg_sb(p, 33, 100) + eg_sb(p, 34, 0) in 34 + (z & 0);

effect(mmap) fn eg_put_j_true(p:int) -> int =
  let z = eg_sb(p, 0, 116) + eg_sb(p, 1, 114) + eg_sb(p, 2, 117) + eg_sb(p, 3, 101) + eg_sb(p, 4, 0) in 4 + (z & 0);

effect(mmap) fn eg_put_j_false(p:int) -> int =
  let z = eg_sb(p, 0, 102) + eg_sb(p, 1, 97) + eg_sb(p, 2, 108) + eg_sb(p, 3, 115) + eg_sb(p, 4, 101) + eg_sb(p, 5, 0) in 5 + (z & 0);


// --- Strict full NUL-terminated CLI comparison, path guard & gate/priority subcommands ---

effect(mmap) fn eg_cstr_eq_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? acc : (
    let a = eg_rd64(cfg, 0) in
    let b = eg_rd64(cfg, 8) in
    let ca = eg_ub(a, i) in
    let cb = eg_ub(b, i) in
    ca != cb ? (0 - 1) : (ca == 0 ? 1 : 0));

effect(mmap) fn eg_cstr_eq(a:int, b:int, cap:int, sc:int) -> int =
  (a <= 0 || b <= 0 || cap <= 0) ? 0 : (
    let z = eg_wr64(sc, 0, a) + eg_wr64(sc, 8, b) in
    iterate(eg_cstr_eq_step, cap, 0, sc) == 1 ? (1 + (z & 0)) : (0 + (z & 0)));

effect(mmap) fn eg_copy_cstr_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? acc : (
    let dst = eg_rd64(cfg, 0) in
    let src = eg_rd64(cfg, 8) in
    let c = eg_ub(src, i) in
    let z = eg_sb(dst, i, c) in
    c == 0 ? (i + 1 + (z & 0)) : (0 + (z & 0)));

// Copies NUL-terminated src to dst with strict capacity cap (fail-closed: returns -1 if truncated).
effect(mmap) fn eg_copy_cstr_bounded(dst:int, src:int, cap:int, sc:int) -> int =
  (dst <= 0 || src <= 0 || cap <= 1) ? (0 - 1) : (
    let z = eg_wr64(sc, 0, dst) + eg_wr64(sc, 8, src) in
    let r = iterate(eg_copy_cstr_step, cap, 0, sc) in
    r <= 0 ? (eg_sb(dst, cap - 1, 0) & 0) - 1 : (r - 1 + (z & 0)));

// Strict absolute path validator: rejects empty, relative, >=cap, control chars, or `..` components.
effect(mmap) fn eg_path_bad_step(bad:int, i:int, cfg:int) -> int =
  bad != 0 ? 1 : (
    let p = eg_rd64(cfg, 0) in
    let len = eg_rd64(cfg, 8) in
    let c = eg_ub(p, i) in
    (c < 32 || c == 127) ? 1 : (
      (c == 47 && i + 2 < len && eg_ub(p, i + 1) == 46 && eg_ub(p, i + 2) == 46 &&
        (i + 3 == len || eg_ub(p, i + 3) == 47)) ? 1 : 0));

effect(mmap) fn eg_path_safe(p:int, cap:int, sc:int) -> int =
  (p <= 0 || cap <= 1) ? 0 : (
    let len = eg_cstr_len(p, cap) in
    (len <= 0 || len >= cap || eg_ub(p, 0) != 47) ? 0 : (
      let z = eg_wr64(sc, 0, p) + eg_wr64(sc, 8, len) in
      iterate(eg_path_bad_step, len, 0, sc) == 0 ? (1 + (z & 0)) : (0 + (z & 0))));

// Bounded decimal writer (returns bytes written, or 0 if insufficient cap).
effect(mmap) fn eg_u64_div_step(acc:int, i:int, cfg:int) -> int =
  let v = eg_rd64(cfg, 0) in
  v == 0 ? acc : (
    let tmp = eg_rd64(cfg, 8) in
    let z = eg_sb(tmp, i, 48 + (v % 10)) + eg_wr64(cfg, 0, v / 10) in
    acc + 1 + (z & 0));

effect(mmap) fn eg_rev_copy_step(pos:int, i:int, cfg:int) -> int =
  let dst = eg_rd64(cfg, 0) in
  let tmp = eg_rd64(cfg, 8) in
  let n = eg_rd64(cfg, 16) in
  let z = eg_sb(dst, pos, eg_ub(tmp, n - 1 - i)) in
  pos + 1 + (z & 0);

effect(mmap) fn eg_out_u64(dst:int, cap:int, v:int, sc:int) -> int =
  cap <= 0 ? 0 : (
    v == 0 ? (let z = eg_sb(dst, 0, 48) in 1 + (z & 0)) : (
      v < 0 ? 0 : (
        let tmp = sc + 32 in
        let z = eg_wr64(sc, 0, v) + eg_wr64(sc, 8, tmp) in
        let n = iterate(eg_u64_div_step, 20, 0, sc) in
        n > cap ? (0 + (z & 0)) : (
          let z2 = eg_wr64(sc, 0, dst) + eg_wr64(sc, 8, tmp) + eg_wr64(sc, 16, n) in
          iterate(eg_rev_copy_step, n, 0, sc) + ((z + z2) & 0)))));

effect(mmap) fn eg_out_bytes(dst:int, cap:int, pos:int, src:int, len:int, sc:int) -> int =
  (len <= 0 || pos < 0 || pos + len > cap) ? pos : (
    let z = eg_copy_bytes(dst + pos, src, len, sc) in
    pos + len + (z & 0));

effect(mmap) fn eg_out_bp_pct(dst:int, cap:int, pos:int, bp:int, sc:int) -> int =
  let ip = bp / 100 in
  let fp = bp % 100 in
  let p1 = pos + eg_out_u64(dst + pos, cap - pos, ip, sc) in
  (p1 + 3 > cap) ? pos : (
    let z = eg_sb(dst, p1, 46) + eg_sb(dst, p1 + 1, 48 + (fp / 10)) + eg_sb(dst, p1 + 2, 48 + (fp % 10)) in
    p1 + 3 + (z & 0));

effect(mmap) fn eg_gp_skip_ws_step(pos:int, i:int, cfg:int) -> int =
  let buf = eg_rd64(cfg, 0) in
  let blen = eg_rd64(cfg, 8) in
  pos >= blen ? pos : (
    let c = eg_ub(buf, pos) in
    (c == 32 || c == 9 || c == 10 || c == 13) ? pos + 1 : pos);

effect(mmap) fn eg_gp_skip_ws(buf:int, blen:int, pos:int, sc:int) -> int =
  let z = eg_wr64(sc, 0, buf) + eg_wr64(sc, 8, blen) in
  iterate(eg_gp_skip_ws_step, 32, pos, sc) + (z & 0);

effect(mmap) fn eg_skip_hws_step(pos:int, i:int, cfg:int) -> int =
  let buf = eg_rd64(cfg, 0) in
  let blen = eg_rd64(cfg, 8) in
  pos >= blen ? pos : (
    let c = eg_ub(buf, pos) in
    (c == 32 || c == 9) ? pos + 1 : pos);

effect(mmap) fn eg_skip_hws(buf:int, blen:int, pos:int, sc:int) -> int =
  let z = eg_wr64(sc, 0, buf) + eg_wr64(sc, 8, blen) in
  iterate(eg_skip_hws_step, 32, pos, sc) + (z & 0);

effect(mmap) fn eg_parse_u64_step(acc:int, i:int, cfg:int) -> int =
  let stopped = eg_rd64(cfg, 16) in
  stopped != 0 ? acc : (
    let buf = eg_rd64(cfg, 0) in
    let blen = eg_rd64(cfg, 8) in
    let pos = eg_rd64(cfg, 24) in
    pos >= blen ? (let z = eg_wr64(cfg, 16, 1) in acc + (z & 0)) : (
      let c = eg_ub(buf, pos) in
      (c >= 48 && c <= 57) ? (
        let z = eg_wr64(cfg, 24, pos + 1) + eg_wr64(cfg, 32, eg_rd64(cfg, 32) + 1) in
        acc * 10 + (c - 48) + (z & 0)
      ) : (let z = eg_wr64(cfg, 16, 1) in acc + (z & 0))));

effect(mmap) fn eg_parse_u64(buf:int, blen:int, pos:int, def_val:int, sc:int) -> int =
  let z = eg_wr64(sc, 0, buf) + eg_wr64(sc, 8, blen) + eg_wr64(sc, 16, 0) + eg_wr64(sc, 24, pos) + eg_wr64(sc, 32, 0) in
  let v = iterate(eg_parse_u64_step, 20, 0, sc) in
  eg_rd64(sc, 32) > 0 ? (v + (z & 0)) : (def_val + (z & 0));

effect(mmap) fn eg_parse_bp(buf:int, blen:int, pos:int, def_bp:int, sc:int) -> int =
  let ip = eg_parse_u64(buf, blen, pos, 0 - 1, sc) in
  ip < 0 ? def_bp : (
    let p2 = eg_rd64(sc, 24) in
    (p2 < blen && eg_ub(buf, p2) == 46) ? (
      let d1 = (p2 + 1 < blen && eg_ub(buf, p2 + 1) >= 48 && eg_ub(buf, p2 + 1) <= 57) ? (eg_ub(buf, p2 + 1) - 48) : 0 in
      let d2 = (p2 + 2 < blen && eg_ub(buf, p2 + 2) >= 48 && eg_ub(buf, p2 + 2) <= 57) ? (eg_ub(buf, p2 + 2) - 48) : 0 in
      ip * 100 + d1 * 10 + d2
    ) : ip * 100);

// Bounded YAML section/key lookup.
// cfg: 0=buf 8=blen 16=sec 24=seclen 32=key 40=klen 48=sc 56=in_sec 64=found_pos 72=line_pos
effect(mmap) fn eg_next_nl_step(pos:int, i:int, cfg:int) -> int =
  let buf = eg_rd64(cfg, 0) in
  let blen = eg_rd64(cfg, 8) in
  (pos >= blen || eg_ub(buf, pos) == 10) ? pos : pos + 1;

effect(mmap) fn eg_yaml_scan_line(acc:int, i:int, cfg:int) -> int =
  eg_rd64(cfg, 64) >= 0 ? acc : (
    let buf = eg_rd64(cfg, 0) in
    let blen = eg_rd64(cfg, 8) in
    let lp = eg_rd64(cfg, 72) in
    lp >= blen ? acc : (
      let sec = eg_rd64(cfg, 16) in
      let seclen = eg_rd64(cfg, 24) in
      let key = eg_rd64(cfg, 32) in
      let klen = eg_rd64(cfg, 40) in
      let sc = eg_rd64(cfg, 48) in
      let in_sec = eg_rd64(cfg, 56) in
      let c0 = eg_ub(buf, lp) in
      let nl = iterate(eg_next_nl_step, 1024, lp, cfg) in
      let nlp = (nl < blen && eg_ub(buf, nl) == 10) ? nl + 1 : nl in
      let z_sec = (c0 != 32 && c0 != 9 && c0 != 35 && c0 != 10 && c0 != 13) ? (
        (lp + seclen < blen && eg_match_at(buf, lp, sec, seclen, sc) == 1 && eg_ub(buf, lp + seclen) == 58) ?
          eg_wr64(cfg, 56, 1) : eg_wr64(cfg, 56, 0)
      ) : (
        (in_sec == 1 && (c0 == 32 || c0 == 9)) ? (
          let kp = eg_skip_hws(buf, blen, lp, sc) in
          (kp + klen < blen && eg_match_at(buf, kp, key, klen, sc) == 1 && eg_ub(buf, kp + klen) == 58) ? (
            let vp = eg_skip_hws(buf, blen, kp + klen + 1, sc) in
            eg_wr64(cfg, 64, vp)
          ) : 0
        ) : 0
      ) in
      let z_adv = eg_wr64(cfg, 72, nlp) in
      acc + ((z_sec + z_adv) & 0)));

effect(mmap) fn eg_yaml_find_val(buf:int, blen:int, sec:int, seclen:int, key:int, klen:int, cfg:int, sc:int) -> int =
  let z = eg_wr64(cfg, 0, buf) + eg_wr64(cfg, 8, blen) + eg_wr64(cfg, 16, sec) + eg_wr64(cfg, 24, seclen) +
          eg_wr64(cfg, 32, key) + eg_wr64(cfg, 40, klen) + eg_wr64(cfg, 48, sc) + eg_wr64(cfg, 56, 0) +
          eg_wr64(cfg, 64, 0 - 1) + eg_wr64(cfg, 72, 0) in
  let zr = iterate(eg_yaml_scan_line, 2048, 0, cfg) in
  eg_rd64(cfg, 64) + ((z + zr) & 0);

effect(mmap) fn eg_yaml_parse_bool_at(buf:int, blen:int, pos:int, def_val:int) -> int =
  pos < 0 || pos >= blen ? def_val : (
    let c0 = eg_ub(buf, pos) in
    let p = (c0 == 34 || c0 == 39) ? pos + 1 : pos in
    p >= blen ? def_val : (
      let c = eg_ub(buf, p) in
      (c == 116 || c == 84 || c == 49) ? 1 : ((c == 102 || c == 70 || c == 48) ? 0 : def_val)));

effect(mmap) fn eg_yaml_bool_in_sec(buf:int, blen:int, sec:int, seclen:int, key:int, klen:int, def_val:int, cfg:int, sc:int) -> int =
  let vp = eg_yaml_find_val(buf, blen, sec, seclen, key, klen, cfg, sc) in
  vp < 0 ? def_val : eg_yaml_parse_bool_at(buf, blen, vp, def_val);

effect(mmap) fn eg_yaml_int_in_sec(buf:int, blen:int, sec:int, seclen:int, key:int, klen:int, def_val:int, cfg:int, sc:int) -> int =
  let vp = eg_yaml_find_val(buf, blen, sec, seclen, key, klen, cfg, sc) in
  vp < 0 ? def_val : eg_parse_u64(buf, blen, vp, def_val, sc);

// Bounded JSON "key": value finder.
effect(mmap) fn eg_json_val_pos(buf:int, blen:int, key:int, klen:int, cfg:int, sc:int) -> int =
  let qk = sc + 64 in
  klen > 60 ? (0 - 1) : (
    let zq = eg_sb(qk, 0, 34) + eg_copy_bytes(qk + 1, key, klen, sc) + eg_sb(qk, klen + 1, 34) in
    let kp = eg_find(buf, blen, qk, klen + 2, cfg, sc) in
    kp < 0 ? (0 - 1 + (zq & 0)) : (
      let p1 = eg_gp_skip_ws(buf, blen, kp + klen + 2, sc) in
      (p1 < blen && eg_ub(buf, p1) == 58) ? eg_gp_skip_ws(buf, blen, p1 + 1, sc) + (zq & 0) : (0 - 1 + (zq & 0))));

effect(mmap) fn eg_json_bool(buf:int, blen:int, key:int, klen:int, def_val:int, cfg:int, sc:int) -> int =
  let vp = eg_json_val_pos(buf, blen, key, klen, cfg, sc) in
  (vp < 0 || vp >= blen) ? def_val : (
    let c = eg_ub(buf, vp) in
    c == 116 ? 1 : (c == 102 ? 0 : def_val));

effect(mmap) fn eg_json_int(buf:int, blen:int, key:int, klen:int, def_val:int, cfg:int, sc:int) -> int =
  let vp = eg_json_val_pos(buf, blen, key, klen, cfg, sc) in
  (vp < 0 || vp >= blen) ? def_val : eg_parse_u64(buf, blen, vp, def_val, sc);

effect(mmap) fn eg_json_bp(buf:int, blen:int, key:int, klen:int, def_bp:int, cfg:int, sc:int) -> int =
  let vp = eg_json_val_pos(buf, blen, key, klen, cfg, sc) in
  (vp < 0 || vp >= blen) ? def_bp : eg_parse_bp(buf, blen, vp, def_bp, sc);

// Howard Hinnant days_from_civil(y, m, d) -> Unix epoch seconds for UTC ISO-8601 YYYY-MM-DDTHH:MM:SS.
effect(mmap) fn eg_d2(p:int, o:int) -> int = (eg_ub(p, o) - 48) * 10 + (eg_ub(p, o + 1) - 48);
effect(mmap) fn eg_d4(p:int, o:int) -> int = eg_d2(p, o) * 100 + eg_d2(p, o + 2);

effect(mmap) fn eg_parse_iso_utc(p:int, max_len:int) -> int =
  (max_len < 19 || eg_ub(p, 4) != 45 || eg_ub(p, 7) != 45 || eg_ub(p, 10) != 84 ||
   eg_ub(p, 13) != 58 || eg_ub(p, 16) != 58) ? (0 - 1) : (
    let y0 = eg_d4(p, 0) in
    let m0 = eg_d2(p, 5) in
    let d0 = eg_d2(p, 8) in
    let hh = eg_d2(p, 11) in
    let mm = eg_d2(p, 14) in
    let ss = eg_d2(p, 17) in
    (y0 < 1970 || m0 < 1 || m0 > 12 || d0 < 1 || d0 > 31 || hh > 23 || mm > 59 || ss > 59) ? (0 - 1) : (
      let y = m0 <= 2 ? y0 - 1 : y0 in
      let era = y / 400 in
      let yoe = y - era * 400 in
      let mp = m0 > 2 ? m0 - 3 : m0 + 9 in
      let doy = (153 * mp + 2) / 5 + d0 - 1 in
      let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy in
      let days = era * 146097 + doe - 719468 in
      days * 86400 + hh * 3600 + mm * 60 + ss));

// Check a required readiness key inside status.json: appends key name to outbuf if missing/false.
effect(mmap) fn eg_chk_req_key(jbuf:int, jlen:int, key:int, klen:int, outbuf:int, outpos:int, cfg:int, sc:int) -> int =
  eg_json_bool(jbuf, jlen, key, klen, 0, cfg, sc) == 1 ? outpos : (
    let p1 = outpos > 0 ? (let zc = eg_sb(outbuf, outpos, 44) in outpos + 1 + (zc & 0)) : outpos in
    eg_out_bytes(outbuf, 4096, p1, key, klen, sc));

// Parse CLI args for --auto-destructive-gate (strict NUL-terminated flag match, fail-closed rc=2 on unknown).
// state slots in ctx+1536: 0=err 8=has_rjson 16=has_chk 24=skip_next
effect(mmap) fn eg_adg_arg_step(acc:int, i:int, ctx:int) -> int =
  let st = ctx + 1536 in
  (eg_rd64(st, 0) != 0) ? acc : (
    let sn = eg_rd64(st, 24) in
    sn != 0 ? (let z = eg_wr64(st, 24, 0) in acc + (z & 0)) : (
      let a = cli_argv_ptr(i + 2) in
      let argc = cli_argc() in
      let sc = ctx + 348160 in
      let lbase = ctx + 2048 in
      eg_cstr_eq(a, lbase + 128, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 2) : (
          let r = eg_copy_cstr_bounded(ctx + 256, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 24, 1))
      ) : (
      eg_cstr_eq(a, lbase + 192, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 2) : (
          let r = eg_copy_cstr_bounded(ctx + 512, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 8, 1) + eg_wr64(st, 24, 1))
      ) : (
      eg_cstr_eq(a, lbase + 256, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 2) : (
          let r = eg_copy_cstr_bounded(ctx + 768, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 24, 1))
      ) : (
      eg_cstr_eq(a, lbase + 576, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 2) : (
          let r = eg_copy_cstr_bounded(ctx + 1280, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 16, 1) + eg_wr64(st, 24, 1))
      ) : eg_wr64(st, 0, 2))))));

effect(mmap, fs_ro, openat, read, write, close, exit_group) fn eg_auto_destructive_gate(mem:int) -> int =
  let ctx = sys_mmap_rw(524288) in
  let cfg = ctx + 0 in
  let sc = ctx + 348160 in
  let st = ctx + 1536 in
  let lbase = ctx + 2048 in
  let ppol = ctx + 256 in
  let prjs = ctx + 512 in
  let pstat = ctx + 768 in
  let pchk = ctx + 1280 in
  let outbuf = ctx + 8192 in
  let pbuf = ctx + 16384 in
  let jbuf = ctx + 81920 in
  let rctx = ctx + 344064 in
  let zl = eg_put_f_policy(lbase + 128) + eg_put_f_rjson(lbase + 192) +
           eg_put_f_status(lbase + 256) + eg_put_f_chkpath(lbase + 576) +
           eg_put_d_policy(ppol) + eg_put_d_status(pstat) +
           eg_put_s_safety(lbase + 768) + eg_put_k_destr(lbase + 832) +
           eg_put_k_repro(lbase + 896) + eg_put_k_recov(lbase + 960) +
           eg_put_jk_ready(lbase + 1024) + eg_put_jk_failed(lbase + 1088) +
           eg_put_jk_reason(lbase + 1152) +
           eg_put_r1(lbase + 1216) + eg_put_r2(lbase + 1280) + eg_put_r3(lbase + 1344) +
           eg_put_r4(lbase + 1408) + eg_put_r5(lbase + 1472) + eg_put_r6(lbase + 1536) +
           eg_put_r7(lbase + 1600) in
  let argc = cli_argc() in
  let za = argc > 2 ? iterate(eg_adg_arg_step, argc - 2, 0, ctx) : 0 in
  let err = eg_rd64(st, 0) in
  err != 0 ? (
    let we = err == 78 ? sys_write(2, "AUTO_DESTRUCTIVE_GATE=BAD_PATH\n", 31) : sys_write(2, "GS_ENTRYPOINT_GUARD=ERR reason=invalid_args\n", 44) in
    sys_exit(err + ((zl + za + we) & 0))
  ) : (
    let has_rjs = eg_rd64(st, 8) in
    let has_chk = eg_rd64(st, 16) in
    let ok_p = eg_path_safe(ppol, 256, sc) in
    let ok_s = eg_path_safe(pstat, 256, sc) in
    let ok_r = has_rjs == 1 ? eg_path_safe(prjs, 256, sc) : 1 in
    let ok_c = has_chk == 1 ? eg_path_safe(pchk, 256, sc) : 1 in
    (ok_p == 0 || ok_s == 0 || ok_r == 0 || ok_c == 0) ? (
      let we = sys_write(2, "AUTO_DESTRUCTIVE_GATE=BAD_PATH\n", 31) in
      sys_exit(78 + (we & 0))
    ) : (
      let plen = eg_read_all(ppol, pbuf, 65536, rctx) in
      plen < 0 ? (
        let we = sys_write(2, "AUTO_DESTRUCTIVE_GATE=OPEN_FAIL policy\n", 39) in
        sys_exit(79 + (we & 0))
      ) : (
        let d_en = eg_yaml_bool_in_sec(pbuf, plen, lbase + 768, 6, lbase + 832, 19, 0, cfg, sc) in
        let rp_en = eg_yaml_bool_in_sec(pbuf, plen, lbase + 768, 6, lbase + 896, 32, d_en, cfg, sc) in
        let rc_en = eg_yaml_bool_in_sec(pbuf, plen, lbase + 768, 6, lbase + 960, 27, d_en, cfg, sc) in
        d_en == 0 ? (
          let w = (rp_en == 1 && rc_en == 1) ? sys_write(1, "AUTO_DESTRUCTIVE_GATE=DRY_RUN_POLICY_DISABLED safe_tiers=reproducible,recovery\n", 79) :
                  (rp_en == 1 ? sys_write(1, "AUTO_DESTRUCTIVE_GATE=DRY_RUN_POLICY_DISABLED safe_tiers=reproducible\n", 70) :
                  (rc_en == 1 ? sys_write(1, "AUTO_DESTRUCTIVE_GATE=DRY_RUN_POLICY_DISABLED safe_tiers=recovery\n", 66) :
                                sys_write(1, "AUTO_DESTRUCTIVE_GATE=DRY_RUN_POLICY_DISABLED\n", 46))) in
          sys_exit(w > 0 ? 0 : 1)
        ) : (
          has_rjs == 1 ? (
            let jlen = eg_read_all(prjs, jbuf, 262144, rctx) in
            jlen < 0 ? (
              let we = sys_write(2, "AUTO_DESTRUCTIVE_GATE=OPEN_FAIL readiness\n", 42) in
              sys_exit(79 + (we & 0))
            ) : (
              let rdy = eg_json_bool(jbuf, jlen, lbase + 1024, 5, 0, cfg, sc) in
              rdy == 1 ? (
                let w = sys_write(1, "AUTO_DESTRUCTIVE_GATE=READY backend=github\n", 43) in
                sys_exit(w == 43 ? 0 : 1)
              ) : (
                let w1 = sys_write(2, "AUTO_DESTRUCTIVE_GATE=BLOCK readiness=not_ready\n", 48) in
                sys_exit(1 + (w1 & 0))
              )
            )
          ) : (
            let jlen = eg_read_all(pstat, jbuf, 262144, rctx) in
            jlen < 0 ? (
              let we = sys_write(2, "AUTO_DESTRUCTIVE_GATE=OPEN_FAIL status\n", 39) in
              sys_exit(79 + (we & 0))
            ) : (
              let f0 = 0 in
              let f1 = eg_chk_req_key(jbuf, jlen, lbase + 1216, 30, outbuf, f0, cfg, sc) in
              let f2 = eg_chk_req_key(jbuf, jlen, lbase + 1280, 31, outbuf, f1, cfg, sc) in
              let f3 = eg_chk_req_key(jbuf, jlen, lbase + 1344, 24, outbuf, f2, cfg, sc) in
              let f4 = eg_chk_req_key(jbuf, jlen, lbase + 1408, 25, outbuf, f3, cfg, sc) in
              let f5 = eg_chk_req_key(jbuf, jlen, lbase + 1472, 37, outbuf, f4, cfg, sc) in
              let f6 = eg_chk_req_key(jbuf, jlen, lbase + 1536, 29, outbuf, f5, cfg, sc) in
              let f7 = eg_chk_req_key(jbuf, jlen, lbase + 1600, 34, outbuf, f6, cfg, sc) in
              f7 == 0 ? (
                let w = sys_write(1, "AUTO_DESTRUCTIVE_GATE=READY backend=github\n", 43) in
                sys_exit(w == 43 ? 0 : 1)
              ) : (
                let w1 = sys_write(2, "AUTO_DESTRUCTIVE_GATE=BLOCK readiness=", 38) in
                let w2 = sys_write(2, outbuf, f7) in
                let w3 = sys_write(2, "\n", 1) in
                sys_exit(1 + ((w1 + w2 + w3) & 0))
              )
            )
          )
        )
      )
    )
  );

// Parse CLI args for --direct-reclaim-priority.
// state slots in ctx+1536: 0=err 8=json 16=req_active 24=skip_next 32=has_stale 40=has_chk 48=has_rootbp 56=rootbp_val
effect(mmap) fn eg_drp_arg_step(acc:int, i:int, ctx:int) -> int =
  let st = ctx + 1536 in
  (eg_rd64(st, 0) != 0) ? acc : (
    let sn = eg_rd64(st, 24) in
    sn != 0 ? (let z = eg_wr64(st, 24, 0) in acc + (z & 0)) : (
      let a = cli_argv_ptr(i + 2) in
      let argc = cli_argc() in
      let sc = ctx + 348160 in
      let lbase = ctx + 2048 in
      eg_cstr_eq(a, lbase + 384, 32, sc) == 1 ? eg_wr64(st, 8, 1) : (
      eg_cstr_eq(a, lbase + 448, 32, sc) == 1 ? eg_wr64(st, 16, 1) : (
      eg_cstr_eq(a, lbase + 128, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 2) : (
          let r = eg_copy_cstr_bounded(ctx + 256, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 24, 1))
      ) : (
      eg_cstr_eq(a, lbase + 320, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 2) : (
          let r = eg_copy_cstr_bounded(ctx + 1024, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 32, 1) + eg_wr64(st, 24, 1))
      ) : (
      eg_cstr_eq(a, lbase + 576, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 2) : (
          let r = eg_copy_cstr_bounded(ctx + 1280, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 40, 1) + eg_wr64(st, 24, 1))
      ) : (
      eg_cstr_eq(a, lbase + 512, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 2) : (
          let p = cli_argv_ptr(i + 3) in
          let pl = eg_cstr_len(p, 16) in
          let v = eg_parse_u64(p, pl, 0, 0 - 1, sc) in
          (v < 0 || v > 10000) ? eg_wr64(st, 0, 2) : eg_wr64(st, 48, 1) + eg_wr64(st, 56, v) + eg_wr64(st, 24, 1))
      ) : eg_wr64(st, 0, 2))))))));

effect(mmap) fn eg_put_drp_j0(p:int) -> int =
  let z = eg_sb(p, 0, 123) + eg_sb(p, 1, 34) + eg_sb(p, 2, 97) + eg_sb(p, 3, 99) + eg_sb(p, 4, 116) + eg_sb(p, 5, 105) + eg_sb(p, 6, 118) + eg_sb(p, 7, 101) + eg_sb(p, 8, 34) + eg_sb(p, 9, 58) in 10 + (z & 0);

effect(mmap) fn eg_put_drp_j1(p:int) -> int =
  let z = eg_sb(p, 0, 44) + eg_sb(p, 1, 34) + eg_sb(p, 2, 98) + eg_sb(p, 3, 97) + eg_sb(p, 4, 99) + eg_sb(p, 5, 107) + eg_sb(p, 6, 108) + eg_sb(p, 7, 111) + eg_sb(p, 8, 103) + eg_sb(p, 9, 95) + eg_sb(p, 10, 98) + eg_sb(p, 11, 121) + eg_sb(p, 12, 116) + eg_sb(p, 13, 101) + eg_sb(p, 14, 115) + eg_sb(p, 15, 34) + eg_sb(p, 16, 58) + eg_sb(p, 17, 48) + eg_sb(p, 18, 44) + eg_sb(p, 19, 34) + eg_sb(p, 20, 112) + eg_sb(p, 21, 117) + eg_sb(p, 22, 98) + eg_sb(p, 23, 108) + eg_sb(p, 24, 105) + eg_sb(p, 25, 99) + eg_sb(p, 26, 95) + eg_sb(p, 27, 100) + eg_sb(p, 28, 97) + eg_sb(p, 29, 116) + eg_sb(p, 30, 97) + eg_sb(p, 31, 95) + eg_sb(p, 32, 97) + eg_sb(p, 33, 99) + eg_sb(p, 34, 116) + eg_sb(p, 35, 105) + eg_sb(p, 36, 118) + eg_sb(p, 37, 101) + eg_sb(p, 38, 34) + eg_sb(p, 39, 58) in 40 + (z & 0);

effect(mmap) fn eg_put_drp_j2(p:int) -> int =
  let z = eg_sb(p, 0, 44) + eg_sb(p, 1, 34) + eg_sb(p, 2, 114) + eg_sb(p, 3, 101) + eg_sb(p, 4, 97) + eg_sb(p, 5, 115) + eg_sb(p, 6, 111) + eg_sb(p, 7, 110) + eg_sb(p, 8, 34) + eg_sb(p, 9, 58) + eg_sb(p, 10, 34) in 11 + (z & 0);

effect(mmap) fn eg_put_drp_r_pub(p:int) -> int =
  let z = eg_sb(p, 0, 112) + eg_sb(p, 1, 117) + eg_sb(p, 2, 98) + eg_sb(p, 3, 108) + eg_sb(p, 4, 105) + eg_sb(p, 5, 99) + eg_sb(p, 6, 45) + eg_sb(p, 7, 100) + eg_sb(p, 8, 97) + eg_sb(p, 9, 116) + eg_sb(p, 10, 97) in 11 + (z & 0);

effect(mmap) fn eg_put_drp_r_st(p:int) -> int =
  let z = eg_sb(p, 0, 112) + eg_sb(p, 1, 114) + eg_sb(p, 2, 111) + eg_sb(p, 3, 100) + eg_sb(p, 4, 117) + eg_sb(p, 5, 99) + eg_sb(p, 6, 116) + eg_sb(p, 7, 105) + eg_sb(p, 8, 118) + eg_sb(p, 9, 101) + eg_sb(p, 10, 45) + eg_sb(p, 11, 115) + eg_sb(p, 12, 116) + eg_sb(p, 13, 97) + eg_sb(p, 14, 108) + eg_sb(p, 15, 101) + eg_sb(p, 16, 45) + eg_sb(p, 17, 119) + eg_sb(p, 18, 111) + eg_sb(p, 19, 114) + eg_sb(p, 20, 107) + eg_sb(p, 21, 115) + eg_sb(p, 22, 112) + eg_sb(p, 23, 97) + eg_sb(p, 24, 99) + eg_sb(p, 25, 101) + eg_sb(p, 26, 115) in 27 + (z & 0);

effect(mmap) fn eg_put_drp_r_no(p:int) -> int =
  let z = eg_sb(p, 0, 110) + eg_sb(p, 1, 111) + eg_sb(p, 2, 110) + eg_sb(p, 3, 101) in 4 + (z & 0);

effect(mmap) fn eg_put_drp_j3(p:int) -> int =
  let z = eg_sb(p, 0, 34) + eg_sb(p, 1, 44) + eg_sb(p, 2, 34) + eg_sb(p, 3, 114) + eg_sb(p, 4, 111) + eg_sb(p, 5, 111) + eg_sb(p, 6, 116) + eg_sb(p, 7, 95) + eg_sb(p, 8, 117) + eg_sb(p, 9, 115) + eg_sb(p, 10, 101) + eg_sb(p, 11, 100) + eg_sb(p, 12, 95) + eg_sb(p, 13, 112) + eg_sb(p, 14, 101) + eg_sb(p, 15, 114) + eg_sb(p, 16, 99) + eg_sb(p, 17, 101) + eg_sb(p, 18, 110) + eg_sb(p, 19, 116) + eg_sb(p, 20, 34) + eg_sb(p, 21, 58) in 22 + (z & 0);

effect(mmap) fn eg_put_drp_j4(p:int) -> int =
  let z = eg_sb(p, 0, 44) + eg_sb(p, 1, 34) + eg_sb(p, 2, 115) + eg_sb(p, 3, 116) + eg_sb(p, 4, 97) + eg_sb(p, 5, 108) + eg_sb(p, 6, 101) + eg_sb(p, 7, 95) + eg_sb(p, 8, 119) + eg_sb(p, 9, 111) + eg_sb(p, 10, 114) + eg_sb(p, 11, 107) + eg_sb(p, 12, 115) + eg_sb(p, 13, 112) + eg_sb(p, 14, 97) + eg_sb(p, 15, 99) + eg_sb(p, 16, 101) + eg_sb(p, 17, 95) + eg_sb(p, 18, 97) + eg_sb(p, 19, 99) + eg_sb(p, 20, 116) + eg_sb(p, 21, 105) + eg_sb(p, 22, 118) + eg_sb(p, 23, 101) + eg_sb(p, 24, 34) + eg_sb(p, 25, 58) in 26 + (z & 0);

effect(mmap) fn eg_put_drp_j5(p:int) -> int =
  let z = eg_sb(p, 0, 44) + eg_sb(p, 1, 34) + eg_sb(p, 2, 100) + eg_sb(p, 3, 101) + eg_sb(p, 4, 108) + eg_sb(p, 5, 101) + eg_sb(p, 6, 116) + eg_sb(p, 7, 101) + eg_sb(p, 8, 100) + eg_sb(p, 9, 34) + eg_sb(p, 10, 58) in 11 + (z & 0);

effect(mmap) fn eg_put_drp_j6(p:int) -> int =
  let z = eg_sb(p, 0, 44) + eg_sb(p, 1, 34) + eg_sb(p, 2, 100) + eg_sb(p, 3, 101) + eg_sb(p, 4, 108) + eg_sb(p, 5, 101) + eg_sb(p, 6, 116) + eg_sb(p, 7, 101) + eg_sb(p, 8, 100) + eg_sb(p, 9, 95) + eg_sb(p, 10, 98) + eg_sb(p, 11, 121) + eg_sb(p, 12, 116) + eg_sb(p, 13, 101) + eg_sb(p, 14, 115) + eg_sb(p, 15, 34) + eg_sb(p, 16, 58) in 17 + (z & 0);

effect(mmap) fn eg_put_drp_j7(p:int) -> int =
  let z = eg_sb(p, 0, 125) + eg_sb(p, 1, 10) in 2 + (z & 0);

effect(mmap, fs_ro, openat, read, write, close, clock_gettime, exit_group) fn eg_direct_reclaim_priority(mem:int) -> int =
  let ctx = sys_mmap_rw(524288) in
  let cfg = ctx + 0 in
  let sc = ctx + 348160 in
  let st = ctx + 1536 in
  let ts = ctx + 1664 in
  let lbase = ctx + 2048 in
  let ppol = ctx + 256 in
  let pstale = ctx + 1024 in
  let pchk = ctx + 1280 in
  let outbuf = ctx + 8192 in
  let pbuf = ctx + 16384 in
  let jbuf = ctx + 81920 in
  let rctx = ctx + 344064 in
  let zl = eg_put_f_policy(lbase + 128) + eg_put_f_stale(lbase + 320) +
           eg_put_f_json(lbase + 384) + eg_put_f_reqact(lbase + 448) +
           eg_put_f_rootbp(lbase + 512) + eg_put_f_chkpath(lbase + 576) +
           eg_put_d_policy(ppol) + eg_put_d_stale(pstale) +
           eg_put_s_tpdg(lbase + 768) + eg_put_s_wsgc(lbase + 832) +
           eg_put_k_en(lbase + 896) + eg_put_k_prp(lbase + 960) +
           eg_put_k_pbb(lbase + 1024) + eg_put_k_psma(lbase + 1088) +
           eg_put_k_prd(lbase + 1152) + eg_put_k_prdb(lbase + 1216) +
           eg_put_jk_rup(lbase + 1280) + eg_put_jk_gen(lbase + 1344) +
           eg_put_jk_del(lbase + 1408) + eg_put_jk_delb(lbase + 1472) +
           eg_put_j_true(lbase + 1536) + eg_put_j_false(lbase + 1600) in
  let argc = cli_argc() in
  let za = argc > 2 ? iterate(eg_drp_arg_step, argc - 2, 0, ctx) : 0 in
  let err = eg_rd64(st, 0) in
  err != 0 ? (
    let we = err == 78 ? sys_write(2, "DIRECT_RECLAIM_PRIORITY=BAD_PATH\n", 33) : sys_write(2, "GS_ENTRYPOINT_GUARD=ERR reason=invalid_args\n", 44) in
    sys_exit(err + ((zl + za + we) & 0))
  ) : (
    let json_m = eg_rd64(st, 8) in
    let req_act = eg_rd64(st, 16) in
    let has_stale = eg_rd64(st, 32) in
    let has_chk = eg_rd64(st, 40) in
    let has_rbp = eg_rd64(st, 48) in
    let ok_p = eg_path_safe(ppol, 256, sc) in
    let ok_s = eg_path_safe(pstale, 256, sc) in
    let ok_c = has_chk == 1 ? eg_path_safe(pchk, 256, sc) : 1 in
    (ok_p == 0 || ok_s == 0 || ok_c == 0) ? (
      let we = sys_write(2, "DIRECT_RECLAIM_PRIORITY=BAD_PATH\n", 33) in
      sys_exit(78 + (we & 0))
    ) : (
      let plen = eg_read_all(ppol, pbuf, 65536, rctx) in
      plen < 0 ? (
        let we = sys_write(2, "DIRECT_RECLAIM_PRIORITY=OPEN_FAIL policy\n", 41) in
        sys_exit(79 + (we & 0))
      ) : (
        let enabled = eg_yaml_bool_in_sec(pbuf, plen, lbase + 768, 22, lbase + 896, 7, 0, cfg, sc) in
        enabled == 0 ? sys_exit(0) : (
          let jlen = eg_read_all(pstale, jbuf, 262144, rctx) in
          (has_stale == 1 && jlen < 0) ? (
            let we = sys_write(2, "DIRECT_RECLAIM_PRIORITY=OPEN_FAIL stale_state\n", 46) in
            sys_exit(79 + (we & 0))
          ) : (
            let pub_thr_bp = eg_yaml_int_in_sec(pbuf, plen, lbase + 768, 22, lbase + 960, 21, 80, cfg, sc) * 100 in
            let min_backlog = eg_yaml_int_in_sec(pbuf, plen, lbase + 768, 22, lbase + 1024, 22, 8589934592, cfg, sc) in
            let stale_thr_bp = eg_yaml_int_in_sec(pbuf, plen, lbase + 832, 18, lbase + 960, 21, 75, cfg, sc) * 100 in
            let max_age_sec = eg_yaml_int_in_sec(pbuf, plen, lbase + 832, 18, lbase + 1088, 30, 30, cfg, sc) * 60 in
            let min_del = eg_yaml_int_in_sec(pbuf, plen, lbase + 832, 18, lbase + 1152, 25, 8, cfg, sc) in
            let min_delb = eg_yaml_int_in_sec(pbuf, plen, lbase + 832, 18, lbase + 1216, 29, 1073741824, cfg, sc) in
            let used_bp = has_rbp == 1 ? eg_rd64(st, 56) : (jlen > 0 ? eg_json_bp(jbuf, jlen, lbase + 1280, 17, 10000, cfg, sc) : 10000) in
            let zt = sys_clock_gettime(0, ts) in
            let now_sec = zt == 0 ? eg_rd64(ts, 0) : 0 in
            let gen_pos = jlen > 0 ? eg_json_val_pos(jbuf, jlen, lbase + 1344, 13, cfg, sc) : (0 - 1) in
            let stamp_sec = (gen_pos >= 0 && gen_pos + 20 < jlen && eg_ub(jbuf, gen_pos) == 34) ? eg_parse_iso_utc(jbuf + gen_pos + 1, jlen - gen_pos - 1) : (0 - 1) in
            let deleted = jlen > 0 ? eg_json_int(jbuf, jlen, lbase + 1408, 7, 0, cfg, sc) : 0 in
            let del_bytes = jlen > 0 ? eg_json_int(jbuf, jlen, lbase + 1472, 13, 0, cfg, sc) : 0 in
            let age_ok = (stamp_sec >= 0 && now_sec >= stamp_sec && now_sec - stamp_sec <= max_age_sec) ? 1 : 0 in
            let fresh = (used_bp >= stale_thr_bp && age_ok == 1) ? 1 : 0 in
            let stale_act = (fresh == 1 && (deleted >= min_del || del_bytes >= min_delb)) ? 1 : 0 in
            let pub_act = (used_bp >= pub_thr_bp && 0 >= min_backlog) ? 1 : 0 in
            let act = (pub_act == 1 || stale_act == 1) ? 1 : 0 in
            let rc = req_act == 1 ? (act == 1 ? 0 : 1) : (act == 1 ? 1 : 0) in
            json_m == 1 ? (
              let p0 = eg_put_drp_j0(outbuf) in
              let p1 = act == 1 ? eg_out_bytes(outbuf, 8192, p0, lbase + 1536, 4, sc) : eg_out_bytes(outbuf, 8192, p0, lbase + 1600, 5, sc) in
              let p2 = p1 + eg_put_drp_j1(outbuf + p1) in
              let p3 = pub_act == 1 ? eg_out_bytes(outbuf, 8192, p2, lbase + 1536, 4, sc) : eg_out_bytes(outbuf, 8192, p2, lbase + 1600, 5, sc) in
              let p4 = p3 + eg_put_drp_j2(outbuf + p3) in
              let p5 = pub_act == 1 ? p4 + eg_put_drp_r_pub(outbuf + p4) : (stale_act == 1 ? p4 + eg_put_drp_r_st(outbuf + p4) : p4 + eg_put_drp_r_no(outbuf + p4)) in
              let p6 = p5 + eg_put_drp_j3(outbuf + p5) in
              let p7 = eg_out_bp_pct(outbuf, 8192, p6, used_bp, sc) in
              let p8 = p7 + eg_put_drp_j4(outbuf + p7) in
              let p9 = stale_act == 1 ? eg_out_bytes(outbuf, 8192, p8, lbase + 1536, 4, sc) : eg_out_bytes(outbuf, 8192, p8, lbase + 1600, 5, sc) in
              let p10 = p9 + eg_put_drp_j5(outbuf + p9) in
              let p11 = p10 + eg_out_u64(outbuf + p10, 8192 - p10, deleted, sc) in
              let p12 = p11 + eg_put_drp_j6(outbuf + p11) in
              let p13 = p12 + eg_out_u64(outbuf + p12, 8192 - p12, del_bytes, sc) in
              let p14 = p13 + eg_put_drp_j7(outbuf + p13) in
              let w = sys_write(1, outbuf, p14) in
              sys_exit(w == p14 ? rc : 1)
            ) : (
              let w = act == 1 ? sys_write(2, "DIRECT_RECLAIM_PRIORITY=ACTIVE\n", 31) : 0 in
              sys_exit(rc + (w & 0))
            )
          )
        )
      )
    )
  );


// === --offsite-needed (pure-GS zero-libc ExecCondition for de2-restic-offsite-fallback.service) ===
effect(mmap) fn eg_put_f_on(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 111) + eg_sb(p, 3, 102) + eg_sb(p, 4, 102) + eg_sb(p, 5, 115) + eg_sb(p, 6, 105) + eg_sb(p, 7, 116) +
  eg_sb(p, 8, 101) + eg_sb(p, 9, 45) + eg_sb(p, 10, 110) + eg_sb(p, 11, 101) + eg_sb(p, 12, 101) + eg_sb(p, 13, 100) + eg_sb(p, 14, 101) + eg_sb(p, 15, 100) +
  eg_sb(p, 16, 0);

effect(mmap) fn eg_put_on_f_bg(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 98) + eg_sb(p, 3, 97) + eg_sb(p, 4, 99) + eg_sb(p, 5, 107) + eg_sb(p, 6, 117) + eg_sb(p, 7, 112) +
  eg_sb(p, 8, 45) + eg_sb(p, 9, 103) + eg_sb(p, 10, 97) + eg_sb(p, 11, 116) + eg_sb(p, 12, 101) + eg_sb(p, 13, 0);

effect(mmap) fn eg_put_on_f_og(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 111) + eg_sb(p, 3, 102) + eg_sb(p, 4, 102) + eg_sb(p, 5, 115) + eg_sb(p, 6, 105) + eg_sb(p, 7, 116) +
  eg_sb(p, 8, 101) + eg_sb(p, 9, 45) + eg_sb(p, 10, 103) + eg_sb(p, 11, 97) + eg_sb(p, 12, 116) + eg_sb(p, 13, 101) + eg_sb(p, 14, 0);

effect(mmap) fn eg_put_on_f_ne(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 110) + eg_sb(p, 3, 111) + eg_sb(p, 4, 119) + eg_sb(p, 5, 45) + eg_sb(p, 6, 101) + eg_sb(p, 7, 112) +
  eg_sb(p, 8, 111) + eg_sb(p, 9, 99) + eg_sb(p, 10, 104) + eg_sb(p, 11, 0);

effect(mmap) fn eg_put_on_def_bg(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 118) + eg_sb(p, 2, 97) + eg_sb(p, 3, 114) + eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 105) + eg_sb(p, 7, 98) +
  eg_sb(p, 8, 47) + eg_sb(p, 9, 115) + eg_sb(p, 10, 101) + eg_sb(p, 11, 114) + eg_sb(p, 12, 118) + eg_sb(p, 13, 101) + eg_sb(p, 14, 114) + eg_sb(p, 15, 45) +
  eg_sb(p, 16, 115) + eg_sb(p, 17, 116) + eg_sb(p, 18, 111) + eg_sb(p, 19, 114) + eg_sb(p, 20, 97) + eg_sb(p, 21, 103) + eg_sb(p, 22, 101) + eg_sb(p, 23, 45) +
  eg_sb(p, 24, 103) + eg_sb(p, 25, 99) + eg_sb(p, 26, 47) + eg_sb(p, 27, 103) + eg_sb(p, 28, 97) + eg_sb(p, 29, 116) + eg_sb(p, 30, 101) + eg_sb(p, 31, 115) +
  eg_sb(p, 32, 47) + eg_sb(p, 33, 98) + eg_sb(p, 34, 97) + eg_sb(p, 35, 99) + eg_sb(p, 36, 107) + eg_sb(p, 37, 117) + eg_sb(p, 38, 112) + eg_sb(p, 39, 45) +
  eg_sb(p, 40, 115) + eg_sb(p, 41, 117) + eg_sb(p, 42, 99) + eg_sb(p, 43, 99) + eg_sb(p, 44, 101) + eg_sb(p, 45, 115) + eg_sb(p, 46, 115) + eg_sb(p, 47, 46) +
  eg_sb(p, 48, 106) + eg_sb(p, 49, 115) + eg_sb(p, 50, 111) + eg_sb(p, 51, 110) + eg_sb(p, 52, 0);

effect(mmap) fn eg_put_on_def_og(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 118) + eg_sb(p, 2, 97) + eg_sb(p, 3, 114) + eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 105) + eg_sb(p, 7, 98) +
  eg_sb(p, 8, 47) + eg_sb(p, 9, 115) + eg_sb(p, 10, 101) + eg_sb(p, 11, 114) + eg_sb(p, 12, 118) + eg_sb(p, 13, 101) + eg_sb(p, 14, 114) + eg_sb(p, 15, 45) +
  eg_sb(p, 16, 115) + eg_sb(p, 17, 116) + eg_sb(p, 18, 111) + eg_sb(p, 19, 114) + eg_sb(p, 20, 97) + eg_sb(p, 21, 103) + eg_sb(p, 22, 101) + eg_sb(p, 23, 45) +
  eg_sb(p, 24, 103) + eg_sb(p, 25, 99) + eg_sb(p, 26, 47) + eg_sb(p, 27, 103) + eg_sb(p, 28, 97) + eg_sb(p, 29, 116) + eg_sb(p, 30, 101) + eg_sb(p, 31, 115) +
  eg_sb(p, 32, 47) + eg_sb(p, 33, 114) + eg_sb(p, 34, 101) + eg_sb(p, 35, 99) + eg_sb(p, 36, 111) + eg_sb(p, 37, 118) + eg_sb(p, 38, 101) + eg_sb(p, 39, 114) +
  eg_sb(p, 40, 121) + eg_sb(p, 41, 45) + eg_sb(p, 42, 107) + eg_sb(p, 43, 101) + eg_sb(p, 44, 121) + eg_sb(p, 45, 45) + eg_sb(p, 46, 111) + eg_sb(p, 47, 102) +
  eg_sb(p, 48, 102) + eg_sb(p, 49, 115) + eg_sb(p, 50, 105) + eg_sb(p, 51, 116) + eg_sb(p, 52, 101) + eg_sb(p, 53, 45) + eg_sb(p, 54, 118) + eg_sb(p, 55, 101) +
  eg_sb(p, 56, 114) + eg_sb(p, 57, 105) + eg_sb(p, 58, 102) + eg_sb(p, 59, 105) + eg_sb(p, 60, 101) + eg_sb(p, 61, 100) + eg_sb(p, 62, 46) + eg_sb(p, 63, 106) +
  eg_sb(p, 64, 115) + eg_sb(p, 65, 111) + eg_sb(p, 66, 110) + eg_sb(p, 67, 0);

effect(mmap) fn eg_put_on_hostpath(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 112) + eg_sb(p, 2, 114) + eg_sb(p, 3, 111) + eg_sb(p, 4, 99) + eg_sb(p, 5, 47) + eg_sb(p, 6, 115) + eg_sb(p, 7, 121) +
  eg_sb(p, 8, 115) + eg_sb(p, 9, 47) + eg_sb(p, 10, 107) + eg_sb(p, 11, 101) + eg_sb(p, 12, 114) + eg_sb(p, 13, 110) + eg_sb(p, 14, 101) + eg_sb(p, 15, 108) +
  eg_sb(p, 16, 47) + eg_sb(p, 17, 104) + eg_sb(p, 18, 111) + eg_sb(p, 19, 115) + eg_sb(p, 20, 116) + eg_sb(p, 21, 110) + eg_sb(p, 22, 97) + eg_sb(p, 23, 109) +
  eg_sb(p, 24, 101) + eg_sb(p, 25, 0);

effect(mmap) fn eg_put_on_k_sid(p:int) -> int =
  eg_sb(p, 0, 115) + eg_sb(p, 1, 110) + eg_sb(p, 2, 97) + eg_sb(p, 3, 112) + eg_sb(p, 4, 115) + eg_sb(p, 5, 104) + eg_sb(p, 6, 111) + eg_sb(p, 7, 116) +
  eg_sb(p, 8, 95) + eg_sb(p, 9, 105) + eg_sb(p, 10, 100) + eg_sb(p, 11, 0);

effect(mmap) fn eg_put_on_k_host(p:int) -> int =
  eg_sb(p, 0, 104) + eg_sb(p, 1, 111) + eg_sb(p, 2, 115) + eg_sb(p, 3, 116) + eg_sb(p, 4, 0);

effect(mmap) fn eg_put_on_k_gen(p:int) -> int =
  eg_sb(p, 0, 103) + eg_sb(p, 1, 101) + eg_sb(p, 2, 110) + eg_sb(p, 3, 101) + eg_sb(p, 4, 114) + eg_sb(p, 5, 97) + eg_sb(p, 6, 116) + eg_sb(p, 7, 101) +
  eg_sb(p, 8, 100) + eg_sb(p, 9, 95) + eg_sb(p, 10, 101) + eg_sb(p, 11, 112) + eg_sb(p, 12, 111) + eg_sb(p, 13, 99) + eg_sb(p, 14, 104) + eg_sb(p, 15, 0);

effect(mmap) fn eg_put_on_k_vutc(p:int) -> int =
  eg_sb(p, 0, 118) + eg_sb(p, 1, 101) + eg_sb(p, 2, 114) + eg_sb(p, 3, 105) + eg_sb(p, 4, 102) + eg_sb(p, 5, 105) + eg_sb(p, 6, 101) + eg_sb(p, 7, 100) +
  eg_sb(p, 8, 95) + eg_sb(p, 9, 97) + eg_sb(p, 10, 116) + eg_sb(p, 11, 95) + eg_sb(p, 12, 117) + eg_sb(p, 13, 116) + eg_sb(p, 14, 99) + eg_sb(p, 15, 0);

effect(mmap) fn eg_put_on_k_b1(p:int) -> int =
  eg_sb(p, 0, 108) + eg_sb(p, 1, 97) + eg_sb(p, 2, 116) + eg_sb(p, 3, 101) + eg_sb(p, 4, 115) + eg_sb(p, 5, 116) + eg_sb(p, 6, 95) + eg_sb(p, 7, 115) +
  eg_sb(p, 8, 110) + eg_sb(p, 9, 97) + eg_sb(p, 10, 112) + eg_sb(p, 11, 115) + eg_sb(p, 12, 104) + eg_sb(p, 13, 111) + eg_sb(p, 14, 116) + eg_sb(p, 15, 95) +
  eg_sb(p, 16, 105) + eg_sb(p, 17, 100) + eg_sb(p, 18, 115) + eg_sb(p, 19, 95) + eg_sb(p, 20, 109) + eg_sb(p, 21, 97) + eg_sb(p, 22, 116) + eg_sb(p, 23, 99) +
  eg_sb(p, 24, 104) + eg_sb(p, 25, 0);

effect(mmap) fn eg_put_on_k_b2(p:int) -> int =
  eg_sb(p, 0, 114) + eg_sb(p, 1, 101) + eg_sb(p, 2, 99) + eg_sb(p, 3, 111) + eg_sb(p, 4, 118) + eg_sb(p, 5, 101) + eg_sb(p, 6, 114) + eg_sb(p, 7, 121) +
  eg_sb(p, 8, 95) + eg_sb(p, 9, 107) + eg_sb(p, 10, 101) + eg_sb(p, 11, 121) + eg_sb(p, 12, 95) + eg_sb(p, 13, 108) + eg_sb(p, 14, 111) + eg_sb(p, 15, 99) +
  eg_sb(p, 16, 97) + eg_sb(p, 17, 108) + eg_sb(p, 18, 95) + eg_sb(p, 19, 115) + eg_sb(p, 20, 110) + eg_sb(p, 21, 97) + eg_sb(p, 22, 112) + eg_sb(p, 23, 115) +
  eg_sb(p, 24, 104) + eg_sb(p, 25, 111) + eg_sb(p, 26, 116) + eg_sb(p, 27, 95) + eg_sb(p, 28, 109) + eg_sb(p, 29, 97) + eg_sb(p, 30, 116) + eg_sb(p, 31, 99) +
  eg_sb(p, 32, 104) + eg_sb(p, 33, 0);

effect(mmap) fn eg_put_on_k_b3(p:int) -> int =
  eg_sb(p, 0, 114) + eg_sb(p, 1, 101) + eg_sb(p, 2, 99) + eg_sb(p, 3, 111) + eg_sb(p, 4, 118) + eg_sb(p, 5, 101) + eg_sb(p, 6, 114) + eg_sb(p, 7, 121) +
  eg_sb(p, 8, 95) + eg_sb(p, 9, 107) + eg_sb(p, 10, 101) + eg_sb(p, 11, 121) + eg_sb(p, 12, 95) + eg_sb(p, 13, 114) + eg_sb(p, 14, 101) + eg_sb(p, 15, 109) +
  eg_sb(p, 16, 111) + eg_sb(p, 17, 116) + eg_sb(p, 18, 101) + eg_sb(p, 19, 95) + eg_sb(p, 20, 115) + eg_sb(p, 21, 110) + eg_sb(p, 22, 97) + eg_sb(p, 23, 112) +
  eg_sb(p, 24, 115) + eg_sb(p, 25, 104) + eg_sb(p, 26, 111) + eg_sb(p, 27, 116) + eg_sb(p, 28, 95) + eg_sb(p, 29, 109) + eg_sb(p, 30, 97) + eg_sb(p, 31, 116) +
  eg_sb(p, 32, 99) + eg_sb(p, 33, 104) + eg_sb(p, 34, 0);

effect(mmap) fn eg_put_on_k_b4(p:int) -> int =
  eg_sb(p, 0, 114) + eg_sb(p, 1, 101) + eg_sb(p, 2, 109) + eg_sb(p, 3, 111) + eg_sb(p, 4, 116) + eg_sb(p, 5, 101) + eg_sb(p, 6, 95) + eg_sb(p, 7, 114) +
  eg_sb(p, 8, 101) + eg_sb(p, 9, 112) + eg_sb(p, 10, 111) + eg_sb(p, 11, 115) + eg_sb(p, 12, 105) + eg_sb(p, 13, 116) + eg_sb(p, 14, 111) + eg_sb(p, 15, 114) +
  eg_sb(p, 16, 121) + eg_sb(p, 17, 95) + eg_sb(p, 18, 111) + eg_sb(p, 19, 112) + eg_sb(p, 20, 101) + eg_sb(p, 21, 110) + eg_sb(p, 22, 101) + eg_sb(p, 23, 100) +
  eg_sb(p, 24, 95) + eg_sb(p, 25, 98) + eg_sb(p, 26, 121) + eg_sb(p, 27, 95) + eg_sb(p, 28, 114) + eg_sb(p, 29, 101) + eg_sb(p, 30, 115) + eg_sb(p, 31, 116) +
  eg_sb(p, 32, 105) + eg_sb(p, 33, 99) + eg_sb(p, 34, 0);


effect(mmap) fn eg_on_u32(b:int, o:int) -> int =
  eg_ub(b, o) | (eg_ub(b, o + 1) << 8) | (eg_ub(b, o + 2) << 16) | (eg_ub(b, o + 3) << 24);

effect(mmap) fn eg_on_is_hex_step(ok:int, i:int, p:int) -> int =
  ok == 0 ? 0 : (
    let c = eg_ub(p, i) in
    ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0);

effect(mmap) fn eg_on_is_hex64(p:int, len:int) -> int =
  len != 64 ? 0 : iterate(eg_on_is_hex_step, 64, 1, p);

effect(mmap) fn eg_on_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;

effect(mmap) fn eg_on_hex_eq_step(ok:int, i:int, cfg:int) -> int =
  ok == 0 ? 0 : (
    let a = eg_rd64(cfg, 0) in
    let b = eg_rd64(cfg, 8) in
    eg_on_lower(eg_ub(a, i)) == eg_on_lower(eg_ub(b, i)) ? 1 : 0);

effect(mmap) fn eg_on_hex_eq64(a:int, b:int, sc:int) -> int =
  let z = eg_wr64(sc, 0, a) + eg_wr64(sc, 8, b) in
  iterate(eg_on_hex_eq_step, 64, 1, sc + (z & 0));

effect(mmap) fn eg_on_copy_lower12_step(acc:int, i:int, cfg:int) -> int =
  let src = eg_rd64(cfg, 0) in
  let dst = eg_rd64(cfg, 8) in
  acc + (eg_sb(dst, i, eg_on_lower(eg_ub(src, i))) & 0);

effect(mmap) fn eg_on_copy_lower12(dst:int, src:int, sc:int) -> int =
  let z = eg_wr64(sc, 0, src) + eg_wr64(sc, 8, dst) in
  iterate(eg_on_copy_lower12_step, 12, 0, sc + (z & 0));

// Strict unsigned integer parser for --now-epoch; returns -1 on empty or any non-digit.
effect(mmap) fn eg_on_parse_u64_strict_step(acc:int, i:int, cfg:int) -> int =
  acc < 0 ? acc : (
    let p = eg_rd64(cfg, 0) in
    let c = eg_ub(p, i) in
    (c < 48 || c > 57) ? (0 - 1) : (acc > 922337203685477580 ? (0 - 1) : acc * 10 + (c - 48)));

effect(mmap) fn eg_on_parse_u64_strict(p:int, sc:int) -> int =
  let n = eg_cstr_len(p, 32) in
  (n <= 0 || n >= 20) ? (0 - 1) : (
    let z = eg_wr64(sc, 0, p) in
    iterate(eg_on_parse_u64_strict_step, n, 0, sc + (z & 0)));

// Read JSON string value at key into dst (bounded by dcap-1); returns length or -1.
effect(mmap) fn eg_on_jstr_step(st:int, i:int, cfg:int) -> int =
  st < 0 ? st : (
    let done = st & 1 in
    done == 1 ? st : (
      let pos = st >> 1 in
      let buf = eg_rd64(cfg, 0) in
      let blen = eg_rd64(cfg, 8) in
      let dst = eg_rd64(cfg, 16) in
      let dcap = eg_rd64(cfg, 24) in
      let cur = pos + i in
      cur >= blen ? (0 - 1) : (
        let c = eg_ub(buf, cur) in
        c == 34 ? (let z = eg_sb(dst, i, 0) in (i << 1) | 1 + (z & 0)) : (
          (c == 92 || i + 1 >= dcap) ? (0 - 1) : (
            let z = eg_sb(dst, i, c) in
            (pos << 1) + (z & 0))))));

effect(mmap) fn eg_on_json_str(buf:int, blen:int, key:int, klen:int, dst:int, dcap:int, cfg:int, sc:int) -> int =
  let vp = eg_json_val_pos(buf, blen, key, klen, cfg, sc) in
  (vp < 0 || vp >= blen || eg_ub(buf, vp) != 34) ? (0 - 1) : (
    let z = eg_wr64(sc, 0, buf) + eg_wr64(sc, 8, blen) + eg_wr64(sc, 16, dst) + eg_wr64(sc, 24, dcap) in
    let r = iterate(eg_on_jstr_step, dcap, (vp + 1) << 1, sc + (z & 0)) in
    (r < 0 || (r & 1) == 0) ? (0 - 1) : (r >> 1));

// Check ISO-8601 UTC string has explicit timezone indicator (Z or +/- after optional fractional seconds).
effect(mmap) fn eg_on_tz_scan_step(st:int, i:int, cfg:int) -> int =
  st != 0 ? st : (
    let p = eg_rd64(cfg, 0) in
    let n = eg_rd64(cfg, 8) in
    let idx = i + 20 in
    idx >= n ? 2 : (
      let c = eg_ub(p, idx) in
      (c == 90 || c == 43 || c == 45) ? 1 : (
        (c == 46 || (c >= 48 && c <= 57)) ? 0 : 2)));

effect(mmap) fn eg_on_has_tz(p:int, n:int, sc:int) -> int =
  n < 20 ? 0 : (
    let c19 = eg_ub(p, 19) in
    (c19 == 90 || c19 == 43 || c19 == 45) ? 1 : (
      c19 != 46 ? 0 : (
        let z = eg_wr64(sc, 0, p) + eg_wr64(sc, 8, n) in
        iterate(eg_on_tz_scan_step, n - 20, 0, sc + (z & 0)) == 1 ? 1 : 0)));

// Check first non-ws byte is '{' and last non-ws byte is '}'.
effect(mmap) fn eg_on_last_nws_step(pos:int, i:int, cfg:int) -> int =
  pos >= 0 ? pos : (
    let buf = eg_rd64(cfg, 0) in
    let n = eg_rd64(cfg, 8) in
    let idx = n - 1 - i in
    let c = eg_ub(buf, idx) in
    (c == 32 || c == 9 || c == 10 || c == 13) ? pos : idx);

// Load secure root-owned mode-0600 regular JSON object file.
// Returns: 0=ok, 1=missing, 2=not-regular, 3=insecure-metadata, 4=invalid-json, 5=not-object.
effect(mmap, fs_ro, openat, read, close, lstat) fn eg_on_load_secure_json(path:int, sb:int, buf:int, buf_cap:int, len_slot:int, sc:int) -> int =
  let lr = sys_lstat(path, sb) in
  lr != 0 ? 1 : (
    let mode = eg_on_u32(sb, 24) in
    let uid = eg_on_u32(sb, 28) in
    let gid = eg_on_u32(sb, 32) in
    (mode & 61440) != 32768 ? 2 : (
      (uid != 0 || gid != 0 || (mode & 4095) != 384) ? 3 : (
        let fd = sys_openat(0 - 100, path, 131072, 0) in
        fd < 0 ? 1 : (
          let nr = sys_read(fd, buf, buf_cap - 1) in
          let cl = sys_close(fd) in
          nr <= 0 ? (4 + (cl & 0)) : (
            let z0 = eg_sb(buf, nr, 0) in
            let first = eg_gp_skip_ws(buf, nr, 0, sc) in
            let zl = eg_wr64(sc, 0, buf) + eg_wr64(sc, 8, nr) in
            let last = iterate(eg_on_last_nws_step, nr, 0 - 1, sc + (zl & 0)) in
            (first >= nr || last < first || eg_ub(buf, first) != 123 || eg_ub(buf, last) != 125) ? (5 + ((z0 + cl) & 0)) : (
              let zw = eg_wr64(len_slot, 0, nr) in
              0 + ((z0 + cl + zw) & 0)))))));

effect(mmap, fs_ro, openat, read, close) fn eg_on_read_hostname(p:int, dst:int, dcap:int) -> int =
  let fd = sys_openat(0 - 100, p, 131072, 0) in
  fd < 0 ? 0 : (
    let nr = sys_read(fd, dst, dcap - 1) in
    let cl = sys_close(fd) in
    nr <= 0 ? (0 + (cl & 0)) : (
      let c1 = eg_ub(dst, nr - 1) in
      let n1 = (c1 == 10 || c1 == 13) ? nr - 1 : nr in
      let c2 = n1 > 0 ? eg_ub(dst, n1 - 1) : 0 in
      let n2 = (n1 > 0 && (c2 == 10 || c2 == 13)) ? n1 - 1 : n1 in
      let z = eg_sb(dst, n2, 0) in
      n2 + ((cl + z) & 0)));

// CLI parser for --offsite-needed (strict NUL-terminated flags, fail-closed rc=2 / rc=78).
// state slots in ctx+1536: 0=err 8=has_now 16=now_epoch 24=skip_next
// paths: ctx+256=backup_gate ctx+512=offsite_gate
effect(mmap) fn eg_on_arg_step(acc:int, i:int, ctx:int) -> int =
  let st = ctx + 1536 in
  (eg_rd64(st, 0) != 0) ? acc : (
    let sn = eg_rd64(st, 24) in
    sn != 0 ? (let z = eg_wr64(st, 24, 0) in acc + (z & 0)) : (
      let a = cli_argv_ptr(i + 2) in
      let argc = cli_argc() in
      let sc = ctx + 348160 in
      let lbase = ctx + 2048 in
      eg_cstr_eq(a, lbase + 64, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let r = eg_copy_cstr_bounded(ctx + 256, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 24, 1))
      ) : (
      eg_cstr_eq(a, lbase + 128, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let r = eg_copy_cstr_bounded(ctx + 512, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 24, 1))
      ) : (
      eg_cstr_eq(a, lbase + 192, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let nv = eg_on_parse_u64_strict(cli_argv_ptr(i + 3), sc) in
          nv < 0 ? eg_wr64(st, 0, 22) : eg_wr64(st, 8, 1) + eg_wr64(st, 16, nv) + eg_wr64(st, 24, 1))
      ) : eg_wr64(st, 0, 2)))));

effect(mmap, fs_ro, openat, read, close, lstat, write, clock_gettime, exit_group) fn eg_offsite_needed(mem:int) -> int =
  let ctx = sys_mmap_rw(524288) in
  let cfg = ctx + 0 in
  let sc = ctx + 348160 in
  let st = ctx + 1536 in
  let lbase = ctx + 2048 in
  let bgp = ctx + 256 in
  let ogp = ctx + 512 in
  let sb = ctx + 1600 in
  let hostp = ctx + 1856 in
  let hostbuf = ctx + 1920 in
  let bbuf = ctx + 4096 in
  let obuf = ctx + 36864 in
  let bsid = ctx + 70000 in
  let osid = ctx + 70128 in
  let bhost = ctx + 70256 in
  let outbuf = ctx + 70512 in
  let sid12 = ctx + 70768 in
  let ovutc = ctx + 70800 in
  let lenslot = ctx + 70928 in
  let tslot = ctx + 70960 in
  let zp = eg_put_on_def_bg(bgp) + eg_put_on_def_og(ogp) + eg_put_on_hostpath(hostp) +
           eg_put_on_f_bg(lbase + 64) + eg_put_on_f_og(lbase + 128) + eg_put_on_f_ne(lbase + 192) +
           eg_put_on_k_sid(lbase + 256) + eg_put_on_k_host(lbase + 320) + eg_put_on_k_gen(lbase + 384) +
           eg_put_on_k_vutc(lbase + 448) + eg_put_on_k_b1(lbase + 512) + eg_put_on_k_b2(lbase + 576) +
           eg_put_on_k_b3(lbase + 640) + eg_put_on_k_b4(lbase + 704) +
           eg_wr64(st, 0, 0) + eg_wr64(st, 8, 0) + eg_wr64(st, 16, 0) + eg_wr64(st, 24, 0) in
  let argc = cli_argc() in
  let na = argc > 2 ? argc - 2 : 0 in
  let za = iterate(eg_on_arg_step, na, 0, ctx + (zp & 0)) in
  let err = eg_rd64(st, 0) in
  err == 78 ? (
    let w = sys_write(2, "OFFSITE_NEEDED=ERR what=unsafe-path why=traversal-or-relative-path-blocked fix=pass absolute path without .. segments\n", 118) in
    sys_exit(78 + ((w + za) & 0))
  ) : (
  err == 12 ? (
    let w = sys_write(2, "OFFSITE_NEEDED=ERR what=missing-value why=flag-requires-argument fix=pass value after --backup-gate, --offsite-gate, or --now-epoch\n", 132) in
    sys_exit(2 + ((w + za) & 0))
  ) : (
  err == 22 ? (
    let w = sys_write(2, "OFFSITE_NEEDED=ERR what=invalid-now-epoch why=expected-unsigned-integer-seconds fix=pass --now-epoch <unix-seconds>\n", 116) in
    sys_exit(2 + ((w + za) & 0))
  ) : (
  err != 0 ? (
    let w = sys_write(2, "OFFSITE_NEEDED=ERR what=unknown-flag why=unrecognized-cli-arg fix=use --offsite-needed [--backup-gate <abs>] [--offsite-gate <abs>] [--now-epoch <sec>]\n", 152) in
    sys_exit(2 + ((w + za) & 0))
  ) : (
  (eg_path_safe(bgp, 256, sc) == 0 || eg_path_safe(ogp, 256, sc) == 0) ? (
    let wp = sys_write(2, "OFFSITE_NEEDED=ERR what=unsafe-path why=traversal-or-relative-path-blocked fix=pass absolute path without .. segments\n", 118) in
    sys_exit(78 + (wp & 0))
  ) : (
  let zclk = sys_clock_gettime(0, tslot) in
  let now = eg_rd64(st, 8) == 1 ? eg_rd64(st, 16) : eg_rd64(tslot, 0) in
  let blr = eg_on_load_secure_json(bgp, sb, bbuf, 32768, lenslot, sc + (zclk & 0)) in
  blr != 0 ? (
    let w1 = blr == 1 ? (sys_write(1, "OFFSITE_NEEDED=NO reason=backup-proof-missing\n", 46) + sys_write(2, "OFFSITE_NEEDED=WARN what=backup-proof-missing why=gate-file-not-found fix=run backup service to generate /var/lib/server-storage-gc/gates/backup-success.json\n", 158)) :
             blr == 2 ? (sys_write(1, "OFFSITE_NEEDED=NO reason=backup-proof-not-regular\n", 50) + sys_write(2, "OFFSITE_NEEDED=WARN what=backup-proof-not-regular why=symlink-or-special-file-rejected fix=replace gate path with a regular root-owned 0600 JSON file\n", 150)) :
             blr == 3 ? (sys_write(1, "OFFSITE_NEEDED=NO reason=backup-proof-insecure-metadata\n", 56) + sys_write(2, "OFFSITE_NEEDED=WARN what=backup-proof-insecure-metadata why=must-be-uid0-gid0-mode0600 fix=run chown 0:0 and chmod 0600 on backup gate file\n", 140)) :
             blr == 5 ? (sys_write(1, "OFFSITE_NEEDED=NO reason=backup-proof-not-object\n", 49) + sys_write(2, "OFFSITE_NEEDED=WARN what=backup-proof-not-object why=top-level-json-must-be-object fix=rewrite gate file as a valid JSON object\n", 128)) :
                        (sys_write(1, "OFFSITE_NEEDED=NO reason=backup-proof-invalid-json\n", 51) + sys_write(2, "OFFSITE_NEEDED=WARN what=backup-proof-invalid-json why=empty-or-unreadable-json fix=regenerate backup gate JSON atomically\n", 123)) in
    sys_exit(1 + (w1 & 0))
  ) : (
  let blen = eg_rd64(lenslot, 0) in
  let bslen = eg_on_json_str(bbuf, blen, lbase + 256, 11, bsid, 80, cfg, sc) in
  eg_on_is_hex64(bsid, bslen) == 0 ? (
    let w = sys_write(1, "OFFSITE_NEEDED=NO reason=backup-snapshot-id-invalid\n", 52) +
            sys_write(2, "OFFSITE_NEEDED=WARN what=backup-snapshot-id-invalid why=expected-64-hex-chars fix=write full 64-hex snapshot_id in backup gate JSON\n", 132) in
    sys_exit(1 + (w & 0))
  ) : (
  let hlen = eg_on_read_hostname(hostp, hostbuf, 64) in
  let bhlen = eg_on_json_str(bbuf, blen, lbase + 320, 4, bhost, 64, cfg, sc) in
  (bhlen <= 0 || bhlen != hlen || eg_streq_n(bhost, hostbuf, hlen, sc) == 0) ? (
    let w = sys_write(1, "OFFSITE_NEEDED=NO reason=backup-host-mismatch\n", 46) +
            sys_write(2, "OFFSITE_NEEDED=WARN what=backup-host-mismatch why=gate-host-differs-from-nodename fix=ensure backup gate host matches local uname nodename\n", 139) in
    sys_exit(1 + (w & 0))
  ) : (
  let gen = eg_json_int(bbuf, blen, lbase + 384, 15, 0, cfg, sc) in
  gen <= 0 ? (
    let w = sys_write(1, "OFFSITE_NEEDED=NO reason=backup-time-invalid\n", 45) +
            sys_write(2, "OFFSITE_NEEDED=WARN what=backup-time-invalid why=generated_epoch-missing-or-nonpositive fix=set integer generated_epoch in backup gate JSON\n", 140) in
    sys_exit(1 + (w & 0))
  ) : (
  (gen > now + 300 || now - gen > 129600) ? (
    let w = sys_write(1, "OFFSITE_NEEDED=NO reason=backup-proof-stale-or-future\n", 54) +
            sys_write(2, "OFFSITE_NEEDED=WARN what=backup-proof-stale-or-future why=age-exceeds-36h-or-future-skew-300s fix=refresh backup proof via backup service before running offsite\n", 161) in
    sys_exit(1 + (w & 0))
  ) : (
  let olr = eg_on_load_secure_json(ogp, sb, obuf, 32768, lenslot, sc) in
  olr != 0 ? (
    let w1 = olr == 1 ? (sys_write(1, "OFFSITE_NEEDED=YES reason=offsite-proof-missing\n", 48) + sys_write(2, "OFFSITE_NEEDED=WARN what=offsite-proof-missing why=gate-file-not-found fix=run offsite verification to create recovery-key-offsite-verified.json\n", 145)) :
             olr == 2 ? (sys_write(1, "OFFSITE_NEEDED=YES reason=offsite-proof-not-regular\n", 52) + sys_write(2, "OFFSITE_NEEDED=WARN what=offsite-proof-not-regular why=symlink-or-special-file-rejected fix=replace offsite gate path with regular root-owned 0600 file\n", 152)) :
             olr == 3 ? (sys_write(1, "OFFSITE_NEEDED=YES reason=offsite-proof-insecure-metadata\n", 58) + sys_write(2, "OFFSITE_NEEDED=WARN what=offsite-proof-insecure-metadata why=must-be-uid0-gid0-mode0600 fix=run chown 0:0 and chmod 0600 on offsite gate file\n", 142)) :
             olr == 5 ? (sys_write(1, "OFFSITE_NEEDED=YES reason=offsite-proof-not-object\n", 51) + sys_write(2, "OFFSITE_NEEDED=WARN what=offsite-proof-not-object why=top-level-json-must-be-object fix=rewrite offsite gate file as a valid JSON object\n", 137)) :
                        (sys_write(1, "OFFSITE_NEEDED=YES reason=offsite-proof-invalid-json\n", 53) + sys_write(2, "OFFSITE_NEEDED=WARN what=offsite-proof-invalid-json why=empty-or-unreadable-json fix=regenerate offsite gate JSON atomically\n", 125)) in
    sys_exit(0 + (w1 & 0))
  ) : (
  let olen = eg_rd64(lenslot, 0) in
  let oslen = eg_on_json_str(obuf, olen, lbase + 256, 11, osid, 80, cfg, sc) in
  (eg_on_is_hex64(osid, oslen) == 0 || eg_on_hex_eq64(bsid, osid, sc) == 0) ? (
    let w = sys_write(1, "OFFSITE_NEEDED=YES reason=snapshot-mismatch\n", 44) +
            sys_write(2, "OFFSITE_NEEDED=WARN what=snapshot-mismatch why=offsite-snapshot_id-differs-from-backup fix=re-run offsite sync for current backup snapshot_id\n", 142) in
    sys_exit(0 + (w & 0))
  ) : (
  eg_json_bool(obuf, olen, lbase + 512, 25, 0, cfg, sc) != 1 ? (
    let w = sys_write(1, "OFFSITE_NEEDED=YES reason=offsite-proof-missing-latest_snapshot_ids_match\n", 74) in
    sys_exit(0 + (w & 0))
  ) : (
  eg_json_bool(obuf, olen, lbase + 576, 33, 0, cfg, sc) != 1 ? (
    let w = sys_write(1, "OFFSITE_NEEDED=YES reason=offsite-proof-missing-recovery_key_local_snapshot_match\n", 82) in
    sys_exit(0 + (w & 0))
  ) : (
  eg_json_bool(obuf, olen, lbase + 640, 34, 0, cfg, sc) != 1 ? (
    let w = sys_write(1, "OFFSITE_NEEDED=YES reason=offsite-proof-missing-recovery_key_remote_snapshot_match\n", 83) in
    sys_exit(0 + (w & 0))
  ) : (
  eg_json_bool(obuf, olen, lbase + 704, 34, 0, cfg, sc) != 1 ? (
    let w = sys_write(1, "OFFSITE_NEEDED=YES reason=offsite-proof-missing-remote_repository_opened_by_restic\n", 83) in
    sys_exit(0 + (w & 0))
  ) : (
  let vlen = eg_on_json_str(obuf, olen, lbase + 448, 15, ovutc, 64, cfg, sc) in
  let vep = (vlen >= 20 && eg_on_has_tz(ovutc, vlen, sc) == 1) ? eg_parse_iso_utc(ovutc, vlen) : (0 - 1) in
  (vep < 0 || vep < gen || vep > now + 300 || now - vep > 129600) ? (
    let w = sys_write(1, "OFFSITE_NEEDED=YES reason=offsite-proof-time-not-bound-to-current-backup\n", 73) +
            sys_write(2, "OFFSITE_NEEDED=WARN what=offsite-proof-time-not-bound why=verified_at_utc-missing-tz-older-than-backup-or-stale fix=re-verify offsite proof with UTC ISO-8601 timestamp >= generated_epoch\n", 187) in
    sys_exit(0 + (w & 0))
  ) : (
  let z12 = eg_on_copy_lower12(sid12, bsid, sc) in
  let w1 = sys_write(1, "OFFSITE_NEEDED=NO reason=current-snapshot-already-verified:", 59) in
  let w2 = sys_write(1, sid12, 12) in
  let w3 = sys_write(1, "\n", 1) in
  sys_exit(1 + ((z12 + w1 + w2 + w3) & 0))
  )))))))))))))))));


// === --backup-proof-repair (pure-GS zero-libc ExecCondition for server-storage-gc-backup-proof-repair.service) ===
/// Write NUL-terminated --backup-proof-repair CLI flag.
effect(mmap) fn eg_put_f_bpr(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 98) + eg_sb(p, 3, 97) + eg_sb(p, 4, 99) + eg_sb(p, 5, 107) + eg_sb(p, 6, 117) + eg_sb(p, 7, 112) +
  eg_sb(p, 8, 45) + eg_sb(p, 9, 112) + eg_sb(p, 10, 114) + eg_sb(p, 11, 111) + eg_sb(p, 12, 111) + eg_sb(p, 13, 102) + eg_sb(p, 14, 45) + eg_sb(p, 15, 114) +
  eg_sb(p, 16, 101) + eg_sb(p, 17, 112) + eg_sb(p, 18, 97) + eg_sb(p, 19, 105) + eg_sb(p, 20, 114) + eg_sb(p, 21, 0);


/// Parse CLI args for --backup-proof-repair (strict NUL-terminated flags, fail-closed rc=2 / rc=78).
effect(mmap) fn eg_bpr_arg_step(acc:int, i:int, ctx:int) -> int =
  let st = ctx + 1536 in
  (eg_rd64(st, 0) != 0) ? acc : (
    let sn = eg_rd64(st, 24) in
    sn != 0 ? (let z = eg_wr64(st, 24, 0) in acc + (z & 0)) : (
      let a = cli_argv_ptr(i + 2) in
      let argc = cli_argc() in
      let sc = ctx + 348160 in
      let lbase = ctx + 2048 in
      eg_cstr_eq(a, lbase + 64, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let r = eg_copy_cstr_bounded(ctx + 256, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 24, 1))
      ) : (
      eg_cstr_eq(a, lbase + 192, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let nv = eg_on_parse_u64_strict(cli_argv_ptr(i + 3), sc) in
          nv < 0 ? eg_wr64(st, 0, 22) : eg_wr64(st, 8, 1) + eg_wr64(st, 16, nv) + eg_wr64(st, 24, 1))
      ) : eg_wr64(st, 0, 2))));

/// Evaluate backup-success.json freshness and 30h repair window; exit 1 when fresh (skip), 0 when repair needed.
effect(mmap, fs_ro, openat, read, close, lstat, write, clock_gettime, exit_group) fn eg_backup_proof_repair(mem:int) -> int =
  let ctx = sys_mmap_rw(524288) in
  let cfg = ctx + 0 in
  let sc = ctx + 348160 in
  let st = ctx + 1536 in
  let lbase = ctx + 2048 in
  let bgp = ctx + 256 in
  let sb = ctx + 1600 in
  let hostp = ctx + 1856 in
  let hostbuf = ctx + 1920 in
  let bbuf = ctx + 4096 in
  let bsid = ctx + 70000 in
  let bhost = ctx + 70256 in
  let agebuf = ctx + 70512 in
  let lenslot = ctx + 70928 in
  let tslot = ctx + 70960 in
  let zp = eg_put_on_def_bg(bgp) + eg_put_on_hostpath(hostp) +
           eg_put_on_f_bg(lbase + 64) + eg_put_on_f_ne(lbase + 192) +
           eg_put_on_k_sid(lbase + 256) + eg_put_on_k_host(lbase + 320) + eg_put_on_k_gen(lbase + 384) +
           eg_wr64(st, 0, 0) + eg_wr64(st, 8, 0) + eg_wr64(st, 16, 0) + eg_wr64(st, 24, 0) in
  let argc = cli_argc() in
  let na = argc > 2 ? argc - 2 : 0 in
  let za = iterate(eg_bpr_arg_step, na, 0, ctx + (zp & 0)) in
  let err = eg_rd64(st, 0) in
  err == 78 ? (
    let wp = sys_write(2, "BACKUP_PROOF_REPAIR=ERR what=unsafe-path why=traversal-or-relative-path-blocked fix=pass absolute path without .. segments\n", 123) in
    sys_exit(78 + ((wp + za) & 0))
  ) : (
  err == 12 ? (
    let wp = sys_write(2, "BACKUP_PROOF_REPAIR=ERR what=missing-value why=flag-requires-argument fix=pass value after --backup-gate or --now-epoch\n", 120) in
    sys_exit(2 + ((wp + za) & 0))
  ) : (
  err == 22 ? (
    let wp = sys_write(2, "BACKUP_PROOF_REPAIR=ERR what=invalid-now-epoch why=expected-unsigned-integer-seconds fix=pass --now-epoch <unix-seconds>\n", 121) in
    sys_exit(2 + ((wp + za) & 0))
  ) : (
  err != 0 ? (
    let wp = sys_write(2, "BACKUP_PROOF_REPAIR=ERR what=unknown-flag why=unrecognized-cli-arg fix=use --backup-proof-repair [--backup-gate <abs>] [--now-epoch <sec>]\n", 139) in
    sys_exit(2 + ((wp + za) & 0))
  ) : (
  eg_path_safe(bgp, 256, sc) == 0 ? (
    let wp = sys_write(2, "BACKUP_PROOF_REPAIR=ERR what=unsafe-path why=traversal-or-relative-path-blocked fix=pass absolute path without .. segments\n", 123) in
    sys_exit(78 + (wp & 0))
  ) : (
  let zclk = sys_clock_gettime(0, tslot) in
  let now = eg_rd64(st, 8) == 1 ? eg_rd64(st, 16) : eg_rd64(tslot, 0) in
  let blr = eg_on_load_secure_json(bgp, sb, bbuf, 32768, lenslot, sc + (zclk & 0)) in
  blr != 0 ? (
    let w1 = blr == 1 ? (sys_write(1, "BACKUP_PROOF_REPAIR=NEEDED reason=backup-proof-missing\n", 55) + sys_write(2, "BACKUP_PROOF_REPAIR=WARN what=backup-proof-missing why=gate-file-not-found fix=run backup service to recreate /var/lib/server-storage-gc/gates/backup-success.json\n", 163)) :
             blr == 2 ? (sys_write(1, "BACKUP_PROOF_REPAIR=NEEDED reason=backup-proof-not-regular\n", 59) + sys_write(2, "BACKUP_PROOF_REPAIR=WARN what=backup-proof-not-regular why=symlink-or-special-file-rejected fix=replace gate path with regular root-owned 0600 JSON file\n", 153)) :
             blr == 3 ? (sys_write(1, "BACKUP_PROOF_REPAIR=NEEDED reason=backup-proof-insecure-metadata\n", 65) + sys_write(2, "BACKUP_PROOF_REPAIR=WARN what=backup-proof-insecure-metadata why=must-be-uid0-gid0-mode0600 fix=run chown 0:0 and chmod 0600 on backup gate file\n", 145)) :
             blr == 5 ? (sys_write(1, "BACKUP_PROOF_REPAIR=NEEDED reason=backup-proof-not-object\n", 58) + sys_write(2, "BACKUP_PROOF_REPAIR=WARN what=backup-proof-not-object why=top-level-json-must-be-object fix=rewrite backup gate file as a valid JSON object\n", 140)) :
                        (sys_write(1, "BACKUP_PROOF_REPAIR=NEEDED reason=backup-proof-invalid-json\n", 60) + sys_write(2, "BACKUP_PROOF_REPAIR=WARN what=backup-proof-invalid-json why=empty-or-unreadable-json fix=regenerate backup gate JSON atomically\n", 128)) in
    sys_exit(0 + (w1 & 0))
  ) : (
  let blen = eg_rd64(lenslot, 0) in
  let bslen = eg_on_json_str(bbuf, blen, lbase + 256, 11, bsid, 80, cfg, sc) in
  eg_on_is_hex64(bsid, bslen) == 0 ? (
    let w1 = sys_write(1, "BACKUP_PROOF_REPAIR=NEEDED reason=backup-snapshot-id-invalid\n", 61) +
             sys_write(2, "BACKUP_PROOF_REPAIR=WARN what=backup-snapshot-id-invalid why=expected-64-hex-chars fix=write full 64-hex snapshot_id in backup gate JSON\n", 137) in
    sys_exit(0 + (w1 & 0))
  ) : (
  let hlen = eg_on_read_hostname(hostp, hostbuf, 64) in
  let bhlen = eg_on_json_str(bbuf, blen, lbase + 320, 4, bhost, 64, cfg, sc) in
  (bhlen <= 0 || bhlen != hlen || eg_streq_n(bhost, hostbuf, hlen, sc) == 0) ? (
    let w1 = sys_write(1, "BACKUP_PROOF_REPAIR=NEEDED reason=backup-host-mismatch\n", 55) +
             sys_write(2, "BACKUP_PROOF_REPAIR=WARN what=backup-host-mismatch why=gate-host-differs-from-nodename fix=ensure backup gate host matches local uname nodename\n", 144) in
    sys_exit(0 + (w1 & 0))
  ) : (
  let gen = eg_json_int(bbuf, blen, lbase + 384, 15, 0, cfg, sc) in
  gen <= 0 ? (
    let w1 = sys_write(1, "BACKUP_PROOF_REPAIR=NEEDED reason=backup-time-invalid\n", 54) +
             sys_write(2, "BACKUP_PROOF_REPAIR=WARN what=backup-time-invalid why=generated_epoch-missing-or-nonpositive fix=set integer generated_epoch in backup gate JSON\n", 145) in
    sys_exit(0 + (w1 & 0))
  ) : (
  (gen > now + 300 || now - gen > 129600) ? (
    let w1 = sys_write(1, "BACKUP_PROOF_REPAIR=NEEDED reason=backup-proof-stale-or-future\n", 63) +
             sys_write(2, "BACKUP_PROOF_REPAIR=WARN what=backup-proof-stale-or-future why=age-exceeds-36h-or-future-skew-300s fix=run backup service to refresh backup-success.json\n", 153) in
    sys_exit(0 + (w1 & 0))
  ) : (
  let age = now > gen ? (now - gen) : 0 in
  let alen = eg_out_u64(agebuf, 32, age, sc) in
  age < 108000 ? (
    let w1 = sys_write(1, "BACKUP_PROOF_REPAIR=SKIP reason=fresh age_seconds=", 50) in
    let w2 = sys_write(1, agebuf, alen) in
    let w3 = sys_write(1, "\n", 1) in
    sys_exit(1 + ((w1 + w2 + w3) & 0))
  ) : (
    let w1 = sys_write(1, "BACKUP_PROOF_REPAIR=NEEDED reason=refresh-window age_seconds=", 61) in
    let w2 = sys_write(1, agebuf, alen) in
    let w3 = sys_write(1, "\n", 1) in
    sys_exit(0 + ((w1 + w2 + w3) & 0))
  )))))))))));

/// Write literal flag --audit-sink into buffer.
effect(mmap) fn eg_put_f_as(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 97) + eg_sb(p, 3, 117) + eg_sb(p, 4, 100) + eg_sb(p, 5, 105) + eg_sb(p, 6, 116) + eg_sb(p, 7, 45) +
  eg_sb(p, 8, 115) + eg_sb(p, 9, 105) + eg_sb(p, 10, 110) + eg_sb(p, 11, 107) + eg_sb(p, 12, 0);

/// Write literal flag --path into buffer.
effect(mmap) fn eg_put_as_f_path(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 112) + eg_sb(p, 3, 97) + eg_sb(p, 4, 116) + eg_sb(p, 5, 104) + eg_sb(p, 6, 0);

/// Write literal flag --preflight into buffer.
effect(mmap) fn eg_put_as_f_pre(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 112) + eg_sb(p, 3, 114) + eg_sb(p, 4, 101) + eg_sb(p, 5, 102) + eg_sb(p, 6, 108) + eg_sb(p, 7, 105) +
  eg_sb(p, 8, 103) + eg_sb(p, 9, 104) + eg_sb(p, 10, 116) + eg_sb(p, 11, 0);

/// Write literal flag --append-line into buffer.
effect(mmap) fn eg_put_as_f_line(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 97) + eg_sb(p, 3, 112) + eg_sb(p, 4, 112) + eg_sb(p, 5, 101) + eg_sb(p, 6, 110) + eg_sb(p, 7, 100) +
  eg_sb(p, 8, 45) + eg_sb(p, 9, 108) + eg_sb(p, 10, 105) + eg_sb(p, 11, 110) + eg_sb(p, 12, 101) + eg_sb(p, 13, 0);


/// Track the index of the last slash byte while scanning a path buffer.
effect(mmap) fn eg_as_slash_step(acc:int, i:int, p:int) -> int =
  eg_ub(p, i) == 47 ? i : acc;

/// Copy parent directory of path into dst (NUL-terminated); returns parent length or -1 on error.
effect(mmap) fn eg_as_copy_step(acc:int, i:int, cfg:int) -> int =
  let src = eg_rd64(cfg, 0) in
  let dst = eg_rd64(cfg, 8) in
  eg_sb(dst, i, eg_ub(src, i)) + acc;

/// Extract parent directory path from an absolute safe path into dst.
effect(mmap) fn eg_as_parent_dir(src:int, dst:int, cap:int, cfg:int) -> int =
  let len = eg_cstr_len(src, cap) in
  len <= 1 ? (0 - 1) : (
    let last = iterate(eg_as_slash_step, len, 0 - 1, src) in
    last < 0 ? (0 - 1) : (
      last == 0 ? (
        let z = eg_sb(dst, 0, 47) + eg_sb(dst, 1, 0) in
        1 + (z & 0)
      ) : (
        let z0 = eg_wr64(cfg, 0, src) + eg_wr64(cfg, 8, dst) in
        let z1 = iterate(eg_as_copy_step, last, 0, cfg) in
        let z2 = eg_sb(dst, last, 0) in
        last + ((z0 + z1 + z2) & 0))));

/// Copy a bounded NUL-terminated string (including arbitrary printable payload) into dst; returns length or -1 on overflow.
effect(mmap) fn eg_as_copy_raw_step(acc:int, i:int, cfg:int) -> int =
  let src = eg_rd64(cfg, 0) in
  let dst = eg_rd64(cfg, 8) in
  eg_sb(dst, i, eg_ub(src, i)) + acc;

/// Copy an append-line payload into dst up to cap-1 bytes; returns byte length or -1 on overflow.
effect(mmap) fn eg_as_copy_line(dst:int, src:int, cap:int, cfg:int) -> int =
  let len = eg_cstr_len(src, cap) in
  len >= cap ? (0 - 1) : (
    let z0 = eg_wr64(cfg, 0, src) + eg_wr64(cfg, 8, dst) in
    let z1 = iterate(eg_as_copy_raw_step, len, 0, cfg) in
    let z2 = eg_sb(dst, len, 0) in
    len + ((z0 + z1 + z2) & 0));

/// Write all remaining bytes from buf[off..len) to fd in a bounded loop.
effect(mmap, fs_rw, write) fn eg_as_write_step(acc:int, i:int, cfg:int) -> int =
  acc < 0 ? acc : (
    let rem = eg_rd64(cfg, 24) - eg_rd64(cfg, 16) in
    rem <= 0 ? acc : (
      let fd = eg_rd64(cfg, 0) in
      let buf = eg_rd64(cfg, 8) in
      let off = eg_rd64(cfg, 16) in
      let ptr = buf + off in
      let nw = sys_write(fd, ptr, rem) in
      nw <= 0 ? (0 - 1) : (
        let z = eg_wr64(cfg, 16, off + nw) in
        acc + nw + (z & 0))));

/// Write exact length bytes to fd handling partial writes; returns 0 on success, -1 on failure.
effect(mmap, fs_rw, write) fn eg_as_write_all_fd(fd:int, buf:int, len:int, cfg:int) -> int =
  let z = eg_wr64(cfg, 0, fd) + eg_wr64(cfg, 8, buf) + eg_wr64(cfg, 16, 0) + eg_wr64(cfg, 24, len) in
  let r = iterate(eg_as_write_step, 64, 0, cfg + (z & 0)) in
  (r >= 0 && eg_rd64(cfg, 16) == len) ? 0 : (0 - 1);

/// Parse CLI args for --audit-sink (strict NUL-terminated flags, fail-closed rc=2 / rc=78).
effect(mmap) fn eg_as_arg_step(acc:int, i:int, ctx:int) -> int =
  let st = ctx + 1536 in
  (eg_rd64(st, 0) != 0) ? acc : (
    let sn = eg_rd64(st, 24) in
    sn != 0 ? (let z = eg_wr64(st, 24, 0) in acc + (z & 0)) : (
      let a = cli_argv_ptr(i + 2) in
      let argc = cli_argc() in
      let sc = ctx + 348160 in
      let lbase = ctx + 2048 in
      let cfg = ctx + 0 in
      eg_cstr_eq(a, lbase + 64, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let r = eg_copy_cstr_bounded(ctx + 256, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 8, 1) + eg_wr64(st, 24, 1))
      ) : (
      eg_cstr_eq(a, lbase + 128, 32, sc) == 1 ? eg_wr64(st, 16, 0) : (
      eg_cstr_eq(a, lbase + 192, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let lr = eg_as_copy_line(ctx + 4096, cli_argv_ptr(i + 3), 32768, cfg) in
          lr < 0 ? eg_wr64(st, 0, 22) : eg_wr64(st, 16, 1) + eg_wr64(st, 32, lr) + eg_wr64(st, 24, 1))
      ) : eg_wr64(st, 0, 2)))));

/// Validate root-only regular 0600 audit sink (O_NOFOLLOW|O_SYNC) and optionally append one line.
effect(mmap, fs_ro, fs_rw, openat, read, write, close, lstat, exit_group) fn eg_audit_sink(mem:int) -> int =
  let ctx = sys_mmap_rw(524288) in
  let cfg = ctx + 0 in
  let sc = ctx + 348160 in
  let st = ctx + 1536 in
  let lbase = ctx + 2048 in
  let pathp = ctx + 256 in
  let parentp = ctx + 512 in
  let sb = ctx + 1600 in
  let linebuf = ctx + 4096 in
  let nlbuf = ctx + 37000 in
  let zp = eg_put_as_f_path(lbase + 64) + eg_put_as_f_pre(lbase + 128) + eg_put_as_f_line(lbase + 192) +
           eg_wr64(st, 0, 0) + eg_wr64(st, 8, 0) + eg_wr64(st, 16, 0) + eg_wr64(st, 24, 0) + eg_wr64(st, 32, 0) +
           eg_sb(nlbuf, 0, 10) in
  let argc = cli_argc() in
  let na = argc > 2 ? argc - 2 : 0 in
  let za = iterate(eg_as_arg_step, na, 0, ctx + (zp & 0)) in
  let err = eg_rd64(st, 0) in
  err == 78 ? (
    let wp = sys_write(2, "AUDIT_SINK=ERR what=unsafe-path why=traversal-or-relative-path-blocked fix=pass absolute path without .. segments\n", 114) in
    sys_exit(78 + ((wp + za) & 0))
  ) : (
  err == 12 ? (
    let wp = sys_write(2, "AUDIT_SINK=ERR what=missing-value why=flag-requires-argument fix=pass value after --path or --append-line\n", 106) in
    sys_exit(2 + ((wp + za) & 0))
  ) : (
  err == 22 ? (
    let wp = sys_write(2, "AUDIT_SINK=ERR what=line-too-long why=payload-exceeds-32767-bytes fix=split or shrink --append-line payload\n", 108) in
    sys_exit(2 + ((wp + za) & 0))
  ) : (
  err != 0 ? (
    let wp = sys_write(2, "AUDIT_SINK=ERR what=unknown-flag why=unrecognized-cli-arg fix=use --audit-sink --path <abs> [--preflight|--append-line <text>]\n", 127) in
    sys_exit(2 + ((wp + za) & 0))
  ) : (
  eg_rd64(st, 8) == 0 ? (
    let wp = sys_write(2, "AUDIT_SINK=ERR what=missing-path why=--path-is-required fix=pass --audit-sink --path <abs>\n", 91) in
    sys_exit(2 + (wp & 0))
  ) : (
  eg_path_safe(pathp, 256, sc) == 0 ? (
    let wp = sys_write(2, "AUDIT_SINK=ERR what=unsafe-path why=traversal-or-relative-path-blocked fix=pass absolute path without .. segments\n", 114) in
    sys_exit(78 + (wp & 0))
  ) : (
  let plen = eg_as_parent_dir(pathp, parentp, 256, cfg) in
  plen <= 0 ? (
    let wp = sys_write(2, "AUDIT_SINK=ERR what=unsafe-parent why=cannot-resolve-parent-dir fix=pass absolute file path under an existing root directory\n", 125) in
    sys_exit(78 + (wp & 0))
  ) : (
  let plr = sys_lstat(parentp, sb) in
  plr != 0 ? (
    let wp = sys_write(2, "AUDIT_SINK=ERR what=parent-missing why=parent-directory-stat-failed fix=create parent directory as root:root mode 0755\n", 119) in
    sys_exit(79 + (wp & 0))
  ) : (
  let pmode = eg_on_u32(sb, 24) in
  let puid = eg_on_u32(sb, 28) in
  let pgid = eg_on_u32(sb, 32) in
  ((pmode & 61440) != 16384 || puid != 0 || pgid != 0 || (pmode & 18) != 0) ? (
    let wp = sys_write(2, "AUDIT_SINK=ERR what=unsafe-parent-authority why=parent-must-be-root-dir-no-group-other-write fix=chown 0:0 and chmod 0755 parent directory\n", 139) in
    sys_exit(78 + (wp & 0))
  ) : (
  let tlr = sys_lstat(pathp, sb) in
  let pre_bad = tlr == 0 ? (
    let tmode = eg_on_u32(sb, 24) in
    let tuid = eg_on_u32(sb, 28) in
    let tgid = eg_on_u32(sb, 32) in
    ((tmode & 61440) != 32768 || tuid != 0 || tgid != 0 || (tmode & 4095) != 384) ? 1 : 0
  ) : 0 in
  pre_bad == 1 ? (
    let wp = sys_write(2, "AUDIT_SINK=ERR what=unsafe-sink-authority why=target-must-be-regular-uid0-gid0-mode0600 fix=replace with regular root-owned 0600 file\n", 134) in
    sys_exit(78 + (wp & 0))
  ) : (
  let fd = sys_openat(0 - 100, pathp, 1709121, 384) in
  fd < 0 ? (
    let wp = sys_write(2, "AUDIT_SINK=ERR what=open-failed why=openat-nofollow-append-failed fix=check parent permissions and remove symlinks at target path\n", 130) in
    sys_exit(79 + (wp & 0))
  ) : (
  let alr = sys_lstat(pathp, sb) in
  let post_bad = alr != 0 ? 1 : (
    let amode = eg_on_u32(sb, 24) in
    let auid = eg_on_u32(sb, 28) in
    let agid = eg_on_u32(sb, 32) in
    ((amode & 61440) != 32768 || auid != 0 || agid != 0 || (amode & 4095) != 384) ? 1 : 0
  ) in
  post_bad == 1 ? (
    let zc = sys_close(fd) in
    let wp = sys_write(2, "AUDIT_SINK=ERR what=unsafe-sink-authority why=post-open-metadata-not-root-0600-regular fix=chown 0:0 and chmod 0600 target file\n", 128) in
    sys_exit(78 + ((zc + wp) & 0))
  ) : (
  let mode = eg_rd64(st, 16) in
  let llen = eg_rd64(st, 32) in
  let wr_ok = mode == 1 ? (
    let r1 = eg_as_write_all_fd(fd, linebuf, llen, cfg) in
    let r2 = r1 == 0 ? eg_as_write_all_fd(fd, nlbuf, 1, cfg) : (0 - 1) in
    r2 == 0 ? 1 : 0
  ) : 1 in
  let zc = sys_close(fd) in
  wr_ok == 0 ? (
    let wp = sys_write(2, "AUDIT_SINK=ERR what=write-failed why=short-or-failed-append-write fix=check disk space and filesystem health\n", 109) in
    sys_exit(79 + ((zc + wp) & 0))
  ) : (
    let w = sys_write(1, "AUDIT_SINK=OK\n", 14) in
    sys_exit(w == 14 ? 0 : 79 + ((zc + w) & 0))
  )))))))))))));

// ============================================================================
// --gc-freezer-watchdog: read-only pure-GS port of gc-freezer-watchdog.py
// Exit codes: 0=auto-thaw, 1=none/defer, 2=invalid CLI, 78=unsafe path.
// ============================================================================
/// Write literal '--gc-freezer-watchdog' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_f_gfw(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 103) + eg_sb(p, 3, 99) + eg_sb(p, 4, 45) + eg_sb(p, 5, 102) + eg_sb(p, 6, 114) + eg_sb(p, 7, 101) +
  eg_sb(p, 8, 101) + eg_sb(p, 9, 122) + eg_sb(p, 10, 101) + eg_sb(p, 11, 114) + eg_sb(p, 12, 45) + eg_sb(p, 13, 119) + eg_sb(p, 14, 97) + eg_sb(p, 15, 116) +
  eg_sb(p, 16, 99) + eg_sb(p, 17, 104) + eg_sb(p, 18, 100) + eg_sb(p, 19, 111) + eg_sb(p, 20, 103) + eg_sb(p, 21, 0);

/// Write literal '--policy' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_f_pol(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 112) + eg_sb(p, 3, 111) + eg_sb(p, 4, 108) + eg_sb(p, 5, 105) + eg_sb(p, 6, 99) + eg_sb(p, 7, 121) +
  eg_sb(p, 8, 0);

/// Write literal '--state' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_f_st(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 115) + eg_sb(p, 3, 116) + eg_sb(p, 4, 97) + eg_sb(p, 5, 116) + eg_sb(p, 6, 101) + eg_sb(p, 7, 0);

/// Write literal '--manual' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_f_man(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 109) + eg_sb(p, 3, 97) + eg_sb(p, 4, 110) + eg_sb(p, 5, 117) + eg_sb(p, 6, 97) + eg_sb(p, 7, 108) +
  eg_sb(p, 8, 0);

/// Write literal '--gc-cg' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_f_gc(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 103) + eg_sb(p, 3, 99) + eg_sb(p, 4, 45) + eg_sb(p, 5, 99) + eg_sb(p, 6, 103) + eg_sb(p, 7, 0);

/// Write literal '--parent-cg' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_f_par(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 112) + eg_sb(p, 3, 97) + eg_sb(p, 4, 114) + eg_sb(p, 5, 101) + eg_sb(p, 6, 110) + eg_sb(p, 7, 116) +
  eg_sb(p, 8, 45) + eg_sb(p, 9, 99) + eg_sb(p, 10, 103) + eg_sb(p, 11, 0);

/// Write literal '--now-epoch' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_f_now(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 110) + eg_sb(p, 3, 111) + eg_sb(p, 4, 119) + eg_sb(p, 5, 45) + eg_sb(p, 6, 101) + eg_sb(p, 7, 112) +
  eg_sb(p, 8, 111) + eg_sb(p, 9, 99) + eg_sb(p, 10, 104) + eg_sb(p, 11, 0);

/// Write literal '/opt/server-storage-gc/policy.yaml' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_d_pol(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 111) + eg_sb(p, 2, 112) + eg_sb(p, 3, 116) + eg_sb(p, 4, 47) + eg_sb(p, 5, 115) + eg_sb(p, 6, 101) + eg_sb(p, 7, 114) +
  eg_sb(p, 8, 118) + eg_sb(p, 9, 101) + eg_sb(p, 10, 114) + eg_sb(p, 11, 45) + eg_sb(p, 12, 115) + eg_sb(p, 13, 116) + eg_sb(p, 14, 111) + eg_sb(p, 15, 114) +
  eg_sb(p, 16, 97) + eg_sb(p, 17, 103) + eg_sb(p, 18, 101) + eg_sb(p, 19, 45) + eg_sb(p, 20, 103) + eg_sb(p, 21, 99) + eg_sb(p, 22, 47) + eg_sb(p, 23, 112) +
  eg_sb(p, 24, 111) + eg_sb(p, 25, 108) + eg_sb(p, 26, 105) + eg_sb(p, 27, 99) + eg_sb(p, 28, 121) + eg_sb(p, 29, 46) + eg_sb(p, 30, 121) + eg_sb(p, 31, 97) +
  eg_sb(p, 32, 109) + eg_sb(p, 33, 108) + eg_sb(p, 34, 0);

/// Write literal '/var/lib/server-storage-gc/gc-freezer-watchdog.json' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_d_st(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 118) + eg_sb(p, 2, 97) + eg_sb(p, 3, 114) + eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 105) + eg_sb(p, 7, 98) +
  eg_sb(p, 8, 47) + eg_sb(p, 9, 115) + eg_sb(p, 10, 101) + eg_sb(p, 11, 114) + eg_sb(p, 12, 118) + eg_sb(p, 13, 101) + eg_sb(p, 14, 114) + eg_sb(p, 15, 45) +
  eg_sb(p, 16, 115) + eg_sb(p, 17, 116) + eg_sb(p, 18, 111) + eg_sb(p, 19, 114) + eg_sb(p, 20, 97) + eg_sb(p, 21, 103) + eg_sb(p, 22, 101) + eg_sb(p, 23, 45) +
  eg_sb(p, 24, 103) + eg_sb(p, 25, 99) + eg_sb(p, 26, 47) + eg_sb(p, 27, 103) + eg_sb(p, 28, 99) + eg_sb(p, 29, 45) + eg_sb(p, 30, 102) + eg_sb(p, 31, 114) +
  eg_sb(p, 32, 101) + eg_sb(p, 33, 101) + eg_sb(p, 34, 122) + eg_sb(p, 35, 101) + eg_sb(p, 36, 114) + eg_sb(p, 37, 45) + eg_sb(p, 38, 119) + eg_sb(p, 39, 97) +
  eg_sb(p, 40, 116) + eg_sb(p, 41, 99) + eg_sb(p, 42, 104) + eg_sb(p, 43, 100) + eg_sb(p, 44, 111) + eg_sb(p, 45, 103) + eg_sb(p, 46, 46) + eg_sb(p, 47, 106) +
  eg_sb(p, 48, 115) + eg_sb(p, 49, 111) + eg_sb(p, 50, 110) + eg_sb(p, 51, 0);

/// Write literal '/run/server-storage-gc/manual-freeze' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_d_man(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 114) + eg_sb(p, 2, 117) + eg_sb(p, 3, 110) + eg_sb(p, 4, 47) + eg_sb(p, 5, 115) + eg_sb(p, 6, 101) + eg_sb(p, 7, 114) +
  eg_sb(p, 8, 118) + eg_sb(p, 9, 101) + eg_sb(p, 10, 114) + eg_sb(p, 11, 45) + eg_sb(p, 12, 115) + eg_sb(p, 13, 116) + eg_sb(p, 14, 111) + eg_sb(p, 15, 114) +
  eg_sb(p, 16, 97) + eg_sb(p, 17, 103) + eg_sb(p, 18, 101) + eg_sb(p, 19, 45) + eg_sb(p, 20, 103) + eg_sb(p, 21, 99) + eg_sb(p, 22, 47) + eg_sb(p, 23, 109) +
  eg_sb(p, 24, 97) + eg_sb(p, 25, 110) + eg_sb(p, 26, 117) + eg_sb(p, 27, 97) + eg_sb(p, 28, 108) + eg_sb(p, 29, 45) + eg_sb(p, 30, 102) + eg_sb(p, 31, 114) +
  eg_sb(p, 32, 101) + eg_sb(p, 33, 101) + eg_sb(p, 34, 122) + eg_sb(p, 35, 101) + eg_sb(p, 36, 0);

/// Write literal '/sys/fs/cgroup/server.slice/server-storage.slice/server-storage-gc.slice/cgroup.freeze' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_d_gc(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 115) + eg_sb(p, 2, 121) + eg_sb(p, 3, 115) + eg_sb(p, 4, 47) + eg_sb(p, 5, 102) + eg_sb(p, 6, 115) + eg_sb(p, 7, 47) +
  eg_sb(p, 8, 99) + eg_sb(p, 9, 103) + eg_sb(p, 10, 114) + eg_sb(p, 11, 111) + eg_sb(p, 12, 117) + eg_sb(p, 13, 112) + eg_sb(p, 14, 47) + eg_sb(p, 15, 115) +
  eg_sb(p, 16, 101) + eg_sb(p, 17, 114) + eg_sb(p, 18, 118) + eg_sb(p, 19, 101) + eg_sb(p, 20, 114) + eg_sb(p, 21, 46) + eg_sb(p, 22, 115) + eg_sb(p, 23, 108) +
  eg_sb(p, 24, 105) + eg_sb(p, 25, 99) + eg_sb(p, 26, 101) + eg_sb(p, 27, 47) + eg_sb(p, 28, 115) + eg_sb(p, 29, 101) + eg_sb(p, 30, 114) + eg_sb(p, 31, 118) +
  eg_sb(p, 32, 101) + eg_sb(p, 33, 114) + eg_sb(p, 34, 45) + eg_sb(p, 35, 115) + eg_sb(p, 36, 116) + eg_sb(p, 37, 111) + eg_sb(p, 38, 114) + eg_sb(p, 39, 97) +
  eg_sb(p, 40, 103) + eg_sb(p, 41, 101) + eg_sb(p, 42, 46) + eg_sb(p, 43, 115) + eg_sb(p, 44, 108) + eg_sb(p, 45, 105) + eg_sb(p, 46, 99) + eg_sb(p, 47, 101) +
  eg_sb(p, 48, 47) + eg_sb(p, 49, 115) + eg_sb(p, 50, 101) + eg_sb(p, 51, 114) + eg_sb(p, 52, 118) + eg_sb(p, 53, 101) + eg_sb(p, 54, 114) + eg_sb(p, 55, 45) +
  eg_sb(p, 56, 115) + eg_sb(p, 57, 116) + eg_sb(p, 58, 111) + eg_sb(p, 59, 114) + eg_sb(p, 60, 97) + eg_sb(p, 61, 103) + eg_sb(p, 62, 101) + eg_sb(p, 63, 45) +
  eg_sb(p, 64, 103) + eg_sb(p, 65, 99) + eg_sb(p, 66, 46) + eg_sb(p, 67, 115) + eg_sb(p, 68, 108) + eg_sb(p, 69, 105) + eg_sb(p, 70, 99) + eg_sb(p, 71, 101) +
  eg_sb(p, 72, 47) + eg_sb(p, 73, 99) + eg_sb(p, 74, 103) + eg_sb(p, 75, 114) + eg_sb(p, 76, 111) + eg_sb(p, 77, 117) + eg_sb(p, 78, 112) + eg_sb(p, 79, 46) +
  eg_sb(p, 80, 102) + eg_sb(p, 81, 114) + eg_sb(p, 82, 101) + eg_sb(p, 83, 101) + eg_sb(p, 84, 122) + eg_sb(p, 85, 101) + eg_sb(p, 86, 0);

/// Write literal '/sys/fs/cgroup/server.slice/server-storage.slice/cgroup.freeze' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_d_par(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 115) + eg_sb(p, 2, 121) + eg_sb(p, 3, 115) + eg_sb(p, 4, 47) + eg_sb(p, 5, 102) + eg_sb(p, 6, 115) + eg_sb(p, 7, 47) +
  eg_sb(p, 8, 99) + eg_sb(p, 9, 103) + eg_sb(p, 10, 114) + eg_sb(p, 11, 111) + eg_sb(p, 12, 117) + eg_sb(p, 13, 112) + eg_sb(p, 14, 47) + eg_sb(p, 15, 115) +
  eg_sb(p, 16, 101) + eg_sb(p, 17, 114) + eg_sb(p, 18, 118) + eg_sb(p, 19, 101) + eg_sb(p, 20, 114) + eg_sb(p, 21, 46) + eg_sb(p, 22, 115) + eg_sb(p, 23, 108) +
  eg_sb(p, 24, 105) + eg_sb(p, 25, 99) + eg_sb(p, 26, 101) + eg_sb(p, 27, 47) + eg_sb(p, 28, 115) + eg_sb(p, 29, 101) + eg_sb(p, 30, 114) + eg_sb(p, 31, 118) +
  eg_sb(p, 32, 101) + eg_sb(p, 33, 114) + eg_sb(p, 34, 45) + eg_sb(p, 35, 115) + eg_sb(p, 36, 116) + eg_sb(p, 37, 111) + eg_sb(p, 38, 114) + eg_sb(p, 39, 97) +
  eg_sb(p, 40, 103) + eg_sb(p, 41, 101) + eg_sb(p, 42, 46) + eg_sb(p, 43, 115) + eg_sb(p, 44, 108) + eg_sb(p, 45, 105) + eg_sb(p, 46, 99) + eg_sb(p, 47, 101) +
  eg_sb(p, 48, 47) + eg_sb(p, 49, 99) + eg_sb(p, 50, 103) + eg_sb(p, 51, 114) + eg_sb(p, 52, 111) + eg_sb(p, 53, 117) + eg_sb(p, 54, 112) + eg_sb(p, 55, 46) +
  eg_sb(p, 56, 102) + eg_sb(p, 57, 114) + eg_sb(p, 58, 101) + eg_sb(p, 59, 101) + eg_sb(p, 60, 122) + eg_sb(p, 61, 101) + eg_sb(p, 62, 0);

/// Write literal 'auto_thaw_gc_slice_after_minutes' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_k_pol(p:int) -> int =
  eg_sb(p, 0, 97) + eg_sb(p, 1, 117) + eg_sb(p, 2, 116) + eg_sb(p, 3, 111) + eg_sb(p, 4, 95) + eg_sb(p, 5, 116) + eg_sb(p, 6, 104) + eg_sb(p, 7, 97) +
  eg_sb(p, 8, 119) + eg_sb(p, 9, 95) + eg_sb(p, 10, 103) + eg_sb(p, 11, 99) + eg_sb(p, 12, 95) + eg_sb(p, 13, 115) + eg_sb(p, 14, 108) + eg_sb(p, 15, 105) +
  eg_sb(p, 16, 99) + eg_sb(p, 17, 101) + eg_sb(p, 18, 95) + eg_sb(p, 19, 97) + eg_sb(p, 20, 102) + eg_sb(p, 21, 116) + eg_sb(p, 22, 101) + eg_sb(p, 23, 114) +
  eg_sb(p, 24, 95) + eg_sb(p, 25, 109) + eg_sb(p, 26, 105) + eg_sb(p, 27, 110) + eg_sb(p, 28, 117) + eg_sb(p, 29, 116) + eg_sb(p, 30, 101) + eg_sb(p, 31, 115) +
  eg_sb(p, 32, 0);

/// Write literal '"frozen_since_epoch"' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_k_fse(p:int) -> int =
  eg_sb(p, 0, 34) + eg_sb(p, 1, 102) + eg_sb(p, 2, 114) + eg_sb(p, 3, 111) + eg_sb(p, 4, 122) + eg_sb(p, 5, 101) + eg_sb(p, 6, 110) + eg_sb(p, 7, 95) +
  eg_sb(p, 8, 115) + eg_sb(p, 9, 105) + eg_sb(p, 10, 110) + eg_sb(p, 11, 99) + eg_sb(p, 12, 101) + eg_sb(p, 13, 95) + eg_sb(p, 14, 101) + eg_sb(p, 15, 112) +
  eg_sb(p, 16, 111) + eg_sb(p, 17, 99) + eg_sb(p, 18, 104) + eg_sb(p, 19, 34) + eg_sb(p, 20, 0);

/// Write literal 'GC_FREEZER_WATCHDOG action=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_o_pre(p:int) -> int =
  eg_sb(p, 0, 71) + eg_sb(p, 1, 67) + eg_sb(p, 2, 95) + eg_sb(p, 3, 70) + eg_sb(p, 4, 82) + eg_sb(p, 5, 69) + eg_sb(p, 6, 69) + eg_sb(p, 7, 90) +
  eg_sb(p, 8, 69) + eg_sb(p, 9, 82) + eg_sb(p, 10, 95) + eg_sb(p, 11, 87) + eg_sb(p, 12, 65) + eg_sb(p, 13, 84) + eg_sb(p, 14, 67) + eg_sb(p, 15, 72) +
  eg_sb(p, 16, 68) + eg_sb(p, 17, 79) + eg_sb(p, 18, 71) + eg_sb(p, 19, 32) + eg_sb(p, 20, 97) + eg_sb(p, 21, 99) + eg_sb(p, 22, 116) + eg_sb(p, 23, 105) +
  eg_sb(p, 24, 111) + eg_sb(p, 25, 110) + eg_sb(p, 26, 61) + eg_sb(p, 27, 0);

/// Write literal 'none reason=not-frozen' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_a_none(p:int) -> int =
  eg_sb(p, 0, 110) + eg_sb(p, 1, 111) + eg_sb(p, 2, 110) + eg_sb(p, 3, 101) + eg_sb(p, 4, 32) + eg_sb(p, 5, 114) + eg_sb(p, 6, 101) + eg_sb(p, 7, 97) +
  eg_sb(p, 8, 115) + eg_sb(p, 9, 111) + eg_sb(p, 10, 110) + eg_sb(p, 11, 61) + eg_sb(p, 12, 110) + eg_sb(p, 13, 111) + eg_sb(p, 14, 116) + eg_sb(p, 15, 45) +
  eg_sb(p, 16, 102) + eg_sb(p, 17, 114) + eg_sb(p, 18, 111) + eg_sb(p, 19, 122) + eg_sb(p, 20, 101) + eg_sb(p, 21, 110) + eg_sb(p, 22, 0);

/// Write literal 'defer reason=manual-freeze-marker' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_a_man(p:int) -> int =
  eg_sb(p, 0, 100) + eg_sb(p, 1, 101) + eg_sb(p, 2, 102) + eg_sb(p, 3, 101) + eg_sb(p, 4, 114) + eg_sb(p, 5, 32) + eg_sb(p, 6, 114) + eg_sb(p, 7, 101) +
  eg_sb(p, 8, 97) + eg_sb(p, 9, 115) + eg_sb(p, 10, 111) + eg_sb(p, 11, 110) + eg_sb(p, 12, 61) + eg_sb(p, 13, 109) + eg_sb(p, 14, 97) + eg_sb(p, 15, 110) +
  eg_sb(p, 16, 117) + eg_sb(p, 17, 97) + eg_sb(p, 18, 108) + eg_sb(p, 19, 45) + eg_sb(p, 20, 102) + eg_sb(p, 21, 114) + eg_sb(p, 22, 101) + eg_sb(p, 23, 101) +
  eg_sb(p, 24, 122) + eg_sb(p, 25, 101) + eg_sb(p, 26, 45) + eg_sb(p, 27, 109) + eg_sb(p, 28, 97) + eg_sb(p, 29, 114) + eg_sb(p, 30, 107) + eg_sb(p, 31, 101) +
  eg_sb(p, 32, 114) + eg_sb(p, 33, 0);

/// Write literal 'defer reason=parent-slice-frozen' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_a_par(p:int) -> int =
  eg_sb(p, 0, 100) + eg_sb(p, 1, 101) + eg_sb(p, 2, 102) + eg_sb(p, 3, 101) + eg_sb(p, 4, 114) + eg_sb(p, 5, 32) + eg_sb(p, 6, 114) + eg_sb(p, 7, 101) +
  eg_sb(p, 8, 97) + eg_sb(p, 9, 115) + eg_sb(p, 10, 111) + eg_sb(p, 11, 110) + eg_sb(p, 12, 61) + eg_sb(p, 13, 112) + eg_sb(p, 14, 97) + eg_sb(p, 15, 114) +
  eg_sb(p, 16, 101) + eg_sb(p, 17, 110) + eg_sb(p, 18, 116) + eg_sb(p, 19, 45) + eg_sb(p, 20, 115) + eg_sb(p, 21, 108) + eg_sb(p, 22, 105) + eg_sb(p, 23, 99) +
  eg_sb(p, 24, 101) + eg_sb(p, 25, 45) + eg_sb(p, 26, 102) + eg_sb(p, 27, 114) + eg_sb(p, 28, 111) + eg_sb(p, 29, 122) + eg_sb(p, 30, 101) + eg_sb(p, 31, 110) +
  eg_sb(p, 32, 0);

/// Write literal 'defer reason=grace-period' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_a_grp(p:int) -> int =
  eg_sb(p, 0, 100) + eg_sb(p, 1, 101) + eg_sb(p, 2, 102) + eg_sb(p, 3, 101) + eg_sb(p, 4, 114) + eg_sb(p, 5, 32) + eg_sb(p, 6, 114) + eg_sb(p, 7, 101) +
  eg_sb(p, 8, 97) + eg_sb(p, 9, 115) + eg_sb(p, 10, 111) + eg_sb(p, 11, 110) + eg_sb(p, 12, 61) + eg_sb(p, 13, 103) + eg_sb(p, 14, 114) + eg_sb(p, 15, 97) +
  eg_sb(p, 16, 99) + eg_sb(p, 17, 101) + eg_sb(p, 18, 45) + eg_sb(p, 19, 112) + eg_sb(p, 20, 101) + eg_sb(p, 21, 114) + eg_sb(p, 22, 105) + eg_sb(p, 23, 111) +
  eg_sb(p, 24, 100) + eg_sb(p, 25, 0);

/// Write literal 'auto-thaw reason=grace-expired' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_a_thaw(p:int) -> int =
  eg_sb(p, 0, 97) + eg_sb(p, 1, 117) + eg_sb(p, 2, 116) + eg_sb(p, 3, 111) + eg_sb(p, 4, 45) + eg_sb(p, 5, 116) + eg_sb(p, 6, 104) + eg_sb(p, 7, 97) +
  eg_sb(p, 8, 119) + eg_sb(p, 9, 32) + eg_sb(p, 10, 114) + eg_sb(p, 11, 101) + eg_sb(p, 12, 97) + eg_sb(p, 13, 115) + eg_sb(p, 14, 111) + eg_sb(p, 15, 110) +
  eg_sb(p, 16, 61) + eg_sb(p, 17, 103) + eg_sb(p, 18, 114) + eg_sb(p, 19, 97) + eg_sb(p, 20, 99) + eg_sb(p, 21, 101) + eg_sb(p, 22, 45) + eg_sb(p, 23, 101) +
  eg_sb(p, 24, 120) + eg_sb(p, 25, 112) + eg_sb(p, 26, 105) + eg_sb(p, 27, 114) + eg_sb(p, 28, 101) + eg_sb(p, 29, 100) + eg_sb(p, 30, 0);

/// Write literal ' gc_frozen=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_o_gc(p:int) -> int =
  eg_sb(p, 0, 32) + eg_sb(p, 1, 103) + eg_sb(p, 2, 99) + eg_sb(p, 3, 95) + eg_sb(p, 4, 102) + eg_sb(p, 5, 114) + eg_sb(p, 6, 111) + eg_sb(p, 7, 122) +
  eg_sb(p, 8, 101) + eg_sb(p, 9, 110) + eg_sb(p, 10, 61) + eg_sb(p, 11, 0);

/// Write literal ' parent_frozen=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_o_par(p:int) -> int =
  eg_sb(p, 0, 32) + eg_sb(p, 1, 112) + eg_sb(p, 2, 97) + eg_sb(p, 3, 114) + eg_sb(p, 4, 101) + eg_sb(p, 5, 110) + eg_sb(p, 6, 116) + eg_sb(p, 7, 95) +
  eg_sb(p, 8, 102) + eg_sb(p, 9, 114) + eg_sb(p, 10, 111) + eg_sb(p, 11, 122) + eg_sb(p, 12, 101) + eg_sb(p, 13, 110) + eg_sb(p, 14, 61) + eg_sb(p, 15, 0);

/// Write literal ' manual=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_o_man(p:int) -> int =
  eg_sb(p, 0, 32) + eg_sb(p, 1, 109) + eg_sb(p, 2, 97) + eg_sb(p, 3, 110) + eg_sb(p, 4, 117) + eg_sb(p, 5, 97) + eg_sb(p, 6, 108) + eg_sb(p, 7, 61) +
  eg_sb(p, 8, 0);

/// Write literal ' frozen_since_epoch=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_o_fse(p:int) -> int =
  eg_sb(p, 0, 32) + eg_sb(p, 1, 102) + eg_sb(p, 2, 114) + eg_sb(p, 3, 111) + eg_sb(p, 4, 122) + eg_sb(p, 5, 101) + eg_sb(p, 6, 110) + eg_sb(p, 7, 95) +
  eg_sb(p, 8, 115) + eg_sb(p, 9, 105) + eg_sb(p, 10, 110) + eg_sb(p, 11, 99) + eg_sb(p, 12, 101) + eg_sb(p, 13, 95) + eg_sb(p, 14, 101) + eg_sb(p, 15, 112) +
  eg_sb(p, 16, 111) + eg_sb(p, 17, 99) + eg_sb(p, 18, 104) + eg_sb(p, 19, 61) + eg_sb(p, 20, 0);

/// Write literal ' frozen_seconds=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_o_fs(p:int) -> int =
  eg_sb(p, 0, 32) + eg_sb(p, 1, 102) + eg_sb(p, 2, 114) + eg_sb(p, 3, 111) + eg_sb(p, 4, 122) + eg_sb(p, 5, 101) + eg_sb(p, 6, 110) + eg_sb(p, 7, 95) +
  eg_sb(p, 8, 115) + eg_sb(p, 9, 101) + eg_sb(p, 10, 99) + eg_sb(p, 11, 111) + eg_sb(p, 12, 110) + eg_sb(p, 13, 100) + eg_sb(p, 14, 115) + eg_sb(p, 15, 61) +
  eg_sb(p, 16, 0);

/// Write literal ' grace_seconds=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_o_gs(p:int) -> int =
  eg_sb(p, 0, 32) + eg_sb(p, 1, 103) + eg_sb(p, 2, 114) + eg_sb(p, 3, 97) + eg_sb(p, 4, 99) + eg_sb(p, 5, 101) + eg_sb(p, 6, 95) + eg_sb(p, 7, 115) +
  eg_sb(p, 8, 101) + eg_sb(p, 9, 99) + eg_sb(p, 10, 111) + eg_sb(p, 11, 110) + eg_sb(p, 12, 100) + eg_sb(p, 13, 115) + eg_sb(p, 14, 61) + eg_sb(p, 15, 0);

/// Write literal ' policy_minutes=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_gfw_o_pm(p:int) -> int =
  eg_sb(p, 0, 32) + eg_sb(p, 1, 112) + eg_sb(p, 2, 111) + eg_sb(p, 3, 108) + eg_sb(p, 4, 105) + eg_sb(p, 5, 99) + eg_sb(p, 6, 121) + eg_sb(p, 7, 95) +
  eg_sb(p, 8, 109) + eg_sb(p, 9, 105) + eg_sb(p, 10, 110) + eg_sb(p, 11, 117) + eg_sb(p, 12, 116) + eg_sb(p, 13, 101) + eg_sb(p, 14, 115) + eg_sb(p, 15, 61) +
  eg_sb(p, 16, 0);


/// Append NUL-terminated ASCII string from src into out[pos..cap) with strict bounds.
effect(mmap) fn eg_gfw_out_cstr(out:int, cap:int, pos:int, src:int, sc:int) -> int =
  let n = eg_cstr_len(src, 256) in
  n <= 0 ? pos : eg_out_bytes(out, cap, pos, src, n, sc);

/// Append signed small integer (-1, 0, 1) or u64 to out[pos..cap).
effect(mmap) fn eg_gfw_out_i(out:int, cap:int, pos:int, v:int, sc:int) -> int =
  v < 0 ? (
    pos + 2 > cap ? pos : (
      let z = eg_sb(out, pos, 45) + eg_sb(out, pos + 1, 49) in
      pos + 2 + (z & 0)
    )
  ) : (
    let n = eg_out_u64(out + pos, cap - pos, v, sc) in
    pos + n
  );

/// Check if needle[0..nlen) matches buf[pos..pos+nlen).
effect(mmap) fn eg_gfw_match_step(ok:int, i:int, cfg:int) -> int =
  ok == 0 ? 0 : (
    let buf = eg_rd64(cfg, 0) in
    let pos = eg_rd64(cfg, 8) in
    let ndl = eg_rd64(cfg, 16) in
    eg_ub(buf, pos + i) == eg_ub(ndl, i) ? 1 : 0);

/// Find first byte offset of needle in buf[0..blen), or -1 if absent.
effect(mmap) fn eg_gfw_find_step(found:int, i:int, cfg:int) -> int =
  found >= 0 ? found : (
    let buf = eg_rd64(cfg, 0) in
    let blen = eg_rd64(cfg, 8) in
    let ndl = eg_rd64(cfg, 16) in
    let nlen = eg_rd64(cfg, 24) in
    let mcfg = eg_rd64(cfg, 32) in
    i + nlen > blen ? (0 - 1) : (
      eg_ub(buf, i) != eg_ub(ndl, 0) ? (0 - 1) : (
        let z = eg_wr64(mcfg, 0, buf) + eg_wr64(mcfg, 8, i) + eg_wr64(mcfg, 16, ndl) in
        let ok = iterate(eg_gfw_match_step, nlen, 1, mcfg + (z & 0)) in
        ok == 1 ? i : (0 - 1))));

/// Scan forward from pos skipping ASCII space/tab/colon/CR/LF.
effect(mmap) fn eg_gfw_skip_ws_step(pos:int, i:int, cfg:int) -> int =
  let buf = eg_rd64(cfg, 0) in
  let blen = eg_rd64(cfg, 8) in
  pos >= blen ? pos : (
    let c = eg_ub(buf, pos) in
    (c == 32 || c == 9 || c == 58 || c == 13 || c == 10) ? pos + 1 : pos);

/// Parse unsigned decimal integer prefix starting at pos (stops at non-digit, e.g. '.').
effect(mmap) fn eg_gfw_parse_u64_step(st:int, i:int, cfg:int) -> int =
  let done = st & 1 in
  done == 1 ? st : (
    let val = st >> 1 in
    let buf = eg_rd64(cfg, 0) in
    let blen = eg_rd64(cfg, 8) in
    let start = eg_rd64(cfg, 16) in
    let pos = start + i in
    pos >= blen ? (st | 1) : (
      let c = eg_ub(buf, pos) in
      (c < 48 || c > 57) ? (st | 1) : (
        val > 922337203685477580 ? (st | 1) : (((val * 10 + (c - 48)) << 1)))));

/// Read integer value following key in buf[0..blen), returning def_val if missing/invalid.
effect(mmap) fn eg_gfw_find_u64_key(buf:int, blen:int, ndl:int, def_val:int, sc:int) -> int =
  let nlen = eg_cstr_len(ndl, 64) in
  (blen <= 0 || nlen <= 0 || nlen > blen) ? def_val : (
    let mcfg = sc + 64 in
    let z = eg_wr64(sc, 0, buf) + eg_wr64(sc, 8, blen) + eg_wr64(sc, 16, ndl) +
            eg_wr64(sc, 24, nlen) + eg_wr64(sc, 32, mcfg) in
    let idx = iterate(eg_gfw_find_step, blen, 0 - 1, sc + (z & 0)) in
    idx < 0 ? def_val : (
      let start = iterate(eg_gfw_skip_ws_step, 32, idx + nlen, sc) in
      start >= blen ? def_val : (
        let c0 = eg_ub(buf, start) in
        (c0 < 48 || c0 > 57) ? def_val : (
          let z2 = eg_wr64(sc, 16, start) in
          let r = iterate(eg_gfw_parse_u64_step, 20, 0, sc + (z2 & 0)) in
          r >> 1))));

/// Read cgroup.freeze file: returns 1 if trimmed content == "1", 0 if "0", else -1.
effect(mmap, fs_ro, openat, read, close) fn eg_gfw_read_frozen(path:int, tmp:int, rctx:int) -> int =
  let n = eg_read_all(path, tmp, 64, rctx) in
  n <= 0 ? (0 - 1) : (
    let z = eg_wr64(rctx, 0, tmp) + eg_wr64(rctx, 8, n) in
    let s = iterate(eg_gfw_skip_ws_step, 32, 0, rctx + (z & 0)) in
    s >= n ? (0 - 1) : (
      let c = eg_ub(tmp, s) in
      let next_ok = (s + 1 >= n) ? 1 : (
        let c2 = eg_ub(tmp, s + 1) in
        (c2 == 10 || c2 == 13 || c2 == 32 || c2 == 9) ? 1 : 0) in
      next_ok == 0 ? (0 - 1) : (c == 49 ? 1 : (c == 48 ? 0 : (0 - 1)))));

/// Parse one optional flag pair for --gc-freezer-watchdog.
effect(mmap) fn eg_gfw_arg_step(acc:int, i:int, ctx:int) -> int =
  let st = ctx + 1536 in
  (eg_rd64(st, 0) != 0) ? acc : (
    let sn = eg_rd64(st, 8) in
    sn != 0 ? (let z = eg_wr64(st, 8, 0) in acc + (z & 0)) : (
      let a = cli_argv_ptr(i + 2) in
      let argc = cli_argc() in
      let sc = ctx + 348160 in
      let lbase = ctx + 350208 in
      eg_cstr_eq(a, lbase + 0, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let r = eg_copy_cstr_bounded(ctx + 360448, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 8, 1))
      ) : (
      eg_cstr_eq(a, lbase + 32, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let r = eg_copy_cstr_bounded(ctx + 360704, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 8, 1))
      ) : (
      eg_cstr_eq(a, lbase + 64, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let r = eg_copy_cstr_bounded(ctx + 360960, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 8, 1))
      ) : (
      eg_cstr_eq(a, lbase + 96, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let r = eg_copy_cstr_bounded(ctx + 361216, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 8, 1))
      ) : (
      eg_cstr_eq(a, lbase + 128, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let r = eg_copy_cstr_bounded(ctx + 361472, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 8, 1))
      ) : (
      eg_cstr_eq(a, lbase + 160, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let nv = eg_on_parse_u64_strict(cli_argv_ptr(i + 3), sc) in
          nv < 0 ? eg_wr64(st, 0, 22) : eg_wr64(st, 16, 1) + eg_wr64(st, 24, nv) + eg_wr64(st, 8, 1))
      ) : eg_wr64(st, 0, 99))))))));

/// Run read-only --gc-freezer-watchdog decision engine.
effect(mmap, fs_ro, openat, read, write, close, clock_gettime, lstat, exit_group) fn eg_gc_freezer_watchdog(ctx:int) -> int =
  let st = ctx + 1536 in
  let sc = ctx + 348160 in
  let lbase = ctx + 350208 in
  let p_pol = ctx + 360448 in
  let p_st = ctx + 360704 in
  let p_man = ctx + 360960 in
  let p_gc = ctx + 361216 in
  let p_par = ctx + 361472 in
  let rctx = ctx + 362000 in
  let sb = ctx + 362128 in
  let tsbuf = ctx + 362384 in
  let cgtmp = ctx + 362432 in
  let out = ctx + 362600 in
  let fbuf = ctx + 365000 in
  let kbuf = ctx + 440000 in
  let z0 = eg_put_gfw_f_pol(lbase + 0) + eg_put_gfw_f_st(lbase + 32) + eg_put_gfw_f_man(lbase + 64) +
           eg_put_gfw_f_gc(lbase + 96) + eg_put_gfw_f_par(lbase + 128) + eg_put_gfw_f_now(lbase + 160) +
           eg_put_gfw_d_pol(p_pol) + eg_put_gfw_d_st(p_st) + eg_put_gfw_d_man(p_man) +
           eg_put_gfw_d_gc(p_gc) + eg_put_gfw_d_par(p_par) +
           eg_wr64(st, 0, 0) + eg_wr64(st, 8, 0) + eg_wr64(st, 16, 0) + eg_wr64(st, 24, 0) in
  let argc = cli_argc() in
  let na = argc > 2 ? argc - 2 : 0 in
  let za = iterate(eg_gfw_arg_step, na, 0, ctx + (z0 & 0)) in
  let err = eg_rd64(st, 0) in
  err == 78 ? (
    let wp = sys_write(2, "GC_FREEZER_WATCHDOG=ERR what=unsafe-path why=traversal-or-relative-path-blocked fix=pass absolute path without .. segments\n", 123) in
    sys_exit(78 + ((wp + za) & 0))
  ) : (
  err == 12 ? (
    let wp = sys_write(2, "GC_FREEZER_WATCHDOG=ERR what=missing-value why=flag-requires-argument fix=pass value after --policy/--state/--manual/--gc-cg/--parent-cg/--now-epoch\n", 149) in
    sys_exit(2 + ((wp + za) & 0))
  ) : (
  err == 22 ? (
    let wp = sys_write(2, "GC_FREEZER_WATCHDOG=ERR what=invalid-now-epoch why=expected-unsigned-integer fix=pass non-negative integer epoch seconds after --now-epoch\n", 139) in
    sys_exit(2 + ((wp + za) & 0))
  ) : (
  err != 0 ? (
    let wp = sys_write(2, "GC_FREEZER_WATCHDOG=ERR what=unknown-flag why=unrecognized-cli-arg fix=use --gc-freezer-watchdog [--policy|--state|--manual|--gc-cg|--parent-cg|--now-epoch <val>]\n", 163) in
    sys_exit(2 + ((wp + za) & 0))
  ) : (
  let safe_all = (eg_path_safe(p_pol, 256, sc) == 1 && eg_path_safe(p_st, 256, sc) == 1 &&
                  eg_path_safe(p_man, 256, sc) == 1 && eg_path_safe(p_gc, 256, sc) == 1 &&
                  eg_path_safe(p_par, 256, sc) == 1) ? 1 : 0 in
  safe_all == 0 ? (
    let wp = sys_write(2, "GC_FREEZER_WATCHDOG=ERR what=unsafe-path why=traversal-or-relative-path-blocked fix=pass absolute path without .. segments\n", 123) in
    sys_exit(78 + (wp & 0))
  ) : (
  let zt = eg_rd64(st, 16) == 1 ? 0 : sys_clock_gettime(0, tsbuf) in
  let now_s = eg_rd64(st, 16) == 1 ? eg_rd64(st, 24) : eg_rd64(tsbuf, 0) in
  let zk = eg_put_gfw_k_pol(kbuf + 0) + eg_put_gfw_k_fse(kbuf + 64) +
           eg_put_gfw_o_pre(kbuf + 128) + eg_put_gfw_a_none(kbuf + 192) +
           eg_put_gfw_a_man(kbuf + 256) + eg_put_gfw_a_par(kbuf + 320) +
           eg_put_gfw_a_grp(kbuf + 384) + eg_put_gfw_a_thaw(kbuf + 448) +
           eg_put_gfw_o_gc(kbuf + 512) + eg_put_gfw_o_par(kbuf + 544) +
           eg_put_gfw_o_man(kbuf + 576) + eg_put_gfw_o_fse(kbuf + 608) +
           eg_put_gfw_o_fs(kbuf + 640) + eg_put_gfw_o_gs(kbuf + 672) + eg_put_gfw_o_pm(kbuf + 704) in
  let pn = eg_read_all(p_pol, fbuf, 65535, rctx) in
  let raw_min = pn > 0 ? eg_gfw_find_u64_key(fbuf, pn, kbuf + 0, 5, sc) : 5 in
  let minutes = raw_min < 1 ? 1 : raw_min in
  let grace = minutes * 60 in
  let gc_f = eg_gfw_read_frozen(p_gc, cgtmp, rctx) in
  let par_f = eg_gfw_read_frozen(p_par, cgtmp, rctx) in
  let man_ex = sys_lstat(p_man, sb) == 0 ? 1 : 0 in
  let sn = eg_read_all(p_st, fbuf, 4096, rctx) in
  let old_first = sn > 0 ? eg_gfw_find_u64_key(fbuf, sn, kbuf + 64, 0, sc) : 0 in
  let first = gc_f != 1 ? 0 : (old_first > 0 ? old_first : now_s) in
  let age = (gc_f == 1 && now_s > first) ? (now_s - first) : 0 in
  let dec = gc_f != 1 ? 0 : (man_ex == 1 ? 1 : (par_f == 1 ? 2 : (age < grace ? 3 : 4))) in
  let act_ptr = dec == 0 ? (kbuf + 192) : (dec == 1 ? (kbuf + 256) : (dec == 2 ? (kbuf + 320) : (dec == 3 ? (kbuf + 384) : (kbuf + 448)))) in
  let p1 = eg_gfw_out_cstr(out, 2000, 0, kbuf + 128, sc) in
  let p2 = eg_gfw_out_cstr(out, 2000, p1, act_ptr, sc) in
  let p3 = eg_gfw_out_cstr(out, 2000, p2, kbuf + 512, sc) in
  let p4 = eg_gfw_out_i(out, 2000, p3, gc_f, sc) in
  let p5 = eg_gfw_out_cstr(out, 2000, p4, kbuf + 544, sc) in
  let p6 = eg_gfw_out_i(out, 2000, p5, par_f, sc) in
  let p7 = eg_gfw_out_cstr(out, 2000, p6, kbuf + 576, sc) in
  let p8 = eg_gfw_out_i(out, 2000, p7, man_ex, sc) in
  let p9 = eg_gfw_out_cstr(out, 2000, p8, kbuf + 608, sc) in
  let p10 = eg_gfw_out_i(out, 2000, p9, first, sc) in
  let p11 = eg_gfw_out_cstr(out, 2000, p10, kbuf + 640, sc) in
  let p12 = eg_gfw_out_i(out, 2000, p11, age, sc) in
  let p13 = eg_gfw_out_cstr(out, 2000, p12, kbuf + 672, sc) in
  let p14 = eg_gfw_out_i(out, 2000, p13, grace, sc) in
  let p15 = eg_gfw_out_cstr(out, 2000, p14, kbuf + 704, sc) in
  let p16 = eg_gfw_out_i(out, 2000, p15, minutes, sc) in
  let znl = eg_sb(out, p16, 10) in
  let w = sys_write(1, out, p16 + 1 + (znl & 0)) in
  sys_exit(dec == 4 ? (w == p16 + 1 ? 0 : 79) : (w == p16 + 1 ? 1 : 79 + ((zt + zk) & 0)))
  )))));

// ============================================================================
// --state-orphan-gc: read-only pure-GS port of state-orphan-gc.py decision core
// Exit codes: 0=ok, 2=invalid CLI, 78=unsafe path, 79=root open/stat failed.
// ============================================================================
/// Write literal '--state-orphan-gc' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_f_sog(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 115) + eg_sb(p, 3, 116) + eg_sb(p, 4, 97) + eg_sb(p, 5, 116) + eg_sb(p, 6, 101) + eg_sb(p, 7, 45) +
  eg_sb(p, 8, 111) + eg_sb(p, 9, 114) + eg_sb(p, 10, 112) + eg_sb(p, 11, 104) + eg_sb(p, 12, 97) + eg_sb(p, 13, 110) + eg_sb(p, 14, 45) + eg_sb(p, 15, 103) +
  eg_sb(p, 16, 99) + eg_sb(p, 17, 0);

/// Write literal '--root' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_f_root(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 114) + eg_sb(p, 3, 111) + eg_sb(p, 4, 111) + eg_sb(p, 5, 116) + eg_sb(p, 6, 0);

/// Write literal '--min-age' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_f_age(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 109) + eg_sb(p, 3, 105) + eg_sb(p, 4, 110) + eg_sb(p, 5, 45) + eg_sb(p, 6, 97) + eg_sb(p, 7, 103) +
  eg_sb(p, 8, 101) + eg_sb(p, 9, 0);

/// Write literal '--now-epoch' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_f_now(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 110) + eg_sb(p, 3, 111) + eg_sb(p, 4, 119) + eg_sb(p, 5, 45) + eg_sb(p, 6, 101) + eg_sb(p, 7, 112) +
  eg_sb(p, 8, 111) + eg_sb(p, 9, 99) + eg_sb(p, 10, 104) + eg_sb(p, 11, 0);

/// Write literal '--proc-root' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_f_proc(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 112) + eg_sb(p, 3, 114) + eg_sb(p, 4, 111) + eg_sb(p, 5, 99) + eg_sb(p, 6, 45) + eg_sb(p, 7, 114) +
  eg_sb(p, 8, 111) + eg_sb(p, 9, 111) + eg_sb(p, 10, 116) + eg_sb(p, 11, 0);

/// Write literal '/var/lib/server-storage-gc' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_d_root(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 118) + eg_sb(p, 2, 97) + eg_sb(p, 3, 114) + eg_sb(p, 4, 47) + eg_sb(p, 5, 108) + eg_sb(p, 6, 105) + eg_sb(p, 7, 98) +
  eg_sb(p, 8, 47) + eg_sb(p, 9, 115) + eg_sb(p, 10, 101) + eg_sb(p, 11, 114) + eg_sb(p, 12, 118) + eg_sb(p, 13, 101) + eg_sb(p, 14, 114) + eg_sb(p, 15, 45) +
  eg_sb(p, 16, 115) + eg_sb(p, 17, 116) + eg_sb(p, 18, 111) + eg_sb(p, 19, 114) + eg_sb(p, 20, 97) + eg_sb(p, 21, 103) + eg_sb(p, 22, 101) + eg_sb(p, 23, 45) +
  eg_sb(p, 24, 103) + eg_sb(p, 25, 99) + eg_sb(p, 26, 0);

/// Write literal '/proc' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_d_proc(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 112) + eg_sb(p, 2, 114) + eg_sb(p, 3, 111) + eg_sb(p, 4, 99) + eg_sb(p, 5, 0);

/// Write literal 'STATE_ORPHAN_GC root=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_o_hdr(p:int) -> int =
  eg_sb(p, 0, 83) + eg_sb(p, 1, 84) + eg_sb(p, 2, 65) + eg_sb(p, 3, 84) + eg_sb(p, 4, 69) + eg_sb(p, 5, 95) + eg_sb(p, 6, 79) + eg_sb(p, 7, 82) +
  eg_sb(p, 8, 80) + eg_sb(p, 9, 72) + eg_sb(p, 10, 65) + eg_sb(p, 11, 78) + eg_sb(p, 12, 95) + eg_sb(p, 13, 71) + eg_sb(p, 14, 67) + eg_sb(p, 15, 32) +
  eg_sb(p, 16, 114) + eg_sb(p, 17, 111) + eg_sb(p, 18, 111) + eg_sb(p, 19, 116) + eg_sb(p, 20, 61) + eg_sb(p, 21, 0);

/// Write literal ' candidates=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_o_cand(p:int) -> int =
  eg_sb(p, 0, 32) + eg_sb(p, 1, 99) + eg_sb(p, 2, 97) + eg_sb(p, 3, 110) + eg_sb(p, 4, 100) + eg_sb(p, 5, 105) + eg_sb(p, 6, 100) + eg_sb(p, 7, 97) +
  eg_sb(p, 8, 116) + eg_sb(p, 9, 101) + eg_sb(p, 10, 115) + eg_sb(p, 11, 61) + eg_sb(p, 12, 0);

/// Write literal ' skipped_pid=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_o_skip(p:int) -> int =
  eg_sb(p, 0, 32) + eg_sb(p, 1, 115) + eg_sb(p, 2, 107) + eg_sb(p, 3, 105) + eg_sb(p, 4, 112) + eg_sb(p, 5, 112) + eg_sb(p, 6, 101) + eg_sb(p, 7, 100) +
  eg_sb(p, 8, 95) + eg_sb(p, 9, 112) + eg_sb(p, 10, 105) + eg_sb(p, 11, 100) + eg_sb(p, 12, 61) + eg_sb(p, 13, 0);

/// Write literal ' candidate_bytes=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_o_cby(p:int) -> int =
  eg_sb(p, 0, 32) + eg_sb(p, 1, 99) + eg_sb(p, 2, 97) + eg_sb(p, 3, 110) + eg_sb(p, 4, 100) + eg_sb(p, 5, 105) + eg_sb(p, 6, 100) + eg_sb(p, 7, 97) +
  eg_sb(p, 8, 116) + eg_sb(p, 9, 101) + eg_sb(p, 10, 95) + eg_sb(p, 11, 98) + eg_sb(p, 12, 121) + eg_sb(p, 13, 116) + eg_sb(p, 14, 101) + eg_sb(p, 15, 115) +
  eg_sb(p, 16, 61) + eg_sb(p, 17, 0);

/// Write literal ' min_age=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_o_min(p:int) -> int =
  eg_sb(p, 0, 32) + eg_sb(p, 1, 109) + eg_sb(p, 2, 105) + eg_sb(p, 3, 110) + eg_sb(p, 4, 95) + eg_sb(p, 5, 97) + eg_sb(p, 6, 103) + eg_sb(p, 7, 101) +
  eg_sb(p, 8, 61) + eg_sb(p, 9, 0);

/// Write literal ' now_epoch=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_o_now(p:int) -> int =
  eg_sb(p, 0, 32) + eg_sb(p, 1, 110) + eg_sb(p, 2, 111) + eg_sb(p, 3, 119) + eg_sb(p, 4, 95) + eg_sb(p, 5, 101) + eg_sb(p, 6, 112) + eg_sb(p, 7, 111) +
  eg_sb(p, 8, 99) + eg_sb(p, 9, 104) + eg_sb(p, 10, 61) + eg_sb(p, 11, 0);

/// Write literal 'CANDIDATE name=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_l_c(p:int) -> int =
  eg_sb(p, 0, 67) + eg_sb(p, 1, 65) + eg_sb(p, 2, 78) + eg_sb(p, 3, 68) + eg_sb(p, 4, 73) + eg_sb(p, 5, 68) + eg_sb(p, 6, 65) + eg_sb(p, 7, 84) +
  eg_sb(p, 8, 69) + eg_sb(p, 9, 32) + eg_sb(p, 10, 110) + eg_sb(p, 11, 97) + eg_sb(p, 12, 109) + eg_sb(p, 13, 101) + eg_sb(p, 14, 61) + eg_sb(p, 15, 0);

/// Write literal ' bytes=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_l_b(p:int) -> int =
  eg_sb(p, 0, 32) + eg_sb(p, 1, 98) + eg_sb(p, 2, 121) + eg_sb(p, 3, 116) + eg_sb(p, 4, 101) + eg_sb(p, 5, 115) + eg_sb(p, 6, 61) + eg_sb(p, 7, 0);

/// Write literal ' age=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_l_a(p:int) -> int =
  eg_sb(p, 0, 32) + eg_sb(p, 1, 97) + eg_sb(p, 2, 103) + eg_sb(p, 3, 101) + eg_sb(p, 4, 61) + eg_sb(p, 5, 0);

/// Write literal 'SKIP name=' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_l_s(p:int) -> int =
  eg_sb(p, 0, 83) + eg_sb(p, 1, 75) + eg_sb(p, 2, 73) + eg_sb(p, 3, 80) + eg_sb(p, 4, 32) + eg_sb(p, 5, 110) + eg_sb(p, 6, 97) + eg_sb(p, 7, 109) +
  eg_sb(p, 8, 101) + eg_sb(p, 9, 61) + eg_sb(p, 10, 0);

/// Write literal ' reason=live-pid-hint' (NUL-terminated) into buffer.
effect(mmap) fn eg_put_sog_l_r(p:int) -> int =
  eg_sb(p, 0, 32) + eg_sb(p, 1, 114) + eg_sb(p, 2, 101) + eg_sb(p, 3, 97) + eg_sb(p, 4, 115) + eg_sb(p, 5, 111) + eg_sb(p, 6, 110) + eg_sb(p, 7, 61) +
  eg_sb(p, 8, 108) + eg_sb(p, 9, 105) + eg_sb(p, 10, 118) + eg_sb(p, 11, 101) + eg_sb(p, 12, 45) + eg_sb(p, 13, 112) + eg_sb(p, 14, 105) + eg_sb(p, 15, 100) +
  eg_sb(p, 16, 45) + eg_sb(p, 17, 104) + eg_sb(p, 18, 105) + eg_sb(p, 19, 110) + eg_sb(p, 20, 116) + eg_sb(p, 21, 0);


/// Match ^\..*\.tmp(?:\.|$) against NUL-terminated entry name of length nlen.
effect(mmap) fn eg_sog_tmp_step(found:int, i:int, cfg:int) -> int =
  found == 1 ? 1 : (
    let nm = eg_rd64(cfg, 0) in
    let nlen = eg_rd64(cfg, 8) in
    (i < 1 || i + 4 > nlen) ? 0 : (
      (eg_ub(nm, i) == 46 && eg_ub(nm, i + 1) == 116 && eg_ub(nm, i + 2) == 109 && eg_ub(nm, i + 3) == 112 &&
        (i + 4 == nlen || eg_ub(nm, i + 4) == 46)) ? 1 : 0));

/// Return 1 if entry name matches temporary orphan pattern ^\..*\.tmp(?:\.|$).
effect(mmap) fn eg_sog_is_tmp(nm:int, nlen:int, sc:int) -> int =
  (nlen < 5 || eg_ub(nm, 0) != 46) ? 0 : (
    let z = eg_wr64(sc, 0, nm) + eg_wr64(sc, 8, nlen) in
    iterate(eg_sog_tmp_step, nlen, 0, sc + (z & 0)));

/// Build "<proc_root>/<pid>" into dst[0..cap) and return 1 if lstat succeeds.
effect(mmap, fs_ro, lstat) fn eg_sog_pid_exists(proc_root:int, pid:int, dst:int, cap:int, sb:int, sc:int) -> int =
  let plen = eg_cstr_len(proc_root, 200) in
  (plen <= 0 || plen + 16 >= cap) ? 0 : (
    let z1 = eg_copy_bytes(dst, proc_root, plen, sc) in
    let z2 = eg_sb(dst, plen, 47) in
    let dn = eg_out_u64(dst + plen + 1, cap - plen - 2, pid, sc) in
    let z3 = eg_sb(dst, plen + 1 + dn, 0) in
    sys_lstat(dst, sb) == 0 + ((z1 + z2 + z3) & 0) ? 1 : 0);

/// Scan entry name for 2..7 digit runs representing live PIDs (2..4194304).
/// State layout at pcfg: 0=nm, 8=nlen, 16=proc_root, 24=dst, 32=sb, 40=sc, 48=in_num, 56=val, 64=dlen.
effect(mmap, fs_ro, lstat) fn eg_sog_pid_step(hit:int, i:int, pcfg:int) -> int =
  hit == 1 ? 1 : (
    let nm = eg_rd64(pcfg, 0) in
    let nlen = eg_rd64(pcfg, 8) in
    let in_num = eg_rd64(pcfg, 48) in
    let val = eg_rd64(pcfg, 56) in
    let dlen = eg_rd64(pcfg, 64) in
    let is_end = i >= nlen ? 1 : 0 in
    let c = is_end == 1 ? 0 : eg_ub(nm, i) in
    let is_dig = (is_end == 0 && c >= 48 && c <= 57) ? 1 : 0 in
    is_dig == 1 ? (
      let nval = in_num == 1 ? (dlen < 12 ? val * 10 + (c - 48) : val) : (c - 48) in
      let ndlen = in_num == 1 ? dlen + 1 : 1 in
      let z = eg_wr64(pcfg, 48, 1) + eg_wr64(pcfg, 56, nval) + eg_wr64(pcfg, 64, ndlen) in
      0 + (z & 0)
    ) : (
      in_num == 0 ? 0 : (
        let z = eg_wr64(pcfg, 48, 0) + eg_wr64(pcfg, 56, 0) + eg_wr64(pcfg, 64, 0) in
        (dlen >= 2 && dlen <= 7 && val >= 2 && val <= 4194304) ? (
          eg_sog_pid_exists(eg_rd64(pcfg, 16), val, eg_rd64(pcfg, 24), 256, eg_rd64(pcfg, 32), eg_rd64(pcfg, 40)) + (z & 0)
        ) : (0 + (z & 0)))));

/// Return 1 if entry name contains a live PID hint under proc_root.
effect(mmap, fs_ro, lstat) fn eg_sog_live_pid(nm:int, nlen:int, proc_root:int, dst:int, sb:int, pcfg:int, sc:int) -> int =
  let z = eg_wr64(pcfg, 0, nm) + eg_wr64(pcfg, 8, nlen) + eg_wr64(pcfg, 16, proc_root) +
          eg_wr64(pcfg, 24, dst) + eg_wr64(pcfg, 32, sb) + eg_wr64(pcfg, 40, sc) +
          eg_wr64(pcfg, 48, 0) + eg_wr64(pcfg, 56, 0) + eg_wr64(pcfg, 64, 0) in
  iterate(eg_sog_pid_step, nlen + 1, 0, pcfg + (z & 0));

/// Join root and entry name into dst[0..cap) with strict bounds.
effect(mmap) fn eg_sog_join_path(dst:int, cap:int, root:int, rlen:int, nm:int, nlen:int, sc:int) -> int =
  (rlen <= 0 || nlen <= 0 || rlen + 1 + nlen >= cap) ? (0 - 1) : (
    let z1 = eg_copy_bytes(dst, root, rlen, sc) in
    let z2 = eg_sb(dst, rlen, 47) in
    let z3 = eg_copy_bytes(dst + rlen + 1, nm, nlen, sc) in
    let z4 = eg_sb(dst, rlen + 1 + nlen, 0) in
    rlen + 1 + nlen + ((z1 + z2 + z3 + z4) & 0));

/// Emit one CANDIDATE or SKIP line directly to stdout.
effect(mmap, write) fn eg_sog_emit_line(kind:int, nm:int, nlen:int, sz:int, age:int, kbuf:int, out:int, sc:int) -> int =
  kind == 1 ? (
    let p1 = eg_gfw_out_cstr(out, 1024, 0, kbuf + 192, sc) in
    let p2 = eg_out_bytes(out, 1024, p1, nm, nlen, sc) in
    let p3 = eg_gfw_out_cstr(out, 1024, p2, kbuf + 224, sc) in
    let p4 = eg_gfw_out_i(out, 1024, p3, sz, sc) in
    let p5 = eg_gfw_out_cstr(out, 1024, p4, kbuf + 256, sc) in
    let p6 = eg_gfw_out_i(out, 1024, p5, age, sc) in
    let z = eg_sb(out, p6, 10) in
    sys_write(1, out, p6 + 1 + (z & 0))
  ) : (
    let p1 = eg_gfw_out_cstr(out, 1024, 0, kbuf + 288, sc) in
    let p2 = eg_out_bytes(out, 1024, p1, nm, nlen, sc) in
    let p3 = eg_gfw_out_cstr(out, 1024, p2, kbuf + 320, sc) in
    let z = eg_sb(out, p3, 10) in
    sys_write(1, out, p3 + 1 + (z & 0))
  );

/// Process one dirent entry at offset pos inside dbuf[0..nb) for --state-orphan-gc.
/// Context st2 layout:
///   0: pos, 8: nb, 16: candidates, 24: skipped, 32: cand_bytes, 40: min_age, 48: now_s, 56: rlen
effect(mmap, fs_ro, write, lstat) fn eg_sog_ent_step(acc:int, i:int, ctx:int) -> int =
  let st2 = ctx + 360000 in
  let pos = eg_rd64(st2, 0) in
  let nb = eg_rd64(st2, 8) in
  pos + 20 > nb ? acc : (
    let dbuf = ctx + 365000 in
    let reclen = eg_ub(dbuf, pos + 16) + (eg_ub(dbuf, pos + 17) << 8) in
    (reclen < 20 || pos + reclen > nb) ? (let z = eg_wr64(st2, 0, nb) in acc + (z & 0)) : (
      let zp = eg_wr64(st2, 0, pos + reclen) in
      let nm = dbuf + pos + 19 in
      let nlen = eg_cstr_len(nm, 255) in
      let sc = ctx + 348160 in
      let is_t = eg_sog_is_tmp(nm, nlen, sc) in
      is_t == 0 ? acc + (zp & 0) : (
        let p_root = ctx + 360448 in
        let p_proc = ctx + 360704 in
        let rlen = eg_rd64(st2, 56) in
        let fpath = ctx + 361000 in
        let pbuf = ctx + 361512 in
        let sb = ctx + 362000 in
        let pcfg = ctx + 362256 in
        let kbuf = ctx + 362400 in
        let lout = ctx + 375000 in
        let jl = eg_sog_join_path(fpath, 512, p_root, rlen, nm, nlen, sc) in
        jl < 0 ? acc + (zp & 0) : (
          let lr = sys_lstat(fpath, sb) in
          lr != 0 ? acc + (zp & 0) : (
            let mode = eg_on_u32(sb, 24) in
            let uid = eg_on_u32(sb, 28) in
            ((mode & 61440) != 32768 || uid != 0) ? acc + (zp & 0) : (
              let sz = eg_rd64(sb, 48) in
              let mtime = eg_rd64(sb, 88) in
              let now_s = eg_rd64(st2, 48) in
              let min_age = eg_rd64(st2, 40) in
              let age = now_s > mtime ? (now_s - mtime) : 0 in
              age < min_age ? acc + (zp & 0) : (
                let hp = eg_sog_live_pid(nm, nlen, p_proc, pbuf, sb, pcfg, sc) in
                hp == 1 ? (
                  let z1 = eg_wr64(st2, 24, eg_rd64(st2, 24) + 1) in
                  let w = eg_sog_emit_line(0, nm, nlen, sz, age, kbuf, lout, sc) in
                  acc + ((zp + z1 + w) & 0)
                ) : (
                  let z1 = eg_wr64(st2, 16, eg_rd64(st2, 16) + 1) in
                  let z2 = eg_wr64(st2, 32, eg_rd64(st2, 32) + (sz > 0 ? sz : 0)) in
                  let w = eg_sog_emit_line(1, nm, nlen, sz, age, kbuf, lout, sc) in
                  acc + ((zp + z1 + z2 + w) & 0)))))))));

/// Read getdents64 chunks until EOF for --state-orphan-gc.
effect(mmap, fs_ro, getdents64, write, lstat) fn eg_sog_dir_step(done:int, i:int, ctx:int) -> int =
  done != 0 ? 1 : (
    let st2 = ctx + 360000 in
    let dfd = eg_rd64(st2, 64) in
    let dbuf = ctx + 365000 in
    let nb = sys_getdents64(dfd, dbuf, 8192) in
    nb <= 0 ? 1 : (
      let z = eg_wr64(st2, 0, 0) + eg_wr64(st2, 8, nb) in
      let zr = iterate(eg_sog_ent_step, 512, 0, ctx + (z & 0)) in
      0 + (zr & 0)));

/// Parse one optional flag pair for --state-orphan-gc.
/// State at ctx+1536: 0=err (12=missing val, 22=invalid num, 78=unsafe path, 99=unknown), 8=skip, 16=has_now, 24=now, 32=min_age.
effect(mmap) fn eg_sog_arg_step(acc:int, i:int, ctx:int) -> int =
  let st = ctx + 1536 in
  (eg_rd64(st, 0) != 0) ? acc : (
    let sn = eg_rd64(st, 8) in
    sn != 0 ? (let z = eg_wr64(st, 8, 0) in acc + (z & 0)) : (
      let a = cli_argv_ptr(i + 2) in
      let argc = cli_argc() in
      let sc = ctx + 348160 in
      let lbase = ctx + 350208 in
      eg_cstr_eq(a, lbase + 0, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let r = eg_copy_cstr_bounded(ctx + 360448, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 8, 1))
      ) : (
      eg_cstr_eq(a, lbase + 32, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let nv = eg_on_parse_u64_strict(cli_argv_ptr(i + 3), sc) in
          nv < 0 ? eg_wr64(st, 0, 22) : eg_wr64(st, 32, nv) + eg_wr64(st, 8, 1))
      ) : (
      eg_cstr_eq(a, lbase + 64, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let nv = eg_on_parse_u64_strict(cli_argv_ptr(i + 3), sc) in
          nv < 0 ? eg_wr64(st, 0, 22) : eg_wr64(st, 16, 1) + eg_wr64(st, 24, nv) + eg_wr64(st, 8, 1))
      ) : (
      eg_cstr_eq(a, lbase + 96, 32, sc) == 1 ? (
        i + 3 >= argc ? eg_wr64(st, 0, 12) : (
          let r = eg_copy_cstr_bounded(ctx + 360704, cli_argv_ptr(i + 3), 256, sc) in
          r < 0 ? eg_wr64(st, 0, 78) : eg_wr64(st, 8, 1))
      ) : eg_wr64(st, 0, 99))))));

/// Run read-only --state-orphan-gc decision engine (zero deletions, zero proc exec).
effect(mmap, fs_ro, openat, write, close, getdents64, clock_gettime, lstat, exit_group) fn eg_state_orphan_gc(ctx:int) -> int =
  let st = ctx + 1536 in
  let sc = ctx + 348160 in
  let lbase = ctx + 350208 in
  let st2 = ctx + 360000 in
  let p_root = ctx + 360448 in
  let p_proc = ctx + 360704 in
  let kbuf = ctx + 362400 in
  let out = ctx + 376500 in
  let tsbuf = ctx + 378600 in
  let z0 = eg_put_sog_f_root(lbase + 0) + eg_put_sog_f_age(lbase + 32) +
           eg_put_sog_f_now(lbase + 64) + eg_put_sog_f_proc(lbase + 96) +
           eg_put_sog_d_root(p_root) + eg_put_sog_d_proc(p_proc) +
           eg_wr64(st, 0, 0) + eg_wr64(st, 8, 0) + eg_wr64(st, 16, 0) + eg_wr64(st, 24, 0) + eg_wr64(st, 32, 21600) in
  let argc = cli_argc() in
  let na = argc > 2 ? argc - 2 : 0 in
  let za = iterate(eg_sog_arg_step, na, 0, ctx + (z0 & 0)) in
  let err = eg_rd64(st, 0) in
  err == 78 ? (
    let wp = sys_write(2, "STATE_ORPHAN_GC=ERR what=unsafe-path why=traversal-or-relative-path-blocked fix=pass absolute path without .. segments\n", 119) in
    sys_exit(78 + ((wp + za) & 0))
  ) : (
  err == 12 ? (
    let wp = sys_write(2, "STATE_ORPHAN_GC=ERR what=missing-value why=flag-requires-argument fix=pass value after --root/--min-age/--now-epoch/--proc-root\n", 128) in
    sys_exit(2 + ((wp + za) & 0))
  ) : (
  err == 22 ? (
    let wp = sys_write(2, "STATE_ORPHAN_GC=ERR what=invalid-integer why=expected-unsigned-integer fix=pass non-negative integer after --min-age or --now-epoch\n", 132) in
    sys_exit(2 + ((wp + za) & 0))
  ) : (
  err != 0 ? (
    let wp = sys_write(2, "STATE_ORPHAN_GC=ERR what=unknown-flag why=unrecognized-cli-arg fix=use --state-orphan-gc [--root|--min-age|--now-epoch|--proc-root <val>]\n", 138) in
    sys_exit(2 + ((wp + za) & 0))
  ) : (
  (eg_path_safe(p_root, 256, sc) != 1 || eg_path_safe(p_proc, 256, sc) != 1) ? (
    let wp = sys_write(2, "STATE_ORPHAN_GC=ERR what=unsafe-path why=traversal-or-relative-path-blocked fix=pass absolute path without .. segments\n", 119) in
    sys_exit(78 + (wp & 0))
  ) : (
  let zt = eg_rd64(st, 16) == 1 ? 0 : sys_clock_gettime(0, tsbuf) in
  let now_s = eg_rd64(st, 16) == 1 ? eg_rd64(st, 24) : eg_rd64(tsbuf, 0) in
  let min_age = eg_rd64(st, 32) in
  let rlen = eg_cstr_len(p_root, 256) in
  let dfd = sys_openat(0 - 100, p_root, 196608, 0) in
  dfd < 0 ? (
    let wp = sys_write(2, "STATE_ORPHAN_GC=ERR what=root-open-failed why=cannot-open-root-directory fix=verify --root exists and is a readable directory\n", 126) in
    sys_exit(79 + ((wp + zt) & 0))
  ) : (
  let zk = eg_put_sog_o_hdr(kbuf + 0) + eg_put_sog_o_cand(kbuf + 32) +
           eg_put_sog_o_skip(kbuf + 64) + eg_put_sog_o_cby(kbuf + 96) +
           eg_put_sog_o_min(kbuf + 128) + eg_put_sog_o_now(kbuf + 160) +
           eg_put_sog_l_c(kbuf + 192) + eg_put_sog_l_b(kbuf + 224) +
           eg_put_sog_l_a(kbuf + 256) + eg_put_sog_l_s(kbuf + 288) + eg_put_sog_l_r(kbuf + 320) in
  let zs = eg_wr64(st2, 16, 0) + eg_wr64(st2, 24, 0) + eg_wr64(st2, 32, 0) +
           eg_wr64(st2, 40, min_age) + eg_wr64(st2, 48, now_s) + eg_wr64(st2, 56, rlen) + eg_wr64(st2, 64, dfd) in
  let zd = iterate(eg_sog_dir_step, 128, 0, ctx + ((zk + zs) & 0)) in
  let zc = sys_close(dfd) in
  let p1 = eg_gfw_out_cstr(out, 2000, 0, kbuf + 0, sc) in
  let p2 = eg_gfw_out_cstr(out, 2000, p1, p_root, sc) in
  let p3 = eg_gfw_out_cstr(out, 2000, p2, kbuf + 32, sc) in
  let p4 = eg_gfw_out_i(out, 2000, p3, eg_rd64(st2, 16), sc) in
  let p5 = eg_gfw_out_cstr(out, 2000, p4, kbuf + 64, sc) in
  let p6 = eg_gfw_out_i(out, 2000, p5, eg_rd64(st2, 24), sc) in
  let p7 = eg_gfw_out_cstr(out, 2000, p6, kbuf + 96, sc) in
  let p8 = eg_gfw_out_i(out, 2000, p7, eg_rd64(st2, 32), sc) in
  let p9 = eg_gfw_out_cstr(out, 2000, p8, kbuf + 128, sc) in
  let p10 = eg_gfw_out_i(out, 2000, p9, min_age, sc) in
  let p11 = eg_gfw_out_cstr(out, 2000, p10, kbuf + 160, sc) in
  let p12 = eg_gfw_out_i(out, 2000, p11, now_s, sc) in
  let znl = eg_sb(out, p12, 10) in
  let w = sys_write(1, out, p12 + 1 + ((znl + zd + zc) & 0)) in
  sys_exit(w == p12 + 1 ? 0 : 79)
  ))))));


// --disk-admission: read-only pure-GS port of /opt/server-storage-gc/bin/disk-admission.py
// Project binding: gs-fleet-monitor / GS-FLEET-SBIN-ZERO-LIBC (no orphan scripts).

/// Write literal '--disk-admission' (NUL-terminated).
effect(mmap) fn eg_put_f_da(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 100) + eg_sb(p, 3, 105) + eg_sb(p, 4, 115) + eg_sb(p, 5, 107) + eg_sb(p, 6, 45) + eg_sb(p, 7, 97) + eg_sb(p, 8, 100) + eg_sb(p, 9, 109) + eg_sb(p, 10, 105) + eg_sb(p, 11, 115) + eg_sb(p, 12, 115) + eg_sb(p, 13, 105) + eg_sb(p, 14, 111) + eg_sb(p, 15, 110) + eg_sb(p, 16, 0);
/// Write literal '--profile'.
effect(mmap) fn eg_put_da_f_prof(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 112) + eg_sb(p, 3, 114) + eg_sb(p, 4, 111) + eg_sb(p, 5, 102) + eg_sb(p, 6, 105) + eg_sb(p, 7, 108) + eg_sb(p, 8, 101) + eg_sb(p, 9, 0);
/// Write literal '--proc-root'.
effect(mmap) fn eg_put_da_f_procr(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 112) + eg_sb(p, 3, 114) + eg_sb(p, 4, 111) + eg_sb(p, 5, 99) + eg_sb(p, 6, 45) + eg_sb(p, 7, 114) + eg_sb(p, 8, 111) + eg_sb(p, 9, 111) + eg_sb(p, 10, 116) + eg_sb(p, 11, 0);
/// Write literal '--cpu-online'.
effect(mmap) fn eg_put_da_f_cpu(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 99) + eg_sb(p, 3, 112) + eg_sb(p, 4, 117) + eg_sb(p, 5, 45) + eg_sb(p, 6, 111) + eg_sb(p, 7, 110) + eg_sb(p, 8, 108) + eg_sb(p, 9, 105) + eg_sb(p, 10, 110) + eg_sb(p, 11, 101) + eg_sb(p, 12, 0);
/// Write literal '--json'.
effect(mmap) fn eg_put_da_f_json(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 106) + eg_sb(p, 3, 115) + eg_sb(p, 4, 111) + eg_sb(p, 5, 110) + eg_sb(p, 6, 0);
/// Write default proc root '/proc'.
effect(mmap) fn eg_put_da_d_proc(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 112) + eg_sb(p, 2, 114) + eg_sb(p, 3, 111) + eg_sb(p, 4, 99) + eg_sb(p, 5, 0);
/// Write default cpu online path.
effect(mmap) fn eg_put_da_d_cpu(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 115) + eg_sb(p, 2, 121) + eg_sb(p, 3, 115) + eg_sb(p, 4, 47) + eg_sb(p, 5, 100) + eg_sb(p, 6, 101) + eg_sb(p, 7, 118) + eg_sb(p, 8, 105) + eg_sb(p, 9, 99) + eg_sb(p, 10, 101) + eg_sb(p, 11, 115) + eg_sb(p, 12, 47) + eg_sb(p, 13, 115) + eg_sb(p, 14, 121) + eg_sb(p, 15, 115) + eg_sb(p, 16, 116) + eg_sb(p, 17, 101) + eg_sb(p, 18, 109) + eg_sb(p, 19, 47) + eg_sb(p, 20, 99) + eg_sb(p, 21, 112) + eg_sb(p, 22, 117) + eg_sb(p, 23, 47) + eg_sb(p, 24, 111) + eg_sb(p, 25, 110) + eg_sb(p, 26, 108) + eg_sb(p, 27, 105) + eg_sb(p, 28, 110) + eg_sb(p, 29, 101) + eg_sb(p, 30, 0);
/// Profile name 'default'.
effect(mmap) fn eg_put_da_p_def(p:int) -> int =
  eg_sb(p, 0, 100) + eg_sb(p, 1, 101) + eg_sb(p, 2, 102) + eg_sb(p, 3, 97) + eg_sb(p, 4, 117) + eg_sb(p, 5, 108) + eg_sb(p, 6, 116) + eg_sb(p, 7, 0);
/// Profile name 'recovery'.
effect(mmap) fn eg_put_da_p_rec(p:int) -> int =
  eg_sb(p, 0, 114) + eg_sb(p, 1, 101) + eg_sb(p, 2, 99) + eg_sb(p, 3, 111) + eg_sb(p, 4, 118) + eg_sb(p, 5, 101) + eg_sb(p, 6, 114) + eg_sb(p, 7, 121) + eg_sb(p, 8, 0);
/// Profile name 'direct'.
effect(mmap) fn eg_put_da_p_dir(p:int) -> int =
  eg_sb(p, 0, 100) + eg_sb(p, 1, 105) + eg_sb(p, 2, 114) + eg_sb(p, 3, 101) + eg_sb(p, 4, 99) + eg_sb(p, 5, 116) + eg_sb(p, 6, 0);
/// Profile name 'direct-stream'.
effect(mmap) fn eg_put_da_p_dst(p:int) -> int =
  eg_sb(p, 0, 100) + eg_sb(p, 1, 105) + eg_sb(p, 2, 114) + eg_sb(p, 3, 101) + eg_sb(p, 4, 99) + eg_sb(p, 5, 116) + eg_sb(p, 6, 45) + eg_sb(p, 7, 115) + eg_sb(p, 8, 116) + eg_sb(p, 9, 114) + eg_sb(p, 10, 101) + eg_sb(p, 11, 97) + eg_sb(p, 12, 109) + eg_sb(p, 13, 0);
/// Profile name 'direct-meta'.
effect(mmap) fn eg_put_da_p_dmt(p:int) -> int =
  eg_sb(p, 0, 100) + eg_sb(p, 1, 105) + eg_sb(p, 2, 114) + eg_sb(p, 3, 101) + eg_sb(p, 4, 99) + eg_sb(p, 5, 116) + eg_sb(p, 6, 45) + eg_sb(p, 7, 109) + eg_sb(p, 8, 101) + eg_sb(p, 9, 116) + eg_sb(p, 10, 97) + eg_sb(p, 11, 0);
/// Profile name 'archive-meta'.
effect(mmap) fn eg_put_da_p_amt(p:int) -> int =
  eg_sb(p, 0, 97) + eg_sb(p, 1, 114) + eg_sb(p, 2, 99) + eg_sb(p, 3, 104) + eg_sb(p, 4, 105) + eg_sb(p, 5, 118) + eg_sb(p, 6, 101) + eg_sb(p, 7, 45) + eg_sb(p, 8, 109) + eg_sb(p, 9, 101) + eg_sb(p, 10, 116) + eg_sb(p, 11, 97) + eg_sb(p, 12, 0);
/// Profile name 'backup-stream'.
effect(mmap) fn eg_put_da_p_bst(p:int) -> int =
  eg_sb(p, 0, 98) + eg_sb(p, 1, 97) + eg_sb(p, 2, 99) + eg_sb(p, 3, 107) + eg_sb(p, 4, 117) + eg_sb(p, 5, 112) + eg_sb(p, 6, 45) + eg_sb(p, 7, 115) + eg_sb(p, 8, 116) + eg_sb(p, 9, 114) + eg_sb(p, 10, 101) + eg_sb(p, 11, 97) + eg_sb(p, 12, 109) + eg_sb(p, 13, 0);
/// Profile name 'census'.
effect(mmap) fn eg_put_da_p_cen(p:int) -> int =
  eg_sb(p, 0, 99) + eg_sb(p, 1, 101) + eg_sb(p, 2, 110) + eg_sb(p, 3, 115) + eg_sb(p, 4, 117) + eg_sb(p, 5, 115) + eg_sb(p, 6, 0);
/// Relative path '/pressure/cpu'.
effect(mmap) fn eg_put_da_s_pcpu(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 112) + eg_sb(p, 2, 114) + eg_sb(p, 3, 101) + eg_sb(p, 4, 115) + eg_sb(p, 5, 115) + eg_sb(p, 6, 117) + eg_sb(p, 7, 114) + eg_sb(p, 8, 101) + eg_sb(p, 9, 47) + eg_sb(p, 10, 99) + eg_sb(p, 11, 112) + eg_sb(p, 12, 117) + eg_sb(p, 13, 0);
/// Relative path '/pressure/io'.
effect(mmap) fn eg_put_da_s_pio(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 112) + eg_sb(p, 2, 114) + eg_sb(p, 3, 101) + eg_sb(p, 4, 115) + eg_sb(p, 5, 115) + eg_sb(p, 6, 117) + eg_sb(p, 7, 114) + eg_sb(p, 8, 101) + eg_sb(p, 9, 47) + eg_sb(p, 10, 105) + eg_sb(p, 11, 111) + eg_sb(p, 12, 0);
/// Relative path '/pressure/memory'.
effect(mmap) fn eg_put_da_s_pmem(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 112) + eg_sb(p, 2, 114) + eg_sb(p, 3, 101) + eg_sb(p, 4, 115) + eg_sb(p, 5, 115) + eg_sb(p, 6, 117) + eg_sb(p, 7, 114) + eg_sb(p, 8, 101) + eg_sb(p, 9, 47) + eg_sb(p, 10, 109) + eg_sb(p, 11, 101) + eg_sb(p, 12, 109) + eg_sb(p, 13, 111) + eg_sb(p, 14, 114) + eg_sb(p, 15, 121) + eg_sb(p, 16, 0);
/// Relative path '/loadavg'.
effect(mmap) fn eg_put_da_s_load(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 108) + eg_sb(p, 2, 111) + eg_sb(p, 3, 97) + eg_sb(p, 4, 100) + eg_sb(p, 5, 97) + eg_sb(p, 6, 118) + eg_sb(p, 7, 103) + eg_sb(p, 8, 0);
/// PSI key 'some avg10='.
effect(mmap) fn eg_put_da_k_some(p:int) -> int =
  eg_sb(p, 0, 115) + eg_sb(p, 1, 111) + eg_sb(p, 2, 109) + eg_sb(p, 3, 101) + eg_sb(p, 4, 32) + eg_sb(p, 5, 97) + eg_sb(p, 6, 118) + eg_sb(p, 7, 103) + eg_sb(p, 8, 49) + eg_sb(p, 9, 48) + eg_sb(p, 10, 61) + eg_sb(p, 11, 0);
/// PSI key 'full avg10='.
effect(mmap) fn eg_put_da_k_full(p:int) -> int =
  eg_sb(p, 0, 102) + eg_sb(p, 1, 117) + eg_sb(p, 2, 108) + eg_sb(p, 3, 108) + eg_sb(p, 4, 32) + eg_sb(p, 5, 97) + eg_sb(p, 6, 118) + eg_sb(p, 7, 103) + eg_sb(p, 8, 49) + eg_sb(p, 9, 48) + eg_sb(p, 10, 61) + eg_sb(p, 11, 0);

/// Reject paths containing '..' traversal segment (fail-closed rc=78).
effect(mmap) fn eg_da_has_dotdot_step(acc:int, i:int, sc:int) -> int =
  acc != 0 ? 1 : (
    let s = eg_rd64(sc, 0) in
    let n = eg_rd64(sc, 8) in
    i + 1 >= n ? 0 : (
      let b0 = eg_ub(s, i) in
      let b1 = eg_ub(s, i + 1) in
      (b0 == 46 && b1 == 46) ? (
        let prev_ok = (i == 0 || eg_ub(s, i - 1) == 47) ? 1 : 0 in
        let next_ok = (i + 2 >= n || eg_ub(s, i + 2) == 47) ? 1 : 0 in
        (prev_ok == 1 && next_ok == 1) ? 1 : 0
      ) : 0));

/// Check whether NUL-terminated path contains a '..' traversal segment.
effect(mmap) fn eg_da_bad_path(path:int, sc:int) -> int =
  let n = eg_cstr_len(path, 512) in
  (n <= 0 || n >= 510) ? 1 : (
    let z = eg_wr64(sc, 0, path) + eg_wr64(sc, 8, n) in
    iterate(eg_da_has_dotdot_step, n, 0, sc) + (z & 0));

/// Parse decimal integer with optional '.XX' fraction into hundredths (x100).
effect(mmap) fn eg_da_parse_x100_step(st:int, i:int, cfg:int) -> int =
  let s = eg_rd64(cfg, 0) in
  let n = eg_rd64(cfg, 8) in
  let mode = eg_rd64(cfg, 16) in
  let acc = eg_rd64(cfg, 24) in
  let fcnt = eg_rd64(cfg, 32) in
  (mode == 9 || i >= n) ? st : (
    let c = eg_ub(s, i) in
    mode == 0 ? (
      (c >= 48 && c <= 57) ? (
        let z = eg_wr64(cfg, 16, 1) + eg_wr64(cfg, 24, c - 48) in
        1 + (z & 0)
      ) : (
        let z = eg_wr64(cfg, 16, 9) in
        0 + (z & 0))
    ) : mode == 1 ? (
      (c >= 48 && c <= 57) ? (
        let z = eg_wr64(cfg, 24, acc * 10 + (c - 48)) in
        1 + (z & 0)
      ) : c == 46 ? (
        let z = eg_wr64(cfg, 16, 2) + eg_wr64(cfg, 24, acc * 100) + eg_wr64(cfg, 32, 0) in
        1 + (z & 0)
      ) : (
        let z = eg_wr64(cfg, 16, 9) + eg_wr64(cfg, 24, acc * 100) in
        1 + (z & 0))
    ) : (
      (c >= 48 && c <= 57 && fcnt < 2) ? (
        let mul = fcnt == 0 ? 10 : 1 in
        let z = eg_wr64(cfg, 24, acc + (c - 48) * mul) + eg_wr64(cfg, 32, fcnt + 1) in
        1 + (z & 0)
      ) : (
        let z = eg_wr64(cfg, 16, 9) in
        1 + (z & 0))));

/// Parse decimal/float string at ptr into hundredths (x100); returns -1 on invalid input.
effect(mmap) fn eg_da_parse_x100(ptr:int, maxn:int, cfg:int) -> int =
  let z = eg_wr64(cfg, 0, ptr) + eg_wr64(cfg, 8, maxn) + eg_wr64(cfg, 16, 0) +
          eg_wr64(cfg, 24, 0) + eg_wr64(cfg, 32, 0) in
  let ok = iterate(eg_da_parse_x100_step, maxn, 0, cfg) in
  let mode = eg_rd64(cfg, 16) in
  let acc = eg_rd64(cfg, 24) in
  ok == 0 ? (0 - 1 + (z & 0)) : (mode == 1 ? acc * 100 : acc) + (z & 0);

/// Extract PSI avg10 value (x100) for key needle inside buffer[0..blen). Returns -1 if missing.
effect(mmap) fn eg_da_psi_val(buf:int, blen:int, ndl:int, nlen:int, lcfg:int, sc:int, pcfg:int) -> int =
  let pos = eg_find(buf, blen, ndl, nlen, lcfg, sc) in
  pos < 0 ? (0 - 1) : (
    let start = pos + nlen in
    start >= blen ? (0 - 1) : eg_da_parse_x100(buf + start, blen - start, pcfg));

/// Join directory prefix and relative suffix into NUL-terminated dst buffer (bounded to 512 B).
effect(mmap) fn eg_da_join(dst:int, a:int, b:int, sc:int) -> int =
  let la = eg_cstr_len(a, 240) in
  let lb = eg_cstr_len(b, 240) in
  let z1 = eg_copy_bytes(dst, a, la, sc) in
  let z2 = eg_copy_bytes(dst + la, b, lb, sc) in
  let z3 = eg_sb(dst, la + lb, 0) in
  la + lb + ((z1 + z2 + z3) & 0);

/// Parse /sys/devices/system/cpu/online (e.g. '0-15' -> 16, '0' -> 1). Returns >= 1.
effect(mmap) fn eg_da_parse_cpus(buf:int, blen:int, sc:int) -> int =
  blen <= 0 ? 1 : (
    let z = eg_sb(sc, 0, 45) in
    let p_dash = eg_find(buf, blen, sc, 1, sc + 16, sc + 80) in
    p_dash >= 0 && p_dash + 1 < blen ? (
      let v = eg_da_parse_x100(buf + p_dash + 1, blen - p_dash - 1, sc + 16) in
      let c = v / 100 + 1 in
      (c >= 1 && c <= 1024 ? c : 1) + (z & 0)
    ) : 1 + (z & 0));

/// Map profile name to numeric ID (0..7) matching policy.yaml, or -1 if invalid.
effect(mmap) fn eg_da_profile_id(pstr:int, kbuf:int, sc:int) -> int =
  eg_cstr_eq(pstr, kbuf + 0, 32, sc) == 1 ? 0 :
  eg_cstr_eq(pstr, kbuf + 32, 32, sc) == 1 ? 1 :
  eg_cstr_eq(pstr, kbuf + 64, 32, sc) == 1 ? 2 :
  eg_cstr_eq(pstr, kbuf + 96, 32, sc) == 1 ? 3 :
  eg_cstr_eq(pstr, kbuf + 128, 32, sc) == 1 ? 4 :
  eg_cstr_eq(pstr, kbuf + 160, 32, sc) == 1 ? 5 :
  eg_cstr_eq(pstr, kbuf + 192, 32, sc) == 1 ? 6 :
  eg_cstr_eq(pstr, kbuf + 224, 32, sc) == 1 ? 7 : (0 - 1);

/// Return max_cpu_psi_some_avg10 (x100) for profile id (0..7).
effect(mmap) fn eg_da_lim_cpu_some(pid:int) -> int =
  pid == 1 ? 4500 : pid == 2 ? 5000 : pid == 3 ? 5500 : pid == 4 ? 5500 :
  pid == 5 ? 6000 : pid == 6 ? 7500 : pid == 7 ? 5000 : 3500;

/// Return max_io_psi_some_avg10 (x100) for profile id (0..7).
effect(mmap) fn eg_da_lim_io_some(pid:int) -> int =
  pid == 1 ? 2500 : pid == 2 ? 2500 : pid == 3 ? 3000 : pid == 4 ? 3500 :
  pid == 5 ? 4000 : pid == 6 ? 7000 : pid == 7 ? 3500 : 2000;

/// Return max_io_psi_full_avg10 (x100) for profile id (0..7).
effect(mmap) fn eg_da_lim_io_full(pid:int) -> int =
  pid == 1 ? 600 : pid == 2 ? 500 : pid == 3 ? 700 : pid == 4 ? 800 :
  pid == 5 ? 1000 : pid == 6 ? 2500 : pid == 7 ? 800 : 200;

/// Return max_memory_psi_full_avg10 (x100) for profile id (0..7).
effect(mmap) fn eg_da_lim_mem_full(pid:int) -> int =
  pid == 1 ? 200 : pid == 2 ? 200 : pid == 3 ? 200 : pid == 4 ? 300 :
  pid == 5 ? 400 : pid == 6 ? 500 : pid == 7 ? 300 : 100;

/// Parse one optional CLI flag/value for --disk-admission (strict NUL-terminated match).
/// State slots at st2: +0=profile, +8=proc_root, +16=cpu_online, +24=json, +32=err, +40=skip.
effect(mmap) fn eg_da_arg_step(acc:int, i:int, ctx:int) -> int =
  let idx = i + 2 in
  let argc = eg_rd64(ctx, 0) in
  let sc = eg_rd64(ctx, 8) in
  let fbuf = eg_rd64(ctx, 16) in
  let st2 = eg_rd64(ctx, 24) in
  let skip = eg_rd64(st2, 40) in
  (idx >= argc || eg_rd64(st2, 32) != 0) ? acc : (
    skip == 1 ? (let z = eg_wr64(st2, 40, 0) in acc + (z & 0)) : (
      let a = cli_argv_ptr(idx) in
      eg_cstr_eq(a, fbuf + 96, 32, sc) == 1 ? (let z = eg_wr64(st2, 24, 1) in acc + (z & 0)) :
      idx + 1 >= argc ? (let z = eg_wr64(st2, 32, 1) in acc + (z & 0)) : (
        let v = cli_argv_ptr(idx + 1) in
        eg_cstr_eq(a, fbuf + 0, 32, sc) == 1 ? (let z = eg_wr64(st2, 0, v) + eg_wr64(st2, 40, 1) in acc + (z & 0)) :
        eg_cstr_eq(a, fbuf + 32, 32, sc) == 1 ? (let z = eg_wr64(st2, 8, v) + eg_wr64(st2, 40, 1) in acc + (z & 0)) :
        eg_cstr_eq(a, fbuf + 64, 32, sc) == 1 ? (let z = eg_wr64(st2, 16, v) + eg_wr64(st2, 40, 1) in acc + (z & 0)) :
        (let z = eg_wr64(st2, 32, 1) in acc + (z & 0)))));

/// Run read-only pure-GS --disk-admission decision gate (project: gs-fleet-monitor / GS-FLEET-SBIN-ZERO-LIBC).
/// Exit codes: 0=OK, 1=BLOCK, 2=invalid CLI/profile, 78=traversal or telemetry read failure.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn eg_disk_admission(mem:int) -> int =
  let sc = mem + 380000 in
  let lcfg = mem + 380256 in
  let pcfg = mem + 380512 in
  let rctx = mem + 380768 in
  let fbuf = mem + 381024 in
  let kbuf = mem + 381280 in
  let st2 = mem + 381792 in
  let actx = mem + 381920 in
  let pbuf = mem + 382048 in
  let tbuf = mem + 382600 in
  let out = mem + 386800 in
  let def_prof = mem + 389000 in
  let def_proc = mem + 389064 in
  let def_cpu = mem + 389128 in
  let rel_cpu = mem + 389200 in
  let rel_io = mem + 389264 in
  let rel_mem = mem + 389328 in
  let rel_load = mem + 389392 in
  let ksome = mem + 389456 in
  let kfull = mem + 389488 in
  let zf = eg_put_da_f_prof(fbuf + 0) + eg_put_da_f_procr(fbuf + 32) +
           eg_put_da_f_cpu(fbuf + 64) + eg_put_da_f_json(fbuf + 96) +
           eg_put_da_p_def(kbuf + 0) + eg_put_da_p_rec(kbuf + 32) +
           eg_put_da_p_dir(kbuf + 64) + eg_put_da_p_dst(kbuf + 96) +
           eg_put_da_p_dmt(kbuf + 128) + eg_put_da_p_amt(kbuf + 160) +
           eg_put_da_p_bst(kbuf + 192) + eg_put_da_p_cen(kbuf + 224) +
           eg_put_da_p_def(def_prof) + eg_put_da_d_proc(def_proc) + eg_put_da_d_cpu(def_cpu) +
           eg_put_da_s_pcpu(rel_cpu) + eg_put_da_s_pio(rel_io) +
           eg_put_da_s_pmem(rel_mem) + eg_put_da_s_load(rel_load) +
           eg_put_da_k_some(ksome) + eg_put_da_k_full(kfull) in
  let zs = eg_wr64(st2, 0, def_prof) + eg_wr64(st2, 8, def_proc) +
           eg_wr64(st2, 16, def_cpu) + eg_wr64(st2, 24, 0) +
           eg_wr64(st2, 32, 0) + eg_wr64(st2, 40, 0) in
  let argc = cli_argc() in
  let za = eg_wr64(actx, 0, argc) + eg_wr64(actx, 8, sc) +
           eg_wr64(actx, 16, fbuf) + eg_wr64(actx, 24, st2) in
  let zarg = iterate(eg_da_arg_step, argc > 2 ? argc - 2 : 0, 0, actx) in
  eg_rd64(st2, 32) != 0 ? (
    let we = sys_write(2, "DISK_ADMISSION=BLOCK what=invalid-args why=unknown-or-incomplete-flag fix=use --disk-admission [--profile <name>] [--proc-root <dir>] [--cpu-online <path>] [--json]\n", 165) in
    sys_exit(2 + ((zf + zs + za + zarg + we) & 0))
  ) : (
  let prof_ptr = eg_rd64(st2, 0) in
  let proc_root = eg_rd64(st2, 8) in
  let cpu_path = eg_rd64(st2, 16) in
  let want_json = eg_rd64(st2, 24) in
  let pid = eg_da_profile_id(prof_ptr, kbuf, sc) in
  pid < 0 ? (
    let we = sys_write(2, "DISK_ADMISSION=BLOCK what=invalid-profile why=profile-not-allowed fix=use default|recovery|direct|direct-stream|direct-meta|archive-meta|backup-stream|census\n", 158) in
    sys_exit(2 + ((zf + zs + za + zarg + we) & 0))
  ) : (
  (eg_da_bad_path(proc_root, sc) == 1 || eg_da_bad_path(cpu_path, sc) == 1) ? (
    let we = sys_write(2, "DISK_ADMISSION=BLOCK what=path-traversal why=dotdot-or-empty-path fix=pass-canonical-absolute-path\n", 99) in
    sys_exit(78 + ((zf + zs + za + zarg + we) & 0))
  ) : (
  let zjc = eg_da_join(pbuf, proc_root, rel_cpu, sc) in
  let n_cpu = eg_read_all(pbuf, tbuf, 4096, rctx) in
  let v_cs = n_cpu > 0 ? eg_da_psi_val(tbuf, n_cpu, ksome, 11, lcfg, sc, pcfg) : (0 - 1) in
  let zji = eg_da_join(pbuf, proc_root, rel_io, sc) in
  let n_io = eg_read_all(pbuf, tbuf, 4096, rctx) in
  let v_is = n_io > 0 ? eg_da_psi_val(tbuf, n_io, ksome, 11, lcfg, sc, pcfg) : (0 - 1) in
  let v_if = n_io > 0 ? eg_da_psi_val(tbuf, n_io, kfull, 11, lcfg, sc, pcfg) : (0 - 1) in
  let zjm = eg_da_join(pbuf, proc_root, rel_mem, sc) in
  let n_mem = eg_read_all(pbuf, tbuf, 4096, rctx) in
  let v_mf = n_mem > 0 ? eg_da_psi_val(tbuf, n_mem, kfull, 11, lcfg, sc, pcfg) : (0 - 1) in
  let zjl = eg_da_join(pbuf, proc_root, rel_load, sc) in
  let n_load = eg_read_all(pbuf, tbuf, 4096, rctx) in
  let v_l1 = n_load > 0 ? eg_da_parse_x100(tbuf, n_load, pcfg) : (0 - 1) in
  (v_cs < 0 || v_is < 0 || v_if < 0 || v_mf < 0 || v_l1 < 0) ? (
    let we = sys_write(2, "DISK_ADMISSION=BLOCK what=telemetry-read-fail why=missing-or-malformed-proc-metric fix=check-proc-pressure-and-loadavg\n", 119) in
    sys_exit(78 + ((zjc + zji + zjm + zjl + we) & 0))
  ) : (
  let n_on = eg_read_all(cpu_path, tbuf, 256, rctx) in
  let cpus = n_on > 0 ? eg_da_parse_cpus(tbuf, n_on, sc) : 1 in
  let hard_l = cpus * 300 in
  let lim_cs = eg_da_lim_cpu_some(pid) in
  let lim_is = eg_da_lim_io_some(pid) in
  let lim_if = eg_da_lim_io_full(pid) in
  let lim_mf = eg_da_lim_mem_full(pid) in
  let b_l = v_l1 > hard_l ? 1 : 0 in
  let b_cs = v_cs > lim_cs ? 1 : 0 in
  let b_is = v_is > lim_is ? 1 : 0 in
  let b_if = v_if > lim_if ? 1 : 0 in
  let b_mf = v_mf > lim_mf ? 1 : 0 in
  let blocked = (b_l + b_cs + b_is + b_if + b_mf) > 0 ? 1 : 0 in
  let fd = want_json == 1 ? 1 : (blocked == 0 ? 1 : 2) in
  let m0 = want_json == 1 ? sys_write(1, "{\"ok\":", 6) : (blocked == 0 ? sys_write(1, "DISK_ADMISSION=OK profile=", 26) : sys_write(2, "DISK_ADMISSION=BLOCK profile=", 29)) in
  let m1 = want_json == 1 ? (blocked == 0 ? sys_write(1, "true", 4) : sys_write(1, "false", 5)) : 0 in
  let p1 = eg_gfw_out_cstr(out, 2000, 0, prof_ptr, sc) in
  let zw_hdr = want_json == 1 ? (
    let w1 = sys_write(1, ",\"profile\":\"", 12) in
    let w2 = sys_write(1, out, p1) in
    let w3 = sys_write(1, "\",\"cpus\":", 9) in
    w1 + w2 + w3
  ) : (
    let w1 = sys_write(fd, out, p1) in
    let w2 = sys_write(fd, " cpus=", 6) in
    w1 + w2
  ) in
  let o1 = eg_gfw_out_i(out, 2000, 0, cpus, sc) in
  let w_c = sys_write(fd, out, o1) in
  let w_l1 = sys_write(fd, want_json == 1 ? ",\"load1_x100\":" : " load1_x100=", want_json == 1 ? 14 : 12) in
  let o2 = eg_gfw_out_i(out, 2000, 0, v_l1, sc) in
  let w_l1v = sys_write(fd, out, o2) in
  let w_hl = sys_write(fd, want_json == 1 ? ",\"hard_load_x100\":" : " hard_load_x100=", want_json == 1 ? 18 : 16) in
  let o3 = eg_gfw_out_i(out, 2000, 0, hard_l, sc) in
  let w_hlv = sys_write(fd, out, o3) in
  let w_cs = sys_write(fd, want_json == 1 ? ",\"cpu_some_x100\":" : " cpu_some_x100=", want_json == 1 ? 17 : 15) in
  let o4 = eg_gfw_out_i(out, 2000, 0, v_cs, sc) in
  let w_csv = sys_write(fd, out, o4) in
  let w_is = sys_write(fd, want_json == 1 ? ",\"io_some_x100\":" : " io_some_x100=", want_json == 1 ? 16 : 14) in
  let o5 = eg_gfw_out_i(out, 2000, 0, v_is, sc) in
  let w_isv = sys_write(fd, out, o5) in
  let w_if = sys_write(fd, want_json == 1 ? ",\"io_full_x100\":" : " io_full_x100=", want_json == 1 ? 16 : 14) in
  let o6 = eg_gfw_out_i(out, 2000, 0, v_if, sc) in
  let w_ifv = sys_write(fd, out, o6) in
  let w_mf = sys_write(fd, want_json == 1 ? ",\"mem_full_x100\":" : " mem_full_x100=", want_json == 1 ? 17 : 15) in
  let o7 = eg_gfw_out_i(out, 2000, 0, v_mf, sc) in
  let w_mfv = sys_write(fd, out, o7) in
  let w_end = want_json == 1 ? sys_write(1, "}\n", 2) : sys_write(fd, "\n", 1) in
  sys_exit((blocked == 0 ? 0 : 1) + ((m0 + m1 + zw_hdr + w_c + w_l1 + w_l1v + w_hl + w_hlv + w_cs + w_csv + w_is + w_isv + w_if + w_ifv + w_mf + w_mfv + w_end) & 0))
  ))));


// =============================================================================
// --git-maintenance-gc (project: gs-fleet-monitor / GS-FLEET-SBIN-ZERO-LIBC)
// Pure-GS zero-libc port of /opt/server-storage-gc/bin/git-maintenance-gc.py
// (68 L): non-blocking flock (rc=75), round-robin repo selection, in-process
// direct PSI admission, 3 git maintenance commands (empty envp), atomic state
// write (tmp + rename), audit JSONL & log append.
// =============================================================================
/// Write NUL-terminated literal '--git-maintenance-gc' into buffer p.
effect(mmap) fn eg_put_f_gmgc(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 103) + eg_sb(p, 3, 105) + eg_sb(p, 4, 116) + eg_sb(p, 5, 45) + eg_sb(p, 6, 109) + eg_sb(p, 7, 97) + eg_sb(p, 8, 105) + eg_sb(p, 9, 110) + eg_sb(p, 10, 116) + eg_sb(p, 11, 101) + eg_sb(p, 12, 110) + eg_sb(p, 13, 97) + eg_sb(p, 14, 110) + eg_sb(p, 15, 99) + eg_sb(p, 16, 101) + eg_sb(p, 17, 45) + eg_sb(p, 18, 103) + eg_sb(p, 19, 99) + eg_sb(p, 20, 0);

/// Write NUL-terminated literal '--dry-run' into buffer p.
effect(mmap) fn eg_put_gm_dry(p:int) -> int =
  eg_wr64(p, 0, 8462876649416043821) + eg_sb(p, 8, 110) + eg_sb(p, 9, 0);

/// Write NUL-terminated literal '--repo' into buffer p.
effect(mmap) fn eg_put_gm_repo(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 114) + eg_sb(p, 3, 101) + eg_sb(p, 4, 112) + eg_sb(p, 5, 111) + eg_sb(p, 6, 0);

/// Write NUL-terminated literal '--state-file' into buffer p.
effect(mmap) fn eg_put_gm_state(p:int) -> int =
  eg_wr64(p, 0, 3271148666268888365) + eg_sb(p, 8, 102) + eg_sb(p, 9, 105) + eg_sb(p, 10, 108) + eg_sb(p, 11, 101) + eg_sb(p, 12, 0);

/// Write NUL-terminated literal '--lock-file' into buffer p.
effect(mmap) fn eg_put_gm_lock(p:int) -> int =
  eg_wr64(p, 0, 7362659040635923757) + eg_sb(p, 8, 105) + eg_sb(p, 9, 108) + eg_sb(p, 10, 101) + eg_sb(p, 11, 0);

/// Write NUL-terminated literal '--log-file' into buffer p.
effect(mmap) fn eg_put_gm_log(p:int) -> int =
  eg_wr64(p, 0, 7594807743881162029) + eg_sb(p, 8, 108) + eg_sb(p, 9, 101) + eg_sb(p, 10, 0);

/// Write NUL-terminated literal '--audit-file' into buffer p.
effect(mmap) fn eg_put_gm_audit(p:int) -> int =
  eg_wr64(p, 0, 3275358709192142125) + eg_sb(p, 8, 102) + eg_sb(p, 9, 105) + eg_sb(p, 10, 108) + eg_sb(p, 11, 101) + eg_sb(p, 12, 0);

/// Write NUL-terminated literal '--git-bin' into buffer p.
effect(mmap) fn eg_put_gm_git(p:int) -> int =
  eg_wr64(p, 0, 7593681899707903277) + eg_sb(p, 8, 110) + eg_sb(p, 9, 0);

/// Write NUL-terminated literal '--proc-root' into buffer p.
effect(mmap) fn eg_put_gm_proc(p:int) -> int =
  eg_wr64(p, 0, 8227341424588238125) + eg_sb(p, 8, 111) + eg_sb(p, 9, 111) + eg_sb(p, 10, 116) + eg_sb(p, 11, 0);

/// Write NUL-terminated literal '--cpu-online' into buffer p.
effect(mmap) fn eg_put_gm_cpu(p:int) -> int =
  eg_wr64(p, 0, 7957629049006927149) + eg_sb(p, 8, 108) + eg_sb(p, 9, 105) + eg_sb(p, 10, 110) + eg_sb(p, 11, 101) + eg_sb(p, 12, 0);

/// Write NUL-terminated literal '--json' into buffer p.
effect(mmap) fn eg_put_gm_json(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 106) + eg_sb(p, 3, 115) + eg_sb(p, 4, 111) + eg_sb(p, 5, 110) + eg_sb(p, 6, 0);

/// Write NUL-terminated literal '/var/lib/server-storage-gc/git-maintenance-gc.json' into buffer p.
effect(mmap) fn eg_put_gm_def_state(p:int) -> int =
  eg_wr64(p, 0, 7091318039309809199) + eg_wr64(p, 8, 3274791438451569455) + eg_wr64(p, 16, 3271134372583928947) + eg_wr64(p, 24, 7867072120137671527) + eg_wr64(p, 32, 7953759798937151841) + eg_wr64(p, 40, 8316510666360710499) + eg_sb(p, 48, 111) + eg_sb(p, 49, 110) + eg_sb(p, 50, 0);

/// Write NUL-terminated literal '/var/lock/server-storage-gc-git-maintenance.lock' into buffer p.
effect(mmap) fn eg_put_gm_def_lock(p:int) -> int =
  eg_wr64(p, 0, 7165064483208001071) + eg_wr64(p, 8, 8243124926671957867) + eg_wr64(p, 16, 7306916064555987757) + eg_wr64(p, 24, 3275358720869230381) + eg_wr64(p, 32, 7020660419860193645) + eg_wr64(p, 40, 7738151095178191726) + eg_sb(p, 48, 0);

/// Write NUL-terminated literal '/var/log/ops/server-storage-gc/git-maintenance-gc.log' into buffer p.
effect(mmap) fn eg_put_gm_def_log(p:int) -> int =
  eg_wr64(p, 0, 7453294859359712815) + eg_wr64(p, 8, 8243121340608966447) + eg_wr64(p, 16, 8245937480771200374) + eg_wr64(p, 24, 7435270804606379873) + eg_wr64(p, 32, 8389759023002252393) + eg_wr64(p, 40, 7434710037586603621) + eg_sb(p, 48, 99) + eg_sb(p, 49, 46) + eg_sb(p, 50, 108) + eg_sb(p, 51, 111) + eg_sb(p, 52, 103) + eg_sb(p, 53, 0);

/// Write NUL-terminated literal '/var/log/ops/server-storage-gc/audit.jsonl' into buffer p.
effect(mmap) fn eg_put_gm_def_audit(p:int) -> int =
  eg_wr64(p, 0, 7453294859359712815) + eg_wr64(p, 8, 8243121340608966447) + eg_wr64(p, 16, 8245937480771200374) + eg_wr64(p, 24, 7002925240378812257) + eg_wr64(p, 32, 8030879308285830261) + eg_sb(p, 40, 110) + eg_sb(p, 41, 108) + eg_sb(p, 42, 0);

/// Write NUL-terminated literal '/usr/bin/git' into buffer p.
effect(mmap) fn eg_put_gm_def_git(p:int) -> int =
  eg_wr64(p, 0, 7955998172649846063) + eg_sb(p, 8, 47) + eg_sb(p, 9, 103) + eg_sb(p, 10, 105) + eg_sb(p, 11, 116) + eg_sb(p, 12, 0);

/// Write NUL-terminated literal '/proc' into buffer p.
effect(mmap) fn eg_put_gm_def_proc(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 112) + eg_sb(p, 2, 114) + eg_sb(p, 3, 111) + eg_sb(p, 4, 99) + eg_sb(p, 5, 0);

/// Write NUL-terminated literal '/sys/devices/system/cpu/online' into buffer p.
effect(mmap) fn eg_put_gm_def_cpu(p:int) -> int =
  eg_wr64(p, 0, 8531335224086852399) + eg_wr64(p, 8, 8320808434180383593) + eg_wr64(p, 16, 3419763063357531508) + eg_sb(p, 24, 111) + eg_sb(p, 25, 110) + eg_sb(p, 26, 108) + eg_sb(p, 27, 105) + eg_sb(p, 28, 110) + eg_sb(p, 29, 101) + eg_sb(p, 30, 0);

/// Write NUL-terminated literal '/srv/projects/green_chat' into buffer p.
effect(mmap) fn eg_put_gm_r0(p:int) -> int =
  eg_wr64(p, 0, 8030604434708001583) + eg_wr64(p, 8, 8243609815845397866) + eg_wr64(p, 16, 8386098757152695653) + eg_sb(p, 24, 0);

/// Write NUL-terminated literal '/srv/projects/vpn' into buffer p.
effect(mmap) fn eg_put_gm_r1(p:int) -> int =
  eg_wr64(p, 0, 8030604434708001583) + eg_wr64(p, 8, 8103716752420201834) + eg_sb(p, 16, 110) + eg_sb(p, 17, 0);

/// Write NUL-terminated literal '/srv/projects/slteshka-microservices' into buffer p.
effect(mmap) fn eg_put_gm_r2(p:int) -> int =
  eg_wr64(p, 0, 8030604434708001583) + eg_wr64(p, 8, 7814641951338358122) + eg_wr64(p, 16, 7867051238027912564) + eg_wr64(p, 24, 8534995790285923177) + eg_sb(p, 32, 105) + eg_sb(p, 33, 99) + eg_sb(p, 34, 101) + eg_sb(p, 35, 115) + eg_sb(p, 36, 0);

/// Write NUL-terminated literal '/srv/projects/slteshka-backend' into buffer p.
effect(mmap) fn eg_put_gm_r3(p:int) -> int =
  eg_wr64(p, 0, 8030604434708001583) + eg_wr64(p, 8, 7814641951338358122) + eg_wr64(p, 16, 7074417703610705268) + eg_sb(p, 24, 97) + eg_sb(p, 25, 99) + eg_sb(p, 26, 107) + eg_sb(p, 27, 101) + eg_sb(p, 28, 110) + eg_sb(p, 29, 100) + eg_sb(p, 30, 0);

/// Write NUL-terminated literal '/srv/projects/slteshka-frontend' into buffer p.
effect(mmap) fn eg_put_gm_r4(p:int) -> int =
  eg_wr64(p, 0, 8030604434708001583) + eg_wr64(p, 8, 7814641951338358122) + eg_wr64(p, 16, 7362648079762417012) + eg_wr64(p, 24, 28268879695212402);

/// Write NUL-terminated literal '/srv/projects/clone-manager' into buffer p.
effect(mmap) fn eg_put_gm_r5(p:int) -> int =
  eg_wr64(p, 0, 8030604434708001583) + eg_wr64(p, 8, 7810138351710987626) + eg_wr64(p, 16, 7020655990658133615) + eg_sb(p, 24, 103) + eg_sb(p, 25, 101) + eg_sb(p, 26, 114) + eg_sb(p, 27, 0);

/// Write NUL-terminated literal '/.git' into buffer p.
effect(mmap) fn eg_put_gm_s_gitdir(p:int) -> int =
  eg_sb(p, 0, 47) + eg_sb(p, 1, 46) + eg_sb(p, 2, 103) + eg_sb(p, 3, 105) + eg_sb(p, 4, 116) + eg_sb(p, 5, 0);

/// Write NUL-terminated literal '"last_repo":"' into buffer p.
effect(mmap) fn eg_put_gm_s_lastkey(p:int) -> int =
  eg_wr64(p, 0, 7310010098932345890) + eg_sb(p, 8, 112) + eg_sb(p, 9, 111) + eg_sb(p, 10, 34) + eg_sb(p, 11, 58) + eg_sb(p, 12, 34) + eg_sb(p, 13, 0);

/// Write NUL-terminated literal '.tmp' into buffer p.
effect(mmap) fn eg_put_gm_s_tmpsuf(p:int) -> int =
  eg_sb(p, 0, 46) + eg_sb(p, 1, 116) + eg_sb(p, 2, 109) + eg_sb(p, 3, 112) + eg_sb(p, 4, 0);

/// Write NUL-terminated literal '/pressure/cpu' into buffer p.
effect(mmap) fn eg_put_gm_s_pcpu(p:int) -> int =
  eg_wr64(p, 0, 8247625232059363375) + eg_sb(p, 8, 101) + eg_sb(p, 9, 47) + eg_sb(p, 10, 99) + eg_sb(p, 11, 112) + eg_sb(p, 12, 117) + eg_sb(p, 13, 0);

/// Write NUL-terminated literal '/pressure/io' into buffer p.
effect(mmap) fn eg_put_gm_s_pio(p:int) -> int =
  eg_wr64(p, 0, 8247625232059363375) + eg_sb(p, 8, 101) + eg_sb(p, 9, 47) + eg_sb(p, 10, 105) + eg_sb(p, 11, 111) + eg_sb(p, 12, 0);

/// Write NUL-terminated literal '/pressure/memory' into buffer p.
effect(mmap) fn eg_put_gm_s_pmem(p:int) -> int =
  eg_wr64(p, 0, 8247625232059363375) + eg_wr64(p, 8, 8751179541578067813) + eg_sb(p, 16, 0);

/// Write NUL-terminated literal 'some avg10=' into buffer p.
effect(mmap) fn eg_put_gm_s_some(p:int) -> int =
  eg_wr64(p, 0, 7455253024926953331) + eg_sb(p, 8, 49) + eg_sb(p, 9, 48) + eg_sb(p, 10, 61) + eg_sb(p, 11, 0);

/// Write NUL-terminated literal 'full avg10=' into buffer p.
effect(mmap) fn eg_put_gm_s_full(p:int) -> int =
  eg_wr64(p, 0, 7455253025044329830) + eg_sb(p, 8, 49) + eg_sb(p, 9, 48) + eg_sb(p, 10, 61) + eg_sb(p, 11, 0);

/// Write NUL-terminated literal '-C' into buffer p.
effect(mmap) fn eg_put_gm_a_C(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 67) + eg_sb(p, 2, 0);

/// Write NUL-terminated literal '-c' into buffer p.
effect(mmap) fn eg_put_gm_a_c(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 99) + eg_sb(p, 2, 0);

/// Write NUL-terminated literal 'worktree' into buffer p.
effect(mmap) fn eg_put_gm_a_wt(p:int) -> int =
  eg_wr64(p, 0, 7306371814822932343) + eg_sb(p, 8, 0);

/// Write NUL-terminated literal 'prune' into buffer p.
effect(mmap) fn eg_put_gm_a_prune(p:int) -> int =
  eg_sb(p, 0, 112) + eg_sb(p, 1, 114) + eg_sb(p, 2, 117) + eg_sb(p, 3, 110) + eg_sb(p, 4, 101) + eg_sb(p, 5, 0);

/// Write NUL-terminated literal '--expire=14.days.ago' into buffer p.
effect(mmap) fn eg_put_gm_a_exp14(p:int) -> int =
  eg_wr64(p, 0, 7310021076952886573) + eg_wr64(p, 8, 8320788869443498301) + eg_sb(p, 16, 46) + eg_sb(p, 17, 97) + eg_sb(p, 18, 103) + eg_sb(p, 19, 111) + eg_sb(p, 20, 0);

/// Write NUL-terminated literal 'reflog' into buffer p.
effect(mmap) fn eg_put_gm_a_rf(p:int) -> int =
  eg_sb(p, 0, 114) + eg_sb(p, 1, 101) + eg_sb(p, 2, 102) + eg_sb(p, 3, 108) + eg_sb(p, 4, 111) + eg_sb(p, 5, 103) + eg_sb(p, 6, 0);

/// Write NUL-terminated literal 'expire' into buffer p.
effect(mmap) fn eg_put_gm_a_expire(p:int) -> int =
  eg_sb(p, 0, 101) + eg_sb(p, 1, 120) + eg_sb(p, 2, 112) + eg_sb(p, 3, 105) + eg_sb(p, 4, 114) + eg_sb(p, 5, 101) + eg_sb(p, 6, 0);

/// Write NUL-terminated literal '--expire=30.days.ago' into buffer p.
effect(mmap) fn eg_put_gm_a_exp30(p:int) -> int =
  eg_wr64(p, 0, 7310021076952886573) + eg_wr64(p, 8, 8320788869443236669) + eg_sb(p, 16, 46) + eg_sb(p, 17, 97) + eg_sb(p, 18, 103) + eg_sb(p, 19, 111) + eg_sb(p, 20, 0);

/// Write NUL-terminated literal '--expire-unreachable=14.days.ago' into buffer p.
effect(mmap) fn eg_put_gm_a_expu14(p:int) -> int =
  eg_wr64(p, 0, 7310021076952886573) + eg_wr64(p, 8, 7521962890978293037) + eg_wr64(p, 16, 3329340164298007137) + eg_wr64(p, 24, 8027491712944922980) + eg_sb(p, 32, 0);

/// Write NUL-terminated literal '--all' into buffer p.
effect(mmap) fn eg_put_gm_a_all(p:int) -> int =
  eg_sb(p, 0, 45) + eg_sb(p, 1, 45) + eg_sb(p, 2, 97) + eg_sb(p, 3, 108) + eg_sb(p, 4, 108) + eg_sb(p, 5, 0);

/// Write NUL-terminated literal 'pack.threads=1' into buffer p.
effect(mmap) fn eg_put_gm_a_pt1(p:int) -> int =
  eg_wr64(p, 0, 8243966860620685680) + eg_sb(p, 8, 101) + eg_sb(p, 9, 97) + eg_sb(p, 10, 100) + eg_sb(p, 11, 115) + eg_sb(p, 12, 61) + eg_sb(p, 13, 49) + eg_sb(p, 14, 0);

/// Write NUL-terminated literal 'pack.windowMemory=128m' into buffer p.
effect(mmap) fn eg_put_gm_a_pwm(p:int) -> int =
  eg_wr64(p, 0, 7956021257980567920) + eg_wr64(p, 8, 8245929724597464932) + eg_sb(p, 16, 121) + eg_sb(p, 17, 61) + eg_sb(p, 18, 49) + eg_sb(p, 19, 50) + eg_sb(p, 20, 56) + eg_sb(p, 21, 109) + eg_sb(p, 22, 0);

/// Write NUL-terminated literal 'pack.deltaCacheSize=64m' into buffer p.
effect(mmap) fn eg_put_gm_a_pdc(p:int) -> int =
  eg_wr64(p, 0, 7810759279276941680) + eg_wr64(p, 8, 6009324053838651764) + eg_wr64(p, 16, 30738180024400489);

/// Write NUL-terminated literal 'gc' into buffer p.
effect(mmap) fn eg_put_gm_a_gc(p:int) -> int =
  eg_sb(p, 0, 103) + eg_sb(p, 1, 99) + eg_sb(p, 2, 0);

/// Write NUL-terminated literal '--prune=14.days.ago' into buffer p.
effect(mmap) fn eg_put_gm_a_gcp(p:int) -> int =
  eg_wr64(p, 0, 4424063659671563565) + eg_wr64(p, 8, 3347152407265948721) + eg_sb(p, 16, 97) + eg_sb(p, 17, 103) + eg_sb(p, 18, 111) + eg_sb(p, 19, 0);

/// Write raw bytes (len=22) into buffer p.
effect(mmap) fn eg_put_gm_j0(p:int) -> int =
  eg_wr64(p, 0, 7020378893159965307) + eg_wr64(p, 8, 7022364309584951842) + eg_sb(p, 16, 116) + eg_sb(p, 17, 117) + eg_sb(p, 18, 115) + eg_sb(p, 19, 34) + eg_sb(p, 20, 58) + eg_sb(p, 21, 34);

/// Write raw bytes (len=10) into buffer p.
effect(mmap) fn eg_put_gm_j1(p:int) -> int =
  eg_wr64(p, 0, 2481325500713282594) + eg_sb(p, 8, 58) + eg_sb(p, 9, 34);

/// Write raw bytes (len=15) into buffer p.
effect(mmap) fn eg_put_gm_j2(p:int) -> int =
  eg_wr64(p, 0, 6878249393164790818) + eg_sb(p, 8, 114) + eg_sb(p, 9, 101) + eg_sb(p, 10, 112) + eg_sb(p, 11, 111) + eg_sb(p, 12, 34) + eg_sb(p, 13, 58) + eg_sb(p, 14, 34);

/// Write raw bytes (len=3) into buffer p.
effect(mmap) fn eg_put_gm_j3(p:int) -> int =
  eg_sb(p, 0, 34) + eg_sb(p, 1, 125) + eg_sb(p, 2, 10);

/// Write raw bytes (len=2) into buffer p.
effect(mmap) fn eg_put_gm_st_ok(p:int) -> int =
  eg_sb(p, 0, 111) + eg_sb(p, 1, 107);

/// Write raw bytes (len=8) into buffer p.
effect(mmap) fn eg_put_gm_st_nr(p:int) -> int =
  eg_wr64(p, 0, 8317990617786183534);

/// Write raw bytes (len=17) into buffer p.
effect(mmap) fn eg_put_gm_st_dp(p:int) -> int =
  eg_wr64(p, 0, 7234314212093617508) + eg_wr64(p, 8, 8247625232059363373) + eg_sb(p, 16, 101);

/// Write raw bytes (len=7) into buffer p.
effect(mmap) fn eg_put_gm_st_dr(p:int) -> int =
  eg_sb(p, 0, 100) + eg_sb(p, 1, 114) + eg_sb(p, 2, 121) + eg_sb(p, 3, 45) + eg_sb(p, 4, 114) + eg_sb(p, 5, 117) + eg_sb(p, 6, 110);

/// Write raw bytes (len=21) into buffer p.
effect(mmap) fn eg_put_gm_st_wp(p:int) -> int =
  eg_wr64(p, 0, 7306371814822932343) + eg_wr64(p, 8, 7362652490911871021) + eg_sb(p, 16, 97) + eg_sb(p, 17, 105) + eg_sb(p, 18, 108) + eg_sb(p, 19, 101) + eg_sb(p, 20, 100);

/// Write raw bytes (len=20) into buffer p.
effect(mmap) fn eg_put_gm_st_re(p:int) -> int =
  eg_wr64(p, 0, 7290597100040381810) + eg_wr64(p, 8, 7018346983037956216) + eg_sb(p, 16, 105) + eg_sb(p, 17, 108) + eg_sb(p, 18, 101) + eg_sb(p, 19, 100);

/// Write raw bytes (len=13) into buffer p.
effect(mmap) fn eg_put_gm_st_gc(p:int) -> int =
  eg_wr64(p, 0, 7362650260616014183) + eg_sb(p, 8, 97) + eg_sb(p, 9, 105) + eg_sb(p, 10, 108) + eg_sb(p, 11, 101) + eg_sb(p, 12, 100);

/// Compare two NUL-terminated strings lexicographically (up to 256 bytes).
/// Lexicographic strcmp step for NUL-terminated C strings (acc: 0=eq, 1=gt, 2=lt, 3=done-eq).
effect(mmap) fn eg_gm_cstr_cmp_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? acc : (
    let a = eg_rd64(cfg, 0) in
    let b = eg_rd64(cfg, 8) in
    let ca = eg_ub(a, i) in
    let cb = eg_ub(b, i) in
    ca < cb ? 2 : (ca > cb ? 1 : (ca == 0 ? 3 : 0)));

effect(mmap) fn eg_gm_cstr_cmp(a:int, b:int, st:int, cfg:int) -> int =
  let z0 = eg_wr64(cfg, 0, a) + eg_wr64(cfg, 8, b) in
  let r = iterate(eg_gm_cstr_cmp_step, 256, 0, cfg) in
  (r == 1 ? 1 : (r == 2 ? (0 - 1) : 0)) + ((st + z0) & 0);

/// Exact 13-byte match helper for '"last_repo":"' key (zero recursion, two u64 loads).
effect(mmap) fn eg_gm_match_rec(a:int, b:int, i:int, n:int) -> int =
  (eg_rd64(a, 0) == eg_rd64(b, 0) && eg_rd64(a, 5) == eg_rd64(b, 5)) ? 1 + ((i + n) & 0) : 0 + ((i + n) & 0);

/// Scan buf[0..blen) for '"last_repo":"' and copy value up to '"' into out. Returns length (0 if missing).
effect(mmap) fn eg_gm_extract_last_step(st:int, i:int, cfg:int) -> int =
  eg_rd64(st, 0) != 0 ? st : (
    let buf = eg_rd64(cfg, 0) in
    let blen = eg_rd64(cfg, 8) in
    let key = eg_rd64(cfg, 16) in
    let mcfg = eg_rd64(cfg, 24) in
    i + 14 >= blen ? st : (
      let ok = eg_gm_match_rec(buf + i, key, 0, 13) in
      ok == 1 ? (let z = eg_wr64(st, 0, 1) + eg_wr64(st, 8, i + 13) in st + ((mcfg + z) & 0)) : st + (mcfg & 0)));

/// Copy value bytes up to '"' or NUL into out.
effect(mmap) fn eg_gm_copy_val_step(st:int, i:int, cfg:int) -> int =
  eg_rd64(st, 0) != 0 ? st : (
    let src = eg_rd64(cfg, 0) in
    let dst = eg_rd64(cfg, 8) in
    let lim = eg_rd64(cfg, 16) in
    i >= lim ? (let z = eg_wr64(st, 0, 1) + eg_sb(dst, i, 0) + eg_wr64(st, 8, i) in st + (z & 0)) : (
      let c = eg_ub(src, i) in
      (c == 34 || c == 0 || c == 10) ? (let z = eg_wr64(st, 0, 1) + eg_sb(dst, i, 0) + eg_wr64(st, 8, i) in st + (z & 0)) : (
        let z = eg_sb(dst, i, c) in st + (z & 0))));

/// Extract last_repo from state JSON buffer into out (max 240 B).
effect(mmap) fn eg_gm_extract_last(buf:int, blen:int, key:int, out:int, st:int, cfg:int, mcfg:int) -> int =
  let z0 = eg_sb(out, 0, 0) + eg_wr64(st, 0, 0) + eg_wr64(st, 8, 0) +
           eg_wr64(cfg, 0, buf) + eg_wr64(cfg, 8, blen) + eg_wr64(cfg, 16, key) + eg_wr64(cfg, 24, mcfg) in
  let z1 = iterate(eg_gm_extract_last_step, 512, st, cfg) in
  eg_rd64(st, 0) == 0 ? 0 + ((z0 + z1) & 0) : (
    let pos = eg_rd64(st, 8) in
    let z2 = eg_wr64(st, 0, 0) + eg_wr64(st, 8, 0) +
             eg_wr64(cfg, 0, buf + pos) + eg_wr64(cfg, 8, out) + eg_wr64(cfg, 16, blen - pos) in
    let z3 = iterate(eg_gm_copy_val_step, 240, st, cfg) in
    eg_rd64(st, 8) + ((z0 + z1 + z2 + z3) & 0));

/// Check whether <repo>/.git exists (openat directory O_RDONLY|O_DIRECTORY=65536).
effect(mmap, fs_ro, openat, close) fn eg_gm_has_git(repo:int, sgit:int, jbuf:int, sc:int) -> int =
  let z = eg_da_join(jbuf, repo, sgit, sc) in
  let fd = sys_openat(0 - 100, jbuf, 131072, 0) in
  fd < 0 ? 0 + (z & 0) : (let zc = sys_close(fd) in 1 + ((z + zc) & 0));

/// Read up to 4096 bytes of file into buf, NUL-terminate. Returns bytes read or -1 on open failure.
effect(mmap, fs_ro, openat, read, close) fn eg_gm_read_small(path:int, buf:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 - 1 : (
    let n = sys_read(fd, buf, 4095) in
    let zc = sys_close(fd) in
    let cl = n < 0 ? 0 : n in
    let zn = eg_sb(buf, cl, 0) in
    cl + ((zc + zn) & 0));

/// Write exact buf[0..blen) to path atomically via path+".tmp" + rename (mode 0600=384).
effect(mmap, fs_rw, openat, write, close, rename) fn eg_gm_atomic_write(path:int, buf:int, blen:int, tmpbuf:int, tmpsuf:int, sc:int) -> int =
  let zj = eg_da_join(tmpbuf, path, tmpsuf, sc) in
  let fd = sys_openat(0 - 100, tmpbuf, 131649, 384) in
  fd < 0 ? 0 - 1 + (zj & 0) : (
    let w = sys_write(fd, buf, blen) in
    let zc = sys_close(fd) in
    w != blen ? 0 - 2 + ((zj + zc) & 0) : (
      let rr = sys_rename(tmpbuf, path) in
      rr == 0 ? 0 + ((zj + zc) & 0) : 0 - 3 + ((zj + zc) & 0)));

/// Append exact buf[0..blen) to path (O_WRONLY|O_CREAT|O_APPEND=1089, mode 0600=384).
effect(mmap, fs_rw, openat, write, close) fn eg_gm_append(path:int, buf:int, blen:int) -> int =
  let fd = sys_openat(0 - 100, path, 132161, 384) in
  fd < 0 ? 0 - 1 : (
    let w = sys_write(fd, buf, blen) in
    let zc = sys_close(fd) in
    w == blen ? 0 + (zc & 0) : 0 - 2 + (zc & 0));

/// Fork + execve(path, argv, empty_envp) + wait4; returns exit code (0..255) or 127 on exec fail.
effect(mmap, proc, exit_group) fn eg_gm_run_cmd(path:int, argv:int, envp:int, wstat:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? 127 : (
    pid == 0 ? (
      let rc = sys_execve(path, argv, envp) in
      sys_exit(127 + (rc & 0))
    ) : (
      let wr = sys_wait4(pid, wstat, 0, 0) in
      wr < 0 ? 127 : (
        let st = eg_rd64(wstat, 0) & 65535 in
        (st & 127) != 0 ? 128 + (st & 127) : ((st >> 8) & 255))));

/// Build single-line JSON string into out. Returns byte length.
effect(mmap) fn eg_gm_build_json(out:int, st:int, slen:int, rp:int, lr:int, sc:int) -> int =
  let p0 = eg_put_gm_j0(out) in
  let z1 = eg_copy_bytes(out + 22, st, slen, sc) in
  let o1 = 22 + slen in
  let z2 = eg_put_gm_j1(out + o1) in
  let o2 = o1 + 10 in
  let rlen = eg_cstr_len(rp, 240) in
  let z3 = eg_copy_bytes(out + o2, rp, rlen, sc) in
  let o3 = o2 + rlen in
  let z4 = eg_put_gm_j2(out + o3) in
  let o4 = o3 + 15 in
  let lren = eg_cstr_len(lr, 240) in
  let z5 = eg_copy_bytes(out + o4, lr, lren, sc) in
  let o5 = o4 + lren in
  let z6 = eg_put_gm_j3(out + o5) in
  o5 + 3 + ((p0 + z1 + z2 + z3 + z4 + z5 + z6) & 0);

/// Parse CLI args for --git-maintenance-gc (strict NUL-terminated match, fail-closed rc=2 / rc=78).
effect(mmap, write, exit_group) fn eg_gm_arg_step(acc:int, i:int, ctx:int) -> int =
  let argc = eg_rd64(ctx, 0) in
  let idx = i + 2 in
  idx >= argc ? acc : (
    eg_rd64(ctx, 8) == 1 ? (let z = eg_wr64(ctx, 8, 0) in acc + (z & 0)) : (
      let ap = cli_argv_ptr(idx) in
      let sc = eg_rd64(ctx, 16) in
      let fl = eg_rd64(ctx, 24) in
      let is_dry = eg_cstr_eq(ap, fl, 32, sc) in
      let is_repo = eg_cstr_eq(ap, fl + 32, 32, sc) in
      let is_st = eg_cstr_eq(ap, fl + 64, 32, sc) in
      let is_lk = eg_cstr_eq(ap, fl + 96, 32, sc) in
      let is_lg = eg_cstr_eq(ap, fl + 128, 32, sc) in
      let is_au = eg_cstr_eq(ap, fl + 160, 32, sc) in
      let is_gt = eg_cstr_eq(ap, fl + 192, 32, sc) in
      let is_pr = eg_cstr_eq(ap, fl + 224, 32, sc) in
      let is_cp = eg_cstr_eq(ap, fl + 256, 32, sc) in
      let is_js = eg_cstr_eq(ap, fl + 288, 32, sc) in
      is_dry == 1 ? (let z = eg_wr64(ctx, 32, 1) in acc + (z & 0)) :
      is_js == 1 ? (let z = eg_wr64(ctx, 40, 1) in acc + (z & 0)) :
      (is_repo == 1 || is_st == 1 || is_lk == 1 || is_lg == 1 || is_au == 1 || is_gt == 1 || is_pr == 1 || is_cp == 1) ? (
        idx + 1 >= argc ? (
          let we = sys_write(2, "GS_ENTRYPOINT_GUARD=ERR what=missing_arg why=flag_requires_value fix=supply_flag_value\n", 87) in
          sys_exit(2 + (we & 0))
        ) : (
          let vp = cli_argv_ptr(idx + 1) in
          eg_da_bad_path(vp, sc) == 1 ? (
            let we = sys_write(2, "GS_ENTRYPOINT_GUARD=ERR what=bad_path why=traversal_or_empty fix=use_clean_abs_path\n", 84) in
            sys_exit(78 + (we & 0))
          ) : (
            let slot = is_repo == 1 ? 48 : is_st == 1 ? 56 : is_lk == 1 ? 64 : is_lg == 1 ? 72 : is_au == 1 ? 80 : is_gt == 1 ? 88 : is_pr == 1 ? 96 : 104 in
            let z = eg_wr64(ctx, slot, vp) + eg_wr64(ctx, 8, 1) in
            acc + (z & 0)))
      ) : (
        let we = sys_write(2, "GS_ENTRYPOINT_GUARD=ERR what=invalid_args why=unknown_gmgc_flag fix=check_help\n", 79) in
        sys_exit(2 + (we & 0)))));

/// Check direct-profile PSI admission in-process (cpu_some<=50, io_some<=25, io_full<=5, mem_full<=2).
/// Returns 1 if admitted, 0 if blocked by pressure, -1 if telemetry missing/unreadable.
effect(mmap, fs_ro, openat, read, close) fn eg_gm_check_admit(proc_p:int, sbuf:int, rbuf:int, sc:int, lcfg:int, pcfg:int, jbuf:int) -> int =
  let z1 = eg_da_join(jbuf, proc_p, sbuf + 0, sc) in
  let n1 = eg_gm_read_small(jbuf, rbuf) in
  n1 < 0 ? 0 - 1 + (z1 & 0) : (
    let cs = eg_da_psi_val(rbuf, n1, sbuf + 96, 11, lcfg, sc, pcfg) in
    let z2 = eg_da_join(jbuf, proc_p, sbuf + 32, sc) in
    let n2 = eg_gm_read_small(jbuf, rbuf) in
    n2 < 0 ? 0 - 1 + ((z1 + z2) & 0) : (
      let ios = eg_da_psi_val(rbuf, n2, sbuf + 96, 11, lcfg, sc, pcfg) in
      let iof = eg_da_psi_val(rbuf, n2, sbuf + 128, 11, lcfg, sc, pcfg) in
      let z3 = eg_da_join(jbuf, proc_p, sbuf + 64, sc) in
      let n3 = eg_gm_read_small(jbuf, rbuf) in
      n3 < 0 ? 0 - 1 + ((z1 + z2 + z3) & 0) : (
        let mf = eg_da_psi_val(rbuf, n3, sbuf + 128, 11, lcfg, sc, pcfg) in
        (cs < 0 || ios < 0 || iof < 0 || mf < 0) ? 0 - 1 + ((z1 + z2 + z3) & 0) : (
          (cs <= 5000 && ios <= 2500 && iof <= 500 && mf <= 200) ? 1 : 0))));

/// Round-robin candidate selector over up to 6 repos.
effect(mmap, fs_ro, openat, close) fn eg_gm_pick_step(st:int, i:int, cfg:int) -> int =
  let rptr = eg_rd64(cfg, 0) + (i * 64) in
  let last = eg_rd64(cfg, 8) in
  let sgit = eg_rd64(cfg, 16) in
  let jbuf = eg_rd64(cfg, 24) in
  let sc = eg_rd64(cfg, 32) in
  let cst = eg_rd64(cfg, 40) in
  let ccfg = eg_rd64(cfg, 48) in
  let nrepos = eg_rd64(cfg, 56) in
  i >= nrepos ? st : (
    eg_gm_has_git(rptr, sgit, jbuf, sc) == 0 ? st : (
      let zf = eg_rd64(st, 0) == 0 ? (eg_wr64(st, 0, 1) + eg_wr64(st, 8, rptr)) : 0 in
      let cmp = eg_gm_cstr_cmp(rptr, last, cst, ccfg) in
      (eg_rd64(st, 16) == 0 && cmp > 0) ? (let z = eg_wr64(st, 16, 1) + eg_wr64(st, 24, rptr) in st + ((zf + z) & 0)) : st + (zf & 0)));

/// Initialize --git-maintenance-gc flags, defaults, PSI needles, and parse CLI args.
effect(mmap, write, exit_group) fn eg_gm_setup_ctx(mem:int, argc:int) -> int =
  let sc = mem + 80 in
  let ctx = mem + 410000 in
  let fl = mem + 410256 in
  let defs = mem + 410640 in
  let sbuf = mem + 411648 in
  let zf = eg_put_gm_dry(fl) + eg_put_gm_repo(fl + 32) + eg_put_gm_state(fl + 64) +
           eg_put_gm_lock(fl + 96) + eg_put_gm_log(fl + 128) + eg_put_gm_audit(fl + 160) +
           eg_put_gm_git(fl + 192) + eg_put_gm_proc(fl + 224) + eg_put_gm_cpu(fl + 256) +
           eg_put_gm_json(fl + 288) in
  let zd = eg_put_gm_def_state(defs) + eg_put_gm_def_lock(defs + 64) +
           eg_put_gm_def_log(defs + 128) + eg_put_gm_def_audit(defs + 192) +
           eg_put_gm_def_git(defs + 256) + eg_put_gm_def_proc(defs + 320) +
           eg_put_gm_def_cpu(defs + 384) + eg_put_gm_s_gitdir(defs + 448) +
           eg_put_gm_s_lastkey(defs + 480) + eg_put_gm_s_tmpsuf(defs + 512) in
  let zs = eg_put_gm_s_pcpu(sbuf) + eg_put_gm_s_pio(sbuf + 32) + eg_put_gm_s_pmem(sbuf + 64) +
           eg_put_gm_s_some(sbuf + 96) + eg_put_gm_s_full(sbuf + 128) in
  let zc0 = eg_wr64(ctx, 0, argc) + eg_wr64(ctx, 8, 0) + eg_wr64(ctx, 16, sc) + eg_wr64(ctx, 24, fl) +
            eg_wr64(ctx, 32, 0) + eg_wr64(ctx, 40, 0) + eg_wr64(ctx, 48, 0) +
            eg_wr64(ctx, 56, defs) + eg_wr64(ctx, 64, defs + 64) + eg_wr64(ctx, 72, defs + 128) +
            eg_wr64(ctx, 80, defs + 192) + eg_wr64(ctx, 88, defs + 256) +
            eg_wr64(ctx, 96, defs + 320) + eg_wr64(ctx, 104, defs + 384) in
  let zpa = iterate(eg_gm_arg_step, 64, 0, ctx) in
  (zf + zd + zs + zc0 + zpa) & 0;

/// Execute git worktree prune, reflog expire, and gc for the selected repo.
effect(mmap, fs_rw, fs_ro, openat, read, write, close, rename, proc, exit_group) fn eg_gm_run_all(mem:int, picked:int, last:int, state_p:int, log_p:int, audit_p:int, git_p:int, lfd:int, sc:int) -> int =
  let defs = mem + 410640 in
  let out = mem + 417024 in
  let tmpbuf = mem + 417664 in
  let argv = mem + 418200 in
  let envp = mem + 418400 in
  let wstat = mem + 418432 in
  let args = mem + 418500 in
  let stbuf = mem + 419400 in
  // Build git arg strings & empty envp
  let za = eg_put_gm_a_C(args) + eg_put_gm_a_c(args + 16) + eg_put_gm_a_wt(args + 32) +
           eg_put_gm_a_prune(args + 64) + eg_put_gm_a_exp14(args + 96) +
           eg_put_gm_a_rf(args + 128) + eg_put_gm_a_expire(args + 160) +
           eg_put_gm_a_exp30(args + 192) + eg_put_gm_a_expu14(args + 224) +
           eg_put_gm_a_all(args + 272) + eg_put_gm_a_pt1(args + 304) +
           eg_put_gm_a_pwm(args + 336) + eg_put_gm_a_pdc(args + 368) +
           eg_put_gm_a_gc(args + 400) + eg_put_gm_a_gcp(args + 432) + eg_wr64(envp, 0, 0) in
  // Cmd 1: git -C <repo> worktree prune --expire=14.days.ago
  let z1 = eg_wr64(argv, 0, git_p) + eg_wr64(argv, 8, args) + eg_wr64(argv, 16, picked) +
           eg_wr64(argv, 24, args + 32) + eg_wr64(argv, 32, args + 64) +
           eg_wr64(argv, 40, args + 96) + eg_wr64(argv, 48, 0) in
  let rc1 = eg_gm_run_cmd(git_p, argv, envp, wstat) in
  rc1 != 0 ? (
    let zs0 = eg_put_gm_st_wp(stbuf) in
    let jlen = eg_gm_build_json(out, stbuf, 21, picked, last, sc) in
    let zw1 = sys_write(1, out, jlen) in
    let zws = eg_gm_atomic_write(state_p, out, jlen, tmpbuf, defs + 512, sc) in
    let zwl = eg_gm_append(log_p, out, jlen) in
    let zwa = eg_gm_append(audit_p, out, jlen) in
    let zcl = sys_close(lfd) in
    sys_exit(1 + ((za + z1 + zs0 + zw1 + zws + zwl + zwa + zcl) & 0))
  ) : (
  // Cmd 2: git -C <repo> reflog expire --expire=30.days.ago --expire-unreachable=14.days.ago --all
  let z2 = eg_wr64(argv, 0, git_p) + eg_wr64(argv, 8, args) + eg_wr64(argv, 16, picked) +
           eg_wr64(argv, 24, args + 128) + eg_wr64(argv, 32, args + 160) +
           eg_wr64(argv, 40, args + 192) + eg_wr64(argv, 48, args + 224) +
           eg_wr64(argv, 56, args + 272) + eg_wr64(argv, 64, 0) in
  let rc2 = eg_gm_run_cmd(git_p, argv, envp, wstat) in
  rc2 != 0 ? (
    let zs0 = eg_put_gm_st_re(stbuf) in
    let jlen = eg_gm_build_json(out, stbuf, 20, picked, last, sc) in
    let zw1 = sys_write(1, out, jlen) in
    let zws = eg_gm_atomic_write(state_p, out, jlen, tmpbuf, defs + 512, sc) in
    let zwl = eg_gm_append(log_p, out, jlen) in
    let zwa = eg_gm_append(audit_p, out, jlen) in
    let zcl = sys_close(lfd) in
    sys_exit(1 + ((z2 + zs0 + zw1 + zws + zwl + zwa + zcl) & 0))
  ) : (
  // Cmd 3: git -c pack.threads=1 -c pack.windowMemory=128m -c pack.deltaCacheSize=64m -C <repo> gc --prune=14.days.ago
  let z3 = eg_wr64(argv, 0, git_p) + eg_wr64(argv, 8, args + 16) + eg_wr64(argv, 16, args + 304) +
           eg_wr64(argv, 24, args + 16) + eg_wr64(argv, 32, args + 336) +
           eg_wr64(argv, 40, args + 16) + eg_wr64(argv, 48, args + 368) +
           eg_wr64(argv, 56, args) + eg_wr64(argv, 64, picked) +
           eg_wr64(argv, 72, args + 400) + eg_wr64(argv, 80, args + 432) + eg_wr64(argv, 88, 0) in
  let rc3 = eg_gm_run_cmd(git_p, argv, envp, wstat) in
  rc3 != 0 ? (
    let zs0 = eg_put_gm_st_gc(stbuf) in
    let jlen = eg_gm_build_json(out, stbuf, 13, picked, last, sc) in
    let zw1 = sys_write(1, out, jlen) in
    let zws = eg_gm_atomic_write(state_p, out, jlen, tmpbuf, defs + 512, sc) in
    let zwl = eg_gm_append(log_p, out, jlen) in
    let zwa = eg_gm_append(audit_p, out, jlen) in
    let zcl = sys_close(lfd) in
    sys_exit(1 + ((z3 + zs0 + zw1 + zws + zwl + zwa + zcl) & 0))
  ) : (
  let zs0 = eg_put_gm_st_ok(stbuf) in
  let jlen = eg_gm_build_json(out, stbuf, 2, picked, picked, sc) in
  let zw1 = sys_write(1, out, jlen) in
  let zws = eg_gm_atomic_write(state_p, out, jlen, tmpbuf, defs + 512, sc) in
  let zwl = eg_gm_append(log_p, out, jlen) in
  let zwa = eg_gm_append(audit_p, out, jlen) in
  let zcl = sys_close(lfd) in
  sys_exit(0 + ((zs0 + zw1 + zws + zwl + zwa + zcl) & 0)))));

/// Entry point for --git-maintenance-gc (project: gs-fleet-monitor / GS-FLEET-SBIN-ZERO-LIBC).
effect(mmap, fs_rw, fs_ro, openat, read, write, close, rename, proc, exit_group) fn eg_git_maintenance_gc(mem:int) -> int =
  let argc = cli_argc() in
  let sc = mem + 80 in
  let lcfg = mem + 128 in
  let ctx = mem + 410000 in
  let fl = mem + 410256 in
  let defs = mem + 410640 in
  let repos = mem + 411200 in
  let sbuf = mem + 411648 in
  let rbuf = mem + 412000 in
  let jbuf = mem + 416128 in
  let last = mem + 416640 in
  let out = mem + 417024 in
  let tmpbuf = mem + 417664 in
  let argv = mem + 418200 in
  let envp = mem + 418400 in
  let wstat = mem + 418432 in
  let args = mem + 418500 in
  let pcfg = mem + 419200 in
  let pstat = mem + 419328 in
  let stbuf = mem + 419400 in
  let zf = eg_gm_setup_ctx(mem, argc) in
  let zd = 0 in let zs = 0 in let zc0 = 0 in let zpa = 0 in
  let is_dry = eg_rd64(ctx, 32) in
  let ov_repo = eg_rd64(ctx, 48) in
  let state_p = eg_rd64(ctx, 56) in
  let lock_p = eg_rd64(ctx, 64) in
  let log_p = eg_rd64(ctx, 72) in
  let audit_p = eg_rd64(ctx, 80) in
  let git_p = eg_rd64(ctx, 88) in
  let proc_p = eg_rd64(ctx, 96) in
  // Acquire non-blocking flock (LOCK_EX|LOCK_NB = 6)
  let lfd = sys_openat(0 - 100, lock_p, 131137, 384) in
  lfd < 0 ? (
    let we = sys_write(2, "GS_ENTRYPOINT_GUARD=ERR what=lock_open why=cannot_open_lock_file fix=check_lock_dir\n", 84) in
    sys_exit(78 + ((we + zf + zd + zs + zc0 + zpa) & 0))
  ) : (
  let flk = sys_flock(lfd, 6) in
  flk != 0 ? (
    let zcl = sys_close(lfd) in
    let we = sys_write(2, "GS_ENTRYPOINT_GUARD=ERR what=lock_busy why=another_gmgc_running fix=retry_later\n", 80) in
    sys_exit(75 + ((zcl + we) & 0))
  ) : (
  // Populate repos (1 override repo or 6 canonical repos)
  let nrepos = ov_repo != 0 ? (
    let zr = eg_copy_bytes(repos, ov_repo, eg_cstr_len(ov_repo, 63) + 1, sc) in
    1 + (zr & 0)
  ) : (
    let zr = eg_put_gm_r0(repos) + eg_put_gm_r1(repos + 64) + eg_put_gm_r2(repos + 128) +
             eg_put_gm_r3(repos + 192) + eg_put_gm_r4(repos + 256) + eg_put_gm_r5(repos + 320) in
    6 + (zr & 0)
  ) in
  // Read previous last_repo from state file
  let sn = eg_gm_read_small(state_p, rbuf) in
  let zln = sn > 0 ? eg_gm_extract_last(rbuf, sn, defs + 480, last, pstat, pcfg, envp) : eg_sb(last, 0, 0) in
  // Select round-robin candidate
  let zpc = eg_wr64(pstat, 0, 0) + eg_wr64(pstat, 8, 0) + eg_wr64(pstat, 16, 0) + eg_wr64(pstat, 24, 0) +
            eg_wr64(pcfg, 0, repos) + eg_wr64(pcfg, 8, last) + eg_wr64(pcfg, 16, defs + 448) +
            eg_wr64(pcfg, 24, jbuf) + eg_wr64(pcfg, 32, sc) + eg_wr64(pcfg, 40, mem + 419500) +
            eg_wr64(pcfg, 48, mem + 419532) + eg_wr64(pcfg, 56, nrepos) in
  let zpk = iterate(eg_gm_pick_step, 6, pstat, pcfg) in
  let picked = eg_rd64(pstat, 16) == 1 ? eg_rd64(pstat, 24) : (eg_rd64(pstat, 0) == 1 ? eg_rd64(pstat, 8) : 0) in
  picked == 0 ? (
    let zs0 = eg_put_gm_st_nr(stbuf) in
    let jlen = eg_gm_build_json(out, stbuf, 8, defs + 512 + 4, last, sc) in
    let zw1 = sys_write(1, out, jlen) in
    let zws = eg_gm_atomic_write(state_p, out, jlen, tmpbuf, defs + 512, sc) in
    let zcl = sys_close(lfd) in
    sys_exit(0 + ((zln + zpc + zpk + zs0 + zw1 + zws + zcl) & 0))
  ) : (
  // In-process direct PSI admission check
  let adm = eg_gm_check_admit(proc_p, sbuf, rbuf, sc, lcfg, pcfg, jbuf) in
  adm < 0 ? (
    let zcl = sys_close(lfd) in
    let we = sys_write(2, "GS_ENTRYPOINT_GUARD=ERR what=psi_missing why=cannot_read_pressure fix=check_proc_root\n", 86) in
    sys_exit(78 + ((zcl + we) & 0))
  ) : (
  adm == 0 ? (
    let zs0 = eg_put_gm_st_dp(stbuf) in
    let jlen = eg_gm_build_json(out, stbuf, 17, picked, last, sc) in
    let zw1 = sys_write(1, out, jlen) in
    let zws = eg_gm_atomic_write(state_p, out, jlen, tmpbuf, defs + 512, sc) in
    let zwl = eg_gm_append(log_p, out, jlen) in
    let zwa = eg_gm_append(audit_p, out, jlen) in
    let zcl = sys_close(lfd) in
    sys_exit(0 + ((zs0 + zw1 + zws + zwl + zwa + zcl) & 0))
  ) : (
  is_dry == 1 ? (
    let zs0 = eg_put_gm_st_dr(stbuf) in
    let jlen = eg_gm_build_json(out, stbuf, 7, picked, last, sc) in
    let zw1 = sys_write(1, out, jlen) in
    let zcl = sys_close(lfd) in
    sys_exit(0 + ((zs0 + zw1 + zcl) & 0))
  ) : (
  eg_gm_run_all(mem, picked, last, state_p, log_p, audit_p, git_p, lfd, sc)))))));

effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, clock_gettime, lstat, rename, proc, exit_group) fn main() -> int =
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
  let is_help = (argc == 2 && (eg_cstr_eq(cli_argv_ptr(1), hlit, 32, sc) == 1 || eg_cstr_eq(cli_argv_ptr(1), shlit, 32, sc) == 1)) ? 1 : 0 in
  is_help == 1 ? (
    let wh = sys_write(1, "Usage: gs_entrypoint_guard [--selftest|--verify-status|--sweep|--sweep-init|--check-protected <path>|--scan-elf <elf_or_dir> <target>|--auto-destructive-gate|--direct-reclaim-priority|--offsite-needed|--backup-proof-repair|--audit-sink|--gc-freezer-watchdog|--state-orphan-gc|--disk-admission|--git-maintenance-gc|--help]\n", 322) in
    sys_exit(wh == 322 ? 0 : 1 + ((z + zhl) & 0))
  ) : (
  let adglit = mem + 1344 in
  let drplit = mem + 1384 in
  let zad = eg_put_f_adg(adglit) + eg_put_f_drp(drplit) in
  let is_adg = argc >= 2 ? eg_cstr_eq(cli_argv_ptr(1), adglit, 32, sc) : 0 in
  is_adg == 1 ? eg_auto_destructive_gate(mem) + (zad & 0) : (
  let is_drp = argc >= 2 ? eg_cstr_eq(cli_argv_ptr(1), drplit, 32, sc) : 0 in
  is_drp == 1 ? eg_direct_reclaim_priority(mem) + (zad & 0) : (
  let onlit = mem + 1424 in
  let zon = eg_put_f_on(onlit) in
  let is_on = argc >= 2 ? eg_cstr_eq(cli_argv_ptr(1), onlit, 32, sc) : 0 in
  is_on == 1 ? eg_offsite_needed(mem) + ((zad + zon) & 0) : (
  let bprlit = mem + 1464 in
  let zbpr = eg_put_f_bpr(bprlit) in
  let is_bpr = argc >= 2 ? eg_cstr_eq(cli_argv_ptr(1), bprlit, 32, sc) : 0 in
  is_bpr == 1 ? eg_backup_proof_repair(mem) + ((zad + zon + zbpr) & 0) : (
  let aslit = mem + 1504 in
  let zas = eg_put_f_as(aslit) in
  let is_as = argc >= 2 ? eg_cstr_eq(cli_argv_ptr(1), aslit, 32, sc) : 0 in
  is_as == 1 ? eg_audit_sink(mem) + ((zad + zon + zbpr + zas) & 0) : (
  let gfwlit = mem + 1536 in
  let zgfw = eg_put_f_gfw(gfwlit) in
  let is_gfw = argc >= 2 ? eg_cstr_eq(cli_argv_ptr(1), gfwlit, 32, sc) : 0 in
  is_gfw == 1 ? eg_gc_freezer_watchdog(mem) + ((zad + zon + zbpr + zas + zgfw) & 0) : (
  let soglit = mem + 1568 in
  let zsog = eg_put_f_sog(soglit) in
  let is_sog = argc >= 2 ? eg_cstr_eq(cli_argv_ptr(1), soglit, 32, sc) : 0 in
  is_sog == 1 ? eg_state_orphan_gc(mem) + ((zad + zon + zbpr + zas + zgfw + zsog) & 0) : (
  let dalit = mem + 1600 in
  let zda = eg_put_f_da(dalit) in
  let is_da = argc >= 2 ? eg_cstr_eq(cli_argv_ptr(1), dalit, 32, sc) : 0 in
  is_da == 1 ? eg_disk_admission(mem) + ((zad + zon + zbpr + zas + zgfw + zsog + zda) & 0) : (
  let gmgclit = mem + 1632 in
  let zgmgc = eg_put_f_gmgc(gmgclit) in
  let is_gmgc = argc >= 2 ? eg_cstr_eq(cli_argv_ptr(1), gmgclit, 32, sc) : 0 in
  is_gmgc == 1 ? eg_git_maintenance_gc(mem) + ((zad + zon + zbpr + zas + zgfw + zsog + zda + zgmgc) & 0) : (
  let is_st = argc >= 2 ? eg_cstr_eq(cli_argv_ptr(1), stlit, 32, sc) : 0 in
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
    let is_swi = argc >= 2 ? eg_cstr_eq(cli_argv_ptr(1), swilit, 32, sc) : 0 in
    let is_sw = argc >= 2 ? eg_cstr_eq(cli_argv_ptr(1), swlit, 32, sc) : 0 in
    let vslit = mem + 1280 in
    let zvsl = eg_put_str_vs(vslit) in
    let is_vs = argc >= 2 ? eg_cstr_eq(cli_argv_ptr(1), vslit, 32, sc) : 0 in
    is_vs == 1 ? (argc == 2 ? eg_verify_status(mem) + ((zvsl + zsw + zx) & 0) : (let we = sys_write(2, "GS_ENTRYPOINT_GUARD=ERR reason=invalid_args\n", 44) in sys_exit(2 + (we & 0)))) : (
    (is_swi == 1 || is_sw == 1) ? (argc == 2 ? eg_sweep(mem, is_swi) + ((zvsl + zsw + zx) & 0) : (let we = sys_write(2, "GS_ENTRYPOINT_GUARD=ERR reason=invalid_args\n", 44) in sys_exit(2 + (we & 0)))) : (
    let is_se = argc >= 2 ? eg_cstr_eq(cli_argv_ptr(1), selit, 32, sc) : 0 in
    is_se == 1 && argc != 4 ? (let we = sys_write(2, "GS_ENTRYPOINT_GUARD=ERR reason=invalid_args\n", 44) in sys_exit(2 + (we & 0))) : (
    is_se == 1 ? (
      let elfp = cli_argv_ptr(2) in
      let tgt = cli_argv_ptr(3) in
      let tlen = eg_cstr_len(tgt, 200) in
      let dfd = sys_openat(0 - 100, elfp, 196608, 0) in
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
    let is_cf = argc >= 2 ? eg_cstr_eq(cli_argv_ptr(1), cflit, 32, sc) : 0 in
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
    )))))))))))))))));
