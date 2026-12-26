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


effect(mmap) fn fg_eq_fsgc_flag(p:int) -> int =
  (fg_ub(p, 0) == 45 && fg_ub(p, 1) == 45 && fg_ub(p, 2) == 102 && fg_ub(p, 3) == 108 && fg_ub(p, 4) == 101 && fg_ub(p, 5) == 101 && fg_ub(p, 6) == 116 && fg_ub(p, 7) == 45 && fg_ub(p, 8) == 115 && fg_ub(p, 9) == 116 && fg_ub(p, 10) == 111 && fg_ub(p, 11) == 114 && fg_ub(p, 12) == 97 && fg_ub(p, 13) == 103 && fg_ub(p, 14) == 101 && fg_ub(p, 15) == 45 && fg_ub(p, 16) == 103 && fg_ub(p, 17) == 99 && fg_ub(p, 18) == 0) ? 1 : 0;

effect(mmap) fn fg_put_lock_path(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 114) + fg_sb(dst, 2, 117) + fg_sb(dst, 3, 110) in
  let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 109) + fg_sb(dst, 6, 99) + fg_sb(dst, 7, 112) in
  let z2 = fg_sb(dst, 8, 45) + fg_sb(dst, 9, 119) + fg_sb(dst, 10, 101) + fg_sb(dst, 11, 98) in
  let z3 = fg_sb(dst, 12, 97) + fg_sb(dst, 13, 103) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 110) in
  let z4 = fg_sb(dst, 16, 116) + fg_sb(dst, 17, 115) + fg_sb(dst, 18, 47) + fg_sb(dst, 19, 105) in
  let z5 = fg_sb(dst, 20, 109) + fg_sb(dst, 21, 109) + fg_sb(dst, 22, 117) + fg_sb(dst, 23, 116) in
  let z6 = fg_sb(dst, 24, 97) + fg_sb(dst, 25, 98) + fg_sb(dst, 26, 108) + fg_sb(dst, 27, 101) in
  let z7 = fg_sb(dst, 28, 45) + fg_sb(dst, 29, 114) + fg_sb(dst, 30, 111) + fg_sb(dst, 31, 108) in
  let z8 = fg_sb(dst, 32, 108) + fg_sb(dst, 33, 111) + fg_sb(dst, 34, 117) + fg_sb(dst, 35, 116) in
  let z9 = fg_sb(dst, 36, 46) + fg_sb(dst, 37, 108) + fg_sb(dst, 38, 111) + fg_sb(dst, 39, 99) in
  let z10 = fg_sb(dst, 40, 107) + fg_sb(dst, 41, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

effect(mmap) fn fg_put_rel_dir(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 111) + fg_sb(dst, 2, 112) + fg_sb(dst, 3, 116) in
  let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 109) + fg_sb(dst, 6, 99) + fg_sb(dst, 7, 112) in
  let z2 = fg_sb(dst, 8, 45) + fg_sb(dst, 9, 119) + fg_sb(dst, 10, 101) + fg_sb(dst, 11, 98) in
  let z3 = fg_sb(dst, 12, 97) + fg_sb(dst, 13, 103) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 110) in
  let z4 = fg_sb(dst, 16, 116) + fg_sb(dst, 17, 115) + fg_sb(dst, 18, 47) + fg_sb(dst, 19, 114) in
  let z5 = fg_sb(dst, 20, 101) + fg_sb(dst, 21, 108) + fg_sb(dst, 22, 101) + fg_sb(dst, 23, 97) in
  let z6 = fg_sb(dst, 24, 115) + fg_sb(dst, 25, 101) + fg_sb(dst, 26, 115) + fg_sb(dst, 27, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;

effect(mmap) fn fg_put_gen_dir(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 118) + fg_sb(dst, 2, 97) + fg_sb(dst, 3, 114) in
  let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 116) + fg_sb(dst, 6, 109) + fg_sb(dst, 7, 112) in
  let z2 = fg_sb(dst, 8, 47) + fg_sb(dst, 9, 109) + fg_sb(dst, 10, 99) + fg_sb(dst, 11, 112) in
  let z3 = fg_sb(dst, 12, 45) + fg_sb(dst, 13, 119) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 98) in
  let z4 = fg_sb(dst, 16, 97) + fg_sb(dst, 17, 103) + fg_sb(dst, 18, 101) + fg_sb(dst, 19, 110) in
  let z5 = fg_sb(dst, 20, 116) + fg_sb(dst, 21, 115) + fg_sb(dst, 22, 47) + fg_sb(dst, 23, 99) in
  let z6 = fg_sb(dst, 24, 111) + fg_sb(dst, 25, 110) + fg_sb(dst, 26, 116) + fg_sb(dst, 27, 114) in
  let z7 = fg_sb(dst, 28, 111) + fg_sb(dst, 29, 108) + fg_sb(dst, 30, 45) + fg_sb(dst, 31, 112) in
  let z8 = fg_sb(dst, 32, 108) + fg_sb(dst, 33, 97) + fg_sb(dst, 34, 110) + fg_sb(dst, 35, 101) in
  let z9 = fg_sb(dst, 36, 47) + fg_sb(dst, 37, 103) + fg_sb(dst, 38, 101) + fg_sb(dst, 39, 110) in
  let z10 = fg_sb(dst, 40, 101) + fg_sb(dst, 41, 114) + fg_sb(dst, 42, 97) + fg_sb(dst, 43, 116) in
  let z11 = fg_sb(dst, 44, 105) + fg_sb(dst, 45, 111) + fg_sb(dst, 46, 110) + fg_sb(dst, 47, 115) in
  let z12 = fg_sb(dst, 48, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

effect(mmap) fn fg_put_mountinfo(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 112) + fg_sb(dst, 2, 114) + fg_sb(dst, 3, 111) in
  let z1 = fg_sb(dst, 4, 99) + fg_sb(dst, 5, 47) + fg_sb(dst, 6, 115) + fg_sb(dst, 7, 101) in
  let z2 = fg_sb(dst, 8, 108) + fg_sb(dst, 9, 102) + fg_sb(dst, 10, 47) + fg_sb(dst, 11, 109) in
  let z3 = fg_sb(dst, 12, 111) + fg_sb(dst, 13, 117) + fg_sb(dst, 14, 110) + fg_sb(dst, 15, 116) in
  let z4 = fg_sb(dst, 16, 105) + fg_sb(dst, 17, 110) + fg_sb(dst, 18, 102) + fg_sb(dst, 19, 111) in
  let z5 = fg_sb(dst, 20, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5) & 0;

effect(mmap) fn fg_wr_deferred(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 83) + fg_sb(ob, o + 1, 84) + fg_sb(ob, o + 2, 79) + fg_sb(ob, o + 3, 82) in
  let z1 = fg_sb(ob, o + 4, 65) + fg_sb(ob, o + 5, 71) + fg_sb(ob, o + 6, 69) + fg_sb(ob, o + 7, 95) in
  let z2 = fg_sb(ob, o + 8, 71) + fg_sb(ob, o + 9, 67) + fg_sb(ob, o + 10, 95) + fg_sb(ob, o + 11, 68) in
  let z3 = fg_sb(ob, o + 12, 69) + fg_sb(ob, o + 13, 70) + fg_sb(ob, o + 14, 69) + fg_sb(ob, o + 15, 82) in
  let z4 = fg_sb(ob, o + 16, 82) + fg_sb(ob, o + 17, 69) + fg_sb(ob, o + 18, 68) + fg_sb(ob, o + 19, 32) in
  let z5 = fg_sb(ob, o + 20, 102) + fg_sb(ob, o + 21, 108) + fg_sb(ob, o + 22, 101) + fg_sb(ob, o + 23, 101) in
  let z6 = fg_sb(ob, o + 24, 116) + fg_sb(ob, o + 25, 32) + fg_sb(ob, o + 26, 114) + fg_sb(ob, o + 27, 111) in
  let z7 = fg_sb(ob, o + 28, 108) + fg_sb(ob, o + 29, 108) + fg_sb(ob, o + 30, 111) + fg_sb(ob, o + 31, 117) in
  let z8 = fg_sb(ob, o + 32, 116) + fg_sb(ob, o + 33, 32) + fg_sb(ob, o + 34, 108) + fg_sb(ob, o + 35, 111) in
  let z9 = fg_sb(ob, o + 36, 99) + fg_sb(ob, o + 37, 107) + fg_sb(ob, o + 38, 32) + fg_sb(ob, o + 39, 98) in
  let z10 = fg_sb(ob, o + 40, 117) + fg_sb(ob, o + 41, 115) + fg_sb(ob, o + 42, 121) + fg_sb(ob, o + 43, 10) in
  o + 44 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0);

effect(mmap) fn fg_wr_scand(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 83) + fg_sb(ob, o + 1, 84) + fg_sb(ob, o + 2, 65) + fg_sb(ob, o + 3, 71) in
  let z1 = fg_sb(ob, o + 4, 69) + fg_sb(ob, o + 5, 95) + fg_sb(ob, o + 6, 67) + fg_sb(ob, o + 7, 65) in
  let z2 = fg_sb(ob, o + 8, 78) + fg_sb(ob, o + 9, 68) + fg_sb(ob, o + 10, 73) + fg_sb(ob, o + 11, 68) in
  let z3 = fg_sb(ob, o + 12, 65) + fg_sb(ob, o + 13, 84) + fg_sb(ob, o + 14, 69) + fg_sb(ob, o + 15, 32) in
  o + 16 + ((z0 + z1 + z2 + z3) & 0);

effect(mmap) fn fg_wr_sres(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 83) + fg_sb(ob, o + 1, 84) + fg_sb(ob, o + 2, 65) + fg_sb(ob, o + 3, 71) in
  let z1 = fg_sb(ob, o + 4, 69) + fg_sb(ob, o + 5, 95) + fg_sb(ob, o + 6, 82) + fg_sb(ob, o + 7, 69) in
  let z2 = fg_sb(ob, o + 8, 83) + fg_sb(ob, o + 9, 85) + fg_sb(ob, o + 10, 76) + fg_sb(ob, o + 11, 84) in
  let z3 = fg_sb(ob, o + 12, 32) + fg_sb(ob, o + 13, 100) + fg_sb(ob, o + 14, 114) + fg_sb(ob, o + 15, 121) in
  let z4 = fg_sb(ob, o + 16, 45) + fg_sb(ob, o + 17, 114) + fg_sb(ob, o + 18, 117) + fg_sb(ob, o + 19, 110) in
  let z5 = fg_sb(ob, o + 20, 32) + fg_sb(ob, o + 21, 99) + fg_sb(ob, o + 22, 111) + fg_sb(ob, o + 23, 117) in
  let z6 = fg_sb(ob, o + 24, 110) + fg_sb(ob, o + 25, 116) + fg_sb(ob, o + 26, 32) in
  o + 27 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0);

effect(mmap) fn fg_wr_bytes(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 32) + fg_sb(ob, o + 1, 98) + fg_sb(ob, o + 2, 121) + fg_sb(ob, o + 3, 116) in
  let z1 = fg_sb(ob, o + 4, 101) + fg_sb(ob, o + 5, 115) + fg_sb(ob, o + 6, 32) in
  o + 7 + ((z0 + z1) & 0);

effect(mmap) fn fg_wr_rres(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 82) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 76) + fg_sb(ob, o + 3, 69) in
  let z1 = fg_sb(ob, o + 4, 65) + fg_sb(ob, o + 5, 83) + fg_sb(ob, o + 6, 69) + fg_sb(ob, o + 7, 95) in
  let z2 = fg_sb(ob, o + 8, 82) + fg_sb(ob, o + 9, 69) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 85) in
  let z3 = fg_sb(ob, o + 12, 76) + fg_sb(ob, o + 13, 84) + fg_sb(ob, o + 14, 32) + fg_sb(ob, o + 15, 100) in
  let z4 = fg_sb(ob, o + 16, 114) + fg_sb(ob, o + 17, 121) + fg_sb(ob, o + 18, 45) + fg_sb(ob, o + 19, 114) in
  let z5 = fg_sb(ob, o + 20, 117) + fg_sb(ob, o + 21, 110) + fg_sb(ob, o + 22, 32) + fg_sb(ob, o + 23, 99) in
  let z6 = fg_sb(ob, o + 24, 111) + fg_sb(ob, o + 25, 117) + fg_sb(ob, o + 26, 110) + fg_sb(ob, o + 27, 116) in
  let z7 = fg_sb(ob, o + 28, 32) + fg_sb(ob, o + 29, 48) + fg_sb(ob, o + 30, 32) + fg_sb(ob, o + 31, 98) in
  let z8 = fg_sb(ob, o + 32, 121) + fg_sb(ob, o + 33, 116) + fg_sb(ob, o + 34, 101) + fg_sb(ob, o + 35, 115) in
  let z9 = fg_sb(ob, o + 36, 32) + fg_sb(ob, o + 37, 48) + fg_sb(ob, o + 38, 10) in
  o + 39 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0);

effect(mmap) fn fg_wr_gres_p(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 71) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 78) + fg_sb(ob, o + 3, 69) in
  let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 65) + fg_sb(ob, o + 6, 84) + fg_sb(ob, o + 7, 73) in
  let z2 = fg_sb(ob, o + 8, 79) + fg_sb(ob, o + 9, 78) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 95) in
  let z3 = fg_sb(ob, o + 12, 82) + fg_sb(ob, o + 13, 69) + fg_sb(ob, o + 14, 83) + fg_sb(ob, o + 15, 85) in
  let z4 = fg_sb(ob, o + 16, 76) + fg_sb(ob, o + 17, 84) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 100) in
  let z5 = fg_sb(ob, o + 20, 114) + fg_sb(ob, o + 21, 121) + fg_sb(ob, o + 22, 45) + fg_sb(ob, o + 23, 114) in
  let z6 = fg_sb(ob, o + 24, 117) + fg_sb(ob, o + 25, 110) + fg_sb(ob, o + 26, 32) + fg_sb(ob, o + 27, 99) in
  let z7 = fg_sb(ob, o + 28, 111) + fg_sb(ob, o + 29, 117) + fg_sb(ob, o + 30, 110) + fg_sb(ob, o + 31, 116) in
  let z8 = fg_sb(ob, o + 32, 32) + fg_sb(ob, o + 33, 48) + fg_sb(ob, o + 34, 32) + fg_sb(ob, o + 35, 98) in
  let z9 = fg_sb(ob, o + 36, 121) + fg_sb(ob, o + 37, 116) + fg_sb(ob, o + 38, 101) + fg_sb(ob, o + 39, 115) in
  let z10 = fg_sb(ob, o + 40, 32) + fg_sb(ob, o + 41, 48) + fg_sb(ob, o + 42, 32) + fg_sb(ob, o + 43, 107) in
  let z11 = fg_sb(ob, o + 44, 101) + fg_sb(ob, o + 45, 112) + fg_sb(ob, o + 46, 116) + fg_sb(ob, o + 47, 32) in
  o + 48 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0);

effect(mmap) fn fg_wr_gres_s(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 71) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 78) + fg_sb(ob, o + 3, 69) in
  let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 65) + fg_sb(ob, o + 6, 84) + fg_sb(ob, o + 7, 73) in
  let z2 = fg_sb(ob, o + 8, 79) + fg_sb(ob, o + 9, 78) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 95) in
  let z3 = fg_sb(ob, o + 12, 82) + fg_sb(ob, o + 13, 69) + fg_sb(ob, o + 14, 83) + fg_sb(ob, o + 15, 85) in
  let z4 = fg_sb(ob, o + 16, 76) + fg_sb(ob, o + 17, 84) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 115) in
  let z5 = fg_sb(ob, o + 20, 107) + fg_sb(ob, o + 21, 105) + fg_sb(ob, o + 22, 112) + fg_sb(ob, o + 23, 112) in
  let z6 = fg_sb(ob, o + 24, 101) + fg_sb(ob, o + 25, 100) + fg_sb(ob, o + 26, 32) + fg_sb(ob, o + 27, 109) in
  let z7 = fg_sb(ob, o + 28, 105) + fg_sb(ob, o + 29, 115) + fg_sb(ob, o + 30, 115) + fg_sb(ob, o + 31, 105) in
  let z8 = fg_sb(ob, o + 32, 110) + fg_sb(ob, o + 33, 103) + fg_sb(ob, o + 34, 10) in
  o + 35 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0);

effect(mmap) fn fg_wr_ares(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 65) + fg_sb(ob, o + 1, 80) + fg_sb(ob, o + 2, 75) + fg_sb(ob, o + 3, 95) in
  let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 69) + fg_sb(ob, o + 6, 83) + fg_sb(ob, o + 7, 85) in
  let z2 = fg_sb(ob, o + 8, 76) + fg_sb(ob, o + 9, 84) + fg_sb(ob, o + 10, 32) + fg_sb(ob, o + 11, 100) in
  let z3 = fg_sb(ob, o + 12, 114) + fg_sb(ob, o + 13, 121) + fg_sb(ob, o + 14, 45) + fg_sb(ob, o + 15, 114) in
  let z4 = fg_sb(ob, o + 16, 117) + fg_sb(ob, o + 17, 110) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 99) in
  let z5 = fg_sb(ob, o + 20, 111) + fg_sb(ob, o + 21, 117) + fg_sb(ob, o + 22, 110) + fg_sb(ob, o + 23, 116) in
  let z6 = fg_sb(ob, o + 24, 32) + fg_sb(ob, o + 25, 48) + fg_sb(ob, o + 26, 32) + fg_sb(ob, o + 27, 98) in
  let z7 = fg_sb(ob, o + 28, 121) + fg_sb(ob, o + 29, 116) + fg_sb(ob, o + 30, 101) + fg_sb(ob, o + 31, 115) in
  let z8 = fg_sb(ob, o + 32, 32) + fg_sb(ob, o + 33, 48) + fg_sb(ob, o + 34, 10) in
  o + 35 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0);

effect(mmap) fn fg_wr_zero_nl(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 32) + fg_sb(ob, o + 1, 48) + fg_sb(ob, o + 2, 10) in
  o + 3 + ((z0) & 0);

effect(mmap) fn fg_is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(mmap) fn fg_is_dig(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

effect(mmap) fn fg_hex40_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : fg_is_hex(fg_ub(p, i));

effect(mmap) fn fg_is_hex40(p:int, len:int) -> int =
  len == 40 ? iterate(fg_hex40_step, 40, 1, p) : 0;

effect(mmap) fn fg_dig_step(acc:int, i:int, cfg:int) -> int =
  let p = buf_u64(cfg, 0) in
  let off = buf_u64(cfg, 8) in
  acc == 0 ? 0 : fg_is_dig(fg_ub(p, off + i));

effect(mmap) fn fg_is_stage_name(p:int, len:int, sc:int) -> int =
  len < 50 ? 0 : (
    let pfx = (fg_ub(p, 0) == 46 && fg_ub(p, 1) == 115 && fg_ub(p, 2) == 116 &&
               fg_ub(p, 3) == 97 && fg_ub(p, 4) == 103 && fg_ub(p, 5) == 101 &&
               fg_ub(p, 6) == 46 && fg_ub(p, 47) == 46) ? 1 : 0 in
    pfx == 0 ? 0 : (
      let hok = iterate(fg_hex40_step, 40, 1, p + 7) in
      hok == 0 ? 0 : (
        let z0 = buf_set_u64(sc, 0, p) + buf_set_u64(sc, 8, 48) in
        iterate(fg_dig_step, len - 48, 1, sc) + (z0 & 0)
      )
    )
  );

effect(mmap) fn fg_cp_step(acc:int, i:int, cfg:int) -> int =
  let dst = buf_u64(cfg, 0) in
  let src = buf_u64(cfg, 8) in
  let z = fg_sb(dst, i, fg_ub(src, i)) in
  acc + (z & 0);

effect(mmap) fn fg_cp_n(dst:int, src:int, n:int, sc:int) -> int =
  n <= 0 ? 0 : (
    let z0 = buf_set_u64(sc, 0, dst) + buf_set_u64(sc, 8, src) in
    let z1 = iterate(fg_cp_step, n, 0, sc) in
    (z0 + z1) & 0
  );

effect(mmap) fn fg_join2(dst:int, a:int, al:int, b:int, bl:int, sc:int) -> int =
  let z0 = fg_cp_n(dst, a, al, sc) in
  let z1 = fg_sb(dst, al, 47) in
  let z2 = fg_cp_n(dst + al + 1, b, bl, sc) in
  let z3 = fg_sb(dst + al + 1 + bl, 0, 0) in
  al + 1 + bl + ((z0 + z1 + z2 + z3) & 0);

effect(mmap) fn fg_empty_buf_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off + 19 >= nb ? nb : (
    let db = buf_u64(cfg, 0) in
    let rl = fg_u16(db, off + 16) in
    rl < 20 || off + rl > nb ? nb : (
      let np = db + off + 19 in
      fg_is_dot(np) == 1 ? (off + rl) : (
        let z = buf_set_u64(cfg, 16, 1) in
        nb + (z & 0)
      )
    )
  );

effect(mmap, fs_ro, openat, close, getdents64)
fn fg_is_empty_dir(path:int, dbuf:int, cfg:int) -> int =
  let fd = sys_openat(0 - 100, path, 65536, 0) in
  fd < 0 ? 0 : (
    let nb = sys_getdents64(fd, dbuf, 4096) in
    let cl = sys_close(fd) in
    nb < 0 ? (0 + (cl & 0)) : (
      let z0 = buf_set_u64(cfg, 0, dbuf) + buf_set_u64(cfg, 8, nb) + buf_set_u64(cfg, 16, 0) in
      let u1 = iterate(fg_empty_buf_step, 16, 0, cfg) in
      (buf_u64(cfg, 16) == 0 ? 1 : 0) + ((cl + z0 + u1) & 0)
    )
  );

effect(mmap) fn fg_s_is_dir(st:int) -> int =
  ((buf_u64(st, 24) & 65535) & 61440) == 16384 ? 1 : 0;

effect(mmap) fn fg_eq_apply_flag(p:int) -> int =
  (fg_ub(p, 0) == 45 && fg_ub(p, 1) == 45 && fg_ub(p, 2) == 97 && fg_ub(p, 3) == 112 && fg_ub(p, 4) == 112 && fg_ub(p, 5) == 108 && fg_ub(p, 6) == 121 && fg_ub(p, 7) == 0) ? 1 : 0;

effect(mmap) fn fg_eq_chkpath_flag(p:int) -> int =
  (fg_ub(p, 0) == 45 && fg_ub(p, 1) == 45 && fg_ub(p, 2) == 102 && fg_ub(p, 3) == 115 && fg_ub(p, 4) == 103 && fg_ub(p, 5) == 99 && fg_ub(p, 6) == 45 && fg_ub(p, 7) == 99 && fg_ub(p, 8) == 104 && fg_ub(p, 9) == 101 && fg_ub(p, 10) == 99 && fg_ub(p, 11) == 107 && fg_ub(p, 12) == 45 && fg_ub(p, 13) == 112 && fg_ub(p, 14) == 97 && fg_ub(p, 15) == 116 && fg_ub(p, 16) == 104 && fg_ub(p, 17) == 0) ? 1 : 0;

effect(mmap) fn fg_put_mountinfo(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 112) + fg_sb(dst, 2, 114) + fg_sb(dst, 3, 111) in
  let z1 = fg_sb(dst, 4, 99) + fg_sb(dst, 5, 47) + fg_sb(dst, 6, 115) + fg_sb(dst, 7, 101) in
  let z2 = fg_sb(dst, 8, 108) + fg_sb(dst, 9, 102) + fg_sb(dst, 10, 47) + fg_sb(dst, 11, 109) in
  let z3 = fg_sb(dst, 12, 111) + fg_sb(dst, 13, 117) + fg_sb(dst, 14, 110) + fg_sb(dst, 15, 116) in
  let z4 = fg_sb(dst, 16, 105) + fg_sb(dst, 17, 110) + fg_sb(dst, 18, 102) + fg_sb(dst, 19, 111) in
  let z5 = fg_sb(dst, 20, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5) & 0;

effect(mmap) fn fg_put_proc(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 112) + fg_sb(dst, 2, 114) + fg_sb(dst, 3, 111) in
  let z1 = fg_sb(dst, 4, 99) + fg_sb(dst, 5, 0) in
  (z0 + z1) & 0;

effect(mmap) fn fg_put_relenv(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 114) + fg_sb(dst, 1, 101) + fg_sb(dst, 2, 108) + fg_sb(dst, 3, 101) in
  let z1 = fg_sb(dst, 4, 97) + fg_sb(dst, 5, 115) + fg_sb(dst, 6, 101) + fg_sb(dst, 7, 46) in
  let z2 = fg_sb(dst, 8, 101) + fg_sb(dst, 9, 110) + fg_sb(dst, 10, 118) + fg_sb(dst, 11, 0) in
  (z0 + z1 + z2) & 0;

effect(mmap) fn fg_put_commit_pfx(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 77) + fg_sb(dst, 1, 67) + fg_sb(dst, 2, 80) + fg_sb(dst, 3, 95) in
  let z1 = fg_sb(dst, 4, 87) + fg_sb(dst, 5, 69) + fg_sb(dst, 6, 66) + fg_sb(dst, 7, 65) in
  let z2 = fg_sb(dst, 8, 71) + fg_sb(dst, 9, 69) + fg_sb(dst, 10, 78) + fg_sb(dst, 11, 84) in
  let z3 = fg_sb(dst, 12, 83) + fg_sb(dst, 13, 95) + fg_sb(dst, 14, 82) + fg_sb(dst, 15, 69) in
  let z4 = fg_sb(dst, 16, 76) + fg_sb(dst, 17, 69) + fg_sb(dst, 18, 65) + fg_sb(dst, 19, 83) in
  let z5 = fg_sb(dst, 20, 69) + fg_sb(dst, 21, 95) + fg_sb(dst, 22, 67) + fg_sb(dst, 23, 79) in
  let z6 = fg_sb(dst, 24, 77) + fg_sb(dst, 25, 77) + fg_sb(dst, 26, 73) + fg_sb(dst, 27, 84) in
  let z7 = fg_sb(dst, 28, 61) + fg_sb(dst, 29, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

effect(mmap) fn fg_wr_srem(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 83) + fg_sb(ob, o + 1, 84) + fg_sb(ob, o + 2, 65) + fg_sb(ob, o + 3, 71) in
  let z1 = fg_sb(ob, o + 4, 69) + fg_sb(ob, o + 5, 95) + fg_sb(ob, o + 6, 82) + fg_sb(ob, o + 7, 69) in
  let z2 = fg_sb(ob, o + 8, 77) + fg_sb(ob, o + 9, 79) + fg_sb(ob, o + 10, 86) + fg_sb(ob, o + 11, 69) in
  let z3 = fg_sb(ob, o + 12, 68) + fg_sb(ob, o + 13, 32) in
  o + 14 + ((z0 + z1 + z2 + z3) & 0);

effect(mmap) fn fg_wr_sres_app(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 83) + fg_sb(ob, o + 1, 84) + fg_sb(ob, o + 2, 65) + fg_sb(ob, o + 3, 71) in
  let z1 = fg_sb(ob, o + 4, 69) + fg_sb(ob, o + 5, 95) + fg_sb(ob, o + 6, 82) + fg_sb(ob, o + 7, 69) in
  let z2 = fg_sb(ob, o + 8, 83) + fg_sb(ob, o + 9, 85) + fg_sb(ob, o + 10, 76) + fg_sb(ob, o + 11, 84) in
  let z3 = fg_sb(ob, o + 12, 32) + fg_sb(ob, o + 13, 97) + fg_sb(ob, o + 14, 112) + fg_sb(ob, o + 15, 112) in
  let z4 = fg_sb(ob, o + 16, 108) + fg_sb(ob, o + 17, 105) + fg_sb(ob, o + 18, 101) + fg_sb(ob, o + 19, 100) in
  let z5 = fg_sb(ob, o + 20, 32) + fg_sb(ob, o + 21, 99) + fg_sb(ob, o + 22, 111) + fg_sb(ob, o + 23, 117) in
  let z6 = fg_sb(ob, o + 24, 110) + fg_sb(ob, o + 25, 116) + fg_sb(ob, o + 26, 32) in
  o + 27 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0);

effect(mmap) fn fg_wr_rres_app(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 82) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 76) + fg_sb(ob, o + 3, 69) in
  let z1 = fg_sb(ob, o + 4, 65) + fg_sb(ob, o + 5, 83) + fg_sb(ob, o + 6, 69) + fg_sb(ob, o + 7, 95) in
  let z2 = fg_sb(ob, o + 8, 82) + fg_sb(ob, o + 9, 69) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 85) in
  let z3 = fg_sb(ob, o + 12, 76) + fg_sb(ob, o + 13, 84) + fg_sb(ob, o + 14, 32) + fg_sb(ob, o + 15, 97) in
  let z4 = fg_sb(ob, o + 16, 112) + fg_sb(ob, o + 17, 112) + fg_sb(ob, o + 18, 108) + fg_sb(ob, o + 19, 105) in
  let z5 = fg_sb(ob, o + 20, 101) + fg_sb(ob, o + 21, 100) + fg_sb(ob, o + 22, 32) + fg_sb(ob, o + 23, 99) in
  let z6 = fg_sb(ob, o + 24, 111) + fg_sb(ob, o + 25, 117) + fg_sb(ob, o + 26, 110) + fg_sb(ob, o + 27, 116) in
  let z7 = fg_sb(ob, o + 28, 32) + fg_sb(ob, o + 29, 48) + fg_sb(ob, o + 30, 32) + fg_sb(ob, o + 31, 98) in
  let z8 = fg_sb(ob, o + 32, 121) + fg_sb(ob, o + 33, 116) + fg_sb(ob, o + 34, 101) + fg_sb(ob, o + 35, 115) in
  let z9 = fg_sb(ob, o + 36, 32) + fg_sb(ob, o + 37, 48) + fg_sb(ob, o + 38, 10) in
  o + 39 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0);

effect(mmap) fn fg_wr_gres_app_p(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 71) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 78) + fg_sb(ob, o + 3, 69) in
  let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 65) + fg_sb(ob, o + 6, 84) + fg_sb(ob, o + 7, 73) in
  let z2 = fg_sb(ob, o + 8, 79) + fg_sb(ob, o + 9, 78) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 95) in
  let z3 = fg_sb(ob, o + 12, 82) + fg_sb(ob, o + 13, 69) + fg_sb(ob, o + 14, 83) + fg_sb(ob, o + 15, 85) in
  let z4 = fg_sb(ob, o + 16, 76) + fg_sb(ob, o + 17, 84) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 97) in
  let z5 = fg_sb(ob, o + 20, 112) + fg_sb(ob, o + 21, 112) + fg_sb(ob, o + 22, 108) + fg_sb(ob, o + 23, 105) in
  let z6 = fg_sb(ob, o + 24, 101) + fg_sb(ob, o + 25, 100) + fg_sb(ob, o + 26, 32) + fg_sb(ob, o + 27, 99) in
  let z7 = fg_sb(ob, o + 28, 111) + fg_sb(ob, o + 29, 117) + fg_sb(ob, o + 30, 110) + fg_sb(ob, o + 31, 116) in
  let z8 = fg_sb(ob, o + 32, 32) + fg_sb(ob, o + 33, 48) + fg_sb(ob, o + 34, 32) + fg_sb(ob, o + 35, 98) in
  let z9 = fg_sb(ob, o + 36, 121) + fg_sb(ob, o + 37, 116) + fg_sb(ob, o + 38, 101) + fg_sb(ob, o + 39, 115) in
  let z10 = fg_sb(ob, o + 40, 32) + fg_sb(ob, o + 41, 48) + fg_sb(ob, o + 42, 32) + fg_sb(ob, o + 43, 107) in
  let z11 = fg_sb(ob, o + 44, 101) + fg_sb(ob, o + 45, 112) + fg_sb(ob, o + 46, 116) + fg_sb(ob, o + 47, 32) in
  o + 48 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0);

effect(mmap) fn fg_wr_gres_app_s(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 71) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 78) + fg_sb(ob, o + 3, 69) in
  let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 65) + fg_sb(ob, o + 6, 84) + fg_sb(ob, o + 7, 73) in
  let z2 = fg_sb(ob, o + 8, 79) + fg_sb(ob, o + 9, 78) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 95) in
  let z3 = fg_sb(ob, o + 12, 82) + fg_sb(ob, o + 13, 69) + fg_sb(ob, o + 14, 83) + fg_sb(ob, o + 15, 85) in
  let z4 = fg_sb(ob, o + 16, 76) + fg_sb(ob, o + 17, 84) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 97) in
  let z5 = fg_sb(ob, o + 20, 112) + fg_sb(ob, o + 21, 112) + fg_sb(ob, o + 22, 108) + fg_sb(ob, o + 23, 105) in
  let z6 = fg_sb(ob, o + 24, 101) + fg_sb(ob, o + 25, 100) + fg_sb(ob, o + 26, 32) + fg_sb(ob, o + 27, 115) in
  let z7 = fg_sb(ob, o + 28, 107) + fg_sb(ob, o + 29, 105) + fg_sb(ob, o + 30, 112) + fg_sb(ob, o + 31, 112) in
  let z8 = fg_sb(ob, o + 32, 101) + fg_sb(ob, o + 33, 100) + fg_sb(ob, o + 34, 32) + fg_sb(ob, o + 35, 109) in
  let z9 = fg_sb(ob, o + 36, 105) + fg_sb(ob, o + 37, 115) + fg_sb(ob, o + 38, 115) + fg_sb(ob, o + 39, 105) in
  let z10 = fg_sb(ob, o + 40, 110) + fg_sb(ob, o + 41, 103) + fg_sb(ob, o + 42, 10) in
  o + 43 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0);

effect(mmap) fn fg_wr_ares_app(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 65) + fg_sb(ob, o + 1, 80) + fg_sb(ob, o + 2, 75) + fg_sb(ob, o + 3, 95) in
  let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 69) + fg_sb(ob, o + 6, 83) + fg_sb(ob, o + 7, 85) in
  let z2 = fg_sb(ob, o + 8, 76) + fg_sb(ob, o + 9, 84) + fg_sb(ob, o + 10, 32) + fg_sb(ob, o + 11, 97) in
  let z3 = fg_sb(ob, o + 12, 112) + fg_sb(ob, o + 13, 112) + fg_sb(ob, o + 14, 108) + fg_sb(ob, o + 15, 105) in
  let z4 = fg_sb(ob, o + 16, 101) + fg_sb(ob, o + 17, 100) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 99) in
  let z5 = fg_sb(ob, o + 20, 111) + fg_sb(ob, o + 21, 117) + fg_sb(ob, o + 22, 110) + fg_sb(ob, o + 23, 116) in
  let z6 = fg_sb(ob, o + 24, 32) + fg_sb(ob, o + 25, 48) + fg_sb(ob, o + 26, 32) + fg_sb(ob, o + 27, 98) in
  let z7 = fg_sb(ob, o + 28, 121) + fg_sb(ob, o + 29, 116) + fg_sb(ob, o + 30, 101) + fg_sb(ob, o + 31, 115) in
  let z8 = fg_sb(ob, o + 32, 32) + fg_sb(ob, o + 33, 48) + fg_sb(ob, o + 34, 10) in
  o + 35 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0);


effect(mmap) fn fg_s_is_lnk(st:int) -> int =
  ((buf_u64(st, 24) & 65535) & 61440) == 40960 ? 1 : 0;

effect(mmap) fn fg_eq_n_step(acc:int, i:int, cfg:int) -> int =
  let a = buf_u64(cfg, 0) in
  let b = buf_u64(cfg, 8) in
  acc == 0 ? 0 : (fg_ub(a, i) == fg_ub(b, i) ? 1 : 0);

effect(mmap) fn fg_eq_n(a:int, b:int, n:int, sc:int) -> int =
  let z = buf_set_u64(sc, 0, a) + buf_set_u64(sc, 8, b) in
  n <= 0 ? (1 + (z & 0)) : (iterate(fg_eq_n_step, n, 1, sc) + (z & 0));

effect(mmap) fn fg_starts_path(hay:int, hl:int, ndl:int, nl:int, sc:int) -> int =
  hl < nl ? 0 : (
    fg_eq_n(hay, ndl, nl, sc) == 0 ? 0 : (
      hl == nl ? 1 : (fg_ub(hay, nl) == 47 ? 1 : 0)
    )
  );

effect(mmap) fn fg_find_sub_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (
    let hay = buf_u64(cfg, 0) in
    let nl = buf_u64(cfg, 16) in
    let max_i = buf_u64(cfg, 24) in
    i > max_i ? acc : (
      fg_eq_n(hay + i, buf_u64(cfg, 8), nl, buf_u64(cfg, 32)) == 1 ? i : acc
    )
  );

effect(mmap) fn fg_find_sub(hay:int, hl:int, ndl:int, nl:int, cfg:int, sc:int) -> int =
  hl < nl ? (0 - 1) : (
    let z = buf_set_u64(cfg, 0, hay) + buf_set_u64(cfg, 8, ndl) +
            buf_set_u64(cfg, 16, nl) + buf_set_u64(cfg, 24, hl - nl) + buf_set_u64(cfg, 32, sc) in
    iterate(fg_find_sub_step, 4096, 0 - 1, cfg) + (z & 0)
  );

effect(mmap) fn fg_mnt_line_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off >= nb ? nb : (
    let mb = buf_u64(cfg, 0) in
    let sp = 0 in
    let p0 = iterate(fg_find_sp_step, 256, off, cfg) in
    let p1 = p0 >= nb ? nb : iterate(fg_find_sp_step, 256, p0 + 1, cfg) in
    let p2 = p1 >= nb ? nb : iterate(fg_find_sp_step, 256, p1 + 1, cfg) in
    let p3 = p2 >= nb ? nb : iterate(fg_find_sp_step, 256, p2 + 1, cfg) in
    let mp_s = p3 >= nb ? nb : p3 + 1 in
    let mp_e = mp_s >= nb ? nb : iterate(fg_find_sp_step, 512, mp_s, cfg) in
    let mp_l = mp_e - mp_s in
    let path = buf_u64(cfg, 16) in
    let pl = buf_u64(cfg, 24) in
    let sc = buf_u64(cfg, 32) in
    let hit = mp_l > 0 ? fg_starts_path(mb + mp_s, mp_l, path, pl, sc) : 0 in
    let z = hit == 1 ? buf_set_u64(cfg, 40, 1) : 0 in
    let nl = iterate(fg_find_nl_step, 1024, mp_e, cfg) in
    hit == 1 ? (nb + (z & 0)) : (nl >= nb ? nb : nl + 1 + (z & 0))
  );

effect(mmap) fn fg_find_sp_step(pos:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  pos >= nb ? nb : (
    let c = fg_ub(buf_u64(cfg, 0), pos) in
    (c == 32 || c == 10) ? pos : (pos + 1)
  );

effect(mmap) fn fg_find_nl_step(pos:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  pos >= nb ? nb : (fg_ub(buf_u64(cfg, 0), pos) == 10 ? pos : (pos + 1));

effect(mmap, fs_ro, openat, read, close)
fn fg_is_mounted_under(path:int, mem:int) -> int =
  let mp = mem + 215808 in
  let mb = mem + 160000 in
  let cfg = mem + 216576 in
  let sc = mem + 151040 in
  let z0 = fg_put_mountinfo(mp) in
  let fd = sys_openat(0 - 100, mp + (z0 & 0), 0, 0) in
  fd < 0 ? 1 : (
    let nb = sys_read(fd, mb, 32768) in
    let cl = sys_close(fd) in
    nb <= 0 ? (1 + (cl & 0)) : (
      let pl = fg_cstr_len(path) in
      let z1 = buf_set_u64(cfg, 0, mb) + buf_set_u64(cfg, 8, nb) +
               buf_set_u64(cfg, 16, path) + buf_set_u64(cfg, 24, pl) +
               buf_set_u64(cfg, 32, sc) + buf_set_u64(cfg, 40, 0) in
      let u1 = iterate(fg_mnt_line_step, 512, 0, cfg) in
      buf_u64(cfg, 40) + ((cl + z1 + u1) & 0)
    )
  );

effect(mmap) fn fg_is_num_name(p:int, n:int, sc:int) -> int =
  n <= 0 ? 0 : (
    let z = buf_set_u64(sc, 0, p) + buf_set_u64(sc, 8, 0) in
    iterate(fg_dig_step, n, 1, sc) + (z & 0)
  );

effect(mmap, fs_ro) fn fg_chk_proc_link(pp:int, pl:int, lbuf:int, path:int, tlen:int, suf:int, sl:int, sc:int) -> int =
  let z0 = fg_cp_n(pp + pl, suf, sl, sc) + fg_sb(pp, pl + sl, 0) in
  let rn = sys_readlink(pp + (z0 & 0), lbuf, 1023) in
  rn <= 0 ? 0 : fg_starts_path(lbuf, rn, path, tlen, sc);

effect(mmap, fs_ro) fn fg_proc_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off + 19 >= nb ? nb : (
    let db = buf_u64(cfg, 0) in
    let rl = fg_u16(db, off + 16) in
    rl < 20 || off + rl > nb ? nb : (
      let np = db + off + 19 in
      let nl = fg_cstr_len(np) in
      let sc = buf_u64(cfg, 32) in
      let hit = fg_is_num_name(np, nl, sc) == 1 ? (
        let pp = buf_u64(cfg, 40) in
        let lbuf = buf_u64(cfg, 48) in
        let path = buf_u64(cfg, 16) in
        let tlen = buf_u64(cfg, 24) in
        let suf = buf_u64(cfg, 56) in
        let _p0 = fg_sb(pp, 0, 47) + fg_sb(pp, 1, 112) + fg_sb(pp, 2, 114) + fg_sb(pp, 3, 111) +
                  fg_sb(pp, 4, 99) + fg_sb(pp, 5, 47) + fg_cp_n(pp + 6, np, nl, sc) in
        let pl = 6 + nl in
        let _s1 = fg_sb(suf, 0, 47) + fg_sb(suf, 1, 99) + fg_sb(suf, 2, 119) + fg_sb(suf, 3, 100) in
        let h1 = fg_chk_proc_link(pp + (_p0 & 0), pl, lbuf, path, tlen, suf + (_s1 & 0), 4, sc) in
        let h2 = h1 == 1 ? 1 : (
          let _s2 = fg_sb(suf, 0, 47) + fg_sb(suf, 1, 114) + fg_sb(suf, 2, 111) + fg_sb(suf, 3, 111) + fg_sb(suf, 4, 116) in
          fg_chk_proc_link(pp, pl, lbuf, path, tlen, suf + (_s2 & 0), 5, sc)
        ) in
        h2
      ) : 0 in
      let z = hit == 1 ? buf_set_u64(cfg, 64, 1) : 0 in
      hit == 1 ? (nb + (z & 0)) : (off + rl + (z & 0))
    )
  );

effect(mmap, fs_ro, openat, close, getdents64)
fn fg_is_proc_ref(path:int, mem:int) -> int =
  let pdir = mem + 216064 in
  let db = mem + 192768 in
  let pp = mem + 210176 in
  let lbuf = mem + 209152 in
  let suf = mem + 216320 in
  let cfg = mem + 216576 in
  let sc = mem + 151040 in
  let z0 = fg_put_proc(pdir) in
  let fd = sys_openat(0 - 100, pdir + (z0 & 0), 65536, 0) in
  fd < 0 ? 1 : (
    let nb = sys_getdents64(fd, db, 16384) in
    let cl = sys_close(fd) in
    nb <= 0 ? (1 + (cl & 0)) : (
      let tlen = fg_cstr_len(path) in
      let z1 = buf_set_u64(cfg, 0, db) + buf_set_u64(cfg, 8, nb) +
               buf_set_u64(cfg, 16, path) + buf_set_u64(cfg, 24, tlen) +
               buf_set_u64(cfg, 32, sc) + buf_set_u64(cfg, 40, pp) +
               buf_set_u64(cfg, 48, lbuf) + buf_set_u64(cfg, 56, suf) +
               buf_set_u64(cfg, 64, 0) in
      let u1 = iterate(fg_proc_step, 512, 0, cfg) in
      buf_u64(cfg, 64) + ((cl + z1 + u1) & 0)
    )
  );

effect(mmap, fs_ro, openat, read, close)
fn fg_verify_rel_env(pub:int, commit40:int, mem:int) -> int =
  let epath = mem + 210688 in
  let ebuf = mem + 211200 in
  let ndl = mem + 215296 in
  let rn = mem + 216320 in
  let cfg = mem + 216576 in
  let sc = mem + 151040 in
  let z0 = fg_put_relenv(rn) + fg_put_commit_pfx(ndl) + fg_cp_n(ndl + 29, commit40, 40, sc) in
  let pl = fg_cstr_len(pub) in
  let _j = fg_join2(epath, pub, pl, rn + (z0 & 0), 11, sc) in
  let fd = sys_openat(0 - 100, epath + (_j & 0), 131072, 0) in
  fd < 0 ? 0 : (
    let nb = sys_read(fd, ebuf, 4096) in
    let cl = sys_close(fd) in
    nb < 69 ? (0 + (cl & 0)) : (
      fg_find_sub(ebuf, nb, ndl, 69, cfg, sc) >= 0 ? (1 + (cl & 0)) : (0 + (cl & 0))
    )
  );

effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, fork, execve, wait4, exit_group)
fn fg_fsgc_check_path(path:int, mem:int) -> int =
  let grc = fg_check_entrypoint_guard(path, mem) in
  grc == 78 ? (let w = sys_write(1, "FSGC_CHECK=BLOCKED_GUARD\n", 25) in 78 + (w & 0)) : (
    let sb = mem + 147600 in
    let lr = sys_lstat(path, sb) in
    lr == 0 && fg_s_is_lnk(sb) == 1 ? (
      let w = sys_write(1, "FSGC_CHECK=BLOCKED_SYMLINK\n", 27) in 79 + (w & 0)
    ) : (
      fg_is_mounted_under(path, mem) == 1 ? (
        let w = sys_write(1, "FSGC_CHECK=BLOCKED_MOUNT\n", 25) in 79 + (w & 0)
      ) : (
        fg_is_proc_ref(path, mem) == 1 ? (
          let w = sys_write(1, "FSGC_CHECK=BLOCKED_PROC\n", 24) in 79 + (w & 0)
        ) : (
          let w = sys_write(1, "FSGC_CHECK=SAFE\n", 16) in 0 + (w & 0)
        )
      )
    )
  );


effect(mmap, fs_ro, fs_rw, openat, read, close, getdents64, fork, execve, wait4, exit_group)
fn fg_stage_buf_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off + 19 >= nb ? nb : (
    let db = buf_u64(cfg, 0) in
    let rl = fg_u16(db, off + 16) in
    rl < 20 || off + rl > nb ? nb : (
      let np = db + off + 19 in
      let nl = fg_cstr_len(np) in
      let sc = buf_u64(cfg, 16) in
      let is_st = fg_is_stage_name(np, nl, sc) in
      let z = is_st == 1 ? (
        let mem = buf_u64(cfg, 24) in
        let cutoff = buf_u64(cfg, 32) in
        let rel = mem + 148256 in
        let cand = mem + 148512 in
        let pub = mem + 148896 in
        let sb = mem + 147600 in
        let _j1 = fg_join2(cand, rel, 27, np, nl, sc) in
        let _j2 = fg_join2(pub, rel, 27, np + 7, 40, sc) in
        let l1 = sys_lstat(cand, sb + (_j1 & 0)) in
        let ok1 = l1 == 0 && fg_s_is_dir(sb) == 1 ? 1 : 0 in
        let mt = buf_u64(sb, 88) in
        let ct = buf_u64(sb, 104) in
        let old = ok1 == 1 && mt < cutoff && ct < cutoff ? 1 : 0 in
        let l2 = old == 1 ? sys_lstat(pub, sb + (_j2 & 0)) : (0 - 1) in
        let ok2 = l2 == 0 && fg_s_is_dir(sb) == 1 ? 1 : 0 in
        let emp = ok2 == 1 ? fg_is_empty_dir(cand, mem + 149504, mem + 150000) : 0 in
        emp == 1 ? (
          let apply = buf_u64(mem, 217000) in
          apply == 0 ? (
            let ob = mem + 153000 in
            let olen = buf_u64(mem, 152104) in
            let p1 = fg_wr_scand(ob, olen) in
            let _c = fg_cp_n(ob + p1, np, nl, sc) in
            let p2 = fg_wr_zero_nl(ob, p1 + nl + (_c & 0)) in
            buf_set_u64(mem, 152104, p2) + buf_set_u64(mem, 152096, buf_u64(mem, 152096) + 1)
          ) : (
            let grc = fg_check_entrypoint_guard(cand, mem) in
            let ok_g = grc == 0 ? 1 : 0 in
            let ok_e = ok_g == 1 ? fg_verify_rel_env(pub, np + 7, mem) : 0 in
            let ok_m = ok_e == 1 && fg_is_mounted_under(cand, mem) == 0 ? 1 : 0 in
            let ok_p = ok_m == 1 && fg_is_proc_ref(cand, mem) == 0 ? 1 : 0 in
            let cfd = ok_p == 1 ? sys_openat(0 - 100, cand, 196608, 0) : (0 - 1) in
            let _ccl = cfd >= 0 ? sys_close(cfd) : 0 in
            let ur = cfd >= 0 ? sys_unlinkat(0 - 100, cand, 512) : (0 - 1) in
            ur == 0 ? (
              let ob = mem + 153000 in
              let olen = buf_u64(mem, 152104) in
              let p1 = fg_wr_srem(ob, olen) in
              let _c = fg_cp_n(ob + p1, np, nl, sc) in
              let p2 = fg_wr_zero_nl(ob, p1 + nl + (_c & 0)) in
              buf_set_u64(mem, 152104, p2) + buf_set_u64(mem, 152096, buf_u64(mem, 152096) + 1) + (_ccl & 0)
            ) : (
              grc == 78 ? buf_set_u64(mem, 217008, 78) : (0 + (_ccl & 0))
            )
          )
        ) : 0
      ) : 0 in
      off + rl + (z & 0)
    )
  );

effect(mmap) fn fg_wr_dec_f(b:int, o:int, v:int, sc:int) -> int =
  v <= 0 ? (let u = fg_sb(b, o, 48) in o + 1 + (u & 0)) : (
    let c0 = iterate(fg_dec_cnt_step, 16, v << 16, 0) in
    let nd = c0 & 65535 in
    let u0 = buf_set_u64(sc, 0, b) in
    let u1 = iterate(fg_dec_wr_step, nd, (v << 16) | (o + nd - 1), sc) in
    o + nd + ((u0 + u1) & 0)
  );

effect(mmap) fn fg_gen_buf_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off + 19 >= nb ? nb : (
    let db = buf_u64(cfg, 0) in
    let rl = fg_u16(db, off + 16) in
    rl < 20 || off + rl > nb ? nb : (
      let np = db + off + 19 in
      let nl = fg_cstr_len(np) in
      let mem = buf_u64(cfg, 16) in
      let z = (fg_is_hex40(np, nl) == 1 && fg_ub(db, off + 18) == 4) ?
        buf_set_u64(mem, 152112, buf_u64(mem, 152112) + 1) : 0 in
      off + rl + (z & 0)
    )
  );

effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, time, fork, execve, wait4, exit_group)
fn fg_do_fsgc(mem:int, apply:int) -> int =
  let sc = mem + 151040 in
  let lpath = mem + 148000 in let rpath = mem + 148256 in
  let gpath = mem + 148384 in let ts = mem + 147456 in
  let ob = mem + 153000 in let db = mem + 131072 in
  let cfg = mem + 150500 in
  let z0 = fg_put_lock_path(lpath) + fg_put_rel_dir(rpath) + fg_put_gen_dir(gpath) +
           buf_set_u64(mem, 152096, 0) + buf_set_u64(mem, 152104, 0) + buf_set_u64(mem, 152112, 0) + buf_set_u64(mem, 217000, apply) + buf_set_u64(mem, 217008, 0) in
  let lfd = sys_openat(0 - 100, lpath + (z0 & 0), 66, 384) in
  lfd < 0 ? 2 : (
    let fl = sys_flock(lfd, 6) in
    fl < 0 ? (
      let cl = sys_close(lfd) in
      let p1 = fg_wr_deferred(ob, 0) in
      let w = sys_write(1, ob, p1) in
      w == p1 ? (0 + (cl & 0)) : 1
    ) : (
      let _ct = sys_clock_gettime(0, ts) in
      let now = buf_u64(ts, 0) in
      let cutoff = now - 172800 + (_ct & 0) in
      let rfd = sys_openat(0 - 100, rpath, 65536, 0) in
      let rnb = rfd >= 0 ? sys_getdents64(rfd, db, 16384) : (0 - 1) in
      let _rcl = rfd >= 0 ? sys_close(rfd) : 0 in
      let _zr = buf_set_u64(cfg, 0, db) + buf_set_u64(cfg, 8, rnb > 0 ? rnb : 0) +
                buf_set_u64(cfg, 16, sc) + buf_set_u64(cfg, 24, mem) + buf_set_u64(cfg, 32, cutoff) in
      let _st = rnb > 0 ? iterate(fg_stage_buf_step, 128, 0, cfg) : 0 in
      let o1 = buf_u64(mem, 152104) + ((_rcl + _zr + _st) & 0) in
      let o2 = apply == 1 ? fg_wr_sres_app(ob, o1) : fg_wr_sres(ob, o1) in
      let o3 = fg_wr_dec_f(ob, o2, buf_u64(mem, 152096), sc) in
      let o4 = fg_wr_bytes(ob, o3) in
      let _z0 = fg_sb(ob, o4, 48) + fg_sb(ob, o4 + 1, 10) in
      let o5 = apply == 1 ? fg_wr_rres_app(ob, o4 + 2 + (_z0 & 0)) : fg_wr_rres(ob, o4 + 2 + (_z0 & 0)) in
      let gfd = sys_openat(0 - 100, gpath, 65536, 0) in
      let gnb = gfd >= 0 ? sys_getdents64(gfd, db, 16384) : (0 - 1) in
      let _gcl = gfd >= 0 ? sys_close(gfd) : 0 in
      let _zg = buf_set_u64(cfg, 0, db) + buf_set_u64(cfg, 8, gnb > 0 ? gnb : 0) + buf_set_u64(cfg, 16, mem) in
      let _gn = gnb > 0 ? iterate(fg_gen_buf_step, 64, 0, cfg) : 0 in
      let o6 = gfd < 0 ? (apply == 1 ? fg_wr_gres_app_s(ob, o5 + ((_gcl + _zg + _gn) & 0)) : fg_wr_gres_s(ob, o5 + ((_gcl + _zg + _gn) & 0))) : (
        let p = apply == 1 ? fg_wr_gres_app_p(ob, o5 + ((_gcl + _zg + _gn) & 0)) : fg_wr_gres_p(ob, o5 + ((_gcl + _zg + _gn) & 0)) in
        let p2 = fg_wr_dec_f(ob, p, buf_u64(mem, 152112), sc) in
        let _nl = fg_sb(ob, p2, 10) in
        p2 + 1 + (_nl & 0)
      ) in
      let o7 = apply == 1 ? fg_wr_ares_app(ob, o6) : fg_wr_ares(ob, o6) in
      let ul = sys_flock(lfd, 8) in
      let cl = sys_close(lfd) in
      let w = sys_write(1, ob, o7) in
      let gb = buf_u64(mem, 217008) in
      gb != 0 ? (gb + ((ul + cl + w) & 0)) : (w == o7 ? (0 + ((ul + cl) & 0)) : 1)
    )
  );


effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, time, fork, execve, wait4, exit_group)
fn fg_run_default_or_fsgc(argc:int, mem:int) -> int =
  let is_cp = argc >= 3 ? fg_eq_chkpath_flag(cli_argv_ptr(1)) : 0 in
  is_cp == 1 ? sys_exit(fg_fsgc_check_path(cli_argv_ptr(2), mem)) : (
  let is_fg = argc >= 2 ? fg_eq_fsgc_flag(cli_argv_ptr(1)) : 0 in
  is_fg == 1 ? (
    let ap = argc >= 3 ? fg_eq_apply_flag(cli_argv_ptr(2)) : 0 in
    sys_exit(fg_do_fsgc(mem, ap))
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
  );

effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, time, fork, execve, wait4, exit_group)
fn main() -> int =
  let mem = sys_mmap_rw(262144) in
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
    fg_run_default_or_fsgc(argc, mem)
    )
    )
  );
