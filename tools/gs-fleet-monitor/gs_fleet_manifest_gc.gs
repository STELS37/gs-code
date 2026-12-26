// tools/gs-fleet-monitor/gs_fleet_manifest_gc.gs
// Phase 5: Pure-GS Zero-Libc Fleet Runtime Inventory, Manifest & GC Classifier
// Read-only by default (safe on live production nodes).

effect(mmap) fn fg_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn fg_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn fg_u16(b:int, o:int) -> int = fg_ub(b, o) | (fg_ub(b, o + 1) << 8);

effect(mmap) fn fg_dec_cnt_step(acc:int, i:int, v:int) -> int =
  let cur = acc & 65535 in
  let rem = acc >> 16 in
  rem == 0 ? acc : ((rem / 10) << 16) | (cur + 1 + (i & 0));

effect(mmap) fn fg_dec_wr_step(acc:int, i:int, cfg:int) -> int =
  let b = buf_u64(cfg, 0) in
  let pos = acc & 65535 in
  let rem = acc >> 16 in
  let u = fg_sb(b, pos, 48 + (rem % 10)) in
  ((rem / 10) << 16) | (pos - 1 + ((u + i) & 0));

effect(mmap) fn fg_wr_dec(b:int, o:int, v:int) -> int =
  v <= 0 ? (let u = fg_sb(b, o, 48) in o + 1 + (u & 0)) : (
    let c0 = iterate(fg_dec_cnt_step, 16, v << 16, 0) in
    let nd = c0 & 65535 in
    let cfg = b + 0 in
    let sc = b + 4096 in
    let u0 = buf_set_u64(sc, 0, cfg) in
    let u1 = iterate(fg_dec_wr_step, nd, (v << 16) | (o + nd - 1), sc) in
    o + nd + ((u0 + u1) & 0)
  );

effect(mmap) fn fg_cstr_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (fg_ub(p, i) == 0 ? i : (0 - 1));

effect(mmap) fn fg_cstr_len(p:int) -> int =
  let r = iterate(fg_cstr_step, 256, 0 - 1, p) in
  r < 0 ? 256 : r;

effect(mmap) fn fg_ends_elf(p:int, len:int) -> int =
  len < 4 ? 0 : (
    fg_ub(p, len - 4) == 46 &&
    fg_ub(p, len - 3) == 101 &&
    fg_ub(p, len - 2) == 108 &&
    fg_ub(p, len - 1) == 102 ? 1 : 0
  );

effect(mmap) fn fg_sub3_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? 1 : (
    let p = buf_u64(cfg, 0) in
    let a = buf_u64(cfg, 8) in
    let b = buf_u64(cfg, 16) in
    let c = buf_u64(cfg, 24) in
    fg_ub(p, i) == a && fg_ub(p, i + 1) == b && fg_ub(p, i + 2) == c ? 1 : 0
  );

effect(mmap) fn fg_has_sub3(p:int, len:int, sc:int, a:int, b:int, c:int) -> int =
  len < 3 ? 0 : (
    let u0 = buf_set_u64(sc, 0, p) + buf_set_u64(sc, 8, a) +
             buf_set_u64(sc, 16, b) + buf_set_u64(sc, 24, c) in
    iterate(fg_sub3_step, len - 2, 0, sc) + (u0 & 0)
  );

effect(mmap) fn fg_sub6_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? 1 : (
    let p = buf_u64(cfg, 0) in
    let d = fg_ub(p, i + 7) in
    fg_ub(p, i) == 95 && fg_ub(p, i + 1) == 103 && fg_ub(p, i + 2) == 97 &&
    fg_ub(p, i + 3) == 116 && fg_ub(p, i + 4) == 101 && fg_ub(p, i + 5) == 95 &&
    fg_ub(p, i + 6) == 112 && d >= 48 && d <= 57 ? 1 : 0
  );

effect(mmap) fn fg_is_junk_name(p:int, len:int, sc:int) -> int =
  // matches ".bak", ".tmp", or "_gate_p[0-9]" (policy-suite wave snapshots)
  fg_has_sub3(p, len, sc, 46, 98, 97) == 1 ? 1 :
  fg_has_sub3(p, len, sc, 46, 116, 109) == 1 ? 1 :
  (len >= 8 ? (let u0 = buf_set_u64(sc, 0, p) in iterate(fg_sub6_step, len - 7, 0, sc) + (u0 & 0)) : 0);

effect(mmap) fn fg_eq_selftest(p:int) -> int =
  fg_ub(p, 0) == 45 && fg_ub(p, 1) == 45 && fg_ub(p, 2) == 115 &&
  fg_ub(p, 3) == 101 && fg_ub(p, 4) == 108 && fg_ub(p, 5) == 102 ? 1 : 0;

effect(mmap) fn fg_put_dir_path(dst:int) -> int =
  // "/usr/local/libexec/gs"
  let c0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 117) + fg_sb(dst, 2, 115) + fg_sb(dst, 3, 114) in
  let c1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 108) + fg_sb(dst, 6, 111) + fg_sb(dst, 7, 99) in
  let c2 = fg_sb(dst, 8, 97) + fg_sb(dst, 9, 108) + fg_sb(dst, 10, 47) + fg_sb(dst, 11, 108) in
  let c3 = fg_sb(dst, 12, 105) + fg_sb(dst, 13, 98) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 120) in
  let c4 = fg_sb(dst, 16, 101) + fg_sb(dst, 17, 99) + fg_sb(dst, 18, 47) + fg_sb(dst, 19, 103) in
  let c5 = fg_sb(dst, 20, 115) + fg_sb(dst, 21, 0) in
  21 + ((c0 + c1 + c2 + c3 + c4 + c5) & 0);

effect(mmap) fn fg_is_dot(name:int) -> int =
  fg_ub(name, 0) == 46 && (fg_ub(name, 1) == 0 || (fg_ub(name, 1) == 46 && fg_ub(name, 2) == 0)) ? 1 : 0;

// State layout in st:
// +0: entries, +8: files, +16: dirs, +24: symlinks, +32: elf_cnt, +40: junk_elf, +48: junk_dirs
// cfg layout: +0: dbuf, +8: nbytes, +16: st, +24: sc
effect(mmap) fn fg_scan_buf_step(off:int, i:int, cfg:int) -> int =
  let nbytes = buf_u64(cfg, 8) in
  off + 19 >= nbytes ? nbytes : (
    let dbuf = buf_u64(cfg, 0) in
    let reclen = fg_u16(dbuf, off + 16) in
    reclen < 20 || off + reclen > nbytes ? nbytes : (
      let dtype = fg_ub(dbuf, off + 18) in
      let np = dbuf + off + 19 in
      let st = buf_u64(cfg, 16) in
      let sc = buf_u64(cfg, 24) in
      let u = fg_is_dot(np) == 1 ? 0 : (
        let nlen = fg_cstr_len(np) in
        let is_elf = fg_ends_elf(np, nlen) in
        let is_junk = fg_is_junk_name(np, nlen, sc) in
        let e0 = buf_set_u64(st, 0, buf_u64(st, 0) + 1) in
        let e1 = dtype == 8 ? buf_set_u64(st, 8, buf_u64(st, 8) + 1) : 0 in
        let e2 = dtype == 4 ? buf_set_u64(st, 16, buf_u64(st, 16) + 1) : 0 in
        let e3 = dtype == 10 ? buf_set_u64(st, 24, buf_u64(st, 24) + 1) : 0 in
        let e4 = (dtype == 8 && is_elf == 1) ? buf_set_u64(st, 32, buf_u64(st, 32) + 1) : 0 in
        let e5 = (dtype == 8 && is_elf == 1 && is_junk == 1) ? buf_set_u64(st, 40, buf_u64(st, 40) + 1) : 0 in
        let e6 = (dtype == 4 && is_junk == 1) ? buf_set_u64(st, 48, buf_u64(st, 48) + 1) : 0 in
        (e0 + e1 + e2 + e3 + e4 + e5 + e6) & 0
      ) in
      off + reclen + ((u + i) & 0)
    )
  );

// lcfg layout: +0: fd, +8: dbuf, +16: st, +24: sc, +32: bcfg
effect(mmap, fs_ro, openat, read, close, getdents64)
fn fg_scan_loop_step(done:int, i:int, lcfg:int) -> int =
  done != 0 ? 1 : (
    let fd = buf_u64(lcfg, 0) in
    let dbuf = buf_u64(lcfg, 8) in
    let n = sys_getdents64(fd, dbuf, 65536) in
    n <= 0 ? 1 : (
      let bcfg = buf_u64(lcfg, 32) in
      let u0 = buf_set_u64(bcfg, 0, dbuf) + buf_set_u64(bcfg, 8, n) +
               buf_set_u64(bcfg, 16, buf_u64(lcfg, 16)) + buf_set_u64(bcfg, 24, buf_u64(lcfg, 24)) in
      let u1 = iterate(fg_scan_buf_step, 4096, 0, bcfg) in
      0 + ((u0 + u1 + i) & 0)
    )
  );

effect(mmap) fn fg_emit_audit(ob:int, st:int) -> int =
  let u0 = fg_sb(ob, 0, 71) + fg_sb(ob, 1, 83) + fg_sb(ob, 2, 95) + fg_sb(ob, 3, 70) +
           fg_sb(ob, 4, 76) + fg_sb(ob, 5, 69) + fg_sb(ob, 6, 69) + fg_sb(ob, 7, 84) +
           fg_sb(ob, 8, 95) + fg_sb(ob, 9, 71) + fg_sb(ob, 10, 67) + fg_sb(ob, 11, 95) +
           fg_sb(ob, 12, 65) + fg_sb(ob, 13, 85) + fg_sb(ob, 14, 68) + fg_sb(ob, 15, 73) +
           fg_sb(ob, 16, 84) + fg_sb(ob, 17, 32) in
  let u1 = fg_sb(ob, 18, 101) + fg_sb(ob, 19, 110) + fg_sb(ob, 20, 116) + fg_sb(ob, 21, 114) +
           fg_sb(ob, 22, 105) + fg_sb(ob, 23, 101) + fg_sb(ob, 24, 115) + fg_sb(ob, 25, 61) in
  let p1 = fg_wr_dec(ob, 26, buf_u64(st, 0)) in
  let u2 = fg_sb(ob, p1, 32) + fg_sb(ob, p1 + 1, 102) + fg_sb(ob, p1 + 2, 105) + fg_sb(ob, p1 + 3, 108) +
           fg_sb(ob, p1 + 4, 101) + fg_sb(ob, p1 + 5, 115) + fg_sb(ob, p1 + 6, 61) in
  let p2 = fg_wr_dec(ob, p1 + 7, buf_u64(st, 8)) in
  let u3 = fg_sb(ob, p2, 32) + fg_sb(ob, p2 + 1, 100) + fg_sb(ob, p2 + 2, 105) +
           fg_sb(ob, p2 + 3, 114) + fg_sb(ob, p2 + 4, 115) + fg_sb(ob, p2 + 5, 61) in
  let p3 = fg_wr_dec(ob, p2 + 6, buf_u64(st, 16)) in
  let u4 = fg_sb(ob, p3, 32) + fg_sb(ob, p3 + 1, 115) + fg_sb(ob, p3 + 2, 121) + fg_sb(ob, p3 + 3, 109) +
           fg_sb(ob, p3 + 4, 108) + fg_sb(ob, p3 + 5, 105) + fg_sb(ob, p3 + 6, 110) + fg_sb(ob, p3 + 7, 107) +
           fg_sb(ob, p3 + 8, 115) + fg_sb(ob, p3 + 9, 61) in
  let p4 = fg_wr_dec(ob, p3 + 10, buf_u64(st, 24)) in
  let u5 = fg_sb(ob, p4, 32) + fg_sb(ob, p4 + 1, 101) + fg_sb(ob, p4 + 2, 108) +
           fg_sb(ob, p4 + 3, 102) + fg_sb(ob, p4 + 4, 61) in
  let p5 = fg_wr_dec(ob, p4 + 5, buf_u64(st, 32)) in
  let u6 = fg_sb(ob, p5, 32) + fg_sb(ob, p5 + 1, 106) + fg_sb(ob, p5 + 2, 117) + fg_sb(ob, p5 + 3, 110) +
           fg_sb(ob, p5 + 4, 107) + fg_sb(ob, p5 + 5, 95) + fg_sb(ob, p5 + 6, 101) + fg_sb(ob, p5 + 7, 108) +
           fg_sb(ob, p5 + 8, 102) + fg_sb(ob, p5 + 9, 61) in
  let p6 = fg_wr_dec(ob, p5 + 10, buf_u64(st, 40)) in
  let u7 = fg_sb(ob, p6, 32) + fg_sb(ob, p6 + 1, 106) + fg_sb(ob, p6 + 2, 117) + fg_sb(ob, p6 + 3, 110) +
           fg_sb(ob, p6 + 4, 107) + fg_sb(ob, p6 + 5, 95) + fg_sb(ob, p6 + 6, 100) + fg_sb(ob, p6 + 7, 105) +
           fg_sb(ob, p6 + 8, 114) + fg_sb(ob, p6 + 9, 115) + fg_sb(ob, p6 + 10, 61) in
  let p7 = fg_wr_dec(ob, p6 + 11, buf_u64(st, 48)) in
  let u8 = fg_sb(ob, p7, 10) in
  p7 + 1 + ((u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8) & 0);

effect(mmap) fn fg_selftest(buf:int, sc:int) -> int =
  let u0 = fg_sb(buf, 0, 102) + fg_sb(buf, 1, 111) + fg_sb(buf, 2, 111) + fg_sb(buf, 3, 95) +
           fg_sb(buf, 4, 103) + fg_sb(buf, 5, 97) + fg_sb(buf, 6, 116) + fg_sb(buf, 7, 101) +
           fg_sb(buf, 8, 95) + fg_sb(buf, 9, 112) + fg_sb(buf, 10, 49) + fg_sb(buf, 11, 50) +
           fg_sb(buf, 12, 46) + fg_sb(buf, 13, 101) + fg_sb(buf, 14, 108) + fg_sb(buf, 15, 102) + fg_sb(buf, 16, 0) in
  let ok1 = fg_ends_elf(buf, 16) == 1 && fg_is_junk_name(buf, 16, sc) == 1 ? 1 : 0 in
  let u1 = fg_sb(buf, 0, 103) + fg_sb(buf, 1, 115) + fg_sb(buf, 2, 95) + fg_sb(buf, 3, 109) +
           fg_sb(buf, 4, 97) + fg_sb(buf, 5, 105) + fg_sb(buf, 6, 110) + fg_sb(buf, 7, 46) +
           fg_sb(buf, 8, 101) + fg_sb(buf, 9, 108) + fg_sb(buf, 10, 102) + fg_sb(buf, 11, 0) in
  let ok2 = fg_ends_elf(buf, 11) == 1 && fg_is_junk_name(buf, 11, sc) == 0 ? 1 : 0 in
  (ok1 == 1 && ok2 == 1 ? 1 : 0) + ((u0 + u1) & 0);


effect(mmap) fn fg_eq_guard_flag(p:int) -> int =
  let a = (fg_ub(p, 0) == 45 && fg_ub(p, 1) == 45 && fg_ub(p, 2) == 103 && fg_ub(p, 3) == 117) ? 1 : 0 in
  let b = (fg_ub(p, 4) == 97 && fg_ub(p, 5) == 114 && fg_ub(p, 6) == 100 && fg_ub(p, 7) == 45) ? 1 : 0 in
  let c = (fg_ub(p, 8) == 100 && fg_ub(p, 9) == 101 && fg_ub(p, 10) == 108 && fg_ub(p, 11) == 101) ? 1 : 0 in
  let d = (fg_ub(p, 12) == 116 && fg_ub(p, 13) == 101 && fg_ub(p, 14) == 0) ? 1 : 0 in
  (a == 1 && b == 1 && c == 1 && d == 1) ? 1 : 0;

effect(mmap) fn fg_put_guard_bin(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 117) + fg_sb(dst, 2, 115) + fg_sb(dst, 3, 114) in
  let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 108) + fg_sb(dst, 6, 111) + fg_sb(dst, 7, 99) in
  let z2 = fg_sb(dst, 8, 97) + fg_sb(dst, 9, 108) + fg_sb(dst, 10, 47) + fg_sb(dst, 11, 108) in
  let z3 = fg_sb(dst, 12, 105) + fg_sb(dst, 13, 98) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 120) in
  let z4 = fg_sb(dst, 16, 101) + fg_sb(dst, 17, 99) + fg_sb(dst, 18, 47) + fg_sb(dst, 19, 103) in
  let z5 = fg_sb(dst, 20, 115) + fg_sb(dst, 21, 47) + fg_sb(dst, 22, 103) + fg_sb(dst, 23, 115) in
  let z6 = fg_sb(dst, 24, 95) + fg_sb(dst, 25, 101) + fg_sb(dst, 26, 110) + fg_sb(dst, 27, 116) in
  let z7 = fg_sb(dst, 28, 114) + fg_sb(dst, 29, 121) + fg_sb(dst, 30, 112) + fg_sb(dst, 31, 111) in
  let z8 = fg_sb(dst, 32, 105) + fg_sb(dst, 33, 110) + fg_sb(dst, 34, 116) + fg_sb(dst, 35, 95) in
  let z9 = fg_sb(dst, 36, 103) + fg_sb(dst, 37, 117) + fg_sb(dst, 38, 97) + fg_sb(dst, 39, 114) in
  let za = fg_sb(dst, 40, 100) + fg_sb(dst, 41, 46) + fg_sb(dst, 42, 101) + fg_sb(dst, 43, 108) in
  let zb = fg_sb(dst, 44, 102) + fg_sb(dst, 45, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + za + zb) & 0;

effect(mmap) fn fg_put_check_flag(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 45) + fg_sb(dst, 1, 45) + fg_sb(dst, 2, 99) + fg_sb(dst, 3, 104) in
  let z1 = fg_sb(dst, 4, 101) + fg_sb(dst, 5, 99) + fg_sb(dst, 6, 107) + fg_sb(dst, 7, 45) in
  let z2 = fg_sb(dst, 8, 112) + fg_sb(dst, 9, 114) + fg_sb(dst, 10, 111) + fg_sb(dst, 11, 116) in
  let z3 = fg_sb(dst, 12, 101) + fg_sb(dst, 13, 99) + fg_sb(dst, 14, 116) + fg_sb(dst, 15, 101) in
  let z4 = fg_sb(dst, 16, 100) + fg_sb(dst, 17, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;

effect(mmap, fork, execve, wait4, write, exit_group)
fn fg_check_entrypoint_guard(cand:int, mem:int) -> int =
  let gbin = mem + 32768 in
  let cflg = mem + 32896 in
  let argv = mem + 33024 in
  let envp = mem + 33088 in
  let wstat = mem + 33152 in
  let z = fg_put_guard_bin(gbin) + fg_put_check_flag(cflg) +
          buf_set_u64(argv, 0, gbin) + buf_set_u64(argv, 8, cflg) +
          buf_set_u64(argv, 16, cand) + buf_set_u64(argv, 24, 0) +
          buf_set_u64(envp, 0, 0) + buf_set_u64(wstat, 0, 0) in
  let pid = sys_fork() in
  pid < 0 ? (1 + (z & 0)) : (
    pid == 0 ? (
      let er = sys_execve(gbin, argv, envp) in
      sys_exit(er < 0 ? 127 : 126)
    ) : (
      let wr = sys_wait4(pid, wstat, 0, 0) in
      wr < 0 ? (1 + (z & 0)) : (
        let st = buf_u64(wstat, 0) & 65535 in
        let sig = st & 127 in
        let ec = (st >> 8) & 255 in
        (sig != 0 ? 1 : ec) + (z & 0))));

effect(mmap) fn fg_put_logger(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 117) + fg_sb(dst, 2, 115) + fg_sb(dst, 3, 114) in
  let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 98) + fg_sb(dst, 6, 105) + fg_sb(dst, 7, 110) in
  let z2 = fg_sb(dst, 8, 47) + fg_sb(dst, 9, 108) + fg_sb(dst, 10, 111) + fg_sb(dst, 11, 103) in
  let z3 = fg_sb(dst, 12, 103) + fg_sb(dst, 13, 101) + fg_sb(dst, 14, 114) + fg_sb(dst, 15, 0) in
  (z0 + z1 + z2 + z3) & 0;

effect(mmap) fn fg_put_tflag(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 45) + fg_sb(dst, 1, 116) + fg_sb(dst, 2, 0) in
  (z0) & 0;

effect(mmap) fn fg_put_tag(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 97) + fg_sb(dst, 1, 117) + fg_sb(dst, 2, 116) + fg_sb(dst, 3, 111) in
  let z1 = fg_sb(dst, 4, 45) + fg_sb(dst, 5, 99) + fg_sb(dst, 6, 108) + fg_sb(dst, 7, 101) in
  let z2 = fg_sb(dst, 8, 97) + fg_sb(dst, 9, 110) + fg_sb(dst, 10, 117) + fg_sb(dst, 11, 112) in
  let z3 = fg_sb(dst, 12, 0) in
  (z0 + z1 + z2 + z3) & 0;

effect(mmap) fn fg_put_dd(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 45) + fg_sb(dst, 1, 45) + fg_sb(dst, 2, 0) in
  (z0) & 0;

effect(mmap) fn fg_put_msg1(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 114) + fg_sb(dst, 1, 111) + fg_sb(dst, 2, 117) + fg_sb(dst, 3, 116) in
  let z1 = fg_sb(dst, 4, 105) + fg_sb(dst, 5, 110) + fg_sb(dst, 6, 101) + fg_sb(dst, 7, 32) in
  let z2 = fg_sb(dst, 8, 115) + fg_sb(dst, 9, 116) + fg_sb(dst, 10, 111) + fg_sb(dst, 11, 114) in
  let z3 = fg_sb(dst, 12, 97) + fg_sb(dst, 13, 103) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 32) in
  let z4 = fg_sb(dst, 16, 109) + fg_sb(dst, 17, 97) + fg_sb(dst, 18, 105) + fg_sb(dst, 19, 110) in
  let z5 = fg_sb(dst, 20, 116) + fg_sb(dst, 21, 101) + fg_sb(dst, 22, 110) + fg_sb(dst, 23, 97) in
  let z6 = fg_sb(dst, 24, 110) + fg_sb(dst, 25, 99) + fg_sb(dst, 26, 101) + fg_sb(dst, 27, 32) in
  let z7 = fg_sb(dst, 28, 115) + fg_sb(dst, 29, 116) + fg_sb(dst, 30, 97) + fg_sb(dst, 31, 114) in
  let z8 = fg_sb(dst, 32, 116) + fg_sb(dst, 33, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

effect(mmap) fn fg_put_apt(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 117) + fg_sb(dst, 2, 115) + fg_sb(dst, 3, 114) in
  let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 98) + fg_sb(dst, 6, 105) + fg_sb(dst, 7, 110) in
  let z2 = fg_sb(dst, 8, 47) + fg_sb(dst, 9, 97) + fg_sb(dst, 10, 112) + fg_sb(dst, 11, 116) in
  let z3 = fg_sb(dst, 12, 45) + fg_sb(dst, 13, 103) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 116) in
  let z4 = fg_sb(dst, 16, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;

effect(mmap) fn fg_put_clean(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 99) + fg_sb(dst, 1, 108) + fg_sb(dst, 2, 101) + fg_sb(dst, 3, 97) in
  let z1 = fg_sb(dst, 4, 110) + fg_sb(dst, 5, 0) in
  (z0 + z1) & 0;

effect(mmap) fn fg_put_jctl(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 117) + fg_sb(dst, 2, 115) + fg_sb(dst, 3, 114) in
  let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 98) + fg_sb(dst, 6, 105) + fg_sb(dst, 7, 110) in
  let z2 = fg_sb(dst, 8, 47) + fg_sb(dst, 9, 106) + fg_sb(dst, 10, 111) + fg_sb(dst, 11, 117) in
  let z3 = fg_sb(dst, 12, 114) + fg_sb(dst, 13, 110) + fg_sb(dst, 14, 97) + fg_sb(dst, 15, 108) in
  let z4 = fg_sb(dst, 16, 99) + fg_sb(dst, 17, 116) + fg_sb(dst, 18, 108) + fg_sb(dst, 19, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;

effect(mmap) fn fg_put_vsz(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 45) + fg_sb(dst, 1, 45) + fg_sb(dst, 2, 118) + fg_sb(dst, 3, 97) in
  let z1 = fg_sb(dst, 4, 99) + fg_sb(dst, 5, 117) + fg_sb(dst, 6, 117) + fg_sb(dst, 7, 109) in
  let z2 = fg_sb(dst, 8, 45) + fg_sb(dst, 9, 115) + fg_sb(dst, 10, 105) + fg_sb(dst, 11, 122) in
  let z3 = fg_sb(dst, 12, 101) + fg_sb(dst, 13, 61) + fg_sb(dst, 14, 50) + fg_sb(dst, 15, 48) in
  let z4 = fg_sb(dst, 16, 48) + fg_sb(dst, 17, 77) + fg_sb(dst, 18, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;

effect(mmap) fn fg_put_vtm(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 45) + fg_sb(dst, 1, 45) + fg_sb(dst, 2, 118) + fg_sb(dst, 3, 97) in
  let z1 = fg_sb(dst, 4, 99) + fg_sb(dst, 5, 117) + fg_sb(dst, 6, 117) + fg_sb(dst, 7, 109) in
  let z2 = fg_sb(dst, 8, 45) + fg_sb(dst, 9, 116) + fg_sb(dst, 10, 105) + fg_sb(dst, 11, 109) in
  let z3 = fg_sb(dst, 12, 101) + fg_sb(dst, 13, 61) + fg_sb(dst, 14, 55) + fg_sb(dst, 15, 100) in
  let z4 = fg_sb(dst, 16, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;

effect(mmap) fn fg_put_nopgr(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 45) + fg_sb(dst, 1, 45) + fg_sb(dst, 2, 110) + fg_sb(dst, 3, 111) in
  let z1 = fg_sb(dst, 4, 45) + fg_sb(dst, 5, 112) + fg_sb(dst, 6, 97) + fg_sb(dst, 7, 103) in
  let z2 = fg_sb(dst, 8, 101) + fg_sb(dst, 9, 114) + fg_sb(dst, 10, 0) in
  (z0 + z1 + z2) & 0;

effect(mmap) fn fg_put_msg2(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 114) + fg_sb(dst, 1, 111) + fg_sb(dst, 2, 117) + fg_sb(dst, 3, 116) in
  let z1 = fg_sb(dst, 4, 105) + fg_sb(dst, 5, 110) + fg_sb(dst, 6, 101) + fg_sb(dst, 7, 32) in
  let z2 = fg_sb(dst, 8, 115) + fg_sb(dst, 9, 116) + fg_sb(dst, 10, 111) + fg_sb(dst, 11, 114) in
  let z3 = fg_sb(dst, 12, 97) + fg_sb(dst, 13, 103) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 32) in
  let z4 = fg_sb(dst, 16, 109) + fg_sb(dst, 17, 97) + fg_sb(dst, 18, 105) + fg_sb(dst, 19, 110) in
  let z5 = fg_sb(dst, 20, 116) + fg_sb(dst, 21, 101) + fg_sb(dst, 22, 110) + fg_sb(dst, 23, 97) in
  let z6 = fg_sb(dst, 24, 110) + fg_sb(dst, 25, 99) + fg_sb(dst, 26, 101) + fg_sb(dst, 27, 32) in
  let z7 = fg_sb(dst, 28, 99) + fg_sb(dst, 29, 111) + fg_sb(dst, 30, 109) + fg_sb(dst, 31, 112) in
  let z8 = fg_sb(dst, 32, 108) + fg_sb(dst, 33, 101) + fg_sb(dst, 34, 116) + fg_sb(dst, 35, 101) in
  let z9 = fg_sb(dst, 36, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0;

effect(mmap) fn fg_eq_auto_cleanup(p:int) -> int =
  let a = (fg_ub(p, 0) == 45 && fg_ub(p, 1) == 45 && fg_ub(p, 2) == 97 && fg_ub(p, 3) == 117) ? 1 : 0 in
  let b = (fg_ub(p, 4) == 116 && fg_ub(p, 5) == 111 && fg_ub(p, 6) == 45 && fg_ub(p, 7) == 99) ? 1 : 0 in
  let c = (fg_ub(p, 8) == 108 && fg_ub(p, 9) == 101 && fg_ub(p, 10) == 97 && fg_ub(p, 11) == 110) ? 1 : 0 in
  let d = (fg_ub(p, 12) == 117 && fg_ub(p, 13) == 112 && fg_ub(p, 14) == 0) ? 1 : 0 in
  (a == 1 && b == 1 && c == 1 && d == 1) ? 1 : 0;

effect(mmap, fork, execve, wait4, exit_group)
fn fg_run_argv(bin:int, argv:int, envp:int, wstat:int) -> int =
  let z = buf_set_u64(wstat, 0, 0) in
  let pid = sys_fork() in
  pid < 0 ? (1 + (z & 0)) : (
    pid == 0 ? (
      let er = sys_execve(bin, argv, envp) in
      sys_exit(er < 0 ? 127 : 126)
    ) : (
      let wr = sys_wait4(pid, wstat, 0, 0) in
      wr < 0 ? (1 + (z & 0)) : (
        let st = buf_u64(wstat, 0) & 65535 in
        let sig = st & 127 in
        let ec = (st >> 8) & 255 in
        (sig != 0 ? 128 + sig : ec) + (z & 0))));

effect(mmap, fork, execve, wait4, exit_group)
fn fg_do_auto_cleanup(mem:int) -> int =
  let envp = mem + 33344 in let wstat = mem + 33408 in let argv = mem + 33472 in
  let b0 = mem + 34048 in let b1 = mem + 34176 in
  let b2 = mem + 34304 in let b3 = mem + 34432 in
  let b4 = mem + 34560 in let b5 = mem + 34688 in
  let z1 = buf_set_u64(envp, 0, 0) + fg_put_logger(b0) + fg_put_tflag(b1) +
           fg_put_tag(b2) + fg_put_dd(b3) + fg_put_msg1(b4) +
           buf_set_u64(argv, 0, b0) + buf_set_u64(argv, 8, b1) +
           buf_set_u64(argv, 16, b2) + buf_set_u64(argv, 24, b3) +
           buf_set_u64(argv, 32, b4) + buf_set_u64(argv, 40, 0) in
  let r1 = fg_run_argv(b0, argv, envp, wstat) + (z1 & 0) in
  r1 != 0 ? r1 : (
    let z2 = fg_put_apt(b0) + fg_put_clean(b1) +
             buf_set_u64(argv, 0, b0) + buf_set_u64(argv, 8, b1) + buf_set_u64(argv, 16, 0) in
    let r2 = fg_run_argv(b0, argv, envp, wstat) + (z2 & 0) in
    r2 != 0 ? r2 : (
      let z3 = fg_put_jctl(b0) + fg_put_vsz(b1) + fg_put_vtm(b2) + fg_put_nopgr(b3) +
               buf_set_u64(argv, 0, b0) + buf_set_u64(argv, 8, b1) +
               buf_set_u64(argv, 16, b2) + buf_set_u64(argv, 24, b3) + buf_set_u64(argv, 32, 0) in
      let r3 = fg_run_argv(b0, argv, envp, wstat) + (z3 & 0) in
      r3 != 0 ? r3 : (
        let z4 = fg_put_logger(b0) + fg_put_tflag(b1) + fg_put_tag(b2) + fg_put_dd(b3) + fg_put_msg2(b5) +
                 buf_set_u64(argv, 0, b0) + buf_set_u64(argv, 8, b1) +
                 buf_set_u64(argv, 16, b2) + buf_set_u64(argv, 24, b3) +
                 buf_set_u64(argv, 32, b5) + buf_set_u64(argv, 40, 0) in
        fg_run_argv(b0, argv, envp, wstat) + (z4 & 0)
      )
    )
  );

effect(mmap, fs_ro, openat, read, write, close, getdents64, fork, execve, wait4, exit_group)
fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  let argc = cli_argc() in
  let is_st = argc >= 2 ? fg_eq_selftest(cli_argv_ptr(1)) : 0 in
  is_st == 1 ? (
    let ok = fg_selftest(mem, mem + 128) in
    let ob = mem + 256 in
    let u0 = fg_sb(ob, 0, 71) + fg_sb(ob, 1, 83) + fg_sb(ob, 2, 95) + fg_sb(ob, 3, 70) +
             fg_sb(ob, 4, 76) + fg_sb(ob, 5, 69) + fg_sb(ob, 6, 69) + fg_sb(ob, 7, 84) +
             fg_sb(ob, 8, 95) + fg_sb(ob, 9, 71) + fg_sb(ob, 10, 67) + fg_sb(ob, 11, 95) +
             fg_sb(ob, 12, 83) + fg_sb(ob, 13, 84) + fg_sb(ob, 14, 95) + fg_sb(ob, 15, 79) +
             fg_sb(ob, 16, 75) + fg_sb(ob, 17, 10) in
    let w = ok == 1 ? sys_write(1, ob + (u0 & 0), 18) : 0 in
    sys_exit(ok == 1 && w == 18 ? 0 : 1)
  ) : (
    let is_gd = argc >= 3 ? fg_eq_guard_flag(cli_argv_ptr(1)) : 0 in
    is_gd == 1 ? (
      let rc = fg_check_entrypoint_guard(cli_argv_ptr(2), mem) in
      let w = rc == 78 ? sys_write(1, "GUARD_BLOCKED_PROTECTED=1\n", 26) :
              (rc == 0 ? sys_write(1, "GUARD_ALLOWED=1\n", 16) : 0) in
      sys_exit(rc == 78 ? 78 : (rc == 0 && w == 16 ? 0 : (rc != 0 ? rc : 1)))
    ) : (
    let is_ac = argc >= 2 ? fg_eq_auto_cleanup(cli_argv_ptr(1)) : 0 in
    is_ac == 1 ? (
      let rc = fg_do_auto_cleanup(mem) in
      let w = rc == 0 ? sys_write(1, "GS_AUTO_CLEANUP=OK\n", 19) : 0 in
      sys_exit(rc == 0 && w == 19 ? 0 : (rc != 0 ? rc : 1))
    ) : (
    let dp = mem in
    let st = mem + 512 in
    let sc = mem + 640 in
    let bcfg = mem + 768 in
    let lcfg = mem + 896 in
    let ob = mem + 1024 in
    let dbuf = mem + 16384 in
    let target = argc >= 2 ? cli_argv_ptr(1) : (let pl = fg_put_dir_path(dp) in dp + (pl & 0)) in
    let fd = sys_openat(0 - 100, target, 65536, 0) in
    fd < 0 ? sys_exit(2) : (
      let u0 = buf_set_u64(lcfg, 0, fd) + buf_set_u64(lcfg, 8, dbuf) +
               buf_set_u64(lcfg, 16, st) + buf_set_u64(lcfg, 24, sc) + buf_set_u64(lcfg, 32, bcfg) in
      let u1 = iterate(fg_scan_loop_step, 64, 0, lcfg) in
      let cl = sys_close(fd) in
      let ml = fg_emit_audit(ob, st) in
      let w = sys_write(1, ob + ((u0 + u1 + cl) & 0), ml) in
      sys_exit(w == ml ? 0 : 1)
    )
    )
    )
  );
