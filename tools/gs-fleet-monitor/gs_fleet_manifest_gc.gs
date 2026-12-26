import "std/sha256.gs"
// tools/gs-fleet-monitor/gs_fleet_manifest_gc.gs
// Phase 5: Pure-GS Zero-Libc Fleet Runtime Inventory, Manifest & GC Classifier
// Read-only by default (safe on live production nodes).

/// Loads unsigned byte from buffer b at offset off.
effect(mmap) fn fg_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Stores byte val into buffer b at offset off.
effect(mmap) fn fg_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Loads 16-bit unsigned little-endian integer from buffer b at offset off.
effect(mmap) fn fg_u16(b:int, o:int) -> int = fg_ub(b, o) | (fg_ub(b, o + 1) << 8);

/// Iterate step performing dec cnt.
effect(mmap) fn fg_dec_cnt_step(acc:int, i:int, v:int) -> int =
  let cur = acc & 65535 in let rem = acc >> 16 in
  rem == 0 ? acc : ((rem / 10) << 16) | (cur + 1 + (i & 0));

/// Iterate step performing dec wr.
effect(mmap) fn fg_dec_wr_step(acc:int, i:int, cfg:int) -> int =
  let b = buf_u64(cfg, 0) in let pos = acc & 65535 in let rem = acc >> 16 in let u = fg_sb(b, pos, 48 + (rem % 10)) in
  ((rem / 10) << 16) | (pos - 1 + ((u + i) & 0));

/// Appends formatted output segment (dec) into buffer.
effect(mmap) fn fg_wr_dec(b:int, o:int, v:int) -> int =
  v <= 0 ? (let u = fg_sb(b, o, 48) in o + 1 + (u & 0)) : (
    let c0 = iterate(fg_dec_cnt_step, 16, v << 16, 0) in let nd = c0 & 65535 in let cfg = b + 0 in let sc = b + 4096 in
    let u0 = buf_set_u64(sc, 0, cfg) in let u1 = iterate(fg_dec_wr_step, nd, (v << 16) | (o + nd - 1), sc) in
    o + nd + ((u0 + u1) & 0)
  );

/// Iterate step performing cstr.
effect(mmap) fn fg_cstr_step(acc:int, i:int, p:int) -> int = acc >= 0 ? acc : (fg_ub(p, i) == 0 ? i : (0 - 1));

/// Fleet-manifest-gc helper: cstr len.
effect(mmap) fn fg_cstr_len(p:int) -> int =
  let r = iterate(fg_cstr_step, 256, 0 - 1, p) in
  r < 0 ? 256 : r;

/// Fleet-manifest-gc helper: ends elf.
effect(mmap) fn fg_ends_elf(p:int, len:int) -> int =
  len < 4 ? 0 : (
    fg_ub(p, len - 4) == 46 &&
    fg_ub(p, len - 3) == 101 &&
    fg_ub(p, len - 2) == 108 &&
    fg_ub(p, len - 1) == 102 ? 1 : 0
  );

/// Iterate step performing sub3.
effect(mmap) fn fg_sub3_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? 1 : (
    let p = buf_u64(cfg, 0) in let a = buf_u64(cfg, 8) in let b = buf_u64(cfg, 16) in let c = buf_u64(cfg, 24) in
    fg_ub(p, i) == a && fg_ub(p, i + 1) == b && fg_ub(p, i + 2) == c ? 1 : 0
  );

/// Fleet-manifest-gc helper: has sub3.
effect(mmap) fn fg_has_sub3(p:int, len:int, sc:int, a:int, b:int, c:int) -> int =
  len < 3 ? 0 : (
    let u0 = buf_set_u64(sc, 0, p) + buf_set_u64(sc, 8, a) +
             buf_set_u64(sc, 16, b) + buf_set_u64(sc, 24, c) in
    iterate(fg_sub3_step, len - 2, 0, sc) + (u0 & 0)
  );

/// Iterate step performing sub6.
effect(mmap) fn fg_sub6_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? 1 : (
    let p = buf_u64(cfg, 0) in let d = fg_ub(p, i + 7) in
    fg_ub(p, i) == 95 && fg_ub(p, i + 1) == 103 && fg_ub(p, i + 2) == 97 &&
    fg_ub(p, i + 3) == 116 && fg_ub(p, i + 4) == 101 && fg_ub(p, i + 5) == 95 &&
    fg_ub(p, i + 6) == 112 && d >= 48 && d <= 57 ? 1 : 0
  );

/// Returns 1 if predicate junk name holds, else 0.
effect(mmap) fn fg_is_junk_name(p:int, len:int, sc:int) -> int =
  // matches ".bak", ".tmp", or "_gate_p[0-9]" (policy-suite wave snapshots)
  fg_has_sub3(p, len, sc, 46, 98, 97) == 1 ? 1 :
  fg_has_sub3(p, len, sc, 46, 116, 109) == 1 ? 1 :
  (len >= 8 ? (let u0 = buf_set_u64(sc, 0, p) in iterate(fg_sub6_step, len - 7, 0, sc) + (u0 & 0)) : 0);

/// Matches NUL-terminated CLI flag for selftest.
effect(mmap) fn fg_eq_selftest(p:int) -> int =
  fg_ub(p, 0) == 45 && fg_ub(p, 1) == 45 && fg_ub(p, 2) == 115 &&
  fg_ub(p, 3) == 101 && fg_ub(p, 4) == 108 && fg_ub(p, 5) == 102 ? 1 : 0;

/// Writes constant string/path (dir path) into buffer.
effect(mmap) fn fg_put_dir_path(dst:int) -> int =
  // "/usr/local/libexec/gs"
  let c0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 117) + fg_sb(dst, 2, 115) + fg_sb(dst, 3, 114) in let c1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 108) + fg_sb(dst, 6, 111) + fg_sb(dst, 7, 99) in
  let c2 = fg_sb(dst, 8, 97) + fg_sb(dst, 9, 108) + fg_sb(dst, 10, 47) + fg_sb(dst, 11, 108) in let c3 = fg_sb(dst, 12, 105) + fg_sb(dst, 13, 98) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 120) in
  let c4 = fg_sb(dst, 16, 101) + fg_sb(dst, 17, 99) + fg_sb(dst, 18, 47) + fg_sb(dst, 19, 103) in let c5 = fg_sb(dst, 20, 115) + fg_sb(dst, 21, 0) in
  21 + ((c0 + c1 + c2 + c3 + c4 + c5) & 0);

/// Returns 1 if predicate dot holds, else 0.
effect(mmap) fn fg_is_dot(name:int) -> int = fg_ub(name, 0) == 46 && (fg_ub(name, 1) == 0 || (fg_ub(name, 1) == 46 && fg_ub(name, 2) == 0)) ? 1 : 0;

// State layout in st:
// +0: entries, +8: files, +16: dirs, +24: symlinks, +32: elf_cnt, +40: junk_elf, +48: junk_dirs
// cfg layout: +0: dbuf, +8: nbytes, +16: st, +24: sc
/// Iterate step performing scan buf.
effect(mmap) fn fg_scan_buf_step(off:int, i:int, cfg:int) -> int =
  let nbytes = buf_u64(cfg, 8) in
  off + 19 >= nbytes ? nbytes : (
    let dbuf = buf_u64(cfg, 0) in let reclen = fg_u16(dbuf, off + 16) in
    reclen < 20 || off + reclen > nbytes ? nbytes : (
      let dtype = fg_ub(dbuf, off + 18) in let np = dbuf + off + 19 in let st = buf_u64(cfg, 16) in let sc = buf_u64(cfg, 24) in
      let u = fg_is_dot(np) == 1 ? 0 : (
        let nlen = fg_cstr_len(np) in let is_elf = fg_ends_elf(np, nlen) in let is_junk = fg_is_junk_name(np, nlen, sc) in let e0 = buf_set_u64(st, 0, buf_u64(st, 0) + 1) in
        let e1 = dtype == 8 ? buf_set_u64(st, 8, buf_u64(st, 8) + 1) : 0 in let e2 = dtype == 4 ? buf_set_u64(st, 16, buf_u64(st, 16) + 1) : 0 in
        let e3 = dtype == 10 ? buf_set_u64(st, 24, buf_u64(st, 24) + 1) : 0 in let e4 = (dtype == 8 && is_elf == 1) ? buf_set_u64(st, 32, buf_u64(st, 32) + 1) : 0 in
        let e5 = (dtype == 8 && is_elf == 1 && is_junk == 1) ? buf_set_u64(st, 40, buf_u64(st, 40) + 1) : 0 in let e6 = (dtype == 4 && is_junk == 1) ? buf_set_u64(st, 48, buf_u64(st, 48) + 1) : 0 in
        (e0 + e1 + e2 + e3 + e4 + e5 + e6) & 0
      ) in
      off + reclen + ((u + i) & 0)
    )
  );

// lcfg layout: +0: fd, +8: dbuf, +16: st, +24: sc, +32: bcfg
/// Iterate step performing scan loop.
effect(mmap, fs_ro, openat, read, close, getdents64) fn fg_scan_loop_step(done:int, i:int, lcfg:int) -> int =
  done != 0 ? 1 : (
    let fd = buf_u64(lcfg, 0) in let dbuf = buf_u64(lcfg, 8) in let n = sys_getdents64(fd, dbuf, 65536) in
    n <= 0 ? 1 : (
      let bcfg = buf_u64(lcfg, 32) in
      let u0 = buf_set_u64(bcfg, 0, dbuf) + buf_set_u64(bcfg, 8, n) +
               buf_set_u64(bcfg, 16, buf_u64(lcfg, 16)) + buf_set_u64(bcfg, 24, buf_u64(lcfg, 24)) in
      let u1 = iterate(fg_scan_buf_step, 4096, 0, bcfg) in
      0 + ((u0 + u1 + i) & 0)
    )
  );

/// Fleet-manifest-gc helper: emit audit.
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
  let p7 = fg_wr_dec(ob, p6 + 11, buf_u64(st, 48)) in let u8 = fg_sb(ob, p7, 10) in
  p7 + 1 + ((u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8) & 0);

/// Fleet-manifest-gc helper: selftest.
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


/// Matches NUL-terminated CLI flag for guard flag.
effect(mmap) fn fg_eq_guard_flag(p:int) -> int =
  let a = (fg_ub(p, 0) == 45 && fg_ub(p, 1) == 45 && fg_ub(p, 2) == 103 && fg_ub(p, 3) == 117) ? 1 : 0 in let b = (fg_ub(p, 4) == 97 && fg_ub(p, 5) == 114 && fg_ub(p, 6) == 100 && fg_ub(p, 7) == 45) ? 1 : 0 in
  let c = (fg_ub(p, 8) == 100 && fg_ub(p, 9) == 101 && fg_ub(p, 10) == 108 && fg_ub(p, 11) == 101) ? 1 : 0 in let d = (fg_ub(p, 12) == 116 && fg_ub(p, 13) == 101 && fg_ub(p, 14) == 0) ? 1 : 0 in
  (a == 1 && b == 1 && c == 1 && d == 1) ? 1 : 0;

/// Writes constant string/path (guard bin) into buffer.
effect(mmap) fn fg_put_guard_bin(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 117) + fg_sb(dst, 2, 115) + fg_sb(dst, 3, 114) in let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 108) + fg_sb(dst, 6, 111) + fg_sb(dst, 7, 99) in
  let z2 = fg_sb(dst, 8, 97) + fg_sb(dst, 9, 108) + fg_sb(dst, 10, 47) + fg_sb(dst, 11, 108) in let z3 = fg_sb(dst, 12, 105) + fg_sb(dst, 13, 98) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 120) in
  let z4 = fg_sb(dst, 16, 101) + fg_sb(dst, 17, 99) + fg_sb(dst, 18, 47) + fg_sb(dst, 19, 103) in let z5 = fg_sb(dst, 20, 115) + fg_sb(dst, 21, 47) + fg_sb(dst, 22, 103) + fg_sb(dst, 23, 115) in
  let z6 = fg_sb(dst, 24, 95) + fg_sb(dst, 25, 101) + fg_sb(dst, 26, 110) + fg_sb(dst, 27, 116) in let z7 = fg_sb(dst, 28, 114) + fg_sb(dst, 29, 121) + fg_sb(dst, 30, 112) + fg_sb(dst, 31, 111) in
  let z8 = fg_sb(dst, 32, 105) + fg_sb(dst, 33, 110) + fg_sb(dst, 34, 116) + fg_sb(dst, 35, 95) in let z9 = fg_sb(dst, 36, 103) + fg_sb(dst, 37, 117) + fg_sb(dst, 38, 97) + fg_sb(dst, 39, 114) in
  let za = fg_sb(dst, 40, 100) + fg_sb(dst, 41, 46) + fg_sb(dst, 42, 101) + fg_sb(dst, 43, 108) in let zb = fg_sb(dst, 44, 102) + fg_sb(dst, 45, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + za + zb) & 0;

/// Writes constant string/path (check flag) into buffer.
effect(mmap) fn fg_put_check_flag(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 45) + fg_sb(dst, 1, 45) + fg_sb(dst, 2, 99) + fg_sb(dst, 3, 104) in let z1 = fg_sb(dst, 4, 101) + fg_sb(dst, 5, 99) + fg_sb(dst, 6, 107) + fg_sb(dst, 7, 45) in
  let z2 = fg_sb(dst, 8, 112) + fg_sb(dst, 9, 114) + fg_sb(dst, 10, 111) + fg_sb(dst, 11, 116) in
  let z3 = fg_sb(dst, 12, 101) + fg_sb(dst, 13, 99) + fg_sb(dst, 14, 116) + fg_sb(dst, 15, 101) in let z4 = fg_sb(dst, 16, 100) + fg_sb(dst, 17, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;

/// Runs fail-closed check for entrypoint guard.
effect(mmap, fork, execve, wait4, write, exit_group) fn fg_check_entrypoint_guard(cand:int, mem:int) -> int =
  let gbin = mem + 32768 in let cflg = mem + 32896 in let argv = mem + 33024 in let envp = mem + 33088 in let wstat = mem + 33152 in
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
        let st = buf_u64(wstat, 0) & 65535 in let sig = st & 127 in let ec = (st >> 8) & 255 in
        (sig != 0 ? 1 : ec) + (z & 0))));

/// Writes constant string/path (logger) into buffer.
effect(mmap) fn fg_put_logger(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 117) + fg_sb(dst, 2, 115) + fg_sb(dst, 3, 114) in let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 98) + fg_sb(dst, 6, 105) + fg_sb(dst, 7, 110) in
  let z2 = fg_sb(dst, 8, 47) + fg_sb(dst, 9, 108) + fg_sb(dst, 10, 111) + fg_sb(dst, 11, 103) in let z3 = fg_sb(dst, 12, 103) + fg_sb(dst, 13, 101) + fg_sb(dst, 14, 114) + fg_sb(dst, 15, 0) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes constant string/path (tflag) into buffer.
effect(mmap) fn fg_put_tflag(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 45) + fg_sb(dst, 1, 116) + fg_sb(dst, 2, 0) in
  (z0) & 0;

/// Writes constant string/path (tag) into buffer.
effect(mmap) fn fg_put_tag(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 97) + fg_sb(dst, 1, 117) + fg_sb(dst, 2, 116) + fg_sb(dst, 3, 111) in let z1 = fg_sb(dst, 4, 45) + fg_sb(dst, 5, 99) + fg_sb(dst, 6, 108) + fg_sb(dst, 7, 101) in
  let z2 = fg_sb(dst, 8, 97) + fg_sb(dst, 9, 110) + fg_sb(dst, 10, 117) + fg_sb(dst, 11, 112) in let z3 = fg_sb(dst, 12, 0) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes constant string/path (dd) into buffer.
effect(mmap) fn fg_put_dd(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 45) + fg_sb(dst, 1, 45) + fg_sb(dst, 2, 0) in
  (z0) & 0;

/// Writes constant string/path (msg1) into buffer.
effect(mmap) fn fg_put_msg1(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 114) + fg_sb(dst, 1, 111) + fg_sb(dst, 2, 117) + fg_sb(dst, 3, 116) in let z1 = fg_sb(dst, 4, 105) + fg_sb(dst, 5, 110) + fg_sb(dst, 6, 101) + fg_sb(dst, 7, 32) in
  let z2 = fg_sb(dst, 8, 115) + fg_sb(dst, 9, 116) + fg_sb(dst, 10, 111) + fg_sb(dst, 11, 114) in let z3 = fg_sb(dst, 12, 97) + fg_sb(dst, 13, 103) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 32) in
  let z4 = fg_sb(dst, 16, 109) + fg_sb(dst, 17, 97) + fg_sb(dst, 18, 105) + fg_sb(dst, 19, 110) in let z5 = fg_sb(dst, 20, 116) + fg_sb(dst, 21, 101) + fg_sb(dst, 22, 110) + fg_sb(dst, 23, 97) in
  let z6 = fg_sb(dst, 24, 110) + fg_sb(dst, 25, 99) + fg_sb(dst, 26, 101) + fg_sb(dst, 27, 32) in
  let z7 = fg_sb(dst, 28, 115) + fg_sb(dst, 29, 116) + fg_sb(dst, 30, 97) + fg_sb(dst, 31, 114) in let z8 = fg_sb(dst, 32, 116) + fg_sb(dst, 33, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

/// Writes constant string/path (apt) into buffer.
effect(mmap) fn fg_put_apt(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 117) + fg_sb(dst, 2, 115) + fg_sb(dst, 3, 114) in let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 98) + fg_sb(dst, 6, 105) + fg_sb(dst, 7, 110) in
  let z2 = fg_sb(dst, 8, 47) + fg_sb(dst, 9, 97) + fg_sb(dst, 10, 112) + fg_sb(dst, 11, 116) in let z3 = fg_sb(dst, 12, 45) + fg_sb(dst, 13, 103) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 116) in let z4 = fg_sb(dst, 16, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;

/// Writes constant string/path (clean) into buffer.
effect(mmap) fn fg_put_clean(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 99) + fg_sb(dst, 1, 108) + fg_sb(dst, 2, 101) + fg_sb(dst, 3, 97) in let z1 = fg_sb(dst, 4, 110) + fg_sb(dst, 5, 0) in
  (z0 + z1) & 0;

/// Writes constant string/path (jctl) into buffer.
effect(mmap) fn fg_put_jctl(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 117) + fg_sb(dst, 2, 115) + fg_sb(dst, 3, 114) in let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 98) + fg_sb(dst, 6, 105) + fg_sb(dst, 7, 110) in
  let z2 = fg_sb(dst, 8, 47) + fg_sb(dst, 9, 106) + fg_sb(dst, 10, 111) + fg_sb(dst, 11, 117) in let z3 = fg_sb(dst, 12, 114) + fg_sb(dst, 13, 110) + fg_sb(dst, 14, 97) + fg_sb(dst, 15, 108) in
  let z4 = fg_sb(dst, 16, 99) + fg_sb(dst, 17, 116) + fg_sb(dst, 18, 108) + fg_sb(dst, 19, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;

/// Writes constant string/path (vsz) into buffer.
effect(mmap) fn fg_put_vsz(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 45) + fg_sb(dst, 1, 45) + fg_sb(dst, 2, 118) + fg_sb(dst, 3, 97) in let z1 = fg_sb(dst, 4, 99) + fg_sb(dst, 5, 117) + fg_sb(dst, 6, 117) + fg_sb(dst, 7, 109) in
  let z2 = fg_sb(dst, 8, 45) + fg_sb(dst, 9, 115) + fg_sb(dst, 10, 105) + fg_sb(dst, 11, 122) in let z3 = fg_sb(dst, 12, 101) + fg_sb(dst, 13, 61) + fg_sb(dst, 14, 50) + fg_sb(dst, 15, 48) in
  let z4 = fg_sb(dst, 16, 48) + fg_sb(dst, 17, 77) + fg_sb(dst, 18, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;

/// Writes constant string/path (vtm) into buffer.
effect(mmap) fn fg_put_vtm(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 45) + fg_sb(dst, 1, 45) + fg_sb(dst, 2, 118) + fg_sb(dst, 3, 97) in let z1 = fg_sb(dst, 4, 99) + fg_sb(dst, 5, 117) + fg_sb(dst, 6, 117) + fg_sb(dst, 7, 109) in
  let z2 = fg_sb(dst, 8, 45) + fg_sb(dst, 9, 116) + fg_sb(dst, 10, 105) + fg_sb(dst, 11, 109) in let z3 = fg_sb(dst, 12, 101) + fg_sb(dst, 13, 61) + fg_sb(dst, 14, 55) + fg_sb(dst, 15, 100) in let z4 = fg_sb(dst, 16, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;

/// Writes constant string/path (nopgr) into buffer.
effect(mmap) fn fg_put_nopgr(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 45) + fg_sb(dst, 1, 45) + fg_sb(dst, 2, 110) + fg_sb(dst, 3, 111) in let z1 = fg_sb(dst, 4, 45) + fg_sb(dst, 5, 112) + fg_sb(dst, 6, 97) + fg_sb(dst, 7, 103) in
  let z2 = fg_sb(dst, 8, 101) + fg_sb(dst, 9, 114) + fg_sb(dst, 10, 0) in
  (z0 + z1 + z2) & 0;

/// Writes constant string/path (msg2) into buffer.
effect(mmap) fn fg_put_msg2(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 114) + fg_sb(dst, 1, 111) + fg_sb(dst, 2, 117) + fg_sb(dst, 3, 116) in let z1 = fg_sb(dst, 4, 105) + fg_sb(dst, 5, 110) + fg_sb(dst, 6, 101) + fg_sb(dst, 7, 32) in
  let z2 = fg_sb(dst, 8, 115) + fg_sb(dst, 9, 116) + fg_sb(dst, 10, 111) + fg_sb(dst, 11, 114) in let z3 = fg_sb(dst, 12, 97) + fg_sb(dst, 13, 103) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 32) in
  let z4 = fg_sb(dst, 16, 109) + fg_sb(dst, 17, 97) + fg_sb(dst, 18, 105) + fg_sb(dst, 19, 110) in let z5 = fg_sb(dst, 20, 116) + fg_sb(dst, 21, 101) + fg_sb(dst, 22, 110) + fg_sb(dst, 23, 97) in
  let z6 = fg_sb(dst, 24, 110) + fg_sb(dst, 25, 99) + fg_sb(dst, 26, 101) + fg_sb(dst, 27, 32) in let z7 = fg_sb(dst, 28, 99) + fg_sb(dst, 29, 111) + fg_sb(dst, 30, 109) + fg_sb(dst, 31, 112) in
  let z8 = fg_sb(dst, 32, 108) + fg_sb(dst, 33, 101) + fg_sb(dst, 34, 116) + fg_sb(dst, 35, 101) in let z9 = fg_sb(dst, 36, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0;

/// Matches NUL-terminated CLI flag for auto cleanup.
effect(mmap) fn fg_eq_auto_cleanup(p:int) -> int =
  let a = (fg_ub(p, 0) == 45 && fg_ub(p, 1) == 45 && fg_ub(p, 2) == 97 && fg_ub(p, 3) == 117) ? 1 : 0 in let b = (fg_ub(p, 4) == 116 && fg_ub(p, 5) == 111 && fg_ub(p, 6) == 45 && fg_ub(p, 7) == 99) ? 1 : 0 in
  let c = (fg_ub(p, 8) == 108 && fg_ub(p, 9) == 101 && fg_ub(p, 10) == 97 && fg_ub(p, 11) == 110) ? 1 : 0 in let d = (fg_ub(p, 12) == 117 && fg_ub(p, 13) == 112 && fg_ub(p, 14) == 0) ? 1 : 0 in
  (a == 1 && b == 1 && c == 1 && d == 1) ? 1 : 0;

/// Runs argv workflow.
effect(mmap, fork, execve, wait4, exit_group) fn fg_run_argv(bin:int, argv:int, envp:int, wstat:int) -> int =
  let z = buf_set_u64(wstat, 0, 0) in let pid = sys_fork() in
  pid < 0 ? (1 + (z & 0)) : (
    pid == 0 ? (
      let er = sys_execve(bin, argv, envp) in
      sys_exit(er < 0 ? 127 : 126)
    ) : (
      let wr = sys_wait4(pid, wstat, 0, 0) in
      wr < 0 ? (1 + (z & 0)) : (
        let st = buf_u64(wstat, 0) & 65535 in let sig = st & 127 in let ec = (st >> 8) & 255 in
        (sig != 0 ? 128 + sig : ec) + (z & 0))));

/// Executes auto cleanup subcommand handler.
effect(mmap, fork, execve, wait4, exit_group) fn fg_do_auto_cleanup(mem:int) -> int =
  let envp = mem + 33344 in let wstat = mem + 33408 in let argv = mem + 33472 in let b0 = mem + 34048 in let b1 = mem + 34176 in
  let b2 = mem + 34304 in let b3 = mem + 34432 in let b4 = mem + 34560 in let b5 = mem + 34688 in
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


/// Matches NUL-terminated CLI flag for fsgc flag.
effect(mmap) fn fg_eq_fsgc_flag(p:int) -> int =
  (fg_ub(p, 0) == 45 && fg_ub(p, 1) == 45 && fg_ub(p, 2) == 102 && fg_ub(p, 3) == 108 && fg_ub(p, 4) == 101 && fg_ub(p, 5) == 101 && fg_ub(p, 6) == 116 && fg_ub(p, 7) == 45 && fg_ub(p, 8) == 115 && fg_ub(p, 9) == 116 && fg_ub(p, 10) == 111 && fg_ub(p, 11) == 114 && fg_ub(p, 12) == 97 && fg_ub(p, 13) == 103 && fg_ub(p, 14) == 101 && fg_ub(p, 15) == 45 && fg_ub(p, 16) == 103 && fg_ub(p, 17) == 99 && fg_ub(p, 18) == 0) ? 1 : 0;

/// Writes constant string/path (lock path) into buffer.
effect(mmap) fn fg_put_lock_path(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 114) + fg_sb(dst, 2, 117) + fg_sb(dst, 3, 110) in let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 109) + fg_sb(dst, 6, 99) + fg_sb(dst, 7, 112) in
  let z2 = fg_sb(dst, 8, 45) + fg_sb(dst, 9, 119) + fg_sb(dst, 10, 101) + fg_sb(dst, 11, 98) in let z3 = fg_sb(dst, 12, 97) + fg_sb(dst, 13, 103) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 110) in
  let z4 = fg_sb(dst, 16, 116) + fg_sb(dst, 17, 115) + fg_sb(dst, 18, 47) + fg_sb(dst, 19, 105) in let z5 = fg_sb(dst, 20, 109) + fg_sb(dst, 21, 109) + fg_sb(dst, 22, 117) + fg_sb(dst, 23, 116) in
  let z6 = fg_sb(dst, 24, 97) + fg_sb(dst, 25, 98) + fg_sb(dst, 26, 108) + fg_sb(dst, 27, 101) in let z7 = fg_sb(dst, 28, 45) + fg_sb(dst, 29, 114) + fg_sb(dst, 30, 111) + fg_sb(dst, 31, 108) in
  let z8 = fg_sb(dst, 32, 108) + fg_sb(dst, 33, 111) + fg_sb(dst, 34, 117) + fg_sb(dst, 35, 116) in
  let z9 = fg_sb(dst, 36, 46) + fg_sb(dst, 37, 108) + fg_sb(dst, 38, 111) + fg_sb(dst, 39, 99) in let z10 = fg_sb(dst, 40, 107) + fg_sb(dst, 41, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

/// Writes constant string/path (rel dir) into buffer.
effect(mmap) fn fg_put_rel_dir(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 111) + fg_sb(dst, 2, 112) + fg_sb(dst, 3, 116) in let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 109) + fg_sb(dst, 6, 99) + fg_sb(dst, 7, 112) in
  let z2 = fg_sb(dst, 8, 45) + fg_sb(dst, 9, 119) + fg_sb(dst, 10, 101) + fg_sb(dst, 11, 98) in let z3 = fg_sb(dst, 12, 97) + fg_sb(dst, 13, 103) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 110) in
  let z4 = fg_sb(dst, 16, 116) + fg_sb(dst, 17, 115) + fg_sb(dst, 18, 47) + fg_sb(dst, 19, 114) in let z5 = fg_sb(dst, 20, 101) + fg_sb(dst, 21, 108) + fg_sb(dst, 22, 101) + fg_sb(dst, 23, 97) in
  let z6 = fg_sb(dst, 24, 115) + fg_sb(dst, 25, 101) + fg_sb(dst, 26, 115) + fg_sb(dst, 27, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;

/// Writes constant string/path (gen dir) into buffer.
effect(mmap) fn fg_put_gen_dir(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 118) + fg_sb(dst, 2, 97) + fg_sb(dst, 3, 114) in let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 116) + fg_sb(dst, 6, 109) + fg_sb(dst, 7, 112) in
  let z2 = fg_sb(dst, 8, 47) + fg_sb(dst, 9, 109) + fg_sb(dst, 10, 99) + fg_sb(dst, 11, 112) in let z3 = fg_sb(dst, 12, 45) + fg_sb(dst, 13, 119) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 98) in
  let z4 = fg_sb(dst, 16, 97) + fg_sb(dst, 17, 103) + fg_sb(dst, 18, 101) + fg_sb(dst, 19, 110) in let z5 = fg_sb(dst, 20, 116) + fg_sb(dst, 21, 115) + fg_sb(dst, 22, 47) + fg_sb(dst, 23, 99) in
  let z6 = fg_sb(dst, 24, 111) + fg_sb(dst, 25, 110) + fg_sb(dst, 26, 116) + fg_sb(dst, 27, 114) in let z7 = fg_sb(dst, 28, 111) + fg_sb(dst, 29, 108) + fg_sb(dst, 30, 45) + fg_sb(dst, 31, 112) in
  let z8 = fg_sb(dst, 32, 108) + fg_sb(dst, 33, 97) + fg_sb(dst, 34, 110) + fg_sb(dst, 35, 101) in let z9 = fg_sb(dst, 36, 47) + fg_sb(dst, 37, 103) + fg_sb(dst, 38, 101) + fg_sb(dst, 39, 110) in
  let z10 = fg_sb(dst, 40, 101) + fg_sb(dst, 41, 114) + fg_sb(dst, 42, 97) + fg_sb(dst, 43, 116) in
  let z11 = fg_sb(dst, 44, 105) + fg_sb(dst, 45, 111) + fg_sb(dst, 46, 110) + fg_sb(dst, 47, 115) in let z12 = fg_sb(dst, 48, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

/// Writes constant string/path (mountinfo) into buffer.
effect(mmap) fn fg_put_mountinfo(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 112) + fg_sb(dst, 2, 114) + fg_sb(dst, 3, 111) in let z1 = fg_sb(dst, 4, 99) + fg_sb(dst, 5, 47) + fg_sb(dst, 6, 115) + fg_sb(dst, 7, 101) in
  let z2 = fg_sb(dst, 8, 108) + fg_sb(dst, 9, 102) + fg_sb(dst, 10, 47) + fg_sb(dst, 11, 109) in let z3 = fg_sb(dst, 12, 111) + fg_sb(dst, 13, 117) + fg_sb(dst, 14, 110) + fg_sb(dst, 15, 116) in
  let z4 = fg_sb(dst, 16, 105) + fg_sb(dst, 17, 110) + fg_sb(dst, 18, 102) + fg_sb(dst, 19, 111) in let z5 = fg_sb(dst, 20, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5) & 0;

/// Appends formatted output segment (deferred) into buffer.
effect(mmap) fn fg_wr_deferred(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 83) + fg_sb(ob, o + 1, 84) + fg_sb(ob, o + 2, 79) + fg_sb(ob, o + 3, 82) in let z1 = fg_sb(ob, o + 4, 65) + fg_sb(ob, o + 5, 71) + fg_sb(ob, o + 6, 69) + fg_sb(ob, o + 7, 95) in
  let z2 = fg_sb(ob, o + 8, 71) + fg_sb(ob, o + 9, 67) + fg_sb(ob, o + 10, 95) + fg_sb(ob, o + 11, 68) in let z3 = fg_sb(ob, o + 12, 69) + fg_sb(ob, o + 13, 70) + fg_sb(ob, o + 14, 69) + fg_sb(ob, o + 15, 82) in
  let z4 = fg_sb(ob, o + 16, 82) + fg_sb(ob, o + 17, 69) + fg_sb(ob, o + 18, 68) + fg_sb(ob, o + 19, 32) in let z5 = fg_sb(ob, o + 20, 102) + fg_sb(ob, o + 21, 108) + fg_sb(ob, o + 22, 101) + fg_sb(ob, o + 23, 101) in
  let z6 = fg_sb(ob, o + 24, 116) + fg_sb(ob, o + 25, 32) + fg_sb(ob, o + 26, 114) + fg_sb(ob, o + 27, 111) in let z7 = fg_sb(ob, o + 28, 108) + fg_sb(ob, o + 29, 108) + fg_sb(ob, o + 30, 111) + fg_sb(ob, o + 31, 117) in
  let z8 = fg_sb(ob, o + 32, 116) + fg_sb(ob, o + 33, 32) + fg_sb(ob, o + 34, 108) + fg_sb(ob, o + 35, 111) in let z9 = fg_sb(ob, o + 36, 99) + fg_sb(ob, o + 37, 107) + fg_sb(ob, o + 38, 32) + fg_sb(ob, o + 39, 98) in
  let z10 = fg_sb(ob, o + 40, 117) + fg_sb(ob, o + 41, 115) + fg_sb(ob, o + 42, 121) + fg_sb(ob, o + 43, 10) in
  o + 44 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0);

/// Appends formatted output segment (scand) into buffer.
effect(mmap) fn fg_wr_scand(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 83) + fg_sb(ob, o + 1, 84) + fg_sb(ob, o + 2, 65) + fg_sb(ob, o + 3, 71) in let z1 = fg_sb(ob, o + 4, 69) + fg_sb(ob, o + 5, 95) + fg_sb(ob, o + 6, 67) + fg_sb(ob, o + 7, 65) in
  let z2 = fg_sb(ob, o + 8, 78) + fg_sb(ob, o + 9, 68) + fg_sb(ob, o + 10, 73) + fg_sb(ob, o + 11, 68) in let z3 = fg_sb(ob, o + 12, 65) + fg_sb(ob, o + 13, 84) + fg_sb(ob, o + 14, 69) + fg_sb(ob, o + 15, 32) in
  o + 16 + ((z0 + z1 + z2 + z3) & 0);

/// Appends formatted output segment (sres) into buffer.
effect(mmap) fn fg_wr_sres(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 83) + fg_sb(ob, o + 1, 84) + fg_sb(ob, o + 2, 65) + fg_sb(ob, o + 3, 71) in let z1 = fg_sb(ob, o + 4, 69) + fg_sb(ob, o + 5, 95) + fg_sb(ob, o + 6, 82) + fg_sb(ob, o + 7, 69) in
  let z2 = fg_sb(ob, o + 8, 83) + fg_sb(ob, o + 9, 85) + fg_sb(ob, o + 10, 76) + fg_sb(ob, o + 11, 84) in let z3 = fg_sb(ob, o + 12, 32) + fg_sb(ob, o + 13, 100) + fg_sb(ob, o + 14, 114) + fg_sb(ob, o + 15, 121) in
  let z4 = fg_sb(ob, o + 16, 45) + fg_sb(ob, o + 17, 114) + fg_sb(ob, o + 18, 117) + fg_sb(ob, o + 19, 110) in let z5 = fg_sb(ob, o + 20, 32) + fg_sb(ob, o + 21, 99) + fg_sb(ob, o + 22, 111) + fg_sb(ob, o + 23, 117) in
  let z6 = fg_sb(ob, o + 24, 110) + fg_sb(ob, o + 25, 116) + fg_sb(ob, o + 26, 32) in
  o + 27 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0);

/// Appends formatted output segment (bytes) into buffer.
effect(mmap) fn fg_wr_bytes(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 32) + fg_sb(ob, o + 1, 98) + fg_sb(ob, o + 2, 121) + fg_sb(ob, o + 3, 116) in let z1 = fg_sb(ob, o + 4, 101) + fg_sb(ob, o + 5, 115) + fg_sb(ob, o + 6, 32) in
  o + 7 + ((z0 + z1) & 0);

/// Appends formatted output segment (rres) into buffer.
effect(mmap) fn fg_wr_rres(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 82) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 76) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 65) + fg_sb(ob, o + 5, 83) + fg_sb(ob, o + 6, 69) + fg_sb(ob, o + 7, 95) in
  let z2 = fg_sb(ob, o + 8, 82) + fg_sb(ob, o + 9, 69) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 85) in let z3 = fg_sb(ob, o + 12, 76) + fg_sb(ob, o + 13, 84) + fg_sb(ob, o + 14, 32) + fg_sb(ob, o + 15, 100) in
  let z4 = fg_sb(ob, o + 16, 114) + fg_sb(ob, o + 17, 121) + fg_sb(ob, o + 18, 45) + fg_sb(ob, o + 19, 114) in let z5 = fg_sb(ob, o + 20, 117) + fg_sb(ob, o + 21, 110) + fg_sb(ob, o + 22, 32) + fg_sb(ob, o + 23, 99) in
  let z6 = fg_sb(ob, o + 24, 111) + fg_sb(ob, o + 25, 117) + fg_sb(ob, o + 26, 110) + fg_sb(ob, o + 27, 116) in let z7 = fg_sb(ob, o + 28, 32) + fg_sb(ob, o + 29, 48) + fg_sb(ob, o + 30, 32) + fg_sb(ob, o + 31, 98) in
  let z8 = fg_sb(ob, o + 32, 121) + fg_sb(ob, o + 33, 116) + fg_sb(ob, o + 34, 101) + fg_sb(ob, o + 35, 115) in let z9 = fg_sb(ob, o + 36, 32) + fg_sb(ob, o + 37, 48) + fg_sb(ob, o + 38, 10) in
  o + 39 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0);

/// Appends formatted output segment (gres p) into buffer.
effect(mmap) fn fg_wr_gres_p(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 71) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 78) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 65) + fg_sb(ob, o + 6, 84) + fg_sb(ob, o + 7, 73) in
  let z2 = fg_sb(ob, o + 8, 79) + fg_sb(ob, o + 9, 78) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 95) in let z3 = fg_sb(ob, o + 12, 82) + fg_sb(ob, o + 13, 69) + fg_sb(ob, o + 14, 83) + fg_sb(ob, o + 15, 85) in
  let z4 = fg_sb(ob, o + 16, 76) + fg_sb(ob, o + 17, 84) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 100) in let z5 = fg_sb(ob, o + 20, 114) + fg_sb(ob, o + 21, 121) + fg_sb(ob, o + 22, 45) + fg_sb(ob, o + 23, 114) in
  let z6 = fg_sb(ob, o + 24, 117) + fg_sb(ob, o + 25, 110) + fg_sb(ob, o + 26, 32) + fg_sb(ob, o + 27, 99) in let z7 = fg_sb(ob, o + 28, 111) + fg_sb(ob, o + 29, 117) + fg_sb(ob, o + 30, 110) + fg_sb(ob, o + 31, 116) in
  let z8 = fg_sb(ob, o + 32, 32) + fg_sb(ob, o + 33, 48) + fg_sb(ob, o + 34, 32) + fg_sb(ob, o + 35, 98) in let z9 = fg_sb(ob, o + 36, 121) + fg_sb(ob, o + 37, 116) + fg_sb(ob, o + 38, 101) + fg_sb(ob, o + 39, 115) in
  let z10 = fg_sb(ob, o + 40, 32) + fg_sb(ob, o + 41, 48) + fg_sb(ob, o + 42, 32) + fg_sb(ob, o + 43, 107) in let z11 = fg_sb(ob, o + 44, 101) + fg_sb(ob, o + 45, 112) + fg_sb(ob, o + 46, 116) + fg_sb(ob, o + 47, 32) in
  o + 48 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0);

/// Appends formatted output segment (gres s) into buffer.
effect(mmap) fn fg_wr_gres_s(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 71) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 78) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 65) + fg_sb(ob, o + 6, 84) + fg_sb(ob, o + 7, 73) in
  let z2 = fg_sb(ob, o + 8, 79) + fg_sb(ob, o + 9, 78) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 95) in let z3 = fg_sb(ob, o + 12, 82) + fg_sb(ob, o + 13, 69) + fg_sb(ob, o + 14, 83) + fg_sb(ob, o + 15, 85) in
  let z4 = fg_sb(ob, o + 16, 76) + fg_sb(ob, o + 17, 84) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 115) in let z5 = fg_sb(ob, o + 20, 107) + fg_sb(ob, o + 21, 105) + fg_sb(ob, o + 22, 112) + fg_sb(ob, o + 23, 112) in
  let z6 = fg_sb(ob, o + 24, 101) + fg_sb(ob, o + 25, 100) + fg_sb(ob, o + 26, 32) + fg_sb(ob, o + 27, 109) in let z7 = fg_sb(ob, o + 28, 105) + fg_sb(ob, o + 29, 115) + fg_sb(ob, o + 30, 115) + fg_sb(ob, o + 31, 105) in
  let z8 = fg_sb(ob, o + 32, 110) + fg_sb(ob, o + 33, 103) + fg_sb(ob, o + 34, 10) in
  o + 35 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0);

/// Appends formatted output segment (ares) into buffer.
effect(mmap) fn fg_wr_ares(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 65) + fg_sb(ob, o + 1, 80) + fg_sb(ob, o + 2, 75) + fg_sb(ob, o + 3, 95) in let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 69) + fg_sb(ob, o + 6, 83) + fg_sb(ob, o + 7, 85) in
  let z2 = fg_sb(ob, o + 8, 76) + fg_sb(ob, o + 9, 84) + fg_sb(ob, o + 10, 32) + fg_sb(ob, o + 11, 100) in let z3 = fg_sb(ob, o + 12, 114) + fg_sb(ob, o + 13, 121) + fg_sb(ob, o + 14, 45) + fg_sb(ob, o + 15, 114) in
  let z4 = fg_sb(ob, o + 16, 117) + fg_sb(ob, o + 17, 110) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 99) in let z5 = fg_sb(ob, o + 20, 111) + fg_sb(ob, o + 21, 117) + fg_sb(ob, o + 22, 110) + fg_sb(ob, o + 23, 116) in
  let z6 = fg_sb(ob, o + 24, 32) + fg_sb(ob, o + 25, 48) + fg_sb(ob, o + 26, 32) + fg_sb(ob, o + 27, 98) in let z7 = fg_sb(ob, o + 28, 121) + fg_sb(ob, o + 29, 116) + fg_sb(ob, o + 30, 101) + fg_sb(ob, o + 31, 115) in
  let z8 = fg_sb(ob, o + 32, 32) + fg_sb(ob, o + 33, 48) + fg_sb(ob, o + 34, 10) in
  o + 35 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0);

/// Appends formatted output segment (zero nl) into buffer.
effect(mmap) fn fg_wr_zero_nl(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 32) + fg_sb(ob, o + 1, 48) + fg_sb(ob, o + 2, 10) in
  o + 3 + ((z0) & 0);

/// Returns 1 if predicate hex holds, else 0.
effect(mmap) fn fg_is_hex(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

/// Returns 1 if predicate dig holds, else 0.
effect(mmap) fn fg_is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

/// Iterate step performing hex40.
effect(mmap) fn fg_hex40_step(acc:int, i:int, p:int) -> int = acc == 0 ? 0 : fg_is_hex(fg_ub(p, i));

/// Returns 1 if predicate hex40 holds, else 0.
effect(mmap) fn fg_is_hex40(p:int, len:int) -> int = len == 40 ? iterate(fg_hex40_step, 40, 1, p) : 0;

/// Iterate step performing dig.
effect(mmap) fn fg_dig_step(acc:int, i:int, cfg:int) -> int =
  let p = buf_u64(cfg, 0) in let off = buf_u64(cfg, 8) in
  acc == 0 ? 0 : fg_is_dig(fg_ub(p, off + i));

/// Returns 1 if predicate stage name holds, else 0.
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

/// Iterate step performing cp.
effect(mmap) fn fg_cp_step(acc:int, i:int, cfg:int) -> int =
  let dst = buf_u64(cfg, 0) in let src = buf_u64(cfg, 8) in let z = fg_sb(dst, i, fg_ub(src, i)) in
  acc + (z & 0);

/// Fleet-manifest-gc helper: cp n.
effect(mmap) fn fg_cp_n(dst:int, src:int, n:int, sc:int) -> int =
  n <= 0 ? 0 : (
    let z0 = buf_set_u64(sc, 0, dst) + buf_set_u64(sc, 8, src) in let z1 = iterate(fg_cp_step, n, 0, sc) in
    (z0 + z1) & 0
  );

/// Fleet-manifest-gc helper: join2.
effect(mmap) fn fg_join2(dst:int, a:int, al:int, b:int, bl:int, sc:int) -> int =
  let z0 = fg_cp_n(dst, a, al, sc) in let z1 = fg_sb(dst, al, 47) in let z2 = fg_cp_n(dst + al + 1, b, bl, sc) in let z3 = fg_sb(dst + al + 1 + bl, 0, 0) in
  al + 1 + bl + ((z0 + z1 + z2 + z3) & 0);

/// Iterate step performing empty buf.
effect(mmap) fn fg_empty_buf_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off + 19 >= nb ? nb : (
    let db = buf_u64(cfg, 0) in let rl = fg_u16(db, off + 16) in
    rl < 20 || off + rl > nb ? nb : (
      let np = db + off + 19 in
      fg_is_dot(np) == 1 ? (off + rl) : (
        let z = buf_set_u64(cfg, 16, 1) in
        nb + (z & 0)
      )
    )
  );

/// Returns 1 if predicate empty dir holds, else 0.
effect(mmap, fs_ro, openat, close, getdents64) fn fg_is_empty_dir(path:int, dbuf:int, cfg:int) -> int =
  let fd = sys_openat(0 - 100, path, 65536, 0) in
  fd < 0 ? 0 : (
    let nb = sys_getdents64(fd, dbuf, 4096) in let cl = sys_close(fd) in
    nb < 0 ? (0 + (cl & 0)) : (
      let z0 = buf_set_u64(cfg, 0, dbuf) + buf_set_u64(cfg, 8, nb) + buf_set_u64(cfg, 16, 0) in let u1 = iterate(fg_empty_buf_step, 16, 0, cfg) in
      (buf_u64(cfg, 16) == 0 ? 1 : 0) + ((cl + z0 + u1) & 0)
    )
  );

/// Returns 1 if stat mode matches dir, else 0.
effect(mmap) fn fg_s_is_dir(st:int) -> int = ((buf_u64(st, 24) & 65535) & 61440) == 16384 ? 1 : 0;

/// Matches NUL-terminated CLI flag for apply flag.
effect(mmap) fn fg_eq_apply_flag(p:int) -> int = (fg_ub(p, 0) == 45 && fg_ub(p, 1) == 45 && fg_ub(p, 2) == 97 && fg_ub(p, 3) == 112 && fg_ub(p, 4) == 112 && fg_ub(p, 5) == 108 && fg_ub(p, 6) == 121 && fg_ub(p, 7) == 0) ? 1 : 0;

/// Matches NUL-terminated CLI flag for chkpath flag.
effect(mmap) fn fg_eq_chkpath_flag(p:int) -> int =
  (fg_ub(p, 0) == 45 && fg_ub(p, 1) == 45 && fg_ub(p, 2) == 102 && fg_ub(p, 3) == 115 && fg_ub(p, 4) == 103 && fg_ub(p, 5) == 99 && fg_ub(p, 6) == 45 && fg_ub(p, 7) == 99 && fg_ub(p, 8) == 104 && fg_ub(p, 9) == 101 && fg_ub(p, 10) == 99 && fg_ub(p, 11) == 107 && fg_ub(p, 12) == 45 && fg_ub(p, 13) == 112 && fg_ub(p, 14) == 97 && fg_ub(p, 15) == 116 && fg_ub(p, 16) == 104 && fg_ub(p, 17) == 0) ? 1 : 0;

/// Writes constant string/path (proc) into buffer.
effect(mmap) fn fg_put_proc(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 112) + fg_sb(dst, 2, 114) + fg_sb(dst, 3, 111) in let z1 = fg_sb(dst, 4, 99) + fg_sb(dst, 5, 0) in
  (z0 + z1) & 0;

/// Writes constant string/path (relenv) into buffer.
effect(mmap) fn fg_put_relenv(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 114) + fg_sb(dst, 1, 101) + fg_sb(dst, 2, 108) + fg_sb(dst, 3, 101) in let z1 = fg_sb(dst, 4, 97) + fg_sb(dst, 5, 115) + fg_sb(dst, 6, 101) + fg_sb(dst, 7, 46) in
  let z2 = fg_sb(dst, 8, 101) + fg_sb(dst, 9, 110) + fg_sb(dst, 10, 118) + fg_sb(dst, 11, 0) in
  (z0 + z1 + z2) & 0;

/// Writes constant string/path (commit pfx) into buffer.
effect(mmap) fn fg_put_commit_pfx(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 77) + fg_sb(dst, 1, 67) + fg_sb(dst, 2, 80) + fg_sb(dst, 3, 95) in let z1 = fg_sb(dst, 4, 87) + fg_sb(dst, 5, 69) + fg_sb(dst, 6, 66) + fg_sb(dst, 7, 65) in
  let z2 = fg_sb(dst, 8, 71) + fg_sb(dst, 9, 69) + fg_sb(dst, 10, 78) + fg_sb(dst, 11, 84) in let z3 = fg_sb(dst, 12, 83) + fg_sb(dst, 13, 95) + fg_sb(dst, 14, 82) + fg_sb(dst, 15, 69) in
  let z4 = fg_sb(dst, 16, 76) + fg_sb(dst, 17, 69) + fg_sb(dst, 18, 65) + fg_sb(dst, 19, 83) in let z5 = fg_sb(dst, 20, 69) + fg_sb(dst, 21, 95) + fg_sb(dst, 22, 67) + fg_sb(dst, 23, 79) in
  let z6 = fg_sb(dst, 24, 77) + fg_sb(dst, 25, 77) + fg_sb(dst, 26, 73) + fg_sb(dst, 27, 84) in let z7 = fg_sb(dst, 28, 61) + fg_sb(dst, 29, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

/// Appends formatted output segment (srem) into buffer.
effect(mmap) fn fg_wr_srem(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 83) + fg_sb(ob, o + 1, 84) + fg_sb(ob, o + 2, 65) + fg_sb(ob, o + 3, 71) in let z1 = fg_sb(ob, o + 4, 69) + fg_sb(ob, o + 5, 95) + fg_sb(ob, o + 6, 82) + fg_sb(ob, o + 7, 69) in
  let z2 = fg_sb(ob, o + 8, 77) + fg_sb(ob, o + 9, 79) + fg_sb(ob, o + 10, 86) + fg_sb(ob, o + 11, 69) in let z3 = fg_sb(ob, o + 12, 68) + fg_sb(ob, o + 13, 32) in
  o + 14 + ((z0 + z1 + z2 + z3) & 0);

/// Appends formatted output segment (sres app) into buffer.
effect(mmap) fn fg_wr_sres_app(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 83) + fg_sb(ob, o + 1, 84) + fg_sb(ob, o + 2, 65) + fg_sb(ob, o + 3, 71) in let z1 = fg_sb(ob, o + 4, 69) + fg_sb(ob, o + 5, 95) + fg_sb(ob, o + 6, 82) + fg_sb(ob, o + 7, 69) in
  let z2 = fg_sb(ob, o + 8, 83) + fg_sb(ob, o + 9, 85) + fg_sb(ob, o + 10, 76) + fg_sb(ob, o + 11, 84) in let z3 = fg_sb(ob, o + 12, 32) + fg_sb(ob, o + 13, 97) + fg_sb(ob, o + 14, 112) + fg_sb(ob, o + 15, 112) in
  let z4 = fg_sb(ob, o + 16, 108) + fg_sb(ob, o + 17, 105) + fg_sb(ob, o + 18, 101) + fg_sb(ob, o + 19, 100) in let z5 = fg_sb(ob, o + 20, 32) + fg_sb(ob, o + 21, 99) + fg_sb(ob, o + 22, 111) + fg_sb(ob, o + 23, 117) in
  let z6 = fg_sb(ob, o + 24, 110) + fg_sb(ob, o + 25, 116) + fg_sb(ob, o + 26, 32) in
  o + 27 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0);

/// Appends formatted output segment (rres app) into buffer.
effect(mmap) fn fg_wr_rres_app(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 82) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 76) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 65) + fg_sb(ob, o + 5, 83) + fg_sb(ob, o + 6, 69) + fg_sb(ob, o + 7, 95) in
  let z2 = fg_sb(ob, o + 8, 82) + fg_sb(ob, o + 9, 69) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 85) in let z3 = fg_sb(ob, o + 12, 76) + fg_sb(ob, o + 13, 84) + fg_sb(ob, o + 14, 32) + fg_sb(ob, o + 15, 97) in
  let z4 = fg_sb(ob, o + 16, 112) + fg_sb(ob, o + 17, 112) + fg_sb(ob, o + 18, 108) + fg_sb(ob, o + 19, 105) in let z5 = fg_sb(ob, o + 20, 101) + fg_sb(ob, o + 21, 100) + fg_sb(ob, o + 22, 32) + fg_sb(ob, o + 23, 99) in
  let z6 = fg_sb(ob, o + 24, 111) + fg_sb(ob, o + 25, 117) + fg_sb(ob, o + 26, 110) + fg_sb(ob, o + 27, 116) in let z7 = fg_sb(ob, o + 28, 32) + fg_sb(ob, o + 29, 48) + fg_sb(ob, o + 30, 32) + fg_sb(ob, o + 31, 98) in
  let z8 = fg_sb(ob, o + 32, 121) + fg_sb(ob, o + 33, 116) + fg_sb(ob, o + 34, 101) + fg_sb(ob, o + 35, 115) in let z9 = fg_sb(ob, o + 36, 32) + fg_sb(ob, o + 37, 48) + fg_sb(ob, o + 38, 10) in
  o + 39 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0);

/// Appends formatted output segment (gres app p) into buffer.
effect(mmap) fn fg_wr_gres_app_p(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 71) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 78) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 65) + fg_sb(ob, o + 6, 84) + fg_sb(ob, o + 7, 73) in
  let z2 = fg_sb(ob, o + 8, 79) + fg_sb(ob, o + 9, 78) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 95) in let z3 = fg_sb(ob, o + 12, 82) + fg_sb(ob, o + 13, 69) + fg_sb(ob, o + 14, 83) + fg_sb(ob, o + 15, 85) in
  let z4 = fg_sb(ob, o + 16, 76) + fg_sb(ob, o + 17, 84) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 97) in let z5 = fg_sb(ob, o + 20, 112) + fg_sb(ob, o + 21, 112) + fg_sb(ob, o + 22, 108) + fg_sb(ob, o + 23, 105) in
  let z6 = fg_sb(ob, o + 24, 101) + fg_sb(ob, o + 25, 100) + fg_sb(ob, o + 26, 32) + fg_sb(ob, o + 27, 99) in let z7 = fg_sb(ob, o + 28, 111) + fg_sb(ob, o + 29, 117) + fg_sb(ob, o + 30, 110) + fg_sb(ob, o + 31, 116) in
  let z8 = fg_sb(ob, o + 32, 32) + fg_sb(ob, o + 33, 48) + fg_sb(ob, o + 34, 32) + fg_sb(ob, o + 35, 98) in let z9 = fg_sb(ob, o + 36, 121) + fg_sb(ob, o + 37, 116) + fg_sb(ob, o + 38, 101) + fg_sb(ob, o + 39, 115) in
  let z10 = fg_sb(ob, o + 40, 32) + fg_sb(ob, o + 41, 48) + fg_sb(ob, o + 42, 32) + fg_sb(ob, o + 43, 107) in let z11 = fg_sb(ob, o + 44, 101) + fg_sb(ob, o + 45, 112) + fg_sb(ob, o + 46, 116) + fg_sb(ob, o + 47, 32) in
  o + 48 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0);

/// Appends formatted output segment (gres app s) into buffer.
effect(mmap) fn fg_wr_gres_app_s(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 71) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 78) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 65) + fg_sb(ob, o + 6, 84) + fg_sb(ob, o + 7, 73) in
  let z2 = fg_sb(ob, o + 8, 79) + fg_sb(ob, o + 9, 78) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 95) in let z3 = fg_sb(ob, o + 12, 82) + fg_sb(ob, o + 13, 69) + fg_sb(ob, o + 14, 83) + fg_sb(ob, o + 15, 85) in
  let z4 = fg_sb(ob, o + 16, 76) + fg_sb(ob, o + 17, 84) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 97) in let z5 = fg_sb(ob, o + 20, 112) + fg_sb(ob, o + 21, 112) + fg_sb(ob, o + 22, 108) + fg_sb(ob, o + 23, 105) in
  let z6 = fg_sb(ob, o + 24, 101) + fg_sb(ob, o + 25, 100) + fg_sb(ob, o + 26, 32) + fg_sb(ob, o + 27, 115) in let z7 = fg_sb(ob, o + 28, 107) + fg_sb(ob, o + 29, 105) + fg_sb(ob, o + 30, 112) + fg_sb(ob, o + 31, 112) in
  let z8 = fg_sb(ob, o + 32, 101) + fg_sb(ob, o + 33, 100) + fg_sb(ob, o + 34, 32) + fg_sb(ob, o + 35, 109) in let z9 = fg_sb(ob, o + 36, 105) + fg_sb(ob, o + 37, 115) + fg_sb(ob, o + 38, 115) + fg_sb(ob, o + 39, 105) in
  let z10 = fg_sb(ob, o + 40, 110) + fg_sb(ob, o + 41, 103) + fg_sb(ob, o + 42, 10) in
  o + 43 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0);

/// Appends formatted output segment (ares app) into buffer.
effect(mmap) fn fg_wr_ares_app(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 65) + fg_sb(ob, o + 1, 80) + fg_sb(ob, o + 2, 75) + fg_sb(ob, o + 3, 95) in let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 69) + fg_sb(ob, o + 6, 83) + fg_sb(ob, o + 7, 85) in
  let z2 = fg_sb(ob, o + 8, 76) + fg_sb(ob, o + 9, 84) + fg_sb(ob, o + 10, 32) + fg_sb(ob, o + 11, 97) in let z3 = fg_sb(ob, o + 12, 112) + fg_sb(ob, o + 13, 112) + fg_sb(ob, o + 14, 108) + fg_sb(ob, o + 15, 105) in
  let z4 = fg_sb(ob, o + 16, 101) + fg_sb(ob, o + 17, 100) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 99) in let z5 = fg_sb(ob, o + 20, 111) + fg_sb(ob, o + 21, 117) + fg_sb(ob, o + 22, 110) + fg_sb(ob, o + 23, 116) in
  let z6 = fg_sb(ob, o + 24, 32) + fg_sb(ob, o + 25, 48) + fg_sb(ob, o + 26, 32) + fg_sb(ob, o + 27, 98) in let z7 = fg_sb(ob, o + 28, 121) + fg_sb(ob, o + 29, 116) + fg_sb(ob, o + 30, 101) + fg_sb(ob, o + 31, 115) in
  let z8 = fg_sb(ob, o + 32, 32) + fg_sb(ob, o + 33, 48) + fg_sb(ob, o + 34, 10) in
  o + 35 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0);


/// Returns 1 if stat mode matches lnk, else 0.
effect(mmap) fn fg_s_is_lnk(st:int) -> int = ((buf_u64(st, 24) & 65535) & 61440) == 40960 ? 1 : 0;

/// Matches NUL-terminated CLI flag for n step.
effect(mmap) fn fg_eq_n_step(acc:int, i:int, cfg:int) -> int =
  let a = buf_u64(cfg, 0) in let b = buf_u64(cfg, 8) in
  acc == 0 ? 0 : (fg_ub(a, i) == fg_ub(b, i) ? 1 : 0);

/// Matches NUL-terminated CLI flag for n.
effect(mmap) fn fg_eq_n(a:int, b:int, n:int, sc:int) -> int =
  let z = buf_set_u64(sc, 0, a) + buf_set_u64(sc, 8, b) in
  n <= 0 ? (1 + (z & 0)) : (iterate(fg_eq_n_step, n, 1, sc) + (z & 0));

/// Fleet-manifest-gc helper: starts path.
effect(mmap) fn fg_starts_path(hay:int, hl:int, ndl:int, nl:int, sc:int) -> int =
  hl < nl ? 0 : (
    fg_eq_n(hay, ndl, nl, sc) == 0 ? 0 : (
      hl == nl ? 1 : (fg_ub(hay, nl) == 47 ? 1 : 0)
    )
  );

/// Iterate step performing find sub.
effect(mmap) fn fg_find_sub_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (
    let hay = buf_u64(cfg, 0) in let nl = buf_u64(cfg, 16) in let max_i = buf_u64(cfg, 24) in
    i > max_i ? acc : (
      fg_eq_n(hay + i, buf_u64(cfg, 8), nl, buf_u64(cfg, 32)) == 1 ? i : acc
    )
  );

/// Searches buffer for sub.
effect(mmap) fn fg_find_sub(hay:int, hl:int, ndl:int, nl:int, cfg:int, sc:int) -> int =
  hl < nl ? (0 - 1) : (
    let z = buf_set_u64(cfg, 0, hay) + buf_set_u64(cfg, 8, ndl) +
            buf_set_u64(cfg, 16, nl) + buf_set_u64(cfg, 24, hl - nl) + buf_set_u64(cfg, 32, sc) in
    iterate(fg_find_sub_step, 4096, 0 - 1, cfg) + (z & 0)
  );

/// Iterate step performing mnt line.
effect(mmap) fn fg_mnt_line_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off >= nb ? nb : (
    let mb = buf_u64(cfg, 0) in let sp = 0 in let p0 = iterate(fg_find_sp_step, 256, off, cfg) in let p1 = p0 >= nb ? nb : iterate(fg_find_sp_step, 256, p0 + 1, cfg) in
    let p2 = p1 >= nb ? nb : iterate(fg_find_sp_step, 256, p1 + 1, cfg) in let p3 = p2 >= nb ? nb : iterate(fg_find_sp_step, 256, p2 + 1, cfg) in let mp_s = p3 >= nb ? nb : p3 + 1 in
    let mp_e = mp_s >= nb ? nb : iterate(fg_find_sp_step, 512, mp_s, cfg) in let mp_l = mp_e - mp_s in let path = buf_u64(cfg, 16) in let pl = buf_u64(cfg, 24) in
    let sc = buf_u64(cfg, 32) in let hit = mp_l > 0 ? fg_starts_path(mb + mp_s, mp_l, path, pl, sc) : 0 in let z = hit == 1 ? buf_set_u64(cfg, 40, 1) : 0 in let nl = iterate(fg_find_nl_step, 1024, mp_e, cfg) in
    hit == 1 ? (nb + (z & 0)) : (nl >= nb ? nb : nl + 1 + (z & 0))
  );

/// Iterate step performing find sp.
effect(mmap) fn fg_find_sp_step(pos:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  pos >= nb ? nb : (
    let c = fg_ub(buf_u64(cfg, 0), pos) in
    (c == 32 || c == 10) ? pos : (pos + 1)
  );

/// Iterate step performing find nl.
effect(mmap) fn fg_find_nl_step(pos:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  pos >= nb ? nb : (fg_ub(buf_u64(cfg, 0), pos) == 10 ? pos : (pos + 1));

/// Returns 1 if predicate mounted under holds, else 0.
effect(mmap, fs_ro, openat, read, close) fn fg_is_mounted_under(path:int, mem:int) -> int =
  let mp = mem + 215808 in let mb = mem + 160000 in let cfg = mem + 216576 in let sc = mem + 151040 in let z0 = fg_put_mountinfo(mp) in let fd = sys_openat(0 - 100, mp + (z0 & 0), 131072, 0) in
  fd < 0 ? 1 : (
    let nb = sys_read(fd, mb, 32768) in let cl = sys_close(fd) in
    nb <= 0 ? (1 + (cl & 0)) : (
      let pl = fg_cstr_len(path) in
      let z1 = buf_set_u64(cfg, 0, mb) + buf_set_u64(cfg, 8, nb) +
               buf_set_u64(cfg, 16, path) + buf_set_u64(cfg, 24, pl) +
               buf_set_u64(cfg, 32, sc) + buf_set_u64(cfg, 40, 0) in
      let u1 = iterate(fg_mnt_line_step, 512, 0, cfg) in
      buf_u64(cfg, 40) + ((cl + z1 + u1) & 0)
    )
  );

/// Returns 1 if predicate num name holds, else 0.
effect(mmap) fn fg_is_num_name(p:int, n:int, sc:int) -> int =
  n <= 0 ? 0 : (
    let z = buf_set_u64(sc, 0, p) + buf_set_u64(sc, 8, 0) in
    iterate(fg_dig_step, n, 1, sc) + (z & 0)
  );

/// Fleet-manifest-gc helper: chk proc link.
effect(mmap, fs_ro) fn fg_chk_proc_link(pp:int, pl:int, lbuf:int, path:int, tlen:int, suf:int, sl:int, sc:int) -> int =
  let z0 = fg_cp_n(pp + pl, suf, sl, sc) + fg_sb(pp, pl + sl, 0) in let rn = sys_readlink(pp + (z0 & 0), lbuf, 1023) in
  rn <= 0 ? 0 : fg_starts_path(lbuf, rn, path, tlen, sc);

/// Iterate step performing proc.
effect(mmap, fs_ro) fn fg_proc_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off + 19 >= nb ? nb : (
    let db = buf_u64(cfg, 0) in let rl = fg_u16(db, off + 16) in
    rl < 20 || off + rl > nb ? nb : (
      let np = db + off + 19 in let nl = fg_cstr_len(np) in let sc = buf_u64(cfg, 32) in
      let hit = fg_is_num_name(np, nl, sc) == 1 ? (
        let pp = buf_u64(cfg, 40) in let lbuf = buf_u64(cfg, 48) in let path = buf_u64(cfg, 16) in let tlen = buf_u64(cfg, 24) in let suf = buf_u64(cfg, 56) in
        let _p0 = fg_sb(pp, 0, 47) + fg_sb(pp, 1, 112) + fg_sb(pp, 2, 114) + fg_sb(pp, 3, 111) +
                  fg_sb(pp, 4, 99) + fg_sb(pp, 5, 47) + fg_cp_n(pp + 6, np, nl, sc) in
        let pl = 6 + nl in let _s1 = fg_sb(suf, 0, 47) + fg_sb(suf, 1, 99) + fg_sb(suf, 2, 119) + fg_sb(suf, 3, 100) in let h1 = fg_chk_proc_link(pp + (_p0 & 0), pl, lbuf, path, tlen, suf + (_s1 & 0), 4, sc) in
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

/// Returns 1 if predicate proc ref holds, else 0.
effect(mmap, fs_ro, openat, close, getdents64) fn fg_is_proc_ref(path:int, mem:int) -> int =
  let pdir = mem + 216064 in let db = mem + 192768 in let pp = mem + 210176 in let lbuf = mem + 209152 in let suf = mem + 216320 in let cfg = mem + 216576 in let sc = mem + 151040 in let z0 = fg_put_proc(pdir) in
  let fd = sys_openat(0 - 100, pdir + (z0 & 0), 65536, 0) in
  fd < 0 ? 1 : (
    let nb = sys_getdents64(fd, db, 16384) in let cl = sys_close(fd) in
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

/// Verifies invariant for rel env.
effect(mmap, fs_ro, openat, read, close) fn fg_verify_rel_env(pub:int, commit40:int, mem:int) -> int =
  let epath = mem + 210688 in let ebuf = mem + 211200 in let ndl = mem + 215296 in let rn = mem + 216320 in let cfg = mem + 216576 in let sc = mem + 151040 in
  let z0 = fg_put_relenv(rn) + fg_put_commit_pfx(ndl) + fg_cp_n(ndl + 29, commit40, 40, sc) in let pl = fg_cstr_len(pub) in
  let _j = fg_join2(epath, pub, pl, rn + (z0 & 0), 11, sc) in let fd = sys_openat(0 - 100, epath + (_j & 0), 131072, 0) in
  fd < 0 ? 0 : (
    let nb = sys_read(fd, ebuf, 4096) in let cl = sys_close(fd) in
    nb < 69 ? (0 + (cl & 0)) : (
      fg_find_sub(ebuf, nb, ndl, 69, cfg, sc) >= 0 ? (1 + (cl & 0)) : (0 + (cl & 0))
    )
  );

/// Fleet-manifest-gc helper: fsgc check path.
effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, fork, execve, wait4, exit_group) fn fg_fsgc_check_path(path:int, mem:int) -> int =
  let grc = fg_check_entrypoint_guard(path, mem) in
  grc == 78 ? (let w = sys_write(1, "FSGC_CHECK=BLOCKED_GUARD\n", 25) in 78 + (w & 0)) : (
    let sb = mem + 147600 in let lr = sys_lstat(path, sb) in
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


/// Iterate step performing stage buf.
effect(mmap, fs_ro, fs_rw, openat, read, close, getdents64, fork, execve, wait4, exit_group) fn fg_stage_buf_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off + 19 >= nb ? nb : (
    let db = buf_u64(cfg, 0) in let rl = fg_u16(db, off + 16) in
    rl < 20 || off + rl > nb ? nb : (
      let np = db + off + 19 in let nl = fg_cstr_len(np) in let sc = buf_u64(cfg, 16) in let is_st = fg_is_stage_name(np, nl, sc) in
      let z = is_st == 1 ? (
        let mem = buf_u64(cfg, 24) in let cutoff = buf_u64(cfg, 32) in let rel = mem + 148256 in let cand = mem + 148512 in
        let pub = mem + 148896 in let sb = mem + 147600 in let _j1 = fg_join2(cand, rel, 27, np, nl, sc) in let _j2 = fg_join2(pub, rel, 27, np + 7, 40, sc) in
        let l1 = sys_lstat(cand, sb + (_j1 & 0)) in let ok1 = l1 == 0 && fg_s_is_dir(sb) == 1 ? 1 : 0 in let mt = buf_u64(sb, 88) in let ct = buf_u64(sb, 104) in
        let old = ok1 == 1 && mt < cutoff && ct < cutoff ? 1 : 0 in let l2 = old == 1 ? sys_lstat(pub, sb + (_j2 & 0)) : (0 - 1) in
        let ok2 = l2 == 0 && fg_s_is_dir(sb) == 1 ? 1 : 0 in let emp = ok2 == 1 ? fg_is_empty_dir(cand, mem + 149504, mem + 150000) : 0 in
        emp == 1 ? (
          let apply = buf_u64(mem, 217000) in
          apply == 0 ? (
            let ob = mem + 153000 in let olen = buf_u64(mem, 152104) in let p1 = fg_wr_scand(ob, olen) in let _c = fg_cp_n(ob + p1, np, nl, sc) in let p2 = fg_wr_zero_nl(ob, p1 + nl + (_c & 0)) in
            buf_set_u64(mem, 152104, p2) + buf_set_u64(mem, 152096, buf_u64(mem, 152096) + 1)
          ) : (
            let grc = fg_check_entrypoint_guard(cand, mem) in let ok_g = grc == 0 ? 1 : 0 in let ok_e = ok_g == 1 ? fg_verify_rel_env(pub, np + 7, mem) : 0 in
            let ok_m = ok_e == 1 && fg_is_mounted_under(cand, mem) == 0 ? 1 : 0 in let ok_p = ok_m == 1 && fg_is_proc_ref(cand, mem) == 0 ? 1 : 0 in
            let cfd = ok_p == 1 ? sys_openat(0 - 100, cand, 196608, 0) : (0 - 1) in let _ccl = cfd >= 0 ? sys_close(cfd) : 0 in let ur = cfd >= 0 ? sys_unlinkat(0 - 100, cand, 512) : (0 - 1) in
            ur == 0 ? (
              let ob = mem + 153000 in let olen = buf_u64(mem, 152104) in let p1 = fg_wr_srem(ob, olen) in let _c = fg_cp_n(ob + p1, np, nl, sc) in let p2 = fg_wr_zero_nl(ob, p1 + nl + (_c & 0)) in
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

/// Appends formatted output segment (dec f) into buffer.
effect(mmap) fn fg_wr_dec_f(b:int, o:int, v:int, sc:int) -> int =
  v <= 0 ? (let u = fg_sb(b, o, 48) in o + 1 + (u & 0)) : (
    let c0 = iterate(fg_dec_cnt_step, 16, v << 16, 0) in let nd = c0 & 65535 in let u0 = buf_set_u64(sc, 0, b) in let u1 = iterate(fg_dec_wr_step, nd, (v << 16) | (o + nd - 1), sc) in
    o + nd + ((u0 + u1) & 0)
  );

/// Iterate step performing gen buf.
effect(mmap) fn fg_gen_buf_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off + 19 >= nb ? nb : (
    let db = buf_u64(cfg, 0) in let rl = fg_u16(db, off + 16) in
    rl < 20 || off + rl > nb ? nb : (
      let np = db + off + 19 in let nl = fg_cstr_len(np) in let mem = buf_u64(cfg, 16) in
      let z = (fg_is_hex40(np, nl) == 1 && fg_ub(db, off + 18) == 4) ?
        buf_set_u64(mem, 152112, buf_u64(mem, 152112) + 1) : 0 in
      off + rl + (z & 0)
    )
  );

/// Writes constant string/path (pub dir) into buffer.
effect(mmap) fn fg_put_pub_dir(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 118) + fg_sb(dst, 2, 97) + fg_sb(dst, 3, 114) in let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 119) + fg_sb(dst, 6, 119) + fg_sb(dst, 7, 119) in
  let z2 = fg_sb(dst, 8, 47) + fg_sb(dst, 9, 104) + fg_sb(dst, 10, 116) + fg_sb(dst, 11, 109) in
  let z3 = fg_sb(dst, 12, 108) + fg_sb(dst, 13, 47) + fg_sb(dst, 14, 118) + fg_sb(dst, 15, 112) in let z4 = fg_sb(dst, 16, 110) + fg_sb(dst, 17, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;

/// Writes constant string/path (art dir) into buffer.
effect(mmap) fn fg_put_art_dir(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 118) + fg_sb(dst, 2, 97) + fg_sb(dst, 3, 114) in let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 119) + fg_sb(dst, 6, 119) + fg_sb(dst, 7, 119) in
  let z2 = fg_sb(dst, 8, 47) + fg_sb(dst, 9, 104) + fg_sb(dst, 10, 116) + fg_sb(dst, 11, 109) in let z3 = fg_sb(dst, 12, 108) + fg_sb(dst, 13, 47) + fg_sb(dst, 14, 118) + fg_sb(dst, 15, 112) in
  let z4 = fg_sb(dst, 16, 110) + fg_sb(dst, 17, 47) + fg_sb(dst, 18, 100) + fg_sb(dst, 19, 101) in let z5 = fg_sb(dst, 20, 118) + fg_sb(dst, 21, 45) + fg_sb(dst, 22, 97) + fg_sb(dst, 23, 114) in
  let z6 = fg_sb(dst, 24, 116) + fg_sb(dst, 25, 105) + fg_sb(dst, 26, 102) + fg_sb(dst, 27, 97) in let z7 = fg_sb(dst, 28, 99) + fg_sb(dst, 29, 116) + fg_sb(dst, 30, 115) + fg_sb(dst, 31, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

/// Writes constant string/path (rel cur) into buffer.
effect(mmap) fn fg_put_rel_cur(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 111) + fg_sb(dst, 2, 112) + fg_sb(dst, 3, 116) in let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 109) + fg_sb(dst, 6, 99) + fg_sb(dst, 7, 112) in
  let z2 = fg_sb(dst, 8, 45) + fg_sb(dst, 9, 119) + fg_sb(dst, 10, 101) + fg_sb(dst, 11, 98) in let z3 = fg_sb(dst, 12, 97) + fg_sb(dst, 13, 103) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 110) in
  let z4 = fg_sb(dst, 16, 116) + fg_sb(dst, 17, 115) + fg_sb(dst, 18, 47) + fg_sb(dst, 19, 99) in let z5 = fg_sb(dst, 20, 117) + fg_sb(dst, 21, 114) + fg_sb(dst, 22, 114) + fg_sb(dst, 23, 101) in
  let z6 = fg_sb(dst, 24, 110) + fg_sb(dst, 25, 116) + fg_sb(dst, 26, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;

/// Writes constant string/path (gen cur) into buffer.
effect(mmap) fn fg_put_gen_cur(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 118) + fg_sb(dst, 2, 97) + fg_sb(dst, 3, 114) in let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 116) + fg_sb(dst, 6, 109) + fg_sb(dst, 7, 112) in
  let z2 = fg_sb(dst, 8, 47) + fg_sb(dst, 9, 109) + fg_sb(dst, 10, 99) + fg_sb(dst, 11, 112) in let z3 = fg_sb(dst, 12, 45) + fg_sb(dst, 13, 119) + fg_sb(dst, 14, 101) + fg_sb(dst, 15, 98) in
  let z4 = fg_sb(dst, 16, 97) + fg_sb(dst, 17, 103) + fg_sb(dst, 18, 101) + fg_sb(dst, 19, 110) in let z5 = fg_sb(dst, 20, 116) + fg_sb(dst, 21, 115) + fg_sb(dst, 22, 47) + fg_sb(dst, 23, 99) in
  let z6 = fg_sb(dst, 24, 111) + fg_sb(dst, 25, 110) + fg_sb(dst, 26, 116) + fg_sb(dst, 27, 114) in let z7 = fg_sb(dst, 28, 111) + fg_sb(dst, 29, 108) + fg_sb(dst, 30, 45) + fg_sb(dst, 31, 112) in
  let z8 = fg_sb(dst, 32, 108) + fg_sb(dst, 33, 97) + fg_sb(dst, 34, 110) + fg_sb(dst, 35, 101) in let z9 = fg_sb(dst, 36, 47) + fg_sb(dst, 37, 99) + fg_sb(dst, 38, 117) + fg_sb(dst, 39, 114) in
  let z10 = fg_sb(dst, 40, 114) + fg_sb(dst, 41, 101) + fg_sb(dst, 42, 110) + fg_sb(dst, 43, 116) in let z11 = fg_sb(dst, 44, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0;

/// Writes constant string/path (bin ln) into buffer.
effect(mmap) fn fg_put_bin_ln(dst:int) -> int =
  let z0 = fg_sb(dst, 0, 47) + fg_sb(dst, 1, 98) + fg_sb(dst, 2, 105) + fg_sb(dst, 3, 110) in let z1 = fg_sb(dst, 4, 47) + fg_sb(dst, 5, 108) + fg_sb(dst, 6, 110) + fg_sb(dst, 7, 0) in
  (z0 + z1) & 0;

/// Appends formatted output segment (rel hdr d) into buffer.
effect(mmap) fn fg_wr_rel_hdr_d(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 82) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 76) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 65) + fg_sb(ob, o + 5, 83) + fg_sb(ob, o + 6, 69) + fg_sb(ob, o + 7, 95) in
  let z2 = fg_sb(ob, o + 8, 82) + fg_sb(ob, o + 9, 69) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 85) in let z3 = fg_sb(ob, o + 12, 76) + fg_sb(ob, o + 13, 84) + fg_sb(ob, o + 14, 32) + fg_sb(ob, o + 15, 100) in
  let z4 = fg_sb(ob, o + 16, 114) + fg_sb(ob, o + 17, 121) + fg_sb(ob, o + 18, 45) + fg_sb(ob, o + 19, 114) in let z5 = fg_sb(ob, o + 20, 117) + fg_sb(ob, o + 21, 110) + fg_sb(ob, o + 22, 32) + fg_sb(ob, o + 23, 99) in
  let z6 = fg_sb(ob, o + 24, 111) + fg_sb(ob, o + 25, 117) + fg_sb(ob, o + 26, 110) + fg_sb(ob, o + 27, 116) in let z7 = fg_sb(ob, o + 28, 32) in
  o + 29 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0);

/// Appends formatted output segment (rel hdr a) into buffer.
effect(mmap) fn fg_wr_rel_hdr_a(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 82) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 76) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 65) + fg_sb(ob, o + 5, 83) + fg_sb(ob, o + 6, 69) + fg_sb(ob, o + 7, 95) in
  let z2 = fg_sb(ob, o + 8, 82) + fg_sb(ob, o + 9, 69) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 85) in let z3 = fg_sb(ob, o + 12, 76) + fg_sb(ob, o + 13, 84) + fg_sb(ob, o + 14, 32) + fg_sb(ob, o + 15, 97) in
  let z4 = fg_sb(ob, o + 16, 112) + fg_sb(ob, o + 17, 112) + fg_sb(ob, o + 18, 108) + fg_sb(ob, o + 19, 105) in let z5 = fg_sb(ob, o + 20, 101) + fg_sb(ob, o + 21, 100) + fg_sb(ob, o + 22, 32) + fg_sb(ob, o + 23, 99) in
  let z6 = fg_sb(ob, o + 24, 111) + fg_sb(ob, o + 25, 117) + fg_sb(ob, o + 26, 110) + fg_sb(ob, o + 27, 116) in let z7 = fg_sb(ob, o + 28, 32) in
  o + 29 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0);

/// Appends formatted output segment (rel over) into buffer.
effect(mmap) fn fg_wr_rel_over(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 82) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 76) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 65) + fg_sb(ob, o + 5, 83) + fg_sb(ob, o + 6, 69) + fg_sb(ob, o + 7, 95) in
  let z2 = fg_sb(ob, o + 8, 68) + fg_sb(ob, o + 9, 69) + fg_sb(ob, o + 10, 70) + fg_sb(ob, o + 11, 69) in let z3 = fg_sb(ob, o + 12, 82) + fg_sb(ob, o + 13, 82) + fg_sb(ob, o + 14, 69) + fg_sb(ob, o + 15, 68) in
  let z4 = fg_sb(ob, o + 16, 95) + fg_sb(ob, o + 17, 79) + fg_sb(ob, o + 18, 86) + fg_sb(ob, o + 19, 69) in let z5 = fg_sb(ob, o + 20, 82) + fg_sb(ob, o + 21, 95) + fg_sb(ob, o + 22, 76) + fg_sb(ob, o + 23, 73) in
  let z6 = fg_sb(ob, o + 24, 77) + fg_sb(ob, o + 25, 73) + fg_sb(ob, o + 26, 84) + fg_sb(ob, o + 27, 32) in
  o + 28 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0);

/// Appends formatted output segment (gen hdr d) into buffer.
effect(mmap) fn fg_wr_gen_hdr_d(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 71) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 78) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 65) + fg_sb(ob, o + 6, 84) + fg_sb(ob, o + 7, 73) in
  let z2 = fg_sb(ob, o + 8, 79) + fg_sb(ob, o + 9, 78) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 95) in let z3 = fg_sb(ob, o + 12, 82) + fg_sb(ob, o + 13, 69) + fg_sb(ob, o + 14, 83) + fg_sb(ob, o + 15, 85) in
  let z4 = fg_sb(ob, o + 16, 76) + fg_sb(ob, o + 17, 84) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 100) in let z5 = fg_sb(ob, o + 20, 114) + fg_sb(ob, o + 21, 121) + fg_sb(ob, o + 22, 45) + fg_sb(ob, o + 23, 114) in
  let z6 = fg_sb(ob, o + 24, 117) + fg_sb(ob, o + 25, 110) + fg_sb(ob, o + 26, 32) + fg_sb(ob, o + 27, 99) in
  let z7 = fg_sb(ob, o + 28, 111) + fg_sb(ob, o + 29, 117) + fg_sb(ob, o + 30, 110) + fg_sb(ob, o + 31, 116) in let z8 = fg_sb(ob, o + 32, 32) in
  o + 33 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0);

/// Appends formatted output segment (gen hdr a) into buffer.
effect(mmap) fn fg_wr_gen_hdr_a(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 71) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 78) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 65) + fg_sb(ob, o + 6, 84) + fg_sb(ob, o + 7, 73) in
  let z2 = fg_sb(ob, o + 8, 79) + fg_sb(ob, o + 9, 78) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 95) in let z3 = fg_sb(ob, o + 12, 82) + fg_sb(ob, o + 13, 69) + fg_sb(ob, o + 14, 83) + fg_sb(ob, o + 15, 85) in
  let z4 = fg_sb(ob, o + 16, 76) + fg_sb(ob, o + 17, 84) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 97) in let z5 = fg_sb(ob, o + 20, 112) + fg_sb(ob, o + 21, 112) + fg_sb(ob, o + 22, 108) + fg_sb(ob, o + 23, 105) in
  let z6 = fg_sb(ob, o + 24, 101) + fg_sb(ob, o + 25, 100) + fg_sb(ob, o + 26, 32) + fg_sb(ob, o + 27, 99) in
  let z7 = fg_sb(ob, o + 28, 111) + fg_sb(ob, o + 29, 117) + fg_sb(ob, o + 30, 110) + fg_sb(ob, o + 31, 116) in let z8 = fg_sb(ob, o + 32, 32) in
  o + 33 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0);

/// Appends formatted output segment (gen over) into buffer.
effect(mmap) fn fg_wr_gen_over(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 71) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 78) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 65) + fg_sb(ob, o + 6, 84) + fg_sb(ob, o + 7, 73) in
  let z2 = fg_sb(ob, o + 8, 79) + fg_sb(ob, o + 9, 78) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 95) in let z3 = fg_sb(ob, o + 12, 68) + fg_sb(ob, o + 13, 69) + fg_sb(ob, o + 14, 70) + fg_sb(ob, o + 15, 69) in
  let z4 = fg_sb(ob, o + 16, 82) + fg_sb(ob, o + 17, 82) + fg_sb(ob, o + 18, 69) + fg_sb(ob, o + 19, 68) in let z5 = fg_sb(ob, o + 20, 95) + fg_sb(ob, o + 21, 79) + fg_sb(ob, o + 22, 86) + fg_sb(ob, o + 23, 69) in
  let z6 = fg_sb(ob, o + 24, 82) + fg_sb(ob, o + 25, 95) + fg_sb(ob, o + 26, 76) + fg_sb(ob, o + 27, 73) in let z7 = fg_sb(ob, o + 28, 77) + fg_sb(ob, o + 29, 73) + fg_sb(ob, o + 30, 84) + fg_sb(ob, o + 31, 32) in
  o + 32 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0);

/// Appends formatted output segment (gen skip d) into buffer.
effect(mmap) fn fg_wr_gen_skip_d(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 71) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 78) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 65) + fg_sb(ob, o + 6, 84) + fg_sb(ob, o + 7, 73) in
  let z2 = fg_sb(ob, o + 8, 79) + fg_sb(ob, o + 9, 78) + fg_sb(ob, o + 10, 83) + fg_sb(ob, o + 11, 95) in let z3 = fg_sb(ob, o + 12, 82) + fg_sb(ob, o + 13, 69) + fg_sb(ob, o + 14, 83) + fg_sb(ob, o + 15, 85) in
  let z4 = fg_sb(ob, o + 16, 76) + fg_sb(ob, o + 17, 84) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 100) in let z5 = fg_sb(ob, o + 20, 114) + fg_sb(ob, o + 21, 121) + fg_sb(ob, o + 22, 45) + fg_sb(ob, o + 23, 114) in
  let z6 = fg_sb(ob, o + 24, 117) + fg_sb(ob, o + 25, 110) + fg_sb(ob, o + 26, 32) + fg_sb(ob, o + 27, 115) in let z7 = fg_sb(ob, o + 28, 107) + fg_sb(ob, o + 29, 105) + fg_sb(ob, o + 30, 112) + fg_sb(ob, o + 31, 112) in
  let z8 = fg_sb(ob, o + 32, 101) + fg_sb(ob, o + 33, 100) + fg_sb(ob, o + 34, 32) + fg_sb(ob, o + 35, 109) in let z9 = fg_sb(ob, o + 36, 105) + fg_sb(ob, o + 37, 115) + fg_sb(ob, o + 38, 115) + fg_sb(ob, o + 39, 105) in
  let z10 = fg_sb(ob, o + 40, 110) + fg_sb(ob, o + 41, 103) + fg_sb(ob, o + 42, 10) in
  o + 43 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0);

/// Appends formatted output segment (kept sp) into buffer.
effect(mmap) fn fg_wr_kept_sp(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 32) + fg_sb(ob, o + 1, 107) + fg_sb(ob, o + 2, 101) + fg_sb(ob, o + 3, 112) in let z1 = fg_sb(ob, o + 4, 116) + fg_sb(ob, o + 5, 32) in
  o + 6 + ((z0 + z1) & 0);

/// Appends formatted output segment (apk cand) into buffer.
effect(mmap) fn fg_wr_apk_cand(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 65) + fg_sb(ob, o + 1, 80) + fg_sb(ob, o + 2, 75) + fg_sb(ob, o + 3, 95) in let z1 = fg_sb(ob, o + 4, 67) + fg_sb(ob, o + 5, 65) + fg_sb(ob, o + 6, 78) + fg_sb(ob, o + 7, 68) in
  let z2 = fg_sb(ob, o + 8, 73) + fg_sb(ob, o + 9, 68) + fg_sb(ob, o + 10, 65) + fg_sb(ob, o + 11, 84) in let z3 = fg_sb(ob, o + 12, 69) + fg_sb(ob, o + 13, 32) in
  o + 14 + ((z0 + z1 + z2 + z3) & 0);

/// Appends formatted output segment (apk dedup) into buffer.
effect(mmap) fn fg_wr_apk_dedup(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 65) + fg_sb(ob, o + 1, 80) + fg_sb(ob, o + 2, 75) + fg_sb(ob, o + 3, 95) in let z1 = fg_sb(ob, o + 4, 68) + fg_sb(ob, o + 5, 69) + fg_sb(ob, o + 6, 68) + fg_sb(ob, o + 7, 85) in
  let z2 = fg_sb(ob, o + 8, 80) + fg_sb(ob, o + 9, 69) + fg_sb(ob, o + 10, 68) + fg_sb(ob, o + 11, 32) in
  o + 12 + ((z0 + z1 + z2) & 0);

/// Appends formatted output segment (apk hdr d) into buffer.
effect(mmap) fn fg_wr_apk_hdr_d(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 65) + fg_sb(ob, o + 1, 80) + fg_sb(ob, o + 2, 75) + fg_sb(ob, o + 3, 95) in let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 69) + fg_sb(ob, o + 6, 83) + fg_sb(ob, o + 7, 85) in
  let z2 = fg_sb(ob, o + 8, 76) + fg_sb(ob, o + 9, 84) + fg_sb(ob, o + 10, 32) + fg_sb(ob, o + 11, 100) in let z3 = fg_sb(ob, o + 12, 114) + fg_sb(ob, o + 13, 121) + fg_sb(ob, o + 14, 45) + fg_sb(ob, o + 15, 114) in
  let z4 = fg_sb(ob, o + 16, 117) + fg_sb(ob, o + 17, 110) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 99) in
  let z5 = fg_sb(ob, o + 20, 111) + fg_sb(ob, o + 21, 117) + fg_sb(ob, o + 22, 110) + fg_sb(ob, o + 23, 116) in let z6 = fg_sb(ob, o + 24, 32) in
  o + 25 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0);

/// Appends formatted output segment (apk hdr a) into buffer.
effect(mmap) fn fg_wr_apk_hdr_a(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 65) + fg_sb(ob, o + 1, 80) + fg_sb(ob, o + 2, 75) + fg_sb(ob, o + 3, 95) in let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 69) + fg_sb(ob, o + 6, 83) + fg_sb(ob, o + 7, 85) in
  let z2 = fg_sb(ob, o + 8, 76) + fg_sb(ob, o + 9, 84) + fg_sb(ob, o + 10, 32) + fg_sb(ob, o + 11, 97) in let z3 = fg_sb(ob, o + 12, 112) + fg_sb(ob, o + 13, 112) + fg_sb(ob, o + 14, 108) + fg_sb(ob, o + 15, 105) in
  let z4 = fg_sb(ob, o + 16, 101) + fg_sb(ob, o + 17, 100) + fg_sb(ob, o + 18, 32) + fg_sb(ob, o + 19, 99) in
  let z5 = fg_sb(ob, o + 20, 111) + fg_sb(ob, o + 21, 117) + fg_sb(ob, o + 22, 110) + fg_sb(ob, o + 23, 116) in let z6 = fg_sb(ob, o + 24, 32) in
  o + 25 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0);

/// Iterate step for SHA-256 (init k).
effect(mmap) fn fg_sha_init_k_step(st:int, i:int, k:int) -> int =
  (buf_set_u64(k, i * 8, std_sha256_k(i) & 4294967295) + st) & 0;
/// Initializes SHA-256 state/constants (k).
effect(mmap) fn fg_sha_init_k(k:int) -> int =
  iterate(fg_sha_init_k_step, 64, 0, k);

/// Loads 32-bit unsigned big-endian integer from buffer b at offset off.
effect(mmap) fn fg_u32_be(b:int, o:int) -> int = (fg_ub(b, o) << 24) | (fg_ub(b, o + 1) << 16) | (fg_ub(b, o + 2) << 8) | fg_ub(b, o + 3);

/// Writes 32-bit unsigned big-endian integer into buffer b at offset off.
effect(mmap) fn fg_put_u32_be(b:int, o:int, v:int) -> int =
  (fg_sb(b, o, (v >> 24) & 255) + fg_sb(b, o + 1, (v >> 16) & 255) +
   fg_sb(b, o + 2, (v >> 8) & 255) + fg_sb(b, o + 3, v & 255)) & 0;

/// Rotates 32-bit word x right by n bits.
effect(mmap) fn fg_rotr32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

/// Iterate step for SHA-256 (w load).
effect(mmap) fn fg_sha_w_load_step(acc:int, i:int, cfg:int) -> int =
  let blk = buf_u64(cfg, 0) in let w = buf_u64(cfg, 8) in
  buf_set_u64(w, i * 8, fg_u32_be(blk, i * 4)) + (acc & 0);

/// Iterate step for SHA-256 (w exp).
effect(mmap) fn fg_sha_w_exp_step(acc:int, idx:int, cfg:int) -> int =
  let i = idx + 16 in let w = buf_u64(cfg, 8) in let w15 = buf_u64(w, (i - 15) * 8) in let w2 = buf_u64(w, (i - 2) * 8) in
  let s0 = fg_rotr32(w15, 7) ^ fg_rotr32(w15, 18) ^ ((w15 & 4294967295) >> 3) in let s1 = fg_rotr32(w2, 17) ^ fg_rotr32(w2, 19) ^ ((w2 & 4294967295) >> 10) in
  let v = (buf_u64(w, (i - 16) * 8) + s0 + buf_u64(w, (i - 7) * 8) + s1) & 4294967295 in
  buf_set_u64(w, i * 8, v) + (acc & 0);

/// Iterate step for SHA-256 (rnd).
effect(mmap) fn fg_sha_rnd_step(acc:int, i:int, cfg:int) -> int =
  let k = buf_u64(cfg, 16) in let w = buf_u64(cfg, 8) in let t = buf_u64(cfg, 24) in let a = buf_u64(t, 0) in let b = buf_u64(t, 8) in
  let c = buf_u64(t, 16) in let d = buf_u64(t, 24) in let e = buf_u64(t, 32) in let f = buf_u64(t, 40) in
  let g = buf_u64(t, 48) in let h = buf_u64(t, 56) in let s1 = fg_rotr32(e, 6) ^ fg_rotr32(e, 11) ^ fg_rotr32(e, 25) in
  let ch = (e & f) ^ (((e ^ 4294967295) & 4294967295) & g) in let t1 = (h + s1 + ch + buf_u64(k, i * 8) + buf_u64(w, i * 8)) & 4294967295 in
  let s0 = fg_rotr32(a, 2) ^ fg_rotr32(a, 13) ^ fg_rotr32(a, 22) in let maj = (a & b) ^ (a & c) ^ (b & c) in let t2 = (s0 + maj) & 4294967295 in
  let z0 = buf_set_u64(t, 56, g) + buf_set_u64(t, 48, f) + buf_set_u64(t, 40, e) + buf_set_u64(t, 32, (d + t1) & 4294967295) in
  let z1 = buf_set_u64(t, 24, c) + buf_set_u64(t, 16, b) + buf_set_u64(t, 8, a) + buf_set_u64(t, 0, (t1 + t2) & 4294967295) in
  ((z0 + z1 + acc) & 0);

/// Performs SHA-256 operation (compress).
effect(mmap) fn fg_sha_compress(h:int, blk:int, w:int, k:int, t:int, cfg:int) -> int =
  let z0 = buf_set_u64(cfg, 0, blk) + buf_set_u64(cfg, 8, w) + buf_set_u64(cfg, 16, k) + buf_set_u64(cfg, 24, t) in let z1 = iterate(fg_sha_w_load_step, 16, 0, cfg) in let z2 = iterate(fg_sha_w_exp_step, 48, 0, cfg) in
  let z3 = buf_set_u64(t, 0, buf_u64(h, 0)) + buf_set_u64(t, 8, buf_u64(h, 8)) +
           buf_set_u64(t, 16, buf_u64(h, 16)) + buf_set_u64(t, 24, buf_u64(h, 24)) +
           buf_set_u64(t, 32, buf_u64(h, 32)) + buf_set_u64(t, 40, buf_u64(h, 40)) +
           buf_set_u64(t, 48, buf_u64(h, 48)) + buf_set_u64(t, 56, buf_u64(h, 56)) in
  let z4 = iterate(fg_sha_rnd_step, 64, 0, cfg) in
  let z5 = buf_set_u64(h, 0, (buf_u64(h, 0) + buf_u64(t, 0)) & 4294967295) +
           buf_set_u64(h, 8, (buf_u64(h, 8) + buf_u64(t, 8)) & 4294967295) +
           buf_set_u64(h, 16, (buf_u64(h, 16) + buf_u64(t, 16)) & 4294967295) +
           buf_set_u64(h, 24, (buf_u64(h, 24) + buf_u64(t, 24)) & 4294967295) +
           buf_set_u64(h, 32, (buf_u64(h, 32) + buf_u64(t, 32)) & 4294967295) +
           buf_set_u64(h, 40, (buf_u64(h, 40) + buf_u64(t, 40)) & 4294967295) +
           buf_set_u64(h, 48, (buf_u64(h, 48) + buf_u64(t, 48)) & 4294967295) +
           buf_set_u64(h, 56, (buf_u64(h, 56) + buf_u64(t, 56)) & 4294967295) in
  (z0 + z1 + z2 + z3 + z4 + z5) & 0;

/// Initializes SHA-256 state/constants (h).
effect(mmap) fn fg_sha_init_h(h:int) -> int =
  let z0 = buf_set_u64(h, 0, 1779033703) + buf_set_u64(h, 8, 3144134277) +
           buf_set_u64(h, 16, 1013904242) + buf_set_u64(h, 24, 2773480762) in
  let z1 = buf_set_u64(h, 32, 1359893119) + buf_set_u64(h, 40, 2600822924) +
           buf_set_u64(h, 48, 528734635) + buf_set_u64(h, 56, 1541459225) in
  (z0 + z1) & 0;

/// Iterate step for SHA-256 (zero).
effect(mmap) fn fg_sha_zero_step(acc:int, i:int, b:int) -> int = fg_sb(b, i, 0) + (acc & 0);

/// Performs SHA-256 operation (finish).
effect(mmap) fn fg_sha_finish(h:int, blk:int, blen:int, total_bytes:int, w:int, k:int, t:int, cfg:int, out:int) -> int =
  let bits = total_bytes * 8 in let z0 = fg_sb(blk, blen, 128) in let z1 = blen + 1 < 64 ? iterate(fg_sha_zero_step, 64 - (blen + 1), 0, blk + blen + 1) : 0 in
  let z2 = blen + 1 > 56 ? (
    let c1 = fg_sha_compress(h, blk, w, k, t, cfg) in let cz = iterate(fg_sha_zero_step, 56, 0, blk) in
    (c1 + cz) & 0
  ) : 0 in
  let z3 = fg_put_u32_be(blk, 56, (bits >> 32) & 4294967295) + fg_put_u32_be(blk, 60, bits & 4294967295) in let z4 = fg_sha_compress(h, blk, w, k, t, cfg) in
  let z5 = fg_put_u32_be(out, 0, buf_u64(h, 0)) + fg_put_u32_be(out, 4, buf_u64(h, 8)) +
           fg_put_u32_be(out, 8, buf_u64(h, 16)) + fg_put_u32_be(out, 12, buf_u64(h, 24)) +
           fg_put_u32_be(out, 16, buf_u64(h, 32)) + fg_put_u32_be(out, 20, buf_u64(h, 40)) +
           fg_put_u32_be(out, 24, buf_u64(h, 48)) + fg_put_u32_be(out, 28, buf_u64(h, 56)) in
  (z0 + z1 + z2 + z3 + z4 + z5) & 0;

/// Iterate step for SHA-256 (buf).
effect(mmap) fn fg_sha_buf_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 40) in
  off + 64 > nb ? off : (
    let rbuf = buf_u64(cfg, 32) in let h = buf_u64(cfg, 48) in let w = buf_u64(cfg, 8) in let k = buf_u64(cfg, 16) in let t = buf_u64(cfg, 24) in let c = fg_sha_compress(h, rbuf + off, w, k, t, cfg) in
    off + 64 + (c & 0)
  );

/// Performs SHA-256 operation (mem).
effect(mmap) fn fg_sha_mem(buf:int, n:int, mem:int, out:int) -> int =
  let k = mem + 262144 in let w = mem + 262656 in let h = mem + 263168 in let t = mem + 263232 in let blk = mem + 263296 in let cfg = mem + 263488 in
  let z0 = fg_sha_init_k(k) + fg_sha_init_h(h) +
           buf_set_u64(cfg, 32, buf) + buf_set_u64(cfg, 40, n) + buf_set_u64(cfg, 48, h) in
  let off = n >= 64 ? iterate(fg_sha_buf_step, 64, 0, cfg) : 0 in let rem = n - off in let z1 = rem > 0 ? fg_cp_n(blk, buf + off, rem, mem + 323456) : 0 in let z2 = fg_sha_finish(h, blk, rem, n, w, k, t, cfg, out) in
  (z0 + z1 + z2) & 0;

/// Iterate step for SHA-256 (chunk).
effect(mmap) fn fg_sha_chunk_step(acc:int, i:int, cfg:int) -> int =
  let off = buf_u64(cfg, 32) in let nb = buf_u64(cfg, 40) in let bpos = buf_u64(cfg, 56) in let rbuf = buf_u64(cfg, 64) in let blk = buf_u64(cfg, 0) in
  off >= nb ? (acc & 0) : (
    let need = 64 - bpos in let avail = nb - off in let take = avail < need ? avail : need in let z0 = fg_cp_n(blk + bpos, rbuf + off, take, cfg + 80) in let nbpos = bpos + take in
    let z1 = nbpos == 64 ? (
      let c = fg_sha_compress(buf_u64(cfg, 48), blk, buf_u64(cfg, 8), buf_u64(cfg, 16), buf_u64(cfg, 24), cfg) in
      buf_set_u64(cfg, 56, 0) + (c & 0)
    ) : buf_set_u64(cfg, 56, nbpos) in
    buf_set_u64(cfg, 32, off + take) + ((z0 + z1) & 0)
  );

/// Iterate step for SHA-256 (fd).
effect(mmap, fs_ro, openat, read, close) fn fg_sha_fd_step(done:int, i:int, cfg:int) -> int =
  done != 0 ? 1 : (
    let fd = buf_u64(cfg, 72) in let rbuf = buf_u64(cfg, 64) in let nb = sys_read(fd, rbuf, 32768) in
    nb <= 0 ? (nb < 0 ? 2 : 1) : (
      let z0 = buf_set_u64(cfg, 32, 0) + buf_set_u64(cfg, 40, nb) + buf_set_u64(cfg, 112, buf_u64(cfg, 112) + nb) in let z1 = iterate(fg_sha_chunk_step, 513, 0, cfg) in
      0 + ((z0 + z1) & 0)
    )
  );

/// Fleet-manifest-gc helper: sha256 file.
effect(mmap, fs_ro, openat, read, close) fn fg_sha256_file(path:int, mem:int, out:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 : (
    let k = mem + 262144 in let w = mem + 262656 in let h = mem + 263168 in let t = mem + 263232 in let blk = mem + 263296 in let cfg = mem + 263488 in let rbuf = mem + 263552 in
    let z0 = fg_sha_init_k(k) + fg_sha_init_h(h) +
             buf_set_u64(cfg, 0, blk) + buf_set_u64(cfg, 8, w) + buf_set_u64(cfg, 16, k) + buf_set_u64(cfg, 24, t) +
             buf_set_u64(cfg, 48, h) + buf_set_u64(cfg, 56, 0) + buf_set_u64(cfg, 64, rbuf) +
             buf_set_u64(cfg, 72, fd) + buf_set_u64(cfg, 112, 0) in
    let st = iterate(fg_sha_fd_step, 4096, 0, cfg) in let cl = sys_close(fd) in
    st != 1 ? (0 + ((cl + z0) & 0)) : (
      let fin = fg_sha_finish(h, blk, buf_u64(cfg, 56), buf_u64(cfg, 112), w, k, t, cfg, out) in
      1 + ((cl + z0 + fin) & 0)
    )
  );

/// Returns 1 if predicate hex char holds, else 0.
effect(mmap) fn fg_is_hex_char(c:int) -> int = (c >= 48 && c <= 57) || (c >= 97 && c <= 102) ? 1 : 0;

/// Returns 1 if predicate hex n step holds, else 0.
effect(mmap) fn fg_is_hex_n_step(acc:int, i:int, p:int) -> int = acc == 0 ? 0 : fg_is_hex_char(fg_ub(p, i));

/// Returns 1 if predicate hex n holds, else 0.
effect(mmap) fn fg_is_hex_n(p:int, n:int) -> int = iterate(fg_is_hex_n_step, n, 1, p);

/// Returns 1 if predicate sha64 apk holds, else 0.
effect(mmap) fn fg_is_sha64_apk(p:int, len:int) -> int =
  len != 68 ? 0 : (
    fg_ub(p, 64) == 46 && fg_ub(p, 65) == 97 && fg_ub(p, 66) == 112 && fg_ub(p, 67) == 107 &&
    fg_is_hex_n(p, 64) == 1 ? 1 : 0
  );

/// Iterate step performing skip digits.
effect(mmap) fn fg_skip_digits_step(pos:int, i:int, p:int) -> int =
  let c = fg_ub(p, pos) in
  c >= 48 && c <= 57 ? pos + 1 : pos;

// Matches: myvpn-2.4.<digits>-(beta|canary|auto-update)-<12-hex>.apk
// Returns start offset of <12-hex> inside p, or -1.
/// Fleet-manifest-gc helper: match versioned apk.
effect(mmap) fn fg_match_versioned_apk(p:int, len:int) -> int =
  len < 30 ? (0 - 1) : (
    fg_ub(p, 0) == 109 && fg_ub(p, 1) == 121 && fg_ub(p, 2) == 118 && fg_ub(p, 3) == 112 &&
    fg_ub(p, 4) == 110 && fg_ub(p, 5) == 45 && fg_ub(p, 6) == 50 && fg_ub(p, 7) == 46 &&
    fg_ub(p, 8) == 52 && fg_ub(p, 9) == 46 ? (
      let d_end = iterate(fg_skip_digits_step, 12, 10, p) in
      d_end <= 10 || d_end >= len || fg_ub(p, d_end) != 45 ? (0 - 1) : (
        let c0 = d_end + 1 in
        let h0 = (c0 + 5 <= len && fg_ub(p, c0) == 98 && fg_ub(p, c0 + 1) == 101 && fg_ub(p, c0 + 2) == 116 && fg_ub(p, c0 + 3) == 97 && fg_ub(p, c0 + 4) == 45) ? c0 + 5 :
                 ((c0 + 7 <= len && fg_ub(p, c0) == 99 && fg_ub(p, c0 + 1) == 97 && fg_ub(p, c0 + 2) == 110 && fg_ub(p, c0 + 3) == 97 && fg_ub(p, c0 + 4) == 114 && fg_ub(p, c0 + 5) == 121 && fg_ub(p, c0 + 6) == 45) ? c0 + 7 :
                 ((c0 + 12 <= len && fg_ub(p, c0) == 97 && fg_ub(p, c0 + 1) == 117 && fg_ub(p, c0 + 2) == 116 && fg_ub(p, c0 + 3) == 111 && fg_ub(p, c0 + 4) == 45 && fg_ub(p, c0 + 5) == 117 && fg_ub(p, c0 + 6) == 112 && fg_ub(p, c0 + 7) == 100 && fg_ub(p, c0 + 8) == 97 && fg_ub(p, c0 + 9) == 116 && fg_ub(p, c0 + 10) == 101 && fg_ub(p, c0 + 11) == 45) ? c0 + 12 : (0 - 1))) in
        h0 < 0 || h0 + 16 != len ? (0 - 1) : (
          fg_is_hex_n(p + h0, 12) == 1 && fg_ub(p, h0 + 12) == 46 && fg_ub(p, h0 + 13) == 97 && fg_ub(p, h0 + 14) == 112 && fg_ub(p, h0 + 15) == 107 ? h0 : (0 - 1)
        )
      )
    ) : (0 - 1)
  );

/// Returns 1 if stat mode matches reg, else 0.
effect(mmap) fn fg_s_is_reg(st:int) -> int = ((buf_u64(st, 24) & 65535) & 61440) == 32768 ? 1 : 0;

/// Fleet-manifest-gc helper: hex byte.
effect(mmap) fn fg_hex_byte(hi:int, lo:int) -> int =
  let hv = hi >= 97 ? hi - 87 : hi - 48 in let lv = lo >= 97 ? lo - 87 : lo - 48 in
  (hv << 4) | lv;

/// Iterate step for SHA-256 (eq hex64).
effect(mmap) fn fg_sha_eq_hex64_step(acc:int, i:int, cfg:int) -> int =
  acc == 0 ? 0 : (
    let raw = buf_u64(cfg, 0) in let hexp = buf_u64(cfg, 8) in
    fg_ub(raw, i) == fg_hex_byte(fg_ub(hexp, i * 2), fg_ub(hexp, i * 2 + 1)) ? 1 : 0
  );

/// Matches SHA-256 CLI flag (hex64).
effect(mmap) fn fg_sha_eq_hex64(raw:int, hexp:int, cfg:int) -> int =
  let z = buf_set_u64(cfg, 0, raw) + buf_set_u64(cfg, 8, hexp) in
  iterate(fg_sha_eq_hex64_step, 32, 1, cfg) + (z & 0);

/// Iterate step for SHA-256 (eq 32).
effect(mmap) fn fg_sha_eq_32_step(acc:int, i:int, cfg:int) -> int = acc == 0 ? 0 : (fg_ub(buf_u64(cfg, 0), i) == fg_ub(buf_u64(cfg, 8), i) ? 1 : 0);

/// Iterate step performing rel cnt.
effect(mmap) fn fg_rel_cnt_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off + 19 >= nb ? nb : (
    let db = buf_u64(cfg, 0) in let rl = fg_u16(db, off + 16) in
    rl < 20 || off + rl > nb ? nb : (
      let np = db + off + 19 in let nl = fg_cstr_len(np) in let mem = buf_u64(cfg, 16) in
      let z = (fg_is_hex40(np, nl) == 1 && fg_ub(db, off + 18) == 4) ?
        buf_set_u64(mem, 322880, buf_u64(mem, 322880) + 1) : 0 in
      off + rl + (z & 0)
    )
  );

/// Iterate step performing art scan.
effect(mmap) fn fg_art_scan_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off + 19 >= nb ? nb : (
    let db = buf_u64(cfg, 0) in let rl = fg_u16(db, off + 16) in
    rl < 20 || off + rl > nb ? nb : (
      let np = db + off + 19 in let nl = fg_cstr_len(np) in let mem = buf_u64(cfg, 16) in let cnt = buf_u64(mem, 322896) in
      let z = (fg_is_sha64_apk(np, nl) == 1 && cnt < 64) ? (
        let ap = mem + 321408 in let sb = mem + 322688 in let sc = mem + 323456 in let _j = fg_join2(ap, mem + 321024, 31, np, nl, sc) in let lr = sys_lstat(ap + (_j & 0), sb) in
        let ok = lr == 0 && fg_s_is_reg(sb) == 1 && buf_u64(sb, 48) >= 1048576 && buf_u64(sb, 88) < buf_u64(mem, 322928) ? 1 : 0 in
        ok == 1 ? (
          let ent = mem + 312704 + cnt * 128 in let _c = fg_cp_n(ent, np, 68, sc) in
          let _z0 = fg_sb(ent, 68, 0) +
                    buf_set_u64(ent, 72, buf_u64(sb, 0)) +
                    buf_set_u64(ent, 80, buf_u64(sb, 8)) +
                    buf_set_u64(ent, 88, buf_u64(sb, 24) & 4294967295) +
                    buf_set_u64(ent, 96, buf_u64(sb, 28) & 4294967295) +
                    buf_set_u64(ent, 104, buf_u64(sb, 32) & 4294967295) +
                    buf_set_u64(ent, 112, buf_u64(sb, 48)) +
                    buf_set_u64(ent, 120, buf_u64(sb, 88)) in
          buf_set_u64(mem, 322896, cnt + 1) + ((_c + _z0) & 0)
        ) : 0
      ) : 0 in
      off + rl + (z & 0)
    )
  );

/// Iterate step performing apk match one.
effect(mmap, fs_ro, fs_rw, openat, read, close, fork, execve, wait4, exit_group) fn fg_apk_match_one_step(acc:int, idx:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 0) in let vname = buf_u64(cfg, 8) in let h0 = buf_u64(cfg, 16) in let vsb = mem + 322688 in let sc = mem + 323456 in let ent = mem + 312704 + idx * 128 in
  fg_eq_n(ent, vname + h0, 12, sc) == 0 ? acc : (
    let same_id = buf_u64(ent, 72) == buf_u64(vsb, 0) &&
                  buf_u64(ent, 80) != buf_u64(vsb, 8) &&
                  buf_u64(ent, 88) == (buf_u64(vsb, 24) & 4294967295) &&
                  buf_u64(ent, 96) == (buf_u64(vsb, 28) & 4294967295) &&
                  buf_u64(ent, 104) == (buf_u64(vsb, 32) & 4294967295) &&
                  buf_u64(ent, 112) == buf_u64(vsb, 48) ? 1 : 0 in
    same_id == 0 ? acc : (
      let ap = mem + 321408 in let vp = mem + 321664 in let _ja = fg_join2(ap, mem + 321024, 31, ent, 68, sc) in let out1 = mem + 263424 in let out2 = mem + 263456 in
      let s1 = fg_sha256_file(ap + (_ja & 0), mem, out1) in let s2 = s1 == 1 ? fg_sha256_file(vp, mem, out2) : 0 in
      let eqh = s2 == 1 ? (
        let zc = buf_set_u64(sc, 0, out1) + buf_set_u64(sc, 8, out2) in
        iterate(fg_sha_eq_32_step, 32, 1, sc) + (zc & 0)
      ) : 0 in
      let eqs = eqh == 1 ? fg_sha_eq_hex64(out1, ent, sc) : 0 in let okp = eqs == 1 && fg_is_proc_ref(ap, mem) == 0 && fg_is_proc_ref(vp, mem) == 0 ? 1 : 0 in
      okp == 0 ? acc : (
        let apply = buf_u64(mem, 217000) in let sz = buf_u64(ent, 112) in let ob = mem + 153000 in let olen = buf_u64(mem, 152104) in
        apply == 0 ? (
          let p1 = fg_wr_apk_cand(ob, olen) in let _c = fg_cp_n(ob + p1, ent, 68, sc) in let _sp = fg_sb(ob, p1 + 68, 32) in let p2 = fg_wr_dec_f(ob, p1 + 69 + ((_c + _sp) & 0), sz, sc) in let _nl = fg_sb(ob, p2, 10) in
          let _u = buf_set_u64(mem, 152104, p2 + 1 + (_nl & 0)) +
                   buf_set_u64(mem, 322904, buf_u64(mem, 322904) + 1) +
                   buf_set_u64(mem, 322912, buf_u64(mem, 322912) + sz) in
          acc + 1 + (_u & 0)
        ) : (
          let grc = fg_check_entrypoint_guard(ap, mem) in
          grc != 0 ? (
            let _e = grc == 78 ? buf_set_u64(mem, 217008, 78) : 0 in
            acc + (_e & 0)
          ) : (
            let stg = mem + 321920 in let _js = fg_join2(stg, mem + 321024, 31, ent, 68, sc) in let _sx = fg_sb(stg, _js + 68, 46) + fg_sb(stg, _js + 69, 103) + fg_sb(stg, _js + 70, 99) + fg_sb(stg, _js + 71, 0) in
            let ln_bin = mem + 323008 in let ddash = mem + 323024 in let argv = mem + 323040 in let envp = mem + 323104 in let wstat = mem + 323120 in
            let _za = fg_put_bin_ln(ln_bin) + fg_put_dd(ddash) +
                      buf_set_u64(argv, 0, ln_bin) + buf_set_u64(argv, 8, ddash) +
                      buf_set_u64(argv, 16, vp) + buf_set_u64(argv, 24, stg) +
                      buf_set_u64(argv, 32, 0) + buf_set_u64(envp, 0, 0) in
            let lrc = fg_run_argv(ln_bin + ((_sx + _za) & 0), argv, envp, wstat) in let rrc = lrc == 0 ? sys_rename(stg, ap) : (0 - 1) in let _ul = rrc != 0 ? sys_unlinkat(0 - 100, stg, 0) : 0 in
            rrc == 0 ? (
              let p1 = fg_wr_apk_dedup(ob, olen) in let _c = fg_cp_n(ob + p1, ent, 68, sc) in let _sp = fg_sb(ob, p1 + 68, 32) in let p2 = fg_wr_dec_f(ob, p1 + 69 + ((_c + _sp) & 0), sz, sc) in let _nl = fg_sb(ob, p2, 10) in
              let _u = buf_set_u64(mem, 152104, p2 + 1 + (_nl & 0)) +
                       buf_set_u64(mem, 322904, buf_u64(mem, 322904) + 1) +
                       buf_set_u64(mem, 322912, buf_u64(mem, 322912) + sz) in
              acc + 1 + ((_u + _ul) & 0)
            ) : (acc + (_ul & 0))
          )
        )
      )
    )
  );

/// Iterate step performing pub scan.
effect(mmap, fs_ro, fs_rw, openat, read, close, fork, execve, wait4, exit_group) fn fg_pub_scan_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off + 19 >= nb ? nb : (
    let db = buf_u64(cfg, 0) in let rl = fg_u16(db, off + 16) in
    rl < 20 || off + rl > nb ? nb : (
      let np = db + off + 19 in let nl = fg_cstr_len(np) in let h0 = fg_match_versioned_apk(np, nl) in let mem = buf_u64(cfg, 16) in let acnt = buf_u64(mem, 322896) in
      let z = (h0 >= 0 && acnt > 0) ? (
        let vp = mem + 321664 in let vsb = mem + 322688 in let sc = mem + 323456 in let _jv = fg_join2(vp, mem + 320896, 17, np, nl, sc) in let lr = sys_lstat(vp + (_jv & 0), vsb) in
        let ok = lr == 0 && fg_s_is_reg(vsb) == 1 && buf_u64(vsb, 48) >= 1048576 && buf_u64(vsb, 88) < buf_u64(mem, 322928) ? 1 : 0 in
        ok == 1 ? (
          let mcfg = mem + 323200 in let _zm = buf_set_u64(mcfg, 0, mem) + buf_set_u64(mcfg, 8, np) + buf_set_u64(mcfg, 16, h0) in
          iterate(fg_apk_match_one_step, acnt, 0, mcfg) + (_zm & 0)
        ) : 0
      ) : 0 in
      off + rl + (z & 0)
    )
  );

/// Appends formatted output segment (rel cand) into buffer.
effect(mmap) fn fg_wr_rel_cand(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 82) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 76) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 65) + fg_sb(ob, o + 5, 83) + fg_sb(ob, o + 6, 69) + fg_sb(ob, o + 7, 95) in
  let z2 = fg_sb(ob, o + 8, 67) + fg_sb(ob, o + 9, 65) + fg_sb(ob, o + 10, 78) + fg_sb(ob, o + 11, 68) in let z3 = fg_sb(ob, o + 12, 73) + fg_sb(ob, o + 13, 68) + fg_sb(ob, o + 14, 65) + fg_sb(ob, o + 15, 84) in
  let z4 = fg_sb(ob, o + 16, 69) + fg_sb(ob, o + 17, 32) in
  o + 18 + ((z0 + z1 + z2 + z3 + z4) & 0);

/// Appends formatted output segment (rel rem) into buffer.
effect(mmap) fn fg_wr_rel_rem(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 82) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 76) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 65) + fg_sb(ob, o + 5, 83) + fg_sb(ob, o + 6, 69) + fg_sb(ob, o + 7, 95) in
  let z2 = fg_sb(ob, o + 8, 82) + fg_sb(ob, o + 9, 69) + fg_sb(ob, o + 10, 77) + fg_sb(ob, o + 11, 79) in let z3 = fg_sb(ob, o + 12, 86) + fg_sb(ob, o + 13, 69) + fg_sb(ob, o + 14, 68) + fg_sb(ob, o + 15, 32) in
  o + 16 + ((z0 + z1 + z2 + z3) & 0);

/// Appends formatted output segment (rel def) into buffer.
effect(mmap) fn fg_wr_rel_def(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 82) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 76) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 65) + fg_sb(ob, o + 5, 83) + fg_sb(ob, o + 6, 69) + fg_sb(ob, o + 7, 95) in
  let z2 = fg_sb(ob, o + 8, 68) + fg_sb(ob, o + 9, 69) + fg_sb(ob, o + 10, 70) + fg_sb(ob, o + 11, 69) in let z3 = fg_sb(ob, o + 12, 82) + fg_sb(ob, o + 13, 82) + fg_sb(ob, o + 14, 69) + fg_sb(ob, o + 15, 68) in
  let z4 = fg_sb(ob, o + 16, 95) + fg_sb(ob, o + 17, 78) + fg_sb(ob, o + 18, 79) + fg_sb(ob, o + 19, 78) in let z5 = fg_sb(ob, o + 20, 69) + fg_sb(ob, o + 21, 77) + fg_sb(ob, o + 22, 80) + fg_sb(ob, o + 23, 84) in
  let z6 = fg_sb(ob, o + 24, 89) + fg_sb(ob, o + 25, 32) in
  o + 26 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0);

/// Appends formatted output segment (gen cand) into buffer.
effect(mmap) fn fg_wr_gen_cand(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 71) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 78) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 65) + fg_sb(ob, o + 6, 84) + fg_sb(ob, o + 7, 73) in
  let z2 = fg_sb(ob, o + 8, 79) + fg_sb(ob, o + 9, 78) + fg_sb(ob, o + 10, 95) + fg_sb(ob, o + 11, 67) in let z3 = fg_sb(ob, o + 12, 65) + fg_sb(ob, o + 13, 78) + fg_sb(ob, o + 14, 68) + fg_sb(ob, o + 15, 73) in
  let z4 = fg_sb(ob, o + 16, 68) + fg_sb(ob, o + 17, 65) + fg_sb(ob, o + 18, 84) + fg_sb(ob, o + 19, 69) in let z5 = fg_sb(ob, o + 20, 32) in
  o + 21 + ((z0 + z1 + z2 + z3 + z4 + z5) & 0);

/// Appends formatted output segment (gen rem) into buffer.
effect(mmap) fn fg_wr_gen_rem(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 71) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 78) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 65) + fg_sb(ob, o + 6, 84) + fg_sb(ob, o + 7, 73) in
  let z2 = fg_sb(ob, o + 8, 79) + fg_sb(ob, o + 9, 78) + fg_sb(ob, o + 10, 95) + fg_sb(ob, o + 11, 82) in let z3 = fg_sb(ob, o + 12, 69) + fg_sb(ob, o + 13, 77) + fg_sb(ob, o + 14, 79) + fg_sb(ob, o + 15, 86) in
  let z4 = fg_sb(ob, o + 16, 69) + fg_sb(ob, o + 17, 68) + fg_sb(ob, o + 18, 32) in
  o + 19 + ((z0 + z1 + z2 + z3 + z4) & 0);

/// Appends formatted output segment (gen def) into buffer.
effect(mmap) fn fg_wr_gen_def(ob:int, o:int) -> int =
  let z0 = fg_sb(ob, o + 0, 71) + fg_sb(ob, o + 1, 69) + fg_sb(ob, o + 2, 78) + fg_sb(ob, o + 3, 69) in let z1 = fg_sb(ob, o + 4, 82) + fg_sb(ob, o + 5, 65) + fg_sb(ob, o + 6, 84) + fg_sb(ob, o + 7, 73) in
  let z2 = fg_sb(ob, o + 8, 79) + fg_sb(ob, o + 9, 78) + fg_sb(ob, o + 10, 95) + fg_sb(ob, o + 11, 68) in let z3 = fg_sb(ob, o + 12, 69) + fg_sb(ob, o + 13, 70) + fg_sb(ob, o + 14, 69) + fg_sb(ob, o + 15, 82) in
  let z4 = fg_sb(ob, o + 16, 82) + fg_sb(ob, o + 17, 69) + fg_sb(ob, o + 18, 68) + fg_sb(ob, o + 19, 95) in let z5 = fg_sb(ob, o + 20, 78) + fg_sb(ob, o + 21, 79) + fg_sb(ob, o + 22, 78) + fg_sb(ob, o + 23, 69) in
  let z6 = fg_sb(ob, o + 24, 77) + fg_sb(ob, o + 25, 80) + fg_sb(ob, o + 26, 84) + fg_sb(ob, o + 27, 89) in let z7 = fg_sb(ob, o + 28, 32) in
  o + 29 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0);

// Copy trailing 40-hex commit name from symlink target into dst (returns 1 if valid, 0 else).
/// Reads cur commit40 from disk into buffer.
effect(mmap, fs_ro) fn fg_read_cur_commit40(link_path:int, lbuf:int, dst:int, sc:int) -> int =
  let rn = sys_readlink(link_path, lbuf, 511) in
  rn < 40 ? 0 : (
    let start = rn - 40 in
    fg_is_hex40(lbuf + start, 40) == 1 ? (
      let _c = fg_cp_n(dst, lbuf + start, 40, sc) in let _z = fg_sb(dst, 40, 0) in
      1 + ((_c + _z) & 0)
    ) : 0
  );

// Swap two 64-byte commit-mtime entries at base + i*64 and base + j*64.
/// Fleet-manifest-gc helper: swap ent64.
effect(mmap) fn fg_swap_ent64(base:int, i:int, j:int, sc:int) -> int =
  i == j ? 0 : (
    let a = base + i * 64 in let b = base + j * 64 in let _c1 = fg_cp_n(sc, a, 41, sc + 64) in let _c2 = fg_cp_n(a, b, 41, sc + 64) in
    let _c3 = fg_cp_n(b, sc, 41, sc + 64) in let ma = buf_u64(a, 48) in let mb = buf_u64(b, 48) in let _m = buf_set_u64(a, 48, mb) + buf_set_u64(b, 48, ma) in
    (_c1 + _c2 + _c3 + _m) & 0
  );

// Inner step: find index of maximum mtime in [i .. n-1]
/// Iterate step performing sort inner.
effect(mmap) fn fg_sort_inner_step(best:int, k:int, cfg:int) -> int =
  let base = buf_u64(cfg, 0) in let start = buf_u64(cfg, 8) in let j = start + k in let mj = buf_u64(base + j * 64, 48) in let mb = buf_u64(base + best * 64, 48) in
  mj > mb ? j : best;

// Outer step: descending selection sort on mtime for n entries at base.
/// Iterate step performing sort outer.
effect(mmap) fn fg_sort_outer_step(acc:int, i:int, cfg:int) -> int =
  let base = buf_u64(cfg, 0) in let n = buf_u64(cfg, 16) in let sc = buf_u64(cfg, 24) in let rem = n - i in
  rem <= 1 ? acc : (
    let _s = buf_set_u64(cfg, 8, i) in let best = iterate(fg_sort_inner_step, rem, i, cfg) in let _sw = fg_swap_ent64(base, i, best, sc) in
    acc + ((_s + _sw) & 0)
  );

/// Fleet-manifest-gc helper: sort desc mtime.
effect(mmap) fn fg_sort_desc_mtime(base:int, n:int, cfg:int, sc:int) -> int =
  n <= 1 ? 0 : (
    let _z = buf_set_u64(cfg, 0, base) + buf_set_u64(cfg, 16, n) + buf_set_u64(cfg, 24, sc) in
    iterate(fg_sort_outer_step, n - 1, 0, cfg) + (_z & 0)
  );

// Collect <40-hex> directories with st_mtime into tbl (max 64 entries, 64B each).
/// Iterate step performing collect hex40.
effect(mmap, fs_ro) fn fg_collect_hex40_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off + 19 >= nb ? nb : (
    let db = buf_u64(cfg, 0) in let rl = fg_u16(db, off + 16) in
    rl < 20 || off + rl > nb ? nb : (
      let np = db + off + 19 in let nl = fg_cstr_len(np) in let mem = buf_u64(cfg, 16) in let tbl = buf_u64(cfg, 24) in
      let cnt_off = buf_u64(cfg, 32) in let dirp = buf_u64(cfg, 40) in let dirl = buf_u64(cfg, 48) in let cnt = buf_u64(mem, cnt_off) in
      let z = (fg_is_hex40(np, nl) == 1 && fg_ub(db, off + 18) == 4 && cnt < 64) ? (
        let fp = mem + 321408 in let sb = mem + 322688 in let sc = mem + 323456 in let _j = fg_join2(fp, dirp, dirl, np, 40, sc) in let lr = sys_lstat(fp + (_j & 0), sb) in
        lr == 0 && fg_s_is_dir(sb) == 1 ? (
          let ent = tbl + cnt * 64 in let _c = fg_cp_n(ent, np, 40, sc) in let _z0 = fg_sb(ent, 40, 0) + buf_set_u64(ent, 48, buf_u64(sb, 88)) in
          buf_set_u64(mem, cnt_off, cnt + 1) + ((_c + _z0) & 0)
        ) : 0
      ) : 0 in
      off + rl + (z & 0)
    )
  );

// Evaluate retention for sorted entries at tbl (kind=0 release, kind=1 generation).
/// Iterate step performing eval ret.
effect(mmap, fs_ro, fs_rw, openat, read, close, getdents64, fork, execve, wait4, exit_group) fn fg_eval_ret_step(acc:int, idx:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 0) in let tbl = buf_u64(cfg, 8) in let keep = buf_u64(cfg, 16) in let cur_ok = buf_u64(cfg, 24) in
  let cur_p = buf_u64(cfg, 32) in let dirp = buf_u64(cfg, 40) in let dirl = buf_u64(cfg, 48) in let cutoff = buf_u64(cfg, 56) in
  let kind = buf_u64(cfg, 64) in let cnt_res_off = buf_u64(cfg, 72) in let ent = tbl + idx * 64 in let mt = buf_u64(ent, 48) in
  let sc = mem + 323456 in let is_cur = cur_ok == 1 && fg_eq_n(ent, cur_p, 40, sc) == 1 ? 1 : 0 in let old = cutoff == 0 ? 1 : (mt < cutoff ? 1 : 0) in
  (idx < keep || is_cur == 1 || old == 0) ? acc : (
    let apply = buf_u64(mem, 217000) in let ob = mem + 153000 in let olen = buf_u64(mem, 152104) in let fp = mem + 321408 in let _j = fg_join2(fp, dirp, dirl, ent, 40, sc) in
    apply == 0 ? (
      let p1 = kind == 0 ? fg_wr_rel_cand(ob, olen) : fg_wr_gen_cand(ob, olen) in let _c = fg_cp_n(ob + p1, ent, 40, sc) in let _z = fg_sb(ob, p1 + 40, 32) + fg_sb(ob, p1 + 41, 48) + fg_sb(ob, p1 + 42, 10) in
      let _u = buf_set_u64(mem, 152104, p1 + 43 + ((_c + _z + _j) & 0)) +
               buf_set_u64(mem, cnt_res_off, buf_u64(mem, cnt_res_off) + 1) in
      acc + 1 + (_u & 0)
    ) : (
      let grc = fg_check_entrypoint_guard(fp + (_j & 0), mem) in let ok_g = grc == 0 ? 1 : 0 in
      let ok_m = ok_g == 1 && fg_is_mounted_under(fp, mem) == 0 ? 1 : 0 in let ok_p = ok_m == 1 && fg_is_proc_ref(fp, mem) == 0 ? 1 : 0 in let emp = ok_p == 1 ? fg_is_empty_dir(fp, mem + 149504, mem + 150000) : 0 in
      emp == 1 ? (
        let cfd = sys_openat(0 - 100, fp, 196608, 0) in let _ccl = cfd >= 0 ? sys_close(cfd) : 0 in let ur = cfd >= 0 ? sys_unlinkat(0 - 100, fp, 512) : (0 - 1) in
        ur == 0 ? (
          let p1 = kind == 0 ? fg_wr_rel_rem(ob, olen) : fg_wr_gen_rem(ob, olen) in let _c = fg_cp_n(ob + p1, ent, 40, sc) in let _z = fg_sb(ob, p1 + 40, 32) + fg_sb(ob, p1 + 41, 48) + fg_sb(ob, p1 + 42, 10) in
          let _u = buf_set_u64(mem, 152104, p1 + 43 + ((_c + _z + _ccl) & 0)) +
                   buf_set_u64(mem, cnt_res_off, buf_u64(mem, cnt_res_off) + 1) in
          acc + 1 + (_u & 0)
        ) : (acc + (_ccl & 0))
      ) : (
        let p1 = kind == 0 ? fg_wr_rel_def(ob, olen) : fg_wr_gen_def(ob, olen) in let _c = fg_cp_n(ob + p1, ent, 40, sc) in let _nl = fg_sb(ob, p1 + 40, 10) in
        let _u = buf_set_u64(mem, 152104, p1 + 41 + ((_c + _nl) & 0)) +
                 buf_set_u64(mem, 217008, 78) in
        acc + (_u & 0)
      )
    )
  );

/// Executes fsgc subcommand handler.
effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, time, fork, execve, wait4, exit_group) fn fg_do_fsgc(mem:int, apply:int) -> int =
  let sc = mem + 151040 in let lpath = mem + 148000 in let rpath = mem + 148256 in
  let gpath = mem + 148384 in let ts = mem + 147456 in let ob = mem + 153000 in let db = mem + 131072 in let db2 = mem + 296320 in let cfg = mem + 150500 in
  let z0 = fg_put_lock_path(lpath) + fg_put_rel_dir(rpath) + fg_put_gen_dir(gpath) +
           fg_put_pub_dir(mem + 320896) + fg_put_art_dir(mem + 321024) +
           fg_put_rel_cur(mem + 321152) + fg_put_gen_cur(mem + 321280) +
           buf_set_u64(mem, 152096, 0) + buf_set_u64(mem, 152104, 0) + buf_set_u64(mem, 152112, 0) +
           buf_set_u64(mem, 217000, apply) + buf_set_u64(mem, 217008, 0) +
           buf_set_u64(mem, 322880, 0) + buf_set_u64(mem, 322888, 0) +
           buf_set_u64(mem, 322896, 0) + buf_set_u64(mem, 322904, 0) +
           buf_set_u64(mem, 322912, 0) in
  let lfd = sys_openat(0 - 100, lpath + (z0 & 0), 131138, 384) in
  lfd < 0 ? 2 : (
    let fl = sys_flock(lfd, 6) in
    fl < 0 ? (
      let cl = sys_close(lfd) in let p1 = fg_wr_deferred(ob, 0) in let w = sys_write(1, ob, p1) in
      w == p1 ? (0 + (cl & 0)) : 1
    ) : (
      let _ct = sys_clock_gettime(0, ts) in let now = buf_u64(ts, 0) in let cutoff = now - 172800 + (_ct & 0) in let _zt = buf_set_u64(mem, 322920, now) + buf_set_u64(mem, 322928, now - 7200) in
      // Phase 1: stage_gc
      let rfd = sys_openat(0 - 100, rpath, 65536, 0) in let rnb = rfd >= 0 ? sys_getdents64(rfd, db, 16384) : (0 - 1) in let _rcl = rfd >= 0 ? sys_close(rfd) : 0 in
      let _zr = buf_set_u64(cfg, 0, db) + buf_set_u64(cfg, 8, rnb > 0 ? rnb : 0) +
                buf_set_u64(cfg, 16, sc) + buf_set_u64(cfg, 24, mem) + buf_set_u64(cfg, 32, cutoff) in
      let _st = rnb > 0 ? iterate(fg_stage_buf_step, 128, 0, cfg) : 0 in let o1 = buf_u64(mem, 152104) + ((_zt + _rcl + _zr + _st) & 0) in
      let o2 = apply == 1 ? fg_wr_sres_app(ob, o1) : fg_wr_sres(ob, o1) in let o3 = fg_wr_dec_f(ob, o2, buf_u64(mem, 152096), sc) in
      let o4 = fg_wr_bytes(ob, o3) in let _z0 = fg_sb(ob, o4, 48) + fg_sb(ob, o4 + 1, 10) in let o4b = o4 + 2 + (_z0 & 0) in
      // Phase 2: release_gc (sorted descending mtime, keep 30 + current + newer than 30d)
      let _r0 = buf_set_u64(mem, 152104, o4b) + buf_set_u64(mem, 322936, 0) in let rcur_ok = fg_read_cur_commit40(mem + 321152, mem + 322176, mem + 332288, sc) in
      let _rc0 = buf_set_u64(cfg, 0, db) + buf_set_u64(cfg, 8, rnb > 0 ? rnb : 0) + buf_set_u64(cfg, 16, mem) +
                 buf_set_u64(cfg, 24, mem + 324096) + buf_set_u64(cfg, 32, 322880) +
                 buf_set_u64(cfg, 40, rpath) + buf_set_u64(cfg, 48, 27) in
      let _rc1 = rnb > 0 ? iterate(fg_collect_hex40_step, 128, 0, cfg) : 0 in let rel_cnt = buf_u64(mem, 322880) + ((_r0 + _rc0 + _rc1) & 0) in let _rs = fg_sort_desc_mtime(mem + 324096, rel_cnt, mem + 323200, sc) in
      let _re0 = buf_set_u64(cfg, 0, mem) + buf_set_u64(cfg, 8, mem + 324096) + buf_set_u64(cfg, 16, 30) +
                 buf_set_u64(cfg, 24, rcur_ok) + buf_set_u64(cfg, 32, mem + 332288) +
                 buf_set_u64(cfg, 40, rpath) + buf_set_u64(cfg, 48, 27) +
                 buf_set_u64(cfg, 56, now - 2592000) + buf_set_u64(cfg, 64, 0) + buf_set_u64(cfg, 72, 322936) in
      let _re1 = rel_cnt > 30 ? iterate(fg_eval_ret_step, rel_cnt, 0, cfg) : 0 in let o5a = buf_u64(mem, 152104) + ((_rs + _re0 + _re1) & 0) in let rel_res_cnt = buf_u64(mem, 322936) in
      let o5h = apply == 1 ? fg_wr_rel_hdr_a(ob, o5a) : fg_wr_rel_hdr_d(ob, o5a) in let o5c = fg_wr_dec_f(ob, o5h, rel_res_cnt, sc) in
      let o5b = fg_wr_bytes(ob, o5c) in let _o5z = fg_sb(ob, o5b, 48) + fg_sb(ob, o5b + 1, 10) in let o5 = o5b + 2 + (_o5z & 0) in
      // Phase 3: generations_gc (sorted descending mtime, keep 3 + current symlink)
      let gfd = sys_openat(0 - 100, gpath, 65536, 0) in let gnb = gfd >= 0 ? sys_getdents64(gfd, db, 16384) : (0 - 1) in let _gcl = gfd >= 0 ? sys_close(gfd) : 0 in
      let _g0 = buf_set_u64(mem, 152104, o5) + buf_set_u64(mem, 322944, 0) + buf_set_u64(mem, 322888, 0) in let gcur_ok = fg_read_cur_commit40(mem + 321280, mem + 322176, mem + 332352, sc) in
      let _zg = buf_set_u64(cfg, 0, db) + buf_set_u64(cfg, 8, gnb > 0 ? gnb : 0) + buf_set_u64(cfg, 16, mem) +
                buf_set_u64(cfg, 24, mem + 328192) + buf_set_u64(cfg, 32, 322888) +
                buf_set_u64(cfg, 40, gpath) + buf_set_u64(cfg, 48, 50) in
      let _gn = gnb > 0 ? iterate(fg_collect_hex40_step, 64, 0, cfg) : 0 in let gen_cnt = buf_u64(mem, 322888) + ((_gcl + _g0 + _zg + _gn) & 0) in let _gs = fg_sort_desc_mtime(mem + 328192, gen_cnt, mem + 323200, sc) in
      let _ge0 = buf_set_u64(cfg, 0, mem) + buf_set_u64(cfg, 8, mem + 328192) + buf_set_u64(cfg, 16, 3) +
                 buf_set_u64(cfg, 24, gcur_ok) + buf_set_u64(cfg, 32, mem + 332352) +
                 buf_set_u64(cfg, 40, gpath) + buf_set_u64(cfg, 48, 50) +
                 buf_set_u64(cfg, 56, 0) + buf_set_u64(cfg, 64, 1) + buf_set_u64(cfg, 72, 322944) in
      let _ge1 = gen_cnt > 3 ? iterate(fg_eval_ret_step, gen_cnt, 0, cfg) : 0 in let o6a = buf_u64(mem, 152104) + ((_gs + _ge0 + _ge1) & 0) in let gen_res_cnt = buf_u64(mem, 322944) in let gen_kept = gen_cnt - gen_res_cnt in
      let o6 = gfd < 0 ? (apply == 1 ? fg_wr_gres_app_s(ob, o6a) : fg_wr_gen_skip_d(ob, o6a)) : (
        let p = apply == 1 ? fg_wr_gen_hdr_a(ob, o6a) : fg_wr_gen_hdr_d(ob, o6a) in let p1 = fg_wr_dec_f(ob, p, gen_res_cnt, sc) in let p2 = fg_wr_bytes(ob, p1) in let _z0 = fg_sb(ob, p2, 48) in
        let p3 = fg_wr_kept_sp(ob, p2 + 1 + (_z0 & 0)) in let p4 = fg_wr_dec_f(ob, p3, gen_kept, sc) in let _nl = fg_sb(ob, p4, 10) in
        p4 + 1 + (_nl & 0)
      ) in
      // Phase 4: apk_gc (SHA-256 streaming dedup)
      let _upd_o = buf_set_u64(mem, 152104, o6) in let afd = sys_openat(0 - 100, mem + 321024 + (_upd_o & 0), 65536, 0) in
      let anb = afd >= 0 ? sys_getdents64(afd, db2, 16384) : (0 - 1) in let _acl = afd >= 0 ? sys_close(afd) : 0 in let _za1 = buf_set_u64(cfg, 0, db2) + buf_set_u64(cfg, 8, anb > 0 ? anb : 0) + buf_set_u64(cfg, 16, mem) in
      let _as1 = anb > 0 ? iterate(fg_art_scan_step, 128, 0, cfg) : 0 in let pfd = buf_u64(mem, 322896) > 0 ? sys_openat(0 - 100, mem + 320896 + ((_acl + _za1 + _as1) & 0), 65536, 0) : (0 - 1) in
      let pnb = pfd >= 0 ? sys_getdents64(pfd, db2, 16384) : (0 - 1) in let _pcl = pfd >= 0 ? sys_close(pfd) : 0 in let _zp1 = buf_set_u64(cfg, 0, db2) + buf_set_u64(cfg, 8, pnb > 0 ? pnb : 0) + buf_set_u64(cfg, 16, mem) in
      let _ps1 = pnb > 0 ? iterate(fg_pub_scan_step, 128, 0, cfg) : 0 in let o6b = buf_u64(mem, 152104) + ((_pcl + _zp1 + _ps1) & 0) in let oa1 = apply == 1 ? fg_wr_apk_hdr_a(ob, o6b) : fg_wr_apk_hdr_d(ob, o6b) in
      let oa2 = fg_wr_dec_f(ob, oa1, buf_u64(mem, 322904), sc) in let oa3 = fg_wr_bytes(ob, oa2) in
      let oa4 = fg_wr_dec_f(ob, oa3, buf_u64(mem, 322912), sc) in let _anl = fg_sb(ob, oa4, 10) in let o7 = oa4 + 1 + (_anl & 0) in let ul = sys_flock(lfd, 8) in
      let cl = sys_close(lfd) in let w = sys_write(1, ob, o7) in let gb = buf_u64(mem, 217008) in
      gb != 0 ? (gb + ((ul + cl + w) & 0)) : (w == o7 ? (0 + ((ul + cl) & 0)) : 1)
    )
  );

// --- Native pure-GS zero-libc --tmp-media-gc (telegram_to_max cleanup) ---
/// Matches NUL-terminated CLI flag for tm gc.
effect(mmap) fn fg_eq_tm_gc(p:int) -> int =
  fg_ub(p, 0) == 45 && fg_ub(p, 1) == 45 && fg_ub(p, 2) == 116 && fg_ub(p, 3) == 109 &&
  fg_ub(p, 4) == 112 && fg_ub(p, 5) == 45 && fg_ub(p, 6) == 109 && fg_ub(p, 7) == 101 &&
  fg_ub(p, 8) == 100 && fg_ub(p, 9) == 105 && fg_ub(p, 10) == 97 && fg_ub(p, 11) == 45 &&
  fg_ub(p, 12) == 103 && fg_ub(p, 13) == 99 && fg_ub(p, 14) == 0 ? 1 : 0;

/// Matches NUL-terminated CLI flag for tm chk.
effect(mmap) fn fg_eq_tm_chk(p:int) -> int =
  fg_ub(p, 0) == 45 && fg_ub(p, 1) == 45 && fg_ub(p, 2) == 116 && fg_ub(p, 3) == 109 &&
  fg_ub(p, 4) == 112 && fg_ub(p, 5) == 45 && fg_ub(p, 6) == 109 && fg_ub(p, 7) == 101 &&
  fg_ub(p, 8) == 100 && fg_ub(p, 9) == 105 && fg_ub(p, 10) == 97 && fg_ub(p, 11) == 45 &&
  fg_ub(p, 12) == 99 && fg_ub(p, 13) == 104 && fg_ub(p, 14) == 101 && fg_ub(p, 15) == 99 &&
  fg_ub(p, 16) == 107 && fg_ub(p, 17) == 45 && fg_ub(p, 18) == 112 && fg_ub(p, 19) == 97 &&
  fg_ub(p, 20) == 116 && fg_ub(p, 21) == 104 && fg_ub(p, 22) == 0 ? 1 : 0;

/// Matches NUL-terminated CLI flag for dry run.
effect(mmap) fn fg_eq_dry_run(p:int) -> int =
  fg_ub(p, 0) == 45 && fg_ub(p, 1) == 45 && fg_ub(p, 2) == 100 && fg_ub(p, 3) == 114 &&
  fg_ub(p, 4) == 121 && fg_ub(p, 5) == 45 && fg_ub(p, 6) == 114 && fg_ub(p, 7) == 117 &&
  fg_ub(p, 8) == 110 && fg_ub(p, 9) == 0 ? 1 : 0;

/// Matches NUL-terminated CLI flag for max age h.
effect(mmap) fn fg_eq_max_age_h(p:int) -> int =
  fg_ub(p, 0) == 45 && fg_ub(p, 1) == 45 && fg_ub(p, 2) == 109 && fg_ub(p, 3) == 97 &&
  fg_ub(p, 4) == 120 && fg_ub(p, 5) == 45 && fg_ub(p, 6) == 97 && fg_ub(p, 7) == 103 &&
  fg_ub(p, 8) == 101 && fg_ub(p, 9) == 45 && fg_ub(p, 10) == 104 && fg_ub(p, 11) == 111 &&
  fg_ub(p, 12) == 117 && fg_ub(p, 13) == 114 && fg_ub(p, 14) == 115 && fg_ub(p, 15) == 0 ? 1 : 0;

/// Writes constant string/path (tm dir) into buffer.
effect(mmap) fn fg_put_tm_dir(b:int) -> int =
  let _a = fg_sb(b, 0, 47) + fg_sb(b, 1, 118) + fg_sb(b, 2, 97) + fg_sb(b, 3, 114) +
           fg_sb(b, 4, 47) + fg_sb(b, 5, 116) + fg_sb(b, 6, 109) + fg_sb(b, 7, 112) +
           fg_sb(b, 8, 47) + fg_sb(b, 9, 116) + fg_sb(b, 10, 101) + fg_sb(b, 11, 108) +
           fg_sb(b, 12, 101) + fg_sb(b, 13, 103) + fg_sb(b, 14, 114) + fg_sb(b, 15, 97) +
           fg_sb(b, 16, 109) + fg_sb(b, 17, 95) + fg_sb(b, 18, 116) + fg_sb(b, 19, 111) +
           fg_sb(b, 20, 95) + fg_sb(b, 21, 109) + fg_sb(b, 22, 97) + fg_sb(b, 23, 120) +
           fg_sb(b, 24, 47) + fg_sb(b, 25, 116) + fg_sb(b, 26, 109) + fg_sb(b, 27, 112) +
           fg_sb(b, 28, 95) + fg_sb(b, 29, 109) + fg_sb(b, 30, 101) + fg_sb(b, 31, 100) +
           fg_sb(b, 32, 105) + fg_sb(b, 33, 97) + fg_sb(b, 34, 0) in
  34 + (_a & 0);

/// Iterate step performing cstr eq.
effect(mmap) fn fg_cstr_eq_step(acc:int, i:int, cfg:int) -> int =
  acc != 1 ? acc : (
    let a = buf_u64(cfg, 0) in let b = buf_u64(cfg, 8) in let ca = fg_ub(a, i) in let cb = fg_ub(b, i) in
    ca != cb ? 0 : (ca == 0 ? 2 : 1)
  );

/// Fleet-manifest-gc helper: cstr eq.
effect(mmap) fn fg_cstr_eq(a:int, b:int, cfg:int) -> int =
  let _z = buf_set_u64(cfg, 0, a) + buf_set_u64(cfg, 8, b) in let r = iterate(fg_cstr_eq_step, 128, 1, cfg + (_z & 0)) in
  r == 2 ? 1 : 0;

/// Iterate step performing parse hours.
effect(mmap) fn fg_parse_hours_step(acc:int, i:int, p:int) -> int =
  let done = (acc >> 60) & 1 in
  done == 1 ? acc : (
    let c = fg_ub(p, i) in
    c >= 48 && c <= 57 ? ((acc & 1048575) * 10 + (c - 48)) : (acc | (1 << 60))
  );

/// Parses hours from buffer.
effect(mmap) fn fg_parse_hours(p:int) -> int =
  let r = iterate(fg_parse_hours_step, 8, 0, p) in
  let v = r & 1048575 in v > 87600 ? 87600 : v;

/// Iterate step parsing CLI flags for tmp-media-gc.
effect(mmap) fn fg_tm_arg_step(st:int, i:int, argc:int) -> int =
  let idx = i + 2 in
  idx >= argc ? st : (
    let sk = (st >> 40) & 1 in
    sk == 1 ? (st & (0 - 1 - (1 << 40))) : (
      let ap = cli_argv_ptr(idx) in
      fg_eq_dry_run(ap) == 1 ? (st | 1) : (
        fg_eq_max_age_h(ap) == 1 && idx + 1 < argc ? (
          (st & 1) | (fg_parse_hours(cli_argv_ptr(idx + 1)) << 16) | (1 << 40)
        ) : st
      )
    )
  );

/// Performs tmp-media-gc operation (s is reg).
effect(mmap) fn fg_tm_s_is_reg(sb:int) -> int = (buf_u64(sb, 24) & 61440) == 32768 ? 1 : 0;

/// Validates target path for tmp-media-gc (fail-closed, NUL-terminated).
effect(mmap, fs_ro, fs_rw, openat, read, close, getdents64, time) fn fg_tm_check_path(path:int, mem:int) -> int =
  let ref = mem + 350000 in let _r = fg_put_tm_dir(ref) in
  fg_cstr_eq(path, ref + (_r & 0), mem + 350128) == 0 ? (
    let w = sys_write(1, "TM_CHECK=BLOCKED_ALLOWLIST\n", 27) in 78 + (w & 0)
  ) : (
    let sb = mem + 350256 in let lr = sys_lstat(path, sb) in
    lr == 0 && fg_s_is_lnk(sb) == 1 ? (
      let w = sys_write(1, "TM_CHECK=BLOCKED_SYMLINK\n", 25) in 79 + (w & 0)
    ) : (
      fg_is_mounted_under(path, mem) == 1 ? (
        let w = sys_write(1, "TM_CHECK=BLOCKED_MOUNT\n", 23) in 79 + (w & 0)
      ) : (
        let w = sys_write(1, "TM_CHECK=SAFE\n", 14) in 0 + (w & 0)
      )
    )
  );

/// Iterate step for tmp-media-gc (scan).
effect(mmap, fs_ro, fs_rw, openat, read, close, getdents64, time) fn fg_tm_scan_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off + 19 >= nb ? nb : (
    let db = buf_u64(cfg, 0) in let rl = fg_u16(db, off + 16) in
    rl < 20 || off + rl > nb ? nb : (
      let np = db + off + 19 in let nl = fg_cstr_len(np) in let is_dot = (nl == 1 && fg_ub(np, 0) == 46) || (nl == 2 && fg_ub(np, 0) == 46 && fg_ub(np, 1) == 46) ? 1 : 0 in
      let z = is_dot == 1 ? 0 : (
        let mem = buf_u64(cfg, 16) in let fp = mem + 350512 in let sb = mem + 350256 in let _j = fg_join2(fp, mem + 350000, 34, np, nl, mem + 350128) in let lr = sys_lstat(fp + (_j & 0), sb) in
        let ok = lr == 0 && fg_tm_s_is_reg(sb) == 1 && buf_u64(sb, 0) == buf_u64(cfg, 24) && buf_u64(sb, 88) <= buf_u64(cfg, 32) ? 1 : 0 in
        ok == 1 ? (
          let sz = buf_u64(sb, 48) in let ur = buf_u64(cfg, 40) == 0 ? sys_unlinkat(buf_u64(cfg, 48), np, 0) : 0 in
          ur == 0 ? (buf_set_u64(mem, 351000, buf_u64(mem, 351000) + 1) + buf_set_u64(mem, 351008, buf_u64(mem, 351008) + (sz > 0 ? sz : 0))) : 0
        ) : 0
      ) in
      off + rl + (z & 0)
    )
  );

/// Emits tmp-media-gc output (emit).
effect(mmap, fs_ro, fs_rw, openat, read, close, getdents64, time) fn fg_tm_emit(ob:int, dry:int, rem:int, freed:int, sc:int) -> int =
  let o0 = dry == 1 ? (
    fg_sb(ob,0,119)+fg_sb(ob,1,111)+fg_sb(ob,2,117)+fg_sb(ob,3,108)+fg_sb(ob,4,100)+
    fg_sb(ob,5,95)+fg_sb(ob,6,114)+fg_sb(ob,7,101)+fg_sb(ob,8,109)+fg_sb(ob,9,111)+
    fg_sb(ob,10,118)+fg_sb(ob,11,101)+fg_sb(ob,12,95)+fg_sb(ob,13,102)+fg_sb(ob,14,105)+
    fg_sb(ob,15,108)+fg_sb(ob,16,101)+fg_sb(ob,17,115)+fg_sb(ob,18,61)
  ) : (
    fg_sb(ob,0,114)+fg_sb(ob,1,101)+fg_sb(ob,2,109)+fg_sb(ob,3,111)+fg_sb(ob,4,118)+
    fg_sb(ob,5,101)+fg_sb(ob,6,100)+fg_sb(ob,7,95)+fg_sb(ob,8,102)+fg_sb(ob,9,105)+
    fg_sb(ob,10,108)+fg_sb(ob,11,101)+fg_sb(ob,12,115)+fg_sb(ob,13,61)
  ) in
  let p1 = fg_wr_dec_f(ob, (dry == 1 ? 19 : 14) + (o0 & 0), rem, sc) in
  let _s = fg_sb(ob,p1,32)+fg_sb(ob,p1+1,102)+fg_sb(ob,p1+2,114)+fg_sb(ob,p1+3,101)+
           fg_sb(ob,p1+4,101)+fg_sb(ob,p1+5,100)+fg_sb(ob,p1+6,95)+fg_sb(ob,p1+7,103)+
           fg_sb(ob,p1+8,105)+fg_sb(ob,p1+9,98)+fg_sb(ob,p1+10,61) in
  let cents = (freed * 100 + 536870912) / 1073741824 in let gd = cents % 100 in let p2 = fg_wr_dec_f(ob, p1 + 11 + (_s & 0), cents / 100, sc) in
  let _d = fg_sb(ob,p2,46)+fg_sb(ob,p2+1,48+(gd/10))+fg_sb(ob,p2+2,48+(gd%10))+fg_sb(ob,p2+3,10) in
  p2 + 4 + (_d & 0);

/// Executes tmp media gc subcommand handler.
effect(mmap, fs_ro, fs_rw, openat, read, close, getdents64, time) fn fg_do_tmp_media_gc(argc:int, mem:int) -> int =
  let st = iterate(fg_tm_arg_step, 8, 6 << 16, argc) in let dry = st & 1 in let hours = (st >> 16) & 1048575 in
  let dir = mem + 350000 in let dsb = mem + 350256 in let _pd = fg_put_tm_dir(dir) in let lrd = sys_lstat(dir + (_pd & 0), dsb) in
  lrd < 0 ? (let ol = fg_tm_emit(mem+351200, dry, 0, 0, mem+350128) in let w = sys_write(1, mem+351200, ol) in w == ol ? 0 : 1) : (
    fg_s_is_lnk(dsb) == 1 ? (let w = sys_write(2, "TM_GC_BLOCKED_SYMLINK\n", 22) in 79 + (w & 0)) : (
      fg_is_mounted_under(dir, mem) == 1 ? (let w = sys_write(2, "TM_GC_BLOCKED_MOUNT\n", 20) in 79 + (w & 0)) : (
        let dfd = sys_openat(0 - 100, dir, 196608, 0) in
        dfd < 0 ? (let w = sys_write(2, "TM_GC_OPEN_FAILED\n", 18) in 79 + (w & 0)) : (
          let ts = mem + 350400 in let _ct = sys_clock_gettime(0, ts) in let cutoff = buf_u64(ts, 0) - hours * 3600 in let _z = buf_set_u64(mem, 351000, 0) + buf_set_u64(mem, 351008, 0) in
          let db = mem + 352000 in let nb = sys_getdents64(dfd, db + ((_ct + _z) & 0), 16384) in let cfg = mem + 350160 in
          let _c = buf_set_u64(cfg,0,db)+buf_set_u64(cfg,8,nb>0?nb:0)+buf_set_u64(cfg,16,mem)+buf_set_u64(cfg,24,buf_u64(dsb,0))+buf_set_u64(cfg,32,cutoff)+buf_set_u64(cfg,40,dry)+buf_set_u64(cfg,48,dfd) in
          let _sc = nb > 0 ? iterate(fg_tm_scan_step, 512, 0, cfg + (_c & 0)) : 0 in let _cl = sys_close(dfd) in
          let ol = fg_tm_emit(mem+351200, dry, buf_u64(mem,351000), buf_u64(mem,351008), mem+350128) in let w = sys_write(1, (mem+351200) + ((_sc + _cl) & 0), ol) in
          w == ol ? 0 : 1
        )
      )
    )
  );

// --- Native pure-GS zero-libc --state-orphan-audit (server-storage-gc-state-orphan) ---
/// Matches NUL-terminated CLI flag for so audit.
effect(mmap) fn fg_eq_so_audit(p:int) -> int =
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==115 && fg_ub(p,3)==116 &&
  fg_ub(p,4)==97 && fg_ub(p,5)==116 && fg_ub(p,6)==101 && fg_ub(p,7)==45 &&
  fg_ub(p,8)==111 && fg_ub(p,9)==114 && fg_ub(p,10)==112 && fg_ub(p,11)==104 &&
  fg_ub(p,12)==97 && fg_ub(p,13)==110 && fg_ub(p,14)==45 && fg_ub(p,15)==97 &&
  fg_ub(p,16)==117 && fg_ub(p,17)==100 && fg_ub(p,18)==105 && fg_ub(p,19)==116 &&
  fg_ub(p,20)==0 ? 1 : 0;

/// Matches NUL-terminated CLI flag for so chk.
effect(mmap) fn fg_eq_so_chk(p:int) -> int =
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==115 && fg_ub(p,3)==116 &&
  fg_ub(p,4)==97 && fg_ub(p,5)==116 && fg_ub(p,6)==101 && fg_ub(p,7)==45 &&
  fg_ub(p,8)==111 && fg_ub(p,9)==114 && fg_ub(p,10)==112 && fg_ub(p,11)==104 &&
  fg_ub(p,12)==97 && fg_ub(p,13)==110 && fg_ub(p,14)==45 && fg_ub(p,15)==99 &&
  fg_ub(p,16)==104 && fg_ub(p,17)==101 && fg_ub(p,18)==99 && fg_ub(p,19)==107 &&
  fg_ub(p,20)==45 && fg_ub(p,21)==112 && fg_ub(p,22)==97 && fg_ub(p,23)==116 &&
  fg_ub(p,24)==104 && fg_ub(p,25)==0 ? 1 : 0;

/// Writes constant string/path (so root) into buffer.
effect(mmap) fn fg_put_so_root(b:int) -> int =
  // "/var/lib/server-storage-gc\0" (26 bytes + NUL)
  let _a = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+
           fg_sb(b,5,108)+fg_sb(b,6,105)+fg_sb(b,7,98)+fg_sb(b,8,47)+fg_sb(b,9,115)+
           fg_sb(b,10,101)+fg_sb(b,11,114)+fg_sb(b,12,118)+fg_sb(b,13,101)+fg_sb(b,14,114)+
           fg_sb(b,15,45)+fg_sb(b,16,115)+fg_sb(b,17,116)+fg_sb(b,18,111)+fg_sb(b,19,114)+
           fg_sb(b,20,97)+fg_sb(b,21,103)+fg_sb(b,22,101)+fg_sb(b,23,45)+fg_sb(b,24,103)+
           fg_sb(b,25,99)+fg_sb(b,26,0) in
  26 + (_a & 0);

/// Iterate step for stale-orphan audit (match).
effect(mmap) fn fg_so_match_step(found:int, i:int, cfg:int) -> int =
  let nl = buf_u64(cfg, 8) in
  found == 1 || i + 4 > nl ? found : (
    let np = buf_u64(cfg, 0) in
    let ok = fg_ub(np,i)==46 && fg_ub(np,i+1)==116 && fg_ub(np,i+2)==109 && fg_ub(np,i+3)==112 &&
             (i + 4 == nl || fg_ub(np,i+4) == 46) ? 1 : 0 in
    ok == 1 ? 1 : 0
  );

/// Performs stale-orphan audit operation (is tmp name).
effect(mmap) fn fg_so_is_tmp_name(np:int, nl:int, cfg:int) -> int =
  nl < 6 || fg_ub(np, 0) != 46 ? 0 : (
    let _z = buf_set_u64(cfg, 0, np) + buf_set_u64(cfg, 8, nl) in
    iterate(fg_so_match_step, 64, 0, cfg + (_z & 0))
  );

/// Validates target path for stale-orphan audit (fail-closed, NUL-terminated).
effect(mmap, fs_ro, fs_rw, openat, read, close, getdents64, time) fn fg_so_check_path(path:int, mem:int) -> int =
  let ref = mem + 350000 in let _r = fg_put_so_root(ref) in
  fg_cstr_eq(path, ref + (_r & 0), mem + 350128) == 0 ? (
    let w = sys_write(1, "SO_CHECK=BLOCKED_ALLOWLIST\n", 27) in 78 + (w & 0)
  ) : (
    let sb = mem + 350256 in let lr = sys_lstat(path, sb) in
    lr == 0 && fg_s_is_lnk(sb) == 1 ? (
      let w = sys_write(1, "SO_CHECK=BLOCKED_SYMLINK\n", 25) in 79 + (w & 0)
    ) : (
      let w = sys_write(1, "SO_CHECK=SAFE\n", 14) in 0 + (w & 0)
    )
  );

/// Iterate step for stale-orphan audit (scan).
effect(mmap, fs_ro, fs_rw, openat, read, close, getdents64, time) fn fg_so_scan_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off + 19 >= nb ? nb : (
    let db = buf_u64(cfg, 0) in let rl = fg_u16(db, off + 16) in
    rl < 20 || off + rl > nb ? nb : (
      let np = db + off + 19 in let nl = fg_cstr_len(np) in let mem = buf_u64(cfg, 16) in let mt_hit = fg_so_is_tmp_name(np, nl, mem + 350192) in
      let z = mt_hit == 0 ? 0 : (
        let fp = mem + 350512 in let sb = mem + 350256 in let _j = fg_join2(fp, mem + 350000, 26, np, nl, mem + 350128) in let lr = sys_lstat(fp + (_j & 0), sb) in let is_sym = lr == 0 && fg_s_is_lnk(sb) == 1 ? 1 : 0 in
        let is_reg = lr == 0 && is_sym == 0 && fg_tm_s_is_reg(sb) == 1 ? 1 : 0 in let uid = buf_u64(sb, 28) & 4294967295 in let now = buf_u64(cfg, 24) in let mt = buf_u64(sb, 88) in let age = now > mt ? now - mt : 0 in
        let dec = is_sym == 0 && is_reg == 1 && uid == 0 && age >= 21600 ? 1 : 0 in
        dec == 1 ? buf_set_u64(mem, 351000, buf_u64(mem, 351000) + 1) :
                   buf_set_u64(mem, 351008, buf_u64(mem, 351008) + 1)
      ) in
      off + rl + (z & 0)
    )
  );

/// Executes so audit subcommand handler.
effect(mmap, fs_ro, fs_rw, openat, read, close, getdents64, time) fn fg_do_so_audit(mem:int) -> int =
  let root = mem + 350000 in let dsb = mem + 350256 in let _pr = fg_put_so_root(root) in let lr = sys_lstat(root + (_pr & 0), dsb) in
  lr < 0 ? (
    let w = sys_write(1, "STATE_ORPHAN_GS_AUDIT=OK root_missing=/var/lib/server-storage-gc\n", 65) in
    w == 65 ? 0 : 1
  ) : (
    fg_s_is_lnk(dsb) == 1 ? (
      let w = sys_write(2, "STATE_ORPHAN_BLOCKED_SYMLINK\n", 29) in 79 + (w & 0)
    ) : (
      let dfd = sys_openat(0 - 100, root, 196608, 0) in
      dfd < 0 ? (let w = sys_write(2, "STATE_ORPHAN_OPEN_FAILED\n", 25) in 79 + (w & 0)) : (
        let ts = mem + 350400 in let _ct = sys_clock_gettime(0, ts) in let _z = buf_set_u64(mem, 351000, 0) + buf_set_u64(mem, 351008, 0) in
        let db = mem + 352000 in let nb = sys_getdents64(dfd, db + ((_ct + _z) & 0), 16384) in let cfg = mem + 350160 in
        let _c = buf_set_u64(cfg,0,db)+buf_set_u64(cfg,8,nb>0?nb:0)+buf_set_u64(cfg,16,mem)+buf_set_u64(cfg,24,buf_u64(ts,0)) in
        let _sc = nb > 0 ? iterate(fg_so_scan_step, 512, 0, cfg + (_c & 0)) : 0 in let _cl = sys_close(dfd) in
        let ob = mem + 351200 in let _p0 = sys_write(1, "STATE_ORPHAN_GS_AUDIT=OK root=/var/lib/server-storage-gc candidates=", 68) in
        let l1 = fg_wr_dec_f(ob, 0, buf_u64(mem, 351000), mem + 350128) in let _p1 = sys_write(1, ob + ((_sc + _cl + _p0) & 0), l1) in
        let _p2 = sys_write(1, " skipped=", 9) in let l2 = fg_wr_dec_f(ob, 0, buf_u64(mem, 351008), mem + 350128) in let _nl = fg_sb(ob, l2, 10) in let w = sys_write(1, ob + ((_p1 + _p2 + _nl) & 0), l2 + 1) in
        w == l2 + 1 ? 0 : 1
      )
    )
  );

// --- Native pure-GS zero-libc --project-namespace-audit (server-storage-gc-project-namespace) ---
/// Matches NUL-terminated CLI flag for pn audit.
effect(mmap) fn fg_eq_pn_audit(p:int) -> int =
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==112 && fg_ub(p,3)==114 &&
  fg_ub(p,4)==111 && fg_ub(p,5)==106 && fg_ub(p,6)==101 && fg_ub(p,7)==99 &&
  fg_ub(p,8)==116 && fg_ub(p,9)==45 && fg_ub(p,10)==110 && fg_ub(p,11)==97 &&
  fg_ub(p,12)==109 && fg_ub(p,13)==101 && fg_ub(p,14)==115 && fg_ub(p,15)==112 &&
  fg_ub(p,16)==97 && fg_ub(p,17)==99 && fg_ub(p,18)==101 && fg_ub(p,19)==45 &&
  fg_ub(p,20)==97 && fg_ub(p,21)==117 && fg_ub(p,22)==100 && fg_ub(p,23)==105 &&
  fg_ub(p,24)==116 && fg_ub(p,25)==0 ? 1 : 0;

/// Matches NUL-terminated CLI flag for pn chk.
effect(mmap) fn fg_eq_pn_chk(p:int) -> int =
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==112 && fg_ub(p,3)==114 &&
  fg_ub(p,4)==111 && fg_ub(p,5)==106 && fg_ub(p,6)==101 && fg_ub(p,7)==99 &&
  fg_ub(p,8)==116 && fg_ub(p,9)==45 && fg_ub(p,10)==110 && fg_ub(p,11)==97 &&
  fg_ub(p,12)==109 && fg_ub(p,13)==101 && fg_ub(p,14)==115 && fg_ub(p,15)==112 &&
  fg_ub(p,16)==97 && fg_ub(p,17)==99 && fg_ub(p,18)==101 && fg_ub(p,19)==45 &&
  fg_ub(p,20)==99 && fg_ub(p,21)==104 && fg_ub(p,22)==101 && fg_ub(p,23)==99 &&
  fg_ub(p,24)==107 && fg_ub(p,25)==45 && fg_ub(p,26)==112 && fg_ub(p,27)==97 &&
  fg_ub(p,28)==116 && fg_ub(p,29)==104 && fg_ub(p,30)==0 ? 1 : 0;

/// Writes constant string/path (pn root) into buffer.
effect(mmap) fn fg_put_pn_root(b:int) -> int =
  // "/srv/projects\0" (13 bytes + NUL)
  let _a = fg_sb(b,0,47)+fg_sb(b,1,115)+fg_sb(b,2,114)+fg_sb(b,3,118)+fg_sb(b,4,47)+
           fg_sb(b,5,112)+fg_sb(b,6,114)+fg_sb(b,7,111)+fg_sb(b,8,106)+fg_sb(b,9,101)+
           fg_sb(b,10,99)+fg_sb(b,11,116)+fg_sb(b,12,115)+fg_sb(b,13,0) in
  13 + (_a & 0);

/// Performs project-namespace audit operation (is allowed file).
effect(mmap) fn fg_pn_is_allowed_file(np:int, nl:int) -> int =
  let a1 = nl == 9 && fg_ub(np,0)==65 && fg_ub(np,1)==71 && fg_ub(np,2)==69 &&
           fg_ub(np,3)==78 && fg_ub(np,4)==84 && fg_ub(np,5)==83 && fg_ub(np,6)==46 &&
           fg_ub(np,7)==109 && fg_ub(np,8)==100 ? 1 : 0 in
  let a2 = nl == 16 && fg_ub(np,0)==65 && fg_ub(np,1)==71 && fg_ub(np,2)==69 &&
           fg_ub(np,3)==78 && fg_ub(np,4)==84 && fg_ub(np,5)==95 && fg_ub(np,6)==66 &&
           fg_ub(np,7)==65 && fg_ub(np,8)==67 && fg_ub(np,9)==75 && fg_ub(np,10)==76 &&
           fg_ub(np,11)==79 && fg_ub(np,12)==71 && fg_ub(np,13)==46 && fg_ub(np,14)==109 &&
           fg_ub(np,15)==100 ? 1 : 0 in
  a1 == 1 || a2 == 1 ? 1 : 0;

/// Validates target path for project-namespace audit (fail-closed, NUL-terminated).
effect(mmap, fs_ro, fs_rw, openat, read, close, getdents64, time) fn fg_pn_check_path(path:int, mem:int) -> int =
  let ref = mem + 350000 in let _r = fg_put_pn_root(ref) in
  fg_cstr_eq(path, ref + (_r & 0), mem + 350128) == 0 ? (
    let w = sys_write(1, "PN_CHECK=BLOCKED_ALLOWLIST\n", 27) in 78 + (w & 0)
  ) : (
    let sb = mem + 350256 in let lr = sys_lstat(path, sb) in
    lr == 0 && fg_s_is_lnk(sb) == 1 ? (
      let w = sys_write(1, "PN_CHECK=BLOCKED_SYMLINK\n", 25) in 79 + (w & 0)
    ) : (
      let w = sys_write(1, "PN_CHECK=SAFE\n", 14) in 0 + (w & 0)
    )
  );

/// Iterate step for project-namespace audit (entry).
effect(mmap, fs_ro, fs_rw, openat, read, close, getdents64, time) fn fg_pn_entry_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off + 19 >= nb ? nb : (
    let db = buf_u64(cfg, 0) in let rl = fg_u16(db, off + 16) in
    rl < 20 || off + rl > nb ? nb : (
      let np = db + off + 19 in let nl = fg_cstr_len(np) in
      let z = fg_ub(np, 0) == 46 ? 0 : (
        let mem = buf_u64(cfg, 16) in let fp = mem + 350512 in let sb = mem + 350256 in let _j = fg_join2(fp, mem + 350000, 13, np, nl, mem + 350128) in let lr = sys_lstat(fp + (_j & 0), sb) in
        lr != 0 ? 0 : (
          let is_l = fg_s_is_lnk(sb) in let is_d = is_l == 0 ? fg_s_is_dir(sb) : 0 in let is_r = is_l == 0 && is_d == 0 ? fg_tm_s_is_reg(sb) : 0 in
          is_l == 1 || is_d == 1 ? buf_set_u64(mem, 351000, buf_u64(mem, 351000) + 1) : (
            is_r == 1 ? (
              let alw = fg_pn_is_allowed_file(np, nl) in let now = buf_u64(cfg, 24) in let mt = buf_u64(sb, 88) in let age = now > mt ? now - mt : 0 in
              alw == 1 || age < 600 ? buf_set_u64(mem, 351000, buf_u64(mem, 351000) + 1) : (
                let ob = mem + 351200 in let _p0 = sys_write(1, "QUARANTINE_CANDIDATE file=", 26) in let _p1 = sys_write(1, np, nl) in let _p2 = sys_write(1, " age=", 5) in
                let l1 = fg_wr_dec_f(ob, 0, age, mem + 350128) in let _nl = fg_sb(ob, l1, 115) + fg_sb(ob, l1 + 1, 10) in let _p3 = sys_write(1, ob + ((_p0 + _p1 + _p2 + _nl) & 0), l1 + 2) in
                buf_set_u64(mem, 351008, buf_u64(mem, 351008) + 1) + (_p3 & 0)
              )
            ) : 0
          )
        )
      ) in
      off + rl + (z & 0)
    )
  );

/// Iterate step for project-namespace audit (batch).
effect(mmap, fs_ro, fs_rw, openat, read, close, getdents64, time) fn fg_pn_batch_step(acc:int, i:int, cfg:int) -> int =
  let dfd = buf_u64(cfg, 32) in let db = buf_u64(cfg, 0) in let nb = sys_getdents64(dfd, db, 16384) in
  nb <= 0 ? acc : (
    let _z = buf_set_u64(cfg, 8, nb) in let _s = iterate(fg_pn_entry_step, 512, 0, cfg + (_z & 0)) in
    acc + 1 + (_s & 0)
  );

/// Executes pn audit subcommand handler.
effect(mmap, fs_ro, fs_rw, openat, read, close, getdents64, time) fn fg_do_pn_audit(mem:int) -> int =
  let root = mem + 350000 in let dsb = mem + 350256 in let _pr = fg_put_pn_root(root) in let lr = sys_lstat(root + (_pr & 0), dsb) in
  lr < 0 || fg_s_is_lnk(dsb) == 1 ? (
    let w = sys_write(2, "PROJECT_NAMESPACE_BLOCKED\n", 26) in 79 + (w & 0)
  ) : (
    let dfd = sys_openat(0 - 100, root, 196608, 0) in
    dfd < 0 ? (let w = sys_write(2, "PROJECT_NAMESPACE_OPEN_FAILED\n", 30) in 79 + (w & 0)) : (
      let ts = mem + 350400 in let _ct = sys_clock_gettime(0, ts) in let _z = buf_set_u64(mem, 351000, 0) + buf_set_u64(mem, 351008, 0) in let cfg = mem + 350160 in
      let _c = buf_set_u64(cfg,0,mem+352000)+buf_set_u64(cfg,8,0)+buf_set_u64(cfg,16,mem)+buf_set_u64(cfg,24,buf_u64(ts,0))+buf_set_u64(cfg,32,dfd) in
      let _bs = iterate(fg_pn_batch_step, 16, 0, cfg + ((_ct + _z + _c) & 0)) in let _cl = sys_close(dfd) in let ob = mem + 351200 in let _p0 = sys_write(1, "PROJECT_NAMESPACE_GS_AUDIT=OK root=/srv/projects keep=", 54) in
      let l1 = fg_wr_dec_f(ob, 0, buf_u64(mem, 351000), mem + 350128) in let _p1 = sys_write(1, ob + ((_bs + _cl + _p0) & 0), l1) in
      let _p2 = sys_write(1, " quarantine_candidates=", 23) in let l2 = fg_wr_dec_f(ob, 0, buf_u64(mem, 351008), mem + 350128) in
      let _p3 = sys_write(1, ob + ((_p1 + _p2) & 0), l2) in let w = sys_write(1, " wt_move=0 review=0\n", 20 + (_p3 & 0)) in
      w == 20 ? 0 : 1
    )
  );


/// Matches NUL-terminated CLI flag for tr audit.
effect(mmap) fn fg_eq_tr_audit(p:int) -> int =
  fg_cstr_len(p) == 21 && fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==116 &&
  fg_ub(p,3)==109 && fg_ub(p,4)==112 && fg_ub(p,5)==45 && fg_ub(p,6)==114 &&
  fg_ub(p,7)==101 && fg_ub(p,8)==115 && fg_ub(p,9)==105 && fg_ub(p,10)==100 &&
  fg_ub(p,11)==101 && fg_ub(p,12)==110 && fg_ub(p,13)==99 && fg_ub(p,14)==121 &&
  fg_ub(p,15)==45 && fg_ub(p,16)==97 && fg_ub(p,17)==117 && fg_ub(p,18)==100 &&
  fg_ub(p,19)==105 && fg_ub(p,20)==116 ? 1 : 0;

/// Matches NUL-terminated CLI flag for tr chk.
effect(mmap) fn fg_eq_tr_chk(p:int) -> int =
  fg_cstr_len(p) == 26 && fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==116 &&
  fg_ub(p,3)==109 && fg_ub(p,4)==112 && fg_ub(p,5)==45 && fg_ub(p,6)==114 &&
  fg_ub(p,7)==101 && fg_ub(p,8)==115 && fg_ub(p,9)==105 && fg_ub(p,10)==100 &&
  fg_ub(p,11)==101 && fg_ub(p,12)==110 && fg_ub(p,13)==99 && fg_ub(p,14)==121 &&
  fg_ub(p,15)==45 && fg_ub(p,16)==99 && fg_ub(p,17)==104 && fg_ub(p,18)==101 &&
  fg_ub(p,19)==99 && fg_ub(p,20)==107 && fg_ub(p,21)==45 && fg_ub(p,22)==112 &&
  fg_ub(p,23)==97 && fg_ub(p,24)==116 && fg_ub(p,25)==104 ? 1 : 0;

/// Writes constant string/path (tr proc) into buffer.
effect(mmap) fn fg_put_tr_proc(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,112)+fg_sb(b,2,114)+fg_sb(b,3,111)+fg_sb(b,4,99)+fg_sb(b,5,0) in 5+(u&0);

/// Writes constant string/path (tr uptime) into buffer.
effect(mmap) fn fg_put_tr_uptime(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,112)+fg_sb(b,2,114)+fg_sb(b,3,111)+fg_sb(b,4,99)+fg_sb(b,5,47)+
          fg_sb(b,6,117)+fg_sb(b,7,112)+fg_sb(b,8,116)+fg_sb(b,9,105)+fg_sb(b,10,109)+fg_sb(b,11,101)+fg_sb(b,12,0) in 12+(u&0);

/// Writes constant string/path (tr lib) into buffer.
effect(mmap) fn fg_put_tr_lib(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+fg_sb(b,5,108)+
          fg_sb(b,6,105)+fg_sb(b,7,98)+fg_sb(b,8,47)+fg_sb(b,9,115)+fg_sb(b,10,101)+fg_sb(b,11,114)+
          fg_sb(b,12,118)+fg_sb(b,13,101)+fg_sb(b,14,114)+fg_sb(b,15,45)+fg_sb(b,16,115)+fg_sb(b,17,116)+
          fg_sb(b,18,111)+fg_sb(b,19,114)+fg_sb(b,20,97)+fg_sb(b,21,103)+fg_sb(b,22,101)+fg_sb(b,23,45)+
          fg_sb(b,24,103)+fg_sb(b,25,99)+fg_sb(b,26,0) in 26+(u&0);

/// Writes constant string/path (tr log) into buffer.
effect(mmap) fn fg_put_tr_log(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+fg_sb(b,5,108)+
          fg_sb(b,6,111)+fg_sb(b,7,103)+fg_sb(b,8,47)+fg_sb(b,9,111)+fg_sb(b,10,112)+fg_sb(b,11,115)+
          fg_sb(b,12,47)+fg_sb(b,13,115)+fg_sb(b,14,101)+fg_sb(b,15,114)+fg_sb(b,16,118)+fg_sb(b,17,101)+
          fg_sb(b,18,114)+fg_sb(b,19,45)+fg_sb(b,20,115)+fg_sb(b,21,116)+fg_sb(b,22,111)+fg_sb(b,23,114)+
          fg_sb(b,24,97)+fg_sb(b,25,103)+fg_sb(b,26,101)+fg_sb(b,27,45)+fg_sb(b,28,103)+fg_sb(b,29,99)+fg_sb(b,30,0) in 30+(u&0);

/// Validates target path for tmp-residency audit (fail-closed, NUL-terminated).
effect(mmap, fs_ro) fn fg_tr_check_path(path:int, mem:int) -> int =
  let p_proc = mem + 370000 in let p_lib = mem + 370064 in let p_log = mem + 370104 in let sc = mem + 370144 in let _u = fg_put_tr_proc(p_proc) + fg_put_tr_lib(p_lib) + fg_put_tr_log(p_log) in
  let ok = fg_cstr_eq(path, p_proc + (_u & 0), sc) == 1 || fg_cstr_eq(path, p_lib, sc) == 1 || fg_cstr_eq(path, p_log, sc) == 1 ? 1 : 0 in
  ok == 0 ? (
    let w = sys_write(1, "TR_CHECK=BLOCKED_ALLOWLIST\n", 27) in 78 + (w & 0)
  ) : (
    let sb = mem + 370400 in let lr = sys_lstat(path, sb) in
    lr == 0 && fg_s_is_lnk(sb) == 1 ? (
      let w = sys_write(1, "TR_CHECK=BLOCKED_SYMLINK\n", 25) in 79 + (w & 0)
    ) : (
      let w = sys_write(1, "TR_CHECK=SAFE\n", 14) in 0 + (w & 0)
    )
  );

/// Iterate step for tmp-residency audit (is digits).
effect(mmap) fn fg_tr_is_digits_step(acc:int, i:int, cfg:int) -> int =
  let len = buf_u64(cfg, 8) in
  i >= len ? acc : (
    let p = buf_u64(cfg, 0) in let c = fg_ub(p, i) in
    c >= 48 && c <= 57 ? acc : 0
  );

/// Performs tmp-residency audit operation (is digits).
effect(mmap) fn fg_tr_is_digits(p:int, len:int, sc:int) -> int =
  len <= 0 || len > 12 ? 0 : (
    let _c = buf_set_u64(sc, 0, p) + buf_set_u64(sc, 8, len) in
    iterate(fg_tr_is_digits_step, 16, 1, sc + (_c & 0))
  );

/// Iterate step for tmp-residency audit (parse u64).
effect(mmap) fn fg_tr_parse_u64_step(acc:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in let pos = acc & 65535 in let val = acc >> 16 in
  pos >= nb ? acc : (
    let b = buf_u64(cfg, 0) in let c = fg_ub(b, pos) in
    c >= 48 && c <= 57 ? (((val * 10) + (c - 48)) << 16) + (pos + 1) : ((val << 16) + nb)
  );

/// Parses u64 for tmp-residency audit.
effect(mmap) fn fg_tr_parse_u64(b:int, start:int, nb:int, sc:int) -> int =
  let _c = buf_set_u64(sc, 0, b) + buf_set_u64(sc, 8, nb) in let r = iterate(fg_tr_parse_u64_step, 24, start, sc + (_c & 0)) in
  r >> 16;

/// Iterate step for tmp-residency audit (find rparen).
effect(mmap) fn fg_tr_find_rparen_step(acc:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  i >= nb ? acc : (
    let b = buf_u64(cfg, 0) in
    fg_ub(b, i) == 41 ? i : acc
  );

/// Iterate step for tmp-residency audit (skip sp fields).
effect(mmap) fn fg_tr_skip_sp_fields_step(pos:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in let b = buf_u64(cfg, 0) in let st = buf_u64(cfg, 16) in let idx = st & 255 in let prev_sp = (st >> 8) & 1 in
  pos >= nb || idx >= 20 ? pos : (
    let c = fg_ub(b, pos) in let is_sp = c == 32 ? 1 : 0 in let n_idx = (prev_sp == 1 && is_sp == 0) ? idx + 1 : idx in let _u = buf_set_u64(cfg, 16, n_idx + (is_sp << 8)) in
    n_idx >= 20 ? (pos + (_u & 0)) : (pos + 1 + (_u & 0))
  );

/// Performs tmp-residency audit operation (under tmp).
effect(mmap) fn fg_tr_under_tmp(b:int, len:int) -> int =
  len < 4 ? 0 : (
    fg_ub(b,0)==47 && fg_ub(b,1)==116 && fg_ub(b,2)==109 && fg_ub(b,3)==112 ? (
      len == 4 || fg_ub(b,4)==47 || fg_ub(b,4)==32 ? 1 : 0
    ) : 0
  );

/// Iterate step for tmp-residency audit (has tmp slash).
effect(mmap) fn fg_tr_has_tmp_slash_step(acc:int, i:int, cfg:int) -> int =
  acc == 1 ? 1 : (
    let nb = buf_u64(cfg, 8) in
    i + 5 > nb ? 0 : (
      let b = buf_u64(cfg, 0) in
      fg_ub(b, i)==47 && fg_ub(b, i+1)==116 && fg_ub(b, i+2)==109 && fg_ub(b, i+3)==112 && fg_ub(b, i+4)==47 ? 1 : 0
    )
  );

/// Performs tmp-residency audit operation (has tmp slash).
effect(mmap) fn fg_tr_has_tmp_slash(b:int, nb:int, sc:int) -> int =
  nb < 5 ? 0 : (
    let _c = buf_set_u64(sc, 0, b) + buf_set_u64(sc, 8, nb) in
    iterate(fg_tr_has_tmp_slash_step, 4096, 0, sc + (_c & 0))
  );

/// Performs tmp-residency audit operation (sfx stat).
effect(mmap) fn fg_tr_sfx_stat(dst:int, bl:int) -> int =
  let u = fg_sb(dst,bl,47)+fg_sb(dst,bl+1,115)+fg_sb(dst,bl+2,116)+fg_sb(dst,bl+3,97)+fg_sb(dst,bl+4,116)+fg_sb(dst,bl+5,0) in bl+5+(u&0);

/// Performs tmp-residency audit operation (sfx exe).
effect(mmap) fn fg_tr_sfx_exe(dst:int, bl:int) -> int =
  let u = fg_sb(dst,bl,47)+fg_sb(dst,bl+1,101)+fg_sb(dst,bl+2,120)+fg_sb(dst,bl+3,101)+fg_sb(dst,bl+4,0) in bl+4+(u&0);

/// Performs tmp-residency audit operation (sfx cwd).
effect(mmap) fn fg_tr_sfx_cwd(dst:int, bl:int) -> int =
  let u = fg_sb(dst,bl,47)+fg_sb(dst,bl+1,99)+fg_sb(dst,bl+2,119)+fg_sb(dst,bl+3,100)+fg_sb(dst,bl+4,0) in bl+4+(u&0);

/// Performs tmp-residency audit operation (sfx cmd).
effect(mmap) fn fg_tr_sfx_cmd(dst:int, bl:int) -> int =
  let u = fg_sb(dst,bl,47)+fg_sb(dst,bl+1,99)+fg_sb(dst,bl+2,109)+fg_sb(dst,bl+3,100)+fg_sb(dst,bl+4,108)+fg_sb(dst,bl+5,105)+fg_sb(dst,bl+6,110)+fg_sb(dst,bl+7,101)+fg_sb(dst,bl+8,0) in bl+8+(u&0);

/// Performs tmp-residency audit operation (check pid).
effect(mmap, fs_ro, openat, read, close) fn fg_tr_check_pid(np:int, nl:int, mem:int) -> int =
  let fp = mem + 370656 in let sc = mem + 370144 in let rbuf = mem + 372512 in let lbuf = mem + 370912 in let cnt = mem + 371936 in
  let bl = fg_join2(fp, mem + 370000, 5, np, nl, sc) in let _s1 = fg_tr_sfx_stat(fp, bl) in let fd = sys_openat(0 - 100, fp + (_s1 & 0), 131072, 0) in
  fd < 0 ? 0 : (
    let nb = sys_read(fd, rbuf, 4095) in let _cl = sys_close(fd) in
    nb <= 0 ? (0 + (_cl & 0)) : (
      let _sn = buf_set_u64(cnt, 0, buf_u64(cnt, 0) + 1) in let _c0 = buf_set_u64(sc, 0, rbuf) + buf_set_u64(sc, 8, nb) in let rp = iterate(fg_tr_find_rparen_step, 512, 0, sc + (_c0 & 0)) in
      rp <= 0 || rp + 2 >= nb ? (0 + (_sn & 0)) : (
        let _c1 = buf_set_u64(sc, 16, 1) in let fp2 = iterate(fg_tr_skip_sp_fields_step, 512, rp + 2, sc + (_c1 & 0)) in
        let st_ticks = fg_tr_parse_u64(rbuf, fp2, nb, sc) in let up = buf_u64(cnt, 40) in let age = up > (st_ticks / 100) ? up - (st_ticks / 100) : 0 in
        age < 900 ? 0 : (
          let _se = fg_tr_sfx_exe(fp, bl) in let re = sys_readlink(fp + (_se & 0), lbuf, 1023) in let exe_tmp = re > 0 ? fg_tr_under_tmp(lbuf, re) : 0 in let _sw = fg_tr_sfx_cwd(fp, bl) in
          let rw = sys_readlink(fp + (_sw & 0), lbuf, 1023) in let cwd_tmp = rw > 0 ? fg_tr_under_tmp(lbuf, rw) : 0 in let _sc = fg_tr_sfx_cmd(fp, bl) in let cfd = sys_openat(0 - 100, fp + (_sc & 0), 131072, 0) in
          let cnb = cfd >= 0 ? sys_read(cfd, rbuf, 4095) : 0 in let _ccl = cfd >= 0 ? sys_close(cfd) : 0 in let ref_tmp = cnb > 0 ? fg_tr_has_tmp_slash(rbuf, cnb + (_ccl & 0), sc) : 0 in
          exe_tmp == 0 && cwd_tmp == 0 && ref_tmp == 0 ? 0 : (
            let is_hi = ((exe_tmp == 1 || cwd_tmp == 1) && age >= 3600) || age >= 86400 ? 1 : 0 in let _r = buf_set_u64(cnt, 8, buf_u64(cnt, 8) + 1) in
            let _hm = is_hi == 1 ? buf_set_u64(cnt, 16, buf_u64(cnt, 16) + 1) : buf_set_u64(cnt, 24, buf_u64(cnt, 24) + 1) in let old = buf_u64(cnt, 32) in let _oa = age > old ? buf_set_u64(cnt, 32, age) : 0 in
            1 + ((_r + _hm + _oa) & 0)
          )
        )
      )
    )
  );

/// Iterate step for tmp-residency audit (entry).
effect(mmap, fs_ro, openat, read, close, getdents64) fn fg_tr_entry_step(off:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  off + 19 >= nb ? nb : (
    let db = buf_u64(cfg, 0) in let rl = fg_u16(db, off + 16) in
    rl < 20 || off + rl > nb ? nb : (
      let np = db + off + 19 in let nl = fg_cstr_len(np) in let mem = buf_u64(cfg, 16) in let dig = fg_tr_is_digits(np, nl, mem + 370144) in let z = dig == 1 ? fg_tr_check_pid(np, nl, mem) : 0 in
      off + rl + (z & 0)
    )
  );

/// Iterate step for tmp-residency audit (batch).
effect(mmap, fs_ro, openat, read, close, getdents64) fn fg_tr_batch_step(acc:int, i:int, cfg:int) -> int =
  let dfd = buf_u64(cfg, 32) in let db = buf_u64(cfg, 0) in let nb = sys_getdents64(dfd, db, 32768) in
  nb <= 0 ? acc : (
    let _z = buf_set_u64(cfg, 8, nb) in let _s = iterate(fg_tr_entry_step, 2048, 0, cfg + (_z & 0)) in
    acc + 1 + (_s & 0)
  );

/// Writes tmp-residency audit key literal k0 into buffer.
effect(mmap) fn fg_tr_k0(b:int) -> int =
  let u = fg_sb(b,0,123)+fg_sb(b,1,34)+fg_sb(b,2,104)+fg_sb(b,3,105)+fg_sb(b,4,103)+fg_sb(b,5,104)+fg_sb(b,6,34)+fg_sb(b,7,58)+fg_sb(b,8,32) in 9+(u&0);
/// Writes tmp-residency audit key literal k1 into buffer.
effect(mmap) fn fg_tr_k1(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,32)+fg_sb(b,2,34)+fg_sb(b,3,109)+fg_sb(b,4,101)+fg_sb(b,5,100)+fg_sb(b,6,105)+fg_sb(b,7,117)+fg_sb(b,8,109)+fg_sb(b,9,34)+fg_sb(b,10,58)+fg_sb(b,11,32) in 12+(u&0);
/// Writes tmp-residency audit key literal k2 into buffer.
effect(mmap) fn fg_tr_k2(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,32)+fg_sb(b,2,34)+fg_sb(b,3,111)+fg_sb(b,4,108)+fg_sb(b,5,100)+fg_sb(b,6,101)+fg_sb(b,7,115)+fg_sb(b,8,116)+fg_sb(b,9,95)+fg_sb(b,10,97)+fg_sb(b,11,103)+fg_sb(b,12,101)+fg_sb(b,13,95)+fg_sb(b,14,115)+fg_sb(b,15,101)+fg_sb(b,16,99)+fg_sb(b,17,111)+fg_sb(b,18,110)+fg_sb(b,19,100)+fg_sb(b,20,115)+fg_sb(b,21,34)+fg_sb(b,22,58)+fg_sb(b,23,32) in 24+(u&0);
/// Writes tmp-residency audit key literal k3 into buffer.
effect(mmap) fn fg_tr_k3(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,32)+fg_sb(b,2,34)+fg_sb(b,3,112)+fg_sb(b,4,114)+fg_sb(b,5,111)+fg_sb(b,6,99)+fg_sb(b,7,101)+fg_sb(b,8,115)+fg_sb(b,9,115)+fg_sb(b,10,101)+fg_sb(b,11,115)+fg_sb(b,12,95)+fg_sb(b,13,115)+fg_sb(b,14,99)+fg_sb(b,15,97)+fg_sb(b,16,110)+fg_sb(b,17,110)+fg_sb(b,18,101)+fg_sb(b,19,100)+fg_sb(b,20,34)+fg_sb(b,21,58)+fg_sb(b,22,32) in 23+(u&0);
/// Writes tmp-residency audit key literal k4 into buffer.
effect(mmap) fn fg_tr_k4(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,32)+fg_sb(b,2,34)+fg_sb(b,3,114)+fg_sb(b,4,101)+fg_sb(b,5,99)+fg_sb(b,6,111)+fg_sb(b,7,114)+fg_sb(b,8,100)+fg_sb(b,9,115)+fg_sb(b,10,34)+fg_sb(b,11,58)+fg_sb(b,12,32) in 13+(u&0);
/// Executes tr audit subcommand handler.
effect(mmap, fs_ro, openat, read, write, close, getdents64) fn fg_do_tr_audit(mem:int) -> int =
  let p_proc = mem + 370000 in let p_up = mem + 370016 in let sc = mem + 370144 in let cnt = mem + 371936 in let rbuf = mem + 372512 in let ob = mem + 372000 in let _pu = fg_put_tr_proc(p_proc) + fg_put_tr_uptime(p_up) in
  let _zc = buf_set_u64(cnt,0,0)+buf_set_u64(cnt,8,0)+buf_set_u64(cnt,16,0)+buf_set_u64(cnt,24,0)+buf_set_u64(cnt,32,0)+buf_set_u64(cnt,40,0) in
  let ufd = sys_openat(0 - 100, p_up + ((_pu + _zc) & 0), 131072, 0) in let unb = ufd >= 0 ? sys_read(ufd, rbuf, 128) : 0 in
  let _ucl = ufd >= 0 ? sys_close(ufd) : 0 in let up_s = unb > 0 ? fg_tr_parse_u64(rbuf, 0, unb + (_ucl & 0), sc) : 0 in
  let _su = buf_set_u64(cnt, 40, up_s) in let dfd = sys_openat(0 - 100, p_proc + (_su & 0), 196608, 0) in
  dfd < 0 ? (let w = sys_write(2, "TMP_RESIDENCY_OPEN_FAILED\n", 26) in 79 + (w & 0)) : (
    let cfg = mem + 370272 in let _c = buf_set_u64(cfg,0,mem+376608)+buf_set_u64(cfg,8,0)+buf_set_u64(cfg,16,mem)+buf_set_u64(cfg,32,dfd) in
    let _bs = iterate(fg_tr_batch_step, 64, 0, cfg + (_c & 0)) in let _cl = sys_close(dfd) in let _p0 = sys_write(1, ob + (fg_tr_k0(ob) & 0), 9) in let l1 = fg_wr_dec_f(ob, 0, buf_u64(cnt, 16), sc) in
    let _p1 = sys_write(1, ob + ((_bs + _cl + _p0) & 0), l1) in let _p2 = sys_write(1, ob + (fg_tr_k1(ob) & 0), 12) in
    let l2 = fg_wr_dec_f(ob, 0, buf_u64(cnt, 24), sc) in let _p3 = sys_write(1, ob + ((_p1 + _p2) & 0), l2) in let _p4 = sys_write(1, ob + (fg_tr_k2(ob) & 0), 24) in let l3 = fg_wr_dec_f(ob, 0, buf_u64(cnt, 32), sc) in
    let _p5 = sys_write(1, ob + ((_p3 + _p4) & 0), l3) in let _p6 = sys_write(1, ob + (fg_tr_k3(ob) & 0), 23) in let l4 = fg_wr_dec_f(ob, 0, buf_u64(cnt, 0), sc) in let _p7 = sys_write(1, ob + ((_p5 + _p6) & 0), l4) in
    let _p8 = sys_write(1, ob + (fg_tr_k4(ob) & 0), 13) in let l5 = fg_wr_dec_f(ob, 0, buf_u64(cnt, 8), sc) in
    let _p9 = sys_write(1, ob + ((_p7 + _p8) & 0), l5) in let w = sys_write(1, "}\n", 2 + (_p9 & 0)) in
    w == 2 ? 0 : 1
  );

/// Matches NUL-terminated CLI flag for ict.
effect(mmap) fn fg_eq_ict(p:int) -> int =
  fg_cstr_len(p) == 16 && fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==105 && fg_ub(p,3)==111 && fg_ub(p,4)==45 && fg_ub(p,5)==99 && fg_ub(p,6)==97 && fg_ub(p,7)==99 && fg_ub(p,8)==104 && fg_ub(p,9)==101 && fg_ub(p,10)==45 && fg_ub(p,11)==116 && fg_ub(p,12)==117 && fg_ub(p,13)==110 && fg_ub(p,14)==101 && fg_ub(p,15)==114 ? 1 : 0;

/// Matches NUL-terminated CLI flag for ict dry.
effect(mmap) fn fg_eq_ict_dry(p:int) -> int =
  fg_cstr_len(p) == 9 && fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==100 && fg_ub(p,3)==114 && fg_ub(p,4)==121 && fg_ub(p,5)==45 && fg_ub(p,6)==114 && fg_ub(p,7)==117 && fg_ub(p,8)==110 ? 1 : 0;

/// Matches NUL-terminated CLI flag for ict chk.
effect(mmap) fn fg_eq_ict_chk(p:int) -> int =
  fg_cstr_len(p) == 27 && fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==105 && fg_ub(p,3)==111 && fg_ub(p,4)==45 && fg_ub(p,5)==99 && fg_ub(p,6)==97 && fg_ub(p,7)==99 && fg_ub(p,8)==104 && fg_ub(p,9)==101 && fg_ub(p,10)==45 && fg_ub(p,11)==116 && fg_ub(p,12)==117 && fg_ub(p,13)==110 && fg_ub(p,14)==101 && fg_ub(p,15)==114 && fg_ub(p,16)==45 && fg_ub(p,17)==99 && fg_ub(p,18)==104 && fg_ub(p,19)==101 && fg_ub(p,20)==99 && fg_ub(p,21)==107 && fg_ub(p,22)==45 && fg_ub(p,23)==112 && fg_ub(p,24)==97 && fg_ub(p,25)==116 && fg_ub(p,26)==104 ? 1 : 0;

/// Writes constant string/path (ict vfs) into buffer.
effect(mmap) fn fg_put_ict_vfs(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,112)+fg_sb(b,2,114)+fg_sb(b,3,111)+fg_sb(b,4,99)+fg_sb(b,5,47)+fg_sb(b,6,115)+fg_sb(b,7,121)+fg_sb(b,8,115)+fg_sb(b,9,47)+fg_sb(b,10,118)+fg_sb(b,11,109)+fg_sb(b,12,47)+fg_sb(b,13,118)+fg_sb(b,14,102)+fg_sb(b,15,115)+fg_sb(b,16,95)+fg_sb(b,17,99)+fg_sb(b,18,97)+fg_sb(b,19,99)+fg_sb(b,20,104)+fg_sb(b,21,101)+fg_sb(b,22,95)+fg_sb(b,23,112)+fg_sb(b,24,114)+fg_sb(b,25,101)+fg_sb(b,26,115)+fg_sb(b,27,115)+fg_sb(b,28,117)+fg_sb(b,29,114)+fg_sb(b,30,101)+fg_sb(b,31,0) in 31+(u&0);

/// Writes constant string/path (ict mem) into buffer.
effect(mmap) fn fg_put_ict_mem(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,112)+fg_sb(b,2,114)+fg_sb(b,3,111)+fg_sb(b,4,99)+fg_sb(b,5,47)+fg_sb(b,6,109)+fg_sb(b,7,101)+fg_sb(b,8,109)+fg_sb(b,9,105)+fg_sb(b,10,110)+fg_sb(b,11,102)+fg_sb(b,12,111)+fg_sb(b,13,0) in 13+(u&0);

/// Writes constant string/path (ict pmem) into buffer.
effect(mmap) fn fg_put_ict_pmem(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,112)+fg_sb(b,2,114)+fg_sb(b,3,111)+fg_sb(b,4,99)+fg_sb(b,5,47)+fg_sb(b,6,112)+fg_sb(b,7,114)+fg_sb(b,8,101)+fg_sb(b,9,115)+fg_sb(b,10,115)+fg_sb(b,11,117)+fg_sb(b,12,114)+fg_sb(b,13,101)+fg_sb(b,14,47)+fg_sb(b,15,109)+fg_sb(b,16,101)+fg_sb(b,17,109)+fg_sb(b,18,111)+fg_sb(b,19,114)+fg_sb(b,20,121)+fg_sb(b,21,0) in 21+(u&0);

/// Writes constant string/path (ict pio) into buffer.
effect(mmap) fn fg_put_ict_pio(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,112)+fg_sb(b,2,114)+fg_sb(b,3,111)+fg_sb(b,4,99)+fg_sb(b,5,47)+fg_sb(b,6,112)+fg_sb(b,7,114)+fg_sb(b,8,101)+fg_sb(b,9,115)+fg_sb(b,10,115)+fg_sb(b,11,117)+fg_sb(b,12,114)+fg_sb(b,13,101)+fg_sb(b,14,47)+fg_sb(b,15,105)+fg_sb(b,16,111)+fg_sb(b,17,0) in 17+(u&0);

/// Writes constant string/path (ict lib) into buffer.
effect(mmap) fn fg_put_ict_lib(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+fg_sb(b,5,108)+fg_sb(b,6,105)+fg_sb(b,7,98)+fg_sb(b,8,47)+fg_sb(b,9,115)+fg_sb(b,10,101)+fg_sb(b,11,114)+fg_sb(b,12,118)+fg_sb(b,13,101)+fg_sb(b,14,114)+fg_sb(b,15,45)+fg_sb(b,16,115)+fg_sb(b,17,116)+fg_sb(b,18,111)+fg_sb(b,19,114)+fg_sb(b,20,97)+fg_sb(b,21,103)+fg_sb(b,22,101)+fg_sb(b,23,45)+fg_sb(b,24,103)+fg_sb(b,25,99)+fg_sb(b,26,0) in 26+(u&0);

/// Writes constant string/path (ict lck) into buffer.
effect(mmap) fn fg_put_ict_lck(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+fg_sb(b,5,108)+fg_sb(b,6,111)+fg_sb(b,7,99)+fg_sb(b,8,107)+fg_sb(b,9,47)+fg_sb(b,10,115)+fg_sb(b,11,101)+fg_sb(b,12,114)+fg_sb(b,13,118)+fg_sb(b,14,101)+fg_sb(b,15,114)+fg_sb(b,16,45)+fg_sb(b,17,115)+fg_sb(b,18,116)+fg_sb(b,19,111)+fg_sb(b,20,114)+fg_sb(b,21,97)+fg_sb(b,22,103)+fg_sb(b,23,101)+fg_sb(b,24,45)+fg_sb(b,25,103)+fg_sb(b,26,99)+fg_sb(b,27,45)+fg_sb(b,28,105)+fg_sb(b,29,111)+fg_sb(b,30,45)+fg_sb(b,31,99)+fg_sb(b,32,97)+fg_sb(b,33,99)+fg_sb(b,34,104)+fg_sb(b,35,101)+fg_sb(b,36,45)+fg_sb(b,37,116)+fg_sb(b,38,117)+fg_sb(b,39,110)+fg_sb(b,40,101)+fg_sb(b,41,114)+fg_sb(b,42,46)+fg_sb(b,43,108)+fg_sb(b,44,111)+fg_sb(b,45,99)+fg_sb(b,46,107)+fg_sb(b,47,0) in 47+(u&0);

/// Writes inode/cache trim key literal k0 into buffer.
effect(mmap) fn fg_ict_k0(b:int) -> int =
  let u = fg_sb(b,0,123)+fg_sb(b,1,34)+fg_sb(b,2,99)+fg_sb(b,3,104)+fg_sb(b,4,97)+fg_sb(b,5,110)+fg_sb(b,6,103)+fg_sb(b,7,101)+fg_sb(b,8,100)+fg_sb(b,9,34)+fg_sb(b,10,58)+fg_sb(b,11,0) in 11+(u&0);

/// Writes inode/cache trim key literal k1 into buffer.
effect(mmap) fn fg_ict_k1(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,34)+fg_sb(b,2,109)+fg_sb(b,3,101)+fg_sb(b,4,109)+fg_sb(b,5,95)+fg_sb(b,6,97)+fg_sb(b,7,118)+fg_sb(b,8,97)+fg_sb(b,9,105)+fg_sb(b,10,108)+fg_sb(b,11,97)+fg_sb(b,12,98)+fg_sb(b,13,108)+fg_sb(b,14,101)+fg_sb(b,15,95)+fg_sb(b,16,112)+fg_sb(b,17,101)+fg_sb(b,18,114)+fg_sb(b,19,99)+fg_sb(b,20,101)+fg_sb(b,21,110)+fg_sb(b,22,116)+fg_sb(b,23,95)+fg_sb(b,24,120)+fg_sb(b,25,49)+fg_sb(b,26,48)+fg_sb(b,27,48)+fg_sb(b,28,34)+fg_sb(b,29,58)+fg_sb(b,30,0) in 30+(u&0);

/// Writes inode/cache trim key literal k2 into buffer.
effect(mmap) fn fg_ict_k2(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,34)+fg_sb(b,2,109)+fg_sb(b,3,101)+fg_sb(b,4,109)+fg_sb(b,5,111)+fg_sb(b,6,114)+fg_sb(b,7,121)+fg_sb(b,8,95)+fg_sb(b,9,112)+fg_sb(b,10,115)+fg_sb(b,11,105)+fg_sb(b,12,95)+fg_sb(b,13,102)+fg_sb(b,14,117)+fg_sb(b,15,108)+fg_sb(b,16,108)+fg_sb(b,17,95)+fg_sb(b,18,97)+fg_sb(b,19,118)+fg_sb(b,20,103)+fg_sb(b,21,49)+fg_sb(b,22,48)+fg_sb(b,23,95)+fg_sb(b,24,120)+fg_sb(b,25,49)+fg_sb(b,26,48)+fg_sb(b,27,48)+fg_sb(b,28,34)+fg_sb(b,29,58)+fg_sb(b,30,0) in 30+(u&0);

/// Writes inode/cache trim key literal k3 into buffer.
effect(mmap) fn fg_ict_k3(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,34)+fg_sb(b,2,105)+fg_sb(b,3,111)+fg_sb(b,4,95)+fg_sb(b,5,112)+fg_sb(b,6,115)+fg_sb(b,7,105)+fg_sb(b,8,95)+fg_sb(b,9,115)+fg_sb(b,10,111)+fg_sb(b,11,109)+fg_sb(b,12,101)+fg_sb(b,13,95)+fg_sb(b,14,97)+fg_sb(b,15,118)+fg_sb(b,16,103)+fg_sb(b,17,49)+fg_sb(b,18,48)+fg_sb(b,19,95)+fg_sb(b,20,120)+fg_sb(b,21,49)+fg_sb(b,22,48)+fg_sb(b,23,48)+fg_sb(b,24,34)+fg_sb(b,25,58)+fg_sb(b,26,0) in 26+(u&0);

/// Writes inode/cache trim key literal k4 into buffer.
effect(mmap) fn fg_ict_k4(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,34)+fg_sb(b,2,118)+fg_sb(b,3,102)+fg_sb(b,4,115)+fg_sb(b,5,95)+fg_sb(b,6,99)+fg_sb(b,7,97)+fg_sb(b,8,99)+fg_sb(b,9,104)+fg_sb(b,10,101)+fg_sb(b,11,95)+fg_sb(b,12,112)+fg_sb(b,13,114)+fg_sb(b,14,101)+fg_sb(b,15,115)+fg_sb(b,16,115)+fg_sb(b,17,117)+fg_sb(b,18,114)+fg_sb(b,19,101)+fg_sb(b,20,34)+fg_sb(b,21,58)+fg_sb(b,22,0) in 22+(u&0);

/// Writes inode/cache trim key literal k5 into buffer.
effect(mmap) fn fg_ict_k5(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,34)+fg_sb(b,2,114)+fg_sb(b,3,101)+fg_sb(b,4,97)+fg_sb(b,5,115)+fg_sb(b,6,111)+fg_sb(b,7,110)+fg_sb(b,8,34)+fg_sb(b,9,58)+fg_sb(b,10,34)+fg_sb(b,11,0) in 11+(u&0);

/// Writes inode/cache trim key literal k6 into buffer.
effect(mmap) fn fg_ict_k6(b:int) -> int =
  let u = fg_sb(b,0,34)+fg_sb(b,1,125)+fg_sb(b,2,10)+fg_sb(b,3,0) in 3+(u&0);

/// Validates target path for inode/cache trim (fail-closed, NUL-terminated).
effect(mmap, fs_ro) fn fg_ict_check_path(path:int, mem:int) -> int =
  let p0=mem+420000 in let p1=mem+420048 in let p2=mem+420080 in let p3=mem+420120 in let p4=mem+420160 in let p5=mem+420200 in let sc=mem+420256 in
  let _u = fg_put_ict_vfs(p0)+fg_put_ict_mem(p1)+fg_put_ict_pmem(p2)+fg_put_ict_pio(p3)+fg_put_ict_lib(p4)+fg_put_ict_lck(p5) in
  let ok = fg_cstr_eq(path,p0+(_u&0),sc)==1 || fg_cstr_eq(path,p1,sc)==1 || fg_cstr_eq(path,p2,sc)==1 ||
           fg_cstr_eq(path,p3,sc)==1 || fg_cstr_eq(path,p4,sc)==1 || fg_cstr_eq(path,p5,sc)==1 ? 1 : 0 in
  ok == 0 ? (let w = sys_write(1, "ICT_CHECK=BLOCKED_ALLOWLIST\n", 28) in 78 + (w & 0)) : (
    let sb = mem + 420400 in let lr = sys_lstat(path, sb) in
    lr == 0 && fg_s_is_lnk(sb) == 1 ? (
      let w = sys_write(1, "ICT_CHECK=BLOCKED_SYMLINK\n", 26) in 79 + (w & 0)
    ) : (let w = sys_write(1, "ICT_CHECK=SAFE\n", 15) in 0 + (w & 0))
  );

/// Iterate step for inode/cache trim (find key).
effect(mmap) fn fg_ict_find_key_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (
    let nb = buf_u64(cfg, 8) in let b = buf_u64(cfg, 0) in let k0 = buf_u64(cfg, 16) in let k1 = buf_u64(cfg, 24) in let k2 = buf_u64(cfg, 32) in let k3 = buf_u64(cfg, 40) in
    i + 12 >= nb ? acc : (
      fg_ub(b,i)==k0 && fg_ub(b,i+1)==k1 && fg_ub(b,i+2)==k2 && fg_ub(b,i+3)==k3 ? i : acc
    )
  );

/// Iterate step for inode/cache trim (skip nondig).
effect(mmap) fn fg_ict_skip_nondig_step(pos:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in let b = buf_u64(cfg, 0) in
  pos >= nb ? pos : (
    let c = fg_ub(b, pos) in
    c >= 48 && c <= 57 ? pos : pos + 1
  );

/// Parses mem val for inode/cache trim.
effect(mmap) fn fg_ict_parse_mem_val(b:int, nb:int, k0:int, k1:int, k2:int, k3:int, sc:int) -> int =
  let _c = buf_set_u64(sc,0,b)+buf_set_u64(sc,8,nb)+buf_set_u64(sc,16,k0)+buf_set_u64(sc,24,k1)+buf_set_u64(sc,32,k2)+buf_set_u64(sc,40,k3) in let idx = iterate(fg_ict_find_key_step, 4096, 0 - 1, sc + (_c & 0)) in
  idx < 0 ? 0 : (
    let p = iterate(fg_ict_skip_nondig_step, 64, idx + 4, sc) in
    fg_tr_parse_u64(b, p, nb, sc)
  );

/// Parses avg10 x100 for inode/cache trim.
effect(mmap) fn fg_ict_parse_avg10_x100(b:int, nb:int, k0:int, k1:int, k2:int, k3:int, sc:int) -> int =
  let _c = buf_set_u64(sc,0,b)+buf_set_u64(sc,8,nb)+buf_set_u64(sc,16,k0)+buf_set_u64(sc,24,k1)+buf_set_u64(sc,32,k2)+buf_set_u64(sc,40,k3) in let line = iterate(fg_ict_find_key_step, 512, 0 - 1, sc + (_c & 0)) in
  line < 0 ? 10000 : (
    let _c2 = buf_set_u64(sc,16,97)+buf_set_u64(sc,24,118)+buf_set_u64(sc,32,103)+buf_set_u64(sc,40,49) in let ai = iterate(fg_ict_find_key_step, 64, 0 - 1, sc + (_c2 & 0)) in
    ai < 0 ? 10000 : (
      let pos = ai + 6 in let whole = fg_tr_parse_u64(b, pos, nb, sc) in let dpos = iterate(fg_ict_skip_nondig_step, 16, pos, sc) in
      let dot = (dpos < nb && fg_ub(b, dpos) == 46) ? dpos + 1 : ((dpos + 1 < nb && fg_ub(b, dpos + 1) == 46) ? dpos + 2 : ((dpos + 2 < nb && fg_ub(b, dpos + 2) == 46) ? dpos + 3 : 0)) in
      let f0 = (dot > 0 && dot < nb && fg_ub(b, dot) >= 48 && fg_ub(b, dot) <= 57) ? fg_ub(b, dot) - 48 : 0 in
      let f1 = (dot > 0 && dot + 1 < nb && fg_ub(b, dot + 1) >= 48 && fg_ub(b, dot + 1) <= 57) ? fg_ub(b, dot + 1) - 48 : 0 in
      (whole * 100) + (f0 * 10) + f1
    )
  );

/// Executes ict subcommand handler.
effect(mmap, fs_ro, fs_rw, openat, read, write, close) fn fg_do_ict(mem:int, dry:int) -> int =
  let p_vfs=mem+420000 in let p_mem=mem+420048 in let p_pmem=mem+420080 in let p_pio=mem+420120 in let sc=mem+420256 in let ob=mem+421000 in let rb=mem+422000 in
  let _u = fg_put_ict_vfs(p_vfs)+fg_put_ict_mem(p_mem)+fg_put_ict_pmem(p_pmem)+fg_put_ict_pio(p_pio) in let mfd = sys_openat(0 - 100, p_mem + (_u & 0), 131072, 0) in let mnb = mfd >= 0 ? sys_read(mfd, rb, 4095) : 0 in
  let _mc = mfd >= 0 ? sys_close(mfd) : 0 in let mtot = mnb > 0 ? fg_ict_parse_mem_val(rb, mnb + (_mc & 0), 77, 101, 109, 84, sc) : 0 in
  let mava = mnb > 0 ? fg_ict_parse_mem_val(rb, mnb, 77, 101, 109, 65, sc) : 0 in let av_x = mtot > 0 ? (mava * 10000) / mtot : 0 in
  let pfd1 = sys_openat(0 - 100, p_pmem, 131072, 0) in let pnb1 = pfd1 >= 0 ? sys_read(pfd1, rb, 511) : 0 in let _pc1 = pfd1 >= 0 ? sys_close(pfd1) : 0 in
  let mf_x = pnb1 > 0 ? fg_ict_parse_avg10_x100(rb, pnb1 + (_pc1 & 0), 102, 117, 108, 108, sc) : 10000 in
  let pfd2 = sys_openat(0 - 100, p_pio, 131072, 0) in let pnb2 = pfd2 >= 0 ? sys_read(pfd2, rb, 511) : 0 in let _pc2 = pfd2 >= 0 ? sys_close(pfd2) : 0 in
  let io_x = pnb2 > 0 ? fg_ict_parse_avg10_x100(rb, pnb2 + (_pc2 & 0), 115, 111, 109, 101, sc) : 10000 in let vfd = sys_openat(0 - 100, p_vfs, 131072, 0) in let vnb = vfd >= 0 ? sys_read(vfd, rb, 63) : 0 in
  let _vc = vfd >= 0 ? sys_close(vfd) : 0 in let cur = vnb > 0 ? fg_tr_parse_u64(rb, 0, vnb + (_vc & 0), sc) : 100 in
  let rec_now = (mf_x >= 1000 || (av_x <= 2000 && mf_x >= 200)) ? 1 : 0 in let cache_cand = (av_x >= 3500 && mf_x <= 500 && io_x >= 2000) ? 1 : 0 in let cache_hold = (cur == 50 && av_x >= 3000 && mf_x <= 750) ? 1 : 0 in
  let des = rec_now == 1 ? 150 : (cache_cand == 1 ? cur : (cache_hold == 1 ? 50 : 100)) in let chg = (dry == 0 && des != cur) ? 1 : 0 in
  let _wr = chg == 1 ? (
    let wfd = sys_openat(0 - 100, p_vfs, 131649, 420) in
    wfd >= 0 ? (
      let dl = fg_wr_dec_f(ob, 0, des, sc) in let _nl = fg_sb(ob, dl, 10) in let _w = sys_write(wfd, ob + (_nl & 0), dl + 1) in let _c = sys_close(wfd) in
      _w + _c
    ) : 0
  ) : 0 in
  let _p0 = sys_write(1, ob + ((fg_ict_k0(ob) + _wr) & 0), 11) in let _pv = chg == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let _p1 = sys_write(1, ob + ((fg_ict_k1(ob) + _p0 + _pv) & 0), 30) in let l1 = fg_wr_dec_f(ob, 0, av_x, sc) in
  let _p1v = sys_write(1, ob + (_p1 & 0), l1) in let _p2 = sys_write(1, ob + ((fg_ict_k2(ob) + _p1v) & 0), 30) in let l2 = fg_wr_dec_f(ob, 0, mf_x, sc) in let _p2v = sys_write(1, ob + (_p2 & 0), l2) in
  let _p3 = sys_write(1, ob + ((fg_ict_k3(ob) + _p2v) & 0), 26) in let l3 = fg_wr_dec_f(ob, 0, io_x, sc) in let _p3v = sys_write(1, ob + (_p3 & 0), l3) in let _p4 = sys_write(1, ob + ((fg_ict_k4(ob) + _p3v) & 0), 22) in
  let l4 = fg_wr_dec_f(ob, 0, chg == 1 ? des : cur, sc) in let _p4v = sys_write(1, ob + (_p4 & 0), l4) in let _p5 = sys_write(1, ob + ((fg_ict_k5(ob) + _p4v) & 0), 11) in
  let _pr = rec_now == 1 ? sys_write(1, "memory-reclaim", 14) : (cache_cand == 1 ? sys_write(1, "io-cache-candidate", 18) : (cache_hold == 1 ? sys_write(1, "io-cache-hold", 13) : sys_write(1, "balanced", 8))) in
  let w = sys_write(1, ob + ((fg_ict_k6(ob) + _p5 + _pr) & 0), 3) in
  w == 3 ? 0 : 1;

/// Writes constant string/path (cpu online) into buffer.
effect(mmap) fn fg_put_cpu_online(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,115)+fg_sb(b,2,121)+fg_sb(b,3,115)+fg_sb(b,4,47)+fg_sb(b,5,100)+fg_sb(b,6,101)+fg_sb(b,7,118)+fg_sb(b,8,105)+fg_sb(b,9,99)+fg_sb(b,10,101)+fg_sb(b,11,115)+fg_sb(b,12,47)+fg_sb(b,13,115)+fg_sb(b,14,121)+fg_sb(b,15,115)+fg_sb(b,16,116)+fg_sb(b,17,101)+fg_sb(b,18,109)+fg_sb(b,19,47)+fg_sb(b,20,99)+fg_sb(b,21,112)+fg_sb(b,22,117)+fg_sb(b,23,47)+fg_sb(b,24,111)+fg_sb(b,25,110)+fg_sb(b,26,108)+fg_sb(b,27,105)+fg_sb(b,28,110)+fg_sb(b,29,101)+fg_sb(b,30,0) in 30+(u&0);

/// Iterate step performing cpu online.
effect(mmap) fn fg_cpu_online_step(st:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in let b = buf_u64(cfg, 0) in let cnt = st & 65535 in let cur = (st >> 16) & 4095 in
  let start = (st >> 28) & 4095 in let has = (st >> 40) & 1 in let rng = (st >> 41) & 1 in let done = (st >> 42) & 1 in
  done == 1 ? st : (
    let c = i < nb ? fg_ub(b, i) : 10 in
    c >= 48 && c <= 57 ? (
      let ncur = (cur * 10 + (c - 48)) & 4095 in
      cnt | (ncur << 16) | (start << 28) | (1 << 40) | (rng << 41)
    ) : (
      c == 45 ? (
        has == 1 ? (cnt | (cur << 28) | (1 << 41)) : st
      ) : (
        c == 44 || c == 10 || i >= nb ? (
          let add = has == 1 ? (rng == 1 && cur >= start ? (cur - start + 1) : 1) : 0 in let ncnt = (cnt + add) & 65535 in let ndone = c == 10 || i >= nb ? 1 : 0 in
          ncnt | (ndone << 42)
        ) : st
      )
    )
  );

/// Parses cpu online from buffer.
effect(mmap) fn fg_parse_cpu_online(buf:int, n:int, cfg:int) -> int =
  let _c = buf_set_u64(cfg, 0, buf) + buf_set_u64(cfg, 8, n > 0 ? n : 0) in let st = iterate(fg_cpu_online_step, (n > 0 ? n : 0) + 1, 0, cfg + (_c & 0)) in let cnt = st & 65535 in
  cnt > 0 ? cnt : 1;

/// Matches NUL-terminated CLI flag for ir.
effect(mmap) fn fg_eq_ir(p:int) -> int =
  fg_cstr_len(p) == 17 && fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==105 && fg_ub(p,3)==110 && fg_ub(p,4)==118 && fg_ub(p,5)==101 && fg_ub(p,6)==110 && fg_ub(p,7)==116 && fg_ub(p,8)==111 && fg_ub(p,9)==114 && fg_ub(p,10)==121 && fg_ub(p,11)==45 && fg_ub(p,12)==114 && fg_ub(p,13)==101 && fg_ub(p,14)==116 && fg_ub(p,15)==114 && fg_ub(p,16)==121 ? 1 : 0;

/// Matches NUL-terminated CLI flag for ir chk.
effect(mmap) fn fg_eq_ir_chk(p:int) -> int =
  fg_cstr_len(p) == 28 && fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==105 && fg_ub(p,3)==110 && fg_ub(p,4)==118 && fg_ub(p,5)==101 && fg_ub(p,6)==110 && fg_ub(p,7)==116 && fg_ub(p,8)==111 && fg_ub(p,9)==114 && fg_ub(p,10)==121 && fg_ub(p,11)==45 && fg_ub(p,12)==114 && fg_ub(p,13)==101 && fg_ub(p,14)==116 && fg_ub(p,15)==114 && fg_ub(p,16)==121 && fg_ub(p,17)==45 && fg_ub(p,18)==99 && fg_ub(p,19)==104 && fg_ub(p,20)==101 && fg_ub(p,21)==99 && fg_ub(p,22)==107 && fg_ub(p,23)==45 && fg_ub(p,24)==112 && fg_ub(p,25)==97 && fg_ub(p,26)==116 && fg_ub(p,27)==104 ? 1 : 0;

/// Writes constant string/path (ir status) into buffer.
effect(mmap) fn fg_put_ir_status(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+fg_sb(b,5,108)+fg_sb(b,6,105)+fg_sb(b,7,98)+fg_sb(b,8,47)+fg_sb(b,9,115)+fg_sb(b,10,101)+fg_sb(b,11,114)+fg_sb(b,12,118)+fg_sb(b,13,101)+fg_sb(b,14,114)+fg_sb(b,15,45)+fg_sb(b,16,115)+fg_sb(b,17,116)+fg_sb(b,18,111)+fg_sb(b,19,114)+fg_sb(b,20,97)+fg_sb(b,21,103)+fg_sb(b,22,101)+fg_sb(b,23,45)+fg_sb(b,24,103)+fg_sb(b,25,99)+fg_sb(b,26,47)+fg_sb(b,27,115)+fg_sb(b,28,116)+fg_sb(b,29,97)+fg_sb(b,30,116)+fg_sb(b,31,117)+fg_sb(b,32,115)+fg_sb(b,33,46)+fg_sb(b,34,106)+fg_sb(b,35,115)+fg_sb(b,36,111)+fg_sb(b,37,110)+fg_sb(b,38,0) in 38+(u&0);

/// Writes constant string/path (ir state) into buffer.
effect(mmap) fn fg_put_ir_state(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+fg_sb(b,5,108)+fg_sb(b,6,105)+fg_sb(b,7,98)+fg_sb(b,8,47)+fg_sb(b,9,115)+fg_sb(b,10,101)+fg_sb(b,11,114)+fg_sb(b,12,118)+fg_sb(b,13,101)+fg_sb(b,14,114)+fg_sb(b,15,45)+fg_sb(b,16,115)+fg_sb(b,17,116)+fg_sb(b,18,111)+fg_sb(b,19,114)+fg_sb(b,20,97)+fg_sb(b,21,103)+fg_sb(b,22,101)+fg_sb(b,23,45)+fg_sb(b,24,103)+fg_sb(b,25,99)+fg_sb(b,26,47)+fg_sb(b,27,105)+fg_sb(b,28,110)+fg_sb(b,29,118)+fg_sb(b,30,101)+fg_sb(b,31,110)+fg_sb(b,32,116)+fg_sb(b,33,111)+fg_sb(b,34,114)+fg_sb(b,35,121)+fg_sb(b,36,45)+fg_sb(b,37,114)+fg_sb(b,38,101)+fg_sb(b,39,116)+fg_sb(b,40,114)+fg_sb(b,41,121)+fg_sb(b,42,46)+fg_sb(b,43,106)+fg_sb(b,44,115)+fg_sb(b,45,111)+fg_sb(b,46,110)+fg_sb(b,47,0) in 47+(u&0);

/// Writes constant string/path (ir load) into buffer.
effect(mmap) fn fg_put_ir_load(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,112)+fg_sb(b,2,114)+fg_sb(b,3,111)+fg_sb(b,4,99)+fg_sb(b,5,47)+fg_sb(b,6,108)+fg_sb(b,7,111)+fg_sb(b,8,97)+fg_sb(b,9,100)+fg_sb(b,10,97)+fg_sb(b,11,118)+fg_sb(b,12,103)+fg_sb(b,13,0) in 13+(u&0);

/// Writes constant string/path (ir cpu) into buffer.
effect(mmap) fn fg_put_ir_cpu(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,112)+fg_sb(b,2,114)+fg_sb(b,3,111)+fg_sb(b,4,99)+fg_sb(b,5,47)+fg_sb(b,6,99)+fg_sb(b,7,112)+fg_sb(b,8,117)+fg_sb(b,9,105)+fg_sb(b,10,110)+fg_sb(b,11,102)+fg_sb(b,12,111)+fg_sb(b,13,0) in 13+(u&0);

/// Writes constant string/path (ir lck) into buffer.
effect(mmap) fn fg_put_ir_lck(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+fg_sb(b,5,108)+fg_sb(b,6,111)+fg_sb(b,7,99)+fg_sb(b,8,107)+fg_sb(b,9,47)+fg_sb(b,10,115)+fg_sb(b,11,101)+fg_sb(b,12,114)+fg_sb(b,13,118)+fg_sb(b,14,101)+fg_sb(b,15,114)+fg_sb(b,16,45)+fg_sb(b,17,115)+fg_sb(b,18,116)+fg_sb(b,19,111)+fg_sb(b,20,114)+fg_sb(b,21,97)+fg_sb(b,22,103)+fg_sb(b,23,101)+fg_sb(b,24,45)+fg_sb(b,25,103)+fg_sb(b,26,99)+fg_sb(b,27,45)+fg_sb(b,28,105)+fg_sb(b,29,110)+fg_sb(b,30,118)+fg_sb(b,31,101)+fg_sb(b,32,110)+fg_sb(b,33,116)+fg_sb(b,34,111)+fg_sb(b,35,114)+fg_sb(b,36,121)+fg_sb(b,37,45)+fg_sb(b,38,114)+fg_sb(b,39,101)+fg_sb(b,40,116)+fg_sb(b,41,114)+fg_sb(b,42,121)+fg_sb(b,43,46)+fg_sb(b,44,108)+fg_sb(b,45,111)+fg_sb(b,46,99)+fg_sb(b,47,107)+fg_sb(b,48,0) in 48+(u&0);

/// Writes inventory-retry key literal k0 into buffer.
effect(mmap) fn fg_ir_k0(b:int) -> int =
  let u = fg_sb(b,0,123)+fg_sb(b,1,34)+fg_sb(b,2,115)+fg_sb(b,3,99)+fg_sb(b,4,104)+fg_sb(b,5,101)+fg_sb(b,6,109)+fg_sb(b,7,97)+fg_sb(b,8,34)+fg_sb(b,9,58)+fg_sb(b,10,49)+fg_sb(b,11,44)+fg_sb(b,12,34)+fg_sb(b,13,102)+fg_sb(b,14,114)+fg_sb(b,15,101)+fg_sb(b,16,115)+fg_sb(b,17,104)+fg_sb(b,18,95)+fg_sb(b,19,105)+fg_sb(b,20,110)+fg_sb(b,21,118)+fg_sb(b,22,101)+fg_sb(b,23,110)+fg_sb(b,24,116)+fg_sb(b,25,111)+fg_sb(b,26,114)+fg_sb(b,27,121)+fg_sb(b,28,34)+fg_sb(b,29,58)+fg_sb(b,30,0) in 30+(u&0);

/// Writes inventory-retry key literal k1 into buffer.
effect(mmap) fn fg_ir_k1(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,34)+fg_sb(b,2,108)+fg_sb(b,3,111)+fg_sb(b,4,97)+fg_sb(b,5,100)+fg_sb(b,6,49)+fg_sb(b,7,95)+fg_sb(b,8,120)+fg_sb(b,9,49)+fg_sb(b,10,48)+fg_sb(b,11,48)+fg_sb(b,12,34)+fg_sb(b,13,58)+fg_sb(b,14,0) in 14+(u&0);

/// Writes inventory-retry key literal k2 into buffer.
effect(mmap) fn fg_ir_k2(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,34)+fg_sb(b,2,108)+fg_sb(b,3,111)+fg_sb(b,4,97)+fg_sb(b,5,100)+fg_sb(b,6,95)+fg_sb(b,7,108)+fg_sb(b,8,105)+fg_sb(b,9,109)+fg_sb(b,10,105)+fg_sb(b,11,116)+fg_sb(b,12,95)+fg_sb(b,13,120)+fg_sb(b,14,49)+fg_sb(b,15,48)+fg_sb(b,16,48)+fg_sb(b,17,34)+fg_sb(b,18,58)+fg_sb(b,19,0) in 19+(u&0);

/// Writes inventory-retry key literal k3 into buffer.
effect(mmap) fn fg_ir_k3(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,34)+fg_sb(b,2,99)+fg_sb(b,3,112)+fg_sb(b,4,117)+fg_sb(b,5,115)+fg_sb(b,6,34)+fg_sb(b,7,58)+fg_sb(b,8,0) in 8+(u&0);

/// Writes inventory-retry key literal k4 into buffer.
effect(mmap) fn fg_ir_k4(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,34)+fg_sb(b,2,100)+fg_sb(b,3,101)+fg_sb(b,4,99)+fg_sb(b,5,105)+fg_sb(b,6,115)+fg_sb(b,7,105)+fg_sb(b,8,111)+fg_sb(b,9,110)+fg_sb(b,10,34)+fg_sb(b,11,58)+fg_sb(b,12,34)+fg_sb(b,13,0) in 13+(u&0);

/// Validates target path for inventory-retry (fail-closed, NUL-terminated).
effect(mmap, fs_ro) fn fg_ir_check_path(path:int, mem:int) -> int =
  let p0=mem+450000 in let p1=mem+450064 in let p2=mem+450128 in let p3=mem+450160 in let p4=mem+450192 in let p5=mem+450256 in let sc=mem+450320 in
  let _u = fg_put_ir_status(p0)+fg_put_ir_state(p1)+fg_put_ir_load(p2)+fg_put_ir_cpu(p3)+fg_put_ir_lck(p4)+fg_put_cpu_online(p5) in
  let ok = fg_cstr_eq(path,p0+(_u&0),sc)==1 || fg_cstr_eq(path,p1,sc)==1 || fg_cstr_eq(path,p2,sc)==1 ||
           fg_cstr_eq(path,p3,sc)==1 || fg_cstr_eq(path,p4,sc)==1 || fg_cstr_eq(path,p5,sc)==1 ? 1 : 0 in
  ok == 0 ? (let w = sys_write(1, "IR_CHECK=BLOCKED_ALLOWLIST\n", 27) in 78 + (w & 0)) : (
    let sb = mem + 450400 in let lr = sys_lstat(path, sb) in
    lr == 0 && fg_s_is_lnk(sb) == 1 ? (
      let w = sys_write(1, "IR_CHECK=BLOCKED_SYMLINK\n", 25) in 79 + (w & 0)
    ) : (let w = sys_write(1, "IR_CHECK=SAFE\n", 14) in 0 + (w & 0))
  );

/// Iterate step for inventory-retry (cnt cpu).
effect(mmap) fn fg_ir_cnt_cpu_step(acc:int, i:int, cfg:int) -> int =
  let nb = buf_u64(cfg, 8) in
  i + 10 >= nb ? acc : (
    let b = buf_u64(cfg, 0) in let bol = i == 0 ? 1 : (fg_ub(b, i - 1) == 10 ? 1 : 0) in
    bol == 1 && fg_ub(b,i)==112 && fg_ub(b,i+1)==114 && fg_ub(b,i+2)==111 && fg_ub(b,i+3)==99 &&
    fg_ub(b,i+4)==101 && fg_ub(b,i+5)==115 && fg_ub(b,i+6)==115 && fg_ub(b,i+7)==111 && fg_ub(b,i+8)==114 ? acc + 1 : acc
  );

/// Iterate step for inventory-retry (find fresh).
effect(mmap) fn fg_ir_find_fresh_step(acc:int, i:int, cfg:int) -> int =
  acc == 1 ? 1 : (
    let nb = buf_u64(cfg, 8) in
    i + 36 >= nb ? acc : (
      let b = buf_u64(cfg, 0) in
      fg_ub(b,i)==102 && fg_ub(b,i+1)==117 && fg_ub(b,i+2)==108 && fg_ub(b,i+3)==108 && fg_ub(b,i+4)==95 &&
      fg_ub(b,i+5)==105 && fg_ub(b,i+6)==110 && fg_ub(b,i+7)==118 && fg_ub(b,i+8)==101 && fg_ub(b,i+9)==110 &&
      fg_ub(b,i+10)==116 && fg_ub(b,i+11)==111 && fg_ub(b,i+12)==114 && fg_ub(b,i+13)==121 && fg_ub(b,i+14)==95 &&
      fg_ub(b,i+15)==102 && fg_ub(b,i+16)==114 && fg_ub(b,i+17)==101 && fg_ub(b,i+18)==115 && fg_ub(b,i+19)==104 &&
      fg_ub(b,i+20)==95 && fg_ub(b,i+21)==99 && fg_ub(b,i+22)==111 && fg_ub(b,i+23)==109 && fg_ub(b,i+24)==112 &&
      fg_ub(b,i+25)==108 && fg_ub(b,i+26)==101 && fg_ub(b,i+27)==116 && fg_ub(b,i+28)==101 &&
      (fg_ub(b,i+31)==116 || fg_ub(b,i+32)==116 || fg_ub(b,i+33)==116) ? 1 : acc
    )
  );

/// Iterate step for inventory-retry (parse int).
effect(mmap) fn fg_ir_parse_int_step(st:int, i:int, cfg:int) -> int =
  let done = (st >> 60) & 1 in
  done == 1 ? st : (
    let pos = (st >> 32) & 65535 in let nb = buf_u64(cfg, 8) in
    pos >= nb ? (st | (1 << 60)) : (
      let b = buf_u64(cfg, 0) in let c = fg_ub(b, pos) in
      c >= 48 && c <= 57 ? (((pos + 1) << 32) | ((st & 4294967295) * 10 + (c - 48))) : (st | (1 << 60))
    )
  );

/// Executes ir subcommand handler.
effect(mmap, fs_ro, openat, read, close) fn fg_do_ir(mem:int, dry:int) -> int =
  let pload = mem + 450000 in let pcpu = mem + 450032 in let pstat = mem + 450064 in let _up = fg_put_ir_load(pload) + fg_put_cpu_online(pcpu) + fg_put_ir_status(pstat) in
  let bl = mem + 450200 in let bc = mem + 450512 in let bs = mem + 483328 in let cfg = mem + 491600 in let ob = mem + 491800 in let sc = mem + 492200 in let fl = sys_openat(0 - 100, pload + (_up & 0), 655360, 0) in
  let nl = fl >= 0 ? sys_read(fl, bl, 127) : 0 in let _cl0 = fl >= 0 ? sys_close(fl) : 0 in let _c0 = buf_set_u64(cfg, 0, bl) + buf_set_u64(cfg, 8, nl > 0 ? nl : 0) in
  let ip = iterate(fg_ir_parse_int_step, 10, 0, cfg + (_c0 & 0)) in let ip_end = (ip >> 32) & 65535 in let ip_val = ip & 4294967295 in let fpos = ip_end + 1 in
  let fp = iterate(fg_ir_parse_int_step, 2, fpos << 32, cfg) in let fp_val = fp & 4294967295 in let load1_x100 = ip_val * 100 + fp_val in

  let fc = sys_openat(0 - 100, pcpu, 655360, 0) in let nc = fc >= 0 ? sys_read(fc, bc, 127) : 0 in
  let _cl1 = fc >= 0 ? sys_close(fc) : 0 in let cpus = fg_parse_cpu_online(bc, nc > 0 ? nc : 0, cfg + (_cl1 & 0)) in let load_limit_x100 = cpus * 300 in

  let fs = sys_openat(0 - 100, pstat, 655360, 0) in let ns = fs >= 0 ? sys_read(fs, bs, 8191) : 0 in let _cl2 = fs >= 0 ? sys_close(fs) : 0 in let _c2 = buf_set_u64(cfg, 0, bs) + buf_set_u64(cfg, 8, ns > 0 ? ns : 0) in
  let fresh = ns > 0 ? iterate(fg_ir_find_fresh_step, ns, 0, cfg + (_c2 & 0)) : 0 in let load_high = load1_x100 > load_limit_x100 ? 1 : 0 in

  let _p0 = sys_write(1, ob + ((fg_ir_k0(ob) + _cl0 + _cl1 + _cl2 + dry) & 0), 30) in let _pf = fresh == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let _p1 = sys_write(1, ob + ((fg_ir_k1(ob) + _p0 + _pf) & 0), 14) in let l1 = fg_wr_dec_f(ob, 0, load1_x100, sc) in
  let _p1v = sys_write(1, ob + (_p1 & 0), l1) in let _p2 = sys_write(1, ob + ((fg_ir_k2(ob) + _p1v) & 0), 19) in let l2 = fg_wr_dec_f(ob, 0, load_limit_x100, sc) in let _p2v = sys_write(1, ob + (_p2 & 0), l2) in
  let _p3 = sys_write(1, ob + ((fg_ir_k3(ob) + _p2v) & 0), 8) in let l3 = fg_wr_dec_f(ob, 0, cpus, sc) in let _p3v = sys_write(1, ob + (_p3 & 0), l3) in let _p4 = sys_write(1, ob + ((fg_ir_k4(ob) + _p3v) & 0), 13) in
  let _pd = fresh == 1 ? sys_write(1, "fresh-proof-present", 19) : (load_high == 1 ? sys_write(1, "load-high", 9) : sys_write(1, "eligible", 8)) in let w = sys_write(1, ob + ((fg_ict_k6(ob) + _p4 + _pd) & 0), 3) in
  w == 3 ? 0 : 1;

/// Matches NUL-terminated CLI flag for tpc.
effect(mmap) fn fg_eq_tpc(p:int) -> int =
  fg_cstr_len(p) == 25 && fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==116 && fg_ub(p,3)==109 && fg_ub(p,4)==112 && fg_ub(p,5)==45 && fg_ub(p,6)==112 && fg_ub(p,7)==114 && fg_ub(p,8)==101 && fg_ub(p,9)==115 && fg_ub(p,10)==115 && fg_ub(p,11)==117 && fg_ub(p,12)==114 && fg_ub(p,13)==101 && fg_ub(p,14)==45 && fg_ub(p,15)==99 && fg_ub(p,16)==111 && fg_ub(p,17)==110 && fg_ub(p,18)==116 && fg_ub(p,19)==114 && fg_ub(p,20)==111 && fg_ub(p,21)==108 && fg_ub(p,22)==108 && fg_ub(p,23)==101 && fg_ub(p,24)==114 ? 1 : 0;

/// Matches NUL-terminated CLI flag for tpc chk.
effect(mmap) fn fg_eq_tpc_chk(p:int) -> int =
  fg_cstr_len(p) == 36 && fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==116 && fg_ub(p,3)==109 && fg_ub(p,4)==112 && fg_ub(p,5)==45 && fg_ub(p,6)==112 && fg_ub(p,7)==114 && fg_ub(p,8)==101 && fg_ub(p,9)==115 && fg_ub(p,10)==115 && fg_ub(p,11)==117 && fg_ub(p,12)==114 && fg_ub(p,13)==101 && fg_ub(p,14)==45 && fg_ub(p,15)==99 && fg_ub(p,16)==111 && fg_ub(p,17)==110 && fg_ub(p,18)==116 && fg_ub(p,19)==114 && fg_ub(p,20)==111 && fg_ub(p,21)==108 && fg_ub(p,22)==108 && fg_ub(p,23)==101 && fg_ub(p,24)==114 && fg_ub(p,25)==45 && fg_ub(p,26)==99 && fg_ub(p,27)==104 && fg_ub(p,28)==101 && fg_ub(p,29)==99 && fg_ub(p,30)==107 && fg_ub(p,31)==45 && fg_ub(p,32)==112 && fg_ub(p,33)==97 && fg_ub(p,34)==116 && fg_ub(p,35)==104 ? 1 : 0;

/// Writes constant string/path (tpc attr) into buffer.
effect(mmap) fn fg_put_tpc_attr(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+fg_sb(b,5,108)+fg_sb(b,6,105)+fg_sb(b,7,98)+fg_sb(b,8,47)+fg_sb(b,9,115)+fg_sb(b,10,101)+fg_sb(b,11,114)+fg_sb(b,12,118)+fg_sb(b,13,101)+fg_sb(b,14,114)+fg_sb(b,15,45)+fg_sb(b,16,115)+fg_sb(b,17,116)+fg_sb(b,18,111)+fg_sb(b,19,114)+fg_sb(b,20,97)+fg_sb(b,21,103)+fg_sb(b,22,101)+fg_sb(b,23,45)+fg_sb(b,24,103)+fg_sb(b,25,99)+fg_sb(b,26,47)+fg_sb(b,27,116)+fg_sb(b,28,109)+fg_sb(b,29,112)+fg_sb(b,30,45)+fg_sb(b,31,97)+fg_sb(b,32,116)+fg_sb(b,33,116)+fg_sb(b,34,114)+fg_sb(b,35,105)+fg_sb(b,36,98)+fg_sb(b,37,117)+fg_sb(b,38,116)+fg_sb(b,39,105)+fg_sb(b,40,111)+fg_sb(b,41,110)+fg_sb(b,42,45)+fg_sb(b,43,108)+fg_sb(b,44,97)+fg_sb(b,45,116)+fg_sb(b,46,101)+fg_sb(b,47,115)+fg_sb(b,48,116)+fg_sb(b,49,46)+fg_sb(b,50,106)+fg_sb(b,51,115)+fg_sb(b,52,111)+fg_sb(b,53,110)+fg_sb(b,54,0) in 54+(u&0);

/// Writes constant string/path (tpc emerg) into buffer.
effect(mmap) fn fg_put_tpc_emerg(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+fg_sb(b,5,108)+fg_sb(b,6,105)+fg_sb(b,7,98)+fg_sb(b,8,47)+fg_sb(b,9,115)+fg_sb(b,10,101)+fg_sb(b,11,114)+fg_sb(b,12,118)+fg_sb(b,13,101)+fg_sb(b,14,114)+fg_sb(b,15,45)+fg_sb(b,16,115)+fg_sb(b,17,116)+fg_sb(b,18,111)+fg_sb(b,19,114)+fg_sb(b,20,97)+fg_sb(b,21,103)+fg_sb(b,22,101)+fg_sb(b,23,45)+fg_sb(b,24,103)+fg_sb(b,25,99)+fg_sb(b,26,47)+fg_sb(b,27,116)+fg_sb(b,28,109)+fg_sb(b,29,112)+fg_sb(b,30,102)+fg_sb(b,31,115)+fg_sb(b,32,45)+fg_sb(b,33,101)+fg_sb(b,34,109)+fg_sb(b,35,101)+fg_sb(b,36,114)+fg_sb(b,37,103)+fg_sb(b,38,101)+fg_sb(b,39,110)+fg_sb(b,40,99)+fg_sb(b,41,121)+fg_sb(b,42,45)+fg_sb(b,43,103)+fg_sb(b,44,99)+fg_sb(b,45,45)+fg_sb(b,46,115)+fg_sb(b,47,116)+fg_sb(b,48,97)+fg_sb(b,49,116)+fg_sb(b,50,101)+fg_sb(b,51,46)+fg_sb(b,52,106)+fg_sb(b,53,115)+fg_sb(b,54,111)+fg_sb(b,55,110)+fg_sb(b,56,0) in 56+(u&0);

/// Writes constant string/path (tpc state) into buffer.
effect(mmap) fn fg_put_tpc_state(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+fg_sb(b,5,108)+fg_sb(b,6,105)+fg_sb(b,7,98)+fg_sb(b,8,47)+fg_sb(b,9,115)+fg_sb(b,10,101)+fg_sb(b,11,114)+fg_sb(b,12,118)+fg_sb(b,13,101)+fg_sb(b,14,114)+fg_sb(b,15,45)+fg_sb(b,16,115)+fg_sb(b,17,116)+fg_sb(b,18,111)+fg_sb(b,19,114)+fg_sb(b,20,97)+fg_sb(b,21,103)+fg_sb(b,22,101)+fg_sb(b,23,45)+fg_sb(b,24,103)+fg_sb(b,25,99)+fg_sb(b,26,47)+fg_sb(b,27,116)+fg_sb(b,28,109)+fg_sb(b,29,112)+fg_sb(b,30,45)+fg_sb(b,31,112)+fg_sb(b,32,114)+fg_sb(b,33,101)+fg_sb(b,34,115)+fg_sb(b,35,115)+fg_sb(b,36,117)+fg_sb(b,37,114)+fg_sb(b,38,101)+fg_sb(b,39,45)+fg_sb(b,40,99)+fg_sb(b,41,111)+fg_sb(b,42,110)+fg_sb(b,43,116)+fg_sb(b,44,114)+fg_sb(b,45,111)+fg_sb(b,46,108)+fg_sb(b,47,108)+fg_sb(b,48,101)+fg_sb(b,49,114)+fg_sb(b,50,46)+fg_sb(b,51,106)+fg_sb(b,52,115)+fg_sb(b,53,111)+fg_sb(b,54,110)+fg_sb(b,55,0) in 55+(u&0);

/// Writes constant string/path (tpc lck) into buffer.
effect(mmap) fn fg_put_tpc_lck(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+fg_sb(b,5,108)+fg_sb(b,6,111)+fg_sb(b,7,99)+fg_sb(b,8,107)+fg_sb(b,9,47)+fg_sb(b,10,115)+fg_sb(b,11,101)+fg_sb(b,12,114)+fg_sb(b,13,118)+fg_sb(b,14,101)+fg_sb(b,15,114)+fg_sb(b,16,45)+fg_sb(b,17,115)+fg_sb(b,18,116)+fg_sb(b,19,111)+fg_sb(b,20,114)+fg_sb(b,21,97)+fg_sb(b,22,103)+fg_sb(b,23,101)+fg_sb(b,24,45)+fg_sb(b,25,103)+fg_sb(b,26,99)+fg_sb(b,27,45)+fg_sb(b,28,116)+fg_sb(b,29,109)+fg_sb(b,30,112)+fg_sb(b,31,45)+fg_sb(b,32,112)+fg_sb(b,33,114)+fg_sb(b,34,101)+fg_sb(b,35,115)+fg_sb(b,36,115)+fg_sb(b,37,117)+fg_sb(b,38,114)+fg_sb(b,39,101)+fg_sb(b,40,45)+fg_sb(b,41,99)+fg_sb(b,42,111)+fg_sb(b,43,110)+fg_sb(b,44,116)+fg_sb(b,45,114)+fg_sb(b,46,111)+fg_sb(b,47,108)+fg_sb(b,48,108)+fg_sb(b,49,101)+fg_sb(b,50,114)+fg_sb(b,51,46)+fg_sb(b,52,108)+fg_sb(b,53,111)+fg_sb(b,54,99)+fg_sb(b,55,107)+fg_sb(b,56,0) in 56+(u&0);

/// Writes tmp-pressure-controller key literal k0 into buffer.
effect(mmap) fn fg_tpc_k0(b:int) -> int =
  let u = fg_sb(b,0,123)+fg_sb(b,1,34)+fg_sb(b,2,115)+fg_sb(b,3,99)+fg_sb(b,4,104)+fg_sb(b,5,101)+fg_sb(b,6,109)+fg_sb(b,7,97)+fg_sb(b,8,34)+fg_sb(b,9,58)+fg_sb(b,10,50)+fg_sb(b,11,44)+fg_sb(b,12,34)+fg_sb(b,13,115)+fg_sb(b,14,101)+fg_sb(b,15,118)+fg_sb(b,16,101)+fg_sb(b,17,114)+fg_sb(b,18,105)+fg_sb(b,19,116)+fg_sb(b,20,121)+fg_sb(b,21,34)+fg_sb(b,22,58)+fg_sb(b,23,34)+fg_sb(b,24,0) in 24+(u&0);

/// Writes tmp-pressure-controller key literal k1 into buffer.
effect(mmap) fn fg_tpc_k1(b:int) -> int =
  let u = fg_sb(b,0,34)+fg_sb(b,1,44)+fg_sb(b,2,34)+fg_sb(b,3,116)+fg_sb(b,4,109)+fg_sb(b,5,112)+fg_sb(b,6,95)+fg_sb(b,7,117)+fg_sb(b,8,115)+fg_sb(b,9,101)+fg_sb(b,10,100)+fg_sb(b,11,95)+fg_sb(b,12,120)+fg_sb(b,13,49)+fg_sb(b,14,48)+fg_sb(b,15,48)+fg_sb(b,16,34)+fg_sb(b,17,58)+fg_sb(b,18,0) in 18+(u&0);

/// Writes tmp-pressure-controller key literal k3 into buffer.
effect(mmap) fn fg_tpc_k3(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,34)+fg_sb(b,2,99)+fg_sb(b,3,112)+fg_sb(b,4,117)+fg_sb(b,5,95)+fg_sb(b,6,99)+fg_sb(b,7,111)+fg_sb(b,8,117)+fg_sb(b,9,110)+fg_sb(b,10,116)+fg_sb(b,11,34)+fg_sb(b,12,58)+fg_sb(b,13,0) in 13+(u&0);

/// Writes tmp-pressure-controller key literal k4 into buffer.
effect(mmap) fn fg_tpc_k4(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,34)+fg_sb(b,2,114)+fg_sb(b,3,101)+fg_sb(b,4,103)+fg_sb(b,5,117)+fg_sb(b,6,108)+fg_sb(b,7,97)+fg_sb(b,8,114)+fg_sb(b,9,95)+fg_sb(b,10,108)+fg_sb(b,11,111)+fg_sb(b,12,97)+fg_sb(b,13,100)+fg_sb(b,14,95)+fg_sb(b,15,108)+fg_sb(b,16,105)+fg_sb(b,17,109)+fg_sb(b,18,105)+fg_sb(b,19,116)+fg_sb(b,20,95)+fg_sb(b,21,120)+fg_sb(b,22,49)+fg_sb(b,23,48)+fg_sb(b,24,48)+fg_sb(b,25,34)+fg_sb(b,26,58)+fg_sb(b,27,0) in 27+(u&0);

/// Writes tmp-pressure-controller key literal k5 into buffer.
effect(mmap) fn fg_tpc_k5(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,34)+fg_sb(b,2,101)+fg_sb(b,3,109)+fg_sb(b,4,101)+fg_sb(b,5,114)+fg_sb(b,6,103)+fg_sb(b,7,101)+fg_sb(b,8,110)+fg_sb(b,9,99)+fg_sb(b,10,121)+fg_sb(b,11,95)+fg_sb(b,12,115)+fg_sb(b,13,111)+fg_sb(b,14,102)+fg_sb(b,15,116)+fg_sb(b,16,95)+fg_sb(b,17,108)+fg_sb(b,18,111)+fg_sb(b,19,97)+fg_sb(b,20,100)+fg_sb(b,21,95)+fg_sb(b,22,108)+fg_sb(b,23,105)+fg_sb(b,24,109)+fg_sb(b,25,105)+fg_sb(b,26,116)+fg_sb(b,27,95)+fg_sb(b,28,120)+fg_sb(b,29,49)+fg_sb(b,30,48)+fg_sb(b,31,48)+fg_sb(b,32,34)+fg_sb(b,33,58)+fg_sb(b,34,0) in 34+(u&0);

/// Writes tmp-pressure-controller key literal k6 into buffer.
effect(mmap) fn fg_tpc_k6(b:int) -> int =
  let u = fg_sb(b,0,44)+fg_sb(b,1,34)+fg_sb(b,2,116)+fg_sb(b,3,104)+fg_sb(b,4,114)+fg_sb(b,5,101)+fg_sb(b,6,115)+fg_sb(b,7,104)+fg_sb(b,8,111)+fg_sb(b,9,108)+fg_sb(b,10,100)+fg_sb(b,11,115)+fg_sb(b,12,34)+fg_sb(b,13,58)+fg_sb(b,14,123)+fg_sb(b,15,34)+fg_sb(b,16,104)+fg_sb(b,17,105)+fg_sb(b,18,103)+fg_sb(b,19,104)+fg_sb(b,20,34)+fg_sb(b,21,58)+fg_sb(b,22,55)+fg_sb(b,23,48)+fg_sb(b,24,44)+fg_sb(b,25,34)+fg_sb(b,26,116)+fg_sb(b,27,114)+fg_sb(b,28,105)+fg_sb(b,29,103)+fg_sb(b,30,103)+fg_sb(b,31,101)+fg_sb(b,32,114)+fg_sb(b,33,34)+fg_sb(b,34,58)+fg_sb(b,35,56)+fg_sb(b,36,50)+fg_sb(b,37,44)+fg_sb(b,38,34)+fg_sb(b,39,104)+fg_sb(b,40,97)+fg_sb(b,41,114)+fg_sb(b,42,100)+fg_sb(b,43,34)+fg_sb(b,44,58)+fg_sb(b,45,57)+fg_sb(b,46,48)+fg_sb(b,47,44)+fg_sb(b,48,34)+fg_sb(b,49,100)+fg_sb(b,50,111)+fg_sb(b,51,99)+fg_sb(b,52,107)+fg_sb(b,53,101)+fg_sb(b,54,114)+fg_sb(b,55,95)+fg_sb(b,56,102)+fg_sb(b,57,97)+fg_sb(b,58,115)+fg_sb(b,59,116)+fg_sb(b,60,95)+fg_sb(b,61,108)+fg_sb(b,62,97)+fg_sb(b,63,110)+fg_sb(b,64,101)+fg_sb(b,65,34)+fg_sb(b,66,58)+fg_sb(b,67,55)+fg_sb(b,68,56)+fg_sb(b,69,125)+fg_sb(b,70,44)+fg_sb(b,71,34)+fg_sb(b,72,97)+fg_sb(b,73,99)+fg_sb(b,74,116)+fg_sb(b,75,105)+fg_sb(b,76,111)+fg_sb(b,77,110)+fg_sb(b,78,115)+fg_sb(b,79,34)+fg_sb(b,80,58)+fg_sb(b,81,91)+fg_sb(b,82,93)+fg_sb(b,83,125)+fg_sb(b,84,10)+fg_sb(b,85,0) in 85+(u&0);

/// Validates target path for tmp-pressure-controller (fail-closed, NUL-terminated).
effect(mmap, fs_ro) fn fg_tpc_check_path(path:int, mem:int) -> int =
  let p0=mem+450000 in let p1=mem+450064 in let p2=mem+450128 in let p3=mem+450192 in let p4=mem+450224 in let p5=mem+450288 in let sc=mem+450368 in
  let _u = fg_put_tpc_attr(p0)+fg_put_tpc_emerg(p1)+fg_put_tpc_state(p2)+
           fg_put_ir_load(p3)+fg_put_cpu_online(p4)+fg_put_tpc_lck(p5) in
  let ok = fg_cstr_eq(path,p0+(_u&0),sc)==1 || fg_cstr_eq(path,p1,sc)==1 || fg_cstr_eq(path,p2,sc)==1 ||
           fg_cstr_eq(path,p3,sc)==1 || fg_cstr_eq(path,p4,sc)==1 || fg_cstr_eq(path,p5,sc)==1 ? 1 : 0 in
  ok == 0 ? (let w = sys_write(1, "TPC_CHECK=BLOCKED_ALLOWLIST\n", 28) in 78 + (w & 0)) : (
    let sb = mem + 450448 in let lr = sys_lstat(path, sb) in
    lr == 0 && fg_s_is_lnk(sb) == 1 ? (
      let w = sys_write(1, "TPC_CHECK=BLOCKED_SYMLINK\n", 26) in 79 + (w & 0)
    ) : (let w = sys_write(1, "TPC_CHECK=SAFE\n", 15) in 0 + (w & 0))
  );

/// Iterate step for tmp-pressure-controller (skip ws colon).
effect(mmap) fn fg_tpc_skip_ws_colon_step(st:int, i:int, cfg:int) -> int =
  let done = (st >> 60) & 1 in
  done == 1 ? st : (
    let pos = st & 65535 in let nb = buf_u64(cfg, 8) in
    pos >= nb ? (st | (1 << 60)) : (
      let b = buf_u64(cfg, 0) in let c = fg_ub(b, pos) in
      c == 58 || c == 32 || c == 9 || c == 13 || c == 10 || c == 34 ? (pos + 1) : (st | (1 << 60))
    )
  );

/// Iterate step for tmp-pressure-controller (parse u64).
effect(mmap) fn fg_tpc_parse_u64_step(st:int, i:int, cfg:int) -> int =
  let done = (st >> 60) & 1 in
  done == 1 ? st : (
    let pos = (st >> 44) & 65535 in let val = st & 17592186044415 in let nb = buf_u64(cfg, 8) in
    pos >= nb ? (st | (1 << 60)) : (
      let b = buf_u64(cfg, 0) in let c = fg_ub(b, pos) in
      c >= 48 && c <= 57 ? (((pos + 1) << 44) | ((val * 10 + (c - 48)) & 17592186044415)) : (st | (1 << 60))
    )
  );

/// Iterate step for tmp-pressure-controller (find total).
effect(mmap) fn fg_tpc_find_total_step(acc:int, i:int, cfg:int) -> int =
  acc > 0 ? acc : (
    let nb = buf_u64(cfg, 8) in
    i + 17 >= nb ? 0 : (
      let b = buf_u64(cfg, 0) in
      fg_ub(b,i)==34 && fg_ub(b,i+1)==116 && fg_ub(b,i+2)==109 && fg_ub(b,i+3)==112 &&
      fg_ub(b,i+4)==95 && fg_ub(b,i+5)==116 && fg_ub(b,i+6)==111 && fg_ub(b,i+7)==116 &&
      fg_ub(b,i+8)==97 && fg_ub(b,i+9)==108 && fg_ub(b,i+10)==95 && fg_ub(b,i+11)==98 &&
      fg_ub(b,i+12)==121 && fg_ub(b,i+13)==116 && fg_ub(b,i+14)==101 && fg_ub(b,i+15)==115 &&
      fg_ub(b,i+16)==34 ? (i + 17) : 0
    )
  );

/// Iterate step for tmp-pressure-controller (find used).
effect(mmap) fn fg_tpc_find_used_step(acc:int, i:int, cfg:int) -> int =
  acc > 0 ? acc : (
    let nb = buf_u64(cfg, 8) in
    i + 16 >= nb ? 0 : (
      let b = buf_u64(cfg, 0) in
      fg_ub(b,i)==34 && fg_ub(b,i+1)==116 && fg_ub(b,i+2)==109 && fg_ub(b,i+3)==112 &&
      fg_ub(b,i+4)==95 && fg_ub(b,i+5)==117 && fg_ub(b,i+6)==115 && fg_ub(b,i+7)==101 &&
      fg_ub(b,i+8)==100 && fg_ub(b,i+9)==95 && fg_ub(b,i+10)==98 && fg_ub(b,i+11)==121 &&
      fg_ub(b,i+12)==116 && fg_ub(b,i+13)==101 && fg_ub(b,i+14)==115 && fg_ub(b,i+15)==34 ? (i + 16) : 0
    )
  );

/// Executes tpc subcommand handler.
effect(mmap, fs_ro, openat, read, close) fn fg_do_tpc(mem:int, dry:int) -> int =
  let pload = mem + 450000 in let pcpu = mem + 450032 in let pattr = mem + 450064 in
  let _up = fg_put_ir_load(pload) + fg_put_cpu_online(pcpu) + fg_put_tpc_attr(pattr) in let bl = mem + 450200 in let bc = mem + 450368 in let ba = mem + 450512 in
  let cfg = mem + 491600 in let ob = mem + 491800 in let sc = mem + 492200 in let fl = sys_openat(0 - 100, pload + (_up & 0), 655360, 0) in
  let nl = fl >= 0 ? sys_read(fl, bl, 127) : 0 in let _cl0 = fl >= 0 ? sys_close(fl) : 0 in let _c0 = buf_set_u64(cfg, 0, bl) + buf_set_u64(cfg, 8, nl > 0 ? nl : 0) in
  let ip = iterate(fg_ir_parse_int_step, 10, 0, cfg + (_c0 & 0)) in let ip_end = (ip >> 32) & 65535 in
  let ip_val = ip & 4294967295 in let fp = iterate(fg_ir_parse_int_step, 2, (ip_end + 1) << 32, cfg) in let load1_x100 = ip_val * 100 + (fp & 4294967295) in

  let fc = sys_openat(0 - 100, pcpu, 655360, 0) in let nc = fc >= 0 ? sys_read(fc, bc, 127) : 0 in let _cl1 = fc >= 0 ? sys_close(fc) : 0 in let cpus = fg_parse_cpu_online(bc, nc > 0 ? nc : 0, cfg + (_cl1 & 0)) in
  let reg_lim = cpus * 125 in let emg_lim = cpus * 150 in

  let fa = sys_openat(0 - 100, pattr, 655360, 0) in let na = fa >= 0 ? sys_read(fa, ba, 32767) : 0 in let _cl2 = fa >= 0 ? sys_close(fa) : 0 in let _c2 = buf_set_u64(cfg, 0, ba) + buf_set_u64(cfg, 8, na > 0 ? na : 0) in
  let tp = na > 0 ? iterate(fg_tpc_find_total_step, na, 0, cfg + (_c2 & 0)) : 0 in let up = na > 0 ? iterate(fg_tpc_find_used_step, na, 0, cfg + (_c2 & 0)) : 0 in
  let tp_n = tp > 0 ? (iterate(fg_tpc_skip_ws_colon_step, 16, tp, cfg) & 65535) : 0 in let up_n = up > 0 ? (iterate(fg_tpc_skip_ws_colon_step, 16, up, cfg) & 65535) : 0 in
  let total_b = tp_n > 0 ? (iterate(fg_tpc_parse_u64_step, 20, tp_n << 44, cfg) & 17592186044415) : 0 in let used_b = up_n > 0 ? (iterate(fg_tpc_parse_u64_step, 20, up_n << 44, cfg) & 17592186044415) : 0 in
  let used_x100 = total_b > 0 ? (used_b * 10000 + total_b / 2) / total_b : 0 in

  let l0 = fg_tpc_k0(ob) in let _p0 = sys_write(1, ob + ((l0 + _cl0 + _cl2 + dry) & 0), 24) in
  let _ps = used_x100 >= 9000 ? sys_write(1, "emergency", 9) :
            (used_x100 >= 8200 ? sys_write(1, "critical", 8) :
            (used_x100 >= 7000 ? sys_write(1, "elevated", 8) : sys_write(1, "normal", 6))) in
  let _p1 = sys_write(1, ob + ((fg_tpc_k1(ob) + _p0 + _ps) & 0), 18) in let n1 = fg_wr_dec_f(ob, 0, used_x100, sc) in
  let _p1v = sys_write(1, ob + (_p1 & 0), n1) in let _p2 = sys_write(1, ob + ((fg_ir_k1(ob) + _p1v) & 0), 14) in let n2 = fg_wr_dec_f(ob, 0, load1_x100, sc) in let _p2v = sys_write(1, ob + (_p2 & 0), n2) in
  let _p3 = sys_write(1, ob + ((fg_tpc_k3(ob) + _p2v) & 0), 13) in let n3 = fg_wr_dec_f(ob, 0, cpus, sc) in let _p3v = sys_write(1, ob + (_p3 & 0), n3) in let _p4 = sys_write(1, ob + ((fg_tpc_k4(ob) + _p3v) & 0), 27) in
  let n4 = fg_wr_dec_f(ob, 0, reg_lim, sc) in let _p4v = sys_write(1, ob + (_p4 & 0), n4) in let _p5 = sys_write(1, ob + ((fg_tpc_k5(ob) + _p4v) & 0), 34) in let n5 = fg_wr_dec_f(ob, 0, emg_lim, sc) in
  let _p5v = sys_write(1, ob + (_p5 & 0), n5) in let kl6 = fg_tpc_k6(ob) in let w = sys_write(1, ob + ((kl6 + _p5v) & 0), 85) in
  w == 85 ? 0 : 1;

/// Matches NUL-terminated CLI flag for ta.
effect(mmap) fn fg_eq_ta(p:int) -> int =
  fg_cstr_len(p) == 17 && fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==116 && fg_ub(p,3)==109 && fg_ub(p,4)==112 && fg_ub(p,5)==45 && fg_ub(p,6)==97 && fg_ub(p,7)==116 && fg_ub(p,8)==116 && fg_ub(p,9)==114 && fg_ub(p,10)==105 && fg_ub(p,11)==98 && fg_ub(p,12)==117 && fg_ub(p,13)==116 && fg_ub(p,14)==105 && fg_ub(p,15)==111 && fg_ub(p,16)==110 ? 1 : 0;

/// Matches NUL-terminated CLI flag for ta chk.
effect(mmap) fn fg_eq_ta_chk(p:int) -> int =
  fg_cstr_len(p) == 28 && fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==116 && fg_ub(p,3)==109 && fg_ub(p,4)==112 && fg_ub(p,5)==45 && fg_ub(p,6)==97 && fg_ub(p,7)==116 && fg_ub(p,8)==116 && fg_ub(p,9)==114 && fg_ub(p,10)==105 && fg_ub(p,11)==98 && fg_ub(p,12)==117 && fg_ub(p,13)==116 && fg_ub(p,14)==105 && fg_ub(p,15)==111 && fg_ub(p,16)==110 && fg_ub(p,17)==45 && fg_ub(p,18)==99 && fg_ub(p,19)==104 && fg_ub(p,20)==101 && fg_ub(p,21)==99 && fg_ub(p,22)==107 && fg_ub(p,23)==45 && fg_ub(p,24)==112 && fg_ub(p,25)==97 && fg_ub(p,26)==116 && fg_ub(p,27)==104 ? 1 : 0;

/// Matches NUL-terminated CLI flag for ta json.
effect(mmap) fn fg_eq_ta_json(p:int) -> int = fg_cstr_len(p) == 6 && fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==106 && fg_ub(p,3)==115 && fg_ub(p,4)==111 && fg_ub(p,5)==110 ? 1 : 0;

/// Writes constant string/path (ta tmp) into buffer.
effect(mmap) fn fg_put_ta_tmp(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+fg_sb(b,5,108)+fg_sb(b,6,105)+fg_sb(b,7,98)+fg_sb(b,8,47)+fg_sb(b,9,115)+fg_sb(b,10,101)+fg_sb(b,11,114)+fg_sb(b,12,118)+fg_sb(b,13,101)+fg_sb(b,14,114)+fg_sb(b,15,45)+fg_sb(b,16,115)+fg_sb(b,17,116)+fg_sb(b,18,111)+fg_sb(b,19,114)+fg_sb(b,20,97)+fg_sb(b,21,103)+fg_sb(b,22,101)+fg_sb(b,23,45)+fg_sb(b,24,103)+fg_sb(b,25,99)+fg_sb(b,26,47)+fg_sb(b,27,116)+fg_sb(b,28,109)+fg_sb(b,29,112)+fg_sb(b,30,45)+fg_sb(b,31,97)+fg_sb(b,32,116)+fg_sb(b,33,116)+fg_sb(b,34,114)+fg_sb(b,35,105)+fg_sb(b,36,98)+fg_sb(b,37,117)+fg_sb(b,38,116)+fg_sb(b,39,105)+fg_sb(b,40,111)+fg_sb(b,41,110)+fg_sb(b,42,45)+fg_sb(b,43,108)+fg_sb(b,44,97)+fg_sb(b,45,116)+fg_sb(b,46,101)+fg_sb(b,47,115)+fg_sb(b,48,116)+fg_sb(b,49,46)+fg_sb(b,50,106)+fg_sb(b,51,115)+fg_sb(b,52,111)+fg_sb(b,53,110)+fg_sb(b,54,46)+fg_sb(b,55,116)+fg_sb(b,56,109)+fg_sb(b,57,112)+fg_sb(b,58,0) in 58+(u&0);

/// Writes constant string/path (ta state) into buffer.
effect(mmap) fn fg_put_ta_state(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+fg_sb(b,5,108)+fg_sb(b,6,105)+fg_sb(b,7,98)+fg_sb(b,8,47)+fg_sb(b,9,115)+fg_sb(b,10,101)+fg_sb(b,11,114)+fg_sb(b,12,118)+fg_sb(b,13,101)+fg_sb(b,14,114)+fg_sb(b,15,45)+fg_sb(b,16,115)+fg_sb(b,17,116)+fg_sb(b,18,111)+fg_sb(b,19,114)+fg_sb(b,20,97)+fg_sb(b,21,103)+fg_sb(b,22,101)+fg_sb(b,23,45)+fg_sb(b,24,103)+fg_sb(b,25,99)+fg_sb(b,26,47)+fg_sb(b,27,116)+fg_sb(b,28,109)+fg_sb(b,29,112)+fg_sb(b,30,45)+fg_sb(b,31,97)+fg_sb(b,32,116)+fg_sb(b,33,116)+fg_sb(b,34,114)+fg_sb(b,35,105)+fg_sb(b,36,98)+fg_sb(b,37,117)+fg_sb(b,38,116)+fg_sb(b,39,105)+fg_sb(b,40,111)+fg_sb(b,41,110)+fg_sb(b,42,45)+fg_sb(b,43,115)+fg_sb(b,44,116)+fg_sb(b,45,97)+fg_sb(b,46,116)+fg_sb(b,47,101)+fg_sb(b,48,46)+fg_sb(b,49,106)+fg_sb(b,50,115)+fg_sb(b,51,111)+fg_sb(b,52,110)+fg_sb(b,53,0) in 53+(u&0);

/// Writes constant string/path (ta hist) into buffer.
effect(mmap) fn fg_put_ta_hist(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+fg_sb(b,5,108)+fg_sb(b,6,111)+fg_sb(b,7,103)+fg_sb(b,8,47)+fg_sb(b,9,111)+fg_sb(b,10,112)+fg_sb(b,11,115)+fg_sb(b,12,47)+fg_sb(b,13,115)+fg_sb(b,14,101)+fg_sb(b,15,114)+fg_sb(b,16,118)+fg_sb(b,17,101)+fg_sb(b,18,114)+fg_sb(b,19,45)+fg_sb(b,20,115)+fg_sb(b,21,116)+fg_sb(b,22,111)+fg_sb(b,23,114)+fg_sb(b,24,97)+fg_sb(b,25,103)+fg_sb(b,26,101)+fg_sb(b,27,45)+fg_sb(b,28,103)+fg_sb(b,29,99)+fg_sb(b,30,47)+fg_sb(b,31,116)+fg_sb(b,32,109)+fg_sb(b,33,112)+fg_sb(b,34,45)+fg_sb(b,35,97)+fg_sb(b,36,116)+fg_sb(b,37,116)+fg_sb(b,38,114)+fg_sb(b,39,105)+fg_sb(b,40,98)+fg_sb(b,41,117)+fg_sb(b,42,116)+fg_sb(b,43,105)+fg_sb(b,44,111)+fg_sb(b,45,110)+fg_sb(b,46,46)+fg_sb(b,47,106)+fg_sb(b,48,115)+fg_sb(b,49,111)+fg_sb(b,50,110)+fg_sb(b,51,108)+fg_sb(b,52,0) in 52+(u&0);

/// Writes constant string/path (ta tmp dir) into buffer.
effect(mmap) fn fg_put_ta_tmp_dir(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,116)+fg_sb(b,2,109)+fg_sb(b,3,112)+fg_sb(b,4,0) in 4+(u&0);

/// Writes tmp-attribution argument/label literal a0 into buffer.
effect(mmap) fn fg_ta_a0(b:int, o:int) -> int =
  let u = fg_sb(b,o+0,123)+fg_sb(b,o+1,34)+fg_sb(b,o+2,99)+fg_sb(b,o+3,111)+fg_sb(b,o+4,118)+fg_sb(b,o+5,101)+fg_sb(b,o+6,114)+fg_sb(b,o+7,97)+fg_sb(b,o+8,103)+fg_sb(b,o+9,101)+fg_sb(b,o+10,34)+fg_sb(b,o+11,58)+fg_sb(b,o+12,123)+fg_sb(b,o+13,34)+fg_sb(b,o+14,112)+fg_sb(b,o+15,114)+fg_sb(b,o+16,111)+fg_sb(b,o+17,99)+fg_sb(b,o+18,101)+fg_sb(b,o+19,115)+fg_sb(b,o+20,115)+fg_sb(b,o+21,95)+fg_sb(b,o+22,99)+fg_sb(b,o+23,111)+fg_sb(b,o+24,117)+fg_sb(b,o+25,110)+fg_sb(b,o+26,116)+fg_sb(b,o+27,34)+fg_sb(b,o+28,58) in o+29+(u&0);

/// Writes tmp-attribution argument/label literal a1 into buffer.
effect(mmap) fn fg_ta_a1(b:int, o:int) -> int =
  let u = fg_sb(b,o+0,44)+fg_sb(b,o+1,34)+fg_sb(b,o+2,116)+fg_sb(b,o+3,109)+fg_sb(b,o+4,112)+fg_sb(b,o+5,95)+fg_sb(b,o+6,114)+fg_sb(b,o+7,101)+fg_sb(b,o+8,102)+fg_sb(b,o+9,95)+fg_sb(b,o+10,115)+fg_sb(b,o+11,117)+fg_sb(b,o+12,115)+fg_sb(b,o+13,112)+fg_sb(b,o+14,101)+fg_sb(b,o+15,99)+fg_sb(b,o+16,116)+fg_sb(b,o+17,115)+fg_sb(b,o+18,34)+fg_sb(b,o+19,58)+fg_sb(b,o+20,48)+fg_sb(b,o+21,44)+fg_sb(b,o+22,34)+fg_sb(b,o+23,119)+fg_sb(b,o+24,114)+fg_sb(b,o+25,105)+fg_sb(b,o+26,116)+fg_sb(b,o+27,101)+fg_sb(b,o+28,114)+fg_sb(b,o+29,95)+fg_sb(b,o+30,112)+fg_sb(b,o+31,114)+fg_sb(b,o+32,111)+fg_sb(b,o+33,99)+fg_sb(b,o+34,101)+fg_sb(b,o+35,115)+fg_sb(b,o+36,115)+fg_sb(b,o+37,101)+fg_sb(b,o+38,115)+fg_sb(b,o+39,95)+fg_sb(b,o+40,119)+fg_sb(b,o+41,105)+fg_sb(b,o+42,116)+fg_sb(b,o+43,104)+fg_sb(b,o+44,95)+fg_sb(b,o+45,100)+fg_sb(b,o+46,101)+fg_sb(b,o+47,108)+fg_sb(b,o+48,116)+fg_sb(b,o+49,97)+fg_sb(b,o+50,34)+fg_sb(b,o+51,58)+fg_sb(b,o+52,48)+fg_sb(b,o+53,44)+fg_sb(b,o+54,34)+fg_sb(b,o+55,119)+fg_sb(b,o+56,114)+fg_sb(b,o+57,105)+fg_sb(b,o+58,116)+fg_sb(b,o+59,101)+fg_sb(b,o+60,114)+fg_sb(b,o+61,115)+fg_sb(b,o+62,95)+fg_sb(b,o+63,105)+fg_sb(b,o+64,110)+fg_sb(b,o+65,115)+fg_sb(b,o+66,112)+fg_sb(b,o+67,101)+fg_sb(b,o+68,99)+fg_sb(b,o+69,116)+fg_sb(b,o+70,101)+fg_sb(b,o+71,100)+fg_sb(b,o+72,95)+fg_sb(b,o+73,102)+fg_sb(b,o+74,111)+fg_sb(b,o+75,114)+fg_sb(b,o+76,95)+fg_sb(b,o+77,116)+fg_sb(b,o+78,109)+fg_sb(b,o+79,112)+fg_sb(b,o+80,95)+fg_sb(b,o+81,114)+fg_sb(b,o+82,101)+fg_sb(b,o+83,102)+fg_sb(b,o+84,115)+fg_sb(b,o+85,34)+fg_sb(b,o+86,58)+fg_sb(b,o+87,48)+fg_sb(b,o+88,125)+fg_sb(b,o+89,44)+fg_sb(b,o+90,34)+fg_sb(b,o+91,105)+fg_sb(b,o+92,110)+fg_sb(b,o+93,116)+fg_sb(b,o+94,101)+fg_sb(b,o+95,114)+fg_sb(b,o+96,118)+fg_sb(b,o+97,97)+fg_sb(b,o+98,108)+fg_sb(b,o+99,95)+fg_sb(b,o+100,115)+fg_sb(b,o+101,101)+fg_sb(b,o+102,99)+fg_sb(b,o+103,111)+fg_sb(b,o+104,110)+fg_sb(b,o+105,100)+fg_sb(b,o+106,115)+fg_sb(b,o+107,34)+fg_sb(b,o+108,58)+fg_sb(b,o+109,51)+fg_sb(b,o+110,48)+fg_sb(b,o+111,48)+fg_sb(b,o+112,44)+fg_sb(b,o+113,34)+fg_sb(b,o+114,108)+fg_sb(b,o+115,111)+fg_sb(b,o+116,97)+fg_sb(b,o+117,100)+fg_sb(b,o+118,34)+fg_sb(b,o+119,58)+fg_sb(b,o+120,123)+fg_sb(b,o+121,34)+fg_sb(b,o+122,108)+fg_sb(b,o+123,111)+fg_sb(b,o+124,97)+fg_sb(b,o+125,100)+fg_sb(b,o+126,49)+fg_sb(b,o+127,34)+fg_sb(b,o+128,58) in o+129+(u&0);

/// Writes tmp-attribution argument/label literal a2 into buffer.
effect(mmap) fn fg_ta_a2(b:int, o:int) -> int =
  let u = fg_sb(b,o+0,44)+fg_sb(b,o+1,34)+fg_sb(b,o+2,108)+fg_sb(b,o+3,111)+fg_sb(b,o+4,97)+fg_sb(b,o+5,100)+fg_sb(b,o+6,49)+fg_sb(b,o+7,53)+fg_sb(b,o+8,34)+fg_sb(b,o+9,58)+fg_sb(b,o+10,48)+fg_sb(b,o+11,46)+fg_sb(b,o+12,48)+fg_sb(b,o+13,48)+fg_sb(b,o+14,44)+fg_sb(b,o+15,34)+fg_sb(b,o+16,108)+fg_sb(b,o+17,111)+fg_sb(b,o+18,97)+fg_sb(b,o+19,100)+fg_sb(b,o+20,53)+fg_sb(b,o+21,34)+fg_sb(b,o+22,58)+fg_sb(b,o+23,48)+fg_sb(b,o+24,46)+fg_sb(b,o+25,48)+fg_sb(b,o+26,48)+fg_sb(b,o+27,125)+fg_sb(b,o+28,44)+fg_sb(b,o+29,34)+fg_sb(b,o+30,109)+fg_sb(b,o+31,111)+fg_sb(b,o+32,100)+fg_sb(b,o+33,101)+fg_sb(b,o+34,34)+fg_sb(b,o+35,58)+fg_sb(b,o+36,34)+fg_sb(b,o+37,122)+fg_sb(b,o+38,101)+fg_sb(b,o+39,114)+fg_sb(b,o+40,111)+fg_sb(b,o+41,45)+fg_sb(b,o+42,108)+fg_sb(b,o+43,105)+fg_sb(b,o+44,98)+fg_sb(b,o+45,99)+fg_sb(b,o+46,34)+fg_sb(b,o+47,44)+fg_sb(b,o+48,34)+fg_sb(b,o+49,110)+fg_sb(b,o+50,111)+fg_sb(b,o+51,116)+fg_sb(b,o+52,101)+fg_sb(b,o+53,34)+fg_sb(b,o+54,58)+fg_sb(b,o+55,34)+fg_sb(b,o+56,112)+fg_sb(b,o+57,117)+fg_sb(b,o+58,114)+fg_sb(b,o+59,101)+fg_sb(b,o+60,45)+fg_sb(b,o+61,103)+fg_sb(b,o+62,115)+fg_sb(b,o+63,32)+fg_sb(b,o+64,111)+fg_sb(b,o+65,98)+fg_sb(b,o+66,115)+fg_sb(b,o+67,101)+fg_sb(b,o+68,114)+fg_sb(b,o+69,118)+fg_sb(b,o+70,97)+fg_sb(b,o+71,116)+fg_sb(b,o+72,105)+fg_sb(b,o+73,111)+fg_sb(b,o+74,110)+fg_sb(b,o+75,97)+fg_sb(b,o+76,108)+fg_sb(b,o+77,32)+fg_sb(b,o+78,47)+fg_sb(b,o+79,116)+fg_sb(b,o+80,109)+fg_sb(b,o+81,112)+fg_sb(b,o+82,32)+fg_sb(b,o+83,97)+fg_sb(b,o+84,116)+fg_sb(b,o+85,116)+fg_sb(b,o+86,114)+fg_sb(b,o+87,105)+fg_sb(b,o+88,98)+fg_sb(b,o+89,117)+fg_sb(b,o+90,116)+fg_sb(b,o+91,105)+fg_sb(b,o+92,111)+fg_sb(b,o+93,110)+fg_sb(b,o+94,34)+fg_sb(b,o+95,44)+fg_sb(b,o+96,34)+fg_sb(b,o+97,114)+fg_sb(b,o+98,101)+fg_sb(b,o+99,99)+fg_sb(b,o+100,101)+fg_sb(b,o+101,110)+fg_sb(b,o+102,116)+fg_sb(b,o+103,95)+fg_sb(b,o+104,116)+fg_sb(b,o+105,111)+fg_sb(b,o+106,112)+fg_sb(b,o+107,95)+fg_sb(b,o+108,108)+fg_sb(b,o+109,101)+fg_sb(b,o+110,118)+fg_sb(b,o+111,101)+fg_sb(b,o+112,108)+fg_sb(b,o+113,95)+fg_sb(b,o+114,101)+fg_sb(b,o+115,110)+fg_sb(b,o+116,116)+fg_sb(b,o+117,114)+fg_sb(b,o+118,105)+fg_sb(b,o+119,101)+fg_sb(b,o+120,115)+fg_sb(b,o+121,34)+fg_sb(b,o+122,58)+fg_sb(b,o+123,91)+fg_sb(b,o+124,93)+fg_sb(b,o+125,44)+fg_sb(b,o+126,34)+fg_sb(b,o+127,115)+fg_sb(b,o+128,97)+fg_sb(b,o+129,109)+fg_sb(b,o+130,112)+fg_sb(b,o+131,108)+fg_sb(b,o+132,101)+fg_sb(b,o+133,95)+fg_sb(b,o+134,101)+fg_sb(b,o+135,112)+fg_sb(b,o+136,111)+fg_sb(b,o+137,99)+fg_sb(b,o+138,104)+fg_sb(b,o+139,34)+fg_sb(b,o+140,58) in o+141+(u&0);

/// Writes tmp-attribution argument/label literal a3 into buffer.
effect(mmap) fn fg_ta_a3(b:int, o:int) -> int =
  let u = fg_sb(b,o+0,44)+fg_sb(b,o+1,34)+fg_sb(b,o+2,115)+fg_sb(b,o+3,117)+fg_sb(b,o+4,115)+fg_sb(b,o+5,112)+fg_sb(b,o+6,101)+fg_sb(b,o+7,99)+fg_sb(b,o+8,116)+fg_sb(b,o+9,115)+fg_sb(b,o+10,34)+fg_sb(b,o+11,58)+fg_sb(b,o+12,91)+fg_sb(b,o+13,93)+fg_sb(b,o+14,44)+fg_sb(b,o+15,34)+fg_sb(b,o+16,116)+fg_sb(b,o+17,109)+fg_sb(b,o+18,112)+fg_sb(b,o+19,95)+fg_sb(b,o+20,103)+fg_sb(b,o+21,114)+fg_sb(b,o+22,111)+fg_sb(b,o+23,119)+fg_sb(b,o+24,116)+fg_sb(b,o+25,104)+fg_sb(b,o+26,95)+fg_sb(b,o+27,98)+fg_sb(b,o+28,121)+fg_sb(b,o+29,116)+fg_sb(b,o+30,101)+fg_sb(b,o+31,115)+fg_sb(b,o+32,34)+fg_sb(b,o+33,58)+fg_sb(b,o+34,48)+fg_sb(b,o+35,44)+fg_sb(b,o+36,34)+fg_sb(b,o+37,116)+fg_sb(b,o+38,109)+fg_sb(b,o+39,112)+fg_sb(b,o+40,95)+fg_sb(b,o+41,103)+fg_sb(b,o+42,114)+fg_sb(b,o+43,111)+fg_sb(b,o+44,119)+fg_sb(b,o+45,116)+fg_sb(b,o+46,104)+fg_sb(b,o+47,95)+fg_sb(b,o+48,109)+fg_sb(b,o+49,105)+fg_sb(b,o+50,98)+fg_sb(b,o+51,95)+fg_sb(b,o+52,112)+fg_sb(b,o+53,101)+fg_sb(b,o+54,114)+fg_sb(b,o+55,95)+fg_sb(b,o+56,109)+fg_sb(b,o+57,105)+fg_sb(b,o+58,110)+fg_sb(b,o+59,34)+fg_sb(b,o+60,58)+fg_sb(b,o+61,48)+fg_sb(b,o+62,44)+fg_sb(b,o+63,34)+fg_sb(b,o+64,116)+fg_sb(b,o+65,109)+fg_sb(b,o+66,112)+fg_sb(b,o+67,95)+fg_sb(b,o+68,116)+fg_sb(b,o+69,111)+fg_sb(b,o+70,116)+fg_sb(b,o+71,97)+fg_sb(b,o+72,108)+fg_sb(b,o+73,95)+fg_sb(b,o+74,98)+fg_sb(b,o+75,121)+fg_sb(b,o+76,116)+fg_sb(b,o+77,101)+fg_sb(b,o+78,115)+fg_sb(b,o+79,34)+fg_sb(b,o+80,58) in o+81+(u&0);

/// Writes tmp-attribution argument/label literal a4 into buffer.
effect(mmap) fn fg_ta_a4(b:int, o:int) -> int =
  let u = fg_sb(b,o+0,44)+fg_sb(b,o+1,34)+fg_sb(b,o+2,116)+fg_sb(b,o+3,109)+fg_sb(b,o+4,112)+fg_sb(b,o+5,95)+fg_sb(b,o+6,117)+fg_sb(b,o+7,115)+fg_sb(b,o+8,101)+fg_sb(b,o+9,100)+fg_sb(b,o+10,95)+fg_sb(b,o+11,98)+fg_sb(b,o+12,121)+fg_sb(b,o+13,116)+fg_sb(b,o+14,101)+fg_sb(b,o+15,115)+fg_sb(b,o+16,34)+fg_sb(b,o+17,58) in o+18+(u&0);

/// Writes tmp-attribution argument/label literal a5 into buffer.
effect(mmap) fn fg_ta_a5(b:int, o:int) -> int =
  let u = fg_sb(b,o+0,44)+fg_sb(b,o+1,34)+fg_sb(b,o+2,116)+fg_sb(b,o+3,109)+fg_sb(b,o+4,112)+fg_sb(b,o+5,95)+fg_sb(b,o+6,117)+fg_sb(b,o+7,115)+fg_sb(b,o+8,101)+fg_sb(b,o+9,100)+fg_sb(b,o+10,95)+fg_sb(b,o+11,112)+fg_sb(b,o+12,101)+fg_sb(b,o+13,114)+fg_sb(b,o+14,99)+fg_sb(b,o+15,101)+fg_sb(b,o+16,110)+fg_sb(b,o+17,116)+fg_sb(b,o+18,34)+fg_sb(b,o+19,58) in o+20+(u&0);

/// Writes tmp-attribution argument/label literal a6 into buffer.
effect(mmap) fn fg_ta_a6(b:int, o:int) -> int =
  let u = fg_sb(b,o+0,44)+fg_sb(b,o+1,34)+fg_sb(b,o+2,119)+fg_sb(b,o+3,111)+fg_sb(b,o+4,114)+fg_sb(b,o+5,107)+fg_sb(b,o+6,108)+fg_sb(b,o+7,111)+fg_sb(b,o+8,97)+fg_sb(b,o+9,100)+fg_sb(b,o+10,95)+fg_sb(b,o+11,104)+fg_sb(b,o+12,105)+fg_sb(b,o+13,110)+fg_sb(b,o+14,116)+fg_sb(b,o+15,115)+fg_sb(b,o+16,34)+fg_sb(b,o+17,58)+fg_sb(b,o+18,91)+fg_sb(b,o+19,93)+fg_sb(b,o+20,125)+fg_sb(b,o+21,10) in o+22+(u&0);

/// Validates target path for tmp-attribution (fail-closed, NUL-terminated).
effect(mmap, fs_ro) fn fg_ta_check_path(path:int, mem:int) -> int =
  let p0=mem+450000 in let p1=mem+450064 in let p2=mem+450128 in let p3=mem+450192 in let p4=mem+450224 in let p5=mem+450256 in let sc=mem+450320 in
  let _u = fg_put_tpc_attr(p0)+fg_put_ta_state(p1)+fg_put_ta_hist(p2)+
           fg_put_ict_mem(p3)+fg_put_ir_load(p4)+fg_put_ta_tmp_dir(p5) in
  let ok = fg_cstr_eq(path,p0+(_u&0),sc)==1 || fg_cstr_eq(path,p1,sc)==1 || fg_cstr_eq(path,p2,sc)==1 ||
           fg_cstr_eq(path,p3,sc)==1 || fg_cstr_eq(path,p4,sc)==1 || fg_cstr_eq(path,p5,sc)==1 ? 1 : 0 in
  ok == 0 ? (let w = sys_write(1, "TA_CHECK=BLOCKED_ALLOWLIST\n", 27) in 78 + (w & 0)) : (
    let sb = mem + 450448 in let lr = sys_lstat(path, sb) in
    lr == 0 && fg_s_is_lnk(sb) == 1 ? (
      let w = sys_write(1, "TA_CHECK=BLOCKED_SYMLINK\n", 25) in 79 + (w & 0)
    ) : (let w = sys_write(1, "TA_CHECK=SAFE\n", 14) in 0 + (w & 0))
  );

/// Iterate step for tmp-attribution (find memtotal).
effect(mmap) fn fg_ta_find_memtotal_step(acc:int, i:int, cfg:int) -> int =
  acc > 0 ? acc : (
    let nb = buf_u64(cfg, 8) in
    i + 10 >= nb ? 0 : (
      let b = buf_u64(cfg, 0) in
      fg_ub(b,i)==77 && fg_ub(b,i+1)==101 && fg_ub(b,i+2)==109 && fg_ub(b,i+3)==84 &&
      fg_ub(b,i+4)==111 && fg_ub(b,i+5)==116 && fg_ub(b,i+6)==97 && fg_ub(b,i+7)==108 &&
      fg_ub(b,i+8)==58 ? (i + 9) : 0
    )
  );

/// Formats tmp-attribution output field (x100) into buffer.
effect(mmap) fn fg_ta_wr_x100(ob:int, o:int, v:int, sc:int) -> int =
  let ip = v / 100 in let fp = v - ip * 100 in let o1 = fg_wr_dec_f(ob, o, ip, sc) in let _d = fg_sb(ob, o1, 46) in let _f0 = fg_sb(ob, o1 + 1, 48 + fp / 10) in let _f1 = fg_sb(ob, o1 + 2, 48 + (fp - (fp / 10) * 10)) in
  o1 + 3 + ((_d + _f0 + _f1) & 0);

/// Iterate step for tmp-attribution (copy name).
effect(mmap) fn fg_ta_copy_name_step(acc:int, i:int, cfg:int) -> int =
  let done = (acc >> 32) & 1 in
  done == 1 ? acc : (
    let src = buf_u64(cfg, 0) in let dst = buf_u64(cfg, 8) in let maxl = buf_u64(cfg, 16) in let c = i < maxl ? fg_ub(src, i) : 0 in let _w = fg_sb(dst, i, c) in
    c == 0 ? ((1 << 32) | i + (_w & 0)) : ((acc + 1) + (_w & 0))
  );

/// Iterate step for tmp-attribution (sum tmp).
effect(mmap, fs_ro) fn fg_ta_sum_tmp_step(st:int, iter:int, cfg:int) -> int =
  let off = st & 65535 in let nb = buf_u64(cfg, 8) in let sum = st >> 16 in
  off + 20 > nb ? st : (
    let db = buf_u64(cfg, 0) in let reclen = fg_ub(db, off + 16) + fg_ub(db, off + 17) * 256 in
    reclen < 20 || off + reclen > nb ? st : (
      let nm = db + off + 19 in let is_dot = fg_ub(nm, 0) == 46 && (fg_ub(nm, 1) == 0 || (fg_ub(nm, 1) == 46 && fg_ub(nm, 2) == 0)) ? 1 : 0 in
      is_dot == 1 ? ((sum << 16) | (off + reclen)) : (
        let pbuf = buf_u64(cfg, 16) in let sb = buf_u64(cfg, 24) in let ccfg = buf_u64(cfg, 32) in let _h = fg_sb(pbuf,0,47)+fg_sb(pbuf,1,116)+fg_sb(pbuf,2,109)+fg_sb(pbuf,3,112)+fg_sb(pbuf,4,47) in
        let _c = buf_set_u64(ccfg, 0, nm) + buf_set_u64(ccfg, 8, pbuf + 5) + buf_set_u64(ccfg, 16, 240) in let _cp = iterate(fg_ta_copy_name_step, 241, 0, ccfg + ((_h + _c) & 0)) in let lr = sys_lstat(pbuf + (_cp & 0), sb) in
        let add = lr == 0 && fg_s_is_reg(sb) == 1 ? buf_u64(sb, 48) : 0 in
        ((sum + add) << 16) | (off + reclen)
      )
    )
  );

/// Iterate step for tmp-attribution (cnt proc).
effect(mmap) fn fg_ta_cnt_proc_step(st:int, iter:int, cfg:int) -> int =
  let off = st & 65535 in let cnt = st >> 16 in let nb = buf_u64(cfg, 8) in
  off + 20 > nb ? st : (
    let db = buf_u64(cfg, 0) in let reclen = fg_ub(db, off + 16) + fg_ub(db, off + 17) * 256 in
    reclen < 20 || off + reclen > nb ? st : (
      let nm = db + off + 19 in let c0 = fg_ub(nm, 0) in let add = c0 >= 48 && c0 <= 57 ? 1 : 0 in
      ((cnt + add) << 16) | (off + reclen)
    )
  );

/// Executes ta subcommand handler.
effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, time) fn fg_do_ta(mem:int, dry:int) -> int =
  let pmi = mem + 450000 in let pload = mem + 450032 in let ptmp = mem + 450064 in let pproc = mem + 450080 in let plat = mem + 450096 in let pltmp = mem + 450160 in
  let _up = fg_put_ict_mem(pmi) + fg_put_ir_load(pload) + fg_put_ta_tmp_dir(ptmp) +
            fg_put_tr_proc(pproc) + fg_put_tpc_attr(plat) + fg_put_ta_tmp(pltmp) in
  let bmi = mem + 450256 in let bl = mem + 454400 in let db = mem + 454600 in let pbuf = mem + 487400 in let sb = mem + 487700 in
  let cfg = mem + 488000 in let ccfg = mem + 488128 in let ts = mem + 488256 in let ob = mem + 488400 in let sc = mem + 492000 in

  let fm = sys_openat(0 - 100, pmi + (_up & 0), 655360, 0) in let nm = fm >= 0 ? sys_read(fm, bmi, 4095) : 0 in
  let _cl0 = fm >= 0 ? sys_close(fm) : 0 in let _cm = buf_set_u64(cfg, 0, bmi) + buf_set_u64(cfg, 8, nm > 0 ? nm : 0) in let mt_pos = nm > 0 ? iterate(fg_ta_find_memtotal_step, nm, 0, cfg + (_cm & 0)) : 0 in
  let mt_n = mt_pos > 0 ? (iterate(fg_tpc_skip_ws_colon_step, 16, mt_pos, cfg) & 65535) : 0 in
  let mem_kb = mt_n > 0 ? (iterate(fg_tpc_parse_u64_step, 20, mt_n << 44, cfg) & 17592186044415) : 0 in let total_b = mem_kb * 512 in

  let fl = sys_openat(0 - 100, pload, 655360, 0) in let nl = fl >= 0 ? sys_read(fl, bl, 127) : 0 in let _cl1 = fl >= 0 ? sys_close(fl) : 0 in let _cl = buf_set_u64(cfg, 0, bl) + buf_set_u64(cfg, 8, nl > 0 ? nl : 0) in
  let ip = iterate(fg_ir_parse_int_step, 10, 0, cfg + (_cl & 0)) in let ip_end = (ip >> 32) & 65535 in
  let fp = iterate(fg_ir_parse_int_step, 2, (ip_end + 1) << 32, cfg) in let load1_x100 = (ip & 4294967295) * 100 + (fp & 4294967295) in

  let ft = sys_openat(0 - 100, ptmp, 720896, 0) in let nt = ft >= 0 ? sys_getdents64(ft, db, 32768) : 0 in let _cl2 = ft >= 0 ? sys_close(ft) : 0 in
  let _ctd = buf_set_u64(cfg, 0, db) + buf_set_u64(cfg, 8, nt > 0 ? nt : 0) +
             buf_set_u64(cfg, 16, pbuf) + buf_set_u64(cfg, 24, sb) + buf_set_u64(cfg, 32, ccfg) in
  let tsum_st = nt > 0 ? iterate(fg_ta_sum_tmp_step, 1024, 0, cfg + (_ctd & 0)) : 0 in let used_b = tsum_st >> 16 in

  let fp_fd = sys_openat(0 - 100, pproc, 720896, 0) in let np = fp_fd >= 0 ? sys_getdents64(fp_fd, db, 32768) : 0 in
  let _cl3 = fp_fd >= 0 ? sys_close(fp_fd) : 0 in let _cpd = buf_set_u64(cfg, 0, db) + buf_set_u64(cfg, 8, np > 0 ? np : 0) in
  let pcnt_st = np > 0 ? iterate(fg_ta_cnt_proc_step, 1024, 0, cfg + (_cpd & 0)) : 0 in let pcnt = pcnt_st >> 16 in

  let _clk = sys_clock_gettime(0, ts) in let epoch = buf_u64(ts, 0) in let used_x100 = total_b > 0 ? (used_b * 10000 + total_b / 2) / total_b : 0 in

  let o0 = fg_ta_a0(ob, 0) in let o1 = fg_wr_dec_f(ob, o0 + ((_cl0+_cl1+_cl2+_cl3+_clk) & 0), pcnt, sc) in
  let o2 = fg_ta_a1(ob, o1) in let o3 = fg_ta_wr_x100(ob, o2, load1_x100, sc) in let o4 = fg_ta_a2(ob, o3) in let o5 = fg_wr_dec_f(ob, o4, epoch, sc) in
  let o6 = fg_ta_a3(ob, o5) in let o7 = fg_wr_dec_f(ob, o6, total_b, sc) in let o8 = fg_ta_a4(ob, o7) in let o9 = fg_wr_dec_f(ob, o8, used_b, sc) in
  let o10 = fg_ta_a5(ob, o9) in let o11 = fg_ta_wr_x100(ob, o10, used_x100, sc) in let olen = fg_ta_a6(ob, o11) in

  let _wr_file = dry == 1 ? 0 : (
    let wf = sys_openat(0 - 100, pltmp, 131649, 420) in
    wf >= 0 ? (
      let ww = sys_write(wf, ob, olen) in let _wc = sys_close(wf) in
      ww == olen ? sys_rename(pltmp, plat) : (sys_unlinkat(0 - 100, pltmp, 0) | (0 - 1))
    ) : (0 - 1)
  ) in
  let w = sys_write(1, ob + (_wr_file & 0), olen) in
  w == olen && (dry == 1 || _wr_file == 0) ? 0 : 1;

/// Matches NUL-terminated CLI flag for ug.
effect(mmap) fn fg_eq_ug(p:int) -> int =
  fg_cstr_len(p) == 13 && fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==117 && fg_ub(p,3)==115 && fg_ub(p,4)==97 && fg_ub(p,5)==103 && fg_ub(p,6)==101 && fg_ub(p,7)==45 && fg_ub(p,8)==103 && fg_ub(p,9)==114 && fg_ub(p,10)==97 && fg_ub(p,11)==112 && fg_ub(p,12)==104 ? 1 : 0;

/// Matches NUL-terminated CLI flag for ug chk.
effect(mmap) fn fg_eq_ug_chk(p:int) -> int =
  fg_cstr_len(p) == 24 && fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==117 && fg_ub(p,3)==115 && fg_ub(p,4)==97 && fg_ub(p,5)==103 && fg_ub(p,6)==101 && fg_ub(p,7)==45 && fg_ub(p,8)==103 && fg_ub(p,9)==114 && fg_ub(p,10)==97 && fg_ub(p,11)==112 && fg_ub(p,12)==104 && fg_ub(p,13)==45 && fg_ub(p,14)==99 && fg_ub(p,15)==104 && fg_ub(p,16)==101 && fg_ub(p,17)==99 && fg_ub(p,18)==107 && fg_ub(p,19)==45 && fg_ub(p,20)==112 && fg_ub(p,21)==97 && fg_ub(p,22)==116 && fg_ub(p,23)==104 ? 1 : 0;

/// Writes constant string/path (ug state) into buffer.
effect(mmap) fn fg_put_ug_state(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+fg_sb(b,5,108)+fg_sb(b,6,105)+fg_sb(b,7,98)+fg_sb(b,8,47)+fg_sb(b,9,115)+fg_sb(b,10,101)+fg_sb(b,11,114)+fg_sb(b,12,118)+fg_sb(b,13,101)+fg_sb(b,14,114)+fg_sb(b,15,45)+fg_sb(b,16,115)+fg_sb(b,17,116)+fg_sb(b,18,111)+fg_sb(b,19,114)+fg_sb(b,20,97)+fg_sb(b,21,103)+fg_sb(b,22,101)+fg_sb(b,23,45)+fg_sb(b,24,103)+fg_sb(b,25,99)+fg_sb(b,26,47)+fg_sb(b,27,117)+fg_sb(b,28,115)+fg_sb(b,29,97)+fg_sb(b,30,103)+fg_sb(b,31,101)+fg_sb(b,32,45)+fg_sb(b,33,103)+fg_sb(b,34,114)+fg_sb(b,35,97)+fg_sb(b,36,112)+fg_sb(b,37,104)+fg_sb(b,38,46)+fg_sb(b,39,106)+fg_sb(b,40,115)+fg_sb(b,41,111)+fg_sb(b,42,110)+fg_sb(b,43,0) in 43+(u&0);

/// Writes constant string/path (ug log) into buffer.
effect(mmap) fn fg_put_ug_log(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,118)+fg_sb(b,2,97)+fg_sb(b,3,114)+fg_sb(b,4,47)+fg_sb(b,5,108)+fg_sb(b,6,111)+fg_sb(b,7,103)+fg_sb(b,8,47)+fg_sb(b,9,111)+fg_sb(b,10,112)+fg_sb(b,11,115)+fg_sb(b,12,47)+fg_sb(b,13,115)+fg_sb(b,14,101)+fg_sb(b,15,114)+fg_sb(b,16,118)+fg_sb(b,17,101)+fg_sb(b,18,114)+fg_sb(b,19,45)+fg_sb(b,20,115)+fg_sb(b,21,116)+fg_sb(b,22,111)+fg_sb(b,23,114)+fg_sb(b,24,97)+fg_sb(b,25,103)+fg_sb(b,26,101)+fg_sb(b,27,45)+fg_sb(b,28,103)+fg_sb(b,29,99)+fg_sb(b,30,47)+fg_sb(b,31,117)+fg_sb(b,32,115)+fg_sb(b,33,97)+fg_sb(b,34,103)+fg_sb(b,35,101)+fg_sb(b,36,45)+fg_sb(b,37,103)+fg_sb(b,38,114)+fg_sb(b,39,97)+fg_sb(b,40,112)+fg_sb(b,41,104)+fg_sb(b,42,46)+fg_sb(b,43,108)+fg_sb(b,44,111)+fg_sb(b,45,103)+fg_sb(b,46,0) in 46+(u&0);

/// Writes constant string/path (ug proj) into buffer.
effect(mmap) fn fg_put_ug_proj(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,115)+fg_sb(b,2,114)+fg_sb(b,3,118)+fg_sb(b,4,47)+fg_sb(b,5,112)+fg_sb(b,6,114)+fg_sb(b,7,111)+fg_sb(b,8,106)+fg_sb(b,9,101)+fg_sb(b,10,99)+fg_sb(b,11,116)+fg_sb(b,12,115)+fg_sb(b,13,0) in 13+(u&0);

/// Writes constant string/path (ug etc) into buffer.
effect(mmap) fn fg_put_ug_etc(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,101)+fg_sb(b,2,116)+fg_sb(b,3,99)+fg_sb(b,4,47)+fg_sb(b,5,115)+fg_sb(b,6,121)+fg_sb(b,7,115)+fg_sb(b,8,116)+fg_sb(b,9,101)+fg_sb(b,10,109)+fg_sb(b,11,100)+fg_sb(b,12,47)+fg_sb(b,13,115)+fg_sb(b,14,121)+fg_sb(b,15,115)+fg_sb(b,16,116)+fg_sb(b,17,101)+fg_sb(b,18,109)+fg_sb(b,19,0) in 19+(u&0);

/// Writes constant string/path (ug frz) into buffer.
effect(mmap) fn fg_put_ug_frz(b:int) -> int =
  let u = fg_sb(b,0,47)+fg_sb(b,1,115)+fg_sb(b,2,121)+fg_sb(b,3,115)+fg_sb(b,4,47)+fg_sb(b,5,102)+fg_sb(b,6,115)+fg_sb(b,7,47)+fg_sb(b,8,99)+fg_sb(b,9,103)+fg_sb(b,10,114)+fg_sb(b,11,111)+fg_sb(b,12,117)+fg_sb(b,13,112)+fg_sb(b,14,47)+fg_sb(b,15,115)+fg_sb(b,16,101)+fg_sb(b,17,114)+fg_sb(b,18,118)+fg_sb(b,19,101)+fg_sb(b,20,114)+fg_sb(b,21,46)+fg_sb(b,22,115)+fg_sb(b,23,108)+fg_sb(b,24,105)+fg_sb(b,25,99)+fg_sb(b,26,101)+fg_sb(b,27,47)+fg_sb(b,28,115)+fg_sb(b,29,101)+fg_sb(b,30,114)+fg_sb(b,31,118)+fg_sb(b,32,101)+fg_sb(b,33,114)+fg_sb(b,34,45)+fg_sb(b,35,115)+fg_sb(b,36,116)+fg_sb(b,37,111)+fg_sb(b,38,114)+fg_sb(b,39,97)+fg_sb(b,40,103)+fg_sb(b,41,101)+fg_sb(b,42,46)+fg_sb(b,43,115)+fg_sb(b,44,108)+fg_sb(b,45,105)+fg_sb(b,46,99)+fg_sb(b,47,101)+fg_sb(b,48,47)+fg_sb(b,49,115)+fg_sb(b,50,101)+fg_sb(b,51,114)+fg_sb(b,52,118)+fg_sb(b,53,101)+fg_sb(b,54,114)+fg_sb(b,55,45)+fg_sb(b,56,115)+fg_sb(b,57,116)+fg_sb(b,58,111)+fg_sb(b,59,114)+fg_sb(b,60,97)+fg_sb(b,61,103)+fg_sb(b,62,101)+fg_sb(b,63,45)+fg_sb(b,64,103)+fg_sb(b,65,99)+fg_sb(b,66,46)+fg_sb(b,67,115)+fg_sb(b,68,108)+fg_sb(b,69,105)+fg_sb(b,70,99)+fg_sb(b,71,101)+fg_sb(b,72,47)+fg_sb(b,73,99)+fg_sb(b,74,103)+fg_sb(b,75,114)+fg_sb(b,76,111)+fg_sb(b,77,117)+fg_sb(b,78,112)+fg_sb(b,79,46)+fg_sb(b,80,102)+fg_sb(b,81,114)+fg_sb(b,82,101)+fg_sb(b,83,101)+fg_sb(b,84,122)+fg_sb(b,85,101)+fg_sb(b,86,0) in 86+(u&0);

/// Writes usage-gc summary argument/label literal a0 into buffer.
effect(mmap) fn fg_ug_a0(b:int, o:int) -> int =
  let u = fg_sb(b,o+0,123)+fg_sb(b,o+1,34)+fg_sb(b,o+2,115)+fg_sb(b,o+3,99)+fg_sb(b,o+4,104)+fg_sb(b,o+5,101)+fg_sb(b,o+6,109)+fg_sb(b,o+7,97)+fg_sb(b,o+8,34)+fg_sb(b,o+9,58)+fg_sb(b,o+10,49)+fg_sb(b,o+11,44)+fg_sb(b,o+12,34)+fg_sb(b,o+13,103)+fg_sb(b,o+14,101)+fg_sb(b,o+15,110)+fg_sb(b,o+16,101)+fg_sb(b,o+17,114)+fg_sb(b,o+18,97)+fg_sb(b,o+19,116)+fg_sb(b,o+20,101)+fg_sb(b,o+21,100)+fg_sb(b,o+22,95)+fg_sb(b,o+23,101)+fg_sb(b,o+24,112)+fg_sb(b,o+25,111)+fg_sb(b,o+26,99)+fg_sb(b,o+27,104)+fg_sb(b,o+28,34)+fg_sb(b,o+29,58) in o+30+(u&0);

/// Writes usage-gc summary argument/label literal a1 into buffer.
effect(mmap) fn fg_ug_a1(b:int, o:int) -> int =
  let u = fg_sb(b,o+0,44)+fg_sb(b,o+1,34)+fg_sb(b,o+2,112)+fg_sb(b,o+3,114)+fg_sb(b,o+4,111)+fg_sb(b,o+5,106)+fg_sb(b,o+6,101)+fg_sb(b,o+7,99)+fg_sb(b,o+8,116)+fg_sb(b,o+9,95)+fg_sb(b,o+10,114)+fg_sb(b,o+11,111)+fg_sb(b,o+12,111)+fg_sb(b,o+13,116)+fg_sb(b,o+14,34)+fg_sb(b,o+15,58)+fg_sb(b,o+16,34)+fg_sb(b,o+17,47)+fg_sb(b,o+18,115)+fg_sb(b,o+19,114)+fg_sb(b,o+20,118)+fg_sb(b,o+21,47)+fg_sb(b,o+22,112)+fg_sb(b,o+23,114)+fg_sb(b,o+24,111)+fg_sb(b,o+25,106)+fg_sb(b,o+26,101)+fg_sb(b,o+27,99)+fg_sb(b,o+28,116)+fg_sb(b,o+29,115)+fg_sb(b,o+30,34)+fg_sb(b,o+31,44)+fg_sb(b,o+32,34)+fg_sb(b,o+33,110)+fg_sb(b,o+34,111)+fg_sb(b,o+35,100)+fg_sb(b,o+36,101)+fg_sb(b,o+37,95)+fg_sb(b,o+38,99)+fg_sb(b,o+39,111)+fg_sb(b,o+40,117)+fg_sb(b,o+41,110)+fg_sb(b,o+42,116)+fg_sb(b,o+43,34)+fg_sb(b,o+44,58) in o+45+(u&0);

/// Writes usage-gc summary argument/label literal a2 into buffer.
effect(mmap) fn fg_ug_a2(b:int, o:int) -> int =
  let u = fg_sb(b,o+0,44)+fg_sb(b,o+1,34)+fg_sb(b,o+2,115)+fg_sb(b,o+3,121)+fg_sb(b,o+4,115)+fg_sb(b,o+5,116)+fg_sb(b,o+6,101)+fg_sb(b,o+7,109)+fg_sb(b,o+8,100)+fg_sb(b,o+9,95)+fg_sb(b,o+10,117)+fg_sb(b,o+11,110)+fg_sb(b,o+12,105)+fg_sb(b,o+13,116)+fg_sb(b,o+14,95)+fg_sb(b,o+15,102)+fg_sb(b,o+16,105)+fg_sb(b,o+17,108)+fg_sb(b,o+18,101)+fg_sb(b,o+19,115)+fg_sb(b,o+20,34)+fg_sb(b,o+21,58) in o+22+(u&0);

/// Writes usage-gc summary argument/label literal a3 into buffer.
effect(mmap) fn fg_ug_a3(b:int, o:int) -> int =
  let u = fg_sb(b,o+0,44)+fg_sb(b,o+1,34)+fg_sb(b,o+2,103)+fg_sb(b,o+3,99)+fg_sb(b,o+4,95)+fg_sb(b,o+5,115)+fg_sb(b,o+6,108)+fg_sb(b,o+7,105)+fg_sb(b,o+8,99)+fg_sb(b,o+9,101)+fg_sb(b,o+10,95)+fg_sb(b,o+11,102)+fg_sb(b,o+12,114)+fg_sb(b,o+13,101)+fg_sb(b,o+14,101)+fg_sb(b,o+15,122)+fg_sb(b,o+16,101)+fg_sb(b,o+17,114)+fg_sb(b,o+18,34)+fg_sb(b,o+19,58)+fg_sb(b,o+20,34) in o+21+(u&0);

/// Writes usage-gc summary argument/label literal a4 into buffer.
effect(mmap) fn fg_ug_a4(b:int, o:int) -> int =
  let u = fg_sb(b,o+0,34)+fg_sb(b,o+1,44)+fg_sb(b,o+2,34)+fg_sb(b,o+3,109)+fg_sb(b,o+4,111)+fg_sb(b,o+5,100)+fg_sb(b,o+6,101)+fg_sb(b,o+7,34)+fg_sb(b,o+8,58)+fg_sb(b,o+9,34)+fg_sb(b,o+10,122)+fg_sb(b,o+11,101)+fg_sb(b,o+12,114)+fg_sb(b,o+13,111)+fg_sb(b,o+14,45)+fg_sb(b,o+15,108)+fg_sb(b,o+16,105)+fg_sb(b,o+17,98)+fg_sb(b,o+18,99)+fg_sb(b,o+19,34)+fg_sb(b,o+20,44)+fg_sb(b,o+21,34)+fg_sb(b,o+22,110)+fg_sb(b,o+23,111)+fg_sb(b,o+24,116)+fg_sb(b,o+25,101)+fg_sb(b,o+26,115)+fg_sb(b,o+27,34)+fg_sb(b,o+28,58)+fg_sb(b,o+29,91)+fg_sb(b,o+30,34)+fg_sb(b,o+31,114)+fg_sb(b,o+32,101)+fg_sb(b,o+33,97)+fg_sb(b,o+34,100)+fg_sb(b,o+35,45)+fg_sb(b,o+36,111)+fg_sb(b,o+37,110)+fg_sb(b,o+38,108)+fg_sb(b,o+39,121)+fg_sb(b,o+40,32)+fg_sb(b,o+41,112)+fg_sb(b,o+42,117)+fg_sb(b,o+43,114)+fg_sb(b,o+44,101)+fg_sb(b,o+45,45)+fg_sb(b,o+46,103)+fg_sb(b,o+47,115)+fg_sb(b,o+48,32)+fg_sb(b,o+49,112)+fg_sb(b,o+50,114)+fg_sb(b,o+51,101)+fg_sb(b,o+52,102)+fg_sb(b,o+53,108)+fg_sb(b,o+54,105)+fg_sb(b,o+55,103)+fg_sb(b,o+56,104)+fg_sb(b,o+57,116)+fg_sb(b,o+58,59)+fg_sb(b,o+59,32)+fg_sb(b,o+60,117)+fg_sb(b,o+61,115)+fg_sb(b,o+62,97)+fg_sb(b,o+63,103)+fg_sb(b,o+64,101)+fg_sb(b,o+65,45)+fg_sb(b,o+66,103)+fg_sb(b,o+67,114)+fg_sb(b,o+68,97)+fg_sb(b,o+69,112)+fg_sb(b,o+70,104)+fg_sb(b,o+71,46)+fg_sb(b,o+72,106)+fg_sb(b,o+73,115)+fg_sb(b,o+74,111)+fg_sb(b,o+75,110)+fg_sb(b,o+76,32)+fg_sb(b,o+77,112)+fg_sb(b,o+78,114)+fg_sb(b,o+79,111)+fg_sb(b,o+80,116)+fg_sb(b,o+81,101)+fg_sb(b,o+82,99)+fg_sb(b,o+83,116)+fg_sb(b,o+84,101)+fg_sb(b,o+85,100)+fg_sb(b,o+86,95)+fg_sb(b,o+87,112)+fg_sb(b,o+88,114)+fg_sb(b,o+89,101)+fg_sb(b,o+90,102)+fg_sb(b,o+91,105)+fg_sb(b,o+92,120)+fg_sb(b,o+93,101)+fg_sb(b,o+94,115)+fg_sb(b,o+95,32)+fg_sb(b,o+96,112)+fg_sb(b,o+97,114)+fg_sb(b,o+98,101)+fg_sb(b,o+99,115)+fg_sb(b,o+100,101)+fg_sb(b,o+101,114)+fg_sb(b,o+102,118)+fg_sb(b,o+103,101)+fg_sb(b,o+104,100)+fg_sb(b,o+105,32)+fg_sb(b,o+106,105)+fg_sb(b,o+107,110)+fg_sb(b,o+108,116)+fg_sb(b,o+109,97)+fg_sb(b,o+110,99)+fg_sb(b,o+111,116)+fg_sb(b,o+112,34)+fg_sb(b,o+113,93)+fg_sb(b,o+114,125)+fg_sb(b,o+115,10) in o+116+(u&0);

/// Validates target path for usage-gc summary (fail-closed, NUL-terminated).
effect(mmap, fs_ro) fn fg_ug_check_path(path:int, mem:int) -> int =
  let p0=mem+450000 in let p1=mem+450064 in let p2=mem+450128 in let p3=mem+450160 in let p4=mem+450192 in let sc=mem+450320 in
  let _u = fg_put_ug_state(p0)+fg_put_ug_log(p1)+fg_put_ug_proj(p2)+
           fg_put_ug_etc(p3)+fg_put_ug_frz(p4) in
  let ok = fg_cstr_eq(path,p0+(_u&0),sc)==1 || fg_cstr_eq(path,p1,sc)==1 || fg_cstr_eq(path,p2,sc)==1 ||
           fg_cstr_eq(path,p3,sc)==1 || fg_cstr_eq(path,p4,sc)==1 ? 1 : 0 in
  ok == 0 ? (let w = sys_write(1, "UG_CHECK=BLOCKED_ALLOWLIST\n", 27) in 78 + (w & 0)) : (
    let sb = mem + 450448 in let lr = sys_lstat(path, sb) in
    lr == 0 && fg_s_is_lnk(sb) == 1 ? (
      let w = sys_write(1, "UG_CHECK=BLOCKED_SYMLINK\n", 25) in 79 + (w & 0)
    ) : (let w = sys_write(1, "UG_CHECK=SAFE\n", 14) in 0 + (w & 0))
  );

/// Iterate step for usage-gc summary (cnt dir).
effect(mmap) fn fg_ug_cnt_dir_step(st:int, iter:int, cfg:int) -> int =
  let off = st & 65535 in let cnt = st >> 16 in let nb = buf_u64(cfg, 8) in
  off + 20 > nb ? st : (
    let db = buf_u64(cfg, 0) in let reclen = fg_ub(db, off + 16) + fg_ub(db, off + 17) * 256 in
    reclen < 20 || off + reclen > nb ? st : (
      let nm = db + off + 19 in let is_dot = fg_ub(nm, 0) == 46 && (fg_ub(nm, 1) == 0 || (fg_ub(nm, 1) == 46 && fg_ub(nm, 2) == 0)) ? 1 : 0 in let add = is_dot == 1 ? 0 : 1 in
      ((cnt + add) << 16) | (off + reclen)
    )
  );

/// Executes ug subcommand handler.
effect(mmap, fs_ro, openat, read, write, close, getdents64, time) fn fg_do_ug(mem:int, dry:int) -> int =
  let pproj = mem + 450000 in let petc = mem + 450032 in let pfrz = mem + 450064 in let _up = fg_put_ug_proj(pproj) + fg_put_ug_etc(petc) + fg_put_ug_frz(pfrz) in let bfrz = mem + 450200 in let db = mem + 454600 in
  let cfg = mem + 488000 in let ts = mem + 488256 in let ob = mem + 488400 in let sc = mem + 492000 in

  let fp = sys_openat(0 - 100, pproj + (_up & 0), 720896, 0) in let np = fp >= 0 ? sys_getdents64(fp, db, 32768) : 0 in
  let _cl0 = fp >= 0 ? sys_close(fp) : 0 in let _c0 = buf_set_u64(cfg, 0, db) + buf_set_u64(cfg, 8, np > 0 ? np : 0) in let pcnt = np > 0 ? (iterate(fg_ug_cnt_dir_step, 1024, 0, cfg + (_c0 & 0)) >> 16) : 0 in

  let fe = sys_openat(0 - 100, petc, 720896, 0) in let ne = fe >= 0 ? sys_getdents64(fe, db, 32768) : 0 in
  let _cl1 = fe >= 0 ? sys_close(fe) : 0 in let _c1 = buf_set_u64(cfg, 0, db) + buf_set_u64(cfg, 8, ne > 0 ? ne : 0) in let ecnt = ne > 0 ? (iterate(fg_ug_cnt_dir_step, 1024, 0, cfg + (_c1 & 0)) >> 16) : 0 in

  let ff = sys_openat(0 - 100, pfrz, 655360, 0) in let nf = ff >= 0 ? sys_read(ff, bfrz, 15) : 0 in let _cl2 = ff >= 0 ? sys_close(ff) : 0 in let frz_c = nf > 0 ? fg_ub(bfrz, 0) : 0 in

  let _clk = sys_clock_gettime(0, ts) in let epoch = buf_u64(ts, 0) in

  let o0 = fg_ug_a0(ob, 0) in let o1 = fg_wr_dec_f(ob, o0 + ((_cl0+_cl1+_cl2+_clk+dry) & 0), epoch, sc) in
  let o2 = fg_ug_a1(ob, o1) in let o3 = fg_wr_dec_f(ob, o2, pcnt, sc) in let o4 = fg_ug_a2(ob, o3) in let o5 = fg_wr_dec_f(ob, o4, ecnt, sc) in let o6 = fg_ug_a3(ob, o5) in
  let o7 = frz_c == 49 ? (
    let _f = fg_sb(ob,o6,102)+fg_sb(ob,o6+1,114)+fg_sb(ob,o6+2,111)+fg_sb(ob,o6+3,122)+fg_sb(ob,o6+4,101)+fg_sb(ob,o6+5,110) in o6+6+(_f&0)
  ) : (
    frz_c == 48 ? (
      let _r = fg_sb(ob,o6,114)+fg_sb(ob,o6+1,117)+fg_sb(ob,o6+2,110)+fg_sb(ob,o6+3,110)+fg_sb(ob,o6+4,105)+fg_sb(ob,o6+5,110)+fg_sb(ob,o6+6,103) in o6+7+(_r&0)
    ) : (
      let _u = fg_sb(ob,o6,117)+fg_sb(ob,o6+1,110)+fg_sb(ob,o6+2,107)+fg_sb(ob,o6+3,110)+fg_sb(ob,o6+4,111)+fg_sb(ob,o6+5,119)+fg_sb(ob,o6+6,110) in o6+7+(_u&0)
    )
  ) in
  let olen = fg_ug_a4(ob, o7) in let w = sys_write(1, ob, olen) in
  w == olen ? 0 : 1;


// === --usage-guard (read-only fail-closed port of usage_guard.py) ===
/// Matches NUL-terminated CLI flag for ugrd.
effect(mmap) fn fg_eq_ugrd(p:int) -> int =
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==117 && fg_ub(p,3)==115 && fg_ub(p,4)==97 &&
  fg_ub(p,5)==103 && fg_ub(p,6)==101 && fg_ub(p,7)==45 && fg_ub(p,8)==103 && fg_ub(p,9)==117 &&
  fg_ub(p,10)==97 && fg_ub(p,11)==114 && fg_ub(p,12)==100 && fg_ub(p,13)==0 ? 1 : 0;

/// Matches NUL-terminated CLI flag for ugrd chk.
effect(mmap) fn fg_eq_ugrd_chk(p:int) -> int =
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==117 && fg_ub(p,3)==115 && fg_ub(p,4)==97 &&
  fg_ub(p,5)==103 && fg_ub(p,6)==101 && fg_ub(p,7)==45 && fg_ub(p,8)==103 && fg_ub(p,9)==117 &&
  fg_ub(p,10)==97 && fg_ub(p,11)==114 && fg_ub(p,12)==100 && fg_ub(p,13)==45 &&
  fg_ub(p,14)==99 && fg_ub(p,15)==104 && fg_ub(p,16)==101 && fg_ub(p,17)==99 && fg_ub(p,18)==107 &&
  fg_ub(p,19)==45 && fg_ub(p,20)==112 && fg_ub(p,21)==97 && fg_ub(p,22)==116 && fg_ub(p,23)==104 &&
  fg_ub(p,24)==0 ? 1 : 0;

/// Matches NUL-terminated CLI flag for ugrd path.
effect(mmap) fn fg_eq_ugrd_path(p:int) -> int =
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==112 && fg_ub(p,3)==97 &&
  fg_ub(p,4)==116 && fg_ub(p,5)==104 && fg_ub(p,6)==0 ? 1 : 0;

/// Matches NUL-terminated CLI flag for ugrd rh.
effect(mmap) fn fg_eq_ugrd_rh(p:int) -> int =
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==114 && fg_ub(p,3)==101 && fg_ub(p,4)==99 &&
  fg_ub(p,5)==101 && fg_ub(p,6)==110 && fg_ub(p,7)==116 && fg_ub(p,8)==45 && fg_ub(p,9)==104 &&
  fg_ub(p,10)==111 && fg_ub(p,11)==117 && fg_ub(p,12)==114 && fg_ub(p,13)==115 && fg_ub(p,14)==0 ? 1 : 0;

/// Matches NUL-terminated CLI flag for ugrd ma.
effect(mmap) fn fg_eq_ugrd_ma(p:int) -> int =
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==109 && fg_ub(p,3)==97 && fg_ub(p,4)==120 &&
  fg_ub(p,5)==45 && fg_ub(p,6)==103 && fg_ub(p,7)==114 && fg_ub(p,8)==97 && fg_ub(p,9)==112 &&
  fg_ub(p,10)==104 && fg_ub(p,11)==45 && fg_ub(p,12)==97 && fg_ub(p,13)==103 && fg_ub(p,14)==101 &&
  fg_ub(p,15)==45 && fg_ub(p,16)==109 && fg_ub(p,17)==105 && fg_ub(p,18)==110 && fg_ub(p,19)==117 &&
  fg_ub(p,20)==116 && fg_ub(p,21)==101 && fg_ub(p,22)==115 && fg_ub(p,23)==0 ? 1 : 0;

// cfg: [0]=dst [8]=src [16]=len
/// Iterate step for usage-guard (cp).
effect(mmap) fn fg_ugrd_cp_step(st:int, i:int, cfg:int) -> int =
  i >= buf_u64(cfg, 16) ? st : (
    let _w = fg_sb(buf_u64(cfg, 0), st, fg_ub(buf_u64(cfg, 8), i)) in
    st + 1 + (_w & 0)
  );

/// Performs usage-guard operation (cp).
effect(mmap) fn fg_ugrd_cp(dst:int, off:int, src:int, nbytes:int, cfg:int) -> int =
  let _c = buf_set_u64(cfg, 0, dst) + buf_set_u64(cfg, 8, src) + buf_set_u64(cfg, 16, nbytes) in
  iterate(fg_ugrd_cp_step, nbytes, off, cfg + (_c & 0));

/// Iterate step for usage-guard (cstr).
effect(mmap) fn fg_ugrd_cstr_step(st:int, i:int, p:int) -> int = st >= 0 ? st : (fg_ub(p, i) == 0 ? i : st);

/// Performs usage-guard operation (cstr len).
effect(mmap) fn fg_ugrd_cstr_len(p:int) -> int =
  let r = iterate(fg_ugrd_cstr_step, 4096, 0 - 1, p) in
  r < 0 ? 4096 : r;

// cfg: [0]=ptr [8]=done
/// Iterate step for usage-guard (u64).
effect(mmap) fn fg_ugrd_u64_step(acc:int, i:int, cfg:int) -> int =
  buf_u64(cfg, 8) == 1 ? acc : (
    let c = fg_ub(buf_u64(cfg, 0), i) in
    c >= 48 && c <= 57 ? acc * 10 + (c - 48) : (
      let _d = buf_set_u64(cfg, 8, 1) in
      acc + (_d & 0)
    )
  );

/// Parses u64 for usage-guard.
effect(mmap) fn fg_ugrd_parse_u64(p:int, off:int, cfg:int) -> int =
  let _c = buf_set_u64(cfg, 0, p + off) + buf_set_u64(cfg, 8, 0) in
  iterate(fg_ugrd_u64_step, 24, 0, cfg + (_c & 0));

// Normalize path: collapse '//' and strip trailing '/' (except root)
// cfg: [0]=src [8]=dst [16]=slen [24]=prev_sl
/// Iterate step for usage-guard (nc).
effect(mmap) fn fg_ugrd_nc_step(di:int, si:int, cfg:int) -> int =
  si >= buf_u64(cfg, 16) || di >= 4090 ? di : (
    let c = fg_ub(buf_u64(cfg, 0), si) in
    c == 47 && buf_u64(cfg, 24) == 1 ? di : (
      let _w = fg_sb(buf_u64(cfg, 8), di, c) in let _p = buf_set_u64(cfg, 24, c == 47 ? 1 : 0) in
      di + 1 + ((_w + _p) & 0)
    )
  );

/// Performs usage-guard operation (is alias).
effect(mmap) fn fg_ugrd_is_alias(p:int, n:int) -> int =
  n >= 16 &&
  fg_ub(p,0)==47 && fg_ub(p,1)==97 && fg_ub(p,2)==48 && fg_ub(p,3)==47 &&
  fg_ub(p,4)==117 && fg_ub(p,5)==115 && fg_ub(p,6)==114 && fg_ub(p,7)==47 &&
  fg_ub(p,8)==112 && fg_ub(p,9)==114 && fg_ub(p,10)==111 && fg_ub(p,11)==106 &&
  fg_ub(p,12)==101 && fg_ub(p,13)==99 && fg_ub(p,14)==116 && fg_ub(p,15)==115 &&
  (n == 16 || fg_ub(p,16)==47) ? 1 : 0;

/// Performs usage-guard operation (norm).
effect(mmap) fn fg_ugrd_norm(src:int, slen:int, tmp:int, dst:int, cfg:int) -> int =
  let _c = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 8, tmp) +
           buf_set_u64(cfg, 16, slen) + buf_set_u64(cfg, 24, 0) in
  let di = iterate(fg_ugrd_nc_step, slen, 0, cfg + (_c & 0)) in let n = di > 1 && fg_ub(tmp, di - 1) == 47 ? di - 1 : di in let _z0 = fg_sb(tmp, n, 0) in
  fg_ugrd_is_alias(tmp, n) == 1 ? (
    let o1 = (let _sp = fg_sb(dst,0+0,47)+fg_sb(dst,0+1,115)+fg_sb(dst,0+2,114)+fg_sb(dst,0+3,118)+fg_sb(dst,0+4,47)+fg_sb(dst,0+5,112)+fg_sb(dst,0+6,114)+fg_sb(dst,0+7,111)+fg_sb(dst,0+8,106)+fg_sb(dst,0+9,101)+fg_sb(dst,0+10,99)+fg_sb(dst,0+11,116)+fg_sb(dst,0+12,115) in 0+13+(_sp&0)) in
    let o2 = n > 16 ? fg_ugrd_cp(dst, o1, tmp + 16, n - 16, cfg) : o1 in let _z = fg_sb(dst, o2, 0) in
    o2 + ((_z0 + _z) & 0)
  ) : (
    let o2 = fg_ugrd_cp(dst, 0, tmp, n, cfg) in let _z = fg_sb(dst, o2, 0) in
    o2 + ((_z0 + _z) & 0)
  );

// cfg: [0]=a [8]=b [16]=n
/// Iterate step for usage-guard (meq).
effect(mmap) fn fg_ugrd_meq_step(ok:int, i:int, cfg:int) -> int =
  ok == 0 || i >= buf_u64(cfg, 16) ? ok : (
    fg_ub(buf_u64(cfg, 0), i) == fg_ub(buf_u64(cfg, 8), i) ? 1 : 0
  );

/// Performs usage-guard operation (mem eq).
effect(mmap) fn fg_ugrd_mem_eq(a:int, b:int, n:int, cfg:int) -> int =
  let _c = buf_set_u64(cfg, 0, a) + buf_set_u64(cfg, 8, b) + buf_set_u64(cfg, 16, n) in
  iterate(fg_ugrd_meq_step, n, 1, cfg + (_c & 0));

/// Performs usage-guard operation (prefix match).
effect(mmap) fn fg_ugrd_prefix_match(p:int, plen:int, q:int, qlen:int, cfg:int) -> int =
  plen == 0 ? 0 : (
    qlen == plen ? fg_ugrd_mem_eq(p, q, plen, cfg) : (
      let base = plen > 1 && fg_ub(p, plen - 1) == 47 ? plen - 1 : plen in
      qlen > base && fg_ub(q, base) == 47 && fg_ugrd_mem_eq(p, q, base, cfg) == 1 ? 1 : 0
    )
  );

// cfg: [0]=buf [8]=n
/// Iterate step for usage-guard (ws).
effect(mmap) fn fg_ugrd_ws_step(pos:int, i:int, cfg:int) -> int =
  pos >= buf_u64(cfg, 8) ? pos : (
    let c = fg_ub(buf_u64(cfg, 0), pos) in
    c == 32 || c == 9 || c == 10 || c == 13 ? pos + 1 : pos
  );

/// Performs usage-guard operation (skip ws).
effect(mmap) fn fg_ugrd_skip_ws(buf:int, start:int, n:int, cfg:int) -> int =
  let _c = buf_set_u64(cfg, 0, buf) + buf_set_u64(cfg, 8, n) in
  iterate(fg_ugrd_ws_step, 128, start, cfg + (_c & 0));

// Find substring pat[0..plen] inside buf[start..n]
// cfg: [0]=buf [8]=n [16]=pat [24]=plen [32]=start [40]=subcfg
/// Iterate step for usage-guard (fsub).
effect(mmap) fn fg_ugrd_fsub_step(found:int, i:int, cfg:int) -> int =
  found >= 0 ? found : (
    let pos = buf_u64(cfg, 32) + i in let n = buf_u64(cfg, 8) in let plen = buf_u64(cfg, 24) in
    pos + plen > n ? found : (
      let b = buf_u64(cfg, 0) in let pat = buf_u64(cfg, 16) in
      fg_ub(b, pos) == fg_ub(pat, 0) && fg_ugrd_mem_eq(b + pos, pat, plen, buf_u64(cfg, 40)) == 1 ? pos : found
    )
  );

/// Finds sub in usage-guard input buffer.
effect(mmap) fn fg_ugrd_find_sub(buf:int, n:int, pat:int, plen:int, start:int, cfg:int) -> int =
  let _c = buf_set_u64(cfg, 0, buf) + buf_set_u64(cfg, 8, n) +
           buf_set_u64(cfg, 16, pat) + buf_set_u64(cfg, 24, plen) +
           buf_set_u64(cfg, 32, start) + buf_set_u64(cfg, 40, cfg + 64) in
  iterate(fg_ugrd_fsub_step, n - start, 0 - 1, cfg + (_c & 0));

// Match brace starting at buf[pos] == '{'
// cfg: [0]=buf [8]=n [16]=depth [24]=instr [32]=esc [40]=pos [48]=done
/// Iterate step for usage-guard (mb).
effect(mmap) fn fg_ugrd_mb_step(ans:int, i:int, cfg:int) -> int =
  buf_u64(cfg, 48) == 1 ? ans : (
    let pos = buf_u64(cfg, 40) in let n = buf_u64(cfg, 8) in
    pos >= n ? (let _d = buf_set_u64(cfg, 48, 1) in n + (_d & 0)) : (
      let c = fg_ub(buf_u64(cfg, 0), pos) in let _np = buf_set_u64(cfg, 40, pos + 1) in
      buf_u64(cfg, 24) == 1 ? (
        buf_u64(cfg, 32) == 1 ? (let _e = buf_set_u64(cfg, 32, 0) in ans + ((_np + _e) & 0)) : (
          c == 92 ? (let _e = buf_set_u64(cfg, 32, 1) in ans + ((_np + _e) & 0)) : (
            c == 34 ? (let _s = buf_set_u64(cfg, 24, 0) in ans + ((_np + _s) & 0)) :
              ans + (_np & 0)
          )
        )
      ) : (
        c == 34 ? (let _s = buf_set_u64(cfg, 24, 1) in ans + ((_np + _s) & 0)) : (
          c == 123 ? (let _dp = buf_set_u64(cfg, 16, buf_u64(cfg, 16) + 1) in ans + ((_np + _dp) & 0)) : (
            c == 125 ? (
              let dp = buf_u64(cfg, 16) in
              dp <= 1 ? (let _d = buf_set_u64(cfg, 48, 1) in pos + ((_np + _d) & 0)) : (
                let _dp = buf_set_u64(cfg, 16, dp - 1) in ans + ((_np + _dp) & 0)
              )
            ) : ans + (_np & 0)
          )
        )
      )
    )
  );

/// Performs usage-guard operation (match brace).
effect(mmap) fn fg_ugrd_match_brace(buf:int, n:int, start:int, cfg:int) -> int =
  let _c = buf_set_u64(cfg, 0, buf) + buf_set_u64(cfg, 8, n) +
           buf_set_u64(cfg, 16, 0) + buf_set_u64(cfg, 24, 0) +
           buf_set_u64(cfg, 32, 0) + buf_set_u64(cfg, 40, start) +
           buf_set_u64(cfg, 48, 0) in
  iterate(fg_ugrd_mb_step, n - start + 2, n, cfg + (_c & 0));

// Read JSON string starting at opening '"' + 1
// cfg: [0]=buf [8]=obj_e [16]=out [24]=pos [32]=oi [40]=done
/// Iterate step for usage-guard (rs).
effect(mmap) fn fg_ugrd_rs_step(ans:int, i:int, cfg:int) -> int =
  buf_u64(cfg, 40) == 1 ? ans : (
    let pos = buf_u64(cfg, 24) in let obj_e = buf_u64(cfg, 8) in
    pos >= obj_e ? (let _d = buf_set_u64(cfg, 40, 1) in pos + (_d & 0)) : (
      let buf = buf_u64(cfg, 0) in let out = buf_u64(cfg, 16) in let oi = buf_u64(cfg, 32) in let c = fg_ub(buf, pos) in
      c == 34 ? (
        let _z = fg_sb(out, oi, 0) in let _d = buf_set_u64(cfg, 40, 1) in
        pos + 1 + ((_z + _d) & 0)
      ) : (
        c == 92 && pos + 1 < obj_e ? (
          let _w = fg_sb(out, oi, fg_ub(buf, pos + 1)) in let _u = buf_set_u64(cfg, 24, pos + 2) + buf_set_u64(cfg, 32, oi + 1) in
          ans + ((_w + _u) & 0)
        ) : (
          let _w = oi < 4090 ? fg_sb(out, oi, c) : 0 in let _u = buf_set_u64(cfg, 24, pos + 1) + buf_set_u64(cfg, 32, oi < 4090 ? oi + 1 : oi) in
          ans + ((_w + _u) & 0)
        )
      )
    )
  );

/// Performs usage-guard operation (read str).
effect(mmap) fn fg_ugrd_read_str(buf:int, obj_e:int, start:int, out:int, cfg:int) -> int =
  let _c = buf_set_u64(cfg, 0, buf) + buf_set_u64(cfg, 8, obj_e) +
           buf_set_u64(cfg, 16, out) + buf_set_u64(cfg, 24, start) +
           buf_set_u64(cfg, 32, 0) + buf_set_u64(cfg, 40, 0) in
  iterate(fg_ugrd_rs_step, 4096, start, cfg + (_c & 0));

// Unified depth-1 object key scanner
// mode=0: find exact key norm_p -> returns '{' offset (>=0) or -1
// mode=1: scan protected_prefixes -> returns 1 if any normalized key matches norm_p, else 0
// cfg: [0]=buf [8]=obj_e [16]=pos [24]=depth [32]=instr [40]=esc
//      [48]=norm_p [56]=norm_l [64]=tmp1 [72]=tmp2 [80]=mode [88]=done [96]=subcfg

// Copy numeric token [0-9.eE+-] from buf[v..ne] into dst (max 31 bytes)
// cfg: [0]=buf [8]=v [16]=ne [24]=dst [32]=done
/// Iterate step for usage-guard (hss).
effect(mmap) fn fg_ugrd_hss_step(len:int, i:int, cfg:int) -> int =
  buf_u64(cfg, 32) == 1 ? len : (
    let pos = buf_u64(cfg, 8) + i in
    pos >= buf_u64(cfg, 16) ? (let _d = buf_set_u64(cfg, 32, 1) in len + (_d & 0)) : (
      let c = fg_ub(buf_u64(cfg, 0), pos) in
      ((c >= 48 && c <= 57) || c == 46 || c == 45 || c == 43 || c == 101 || c == 69) ? (
        let _w = fg_sb(buf_u64(cfg, 24), len, c) in
        len + 1 + (_w & 0)
      ) : (let _d = buf_set_u64(cfg, 32, 1) in len + (_d & 0))
    )
  );

/// Performs usage-guard operation (node hss).
effect(mmap) fn fg_ugrd_node_hss(buf:int, ns:int, ne:int, pat:int, plen:int, scfg:int, dst:int) -> int =
  let p = fg_ugrd_find_sub(buf, ne, pat, plen, ns, scfg) in
  p < 0 ? 0 : (
    let v = fg_ugrd_skip_ws(buf, p + plen, ne, scfg) in
    let _c = buf_set_u64(scfg, 0, buf) + buf_set_u64(scfg, 8, v) +
             buf_set_u64(scfg, 16, ne) + buf_set_u64(scfg, 24, dst) +
             buf_set_u64(scfg, 32, 0) in
    iterate(fg_ugrd_hss_step, 31, 0, scfg + (_c & 0))
  );

// Copy compact JSON array [...] starting at buf[pos]=='[' into dst[doff..]
// cfg: [0]=buf [8]=obj_e [16]=dst [24]=max_end [32]=pos [40]=depth [48]=instr [56]=esc [64]=done
/// Iterate step for usage-guard (arr).
effect(mmap) fn fg_ugrd_arr_step(off:int, i:int, cfg:int) -> int =
  buf_u64(cfg, 64) == 1 ? off : (
    let pos = buf_u64(cfg, 32) in let obj_e = buf_u64(cfg, 8) in let max_end = buf_u64(cfg, 24) in
    pos >= obj_e || off >= max_end ? (let _d = buf_set_u64(cfg, 64, 1) in off + (_d & 0)) : (
      let buf = buf_u64(cfg, 0) in let dst = buf_u64(cfg, 16) in let c = fg_ub(buf, pos) in let _np = buf_set_u64(cfg, 32, pos + 1) in
      buf_u64(cfg, 48) == 1 ? (
        let _w = fg_sb(dst, off, c) in
        buf_u64(cfg, 56) == 1 ? (let _e = buf_set_u64(cfg, 56, 0) in off + 1 + ((_np + _w + _e) & 0)) : (
          c == 92 ? (let _e = buf_set_u64(cfg, 56, 1) in off + 1 + ((_np + _w + _e) & 0)) : (
            c == 34 ? (let _s = buf_set_u64(cfg, 48, 0) in off + 1 + ((_np + _w + _s) & 0)) : off + 1 + ((_np + _w) & 0)
          )
        )
      ) : (
        c == 32 || c == 9 || c == 10 || c == 13 ? off + (_np & 0) : (
          let _w = fg_sb(dst, off, c) in
          c == 34 ? (let _s = buf_set_u64(cfg, 48, 1) in off + 1 + ((_np + _w + _s) & 0)) : (
            c == 91 ? (let _u = buf_set_u64(cfg, 40, buf_u64(cfg, 40) + 1) in off + 1 + ((_np + _w + _u) & 0)) : (
              c == 93 ? (
                let dp = buf_u64(cfg, 40) in
                dp <= 1 ? (let _d = buf_set_u64(cfg, 64, 1) in off + 1 + ((_np + _w + _d) & 0)) : (
                  let _u = buf_set_u64(cfg, 40, dp - 1) in off + 1 + ((_np + _w + _u) & 0)
                )
              ) : off + 1 + ((_np + _w) & 0)
            )
          )
        )
      )
    )
  );

/// Performs usage-guard operation (append mp).
effect(mmap) fn fg_ugrd_append_mp(mp_buf:int, mp_len:int, mp_cnt:int, q:int, ql:int, buf:int, aw:int, obj_e:int, scfg:int) -> int =
  mp_len + ql + 64 >= 65500 ? mp_len : (
    let o0 = mp_cnt > 0 ? (let _c0 = fg_sb(mp_buf, mp_len, 44) in mp_len + 1 + (_c0 & 0)) : mp_len in
    let o1 = (let _q1 = fg_sb(mp_buf,o0+0,123)+fg_sb(mp_buf,o0+1,34)+fg_sb(mp_buf,o0+2,112)+fg_sb(mp_buf,o0+3,114)+fg_sb(mp_buf,o0+4,101)+fg_sb(mp_buf,o0+5,102)+fg_sb(mp_buf,o0+6,105)+fg_sb(mp_buf,o0+7,120)+fg_sb(mp_buf,o0+8,34)+fg_sb(mp_buf,o0+9,58)+fg_sb(mp_buf,o0+10,34) in o0+11+(_q1&0)) in
    let o2 = fg_ugrd_cp(mp_buf, o1, q, ql, scfg) in
    let o3 = (let _q2 = fg_sb(mp_buf,o2+0,34)+fg_sb(mp_buf,o2+1,44)+fg_sb(mp_buf,o2+2,34)+fg_sb(mp_buf,o2+3,114)+fg_sb(mp_buf,o2+4,101)+fg_sb(mp_buf,o2+5,97)+fg_sb(mp_buf,o2+6,115)+fg_sb(mp_buf,o2+7,111)+fg_sb(mp_buf,o2+8,110)+fg_sb(mp_buf,o2+9,115)+fg_sb(mp_buf,o2+10,34)+fg_sb(mp_buf,o2+11,58) in o2+12+(_q2&0)) in
    let vb = fg_ugrd_skip_ws(buf, aw + 1, obj_e, scfg) in
    let o4 = vb < obj_e && fg_ub(buf, vb) == 91 ? (
      let _c = buf_set_u64(scfg, 0, buf) + buf_set_u64(scfg, 8, obj_e) +
               buf_set_u64(scfg, 16, mp_buf) + buf_set_u64(scfg, 24, 65500) +
               buf_set_u64(scfg, 32, vb) + buf_set_u64(scfg, 40, 0) +
               buf_set_u64(scfg, 48, 0) + buf_set_u64(scfg, 56, 0) +
               buf_set_u64(scfg, 64, 0) in
      iterate(fg_ugrd_arr_step, 4096, o3, scfg + (_c & 0))
    ) : (let _e0 = fg_sb(mp_buf, o3, 91) + fg_sb(mp_buf, o3 + 1, 93) in o3 + 2 + (_e0 & 0)) in
    let _cl = fg_sb(mp_buf, o4, 125) in
    o4 + 1 + (_cl & 0)
  );

/// Iterate step for usage-guard (obj).
effect(mmap) fn fg_ugrd_obj_step(ans:int, i:int, cfg:int) -> int =
  buf_u64(cfg, 88) == 1 ? ans : (
    let pos = buf_u64(cfg, 16) in let obj_e = buf_u64(cfg, 8) in
    pos >= obj_e ? (let _d = buf_set_u64(cfg, 88, 1) in ans + (_d & 0)) : (
      let buf = buf_u64(cfg, 0) in let c = fg_ub(buf, pos) in
      buf_u64(cfg, 32) == 1 ? (
        let _np = buf_set_u64(cfg, 16, pos + 1) in
        buf_u64(cfg, 40) == 1 ? (let _e = buf_set_u64(cfg, 40, 0) in ans + ((_np + _e) & 0)) : (
          c == 92 ? (let _e = buf_set_u64(cfg, 40, 1) in ans + ((_np + _e) & 0)) : (
            c == 34 ? (let _s = buf_set_u64(cfg, 32, 0) in ans + ((_np + _s) & 0)) : ans + (_np & 0)
          )
        )
      ) : (
        c == 123 ? (
          let _u = buf_set_u64(cfg, 16, pos + 1) + buf_set_u64(cfg, 24, buf_u64(cfg, 24) + 1) in
          ans + (_u & 0)
        ) : (
          c == 125 ? (
            let dp = buf_u64(cfg, 24) in
            dp <= 1 ? (let _d = buf_set_u64(cfg, 88, 1) in ans + (_d & 0)) : (
              let _u = buf_set_u64(cfg, 16, pos + 1) + buf_set_u64(cfg, 24, dp - 1) in
              ans + (_u & 0)
            )
          ) : (
            c == 34 && buf_u64(cfg, 24) == 1 ? (
              let scfg = buf_u64(cfg, 96) in let tmp1 = buf_u64(cfg, 64) in let end_q = fg_ugrd_read_str(buf, obj_e, pos + 1, tmp1, scfg) in let aw = fg_ugrd_skip_ws(buf, end_q, obj_e, scfg) in
              aw < obj_e && fg_ub(buf, aw) == 58 ? (
                let raw_l = fg_ugrd_cstr_len(tmp1) in let norm_p = buf_u64(cfg, 48) in let norm_l = buf_u64(cfg, 56) in let _np = buf_set_u64(cfg, 16, aw + 1) in
                buf_u64(cfg, 80) == 0 ? (
                  raw_l == norm_l && fg_ugrd_mem_eq(tmp1, norm_p, norm_l, scfg) == 1 ? (
                    let vb = fg_ugrd_skip_ws(buf, aw + 1, obj_e, scfg) in let _d = buf_set_u64(cfg, 88, 1) in
                    (vb < obj_e && fg_ub(buf, vb) == 123 ? vb : 0 - 1) + ((_np + _d) & 0)
                  ) : ans + (_np & 0)
                ) : (
                  let tmp2 = buf_u64(cfg, 72) in let ql = fg_ugrd_norm(tmp1, raw_l, tmp2, tmp2 + 4200, scfg) in
                  fg_ugrd_prefix_match(norm_p, norm_l, tmp2 + 4200, ql, scfg) == 1 ? (
                    let mpc = buf_u64(cfg, 120) in let mpl = buf_u64(cfg, 112) in let nml = mpc < 16 ? fg_ugrd_append_mp(buf_u64(cfg, 104), mpl, mpc, tmp2 + 4200, ql, buf, aw, obj_e, scfg) : mpl in
                    let _u = mpc < 16 ? buf_set_u64(cfg, 112, nml) + buf_set_u64(cfg, 120, mpc + 1) : 0 in
                    1 + ((_np + _u) & 0)
                  ) : ans + (_np & 0)
                )
              ) : (let _np = buf_set_u64(cfg, 16, end_q) in ans + (_np & 0))
            ) : (
              c == 34 ? (
                let _u = buf_set_u64(cfg, 16, pos + 1) + buf_set_u64(cfg, 32, 1) in
                ans + (_u & 0)
              ) : (let _np = buf_set_u64(cfg, 16, pos + 1) in ans + (_np & 0))
            )
          )
        )
      )
    )
  );

// Read file in chunks up to cap-1 bytes
// cfg: [0]=fd [8]=buf [16]=cap [24]=done
/// Iterate step for usage-guard (rd).
effect(mmap, read) fn fg_ugrd_rd_step(off:int, i:int, cfg:int) -> int =
  buf_u64(cfg, 24) == 1 || off >= buf_u64(cfg, 16) - 1 ? off : (
    let r = sys_read(buf_u64(cfg, 0), buf_u64(cfg, 8) + off, buf_u64(cfg, 16) - 1 - off) in
    r <= 0 ? (let _d = buf_set_u64(cfg, 24, 1) in off + (_d & 0)) : off + r
  );

/// Performs usage-guard operation (read all).
effect(mmap, read) fn fg_ugrd_read_all(fd:int, buf:int, cap:int, cfg:int) -> int =
  let _c = buf_set_u64(cfg, 0, fd) + buf_set_u64(cfg, 8, buf) +
           buf_set_u64(cfg, 16, cap) + buf_set_u64(cfg, 24, 0) in
  iterate(fg_ugrd_rd_step, 128, 0, cfg + (_c & 0));

/// Performs usage-guard operation (node bool).
effect(mmap) fn fg_ugrd_node_bool(buf:int, ns:int, ne:int, pat:int, plen:int, cfg:int) -> int =
  let p = fg_ugrd_find_sub(buf, ne, pat, plen, ns, cfg) in
  p < 0 ? 0 : (
    let v = fg_ugrd_skip_ws(buf, p + plen, ne, cfg) in
    v + 4 <= ne && fg_ub(buf,v)==116 && fg_ub(buf,v+1)==114 && fg_ub(buf,v+2)==117 && fg_ub(buf,v+3)==101 ? 1 : 0
  );

/// Performs usage-guard operation (node epoch).
effect(mmap) fn fg_ugrd_node_epoch(buf:int, ns:int, ne:int, pat:int, plen:int, cfg:int) -> int =
  let p = fg_ugrd_find_sub(buf, ne, pat, plen, ns, cfg) in
  p < 0 ? 0 : (
    let v = fg_ugrd_skip_ws(buf, p + plen, ne, cfg) in
    fg_ugrd_parse_u64(buf, v, cfg)
  );

// cfg: [0]=path_ptr [8]=recent_sec [16]=max_age_sec [24]=want_json [32]=argc [40]=idx [48]=subcfg
/// Iterate step parsing CLI flags for usage-guard.
effect(mmap) fn fg_ugrd_arg_step(dummy:int, k:int, cfg:int) -> int =
  let i = buf_u64(cfg, 40) in let argc = buf_u64(cfg, 32) in
  i >= argc ? dummy : (
    let a = cli_argv_ptr(i) in
    fg_eq_ugrd_path(a) == 1 && i + 1 < argc ? (
      let _w = buf_set_u64(cfg, 0, cli_argv_ptr(i + 1)) + buf_set_u64(cfg, 40, i + 2) in
      dummy + (_w & 0)
    ) : (
      fg_eq_ugrd_rh(a) == 1 && i + 1 < argc ? (
        let h = fg_ugrd_parse_u64(cli_argv_ptr(i + 1), 0, buf_u64(cfg, 48)) in let _w = buf_set_u64(cfg, 8, h * 3600) + buf_set_u64(cfg, 40, i + 2) in
        dummy + (_w & 0)
      ) : (
        fg_eq_ugrd_ma(a) == 1 && i + 1 < argc ? (
          let m = fg_ugrd_parse_u64(cli_argv_ptr(i + 1), 0, buf_u64(cfg, 48)) in let s = m * 60 in let _w = buf_set_u64(cfg, 16, s < 60 ? 60 : s) + buf_set_u64(cfg, 40, i + 2) in
          dummy + (_w & 0)
        ) : (
          fg_eq_ta_json(a) == 1 ? (
            let _w = buf_set_u64(cfg, 24, 1) + buf_set_u64(cfg, 40, i + 1) in
            dummy + (_w & 0)
          ) : (
            let _w = buf_set_u64(cfg, 40, i + 1) in
            dummy + (_w & 0)
          )
        )
      )
    )
  );

/// Writes usage-guard path/constant (hdr) into buffer.
effect(mmap) fn fg_ugrd_put_hdr(ob:int, st_code:int, g_avail:int, hot:int, scfg:int) -> int =
  let o0 = (let _q0 = fg_sb(ob,0+0,123)+fg_sb(ob,0+1,34)+fg_sb(ob,0+2,103)+fg_sb(ob,0+3,114)+fg_sb(ob,0+4,97)+fg_sb(ob,0+5,112)+fg_sb(ob,0+6,104)+fg_sb(ob,0+7,95)+fg_sb(ob,0+8,97)+fg_sb(ob,0+9,118)+fg_sb(ob,0+10,97)+fg_sb(ob,0+11,105)+fg_sb(ob,0+12,108)+fg_sb(ob,0+13,97)+fg_sb(ob,0+14,98)+fg_sb(ob,0+15,108)+fg_sb(ob,0+16,101)+fg_sb(ob,0+17,34)+fg_sb(ob,0+18,58) in 0+19+(_q0&0)) in
  let o1 = g_avail == 1 ? (let _t0 = fg_sb(ob,o0+0,116)+fg_sb(ob,o0+1,114)+fg_sb(ob,o0+2,117)+fg_sb(ob,o0+3,101) in o0+4+(_t0&0)) : (let _f0 = fg_sb(ob,o0+0,102)+fg_sb(ob,o0+1,97)+fg_sb(ob,o0+2,108)+fg_sb(ob,o0+3,115)+fg_sb(ob,o0+4,101) in o0+5+(_f0&0)) in
  let o2 = (let _q2 = fg_sb(ob,o1+0,44)+fg_sb(ob,o1+1,34)+fg_sb(ob,o1+2,103)+fg_sb(ob,o1+3,114)+fg_sb(ob,o1+4,97)+fg_sb(ob,o1+5,112)+fg_sb(ob,o1+6,104)+fg_sb(ob,o1+7,95)+fg_sb(ob,o1+8,115)+fg_sb(ob,o1+9,116)+fg_sb(ob,o1+10,97)+fg_sb(ob,o1+11,116)+fg_sb(ob,o1+12,117)+fg_sb(ob,o1+13,115)+fg_sb(ob,o1+14,34)+fg_sb(ob,o1+15,58)+fg_sb(ob,o1+16,34) in o1+17+(_q2&0)) in
  let o3 = st_code == 0 ? (let _s0 = fg_sb(ob,o2+0,111)+fg_sb(ob,o2+1,107) in o2+2+(_s0&0)) : (
    st_code == 2 ? (let _s1 = fg_sb(ob,o2+0,115)+fg_sb(ob,o2+1,116)+fg_sb(ob,o2+2,97)+fg_sb(ob,o2+3,108)+fg_sb(ob,o2+4,101)+fg_sb(ob,o2+5,45)+fg_sb(ob,o2+6,103)+fg_sb(ob,o2+7,114)+fg_sb(ob,o2+8,97)+fg_sb(ob,o2+9,112)+fg_sb(ob,o2+10,104) in o2+11+(_s1&0)) : (let _s2 = fg_sb(ob,o2+0,109)+fg_sb(ob,o2+1,105)+fg_sb(ob,o2+2,115)+fg_sb(ob,o2+3,115)+fg_sb(ob,o2+4,105)+fg_sb(ob,o2+5,110)+fg_sb(ob,o2+6,103)+fg_sb(ob,o2+7,45)+fg_sb(ob,o2+8,111)+fg_sb(ob,o2+9,114)+fg_sb(ob,o2+10,45)+fg_sb(ob,o2+11,105)+fg_sb(ob,o2+12,110)+fg_sb(ob,o2+13,118)+fg_sb(ob,o2+14,97)+fg_sb(ob,o2+15,108)+fg_sb(ob,o2+16,105)+fg_sb(ob,o2+17,100)+fg_sb(ob,o2+18,45)+fg_sb(ob,o2+19,103)+fg_sb(ob,o2+20,114)+fg_sb(ob,o2+21,97)+fg_sb(ob,o2+22,112)+fg_sb(ob,o2+23,104) in o2+24+(_s2&0))
  ) in
  let o4 = (let _q4 = fg_sb(ob,o3+0,34)+fg_sb(ob,o3+1,44)+fg_sb(ob,o3+2,34)+fg_sb(ob,o3+3,104)+fg_sb(ob,o3+4,111)+fg_sb(ob,o3+5,116)+fg_sb(ob,o3+6,34)+fg_sb(ob,o3+7,58) in o3+8+(_q4&0)) in
  hot == 1 ? (let _t1 = fg_sb(ob,o4+0,116)+fg_sb(ob,o4+1,114)+fg_sb(ob,o4+2,117)+fg_sb(ob,o4+3,101) in o4+4+(_t1&0)) : (let _f1 = fg_sb(ob,o4+0,102)+fg_sb(ob,o4+1,97)+fg_sb(ob,o4+2,108)+fg_sb(ob,o4+3,115)+fg_sb(ob,o4+4,101) in o4+5+(_f1&0));

/// Writes usage-guard path/constant (mid) into buffer.
effect(mmap) fn fg_ugrd_put_mid(ob:int, o5:int, last_seen:int, norm_p:int, norm_l:int, res:int) -> int =
  let scfg = buf_u64(res, 48) in let protect = buf_u64(res, 32) in let hss_l = buf_u64(res, 112) in
  let o5a = (let _qh = fg_sb(ob,o5+0,44)+fg_sb(ob,o5+1,34)+fg_sb(ob,o5+2,104)+fg_sb(ob,o5+3,111)+fg_sb(ob,o5+4,117)+fg_sb(ob,o5+5,114)+fg_sb(ob,o5+6,115)+fg_sb(ob,o5+7,95)+fg_sb(ob,o5+8,115)+fg_sb(ob,o5+9,105)+fg_sb(ob,o5+10,110)+fg_sb(ob,o5+11,99)+fg_sb(ob,o5+12,101)+fg_sb(ob,o5+13,95)+fg_sb(ob,o5+14,115)+fg_sb(ob,o5+15,101)+fg_sb(ob,o5+16,101)+fg_sb(ob,o5+17,110)+fg_sb(ob,o5+18,34)+fg_sb(ob,o5+19,58) in o5+20+(_qh&0)) in
  let o5b = hss_l > 0 ? fg_ugrd_cp(ob, o5a, buf_u64(res, 128), hss_l, scfg) : (let _nu = fg_sb(ob,o5a+0,110)+fg_sb(ob,o5a+1,117)+fg_sb(ob,o5a+2,108)+fg_sb(ob,o5a+3,108) in o5a+4+(_nu&0)) in
  let o6 = (let _q6 = fg_sb(ob,o5b+0,44)+fg_sb(ob,o5b+1,34)+fg_sb(ob,o5b+2,108)+fg_sb(ob,o5b+3,97)+fg_sb(ob,o5b+4,115)+fg_sb(ob,o5b+5,116)+fg_sb(ob,o5b+6,95)+fg_sb(ob,o5b+7,115)+fg_sb(ob,o5b+8,101)+fg_sb(ob,o5b+9,101)+fg_sb(ob,o5b+10,110)+fg_sb(ob,o5b+11,95)+fg_sb(ob,o5b+12,101)+fg_sb(ob,o5b+13,112)+fg_sb(ob,o5b+14,111)+fg_sb(ob,o5b+15,99)+fg_sb(ob,o5b+16,104)+fg_sb(ob,o5b+17,34)+fg_sb(ob,o5b+18,58) in o5b+19+(_q6&0)) in
  let o7 = fg_wr_dec_f(ob, o6, last_seen, buf_u64(res, 56)) in let mp_l = buf_u64(res, 120) in
  let o7b = mp_l > 0 ? (
    let m0 = (let _qm = fg_sb(ob,o7+0,44)+fg_sb(ob,o7+1,34)+fg_sb(ob,o7+2,109)+fg_sb(ob,o7+3,97)+fg_sb(ob,o7+4,116)+fg_sb(ob,o7+5,99)+fg_sb(ob,o7+6,104)+fg_sb(ob,o7+7,105)+fg_sb(ob,o7+8,110)+fg_sb(ob,o7+9,103)+fg_sb(ob,o7+10,95)+fg_sb(ob,o7+11,112)+fg_sb(ob,o7+12,114)+fg_sb(ob,o7+13,101)+fg_sb(ob,o7+14,102)+fg_sb(ob,o7+15,105)+fg_sb(ob,o7+16,120)+fg_sb(ob,o7+17,101)+fg_sb(ob,o7+18,115)+fg_sb(ob,o7+19,34)+fg_sb(ob,o7+20,58)+fg_sb(ob,o7+21,91) in o7+22+(_qm&0)) in
    let m1 = fg_ugrd_cp(ob, m0, buf_u64(res, 136), mp_l, scfg) in
    (let _mc = fg_sb(ob, m1, 93) in m1 + 1 + (_mc & 0))
  ) : o7 in
  let o8 = (let _q8 = fg_sb(ob,o7b+0,44)+fg_sb(ob,o7b+1,34)+fg_sb(ob,o7b+2,112)+fg_sb(ob,o7b+3,97)+fg_sb(ob,o7b+4,116)+fg_sb(ob,o7b+5,104)+fg_sb(ob,o7b+6,34)+fg_sb(ob,o7b+7,58)+fg_sb(ob,o7b+8,34) in o7b+9+(_q8&0)) in
  let o9 = fg_ugrd_cp(ob, o8, norm_p, norm_l, scfg) in
  let o10 = (let _q10 = fg_sb(ob,o9+0,34)+fg_sb(ob,o9+1,44)+fg_sb(ob,o9+2,34)+fg_sb(ob,o9+3,112)+fg_sb(ob,o9+4,114)+fg_sb(ob,o9+5,111)+fg_sb(ob,o9+6,116)+fg_sb(ob,o9+7,101)+fg_sb(ob,o9+8,99)+fg_sb(ob,o9+9,116)+fg_sb(ob,o9+10,34)+fg_sb(ob,o9+11,58) in o9+12+(_q10&0)) in
  let o11 = protect == 1 ? (let _t2 = fg_sb(ob,o10+0,116)+fg_sb(ob,o10+1,114)+fg_sb(ob,o10+2,117)+fg_sb(ob,o10+3,101) in o10+4+(_t2&0)) : (let _f2 = fg_sb(ob,o10+0,102)+fg_sb(ob,o10+1,97)+fg_sb(ob,o10+2,108)+fg_sb(ob,o10+3,115)+fg_sb(ob,o10+4,101) in o10+5+(_f2&0)) in
  (let _q12 = fg_sb(ob,o11+0,44)+fg_sb(ob,o11+1,34)+fg_sb(ob,o11+2,114)+fg_sb(ob,o11+3,101)+fg_sb(ob,o11+4,97)+fg_sb(ob,o11+5,115)+fg_sb(ob,o11+6,111)+fg_sb(ob,o11+7,110)+fg_sb(ob,o11+8,115)+fg_sb(ob,o11+9,34)+fg_sb(ob,o11+10,58)+fg_sb(ob,o11+11,91) in o11+12+(_q12&0));

/// Writes usage-guard path/constant (reasons) into buffer.
effect(mmap) fn fg_ugrd_put_reasons(ob:int, o12:int, res:int) -> int =
  let scfg = buf_u64(res, 48) in let dep = buf_u64(res, 24) in let warm = buf_u64(res, 16) in let hot = buf_u64(res, 8) in let rec_seen = buf_u64(res, 40) in
  let o13 = dep == 1 ? (let _q13 = fg_sb(ob,o12+0,34)+fg_sb(ob,o12+1,117)+fg_sb(ob,o12+2,115)+fg_sb(ob,o12+3,97)+fg_sb(ob,o12+4,103)+fg_sb(ob,o12+5,101)+fg_sb(ob,o12+6,45)+fg_sb(ob,o12+7,103)+fg_sb(ob,o12+8,114)+fg_sb(ob,o12+9,97)+fg_sb(ob,o12+10,112)+fg_sb(ob,o12+11,104)+fg_sb(ob,o12+12,45)+fg_sb(ob,o12+13,100)+fg_sb(ob,o12+14,101)+fg_sb(ob,o12+15,112)+fg_sb(ob,o12+16,101)+fg_sb(ob,o12+17,110)+fg_sb(ob,o12+18,100)+fg_sb(ob,o12+19,101)+fg_sb(ob,o12+20,110)+fg_sb(ob,o12+21,116)+fg_sb(ob,o12+22,45)+fg_sb(ob,o12+23,112)+fg_sb(ob,o12+24,97)+fg_sb(ob,o12+25,116)+fg_sb(ob,o12+26,104)+fg_sb(ob,o12+27,34) in o12+28+(_q13&0)) : o12 in
  let n13 = dep in
  let o14 = warm == 1 ? (
    let t = n13 > 0 ? (let _c1 = fg_sb(ob,o13+0,44) in o13+1+(_c1&0)) : o13 in
    (let _q14 = fg_sb(ob,t+0,34)+fg_sb(ob,t+1,117)+fg_sb(ob,t+2,115)+fg_sb(ob,t+3,97)+fg_sb(ob,t+4,103)+fg_sb(ob,t+5,101)+fg_sb(ob,t+6,45)+fg_sb(ob,t+7,103)+fg_sb(ob,t+8,114)+fg_sb(ob,t+9,97)+fg_sb(ob,t+10,112)+fg_sb(ob,t+11,104)+fg_sb(ob,t+12,45)+fg_sb(ob,t+13,102)+fg_sb(ob,t+14,117)+fg_sb(ob,t+15,116)+fg_sb(ob,t+16,117)+fg_sb(ob,t+17,114)+fg_sb(ob,t+18,101)+fg_sb(ob,t+19,45)+fg_sb(ob,t+20,115)+fg_sb(ob,t+21,121)+fg_sb(ob,t+22,115)+fg_sb(ob,t+23,116)+fg_sb(ob,t+24,101)+fg_sb(ob,t+25,109)+fg_sb(ob,t+26,100)+fg_sb(ob,t+27,34) in t+28+(_q14&0))
  ) : o13 in
  let n14 = n13 + warm in
  let o15 = hot == 1 ? (
    let t = n14 > 0 ? (let _c2 = fg_sb(ob,o14+0,44) in o14+1+(_c2&0)) : o14 in
    (let _q15 = fg_sb(ob,t+0,34)+fg_sb(ob,t+1,117)+fg_sb(ob,t+2,115)+fg_sb(ob,t+3,97)+fg_sb(ob,t+4,103)+fg_sb(ob,t+5,101)+fg_sb(ob,t+6,45)+fg_sb(ob,t+7,103)+fg_sb(ob,t+8,114)+fg_sb(ob,t+9,97)+fg_sb(ob,t+10,112)+fg_sb(ob,t+11,104)+fg_sb(ob,t+12,45)+fg_sb(ob,t+13,104)+fg_sb(ob,t+14,111)+fg_sb(ob,t+15,116)+fg_sb(ob,t+16,34) in t+17+(_q15&0))
  ) : o14 in
  let n15 = n14 + hot in
  let o16 = rec_seen == 1 ? (
    let t = n15 > 0 ? (let _c3 = fg_sb(ob,o15+0,44) in o15+1+(_c3&0)) : o15 in
    (let _q16 = fg_sb(ob,t+0,34)+fg_sb(ob,t+1,117)+fg_sb(ob,t+2,115)+fg_sb(ob,t+3,97)+fg_sb(ob,t+4,103)+fg_sb(ob,t+5,101)+fg_sb(ob,t+6,45)+fg_sb(ob,t+7,103)+fg_sb(ob,t+8,114)+fg_sb(ob,t+9,97)+fg_sb(ob,t+10,112)+fg_sb(ob,t+11,104)+fg_sb(ob,t+12,45)+fg_sb(ob,t+13,114)+fg_sb(ob,t+14,101)+fg_sb(ob,t+15,99)+fg_sb(ob,t+16,101)+fg_sb(ob,t+17,110)+fg_sb(ob,t+18,116)+fg_sb(ob,t+19,108)+fg_sb(ob,t+20,121)+fg_sb(ob,t+21,45)+fg_sb(ob,t+22,115)+fg_sb(ob,t+23,101)+fg_sb(ob,t+24,101)+fg_sb(ob,t+25,110)+fg_sb(ob,t+26,34) in t+27+(_q16&0))
  ) : o15 in
  let o17 = (let _q17 = fg_sb(ob,o16+0,93)+fg_sb(ob,o16+1,44)+fg_sb(ob,o16+2,34)+fg_sb(ob,o16+3,119)+fg_sb(ob,o16+4,97)+fg_sb(ob,o16+5,114)+fg_sb(ob,o16+6,109)+fg_sb(ob,o16+7,34)+fg_sb(ob,o16+8,58) in o16+9+(_q17&0)) in
  let o18 = warm == 1 ? (let _t3 = fg_sb(ob,o17+0,116)+fg_sb(ob,o17+1,114)+fg_sb(ob,o17+2,117)+fg_sb(ob,o17+3,101) in o17+4+(_t3&0)) : (let _f3 = fg_sb(ob,o17+0,102)+fg_sb(ob,o17+1,97)+fg_sb(ob,o17+2,108)+fg_sb(ob,o17+3,115)+fg_sb(ob,o17+4,101) in o17+5+(_f3&0)) in
  let o19 = fg_sb(ob, o18, 125) + fg_sb(ob, o18 + 1, 10) in
  o18 + 2 + (o19 & 0);

/// Initializes usage-guard state/constants (pats).
effect(mmap) fn fg_ugrd_init_pats(patb:int) -> int =
  let p0 = (let _pg = fg_sb(patb,0,34)+fg_sb(patb,1,103)+fg_sb(patb,2,101)+fg_sb(patb,3,110)+fg_sb(patb,4,101)+fg_sb(patb,5,114)+fg_sb(patb,6,97)+fg_sb(patb,7,116)+fg_sb(patb,8,101)+fg_sb(patb,9,100)+fg_sb(patb,10,95)+fg_sb(patb,11,101)+fg_sb(patb,12,112)+fg_sb(patb,13,111)+fg_sb(patb,14,99)+fg_sb(patb,15,104)+fg_sb(patb,16,34)+fg_sb(patb,17,58) in patb+(_pg&0)) in
  let p1 = (let _pn = fg_sb(patb + 64,0,34)+fg_sb(patb + 64,1,110)+fg_sb(patb + 64,2,111)+fg_sb(patb + 64,3,100)+fg_sb(patb + 64,4,101)+fg_sb(patb + 64,5,115)+fg_sb(patb + 64,6,34)+fg_sb(patb + 64,7,58) in patb + 64+(_pn&0)) in
  let p2 = (let _ph = fg_sb(patb + 128,0,34)+fg_sb(patb + 128,1,104)+fg_sb(patb + 128,2,111)+fg_sb(patb + 128,3,116)+fg_sb(patb + 128,4,34)+fg_sb(patb + 128,5,58) in patb + 128+(_ph&0)) in
  let p3 = (let _pw = fg_sb(patb + 160,0,34)+fg_sb(patb + 160,1,119)+fg_sb(patb + 160,2,97)+fg_sb(patb + 160,3,114)+fg_sb(patb + 160,4,109)+fg_sb(patb + 160,5,34)+fg_sb(patb + 160,6,58) in patb + 160+(_pw&0)) in
  let p4 = (let _pl = fg_sb(patb + 192,0,34)+fg_sb(patb + 192,1,108)+fg_sb(patb + 192,2,97)+fg_sb(patb + 192,3,115)+fg_sb(patb + 192,4,116)+fg_sb(patb + 192,5,95)+fg_sb(patb + 192,6,115)+fg_sb(patb + 192,7,101)+fg_sb(patb + 192,8,101)+fg_sb(patb + 192,9,110)+fg_sb(patb + 192,10,95)+fg_sb(patb + 192,11,101)+fg_sb(patb + 192,12,112)+fg_sb(patb + 192,13,111)+fg_sb(patb + 192,14,99)+fg_sb(patb + 192,15,104)+fg_sb(patb + 192,16,34)+fg_sb(patb + 192,17,58) in patb + 192+(_pl&0)) in
  let p5 = (let _pp = fg_sb(patb + 256,0,34)+fg_sb(patb + 256,1,112)+fg_sb(patb + 256,2,114)+fg_sb(patb + 256,3,111)+fg_sb(patb + 256,4,116)+fg_sb(patb + 256,5,101)+fg_sb(patb + 256,6,99)+fg_sb(patb + 256,7,116)+fg_sb(patb + 256,8,101)+fg_sb(patb + 256,9,100)+fg_sb(patb + 256,10,95)+fg_sb(patb + 256,11,112)+fg_sb(patb + 256,12,114)+fg_sb(patb + 256,13,101)+fg_sb(patb + 256,14,102)+fg_sb(patb + 256,15,105)+fg_sb(patb + 256,16,120)+fg_sb(patb + 256,17,101)+fg_sb(patb + 256,18,115)+fg_sb(patb + 256,19,34)+fg_sb(patb + 256,20,58) in patb + 256+(_pp&0)) in
  let p6 = (let _phs = fg_sb(patb + 320,0,34)+fg_sb(patb + 320,1,104)+fg_sb(patb + 320,2,111)+fg_sb(patb + 320,3,117)+fg_sb(patb + 320,4,114)+fg_sb(patb + 320,5,115)+fg_sb(patb + 320,6,95)+fg_sb(patb + 320,7,115)+fg_sb(patb + 320,8,105)+fg_sb(patb + 320,9,110)+fg_sb(patb + 320,10,99)+fg_sb(patb + 320,11,101)+fg_sb(patb + 320,12,95)+fg_sb(patb + 320,13,115)+fg_sb(patb + 320,14,101)+fg_sb(patb + 320,15,101)+fg_sb(patb + 320,16,110)+fg_sb(patb + 320,17,34)+fg_sb(patb + 320,18,58) in patb + 320+(_phs&0)) in
  (p0 + p1 + p2 + p3 + p4 + p5 + p6) & 0;

/// Performs usage-guard operation (eval node).
effect(mmap) fn fg_ugrd_eval_node(gbuf:int, gn:int, ocfg:int, res:int) -> int =
  let patb = buf_u64(res, 64) in let scfg = buf_u64(res, 48) in let now = buf_u64(res, 72) in let recent_sec = buf_u64(res, 80) in
  let nodes_k = fg_ugrd_find_sub(gbuf, gn, patb + 64, 8, 0, scfg) in let nodes_s = nodes_k >= 0 ? fg_ugrd_skip_ws(gbuf, nodes_k + 8, gn, scfg) : 0 - 1 in
  let nodes_e = nodes_s >= 0 && fg_ub(gbuf, nodes_s) == 123 ? fg_ugrd_match_brace(gbuf, gn, nodes_s, scfg) : 0 - 1 in
  let _oc0 = buf_set_u64(ocfg, 0, gbuf) + buf_set_u64(ocfg, 8, nodes_e) +
             buf_set_u64(ocfg, 16, nodes_s + 1) + buf_set_u64(ocfg, 24, 1) +
             buf_set_u64(ocfg, 32, 0) + buf_set_u64(ocfg, 40, 0) +
             buf_set_u64(ocfg, 80, 0) + buf_set_u64(ocfg, 88, 0) +
             buf_set_u64(ocfg, 96, scfg) in
  let ns = (nodes_s >= 0 && nodes_e > nodes_s) ? iterate(fg_ugrd_obj_step, nodes_e - nodes_s, 0 - 1, ocfg + (_oc0 & 0)) : 0 - 1 in let ne = ns >= 0 ? fg_ugrd_match_brace(gbuf, nodes_e, ns, scfg) : 0 - 1 in
  let hot = (ns >= 0 && ne > ns) ? fg_ugrd_node_bool(gbuf, ns, ne, patb + 128, 6, scfg) : 0 in let warm = (ns >= 0 && ne > ns) ? fg_ugrd_node_bool(gbuf, ns, ne, patb + 160, 7, scfg) : 0 in
  let ls = (ns >= 0 && ne > ns) ? fg_ugrd_node_epoch(gbuf, ns, ne, patb + 192, 18, scfg) : 0 in let rs = (ls > 0 && now - ls <= recent_sec) ? 1 : 0 in
  let hss_l = (ns >= 0 && ne > ns) ? fg_ugrd_node_hss(gbuf, ns, ne, patb + 320, 19, scfg, buf_u64(res, 128)) : 0 in
  let _w = buf_set_u64(res, 8, hot) + buf_set_u64(res, 16, warm) +
           buf_set_u64(res, 40, rs) + buf_set_u64(res, 88, ls) +
           buf_set_u64(res, 112, hss_l) in
  _w & 0;

/// Performs usage-guard operation (eval prot).
effect(mmap) fn fg_ugrd_eval_prot(gbuf:int, gn:int, ocfg:int, res:int) -> int =
  let patb = buf_u64(res, 64) in let scfg = buf_u64(res, 48) in let prot_k = fg_ugrd_find_sub(gbuf, gn, patb + 256, 21, 0, scfg) in let prot_s = prot_k >= 0 ? fg_ugrd_skip_ws(gbuf, prot_k + 21, gn, scfg) : 0 - 1 in
  let prot_e = prot_s >= 0 && fg_ub(gbuf, prot_s) == 123 ? fg_ugrd_match_brace(gbuf, gn, prot_s, scfg) : 0 - 1 in
  let _oc1 = buf_set_u64(ocfg, 0, gbuf) + buf_set_u64(ocfg, 8, prot_e) +
             buf_set_u64(ocfg, 16, prot_s + 1) + buf_set_u64(ocfg, 24, 1) +
             buf_set_u64(ocfg, 32, 0) + buf_set_u64(ocfg, 40, 0) +
             buf_set_u64(ocfg, 80, 1) + buf_set_u64(ocfg, 88, 0) +
             buf_set_u64(ocfg, 96, scfg) + buf_set_u64(ocfg, 104, buf_u64(res, 136)) +
             buf_set_u64(ocfg, 112, 0) + buf_set_u64(ocfg, 120, 0) in
  let dep = (prot_s >= 0 && prot_e > prot_s) ? iterate(fg_ugrd_obj_step, prot_e - prot_s, 0, ocfg + (_oc1 & 0)) : 0 in let _w = buf_set_u64(res, 24, dep) + buf_set_u64(res, 120, buf_u64(ocfg, 112)) in
  dep + (_w & 0);

/// Emits usage-guard output (emit).
effect(mmap, write) fn fg_ugrd_emit(ob:int, res:int, norm_p:int, norm_l:int) -> int =
  let g_avail = buf_u64(res, 0) in let hot = buf_u64(res, 8) in let warm = buf_u64(res, 16) in let dep = buf_u64(res, 24) in
  let rs = buf_u64(res, 40) in let protect = (hot == 1 || warm == 1 || rs == 1 || dep == 1) ? 1 : 0 in
  let _wp = buf_set_u64(res, 32, protect) in let rc = protect == 1 ? 10 : (g_avail == 0 ? 75 : 0) in let want_json = buf_u64(res, 96) in
  want_json == 0 ? (
    let _w = protect == 1 ? sys_write(1, "PROTECT\n", 8) : (g_avail == 0 ? sys_write(1, "UNKNOWN\n", 8) : sys_write(1, "CLEAR\n", 6)) in
    rc + ((_w + _wp) & 0)
  ) : (
    let o5 = fg_ugrd_put_hdr(ob, buf_u64(res, 104), g_avail, hot, buf_u64(res, 48) + (_wp & 0)) in
    let o12 = fg_ugrd_put_mid(ob, o5, buf_u64(res, 88), norm_p, norm_l, res) in let olen = fg_ugrd_put_reasons(ob, o12, res) in let _w = sys_write(1, ob, olen) in
    rc + (_w & 0)
  );

/// Writes usage-guard path/constant (gpath) into buffer.
effect(mmap) fn fg_ugrd_put_gpath(buf:int) -> int =
  let _w = fg_sb(buf, 0, 47) + fg_sb(buf, 1, 118) + fg_sb(buf, 2, 97) + fg_sb(buf, 3, 114) + fg_sb(buf, 4, 47) + fg_sb(buf, 5, 108) + fg_sb(buf, 6, 105) + fg_sb(buf, 7, 98) + fg_sb(buf, 8, 47) + fg_sb(buf, 9, 115) + fg_sb(buf, 10, 101) + fg_sb(buf, 11, 114) + fg_sb(buf, 12, 118) + fg_sb(buf, 13, 101) + fg_sb(buf, 14, 114) + fg_sb(buf, 15, 45) + fg_sb(buf, 16, 115) + fg_sb(buf, 17, 116) + fg_sb(buf, 18, 111) + fg_sb(buf, 19, 114) + fg_sb(buf, 20, 97) + fg_sb(buf, 21, 103) + fg_sb(buf, 22, 101) + fg_sb(buf, 23, 45) + fg_sb(buf, 24, 103) + fg_sb(buf, 25, 99) + fg_sb(buf, 26, 47) + fg_sb(buf, 27, 117) + fg_sb(buf, 28, 115) + fg_sb(buf, 29, 97) + fg_sb(buf, 30, 103) + fg_sb(buf, 31, 101) + fg_sb(buf, 32, 45) + fg_sb(buf, 33, 103) + fg_sb(buf, 34, 114) + fg_sb(buf, 35, 97) + fg_sb(buf, 36, 112) + fg_sb(buf, 37, 104) + fg_sb(buf, 38, 46) + fg_sb(buf, 39, 106) + fg_sb(buf, 40, 115) + fg_sb(buf, 41, 111) + fg_sb(buf, 42, 110) + fg_sb(buf, 43, 0) in
  buf + (_w & 0);

/// Performs usage-guard operation (run).
effect(mmap, fs_ro, openat, read, write, close, time) fn fg_ugrd_run(mem:int, raw_p:int, recent_sec:int, max_age_sec:int) -> int =
  let scfg = mem + 320512 in let ocfg = mem + 321024 in let patb = mem + 321536 in let res = mem + 322048 in let cfg = mem + 320000 in let norm_p = mem + 340480 in
  let norm_l = fg_ugrd_norm(raw_p, fg_ugrd_cstr_len(raw_p), mem + 328192, norm_p, scfg) in let gbuf = sys_mmap_rw(4194304) in let _gp = fg_ugrd_put_gpath(mem + 323776) in let fd = sys_openat(0 - 100, _gp, 131072, 0) in
  let gn = fd < 0 ? 0 : fg_ugrd_read_all(fd, gbuf, 4194304, scfg) in let _cl = fd < 0 ? 0 : sys_close(fd) in
  let _z = fg_sb(gbuf, gn, 0) in let _ts = mem + 323904 in let _clk = sys_clock_gettime(0, _ts) in let now = buf_u64(_ts, 0) + (_clk & 0) in
  let st_code = (fd < 0 || gn <= 2 || fg_ub(gbuf, fg_ugrd_skip_ws(gbuf, 0, gn, scfg)) != 123) ? 1 : (
    let ge = fg_ugrd_node_epoch(gbuf, 0, gn, patb, 18, scfg) in
    (ge <= 0 || now - ge > max_age_sec) ? 2 : 0
  ) in
  let g_avail = st_code == 0 ? 1 + ((_cl + _z) & 0) : 0 in
  let _r0 = buf_set_u64(res, 0, g_avail) + buf_set_u64(res, 8, 0) +
            buf_set_u64(res, 16, 0) + buf_set_u64(res, 24, 0) +
            buf_set_u64(res, 32, 0) + buf_set_u64(res, 40, 0) +
            buf_set_u64(res, 48, scfg) + buf_set_u64(res, 56, mem + 324000) +
            buf_set_u64(res, 64, patb) + buf_set_u64(res, 72, now) +
            buf_set_u64(res, 80, recent_sec) + buf_set_u64(res, 88, 0) +
            buf_set_u64(res, 96, buf_u64(cfg, 24)) + buf_set_u64(res, 104, st_code) +
            buf_set_u64(res, 112, 0) + buf_set_u64(res, 120, 0) +
            buf_set_u64(res, 128, mem + 324256) + buf_set_u64(res, 136, mem + 410112) in
  let _o0 = buf_set_u64(ocfg, 48, norm_p) + buf_set_u64(ocfg, 56, norm_l) +
            buf_set_u64(ocfg, 64, mem + 328192) + buf_set_u64(ocfg, 72, mem + 332288) in
  let _en = g_avail == 1 ? fg_ugrd_eval_node(gbuf, gn, ocfg + ((_r0 + _o0) & 0), res) : (_r0 + _o0) & 0 in let _ep = g_avail == 1 ? fg_ugrd_eval_prot(gbuf, gn, ocfg + (_en & 0), res) : 0 in
  fg_ugrd_emit(mem + 344576, res + (_ep & 0), norm_p, norm_l);

/// Executes ugrd subcommand handler.
effect(mmap, fs_ro, openat, read, write, close, time) fn fg_do_ugrd(argc:int, mem:int) -> int =
  let cfg = mem + 320000 in let scfg = mem + 320512 in let patb = mem + 321536 in let _ip = fg_ugrd_init_pats(patb) in
  let _c0 = buf_set_u64(cfg, 0, 0) + buf_set_u64(cfg, 8, 86400) +
            buf_set_u64(cfg, 16, 900) + buf_set_u64(cfg, 24, 0) +
            buf_set_u64(cfg, 32, argc) + buf_set_u64(cfg, 40, 2) +
            buf_set_u64(cfg, 48, scfg) in
  let _pa = iterate(fg_ugrd_arg_step, 16, 0, cfg + ((_c0 + _ip) & 0)) in let raw_p = buf_u64(cfg, 0) in
  raw_p == 0 || fg_ub(raw_p, 0) == 0 ? (
    let _w = sys_write(2, "ERROR: --usage-guard requires --path\n", 37) in
    2 + ((_w + _pa) & 0)
  ) : fg_ugrd_run(mem, raw_p, buf_u64(cfg, 8), buf_u64(cfg, 16));

/// Runs default or fsgc workflow.
effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, time, fork, execve, wait4, exit_group) fn fg_run_default_or_fsgc(argc:int, mem:int) -> int =
  let is_ugc = argc >= 3 ? fg_eq_ug_chk(cli_argv_ptr(1)) : 0 in
  is_ugc == 1 ? sys_exit(fg_ug_check_path(cli_argv_ptr(2), mem)) : (
  let is_ug = argc >= 2 ? fg_eq_ug(cli_argv_ptr(1)) : 0 in
  is_ug == 1 ? sys_exit(fg_do_ug(mem, argc >= 3 && (fg_eq_ict_dry(cli_argv_ptr(2)) == 1 || fg_eq_ta_json(cli_argv_ptr(2)) == 1) ? 1 : 0)) : (
  let is_tac = argc >= 3 ? fg_eq_ta_chk(cli_argv_ptr(1)) : 0 in
  is_tac == 1 ? sys_exit(fg_ta_check_path(cli_argv_ptr(2), mem)) : (
  let is_ta = argc >= 2 ? fg_eq_ta(cli_argv_ptr(1)) : 0 in
  is_ta == 1 ? sys_exit(fg_do_ta(mem, argc >= 3 && (fg_eq_ict_dry(cli_argv_ptr(2)) == 1 || fg_eq_ta_json(cli_argv_ptr(2)) == 1) ? 1 : 0)) : (
  let is_tpcc = argc >= 3 ? fg_eq_tpc_chk(cli_argv_ptr(1)) : 0 in
  is_tpcc == 1 ? sys_exit(fg_tpc_check_path(cli_argv_ptr(2), mem)) : (
  let is_tpc = argc >= 2 ? fg_eq_tpc(cli_argv_ptr(1)) : 0 in
  is_tpc == 1 ? sys_exit(fg_do_tpc(mem, argc >= 3 ? fg_eq_ict_dry(cli_argv_ptr(2)) : 0)) : (
  let is_irc = argc >= 3 ? fg_eq_ir_chk(cli_argv_ptr(1)) : 0 in
  is_irc == 1 ? sys_exit(fg_ir_check_path(cli_argv_ptr(2), mem)) : (
  let is_ir = argc >= 2 ? fg_eq_ir(cli_argv_ptr(1)) : 0 in
  is_ir == 1 ? sys_exit(fg_do_ir(mem, argc >= 3 ? fg_eq_ict_dry(cli_argv_ptr(2)) : 0)) : (
  let is_ic2 = argc >= 3 ? fg_eq_ict_chk(cli_argv_ptr(1)) : 0 in
  is_ic2 == 1 ? sys_exit(fg_ict_check_path(cli_argv_ptr(2), mem)) : (
  let is_it2 = argc >= 2 ? fg_eq_ict(cli_argv_ptr(1)) : 0 in
  is_it2 == 1 ? sys_exit(fg_do_ict(mem, argc >= 3 ? fg_eq_ict_dry(cli_argv_ptr(2)) : 0)) : (
  let is_tc2 = argc >= 3 ? fg_eq_tr_chk(cli_argv_ptr(1)) : 0 in
  is_tc2 == 1 ? sys_exit(fg_tr_check_path(cli_argv_ptr(2), mem)) : (
  let is_ta2 = argc >= 2 ? fg_eq_tr_audit(cli_argv_ptr(1)) : 0 in
  is_ta2 == 1 ? sys_exit(fg_do_tr_audit(mem)) : (
  let is_pc = argc >= 3 ? fg_eq_pn_chk(cli_argv_ptr(1)) : 0 in
  is_pc == 1 ? sys_exit(fg_pn_check_path(cli_argv_ptr(2), mem)) : (
  let is_pa = argc >= 2 ? fg_eq_pn_audit(cli_argv_ptr(1)) : 0 in
  is_pa == 1 ? sys_exit(fg_do_pn_audit(mem)) : (
  let is_sc = argc >= 3 ? fg_eq_so_chk(cli_argv_ptr(1)) : 0 in
  is_sc == 1 ? sys_exit(fg_so_check_path(cli_argv_ptr(2), mem)) : (
  let is_sa = argc >= 2 ? fg_eq_so_audit(cli_argv_ptr(1)) : 0 in
  is_sa == 1 ? sys_exit(fg_do_so_audit(mem)) : (
  let is_tc = argc >= 3 ? fg_eq_tm_chk(cli_argv_ptr(1)) : 0 in
  is_tc == 1 ? sys_exit(fg_tm_check_path(cli_argv_ptr(2), mem)) : (
  let is_tm = argc >= 2 ? fg_eq_tm_gc(cli_argv_ptr(1)) : 0 in
  is_tm == 1 ? sys_exit(fg_do_tmp_media_gc(argc, mem)) : (
  let is_cp = argc >= 3 ? fg_eq_chkpath_flag(cli_argv_ptr(1)) : 0 in
  is_cp == 1 ? sys_exit(fg_fsgc_check_path(cli_argv_ptr(2), mem)) : (
  let is_fg = argc >= 2 ? fg_eq_fsgc_flag(cli_argv_ptr(1)) : 0 in
  is_fg == 1 ? (
    let ap = argc >= 3 ? fg_eq_apply_flag(cli_argv_ptr(2)) : 0 in
    sys_exit(fg_do_fsgc(mem, ap))
  ) : (
    let dp = mem in let st = mem + 512 in let sc = mem + 640 in let bcfg = mem + 768 in let lcfg = mem + 896 in let ob = mem + 1024 in
    let dbuf = mem + 16384 in let target = argc >= 2 ? cli_argv_ptr(1) : (let pl = fg_put_dir_path(dp) in dp + (pl & 0)) in let fd = sys_openat(0 - 100, target, 65536, 0) in
    fd < 0 ? sys_exit(2) : (
      let u0 = buf_set_u64(lcfg, 0, fd) + buf_set_u64(lcfg, 8, dbuf) +
               buf_set_u64(lcfg, 16, st) + buf_set_u64(lcfg, 24, sc) + buf_set_u64(lcfg, 32, bcfg) in
      let u1 = iterate(fg_scan_loop_step, 64, 0, lcfg) in let cl = sys_close(fd) in let ml = fg_emit_audit(ob, st) in let w = sys_write(1, ob + ((u0 + u1 + cl) & 0), ml) in
      sys_exit(w == ml ? 0 : 1)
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



// =========================================================================
// Native pure-GS zero-libc --admission-metrics (admission_metrics.py parity)
// =========================================================================

/// Matches NUL-terminated CLI flag for am.
effect(mmap) fn fg_eq_am(p:int) -> int =
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==97 && fg_ub(p,3)==100 && fg_ub(p,4)==109 &&
  fg_ub(p,5)==105 && fg_ub(p,6)==115 && fg_ub(p,7)==115 && fg_ub(p,8)==105 && fg_ub(p,9)==111 &&
  fg_ub(p,10)==110 && fg_ub(p,11)==45 && fg_ub(p,12)==109 && fg_ub(p,13)==101 && fg_ub(p,14)==116 &&
  fg_ub(p,15)==114 && fg_ub(p,16)==105 && fg_ub(p,17)==99 && fg_ub(p,18)==115 && fg_ub(p,19)==0 ? 1 : 0;

/// Matches NUL-terminated CLI flag for am chk.
effect(mmap) fn fg_eq_am_chk(p:int) -> int =
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==97 && fg_ub(p,3)==100 && fg_ub(p,4)==109 &&
  fg_ub(p,5)==105 && fg_ub(p,6)==115 && fg_ub(p,7)==115 && fg_ub(p,8)==105 && fg_ub(p,9)==111 &&
  fg_ub(p,10)==110 && fg_ub(p,11)==45 && fg_ub(p,12)==109 && fg_ub(p,13)==101 && fg_ub(p,14)==116 &&
  fg_ub(p,15)==114 && fg_ub(p,16)==105 && fg_ub(p,17)==99 && fg_ub(p,18)==115 && fg_ub(p,19)==45 &&
  fg_ub(p,20)==99 && fg_ub(p,21)==104 && fg_ub(p,22)==101 && fg_ub(p,23)==99 && fg_ub(p,24)==107 &&
  fg_ub(p,25)==45 && fg_ub(p,26)==112 && fg_ub(p,27)==97 && fg_ub(p,28)==116 && fg_ub(p,29)==104 &&
  fg_ub(p,30)==0 ? 1 : 0;

/// Matches NUL-terminated CLI flag for am cg.
effect(mmap) fn fg_eq_am_cg(p:int) -> int =
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==99 && fg_ub(p,3)==103 && fg_ub(p,4)==114 &&
  fg_ub(p,5)==111 && fg_ub(p,6)==117 && fg_ub(p,7)==112 && fg_ub(p,8)==45 && fg_ub(p,9)==114 &&
  fg_ub(p,10)==111 && fg_ub(p,11)==111 && fg_ub(p,12)==116 && fg_ub(p,13)==0 ? 1 : 0;

/// Matches NUL-terminated CLI flag for am pr.
effect(mmap) fn fg_eq_am_pr(p:int) -> int =
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==112 && fg_ub(p,3)==114 && fg_ub(p,4)==111 &&
  fg_ub(p,5)==99 && fg_ub(p,6)==45 && fg_ub(p,7)==114 && fg_ub(p,8)==111 && fg_ub(p,9)==111 &&
  fg_ub(p,10)==116 && fg_ub(p,11)==0 ? 1 : 0;

/// Iterate step for PSI/cgroup monitor (has dotdot).
effect(mmap) fn fg_am_has_dotdot_step(st:int, i:int, cfg:int) -> int =
  let p = buf_u64(cfg, 0) in let n = buf_u64(cfg, 8) in
  st == 1 ? 1 : (
    i + 1 >= n ? 0 : (
      let b0 = fg_ub(p, i) in let b1 = fg_ub(p, i + 1) in let prev_sep = i == 0 ? 1 : (fg_ub(p, i - 1) == 47 ? 1 : 0) in let next_sep = i + 2 >= n ? 1 : (fg_ub(p, i + 2) == 47 ? 1 : 0) in
      b0 == 46 && b1 == 46 && prev_sep == 1 && next_sep == 1 ? 1 : 0
    )
  );

/// Validates target path for PSI/cgroup monitor (fail-closed, NUL-terminated).
effect(mmap, fs_ro) fn fg_am_check_path(raw:int, mem:int) -> int =
  let n = fg_ugrd_cstr_len(raw) in
  n <= 0 || n >= 250 || fg_ub(raw, 0) != 47 ? 78 : (
    let cfg = mem + 320000 in let _c = buf_set_u64(cfg, 0, raw) + buf_set_u64(cfg, 8, n) in let dd = iterate(fg_am_has_dotdot_step, n, 0, cfg + (_c & 0)) in
    dd == 1 ? 78 : (
      let ok_cg = n >= 14 && fg_ub(raw,1)==115 && fg_ub(raw,2)==121 && fg_ub(raw,3)==115 &&
                  fg_ub(raw,4)==47 && fg_ub(raw,5)==102 && fg_ub(raw,6)==115 && fg_ub(raw,7)==47 &&
                  fg_ub(raw,8)==99 && fg_ub(raw,9)==103 && fg_ub(raw,10)==114 && fg_ub(raw,11)==111 &&
                  fg_ub(raw,12)==117 && fg_ub(raw,13)==112 && (n==14 || fg_ub(raw,14)==47) ? 1 : 0 in
      let ok_pr = n >= 14 && fg_ub(raw,1)==112 && fg_ub(raw,2)==114 && fg_ub(raw,3)==111 &&
                  fg_ub(raw,4)==99 && fg_ub(raw,5)==47 && fg_ub(raw,6)==112 && fg_ub(raw,7)==114 &&
                  fg_ub(raw,8)==101 && fg_ub(raw,9)==115 && fg_ub(raw,10)==115 && fg_ub(raw,11)==117 &&
                  fg_ub(raw,12)==114 && fg_ub(raw,13)==101 && (n==14 || fg_ub(raw,14)==47) ? 1 : 0 in
      let ok_la = n == 13 && fg_ub(raw,1)==112 && fg_ub(raw,2)==114 && fg_ub(raw,3)==111 &&
                  fg_ub(raw,4)==99 && fg_ub(raw,5)==47 && fg_ub(raw,6)==108 && fg_ub(raw,7)==111 &&
                  fg_ub(raw,8)==97 && fg_ub(raw,9)==100 && fg_ub(raw,10)==97 && fg_ub(raw,11)==118 &&
                  fg_ub(raw,12)==103 ? 1 : 0 in
      (ok_cg == 0 && ok_pr == 0 && ok_la == 0) ? 78 : (
        let st = mem + 320128 in let lrc = sys_lstat(raw, st) in
        lrc == 0 && ((buf_u64(st, 24) & 61440) == 40960) ? 79 : 0
      )
    )
  );

/// Writes PSI/cgroup monitor path/constant (fp100) into buffer.
effect(mmap) fn fg_am_put_fp100(ob:int, pos:int, v:int) -> int =
  let whole = v / 100 in let frac = v % 100 in let p1 = fg_wr_dec(ob, pos, whole) in let _dot = fg_sb(ob, p1, 46) in
  frac == 0 ? (let _z = fg_sb(ob, p1 + 1, 48) in p1 + 2 + ((_dot + _z) & 0)) : (
    (frac % 10) == 0 ? (
      let _d1 = fg_sb(ob, p1 + 1, 48 + (frac / 10)) in
      p1 + 2 + ((_dot + _d1) & 0)
    ) : (
      let _d1 = fg_sb(ob, p1 + 1, 48 + (frac / 10)) in let _d2 = fg_sb(ob, p1 + 2, 48 + (frac % 10)) in
      p1 + 3 + ((_dot + _d1 + _d2) & 0)
    )
  );

/// Writes PSI/cgroup monitor path/constant (def cg) into buffer.
effect(mmap) fn fg_am_put_def_cg(buf:int) -> int =
  let _0 = fg_sb(buf,0,47)+fg_sb(buf,1,115)+fg_sb(buf,2,121)+fg_sb(buf,3,115)+fg_sb(buf,4,47) in let _1 = fg_sb(buf,5,102)+fg_sb(buf,6,115)+fg_sb(buf,7,47)+fg_sb(buf,8,99)+fg_sb(buf,9,103) in
  let _2 = fg_sb(buf,10,114)+fg_sb(buf,11,111)+fg_sb(buf,12,117)+fg_sb(buf,13,112)+fg_sb(buf,14,0) in
  14 + ((_0 + _1 + _2) & 0);

/// Writes PSI/cgroup monitor path/constant (def pr) into buffer.
effect(mmap) fn fg_am_put_def_pr(buf:int) -> int =
  let _0 = fg_sb(buf,0,47)+fg_sb(buf,1,112)+fg_sb(buf,2,114)+fg_sb(buf,3,111)+fg_sb(buf,4,99)+fg_sb(buf,5,0) in
  5 + (_0 & 0);

/// Writes PSI/cgroup monitor path/constant (slice name) into buffer.
effect(mmap) fn fg_am_put_slice_name(buf:int, off:int, idx:int) -> int =
  idx == 0 ? (let _sn = fg_sb(buf,off+0,109)+fg_sb(buf,off+1,99)+fg_sb(buf,off+2,112)+fg_sb(buf,off+3,46)+fg_sb(buf,off+4,115)+fg_sb(buf,off+5,108)+fg_sb(buf,off+6,105)+fg_sb(buf,off+7,99)+fg_sb(buf,off+8,101) in 9 + (_sn & 0)) :
  idx == 1 ? (let _sn = fg_sb(buf,off+0,99)+fg_sb(buf,off+1,111)+fg_sb(buf,off+2,110)+fg_sb(buf,off+3,116)+fg_sb(buf,off+4,97)+fg_sb(buf,off+5,105)+fg_sb(buf,off+6,110)+fg_sb(buf,off+7,101)+fg_sb(buf,off+8,114)+fg_sb(buf,off+9,115)+fg_sb(buf,off+10,46)+fg_sb(buf,off+11,115)+fg_sb(buf,off+12,108)+fg_sb(buf,off+13,105)+fg_sb(buf,off+14,99)+fg_sb(buf,off+15,101) in 16 + (_sn & 0)) :
  idx == 2 ? (let _sn = fg_sb(buf,off+0,115)+fg_sb(buf,off+1,121)+fg_sb(buf,off+2,115)+fg_sb(buf,off+3,116)+fg_sb(buf,off+4,101)+fg_sb(buf,off+5,109)+fg_sb(buf,off+6,46)+fg_sb(buf,off+7,115)+fg_sb(buf,off+8,108)+fg_sb(buf,off+9,105)+fg_sb(buf,off+10,99)+fg_sb(buf,off+11,101) in 12 + (_sn & 0)) :
  idx == 3 ? (let _sn = fg_sb(buf,off+0,99)+fg_sb(buf,off+1,111)+fg_sb(buf,off+2,100)+fg_sb(buf,off+3,101)+fg_sb(buf,off+4,120)+fg_sb(buf,off+5,46)+fg_sb(buf,off+6,115)+fg_sb(buf,off+7,108)+fg_sb(buf,off+8,105)+fg_sb(buf,off+9,99)+fg_sb(buf,off+10,101) in 11 + (_sn & 0)) :
  idx == 4 ? (let _sn = fg_sb(buf,off+0,109)+fg_sb(buf,off+1,121)+fg_sb(buf,off+2,118)+fg_sb(buf,off+3,112)+fg_sb(buf,off+4,110)+fg_sb(buf,off+5,46)+fg_sb(buf,off+6,115)+fg_sb(buf,off+7,108)+fg_sb(buf,off+8,105)+fg_sb(buf,off+9,99)+fg_sb(buf,off+10,101) in 11 + (_sn & 0)) :
  idx == 5 ? (let _sn = fg_sb(buf,off+0,116)+fg_sb(buf,off+1,114)+fg_sb(buf,off+2,97)+fg_sb(buf,off+3,100)+fg_sb(buf,off+4,105)+fg_sb(buf,off+5,110)+fg_sb(buf,off+6,103)+fg_sb(buf,off+7,46)+fg_sb(buf,off+8,115)+fg_sb(buf,off+9,108)+fg_sb(buf,off+10,105)+fg_sb(buf,off+11,99)+fg_sb(buf,off+12,101) in 13 + (_sn & 0)) :
  idx == 6 ? (let _sn = fg_sb(buf,off+0,117)+fg_sb(buf,off+1,115)+fg_sb(buf,off+2,101)+fg_sb(buf,off+3,114)+fg_sb(buf,off+4,46)+fg_sb(buf,off+5,115)+fg_sb(buf,off+6,108)+fg_sb(buf,off+7,105)+fg_sb(buf,off+8,99)+fg_sb(buf,off+9,101) in 10 + (_sn & 0)) :
  (let _sn = fg_sb(buf,off+0,98)+fg_sb(buf,off+1,97)+fg_sb(buf,off+2,116)+fg_sb(buf,off+3,99)+fg_sb(buf,off+4,104)+fg_sb(buf,off+5,46)+fg_sb(buf,off+6,115)+fg_sb(buf,off+7,108)+fg_sb(buf,off+8,105)+fg_sb(buf,off+9,99)+fg_sb(buf,off+10,101) in 11 + (_sn & 0));

/// Writes PSI/cgroup monitor path/constant (io pressure suffix) into buffer.
effect(mmap) fn fg_am_put_io_pressure_suffix(buf:int, off:int) -> int =
  let _0 = fg_sb(buf,off+0,47)+fg_sb(buf,off+1,105)+fg_sb(buf,off+2,111)+fg_sb(buf,off+3,46) in let _1 = fg_sb(buf,off+4,112)+fg_sb(buf,off+5,114)+fg_sb(buf,off+6,101)+fg_sb(buf,off+7,115) in
  let _2 = fg_sb(buf,off+8,115)+fg_sb(buf,off+9,117)+fg_sb(buf,off+10,114)+fg_sb(buf,off+11,101)+fg_sb(buf,off+12,0) in
  off + 12 + ((_0 + _1 + _2) & 0);

// Parse fixed-point decimal (0.00..100.00) -> 0..10000, or -1 on invalid.
// cfg: [0]=buf [8]=len [16]=pos [24]=out_end
/// Iterate step for PSI/cgroup monitor (fp).
effect(mmap) fn fg_am_fp_step(st:int, i:int, cfg:int) -> int =
  let buf = buf_u64(cfg, 0) in let n = buf_u64(cfg, 8) in let p = buf_u64(cfg, 16) + i in
  st < 0 || buf_u64(cfg, 24) >= 0 ? st : (
    p >= n ? (let _e = buf_set_u64(cfg, 24, p) in st + (_e & 0)) : (
      let c = fg_ub(buf, p) in
      c == 32 || c == 9 || c == 10 || c == 13 ? (let _e = buf_set_u64(cfg, 24, p) in st + (_e & 0)) : (
        c == 46 ? (
          let dfrac = buf_u64(cfg, 32) in
          dfrac >= 0 ? (0 - 1) : (let _f = buf_set_u64(cfg, 32, 0) in st + (_f & 0))
        ) : (
          c >= 48 && c <= 57 ? (
            let dig = c - 48 in let dfrac = buf_u64(cfg, 32) in
            dfrac < 0 ? (
              let nv = st * 10 + dig in
              nv > 10000 ? (0 - 1) : nv
            ) : (
              let _f = buf_set_u64(cfg, 32, dfrac + 1) in
              dfrac == 0 ? (st * 10 + dig) : (
                dfrac == 1 ? (st * 10 + dig) : st
              )
            )
          ) : (0 - 1)
        )
      )
    )
  );

/// Parses fp100 for PSI/cgroup monitor.
effect(mmap) fn fg_am_parse_fp100(buf:int, n:int, pos:int, cfg:int) -> int =
  let _c = buf_set_u64(cfg, 0, buf) + buf_set_u64(cfg, 8, n) + buf_set_u64(cfg, 16, pos) +
           buf_set_u64(cfg, 24, 0 - 1) + buf_set_u64(cfg, 32, 0 - 1) + buf_set_u64(cfg, 40, 0) in
  let raw = iterate(fg_am_fp_step, 16, 0, cfg + (_c & 0)) in let dfrac = buf_u64(cfg, 32) in let pend = buf_u64(cfg, 24) in
  raw < 0 || pend <= pos ? (0 - 1) : (
    let val = dfrac < 0 ? (raw * 100) : (dfrac == 0 ? (raw * 100) : (dfrac == 1 ? (raw * 10) : raw)) in
    val < 0 || val > 10000 ? (0 - 1) : val
  );

// Parse one PSI file into vals[0..5]:
// [0]=some_avg10 [8]=some_avg60 [16]=some_avg300
// [24]=full_avg10 [32]=full_avg60 [40]=full_avg300
// Init all to -1; returns 1 if valid (for protected_io we check [24],[32],[8] >= 0)
/// Performs PSI/cgroup monitor operation (psi line parse).
effect(mmap) fn fg_am_psi_line_parse(buf:int, n:int, ls:int, le:int, vals:int, cfg:int) -> int =
  let is_some = (le - ls >= 5) && fg_ub(buf,ls)==115 && fg_ub(buf,ls+1)==111 && fg_ub(buf,ls+2)==109 && fg_ub(buf,ls+3)==101 && fg_ub(buf,ls+4)==32 ? 1 : 0 in
  let is_full = (le - ls >= 5) && fg_ub(buf,ls)==102 && fg_ub(buf,ls+1)==117 && fg_ub(buf,ls+2)==108 && fg_ub(buf,ls+3)==108 && fg_ub(buf,ls+4)==32 ? 1 : 0 in
  is_some == 0 && is_full == 0 ? 0 : (
    let base = is_some == 1 ? 0 : 24 in let p10 = buf + 0 in let _k0 = fg_sb(p10, 65500, 97)+fg_sb(p10, 65501, 118)+fg_sb(p10, 65502, 103)+fg_sb(p10, 65503, 49)+fg_sb(p10, 65504, 48)+fg_sb(p10, 65505, 61) in
    let _k1 = fg_sb(p10, 65510, 97)+fg_sb(p10, 65511, 118)+fg_sb(p10, 65512, 103)+fg_sb(p10, 65513, 54)+fg_sb(p10, 65514, 48)+fg_sb(p10, 65515, 61) in
    let _k2 = fg_sb(p10, 65520, 97)+fg_sb(p10, 65521, 118)+fg_sb(p10, 65522, 103)+fg_sb(p10, 65523, 51)+fg_sb(p10, 65524, 48)+fg_sb(p10, 65525, 48)+fg_sb(p10, 65526, 61) in
    let f10 = fg_ugrd_find_sub(buf, le, p10 + 65500, 6, ls, cfg + ((_k0 + _k1 + _k2) & 0)) in let f60 = fg_ugrd_find_sub(buf, le, p10 + 65510, 6, ls, cfg) in let f300 = fg_ugrd_find_sub(buf, le, p10 + 65520, 7, ls, cfg) in
    let e10 = f10 >= 0 ? (let v = fg_am_parse_fp100(buf, le, f10 + 6, cfg) in v < 0 ? 1 : (let _w = buf_set_u64(vals, base + 0, v) in (_w & 0))) : 0 in
    let e60 = f60 >= 0 ? (let v = fg_am_parse_fp100(buf, le, f60 + 6, cfg) in v < 0 ? 1 : (let _w = buf_set_u64(vals, base + 8, v) in (_w & 0))) : 0 in
    let e300 = f300 >= 0 ? (let v = fg_am_parse_fp100(buf, le, f300 + 7, cfg) in v < 0 ? 1 : (let _w = buf_set_u64(vals, base + 16, v) in (_w & 0))) : 0 in
    e10 + e60 + e300 > 0 ? 1 : 0
  );

/// Iterate step for PSI/cgroup monitor (find nl).
effect(mmap) fn fg_am_find_nl_step(ans:int, i:int, cfg:int) -> int =
  ans >= 0 ? ans : (
    let p = buf_u64(cfg, 16) + i in
    p >= buf_u64(cfg, 8) ? buf_u64(cfg, 8) : (fg_ub(buf_u64(cfg, 0), p) == 10 ? p : ans)
  );

/// Parses psi buf for PSI/cgroup monitor.
effect(mmap) fn fg_am_parse_psi_buf(buf:int, n:int, vals:int, cfg:int) -> int =
  let _z = buf_set_u64(vals,0,0-1)+buf_set_u64(vals,8,0-1)+buf_set_u64(vals,16,0-1)+
           buf_set_u64(vals,24,0-1)+buf_set_u64(vals,32,0-1)+buf_set_u64(vals,40,0-1) in
  let _c0 = buf_set_u64(cfg,0,buf)+buf_set_u64(cfg,8,n)+buf_set_u64(cfg,16,0) in let l0e = iterate(fg_am_find_nl_step, n + 1, 0 - 1, cfg + ((_z + _c0) & 0)) in let l0end = l0e < 0 ? n : l0e in
  let e0 = fg_am_psi_line_parse(buf, n, 0, l0end, vals, cfg + 64) in
  l0end + 1 >= n ? e0 : (
    let l1s = l0end + 1 in let _c1 = buf_set_u64(cfg,0,buf)+buf_set_u64(cfg,8,n)+buf_set_u64(cfg,16,l1s) in let l1e = iterate(fg_am_find_nl_step, n + 1, 0 - 1, cfg + (_c1 & 0)) in let l1end = l1e < 0 ? n : l1e in
    let e1 = fg_am_psi_line_parse(buf, n, l1s, l1end, vals, cfg + 64) in
    e0 + e1
  );

// Scan one protected cgroup slice.
// state cfg2: [0]=cg_root [8]=cg_len [16]=fbuf [24]=pcfg [32]=vals [40]=pathbuf
//             [48]=err [56]=count [64]=mask [72]=max_full10 [80]=max_full60 [88]=max_some60
/// Iterate step for PSI/cgroup monitor (slice).
effect(mmap, fs_ro, openat, read, close) fn fg_am_slice_step(dummy:int, idx:int, s:int) -> int =
  buf_u64(s, 48) != 0 ? dummy : (
    let pbuf = buf_u64(s, 40) in let cgr = buf_u64(s, 0) in let cgl = buf_u64(s, 8) in let pcfg = buf_u64(s, 24) in let p1 = fg_ugrd_cp(pbuf, 0, cgr, cgl, pcfg) in let _sl = fg_sb(pbuf, p1, 47) in
    let slen = fg_am_put_slice_name(pbuf, p1 + 1, idx) in let _end = fg_am_put_io_pressure_suffix(pbuf, p1 + 1 + slen + (_sl & 0)) in let fd = sys_openat(0 - 100, pbuf + (_end & 0), 131072, 0) in
    fd == (0 - 2) ? dummy : (
      fd < 0 ? (let _e = buf_set_u64(s, 48, 1) in dummy + (_e & 0)) : (
        let fbuf = buf_u64(s, 16) in let n = fg_ugrd_read_all(fd, fbuf, 4096, pcfg) in let _cl = sys_close(fd) in let vals = buf_u64(s, 32) in
        let perr = fg_am_parse_psi_buf(fbuf, n, vals, pcfg) in let fa10 = buf_u64(vals, 24) in let fa60 = buf_u64(vals, 32) in let sa60 = buf_u64(vals, 8) in
        (perr != 0 || fa10 < 0 || fa60 < 0 || sa60 < 0) ? (
          let _e = buf_set_u64(s, 48, 1) in dummy + ((_cl + _e) & 0)
        ) : (
          let cnt = buf_u64(s, 56) in let msk = buf_u64(s, 64) in let mf10 = buf_u64(s, 72) in let mf60 = buf_u64(s, 80) in let ms60 = buf_u64(s, 88) in
          let _u = buf_set_u64(s, 56, cnt + 1) +
                   buf_set_u64(s, 64, msk | (1 << idx)) +
                   buf_set_u64(s, 72, fa10 > mf10 ? fa10 : mf10) +
                   buf_set_u64(s, 80, fa60 > mf60 ? fa60 : mf60) +
                   buf_set_u64(s, 88, sa60 > ms60 ? sa60 : ms60) in
          dummy + ((_cl + _u) & 0)
        )
      )
    )
  );

/// Emits PSI/cgroup monitor output (emit kv fp).
effect(mmap) fn fg_am_emit_kv_fp(ob:int, pos:int, first:int, kbuf:int, klen:int, val:int, pcfg:int) -> int =
  let p0 = first == 1 ? pos : (let _cm = fg_sb(ob, pos, 44) + fg_sb(ob, pos + 1, 32) in pos + 2 + (_cm & 0)) in let _q0 = fg_sb(ob, p0, 34) in let p1 = fg_ugrd_cp(ob, p0 + 1, kbuf, klen, pcfg) in
  let _q1 = fg_sb(ob, p1, 34) + fg_sb(ob, p1 + 1, 58) + fg_sb(ob, p1 + 2, 32) in
  fg_am_put_fp100(ob, p1 + 3 + ((_q0 + _q1) & 0), val);

/// Emits PSI/cgroup monitor output (emit psi obj).
effect(mmap) fn fg_am_emit_psi_obj(ob:int, pos:int, vals:int, kb:int, pcfg:int) -> int =
  let _o = fg_sb(ob, pos, 123) in let p = pos + 1 + (_o & 0) in
  // sorted keys: full_avg10, full_avg300, full_avg60, some_avg10, some_avg300, some_avg60
  let _k0 = fg_sb(kb,0,102)+fg_sb(kb,1,117)+fg_sb(kb,2,108)+fg_sb(kb,3,108)+fg_sb(kb,4,95)+fg_sb(kb,5,97)+fg_sb(kb,6,118)+fg_sb(kb,7,103)+fg_sb(kb,8,49)+fg_sb(kb,9,48) in
  let _k1 = fg_sb(kb,16,102)+fg_sb(kb,17,117)+fg_sb(kb,18,108)+fg_sb(kb,19,108)+fg_sb(kb,20,95)+fg_sb(kb,21,97)+fg_sb(kb,22,118)+fg_sb(kb,23,103)+fg_sb(kb,24,51)+fg_sb(kb,25,48)+fg_sb(kb,26,48) in
  let _k2 = fg_sb(kb,32,102)+fg_sb(kb,33,117)+fg_sb(kb,34,108)+fg_sb(kb,35,108)+fg_sb(kb,36,95)+fg_sb(kb,37,97)+fg_sb(kb,38,118)+fg_sb(kb,39,103)+fg_sb(kb,40,54)+fg_sb(kb,41,48) in
  let _k3 = fg_sb(kb,48,115)+fg_sb(kb,49,111)+fg_sb(kb,50,109)+fg_sb(kb,51,101)+fg_sb(kb,52,95)+fg_sb(kb,53,97)+fg_sb(kb,54,118)+fg_sb(kb,55,103)+fg_sb(kb,56,49)+fg_sb(kb,57,48) in
  let _k4 = fg_sb(kb,64,115)+fg_sb(kb,65,111)+fg_sb(kb,66,109)+fg_sb(kb,67,101)+fg_sb(kb,68,95)+fg_sb(kb,69,97)+fg_sb(kb,70,118)+fg_sb(kb,71,103)+fg_sb(kb,72,51)+fg_sb(kb,73,48)+fg_sb(kb,74,48) in
  let _k5 = fg_sb(kb,80,115)+fg_sb(kb,81,111)+fg_sb(kb,82,109)+fg_sb(kb,83,101)+fg_sb(kb,84,95)+fg_sb(kb,85,97)+fg_sb(kb,86,118)+fg_sb(kb,87,103)+fg_sb(kb,88,54)+fg_sb(kb,89,48) in
  let kb0 = kb + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0) in let v0 = buf_u64(vals, 24) in let v1 = buf_u64(vals, 40) in let v2 = buf_u64(vals, 32) in let v3 = buf_u64(vals, 0) in let v4 = buf_u64(vals, 16) in
  let v5 = buf_u64(vals, 8) in let p1 = v0 >= 0 ? fg_am_emit_kv_fp(ob, p, 1, kb0 + 0, 10, v0, pcfg) : p in let f1 = p1 == p ? 1 : 0 in let p2 = v1 >= 0 ? fg_am_emit_kv_fp(ob, p1, f1, kb0 + 16, 11, v1, pcfg) : p1 in
  let f2 = p2 == p ? 1 : 0 in let p3 = v2 >= 0 ? fg_am_emit_kv_fp(ob, p2, f2, kb0 + 32, 10, v2, pcfg) : p2 in let f3 = p3 == p ? 1 : 0 in let p4 = v3 >= 0 ? fg_am_emit_kv_fp(ob, p3, f3, kb0 + 48, 10, v3, pcfg) : p3 in
  let f4 = p4 == p ? 1 : 0 in let p5 = v4 >= 0 ? fg_am_emit_kv_fp(ob, p4, f4, kb0 + 64, 11, v4, pcfg) : p4 in
  let f5 = p5 == p ? 1 : 0 in let p6 = v5 >= 0 ? fg_am_emit_kv_fp(ob, p5, f5, kb0 + 80, 10, v5, pcfg) : p5 in let _cl = fg_sb(ob, p6, 125) in
  p6 + 1 + (_cl & 0);

/// Iterate step for PSI/cgroup monitor (scope).
effect(mmap) fn fg_am_scope_step(pos:int, idx:int, cfg:int) -> int =
  let msk = buf_u64(cfg, 0) in let ob = buf_u64(cfg, 8) in let first = buf_u64(cfg, 16) in
  ((msk >> idx) & 1) == 0 ? pos : (
    let p0 = first == 1 ? pos : (let _cm = fg_sb(ob, pos, 44)+fg_sb(ob, pos+1, 32) in pos + 2 + (_cm & 0)) in let _q0 = fg_sb(ob, p0, 34) in
    let sl = fg_am_put_slice_name(ob, p0 + 1 + (_q0 & 0), idx) in let _q1 = fg_sb(ob, p0 + 1 + sl, 34) in let _f = buf_set_u64(cfg, 16, 0) in
    p0 + 2 + sl + ((_q1 + _f) & 0)
  );

/// Performs PSI/cgroup monitor operation (read proc psi).
effect(mmap, fs_ro, openat, read, close) fn fg_am_read_proc_psi(pr:int, pl:int, kind:int, pbuf:int, fbuf:int, vals:int, pcfg:int) -> int =
  let p1 = fg_ugrd_cp(pbuf, 0, pr, pl, pcfg) in
  let _0 = fg_sb(pbuf,p1+0,47)+fg_sb(pbuf,p1+1,112)+fg_sb(pbuf,p1+2,114)+fg_sb(pbuf,p1+3,101)+fg_sb(pbuf,p1+4,115)+fg_sb(pbuf,p1+5,115)+fg_sb(pbuf,p1+6,117)+fg_sb(pbuf,p1+7,114)+fg_sb(pbuf,p1+8,101)+fg_sb(pbuf,p1+9,47) in
  let p2 = kind == 0 ? (let _sn = fg_sb(pbuf,p1+10,99)+fg_sb(pbuf,p1+11,112)+fg_sb(pbuf,p1+12,117)+fg_sb(pbuf,p1+13,0) in p1 + 13 + (_sn & 0)) :
           kind == 1 ? (let _sn = fg_sb(pbuf,p1+10,105)+fg_sb(pbuf,p1+11,111)+fg_sb(pbuf,p1+12,0) in p1 + 12 + (_sn & 0)) :
                       (let _sn = fg_sb(pbuf,p1+10,109)+fg_sb(pbuf,p1+11,101)+fg_sb(pbuf,p1+12,109)+fg_sb(pbuf,p1+13,111)+fg_sb(pbuf,p1+14,114)+fg_sb(pbuf,p1+15,121)+fg_sb(pbuf,p1+16,0) in p1 + 16 + (_sn & 0)) in
  let fd = sys_openat(0 - 100, pbuf + ((_0 + p2) & 0), 131072, 0) in
  fd < 0 ? (
    let _z = buf_set_u64(vals,0,0-1)+buf_set_u64(vals,8,0-1)+buf_set_u64(vals,16,0-1)+
             buf_set_u64(vals,24,0-1)+buf_set_u64(vals,32,0-1)+buf_set_u64(vals,40,0-1) in
    _z & 0
  ) : (
    let n = fg_ugrd_read_all(fd, fbuf, 4096, pcfg) in let _cl = sys_close(fd) in let _p = fg_am_parse_psi_buf(fbuf, n, vals, pcfg) in
    (_cl + _p) & 0
  );

/// Iterate step for PSI/cgroup monitor (la).
effect(mmap) fn fg_am_la_step(st:int, i:int, cfg:int) -> int =
  let buf = buf_u64(cfg, 0) in let n = buf_u64(cfg, 8) in let out = buf_u64(cfg, 16) in
  st < 0 || i >= n ? st : (
    let c = fg_ub(buf, i) in
    (c >= 48 && c <= 57) || c == 46 ? (let _w = fg_sb(out, st, c) in st + 1 + (_w & 0)) : (0 - 1)
  );

/// Iterate step for PSI/cgroup monitor (la len).
effect(mmap) fn fg_am_la_len_step(len:int, i:int, cfg:int) -> int =
  len >= 0 ? len : (
    let buf = buf_u64(cfg, 0) in let n = buf_u64(cfg, 8) in
    i >= n ? i : (
      let c = fg_ub(buf, i) in
      (c >= 48 && c <= 57) || c == 46 ? len : i
    )
  );

/// Iterate step parsing CLI flags for PSI/cgroup monitor.
effect(mmap) fn fg_am_arg_step(dummy:int, k:int, cfg:int) -> int =
  let argc = buf_u64(cfg, 0) in let idx = k + 2 in
  idx >= argc ? dummy : (
    let p = cli_argv_ptr(idx) in
    fg_eq_am_cg(p) == 1 && idx + 1 < argc ? (
      let _w = buf_set_u64(cfg, 8, cli_argv_ptr(idx + 1)) in dummy + (_w & 0)
    ) : (
      fg_eq_am_pr(p) == 1 && idx + 1 < argc ? (
        let _w = buf_set_u64(cfg, 16, cli_argv_ptr(idx + 1)) in dummy + (_w & 0)
      ) : dummy
    )
  );

/// Executes am subcommand handler.
effect(mmap, fs_ro, openat, read, write, close, time) fn fg_do_am(argc:int, mem:int) -> int =
  let acfg = mem + 320000 in let _a0 = buf_set_u64(acfg, 0, argc) + buf_set_u64(acfg, 8, 0) + buf_set_u64(acfg, 16, 0) in
  let _ap = iterate(fg_am_arg_step, argc, 0, acfg + (_a0 & 0)) in let cg_arg = buf_u64(acfg, 8) in let pr_arg = buf_u64(acfg, 16) in let cg_def = mem + 320128 in
  let pr_def = mem + 320256 in let cg_p = cg_arg != 0 ? cg_arg : (let _d = fg_am_put_def_cg(cg_def) in cg_def + (_d & 0)) in
  let cg_l = fg_ugrd_cstr_len(cg_p) in let pr_p = pr_arg != 0 ? pr_arg : (let _d = fg_am_put_def_pr(pr_def) in pr_def + (_d & 0)) in
  let pr_l = fg_ugrd_cstr_len(pr_p) in let ts = mem + 320320 in let _tr = sys_clock_gettime(0, ts) in let epoch = buf_u64(ts, 0) in
  let fbuf = mem + 321024 in let pbuf = mem + 326000 in let pcfg = mem + 326512 in let vals = mem + 326768 in let kb = mem + 326912 in let ob = mem + 328000 in let s = mem + 327200 in
  // 1. protected_io
  let _s0 = buf_set_u64(s,0,cg_p)+buf_set_u64(s,8,cg_l)+buf_set_u64(s,16,fbuf)+buf_set_u64(s,24,pcfg)+
            buf_set_u64(s,32,vals)+buf_set_u64(s,40,pbuf)+buf_set_u64(s,48,0)+buf_set_u64(s,56,0)+
            buf_set_u64(s,64,0)+buf_set_u64(s,72,0)+buf_set_u64(s,80,0)+buf_set_u64(s,88,0) in
  let _sc = iterate(fg_am_slice_step, 8, 0, s + ((_ap + _tr + _s0) & 0)) in let perr = buf_u64(s, 48) in let pcnt = buf_u64(s, 56) in let pmsk = buf_u64(s, 64) in
  let mf10 = buf_u64(s, 72) in let mf60 = buf_u64(s, 80) in let ms60 = buf_u64(s, 88) in
  // 2. load1
  let lp1 = fg_ugrd_cp(pbuf, 0, pr_p, pr_l, pcfg) in
  let _lp = fg_sb(pbuf,lp1+0,47)+fg_sb(pbuf,lp1+1,108)+fg_sb(pbuf,lp1+2,111)+fg_sb(pbuf,lp1+3,97)+fg_sb(pbuf,lp1+4,100)+fg_sb(pbuf,lp1+5,97)+fg_sb(pbuf,lp1+6,118)+fg_sb(pbuf,lp1+7,103)+fg_sb(pbuf,lp1+8,0) in
  let labuf = mem + 325500 in let lfd = sys_openat(0 - 100, pbuf + (_lp & 0), 131072, 0) in let ln = lfd >= 0 ? fg_ugrd_read_all(lfd, labuf, 256, pcfg) : 0 in let _lcl = lfd >= 0 ? sys_close(lfd) : 0 in
  let _lc = buf_set_u64(pcfg, 0, labuf) + buf_set_u64(pcfg, 8, ln) in let lal = ln > 0 ? iterate(fg_am_la_len_step, 16, 0 - 1, pcfg + ((_lcl + _lc) & 0)) : 0 in let la_len = lal > 0 ? lal : 0 in
  // Emit JSON (sorted top-level keys: captured_epoch, cpu, io, load1, memory, protected_io, version)
  let _j0 = fg_sb(ob,0,123)+fg_sb(ob,1,34)+fg_sb(ob,2,99)+fg_sb(ob,3,97)+fg_sb(ob,4,112)+fg_sb(ob,5,116)+fg_sb(ob,6,117)+fg_sb(ob,7,114)+fg_sb(ob,8,101)+fg_sb(ob,9,100)+fg_sb(ob,10,95)+fg_sb(ob,11,101)+fg_sb(ob,12,112)+fg_sb(ob,13,111)+fg_sb(ob,14,99)+fg_sb(ob,15,104)+fg_sb(ob,16,34)+fg_sb(ob,17,58)+fg_sb(ob,18,32) in
  let q1 = fg_wr_dec(ob, 19 + ((_sc + _j0) & 0), epoch) in
  let _j1 = fg_sb(ob,q1+0,44)+fg_sb(ob,q1+1,32)+fg_sb(ob,q1+2,34)+fg_sb(ob,q1+3,99)+fg_sb(ob,q1+4,112)+fg_sb(ob,q1+5,117)+fg_sb(ob,q1+6,34)+fg_sb(ob,q1+7,58)+fg_sb(ob,q1+8,32) in
  let _rc = fg_am_read_proc_psi(pr_p, pr_l, 0, pbuf, fbuf, vals, pcfg) in let q2 = fg_am_emit_psi_obj(ob, q1 + 9 + ((_j1 + _rc) & 0), vals, kb, pcfg) in
  let _j2 = fg_sb(ob,q2+0,44)+fg_sb(ob,q2+1,32)+fg_sb(ob,q2+2,34)+fg_sb(ob,q2+3,105)+fg_sb(ob,q2+4,111)+fg_sb(ob,q2+5,34)+fg_sb(ob,q2+6,58)+fg_sb(ob,q2+7,32) in
  let _ri = fg_am_read_proc_psi(pr_p, pr_l, 1, pbuf, fbuf, vals, pcfg) in let q3 = fg_am_emit_psi_obj(ob, q2 + 8 + ((_j2 + _ri) & 0), vals, kb, pcfg) in
  let _j3 = fg_sb(ob,q3+0,44)+fg_sb(ob,q3+1,32)+fg_sb(ob,q3+2,34)+fg_sb(ob,q3+3,108)+fg_sb(ob,q3+4,111)+fg_sb(ob,q3+5,97)+fg_sb(ob,q3+6,100)+fg_sb(ob,q3+7,49)+fg_sb(ob,q3+8,34)+fg_sb(ob,q3+9,58)+fg_sb(ob,q3+10,32) in
  let q4 = la_len > 0 ? fg_ugrd_cp(ob, q3 + 11 + (_j3 & 0), labuf, la_len, pcfg) : (let _z = fg_sb(ob,q3+11,48)+fg_sb(ob,q3+12,46)+fg_sb(ob,q3+13,48) in q3 + 14 + (_z & 0)) in
  let _j4 = fg_sb(ob,q4+0,44)+fg_sb(ob,q4+1,32)+fg_sb(ob,q4+2,34)+fg_sb(ob,q4+3,109)+fg_sb(ob,q4+4,101)+fg_sb(ob,q4+5,109)+fg_sb(ob,q4+6,111)+fg_sb(ob,q4+7,114)+fg_sb(ob,q4+8,121)+fg_sb(ob,q4+9,34)+fg_sb(ob,q4+10,58)+fg_sb(ob,q4+11,32) in
  let _rm = fg_am_read_proc_psi(pr_p, pr_l, 2, pbuf, fbuf, vals, pcfg) in let q5 = fg_am_emit_psi_obj(ob, q4 + 12 + ((_j4 + _rm) & 0), vals, kb, pcfg) in
  let _j5 = fg_sb(ob,q5+0,44)+fg_sb(ob,q5+1,32)+fg_sb(ob,q5+2,34)+fg_sb(ob,q5+3,112)+fg_sb(ob,q5+4,114)+fg_sb(ob,q5+5,111)+fg_sb(ob,q5+6,116)+fg_sb(ob,q5+7,101)+fg_sb(ob,q5+8,99)+fg_sb(ob,q5+9,116)+fg_sb(ob,q5+10,101)+fg_sb(ob,q5+11,100)+fg_sb(ob,q5+12,95)+fg_sb(ob,q5+13,105)+fg_sb(ob,q5+14,111)+fg_sb(ob,q5+15,34)+fg_sb(ob,q5+16,58)+fg_sb(ob,q5+17,32) in
  let q6 = (perr != 0 || pcnt < 2) ? (let _e = fg_sb(ob,q5+18,123)+fg_sb(ob,q5+19,125) in q5 + 20 + ((_j5 + _e) & 0)) : (
    let _o0 = fg_sb(ob,q5+18,123)+fg_sb(ob,q5+19,34)+fg_sb(ob,q5+20,102)+fg_sb(ob,q5+21,117)+fg_sb(ob,q5+22,108)+fg_sb(ob,q5+23,108)+fg_sb(ob,q5+24,95)+fg_sb(ob,q5+25,97)+fg_sb(ob,q5+26,118)+fg_sb(ob,q5+27,103)+fg_sb(ob,q5+28,49)+fg_sb(ob,q5+29,48)+fg_sb(ob,q5+30,34)+fg_sb(ob,q5+31,58)+fg_sb(ob,q5+32,32) in
    let r1 = fg_am_put_fp100(ob, q5 + 33 + ((_j5 + _o0) & 0), mf10) in
    let _o1 = fg_sb(ob,r1+0,44)+fg_sb(ob,r1+1,32)+fg_sb(ob,r1+2,34)+fg_sb(ob,r1+3,102)+fg_sb(ob,r1+4,117)+fg_sb(ob,r1+5,108)+fg_sb(ob,r1+6,108)+fg_sb(ob,r1+7,95)+fg_sb(ob,r1+8,97)+fg_sb(ob,r1+9,118)+fg_sb(ob,r1+10,103)+fg_sb(ob,r1+11,54)+fg_sb(ob,r1+12,48)+fg_sb(ob,r1+13,34)+fg_sb(ob,r1+14,58)+fg_sb(ob,r1+15,32) in
    let r2 = fg_am_put_fp100(ob, r1 + 16 + (_o1 & 0), mf60) in
    let _o2 = fg_sb(ob,r2+0,44)+fg_sb(ob,r2+1,32)+fg_sb(ob,r2+2,34)+fg_sb(ob,r2+3,115)+fg_sb(ob,r2+4,99)+fg_sb(ob,r2+5,111)+fg_sb(ob,r2+6,112)+fg_sb(ob,r2+7,101)+fg_sb(ob,r2+8,95)+fg_sb(ob,r2+9,99)+fg_sb(ob,r2+10,111)+fg_sb(ob,r2+11,117)+fg_sb(ob,r2+12,110)+fg_sb(ob,r2+13,116)+fg_sb(ob,r2+14,34)+fg_sb(ob,r2+15,58)+fg_sb(ob,r2+16,32) in
    let r3 = fg_wr_dec(ob, r2 + 17 + (_o2 & 0), pcnt) in
    let _o3 = fg_sb(ob,r3+0,44)+fg_sb(ob,r3+1,32)+fg_sb(ob,r3+2,34)+fg_sb(ob,r3+3,115)+fg_sb(ob,r3+4,99)+fg_sb(ob,r3+5,111)+fg_sb(ob,r3+6,112)+fg_sb(ob,r3+7,101)+fg_sb(ob,r3+8,115)+fg_sb(ob,r3+9,34)+fg_sb(ob,r3+10,58)+fg_sb(ob,r3+11,32)+fg_sb(ob,r3+12,91) in
    let _scfg = buf_set_u64(pcfg, 0, pmsk) + buf_set_u64(pcfg, 8, ob) + buf_set_u64(pcfg, 16, 1) in let r4 = iterate(fg_am_scope_step, 8, r3 + 13 + ((_o3 + _scfg) & 0), pcfg) in
    let _o4 = fg_sb(ob,r4+0,93)+fg_sb(ob,r4+1,44)+fg_sb(ob,r4+2,32)+fg_sb(ob,r4+3,34)+fg_sb(ob,r4+4,115)+fg_sb(ob,r4+5,111)+fg_sb(ob,r4+6,109)+fg_sb(ob,r4+7,101)+fg_sb(ob,r4+8,95)+fg_sb(ob,r4+9,97)+fg_sb(ob,r4+10,118)+fg_sb(ob,r4+11,103)+fg_sb(ob,r4+12,54)+fg_sb(ob,r4+13,48)+fg_sb(ob,r4+14,34)+fg_sb(ob,r4+15,58)+fg_sb(ob,r4+16,32) in
    let r5 = fg_am_put_fp100(ob, r4 + 17 + (_o4 & 0), ms60) in let _o5 = fg_sb(ob, r5, 125) in
    r5 + 1 + (_o5 & 0)
  ) in
  let _j6 = fg_sb(ob,q6+0,44)+fg_sb(ob,q6+1,32)+fg_sb(ob,q6+2,34)+fg_sb(ob,q6+3,118)+fg_sb(ob,q6+4,101)+fg_sb(ob,q6+5,114)+fg_sb(ob,q6+6,115)+fg_sb(ob,q6+7,105)+fg_sb(ob,q6+8,111)+fg_sb(ob,q6+9,110)+fg_sb(ob,q6+10,34)+fg_sb(ob,q6+11,58)+fg_sb(ob,q6+12,32)+fg_sb(ob,q6+13,49)+fg_sb(ob,q6+14,125)+fg_sb(ob,q6+15,10) in
  let olen = q6 + 16 + (_j6 & 0) in let w = sys_write(1, ob, olen) in
  w == olen ? 0 : 1;



// =========================================================================
/// Initializes status-contract string pool word iw0.
effect(mmap) fn fg_sc_iw0(b:int) -> int =
  buf_set_u64(b,0,7165919078631107439) + buf_set_u64(b,8,8389754702084005733) + buf_set_u64(b,16,6874026229035786847) + buf_set_u64(b,24,28554795668432242) + buf_set_u64(b,32,8070562010044395379) + buf_set_u64(b,40,7308327775493452897) + buf_set_u64(b,48,8386653993596578164) + buf_set_u64(b,56,7598807739551084393) + buf_set_u64(b,64,8387229063772663407) + buf_set_u64(b,72,8314045561161281385) + buf_set_u64(b,80,7598805550878845299) + buf_set_u64(b,88,8319100054828772975) + buf_set_u64(b,96,8028075772393121385) + buf_set_u64(b,104,7598809987512795246) + buf_set_u64(b,112,8388346236261854831) + buf_set_u64(b,120,27994070155752543) + buf_set_u64(b,128,7854387101970690932) + buf_set_u64(b,136,8386092143154853497) + buf_set_u64(b,144,7594316270554540131) + buf_set_u64(b,152,8103798088565745518);
/// Initializes status-contract string pool word iw1.
effect(mmap) fn fg_sc_iw1(b:int) -> int =
  buf_set_u64(b,160,6874854182682255214) + buf_set_u64(b,168,29113321536776546) + buf_set_u64(b,176,7881151340664546668) + buf_set_u64(b,184,7881131596834894697) + buf_set_u64(b,192,6878249410248666721) + buf_set_u64(b,200,29113321536776546) + buf_set_u64(b,208,8391162021251277165) + buf_set_u64(b,216,8391171955409384031) + buf_set_u64(b,224,8214676107230934386) + buf_set_u64(b,232,8462954688905438053) + buf_set_u64(b,240,8531329997043496035) + buf_set_u64(b,248,8313474914877531241) + buf_set_u64(b,256,7309905580887728997) + buf_set_u64(b,264,7166760226508402531) + buf_set_u64(b,272,7599372881783384436) + buf_set_u64(b,280,7741511173537686884) + buf_set_u64(b,288,6877956914620753664) + buf_set_u64(b,296,6878238422011767143) + buf_set_u64(b,304,7815265288380969830) + buf_set_u64(b,312,7882832068909948780);
/// Initializes status-contract string pool word iw2.
effect(mmap) fn fg_sc_iw2(b:int) -> int =
  buf_set_u64(b,320,7310601558543397999) + buf_set_u64(b,328,8389754706430394483) + buf_set_u64(b,336,8320788870269398889) + buf_set_u64(b,344,7308216730792193280) + buf_set_u64(b,352,7238798824005919079) + buf_set_u64(b,360,7307213993346430057) + buf_set_u64(b,368,3564086133369697394) + buf_set_u64(b,376,3271148683313636352) + buf_set_u64(b,384,7309955114527385185) + buf_set_u64(b,392,7146501715942338403) + buf_set_u64(b,400,8430850018938941537) + buf_set_u64(b,408,7595089210368944494) + buf_set_u64(b,416,7310590610773246068) + buf_set_u64(b,424,8097862457535786335) + buf_set_u64(b,432,28263356115481971) + buf_set_u64(b,440,7854389300894197106) + buf_set_u64(b,448,6878249410248666721) + buf_set_u64(b,456,8247343735774602610) + buf_set_u64(b,464,8243381052751766389) + buf_set_u64(b,472,8387229063778889071);
/// Initializes status-contract string pool word iw3.
effect(mmap) fn fg_sc_iw3(b:int) -> int =
  buf_set_u64(b,480,7594323932726849385) + buf_set_u64(b,488,7310590610773246068) + buf_set_u64(b,496,8463226199406568287) + buf_set_u64(b,504,7594873761656364909) + buf_set_u64(b,512,7957688353942430821) + buf_set_u64(b,520,8028075781285639283) + buf_set_u64(b,528,7020378893159980910) + buf_set_u64(b,536,8025245689794686976) + buf_set_u64(b,544,7957705928737947755) + buf_set_u64(b,552,7306915573834591744) + buf_set_u64(b,560,8286750249795414111) + buf_set_u64(b,568,7741511173789803365) + buf_set_u64(b,576,6874026254755263232) + buf_set_u64(b,584,8863205491621324146) + buf_set_u64(b,592,8025245689794687010) + buf_set_u64(b,600,7310875412651450987) + buf_set_u64(b,608,3170645684082796032) + buf_set_u64(b,616,2481042986073682466) + buf_set_u64(b,624,7449272831591850554) + buf_set_u64(b,632,2482453668317126501);
/// Initializes status-contract string pool word iw4.
effect(mmap) fn fg_sc_iw4(b:int) -> int =
  buf_set_u64(b,640,3170653350751240250) + buf_set_u64(b,648,6874026254755263266) + buf_set_u64(b,656,8296241843056831343) + buf_set_u64(b,664,7310010034492367717) + buf_set_u64(b,672,9634068764259169) + buf_set_u64(b,680,8029762485987474722) + buf_set_u64(b,688,7578828596994649446) + buf_set_u64(b,696,8070560936200599150) + buf_set_u64(b,704,7022364357806747506) + buf_set_u64(b,712,8030606727631026804) + buf_set_u64(b,720,3271424703783239794) + buf_set_u64(b,728,8459841966102048622) + buf_set_u64(b,736,8029762485994283372) + buf_set_u64(b,744,8458716071579954534) + buf_set_u64(b,752,7233190455505937778) + buf_set_u64(b,760,8029762485993174113) + buf_set_u64(b,768,7956017156253887846) + buf_set_u64(b,776,8533873987828002151) + buf_set_u64(b,784,21197486356524129) + buf_set_u64(b,792,7309955123385495145);
/// Initializes status-contract string pool word iw5.
effect(mmap) fn fg_sc_iw5(b:int) -> int =
  buf_set_u64(b,800,8245935278387979361) + buf_set_u64(b,808,27423355051406080) + buf_set_u64(b,816,7578820870415082355) + buf_set_u64(b,824,8502906500428166766) + buf_set_u64(b,832,6873730434638377573) + buf_set_u64(b,840,8502905448312042593) + buf_set_u64(b,848,3270850732741980773) + buf_set_u64(b,856,8533873987609782644) + buf_set_u64(b,864,8391725632545451105) + buf_set_u64(b,872,7308613717990929013) + buf_set_u64(b,880,7309905628047176819) + buf_set_u64(b,888,8385531418061534323) + buf_set_u64(b,896,3630297617774503282) + buf_set_u64(b,904,7598263538817185333) + buf_set_u64(b,912,8534149106245858149) + buf_set_u64(b,920,8314045561162003045) + buf_set_u64(b,928,7598805550878845299) + buf_set_u64(b,936,8313491433197694575) + buf_set_u64(b,944,8314605285845069157) + buf_set_u64(b,952,32766990002383104);
/// Initializes status-contract string pool word iw6.
effect(mmap) fn fg_sc_iw6(b:int) -> int =
  buf_set_u64(b,960,7815265288380969830) + buf_set_u64(b,968,7810759081709231980) + buf_set_u64(b,976,7310291548072670309) + buf_set_u64(b,984,6877950360500986221) + buf_set_u64(b,992,6874584755139930466) + buf_set_u64(b,1000,8390044913286277999) + buf_set_u64(b,1008,8243109524985306981) + buf_set_u64(b,1016,8531350823424779636) + buf_set_u64(b,1024,6873730434638377573) + buf_set_u64(b,1032,8031170915056187746) + buf_set_u64(b,1040,8751166313054889330) + buf_set_u64(b,1048,7021802829469676656) + buf_set_u64(b,1056,7813865678663808099) + buf_set_u64(b,1064,8242558188539704421) + buf_set_u64(b,1072,7882832476880729185) + buf_set_u64(b,1080,7164779507598325359) + buf_set_u64(b,1088,3271148683314359663) + buf_set_u64(b,1096,7308216735271711344) + buf_set_u64(b,1104,7162256322038292839) + buf_set_u64(b,1112,8386676065534439023);
/// Initializes status-contract string pool word iw7.
effect(mmap) fn fg_sc_iw7(b:int) -> int =
  buf_set_u64(b,1120,7594316270551262309) + buf_set_u64(b,1128,7020394290780923758) + buf_set_u64(b,1136,7308327775493448564) + buf_set_u64(b,1144,7162256321854531956) + buf_set_u64(b,1152,7236837521620234863) + buf_set_u64(b,1160,7886763290089975401) + buf_set_u64(b,1168,28262948143330401) + buf_set_u64(b,1176,7017453140230368355) + buf_set_u64(b,1184,8030867449747698544) + buf_set_u64(b,1192,8097862458341028469) + buf_set_u64(b,1200,7955998163841348979) + buf_set_u64(b,1208,7809653166218045796) + buf_set_u64(b,1216,7022922066944025973) + buf_set_u64(b,1224,8318255589589543276) + buf_set_u64(b,1232,8029762486748408949) + buf_set_u64(b,1240,7956000642103913830) + buf_set_u64(b,1248,8386104323598003559) + buf_set_u64(b,1256,7308323448088979555);
/// Initializes status-contract state/constants (strs).
effect(mmap) fn fg_sc_init_strs(b:int) -> int = fg_sc_iw0(b) + fg_sc_iw1(b) + fg_sc_iw2(b) + fg_sc_iw3(b) + fg_sc_iw4(b) + fg_sc_iw5(b) + fg_sc_iw6(b) + fg_sc_iw7(b);

// Native pure-GS zero-libc --status-contract (status_contract.py parity)
// =========================================================================

/// Matches status-contract CLI flag (lit).
effect(mmap) fn fg_sc_eq_lit(p:int, s:int, slen:int) -> int =
  let plen = fg_ugrd_cstr_len(p) in
  plen != slen ? 0 : (
    let cfg = p in
    fg_ugrd_mem_eq(p, s, slen, cfg + (0))
  );

/// Matches status-contract CLI flag (str).
effect(mmap) fn fg_sc_eq_str(a:int, al:int, b:int, bl:int, scfg:int) -> int = al != bl ? 0 : (al == 0 ? 1 : fg_ugrd_mem_eq(a, b, al, scfg));

/// Performs status-contract operation (lower b).
effect(mmap) fn fg_sc_lower_b(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;

/// Iterate step for status-contract (eq ci).
effect(mmap) fn fg_sc_eq_ci_step(ok:int, i:int, cfg:int) -> int =
  ok == 0 ? 0 : (
    let a = buf_u64(cfg, 0) in let b = buf_u64(cfg, 8) in
    fg_sc_lower_b(fg_ub(a, i)) == fg_sc_lower_b(fg_ub(b, i)) ? 1 : 0
  );

/// Matches status-contract CLI flag (ci).
effect(mmap) fn fg_sc_eq_ci(a:int, al:int, b:int, bl:int, cfg:int) -> int =
  al != bl ? 0 : (
    al == 0 ? 1 : (
      let _c = buf_set_u64(cfg, 0, a) + buf_set_u64(cfg, 8, b) in
      iterate(fg_sc_eq_ci_step, al, 1, cfg + (_c & 0))
    )
  );

/// Performs status-contract operation (is hex b).
effect(mmap) fn fg_sc_is_hex_b(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;

/// Iterate step for status-contract (is hex).
effect(mmap) fn fg_sc_is_hex_step(ok:int, i:int, p:int) -> int = ok == 0 ? 0 : fg_sc_is_hex_b(fg_ub(p, i));

/// Performs status-contract operation (is hex).
effect(mmap) fn fg_sc_is_hex(p:int, plen:int, want:int) -> int = plen != want ? 0 : iterate(fg_sc_is_hex_step, want, 1, p);

/// Matches NUL-terminated CLI flag for sc.
effect(mmap) fn fg_eq_sc(p:int) -> int =
  fg_ugrd_cstr_len(p) == 17 &&
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==115 && fg_ub(p,3)==116 &&
  fg_ub(p,4)==97 && fg_ub(p,5)==116 && fg_ub(p,6)==117 && fg_ub(p,7)==115 &&
  fg_ub(p,8)==45 && fg_ub(p,9)==99 && fg_ub(p,10)==111 && fg_ub(p,11)==110 &&
  fg_ub(p,12)==116 && fg_ub(p,13)==114 && fg_ub(p,14)==97 && fg_ub(p,15)==99 &&
  fg_ub(p,16)==116 ? 1 : 0;

/// Matches NUL-terminated CLI flag for sc chk.
effect(mmap) fn fg_eq_sc_chk(p:int) -> int =
  fg_ugrd_cstr_len(p) == 28 &&
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==115 && fg_ub(p,3)==116 &&
  fg_ub(p,4)==97 && fg_ub(p,5)==116 && fg_ub(p,6)==117 && fg_ub(p,7)==115 &&
  fg_ub(p,8)==45 && fg_ub(p,9)==99 && fg_ub(p,10)==111 && fg_ub(p,11)==110 &&
  fg_ub(p,12)==116 && fg_ub(p,13)==114 && fg_ub(p,14)==97 && fg_ub(p,15)==99 &&
  fg_ub(p,16)==116 && fg_ub(p,17)==45 && fg_ub(p,18)==99 && fg_ub(p,19)==104 &&
  fg_ub(p,20)==101 && fg_ub(p,21)==99 && fg_ub(p,22)==107 && fg_ub(p,23)==45 &&
  fg_ub(p,24)==112 && fg_ub(p,25)==97 && fg_ub(p,26)==116 && fg_ub(p,27)==104 ? 1 : 0;

/// Matches NUL-terminated CLI flag for sc proof.
effect(mmap) fn fg_eq_sc_proof(p:int) -> int =
  fg_ugrd_cstr_len(p) == 7 &&
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==112 && fg_ub(p,3)==114 &&
  fg_ub(p,4)==111 && fg_ub(p,5)==111 && fg_ub(p,6)==102 ? 1 : 0;

/// Matches NUL-terminated CLI flag for sc manifest.
effect(mmap) fn fg_eq_sc_manifest(p:int) -> int =
  fg_ugrd_cstr_len(p) == 10 &&
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==109 && fg_ub(p,3)==97 &&
  fg_ub(p,4)==110 && fg_ub(p,5)==105 && fg_ub(p,6)==102 && fg_ub(p,7)==101 &&
  fg_ub(p,8)==115 && fg_ub(p,9)==116 ? 1 : 0;

/// Matches NUL-terminated CLI flag for sc expected.
effect(mmap) fn fg_eq_sc_expected(p:int) -> int =
  fg_ugrd_cstr_len(p) == 15 &&
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==101 && fg_ub(p,3)==120 &&
  fg_ub(p,4)==112 && fg_ub(p,5)==101 && fg_ub(p,6)==99 && fg_ub(p,7)==116 &&
  fg_ub(p,8)==101 && fg_ub(p,9)==100 && fg_ub(p,10)==45 && fg_ub(p,11)==106 &&
  fg_ub(p,12)==115 && fg_ub(p,13)==111 && fg_ub(p,14)==110 ? 1 : 0;

/// Matches NUL-terminated CLI flag for sc maxh.
effect(mmap) fn fg_eq_sc_maxh(p:int) -> int =
  fg_ugrd_cstr_len(p) == 11 &&
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==109 && fg_ub(p,3)==97 &&
  fg_ub(p,4)==120 && fg_ub(p,5)==45 && fg_ub(p,6)==104 && fg_ub(p,7)==111 &&
  fg_ub(p,8)==117 && fg_ub(p,9)==114 && fg_ub(p,10)==115 ? 1 : 0;

/// Matches NUL-terminated CLI flag for sc skew.
effect(mmap) fn fg_eq_sc_skew(p:int) -> int =
  fg_ugrd_cstr_len(p) == 25 &&
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==109 && fg_ub(p,3)==97 &&
  fg_ub(p,4)==120 && fg_ub(p,5)==45 && fg_ub(p,6)==102 && fg_ub(p,7)==117 &&
  fg_ub(p,8)==116 && fg_ub(p,9)==117 && fg_ub(p,10)==114 && fg_ub(p,11)==101 &&
  fg_ub(p,12)==45 && fg_ub(p,13)==115 && fg_ub(p,14)==107 && fg_ub(p,15)==101 &&
  fg_ub(p,16)==119 && fg_ub(p,17)==45 && fg_ub(p,18)==115 && fg_ub(p,19)==101 &&
  fg_ub(p,20)==99 && fg_ub(p,21)==111 && fg_ub(p,22)==110 && fg_ub(p,23)==100 &&
  fg_ub(p,24)==115 ? 1 : 0;

/// Performs status-contract operation (json flag).
effect(mmap) fn fg_sc_json_flag(p:int) -> int =
  fg_ugrd_cstr_len(p) == 6 &&
  fg_ub(p,0)==45 && fg_ub(p,1)==45 && fg_ub(p,2)==106 && fg_ub(p,3)==115 &&
  fg_ub(p,4)==111 && fg_ub(p,5)==110 ? 1 : 0;

// Path validation: non-empty, <=400 bytes, absolute '/', no control chars, no '..' segment
// cfg: [0]=p [8]=len [16]=bad
/// Iterate step for status-contract (pv).
effect(mmap) fn fg_sc_pv_step(st:int, i:int, cfg:int) -> int =
  st != 0 ? st : (
    let p = buf_u64(cfg, 0) in let n = buf_u64(cfg, 8) in let c = fg_ub(p, i) in
    c < 32 || c == 127 ? 1 : (
      c == 46 && i + 1 < n && fg_ub(p, i + 1) == 46 ? (
        let prev_sl = i == 0 || fg_ub(p, i - 1) == 47 ? 1 : 0 in let next_sl = i + 2 >= n || fg_ub(p, i + 2) == 47 ? 1 : 0 in
        prev_sl == 1 && next_sl == 1 ? 1 : 0
      ) : 0
    )
  );

/// Performs status-contract operation (path valid).
effect(mmap) fn fg_sc_path_valid(p:int, cfg:int) -> int =
  let n = fg_ugrd_cstr_len(p) in
  n <= 0 || n > 400 || fg_ub(p, 0) != 47 ? 0 : (
    let _c = buf_set_u64(cfg, 0, p) + buf_set_u64(cfg, 8, n) in
    iterate(fg_sc_pv_step, n, 0, cfg + (_c & 0)) == 0 ? 1 : 0
  );

// Secure root proof check via lstat:
// returns 0=OK, 1=stat error, 2=not regular (incl symlink), 3=insecure metadata (uid/gid/mode!=0600)
/// Performs status-contract operation (secure stat).
effect(mmap, fs_ro) fn fg_sc_secure_stat(path:int, sb:int) -> int =
  let lr = sys_lstat(path, sb) in
  lr != 0 ? 1 : (
    let mu = buf_u64(sb, 24) in let mode = mu & 4294967295 in let uid = (mu >> 32) & 4294967295 in let gid = buf_u64(sb, 32) & 4294967295 in
    (mode & 61440) != 32768 ? 2 : (
      (uid != 0 || gid != 0 || (mode & 511) != 384) ? 3 : 0
    )
  );

/// Validates target path for status-contract (fail-closed, NUL-terminated).
effect(mmap, fs_ro, write) fn fg_sc_check_path(raw:int, mem:int) -> int =
  let cfg = mem + 135168 in let sb = mem + 135680 in let pbuf = mem + 136192 in
  fg_sc_path_valid(raw, cfg) == 0 ? (
    let w = sys_write(1, "SC_CHECK=BLOCKED_PATH\n", 22) in 78 + (w & 0)
  ) : (
    let n = fg_ugrd_cstr_len(raw) in let _cp = fg_ugrd_cp(pbuf, 0, raw, n, cfg) in let _z = fg_sb(pbuf, n, 0) in let sr = fg_sc_secure_stat(pbuf + ((_cp + _z) & 0), sb) in
    sr == 1 ? (let w = sys_write(1, "SC_CHECK=STAT_FAIL\n", 19) in 79 + (w & 0)) : (
      sr == 2 ? (let w = sys_write(1, "SC_CHECK=NOT_REGULAR\n", 21) in 78 + (w & 0)) : (
        sr == 3 ? (let w = sys_write(1, "SC_CHECK=INSECURE_META\n", 23) in 78 + (w & 0)) : (
          let w = sys_write(1, "SC_CHECK=SAFE\n", 14) in 0 + (w & 0)
        )
      )
    )
  );

// Depth-1 JSON object key lookup.
// Scans buf[s..e) starting at '{' (or skips ws to '{').
// cfg: [0]=buf [8]=end [16]=depth [24]=instr [32]=esc [40]=key_p [48]=key_l [56]=out_val [64]=done [72]=scfg [80]=ks
/// Iterate step for status-contract (kv).
effect(mmap) fn fg_sc_kv_step(pos:int, i:int, cfg:int) -> int =
  buf_u64(cfg, 64) != 0 ? pos : (
    let e = buf_u64(cfg, 8) in
    pos >= e ? (let _d = buf_set_u64(cfg, 64, 1) in pos + (_d & 0)) : (
      let buf = buf_u64(cfg, 0) in let instr = buf_u64(cfg, 24) in let esc = buf_u64(cfg, 32) in let dep = buf_u64(cfg, 16) in let c = fg_ub(buf, pos) in
      instr == 1 ? (
        esc == 1 ? (let _x = buf_set_u64(cfg, 32, 0) in pos + 1 + (_x & 0)) : (
          c == 92 ? (let _x = buf_set_u64(cfg, 32, 1) in pos + 1 + (_x & 0)) : (
            c == 34 ? (
              let _x = buf_set_u64(cfg, 24, 0) in let ks = buf_u64(cfg, 80) in
              ks >= 0 && dep == 1 ? (
                let kl = pos - ks in let _rk = buf_set_u64(cfg, 80, 0 - 1) in let kp = buf_u64(cfg, 40) in let wantl = buf_u64(cfg, 48) in let scfg = buf_u64(cfg, 72) in let np = fg_ugrd_skip_ws(buf, pos + 1, e, scfg) in
                np < e && fg_ub(buf, np) == 58 ? (
                  kl == wantl && fg_ugrd_mem_eq(buf + ks, kp, kl, scfg) == 1 ? (
                    let vp = fg_ugrd_skip_ws(buf, np + 1, e, scfg) in let _ov = buf_set_u64(cfg, 56, vp) + buf_set_u64(cfg, 64, 1) in
                    vp + ((_x + _rk + _ov) & 0)
                  ) : pos + 1 + ((_x + _rk) & 0)
                ) : pos + 1 + ((_x + _rk) & 0)
              ) : pos + 1 + (_x & 0)
            ) : pos + 1
          )
        )
      ) : (
        c == 34 ? (
          let _x = buf_set_u64(cfg, 24, 1) + buf_set_u64(cfg, 32, 0) +
                   buf_set_u64(cfg, 80, dep == 1 ? pos + 1 : 0 - 1) in
          pos + 1 + (_x & 0)
        ) : (
          (c == 123 || c == 91) ? (
            let _x = buf_set_u64(cfg, 16, dep + 1) in
            pos + 1 + (_x & 0)
          ) : (
            (c == 125 || c == 93) ? (
              dep <= 1 ? (let _x = buf_set_u64(cfg, 64, 1) in pos + (_x & 0)) : (
                let _x = buf_set_u64(cfg, 16, dep - 1) in
                pos + 1 + (_x & 0)
              )
            ) : pos + 1
          )
        )
      )
    )
  );

/// Finds kv in status-contract input buffer.
effect(mmap) fn fg_sc_find_kv(buf:int, s:int, e:int, kp:int, kl:int, cfg:int, scfg:int) -> int =
  let p0 = fg_ugrd_skip_ws(buf, s, e, scfg) in
  p0 >= e || fg_ub(buf, p0) != 123 ? (0 - 1) : (
    let _c = buf_set_u64(cfg, 0, buf) + buf_set_u64(cfg, 8, e) +
             buf_set_u64(cfg, 16, 1) + buf_set_u64(cfg, 24, 0) +
             buf_set_u64(cfg, 32, 0) + buf_set_u64(cfg, 40, kp) +
             buf_set_u64(cfg, 48, kl) + buf_set_u64(cfg, 56, 0 - 1) +
             buf_set_u64(cfg, 64, 0) + buf_set_u64(cfg, 72, scfg) +
             buf_set_u64(cfg, 80, 0 - 1) in
    let _it = iterate(fg_sc_kv_step, 131072, p0 + 1, cfg + (_c & 0)) in
    buf_u64(cfg, 56) + (_it & 0)
  );

// Match closing ']' or '}' starting at buf[pos] ('[' or '{'). Returns index AFTER closing delim, or -1.
// cfg: [0]=buf [8]=end [16]=depth [24]=instr [32]=esc [40]=open [48]=close [56]=res [64]=done
/// Iterate step for status-contract (md).
effect(mmap) fn fg_sc_md_step(pos:int, i:int, cfg:int) -> int =
  buf_u64(cfg, 64) != 0 ? pos : (
    let e = buf_u64(cfg, 8) in
    pos >= e ? (let _x = buf_set_u64(cfg, 64, 1) in pos + (_x & 0)) : (
      let buf = buf_u64(cfg, 0) in let instr = buf_u64(cfg, 24) in let esc = buf_u64(cfg, 32) in let c = fg_ub(buf, pos) in
      instr == 1 ? (
        esc == 1 ? (let _x = buf_set_u64(cfg, 32, 0) in pos + 1 + (_x & 0)) : (
          c == 92 ? (let _x = buf_set_u64(cfg, 32, 1) in pos + 1 + (_x & 0)) : (
            c == 34 ? (let _x = buf_set_u64(cfg, 24, 0) in pos + 1 + (_x & 0)) : pos + 1
          )
        )
      ) : (
        c == 34 ? (let _x = buf_set_u64(cfg, 24, 1) + buf_set_u64(cfg, 32, 0) in pos + 1 + (_x & 0)) : (
          c == buf_u64(cfg, 40) ? (let _x = buf_set_u64(cfg, 16, buf_u64(cfg, 16) + 1) in pos + 1 + (_x & 0)) : (
            c == buf_u64(cfg, 48) ? (
              let d = buf_u64(cfg, 16) - 1 in
              d == 0 ? (let _x = buf_set_u64(cfg, 56, pos + 1) + buf_set_u64(cfg, 64, 1) in pos + 1 + (_x & 0)) :
              (let _x = buf_set_u64(cfg, 16, d) in pos + 1 + (_x & 0))
            ) : pos + 1
          )
        )
      )
    )
  );

/// Performs status-contract operation (match delim).
effect(mmap) fn fg_sc_match_delim(buf:int, s:int, e:int, op:int, cl:int, cfg:int) -> int =
  s >= e || fg_ub(buf, s) != op ? (0 - 1) : (
    let _c = buf_set_u64(cfg, 0, buf) + buf_set_u64(cfg, 8, e) +
             buf_set_u64(cfg, 16, 1) + buf_set_u64(cfg, 24, 0) +
             buf_set_u64(cfg, 32, 0) + buf_set_u64(cfg, 40, op) +
             buf_set_u64(cfg, 48, cl) + buf_set_u64(cfg, 56, 0 - 1) +
             buf_set_u64(cfg, 64, 0) in
    let _it = iterate(fg_sc_md_step, 131072, s + 1, cfg + (_c & 0)) in
    buf_u64(cfg, 56) + (_it & 0)
  );

// Typed JSON readers
/// Performs status-contract operation (get bool).
effect(mmap) fn fg_sc_get_bool(buf:int, s:int, e:int, kp:int, kl:int, cfg:int, scfg:int) -> int =
  let vp = fg_sc_find_kv(buf, s, e, kp, kl, cfg, scfg) in
  vp < 0 ? (0 - 1) : (
    vp + 4 <= e && fg_ub(buf,vp)==116 && fg_ub(buf,vp+1)==114 && fg_ub(buf,vp+2)==117 && fg_ub(buf,vp+3)==101 ? 1 : (
      vp + 5 <= e && fg_ub(buf,vp)==102 && fg_ub(buf,vp+1)==97 && fg_ub(buf,vp+2)==108 && fg_ub(buf,vp+3)==115 && fg_ub(buf,vp+4)==101 ? 0 : (0 - 1)
    )
  );

// Parse JSON string at vp into dst (max 1000). Returns length or -1 if not a string.
// cfg: [0]=buf [8]=e [16]=dst [24]=esc [32]=done [40]=len
/// Iterate step for status-contract (rstr).
effect(mmap) fn fg_sc_rstr_step(pos:int, i:int, cfg:int) -> int =
  buf_u64(cfg, 32) != 0 ? pos : (
    let e = buf_u64(cfg, 8) in
    pos >= e ? (let _x = buf_set_u64(cfg, 40, 0 - 1) + buf_set_u64(cfg, 32, 1) in pos + (_x & 0)) : (
      let buf = buf_u64(cfg, 0) in let dst = buf_u64(cfg, 16) in let esc = buf_u64(cfg, 24) in let ln = buf_u64(cfg, 40) in let c = fg_ub(buf, pos) in
      esc == 1 ? (
        let nc = c == 110 ? 10 : (c == 114 ? 13 : (c == 116 ? 9 : c)) in let _w = ln < 1000 ? fg_sb(dst, ln, nc) : 0 in let _x = buf_set_u64(cfg, 24, 0) + buf_set_u64(cfg, 40, ln + (ln < 1000 ? 1 : 0)) in
        pos + 1 + ((_w + _x) & 0)
      ) : (
        c == 92 ? (let _x = buf_set_u64(cfg, 24, 1) in pos + 1 + (_x & 0)) : (
          c == 34 ? (let _x = buf_set_u64(cfg, 32, 1) in pos + 1 + (_x & 0)) : (
            let _w = ln < 1000 ? fg_sb(dst, ln, c) : 0 in let _x = buf_set_u64(cfg, 40, ln + (ln < 1000 ? 1 : 0)) in
            pos + 1 + ((_w + _x) & 0)
          )
        )
      )
    )
  );

/// Performs status-contract operation (get str).
effect(mmap) fn fg_sc_get_str(buf:int, s:int, e:int, kp:int, kl:int, dst:int, cfg:int, scfg:int) -> int =
  let vp = fg_sc_find_kv(buf, s, e, kp, kl, cfg, scfg) in
  vp < 0 || vp >= e || fg_ub(buf, vp) != 34 ? (0 - 1) : (
    let _c = buf_set_u64(cfg, 0, buf) + buf_set_u64(cfg, 8, e) +
             buf_set_u64(cfg, 16, dst) + buf_set_u64(cfg, 24, 0) +
             buf_set_u64(cfg, 32, 0) + buf_set_u64(cfg, 40, 0) in
    let _it = iterate(fg_sc_rstr_step, 2048, vp + 1, cfg + (_c & 0)) in
    buf_u64(cfg, 40) + (_it & 0)
  );

// Strict JSON integer parser (no bool/string/float). Returns 1 if valid int (value stored at out_v), else 0.
// cfg: [0]=buf [8]=e [16]=val [24]=cnt [32]=bad [40]=done
/// Iterate step for status-contract (pint).
effect(mmap) fn fg_sc_pint_step(pos:int, i:int, cfg:int) -> int =
  buf_u64(cfg, 40) != 0 ? pos : (
    let e = buf_u64(cfg, 8) in
    pos >= e ? (let _x = buf_set_u64(cfg, 40, 1) in pos + (_x & 0)) : (
      let c = fg_ub(buf_u64(cfg, 0), pos) in
      c >= 48 && c <= 57 ? (
        let _x = buf_set_u64(cfg, 16, buf_u64(cfg, 16) * 10 + (c - 48)) +
                 buf_set_u64(cfg, 24, buf_u64(cfg, 24) + 1) in
        pos + 1 + (_x & 0)
      ) : (
        (c == 46 || c == 101 || c == 69) ? (
          let _x = buf_set_u64(cfg, 32, 1) + buf_set_u64(cfg, 40, 1) in pos + (_x & 0)
        ) : (
          let _x = buf_set_u64(cfg, 40, 1) in pos + (_x & 0)
        )
      )
    )
  );

/// Performs status-contract operation (get int).
effect(mmap) fn fg_sc_get_int(buf:int, s:int, e:int, kp:int, kl:int, out_v:int, cfg:int, scfg:int) -> int =
  let vp = fg_sc_find_kv(buf, s, e, kp, kl, cfg, scfg) in
  vp < 0 || vp >= e ? 0 : (
    let neg = fg_ub(buf, vp) == 45 ? 1 : 0 in let p0 = vp + neg in
    p0 >= e || fg_ub(buf, p0) < 48 || fg_ub(buf, p0) > 57 ? 0 : (
      let _c = buf_set_u64(cfg, 0, buf) + buf_set_u64(cfg, 8, e) +
               buf_set_u64(cfg, 16, 0) + buf_set_u64(cfg, 24, 0) +
               buf_set_u64(cfg, 32, 0) + buf_set_u64(cfg, 40, 0) in
      let _it = iterate(fg_sc_pint_step, 24, p0, cfg + (_c & 0)) in
      buf_u64(cfg, 32) != 0 || buf_u64(cfg, 24) == 0 ? 0 : (
        let v = neg == 1 ? (0 - buf_u64(cfg, 16)) : buf_u64(cfg, 16) in let _w = buf_set_u64(out_v, 0, v) in
        1 + ((_it + _w) & 0)
      )
    )
  );

// Also accept numeric string (Python int(d.get('retention_days')) accepts int or numeric str)
/// Performs status-contract operation (get int or str).
effect(mmap) fn fg_sc_get_int_or_str(buf:int, s:int, e:int, kp:int, kl:int, out_v:int, tmp:int, cfg:int, scfg:int) -> int =
  let r0 = fg_sc_get_int(buf, s, e, kp, kl, out_v, cfg, scfg) in
  r0 == 1 ? 1 : (
    let sl = fg_sc_get_str(buf, s, e, kp, kl, tmp, cfg, scfg) in
    sl <= 0 ? 0 : (
      let neg = fg_ub(tmp, 0) == 45 ? 1 : 0 in let p0 = neg in
      p0 >= sl ? 0 : (
        let _c = buf_set_u64(cfg, 0, tmp) + buf_set_u64(cfg, 8, sl) +
                 buf_set_u64(cfg, 16, 0) + buf_set_u64(cfg, 24, 0) +
                 buf_set_u64(cfg, 32, 0) + buf_set_u64(cfg, 40, 0) in
        let _it = iterate(fg_sc_pint_step, 24, p0, cfg + (_c & 0)) in
        buf_u64(cfg, 32) != 0 || buf_u64(cfg, 24) != (sl - p0) ? 0 : (
          let v = neg == 1 ? (0 - buf_u64(cfg, 16)) : buf_u64(cfg, 16) in let _w = buf_set_u64(out_v, 0, v) in
          1 + ((_it + _w) & 0)
        )
      )
    )
  );

// Returns 1 if value is object and stores [s, e) in out_se (16 bytes).
/// Performs status-contract operation (get obj).
effect(mmap) fn fg_sc_get_obj(buf:int, s:int, e:int, kp:int, kl:int, out_se:int, cfg:int, scfg:int) -> int =
  let vp = fg_sc_find_kv(buf, s, e, kp, kl, cfg, scfg) in
  vp < 0 || vp >= e || fg_ub(buf, vp) != 123 ? 0 : (
    let en = fg_sc_match_delim(buf, vp, e, 123, 125, cfg) in
    en < 0 ? 0 : (
      let _w = buf_set_u64(out_se, 0, vp) + buf_set_u64(out_se, 8, en) in
      1 + (_w & 0)
    )
  );

// Returns 1 if value is array and stores [s, e) in out_se (16 bytes).
/// Performs status-contract operation (get arr).
effect(mmap) fn fg_sc_get_arr(buf:int, s:int, e:int, kp:int, kl:int, out_se:int, cfg:int, scfg:int) -> int =
  let vp = fg_sc_find_kv(buf, s, e, kp, kl, cfg, scfg) in
  vp < 0 || vp >= e || fg_ub(buf, vp) != 91 ? 0 : (
    let en = fg_sc_match_delim(buf, vp, e, 91, 93, cfg) in
    en < 0 ? 0 : (
      let _w = buf_set_u64(out_se, 0, vp) + buf_set_u64(out_se, 8, en) in
      1 + (_w & 0)
    )
  );

// Read decimal digits of fixed width w starting at p[off]
/// Performs status-contract operation (dec n).
effect(mmap) fn fg_sc_dec_n(p:int, off:int, w:int) -> int =
  w == 2 ? (
    let a = fg_ub(p, off) in let b = fg_ub(p, off + 1) in
    a >= 48 && a <= 57 && b >= 48 && b <= 57 ? (a - 48) * 10 + (b - 48) : (0 - 1)
  ) : (
    let a = fg_ub(p, off) in let b = fg_ub(p, off + 1) in let c = fg_ub(p, off + 2) in let d = fg_ub(p, off + 3) in
    a >= 48 && a <= 57 && b >= 48 && b <= 57 && c >= 48 && c <= 57 && d >= 48 && d <= 57 ?
      (a - 48) * 1000 + (b - 48) * 100 + (c - 48) * 10 + (d - 48) : (0 - 1)
  );

// Howard Hinnant days_from_civil(y, m, d) for Unix epoch (1970-01-01 = 0)
/// Performs status-contract operation (days from civil).
effect(mmap) fn fg_sc_days_from_civil(y0:int, m0:int, d:int) -> int =
  let y = m0 <= 2 ? y0 - 1 : y0 in let era = y >= 0 ? (y / 400) : ((y - 399) / 400) in let yoe = y - era * 400 in let mp = m0 > 2 ? m0 - 3 : m0 + 9 in
  let doy = (153 * mp + 2) / 5 + d - 1 in let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy in
  era * 146097 + doe - 719468;

// Parse ISO-8601 UTC timestamp string p[0..n) -> epoch seconds, or -1 if invalid
/// Performs status-contract operation (skip frac).
effect(mmap) fn fg_sc_skip_frac(pos:int, i:int, cfg:int) -> int =
  let n = buf_u64(cfg, 8) in
  pos >= n ? pos : (
    let c = fg_ub(buf_u64(cfg, 0), pos) in
    c >= 48 && c <= 57 ? pos + 1 : pos
  );

/// Parses iso utc for status-contract.
effect(mmap) fn fg_sc_parse_iso_utc(p:int, n:int, cfg:int) -> int =
  n < 19 ? (0 - 1) : (
    let y = fg_sc_dec_n(p, 0, 4) in let mo = fg_sc_dec_n(p, 5, 2) in let da = fg_sc_dec_n(p, 8, 2) in let sep = fg_ub(p, 10) in
    let hh = fg_sc_dec_n(p, 11, 2) in let mi = fg_sc_dec_n(p, 14, 2) in let ss = fg_sc_dec_n(p, 17, 2) in
    fg_ub(p, 4) != 45 || fg_ub(p, 7) != 45 || (sep != 84 && sep != 116 && sep != 32) ||
    fg_ub(p, 13) != 58 || fg_ub(p, 16) != 58 ||
    y < 1970 || mo < 1 || mo > 12 || da < 1 || da > 31 ||
    hh < 0 || hh > 23 || mi < 0 || mi > 59 || ss < 0 || ss > 59 ? (0 - 1) : (
      let base = fg_sc_days_from_civil(y, mo, da) * 86400 + hh * 3600 + mi * 60 + ss in let _c = buf_set_u64(cfg, 0, p) + buf_set_u64(cfg, 8, n) in
      let tzp = (n > 19 && fg_ub(p, 19) == 46) ? iterate(fg_sc_skip_frac, 12, 20, cfg + (_c & 0)) : 19 in
      tzp >= n ? base : (
        let tc = fg_ub(p, tzp) in
        tc == 90 || tc == 122 ? (tzp + 1 == n ? base : (0 - 1)) : (
          (tc == 43 || tc == 45) && tzp + 6 <= n && fg_ub(p, tzp + 3) == 58 ? (
            let oh = fg_sc_dec_n(p, tzp + 1, 2) in let om = fg_sc_dec_n(p, tzp + 4, 2) in
            oh < 0 || om < 0 || oh > 23 || om > 59 ? (0 - 1) : (
              let off = oh * 3600 + om * 60 in
              tc == 43 ? (base - off) : (base + off)
            )
          ) : (0 - 1)
        )
      )
    )
  );

// Check if string is in allowed recovery_classification set:
// 1=dirty-git, 2=unique-git, 3=unknown-provenance, 4=mail-migration, 5=myvpn-cache, 6=trading-candidate, 0=invalid
/// Performs status-contract operation (class id).
effect(mmap) fn fg_sc_class_id(p:int, n:int) -> int =
  n == 9 && fg_ub(p,0)==100 && fg_ub(p,1)==105 && fg_ub(p,2)==114 && fg_ub(p,3)==116 && fg_ub(p,4)==121 && fg_ub(p,5)==45 && fg_ub(p,6)==103 && fg_ub(p,7)==105 && fg_ub(p,8)==116 ? 1 : (
  n == 10 && fg_ub(p,0)==117 && fg_ub(p,1)==110 && fg_ub(p,2)==105 && fg_ub(p,3)==113 && fg_ub(p,4)==117 && fg_ub(p,5)==101 && fg_ub(p,6)==45 && fg_ub(p,7)==103 && fg_ub(p,8)==105 && fg_ub(p,9)==116 ? 2 : (
  n == 18 && fg_ub(p,0)==117 && fg_ub(p,1)==110 && fg_ub(p,2)==107 && fg_ub(p,3)==110 && fg_ub(p,4)==111 && fg_ub(p,5)==119 && fg_ub(p,6)==110 && fg_ub(p,7)==45 && fg_ub(p,8)==112 && fg_ub(p,9)==114 && fg_ub(p,10)==111 && fg_ub(p,11)==118 && fg_ub(p,12)==101 && fg_ub(p,13)==110 && fg_ub(p,14)==97 && fg_ub(p,15)==110 && fg_ub(p,16)==99 && fg_ub(p,17)==101 ? 3 : (
  n == 14 && fg_ub(p,0)==109 && fg_ub(p,1)==97 && fg_ub(p,2)==105 && fg_ub(p,3)==108 && fg_ub(p,4)==45 && fg_ub(p,5)==109 && fg_ub(p,6)==105 && fg_ub(p,7)==103 && fg_ub(p,8)==114 && fg_ub(p,9)==97 && fg_ub(p,10)==116 && fg_ub(p,11)==105 && fg_ub(p,12)==111 && fg_ub(p,13)==110 ? 4 : (
  n == 11 && fg_ub(p,0)==109 && fg_ub(p,1)==121 && fg_ub(p,2)==118 && fg_ub(p,3)==112 && fg_ub(p,4)==110 && fg_ub(p,5)==45 && fg_ub(p,6)==99 && fg_ub(p,7)==97 && fg_ub(p,8)==99 && fg_ub(p,9)==104 && fg_ub(p,10)==101 ? 5 : (
  n == 17 && fg_ub(p,0)==116 && fg_ub(p,1)==114 && fg_ub(p,2)==97 && fg_ub(p,3)==100 && fg_ub(p,4)==105 && fg_ub(p,5)==110 && fg_ub(p,6)==103 && fg_ub(p,7)==45 && fg_ub(p,8)==99 && fg_ub(p,9)==97 && fg_ub(p,10)==110 && fg_ub(p,11)==100 && fg_ub(p,12)==105 && fg_ub(p,13)==100 && fg_ub(p,14)==97 && fg_ub(p,15)==116 && fg_ub(p,16)==101 ? 6 : 0)))));

// Helper to write small ASCII string literal bytes directly to buffer
/// Performs status-contract operation (cp lit).
effect(mmap) fn fg_sc_cp_lit(dst:int, off:int, s:int, sl:int, scfg:int) -> int = fg_ugrd_cp(dst, off, s, sl, scfg);

// Read file into buf (max cap-1). Returns bytes read >= 0, or -1 on error.
/// Performs status-contract operation (read file).
effect(mmap, fs_ro, openat, read, close) fn fg_sc_read_file(path:int, buf:int, cap:int, cfg:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) : (
    let n = fg_ugrd_read_all(fd, buf, cap - 1, cfg) in let _cl = sys_close(fd) in
    n + (_cl & 0)
  );

// Check single myvpn binding object buf[bs..be) against expected (if exp_n > 0)
/// Performs status-contract operation (myvpn row ok).
effect(mmap) fn fg_sc_myvpn_row_ok(buf:int, bs:int, be:int, mem:int, check_exp:int, ebuf:int, en:int) -> int =
  let strb = mem + 140800 in let cfg = mem + 135168 in let scfg = mem + 138240 in let s1 = mem + 131072 in let s2 = mem + 132096 in let ok_b = fg_sc_get_bool(buf, bs, be, (strb + 0), 2, cfg, scfg) in
  let sa_b = fg_sc_get_bool(buf, bs, be, (strb + 3), 28, cfg, scfg) in
  ok_b != 1 || sa_b == 0 ? 0 : (
    check_exp == 0 ? 1 : (
      let rs_l = fg_sc_get_str(buf, bs, be, (strb + 32), 6, s1, cfg, scfg) in let es_l = fg_sc_get_str(ebuf, 0, en, (strb + 39), 4, s2, cfg, scfg) in
      rs_l <= 0 || es_l <= 0 || fg_sc_eq_str(s1, rs_l, s2, es_l, scfg) == 0 ? 0 : (
        let ra_l = fg_sc_get_str(buf, bs, be, (strb + 44), 15, s1, cfg, scfg) in let ea_l = fg_sc_get_str(ebuf, 0, en, (strb + 60), 6, s2, cfg, scfg) in
        fg_sc_eq_str(s1, ra_l, s2, ea_l, scfg) == 0 ? 0 : (
          let rc_l = fg_sc_get_str(buf, bs, be, (strb + 67), 23, s1, cfg, scfg) in let ec_l = fg_sc_get_str(ebuf, 0, en, (strb + 91), 14, s2, cfg, scfg) in
          fg_sc_eq_str(s1, rc_l, s2, ec_l, scfg) == 0 ? 0 : (
            let rt_l = fg_sc_get_str(buf, bs, be, (strb + 106), 21, s1, cfg, scfg) in let et_l = fg_sc_get_str(ebuf, 0, en, (strb + 128), 6, s2, cfg, scfg) in
            let rts = rt_l > 0 ? fg_sc_parse_iso_utc(s1, rt_l, cfg) : (0 - 1) in let ets = et_l > 0 ? fg_sc_parse_iso_utc(s2, et_l, cfg) : (0 - 1) in
            (rts >= 0 && ets >= 0 && rts == ets) ? 1 : 0
          )
        )
      )
    )
  );

// Scan myvpn_batch_bindings array elements:
// cfg: [0]=buf [8]=arr_e [16]=mem [24]=check_exp [32]=ebuf [40]=en [48]=cnt [56]=all_ok [64]=any_exp [72]=done [80]=subcfg
/// Iterate step for status-contract (mv).
effect(mmap) fn fg_sc_mv_step(pos:int, i:int, cfg:int) -> int =
  buf_u64(cfg, 72) != 0 ? pos : (
    let ae = buf_u64(cfg, 8) in let buf = buf_u64(cfg, 0) in let sub = buf_u64(cfg, 80) in let p0 = fg_ugrd_skip_ws(buf, pos, ae, sub) in
    p0 >= ae || fg_ub(buf, p0) == 93 ? (let _x = buf_set_u64(cfg, 72, 1) in p0 + (_x & 0)) : (
      let p1 = fg_ub(buf, p0) == 44 ? fg_ugrd_skip_ws(buf, p0 + 1, ae, sub) : p0 in
      p1 >= ae || fg_ub(buf, p1) == 93 ? (let _x = buf_set_u64(cfg, 72, 1) in p1 + (_x & 0)) : (
        fg_ub(buf, p1) == 123 ? (
          let en = fg_sc_match_delim(buf, p1, ae, 123, 125, sub) in
          en < 0 ? (let _x = buf_set_u64(cfg, 56, 0) + buf_set_u64(cfg, 72, 1) in p1 + (_x & 0)) : (
            let mem = buf_u64(cfg, 16) in let _cnt = buf_set_u64(cfg, 48, buf_u64(cfg, 48) + 1) in
            let ok0 = fg_sc_myvpn_row_ok(buf, p1, en, mem, 0, 0, 0) in let _ak = ok0 == 0 ? buf_set_u64(cfg, 56, 0) : 0 in let ce = buf_u64(cfg, 24) in
            let _ex = ce == 1 && buf_u64(cfg, 64) == 0 ? (
              fg_sc_myvpn_row_ok(buf, p1, en, mem, 1, buf_u64(cfg, 32), buf_u64(cfg, 40)) == 1 ?
                buf_set_u64(cfg, 64, 1) : 0
            ) : 0 in
            en + ((_cnt + _ak + _ex) & 0)
          )
        ) : (p1 + 1)
      )
    )
  );

// Returns bitmask: bit0=non-empty & all ok, bit1=expected matched
/// Performs status-contract operation (check myvpn bindings).
effect(mmap) fn fg_sc_check_myvpn_bindings(pbuf:int, pn:int, mem:int, ebuf:int, en:int) -> int =
  let strb = mem + 140800 in let cfg = mem + 135168 in let scfg = mem + 138240 in let ase = mem + 138752 in let mcfg = mem + 138800 in let has_arr = fg_sc_get_arr(pbuf, 0, pn, (strb + 135), 20, ase, cfg, scfg) in
  has_arr == 1 ? (
    let arr_s = buf_u64(ase, 0) in let ae = buf_u64(ase, 8) in
    let _c = buf_set_u64(mcfg, 0, pbuf) + buf_set_u64(mcfg, 8, ae) +
             buf_set_u64(mcfg, 16, mem) + buf_set_u64(mcfg, 24, en > 0 ? 1 : 0) +
             buf_set_u64(mcfg, 32, ebuf) + buf_set_u64(mcfg, 40, en) +
             buf_set_u64(mcfg, 48, 0) + buf_set_u64(mcfg, 56, 1) +
             buf_set_u64(mcfg, 64, 0) + buf_set_u64(mcfg, 72, 0) +
             buf_set_u64(mcfg, 80, mem + 139000) in
    let _it = iterate(fg_sc_mv_step, 128, arr_s + 1, mcfg + (_c & 0)) in let cnt = buf_u64(mcfg, 48) in let all_ok = (cnt > 0 && buf_u64(mcfg, 56) == 1) ? 1 : 0 in let exp_ok = (en > 0 && buf_u64(mcfg, 64) == 1) ? 2 : 0 in
    all_ok + exp_ok + (_it & 0)
  ) : (
    let has_one = fg_sc_get_obj(pbuf, 0, pn, (strb + 156), 19, ase, cfg, scfg) in
    has_one == 0 ? 0 : (
      let os = buf_u64(ase, 0) in let oe = buf_u64(ase, 8) in let all_ok = fg_sc_myvpn_row_ok(pbuf, os, oe, mem, 0, 0, 0) == 1 ? 1 : 0 in
      let exp_ok = (en > 0 && fg_sc_myvpn_row_ok(pbuf, os, oe, mem, 1, ebuf, en) == 1) ? 2 : 0 in
      all_ok + exp_ok
    )
  );

// Check legacy_missing_manifest_binding contract
/// Performs status-contract operation (legacy ok).
effect(mmap) fn fg_sc_legacy_ok(pbuf:int, pn:int, mem:int, ebuf:int, en:int, mbuf:int, mn:int) -> int =
  let strb = mem + 140800 in let cfg = mem + 135168 in let scfg = mem + 138240 in let bse = mem + 138752 in
  let s1 = mem + 131072 in let s2 = mem + 132096 in let iv = mem + 139200 in let has_b = fg_sc_get_obj(pbuf, 0, pn, (strb + 176), 29, bse, cfg, scfg) in
  has_b == 0 ? 0 : (
    let bs = buf_u64(bse, 0) in let be = buf_u64(bse, 8) in
    fg_sc_get_bool(pbuf, bs, be, (strb + 0), 2, cfg, scfg) != 1 ? 0 : (
      fg_sc_get_bool(pbuf, bs, be, (strb + 208), 22, cfg, scfg) != 1 ||
      fg_sc_get_bool(pbuf, bs, be, (strb + 231), 30, cfg, scfg) != 1 ||
      fg_sc_get_bool(pbuf, bs, be, (strb + 262), 26, cfg, scfg) != 1 ||
      fg_sc_get_bool(pbuf, bs, be, (strb + 3), 28, cfg, scfg) != 1 ||
      fg_sc_get_bool(pbuf, bs, be, (strb + 289), 10, cfg, scfg) != 1 ||
      fg_sc_get_bool(pbuf, bs, be, (strb + 300), 16, cfg, scfg) != 1 ? 0 : (
        let rb_ok = fg_sc_get_int_or_str(pbuf, bs, be, (strb + 317), 12, iv, s1, cfg, scfg) in let rbytes = buf_u64(iv, 0) in
        let rd_ok = fg_sc_get_int_or_str(pbuf, bs, be, (strb + 330), 14, iv, s1, cfg, scfg) in let rdays = buf_u64(iv, 0) in
        rb_ok != 1 || rd_ok != 1 || rbytes <= 0 || rdays != 30 ? 0 : (
          let md_l = fg_sc_get_str(pbuf, bs, be, (strb + 345), 4, s1, cfg, scfg) in
          md_l != 26 || fg_ugrd_mem_eq(s1, (strb + 350), 26, scfg) != 1 ? 0 : (
            let ac_l = fg_sc_get_str(pbuf, bs, be, (strb + 44), 15, s1, cfg, scfg) in let cl_l = fg_sc_get_str(pbuf, bs, be, (strb + 67), 23, s2, cfg, scfg) in
            ac_l != 29 || fg_ugrd_mem_eq(s1, (strb + 377), 29, scfg) != 1 ||
            cl_l != 10 || fg_ugrd_mem_eq(s2, (strb + 407), 10, scfg) != 1 ? 0 : (
              let bmd5_l = fg_sc_get_str(pbuf, bs, be, (strb + 418), 10, s1, cfg, scfg) in let pmd5_l = fg_sc_get_str(pbuf, 0, pn, (strb + 418), 10, s2, cfg, scfg) in
              fg_sc_is_hex(s1, bmd5_l, 32) != 1 || fg_sc_eq_ci(s1, bmd5_l, s2, pmd5_l, scfg) != 1 ? 0 : (
                let bcid_l = fg_sc_get_str(pbuf, bs, be, (strb + 429), 10, s1, cfg, scfg) in let pcid_l = fg_sc_get_str(pbuf, 0, pn, (strb + 429), 10, s2, cfg, scfg) in
                bcid_l <= 0 || fg_sc_eq_str(s1, bcid_l, s2, pcid_l, scfg) != 1 ? 0 : (
                  let bsrc_l = fg_sc_get_str(pbuf, bs, be, (strb + 32), 6, s1, cfg, scfg) in let psrc_l = fg_sc_get_str(pbuf, 0, pn, (strb + 32), 6, s2, cfg, scfg) in
                  bsrc_l < 6 || fg_ub(s1,0)!=47 || fg_ub(s1,1)!=116 || fg_ub(s1,2)!=109 || fg_ub(s1,3)!=112 || fg_ub(s1,4)!=47 ||
                  fg_sc_eq_str(s1, bsrc_l, s2, psrc_l, scfg) != 1 ? 0 : (
                    let brem_l = fg_sc_get_str(pbuf, bs, be, (strb + 440), 6, s1, cfg, scfg) in let prem_l = fg_sc_get_str(pbuf, 0, pn, (strb + 440), 6, s2, cfg, scfg) in
                    brem_l <= 0 || fg_sc_eq_str(s1, brem_l, s2, prem_l, scfg) != 1 ? 0 : (
                      // Check manifest reconstruction binding if manifest present
                      let m_ok = mn <= 0 ? 1 : (
                        fg_sc_get_bool(mbuf, 0, mn, (strb + 447), 40, cfg, scfg) == 1 &&
                        fg_sc_get_bool(mbuf, 0, mn, (strb + 490), 24, cfg, scfg) == 1 ? (
                          let ms_ok = fg_sc_get_int(mbuf, 0, mn, (strb + 515), 21, iv, cfg, scfg) in let msv = buf_u64(iv, 0) in let mb_ok = fg_sc_get_int_or_str(mbuf, 0, mn, (strb + 317), 12, iv, s1, cfg, scfg) in let mbv = buf_u64(iv, 0) in
                          let md_ok = fg_sc_get_int_or_str(mbuf, 0, mn, (strb + 330), 14, iv, s1, cfg, scfg) in let mdv = buf_u64(iv, 0) in
                          ms_ok == 1 && msv == 1 && mb_ok == 1 && mbv == rbytes && md_ok == 1 && mdv == rdays ? 1 : 0
                        ) : 0
                      ) in
                      m_ok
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

// Emit JSON result line:
// {(strb + 537):true/false,(strb + 546):(strb + 553),(strb + 557):null|<int>,(strb + 567):true/false,(strb + 577):(strb + 553)}
/// Emits status-contract output (emit).
effect(mmap, write) fn fg_sc_emit(ob:int, ok:int, r_p:int, r_l:int, age_s:int, sec_ok:int, sr_p:int, sr_l:int, scfg:int) -> int =
  let strb = ob + 140800 in let o0 = fg_ugrd_cp(ob, 0, (strb + 591), 12, scfg) in let o1 = ok == 1 ? fg_ugrd_cp(ob, o0, (strb + 604), 4, scfg) : fg_ugrd_cp(ob, o0, (strb + 609), 5, scfg) in
  let o2 = fg_ugrd_cp(ob, o1, (strb + 615), 11, scfg) in let o3 = fg_ugrd_cp(ob, o2, r_p, r_l, scfg) in let o4 = fg_ugrd_cp(ob, o3, (strb + 627), 14, scfg) in
  let o5 = age_s < 0 ? fg_ugrd_cp(ob, o4, (strb + 642), 4, scfg) : (
    let ah = age_s / 3600 in let ad = ((age_s % 3600) * 10) / 3600 in let q0 = fg_wr_dec(ob, o4, ah) in let _dot = fg_sb(ob, q0, 46) in
    fg_wr_dec(ob, q0 + 1 + (_dot & 0), ad)
  ) in
  let o6 = fg_ugrd_cp(ob, o5, (strb + 647), 13, scfg) in let o7 = sec_ok == 1 ? fg_ugrd_cp(ob, o6, (strb + 604), 4, scfg) : fg_ugrd_cp(ob, o6, (strb + 609), 5, scfg) in
  let o8 = fg_ugrd_cp(ob, o7, (strb + 661), 18, scfg) in let o9 = fg_ugrd_cp(ob, o8, sr_p, sr_l, scfg) in let o10 = fg_ugrd_cp(ob, o9, (strb + 680), 3, scfg) in let w = sys_write(1, ob, o10) in
  w == o10 ? (ok == 1 ? 0 : 10) : 1;

/// Performs status-contract operation (eval).
effect(mmap, fs_ro, openat, read, write, close, time) fn fg_sc_eval(mem:int, proof_p:int, man_p:int, exp_p:int, max_h:int, max_skew:int) -> int =
  let strb = mem + 140800 in let _ist = fg_sc_init_strs(strb) in let ob = mem + (_ist & 0) in let pbuf = mem + 16384 in let mbuf = mem + 81920 in let ebuf = mem + 114688 in let s1 = mem + 131072 in let s2 = mem + 132096 in
  let s3 = mem + 133120 in let s4 = mem + 134144 in let cfg = mem + 135168 in let sb = mem + 135680 in let tsp = mem + 135936 in let pathb = mem + 136192 in let scfg = mem + 138240 in let iv = mem + 139200 in
  let tse = mem + 139232 in let gse = mem + 139264 in
  fg_sc_path_valid(proof_p, cfg) == 0 ? fg_sc_emit(ob, 0, (strb + 684), 18, 0 - 1, 0, (strb + 684), 18, scfg) : (
    let pn_len = fg_ugrd_cstr_len(proof_p) in let _cp = fg_ugrd_cp(pathb, 0, proof_p, pn_len, cfg) in let _z = fg_sb(pathb, pn_len, 0) in let sr = fg_sc_secure_stat(pathb + ((_cp + _z) & 0), sb) in
    sr == 1 ? fg_sc_emit(ob, 0, (strb + 703), 18, 0 - 1, 0, (strb + 703), 18, scfg) : (
    sr == 2 ? fg_sc_emit(ob, 0, (strb + 722), 17, 0 - 1, 0, (strb + 722), 17, scfg) : (
    sr == 3 ? fg_sc_emit(ob, 0, (strb + 740), 23, 0 - 1, 0, (strb + 740), 23, scfg) : (
      let pn = fg_sc_read_file(pathb, pbuf, 65536, cfg) in
      pn <= 0 ? fg_sc_emit(ob, 0, (strb + 764), 24, 0 - 1, 1, (strb + 789), 2, scfg) : (
        let mn = man_p != 0 ? (
          fg_sc_path_valid(man_p, cfg) == 0 ? (0 - 1) : (
            let ml = fg_ugrd_cstr_len(man_p) in let _mcp = fg_ugrd_cp(pathb, 0, man_p, ml, cfg) in let _mz = fg_sb(pathb, ml, 0) in
            fg_sc_read_file(pathb + ((_mcp + _mz) & 0), mbuf, 32768, cfg)
          )
        ) : 0 in
        let en = exp_p != 0 ? (
          fg_sc_path_valid(exp_p, cfg) == 0 ? (0 - 1) : (
            let el = fg_ugrd_cstr_len(exp_p) in let _ecp = fg_ugrd_cp(pathb, 0, exp_p, el, cfg) in let _ez = fg_sb(pathb, el, 0) in
            fg_sc_read_file(pathb + ((_ecp + _ez) & 0), ebuf, 16384, cfg)
          )
        ) : 0 in
        (man_p != 0 && mn <= 0) || (exp_p != 0 && en <= 0) ?
          fg_sc_emit(ob, 0, (strb + 792), 16, 0 - 1, 1, (strb + 789), 2, scfg) : (
          let sch_ok = fg_sc_get_int(pbuf, 0, pn, (strb + 809), 6, iv, cfg, scfg) in let sch_v = buf_u64(iv, 0) in
          sch_ok != 1 || sch_v != 1 ?
            fg_sc_emit(ob, 0, (strb + 816), 14, 0 - 1, 1, (strb + 789), 2, scfg) : (
            let ts_l = fg_sc_get_str(pbuf, 0, pn, (strb + 831), 15, s1, cfg, scfg) in let ts_ep = ts_l > 0 ? fg_sc_parse_iso_utc(s1, ts_l, cfg) : (0 - 1) in
            ts_ep < 0 ?
              fg_sc_emit(ob, 0, (strb + 847), 21, 0 - 1, 1, (strb + 789), 2, scfg) : (
              let _ct = sys_clock_gettime(0, tsp) in let now_ep = buf_u64(tsp, 0) + (_ct & 0) in let delta = now_ep - ts_ep in
              delta < (0 - max_skew) ?
                fg_sc_emit(ob, 0, (strb + 869), 16, 0, 1, (strb + 789), 2, scfg) : (
                let age_s = delta < 0 ? 0 : delta in let has_tree = fg_sc_get_obj(pbuf, 0, pn, (strb + 886), 13, tse, cfg, scfg) in
                let tree_ok = has_tree == 1 ? (
                  let tsha_l = fg_sc_get_str(pbuf, buf_u64(tse,0), buf_u64(tse,8), (strb + 900), 6, s1, cfg, scfg) in
                  let tent_ok = fg_sc_get_int(pbuf, buf_u64(tse,0), buf_u64(tse,8), (strb + 907), 7, iv, cfg, scfg) in let tent_v = buf_u64(iv, 0) in
                  (fg_sc_is_hex(s1, tsha_l, 64) == 1 && tent_ok == 1 && tent_v > 1) ? 1 : 0
                ) : 0 in
                let cls_l = fg_sc_get_str(pbuf, 0, pn, (strb + 915), 23, s3, cfg, scfg) in let cid_num = cls_l > 0 ? fg_sc_class_id(s3, cls_l) : 0 in let has_git = fg_sc_get_obj(pbuf, 0, pn, (strb + 939), 13, gse, cfg, scfg) in
                let git_ok = cid_num != 2 ? 1 : (
                  has_git == 1 &&
                  fg_sc_get_bool(pbuf, buf_u64(gse,0), buf_u64(gse,8), (strb + 953), 6, cfg, scfg) == 1 &&
                  fg_sc_get_bool(pbuf, buf_u64(gse,0), buf_u64(gse,8), (strb + 960), 12, cfg, scfg) == 1 ? 1 : 0
                ) in
                let rd_ok = fg_sc_get_int_or_str(pbuf, 0, pn, (strb + 330), 14, iv, s1, cfg, scfg) in let rdays = rd_ok == 1 ? buf_u64(iv, 0) : 0 in let rfloor = (cid_num == 2 || cid_num == 6) ? 30 : 14 in
                let basic = (cid_num > 0 &&
                  fg_sc_get_bool(pbuf, 0, pn, (strb + 973), 29, cfg, scfg) == 1 &&
                  fg_sc_get_bool(pbuf, 0, pn, (strb + 3), 28, cfg, scfg) == 1 &&
                  fg_sc_get_bool(pbuf, 0, pn, (strb + 1003), 39, cfg, scfg) == 1 &&
                  fg_sc_get_bool(pbuf, 0, pn, (strb + 1043), 25, cfg, scfg) == 1 &&
                  fg_sc_get_bool(pbuf, 0, pn, (strb + 1069), 15, cfg, scfg) == 1 &&
                  tree_ok == 1 && git_ok == 1 && rdays >= rfloor) ? 1 : 0 in
                basic == 0 ?
                  fg_sc_emit(ob, 0, (strb + 1085), 16, age_s, 1, (strb + 789), 2, scfg) : (
                  let leg_p = fg_sc_get_obj(pbuf, 0, pn, (strb + 176), 29, tse, cfg, scfg) in let leg_m = mn > 0 ? (fg_sc_get_bool(mbuf, 0, mn, (strb + 447), 40, cfg, scfg) == 1 ? 1 : 0) : 0 in
                  (leg_p == 1 || leg_m == 1) && fg_sc_legacy_ok(pbuf, pn, mem, ebuf, en, mbuf, mn) == 0 ?
                    fg_sc_emit(ob, 0, (strb + 1102), 37, age_s, 1, (strb + 789), 2, scfg) : (
                    let exp_ok = en <= 0 ? 1 : (
                      let pcid_l = fg_sc_get_str(pbuf, 0, pn, (strb + 429), 10, s1, cfg, scfg) in let ecid_l = fg_sc_get_str(ebuf, 0, en, (strb + 429), 10, s2, cfg, scfg) in
                      fg_sc_eq_str(s1, pcid_l, s2, ecid_l, scfg) == 0 ? 0 : (
                        cid_num == 5 ? (
                          (fg_sc_check_myvpn_bindings(pbuf, pn, mem, ebuf, en) & 2) != 0 ? 1 : 0
                        ) : (
                          let ps_l = fg_sc_get_str(pbuf, 0, pn, (strb + 32), 6, s1, cfg, scfg) in let es_l = fg_sc_get_str(ebuf, 0, en, (strb + 39), 4, s2, cfg, scfg) in let pa_l = fg_sc_get_str(pbuf, 0, pn, (strb + 44), 15, s4, cfg, scfg) in
                          fg_sc_eq_str(s1, ps_l, s2, es_l, scfg) == 0 ? 0 : (
                            let ea_l = fg_sc_get_str(ebuf, 0, en, (strb + 60), 6, s2, cfg, scfg) in
                            fg_sc_eq_str(s4, pa_l, s2, ea_l, scfg) == 0 ? 0 : (
                              let pt_l = fg_sc_get_str(pbuf, 0, pn, (strb + 106), 21, s1, cfg, scfg) in let et_l = fg_sc_get_str(ebuf, 0, en, (strb + 128), 6, s2, cfg, scfg) in
                              let pts = pt_l > 0 ? fg_sc_parse_iso_utc(s1, pt_l, cfg) : (0 - 1) in let ets = et_l > 0 ? fg_sc_parse_iso_utc(s2, et_l, cfg) : (0 - 1) in
                              (pts >= 0 && ets >= 0 && pts == ets) ? 1 : 0
                            )
                          )
                        )
                      )
                    ) in
                    exp_ok == 0 ?
                      fg_sc_emit(ob, 0, (strb + 1140), 32, age_s, 1, (strb + 789), 2, scfg) : (
                      let man_res = mn <= 0 ? 0 : (
                        let mb_ok = fg_sc_get_int_or_str(mbuf, 0, mn, (strb + 317), 12, iv, s1, cfg, scfg) in let mbv = buf_u64(iv, 0) in
                        let pb_ok = fg_sc_get_int_or_str(pbuf, 0, pn, (strb + 317), 12, iv, s1, cfg, scfg) in let pbv = buf_u64(iv, 0) in
                        let md_ok = fg_sc_get_int_or_str(mbuf, 0, mn, (strb + 330), 14, iv, s1, cfg, scfg) in let mdv = buf_u64(iv, 0) in
                        mb_ok != 1 || pb_ok != 1 || md_ok != 1 ? 1 : (
                          let mi_l = fg_sc_get_str(mbuf, 0, mn, (strb + 1173), 2, s1, cfg, scfg) in let pi_l = fg_sc_get_str(pbuf, 0, pn, (strb + 429), 10, s2, cfg, scfg) in
                          let mc_l = fg_sc_get_str(mbuf, 0, mn, (strb + 1176), 5, s4, cfg, scfg) in let id_ok = fg_sc_eq_str(s1, mi_l, s2, pi_l, scfg) in let cl_ok = fg_sc_eq_str(s4, mc_l, s3, cls_l, scfg) in
                          let mr_l = fg_sc_get_str(mbuf, 0, mn, (strb + 440), 6, s1, cfg, scfg) in let pr_l = fg_sc_get_str(pbuf, 0, pn, (strb + 440), 6, s2, cfg, scfg) in
                          let rem_ok = fg_sc_eq_str(s1, mr_l, s2, pr_l, scfg) in let mm_l = fg_sc_get_str(mbuf, 0, mn, (strb + 418), 10, s1, cfg, scfg) in
                          let pm_l = fg_sc_get_str(pbuf, 0, pn, (strb + 418), 10, s2, cfg, scfg) in let md5_ok = fg_sc_eq_ci(s1, mm_l, s2, pm_l, scfg) in let ms_l = fg_sc_get_str(mbuf, 0, mn, (strb + 32), 6, s1, cfg, scfg) in
                          let ps_l = cid_num == 5 ? (
                            let pcs = fg_sc_get_str(pbuf, 0, pn, (strb + 1182), 14, s2, cfg, scfg) in
                            pcs > 0 ? pcs : fg_sc_get_str(pbuf, 0, pn, (strb + 32), 6, s2, cfg, scfg)
                          ) : fg_sc_get_str(pbuf, 0, pn, (strb + 32), 6, s2, cfg, scfg) in
                          let src_ok = fg_sc_eq_str(s1, ms_l, s2, ps_l, scfg) in let mv_ok = cid_num != 5 ? 1 : ((fg_sc_check_myvpn_bindings(pbuf, pn, mem, ebuf, 0) & 1) != 0 ? 1 : 0) in
                          (id_ok == 1 && cl_ok == 1 && rem_ok == 1 && md5_ok == 1 && src_ok == 1 && mbv == pbv && mdv == rdays && mv_ok == 1) ? 0 : 2
                        )
                      ) in
                      man_res == 1 ? fg_sc_emit(ob, 0, (strb + 1197), 30, age_s, 1, (strb + 789), 2, scfg) : (
                      man_res == 2 ? fg_sc_emit(ob, 0, (strb + 1228), 30, age_s, 1, (strb + 789), 2, scfg) : (
                        max_h >= 0 && age_s > max_h * 3600 ?
                          fg_sc_emit(ob, 0, (strb + 1259), 5, age_s, 1, (strb + 789), 2, scfg) :
                          fg_sc_emit(ob, 1, (strb + 789), 2, age_s, 1, (strb + 789), 2, scfg)
                      ))
                    )
                  )
                )
              )
            )
          )
        )
      )
    )))
  );

// CLI arg parser for --status-contract
// cfg: [0]=argc [8]=proof_p [16]=man_p [24]=exp_p [32]=max_h [40]=max_skew [48]=scfg
/// Iterate step parsing CLI flags for status-contract.
effect(mmap) fn fg_sc_arg_step(dummy:int, k:int, cfg:int) -> int =
  let i = k + 2 in let argc = buf_u64(cfg, 0) in
  i >= argc ? 0 : (
    let a = cli_argv_ptr(i) in let scfg = buf_u64(cfg, 48) in
    fg_eq_sc_proof(a) == 1 && i + 1 < argc ? (let _x = buf_set_u64(cfg, 8, cli_argv_ptr(i + 1)) in _x & 0) : (
    fg_eq_sc_manifest(a) == 1 && i + 1 < argc ? (let _x = buf_set_u64(cfg, 16, cli_argv_ptr(i + 1)) in _x & 0) : (
    fg_eq_sc_expected(a) == 1 && i + 1 < argc ? (let _x = buf_set_u64(cfg, 24, cli_argv_ptr(i + 1)) in _x & 0) : (
    fg_eq_sc_maxh(a) == 1 && i + 1 < argc ? (let _x = buf_set_u64(cfg, 32, fg_ugrd_parse_u64(cli_argv_ptr(i + 1), 0, scfg)) in _x & 0) : (
    fg_eq_sc_skew(a) == 1 && i + 1 < argc ? (let _x = buf_set_u64(cfg, 40, fg_ugrd_parse_u64(cli_argv_ptr(i + 1), 0, scfg)) in _x & 0) : (
    fg_sc_json_flag(a) == 1 ? 0 : 0)))))
  );

/// Executes sc subcommand handler.
effect(mmap, fs_ro, openat, read, write, close, time) fn fg_do_sc(argc:int, mem:int) -> int =
  let acfg = mem + 137728 in let scfg = mem + 138240 in
  let _init = buf_set_u64(acfg, 0, argc) + buf_set_u64(acfg, 8, 0) +
              buf_set_u64(acfg, 16, 0) + buf_set_u64(acfg, 24, 0) +
              buf_set_u64(acfg, 32, 0 - 1) + buf_set_u64(acfg, 40, 300) +
              buf_set_u64(acfg, 48, scfg) in
  let _it = iterate(fg_sc_arg_step, 16, 0, acfg + (_init & 0)) in let pp = buf_u64(acfg, 8) in
  pp == 0 ? (let w = sys_write(2, "ERR_MISSING_PROOF\n", 18) in 78 + ((_it + w) & 0)) :
  fg_sc_eval(mem, pp, buf_u64(acfg, 16), buf_u64(acfg, 24), buf_u64(acfg, 32), buf_u64(acfg, 40)) + (_it & 0);



// =========================================================================
// Native pure-GS zero-libc --storage-gate (storage_gate.py parity)
// =========================================================================
/// Initializes storage-guard string pool word iw0.
effect(mmap) fn fg_sg_iw0(b:int) -> int = buf_set_u64(b,0,7449361081668152621) + buf_set_u64(b,8,3242703282231520613) + buf_set_u64(b,16,7306916064555987757) + buf_set_u64(b,24,7521905716406347565) + buf_set_u64(b,32,7526748011669185381) + buf_set_u64(b,40,3270580291700075776) + buf_set_u64(b,48,7290532851759411058) + buf_set_u64(b,56,7597138459189474424) + buf_set_u64(b,64,7810218554735526004) + buf_set_u64(b,72,8388357230506108021) + buf_set_u64(b,80,31084788931439872) + buf_set_u64(b,88,32762600914758957) + buf_set_u64(b,96,7017171596468187183) + buf_set_u64(b,104,8243121336263994211) + buf_set_u64(b,112,3256776962414438774) + buf_set_u64(b,120,8011168616738415986) + buf_set_u64(b,128,8299682713950185062) + buf_set_u64(b,136,7310298097797984869);
/// Initializes storage-guard string pool word iw1.
effect(mmap) fn fg_sg_iw1(b:int) -> int = buf_set_u64(b,144,8031170674538411634) + buf_set_u64(b,152,3270571199073575282) + buf_set_u64(b,160,8245937460236152425) + buf_set_u64(b,168,7163386916009881209) + buf_set_u64(b,176,3270573703274263141) + buf_set_u64(b,184,8247062221942649456) + buf_set_u64(b,192,8246140831383120995) + buf_set_u64(b,200,7810212018973401967) + buf_set_u64(b,208,7165071358293274223) + buf_set_u64(b,216,7956574616450986853) + buf_set_u64(b,224,4207329014197417839) + buf_set_u64(b,232,7020101786482601589) + buf_set_u64(b,240,7598825350829010018) + buf_set_u64(b,248,3415257317269271139) + buf_set_u64(b,256,3386830569465866083) + buf_set_u64(b,264,7882195451710893923) + buf_set_u64(b,272,8029074146315562084) + buf_set_u64(b,280,8317135257773305461);
/// Initializes storage-guard string pool word iw2.
effect(mmap) fn fg_sg_iw2(b:int) -> int = buf_set_u64(b,288,7810494563313742698) + buf_set_u64(b,296,7312272889451080819) + buf_set_u64(b,304,7071350105041756769) + buf_set_u64(b,312,2482453599530217324) + buf_set_u64(b,320,7071249739842003002) + buf_set_u64(b,328,8247252251680797557) + buf_set_u64(b,336,2459014174663861621) + buf_set_u64(b,344,7358945710864299362) + buf_set_u64(b,352,4920475601568230497) + buf_set_u64(b,360,5207110354110924108) + buf_set_u64(b,368,4850179171081208645) + buf_set_u64(b,376,5211862482226005323) + buf_set_u64(b,384,4847360028132725514) + buf_set_u64(b,392,5070857765049548107) + buf_set_u64(b,400,4854677345309313345) + buf_set_u64(b,408,5062418978861958472) + buf_set_u64(b,416,5281982745147673157) + buf_set_u64(b,424,5927123344457028435);
/// Initializes storage-guard string pool word iw3.
effect(mmap) fn fg_sg_iw3(b:int) -> int = buf_set_u64(b,432,2631);
/// Initializes storage-guard state/constants (strs).
effect(mmap) fn fg_sg_init_strs(b:int) -> int = fg_sg_iw0(b) + fg_sg_iw1(b) + fg_sg_iw2(b) + fg_sg_iw3(b);

/// Performs storage-guard operation (is ws).
effect(mmap) fn fg_sg_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13 || c == 11 || c == 12) ? 1 : 0;

/// Iterate step for storage-guard (is digit).
effect(mmap) fn fg_sg_is_digit_step(ok:int, i:int, cfg:int) -> int =
  ok == 0 ? 0 : (
    let p = buf_u64(cfg, 0) in let c = fg_ub(p, i) in
    (c >= 48 && c <= 57) ? 1 : 0
  );

/// Performs storage-guard operation (is digits).
effect(mmap) fn fg_sg_is_digits(p:int, n:int, cfg:int) -> int =
  n <= 0 || n > 16 ? 0 : (
    let _c = buf_set_u64(cfg, 0, p) in
    iterate(fg_sg_is_digit_step, n, 1, cfg + (_c & 0))
  );

/// Iterate step for storage-guard (eq ci).
effect(mmap) fn fg_sg_eq_ci_step(ok:int, i:int, cfg:int) -> int =
  ok == 0 ? 0 : (
    let a = fg_ub(buf_u64(cfg, 0), i) in let b = fg_ub(buf_u64(cfg, 8), i) in let la = (a >= 65 && a <= 90) ? a + 32 : a in let lb = (b >= 65 && b <= 90) ? b + 32 : b in
    la == lb ? 1 : 0
  );

/// Matches storage-guard CLI flag (ci).
effect(mmap) fn fg_sg_eq_ci(a:int, al:int, b:int, bl:int, cfg:int) -> int =
  al != bl ? 0 : (al == 0 ? 1 : (
    let _c = buf_set_u64(cfg, 0, a) + buf_set_u64(cfg, 8, b) in
    iterate(fg_sg_eq_ci_step, al, 1, cfg + (_c & 0))
  ));

/// Iterate step for storage-guard (trim s).
effect(mmap) fn fg_sg_trim_s_step(pos:int, i:int, cfg:int) -> int =
  pos >= buf_u64(cfg, 8) ? pos : (
    fg_sg_is_ws(fg_ub(buf_u64(cfg, 0), pos)) == 1 ? pos + 1 : pos
  );

/// Iterate step for storage-guard (trim e).
effect(mmap) fn fg_sg_trim_e_step(e:int, i:int, cfg:int) -> int =
  e <= buf_u64(cfg, 16) ? e : (
    fg_sg_is_ws(fg_ub(buf_u64(cfg, 0), e - 1)) == 1 ? e - 1 : e
  );

/// Iterate step for storage-guard (find nul).
effect(mmap) fn fg_sg_find_nul_step(pos:int, i:int, cfg:int) -> int =
  pos >= buf_u64(cfg, 8) ? pos : (
    fg_ub(buf_u64(cfg, 0), pos) == 0 ? pos : pos + 1
  );

// Check if busy/unit array already contains (p, n); returns 1 if found
/// Iterate step for storage-guard (has).
effect(mmap) fn fg_sg_has_step(found:int, i:int, cfg:int) -> int =
  found != 0 ? 1 : (
    let arr = buf_u64(cfg, 0) in let cnt = buf_u64(cfg, 8) in
    i >= cnt ? 0 : (
      let off = i * 16 in
      fg_sc_eq_str(buf_u64(arr, off), buf_u64(arr, off + 8), buf_u64(cfg, 16), buf_u64(cfg, 24), buf_u64(cfg, 32))
    )
  );

/// Performs storage-guard operation (add uniq).
effect(mmap) fn fg_sg_add_uniq(arr:int, cnt_addr:int, cnt_off:int, p:int, n:int, cfg:int, scfg:int) -> int =
  let cnt = buf_u64(cnt_addr, cnt_off) in
  (n <= 0 || cnt >= 32) ? 0 : (
    let _c = buf_set_u64(cfg, 0, arr) + buf_set_u64(cfg, 8, cnt) +
             buf_set_u64(cfg, 16, p) + buf_set_u64(cfg, 24, n) + buf_set_u64(cfg, 32, scfg) in
    let exists = iterate(fg_sg_has_step, 32, 0, cfg + (_c & 0)) in
    exists == 1 ? 0 : (
      let off = cnt * 16 in
      let _w = buf_set_u64(arr, off, p) + buf_set_u64(arr, off + 8, n) +
               buf_set_u64(cnt_addr, cnt_off, cnt + 1) in
      _w & 0
    )
  );

// Lexicographic compare: returns 1 if (ap,al) < (bp,bl)
/// Iterate step for storage-guard (lt).
effect(mmap) fn fg_sg_lt_step(st:int, i:int, cfg:int) -> int =
  st != 0 ? st : (
    let al = buf_u64(cfg, 16) in let bl = buf_u64(cfg, 24) in
    (i >= al || i >= bl) ? (al < bl ? 1 : (0 - 1)) : (
      let ca = fg_ub(buf_u64(cfg, 0), i) in let cb = fg_ub(buf_u64(cfg, 8), i) in
      ca < cb ? 1 : (ca > cb ? (0 - 1) : 0)
    )
  );

/// Performs storage-guard operation (lt).
effect(mmap) fn fg_sg_lt(ap:int, al:int, bp:int, bl:int, cfg:int) -> int =
  let _c = buf_set_u64(cfg, 0, ap) + buf_set_u64(cfg, 8, bp) +
           buf_set_u64(cfg, 16, al) + buf_set_u64(cfg, 24, bl) in
  let lim = al < bl ? al + 1 : bl + 1 in
  iterate(fg_sg_lt_step, lim, 0, cfg + (_c & 0)) == 1 ? 1 : 0;

/// Performs storage-guard operation (sort j).
effect(mmap) fn fg_sg_sort_j(dummy:int, j:int, cfg:int) -> int =
  let cnt = buf_u64(cfg, 8) in let i = buf_u64(cfg, 16) in let jj = i + 1 + j in
  jj >= cnt ? 0 : (
    let arr = buf_u64(cfg, 0) in let oi = i * 16 in let oj = jj * 16 in let ap = buf_u64(arr, oi) in let al = buf_u64(arr, oi + 8) in let bp = buf_u64(arr, oj) in let bl = buf_u64(arr, oj + 8) in
    fg_sg_lt(bp, bl, ap, al, buf_u64(cfg, 24)) == 1 ? (
      let _sw = buf_set_u64(arr, oi, bp) + buf_set_u64(arr, oi + 8, bl) +
                buf_set_u64(arr, oj, ap) + buf_set_u64(arr, oj + 8, al) in
      _sw & 0
    ) : 0
  );

/// Performs storage-guard operation (sort i).
effect(mmap) fn fg_sg_sort_i(dummy:int, i:int, cfg:int) -> int =
  let cnt = buf_u64(cfg, 8) in
  i >= cnt ? 0 : (
    let _c = buf_set_u64(cfg, 16, i) in
    iterate(fg_sg_sort_j, 32, 0, cfg + (_c & 0)) & 0
  );

/// Performs storage-guard operation (is rclone ro).
effect(mmap) fn fg_sg_is_rclone_ro(p:int, n:int, strb:int, cfg:int) -> int =
  (fg_sg_eq_ci(p, n, strb + 278, 5, cfg) == 1 ||
   fg_sg_eq_ci(p, n, strb + 283, 3, cfg) == 1 ||
   fg_sg_eq_ci(p, n, strb + 286, 6, cfg) == 1 ||
   fg_sg_eq_ci(p, n, strb + 292, 3, cfg) == 1 ||
   fg_sg_eq_ci(p, n, strb + 295, 2, cfg) == 1 ||
   fg_sg_eq_ci(p, n, strb + 297, 3, cfg) == 1 ||
   fg_sg_eq_ci(p, n, strb + 300, 4, cfg) == 1 ||
   fg_sg_eq_ci(p, n, strb + 304, 5, cfg) == 1) ? 1 : 0;

// Build path "<proc_root>/<pid><suffix> " in pathb
/// Performs storage-guard operation (mk path).
effect(mmap) fn fg_sg_mk_path(pathb:int, proc_p:int, proc_l:int, pid_p:int, pid_l:int, suf_p:int, suf_l:int, scfg:int) -> int =
  let _a = fg_ugrd_cp(pathb, 0, proc_p, proc_l, scfg) in let _s = fg_sb(pathb, proc_l, 47) in
  let _b = fg_ugrd_cp(pathb, proc_l + 1, pid_p, pid_l, scfg) in let _c = fg_ugrd_cp(pathb, proc_l + 1 + pid_l, suf_p, suf_l, scfg) in let _z = fg_sb(pathb, proc_l + 1 + pid_l + suf_l, 0) in
  (_a + _s + _b + _c + _z) & 0;

// Check each unit against cgroup buffer fbuf[0..fn)
/// Iterate step for storage-guard (cg unit).
effect(mmap) fn fg_sg_cg_unit_step(dummy:int, i:int, acfg:int) -> int =
  let ucnt = buf_u64(acfg, 32) in
  i >= ucnt ? 0 : (
    let units = buf_u64(acfg, 112) in let up = buf_u64(units, i * 16) in let ul = buf_u64(units, i * 16 + 8) in let nd = buf_u64(acfg, 152) in
    let scfg = buf_u64(acfg, 104) in let _s = fg_sb(nd, 0, 47) + fg_ugrd_cp(nd, 1, up, ul, scfg) in
    let fbuf = buf_u64(acfg, 144) in let fn_len = buf_u64(acfg, 184) in let hit = fg_ugrd_find_sub(fbuf, fn_len, nd + (_s & 0), ul + 1, 0, scfg) in
    hit >= 0 ? fg_sg_add_uniq(buf_u64(acfg, 128), acfg, 48, up, ul, buf_u64(acfg, 176), scfg) : 0
  );

// Process one numeric PID entry
/// Performs storage-guard operation (proc pid).
effect(mmap, fs_ro, openat, read, close) fn fg_sg_proc_pid(acfg:int, pid_p:int, pid_l:int) -> int =
  let proc_p = buf_u64(acfg, 8) in let proc_l = buf_u64(acfg, 64) in let pathb = buf_u64(acfg, 136) in let fbuf = buf_u64(acfg, 144) in
  let strb = buf_u64(acfg, 96) in let scfg = buf_u64(acfg, 104) in let sub = buf_u64(acfg, 176) in let busy = buf_u64(acfg, 128) in
  // 1. cgroup
  let _p1 = fg_sg_mk_path(pathb, proc_p, proc_l, pid_p, pid_l, strb + 255, 7, scfg) in let fd1 = sys_openat(0 - 100, pathb + (_p1 & 0), 131072, 0) in
  let _cg = fd1 < 0 ? 0 : (
    let rn = fg_ugrd_read_all(fd1, fbuf, 4096, scfg) in let _cl = sys_close(fd1) in
    rn <= 0 ? (_cl & 0) : (
      let _fl = buf_set_u64(acfg, 184, rn) in
      iterate(fg_sg_cg_unit_step, 32, 0, acfg + ((_cl + _fl) & 0)) & 0
    )
  ) in
  // 2. comm
  let _p2 = fg_sg_mk_path(pathb, proc_p, proc_l, pid_p, pid_l, strb + 263, 5, scfg) in let fd2 = sys_openat(0 - 100, pathb + (_p2 & 0), 131072, 0) in
  fd2 < 0 ? (_cg & 0) : (
    let cn = fg_ugrd_read_all(fd2, fbuf, 256, scfg) in let _cl2 = sys_close(fd2) in
    cn <= 0 ? ((_cg + _cl2) & 0) : (
      let _tc = buf_set_u64(sub, 0, fbuf) + buf_set_u64(sub, 8, cn) in let cs = iterate(fg_sg_trim_s_step, 256, 0, sub + (_tc & 0)) in
      let _tc2 = buf_set_u64(sub, 16, cs) in let ce = iterate(fg_sg_trim_e_step, 256, cn, sub + (_tc2 & 0)) in let clen = ce > cs ? ce - cs : 0 in let cp = fbuf + cs in
      let is_rs = fg_sc_eq_str(cp, clen, strb + 243, 6, scfg) in let is_rc = fg_sc_eq_str(cp, clen, strb + 249, 6, scfg) in
      is_rs == 1 ? (
        fg_sg_add_uniq(busy, acfg, 48, strb + 177, 14, sub, scfg) + ((_cg + _cl2) & 0)
      ) : (
        is_rc == 0 ? ((_cg + _cl2) & 0) : (
          // 3. rclone cmdline (fail-closed)
          let _p3 = fg_sg_mk_path(pathb, proc_p, proc_l, pid_p, pid_l, strb + 269, 8, scfg) in let fd3 = sys_openat(0 - 100, pathb + (_p3 & 0), 131072, 0) in
          fd3 < 0 ? (
            fg_sg_add_uniq(busy, acfg, 48, strb + 205, 22, sub, scfg) + ((_cg + _cl2) & 0)
          ) : (
            let ln = fg_ugrd_read_all(fd3, fbuf, 4096, scfg) in let _cl3 = sys_close(fd3) in
            ln <= 0 ? (
              fg_sg_add_uniq(busy, acfg, 48, strb + 191, 14, sub, scfg) + ((_cg + _cl2 + _cl3) & 0)
            ) : (
              let _fc = buf_set_u64(sub, 0, fbuf) + buf_set_u64(sub, 8, ln) in let z1 = iterate(fg_sg_find_nul_step, ln, 0, sub + (_fc & 0)) in
              z1 + 1 >= ln ? (
                fg_sg_add_uniq(busy, acfg, 48, strb + 191, 14, sub, scfg) + ((_cg + _cl2 + _cl3) & 0)
              ) : (
                let z2 = iterate(fg_sg_find_nul_step, ln, z1 + 1, sub + (_fc & 0)) in let _tc3 = buf_set_u64(sub, 0, fbuf) + buf_set_u64(sub, 8, z2) + buf_set_u64(sub, 16, z1 + 1) in
                let ss = iterate(fg_sg_trim_s_step, 256, z1 + 1, sub + (_tc3 & 0)) in let _tc4 = buf_set_u64(sub, 16, ss) in let se = iterate(fg_sg_trim_e_step, 256, z2, sub + (_tc4 & 0)) in let sl = se > ss ? se - ss : 0 in
                fg_sg_is_rclone_ro(fbuf + ss, sl, strb, sub) == 1 ? ((_cg + _cl2 + _cl3) & 0) :
                  fg_sg_add_uniq(busy, acfg, 48, strb + 191, 14, sub, scfg) + ((_cg + _cl2 + _cl3) & 0)
              )
            )
          )
        )
      )
    )
  );

/// Iterate step for storage-guard (dents).
effect(mmap, fs_ro, openat, read, close) fn fg_sg_dents_step(off:int, i:int, acfg:int) -> int =
  let nb = buf_u64(acfg, 88) in
  off + 19 >= nb ? nb : (
    let dbuf = buf_u64(acfg, 80) in let reclen = fg_u16(dbuf, off + 16) in
    reclen < 20 || off + reclen > nb ? nb : (
      let np = dbuf + off + 19 in let nlen = fg_cstr_len(np) in let _r = fg_sg_is_digits(np, nlen, buf_u64(acfg, 176)) == 1 ? fg_sg_proc_pid(acfg, np, nlen) : 0 in
      off + reclen + ((_r + i) & 0)
    )
  );

/// Iterate step for storage-guard (loop).
effect(mmap, fs_ro, openat, read, close, getdents64) fn fg_sg_loop_step(done:int, i:int, acfg:int) -> int =
  done != 0 ? 1 : (
    let fd = buf_u64(acfg, 56) in let dbuf = buf_u64(acfg, 80) in let n = sys_getdents64(fd, dbuf, 32768) in
    n <= 0 ? 1 : (
      let _s = buf_set_u64(acfg, 88, n) in let _d = iterate(fg_sg_dents_step, 1024, 0, acfg + (_s & 0)) in
      0 + ((_d + i) & 0)
    )
  );

/// Iterate step parsing CLI flags for storage-guard.
effect(mmap) fn fg_sg_arg_step(dummy:int, k:int, acfg:int) -> int =
  let i = k + 2 in let argc = buf_u64(acfg, 0) in
  i >= argc ? 0 : (
    let a = cli_argv_ptr(i) in let al = fg_ugrd_cstr_len(a) in let strb = buf_u64(acfg, 96) in let scfg = buf_u64(acfg, 104) in
    fg_sc_eq_str(a, al, strb + 81, 6, scfg) == 1 ? (buf_set_u64(acfg, 16, 1) & 0) : (
    fg_sc_eq_str(a, al, strb + 88, 7, scfg) == 1 ? (buf_set_u64(acfg, 24, 1) & 0) : (
    fg_sc_eq_str(a, al, strb + 41, 11, scfg) == 1 && i + 1 < argc ? (
      let pv = cli_argv_ptr(i + 1) in
      (buf_set_u64(acfg, 8, pv) + buf_set_u64(acfg, 64, fg_ugrd_cstr_len(pv))) & 0
    ) : (
    fg_sc_eq_str(a, al, strb + 53, 12, scfg) == 1 && i + 1 < argc ? (
      let uv = cli_argv_ptr(i + 1) in
      fg_sg_add_uniq(buf_u64(acfg, 112), acfg, 32, uv, fg_ugrd_cstr_len(uv), buf_u64(acfg, 176), scfg)
    ) : (
    fg_sc_eq_str(a, al, strb + 66, 14, scfg) == 1 && i + 1 < argc ? (
      let ev = cli_argv_ptr(i + 1) in
      fg_sg_add_uniq(buf_u64(acfg, 120), acfg, 40, ev, fg_ugrd_cstr_len(ev), buf_u64(acfg, 176), scfg)
    ) : 0))))
  );

// Filter excluded units from units_arr into scratch (in-place compact)
/// Iterate step for storage-guard (flt).
effect(mmap) fn fg_sg_flt_step(dst_cnt:int, i:int, acfg:int) -> int =
  let ucnt = buf_u64(acfg, 32) in
  i >= ucnt ? dst_cnt : (
    let units = buf_u64(acfg, 112) in let up = buf_u64(units, i * 16) in let ul = buf_u64(units, i * 16 + 8) in let sub = buf_u64(acfg, 176) in
    let _c = buf_set_u64(sub, 0, buf_u64(acfg, 120)) + buf_set_u64(sub, 8, buf_u64(acfg, 40)) +
             buf_set_u64(sub, 16, up) + buf_set_u64(sub, 24, ul) + buf_set_u64(sub, 32, buf_u64(acfg, 104)) in
    iterate(fg_sg_has_step, 32, 0, sub + (_c & 0)) == 1 ? dst_cnt : (
      let _w = buf_set_u64(units, dst_cnt * 16, up) + buf_set_u64(units, dst_cnt * 16 + 8, ul) in
      dst_cnt + 1 + (_w & 0)
    )
  );

// Emit JSON array items into ob
/// Iterate step for storage-guard (emit j).
effect(mmap) fn fg_sg_emit_j_step(pos:int, i:int, acfg:int) -> int =
  let cnt = buf_u64(acfg, 48) in
  i >= cnt ? pos : (
    let ob = buf_u64(acfg, 192) in let busy = buf_u64(acfg, 128) in let p = buf_u64(busy, i * 16) in let n = buf_u64(busy, i * 16 + 8) in
    let p0 = i == 0 ? pos : (let _cm = fg_sb(ob, pos, 44) + fg_sb(ob, pos + 1, 32) in pos + 2 + (_cm & 0)) in let _q1 = fg_sb(ob, p0, 34) in
    let _cp = fg_ugrd_cp(ob, p0 + 1, p, n, buf_u64(acfg, 104)) in let _q2 = fg_sb(ob, p0 + 1 + n, 34) in
    p0 + 2 + n + ((_q1 + _cp + _q2) & 0)
  );

/// Iterate step for storage-guard (emit p).
effect(mmap) fn fg_sg_emit_p_step(pos:int, i:int, acfg:int) -> int =
  let cnt = buf_u64(acfg, 48) in
  i >= cnt ? pos : (
    let ob = buf_u64(acfg, 192) in let busy = buf_u64(acfg, 128) in let p = buf_u64(busy, i * 16) in let n = buf_u64(busy, i * 16 + 8) in
    let p0 = i == 0 ? pos : (let _cm = fg_sb(ob, pos, 44) in pos + 1 + (_cm & 0)) in let _cp = fg_ugrd_cp(ob, p0, p, n, buf_u64(acfg, 104)) in
    p0 + n + (_cp & 0)
  );

/// Matches NUL-terminated CLI flag for sg.
effect(mmap) fn fg_eq_sg(p:int, mem:int) -> int =
  let strb = mem + 58368 in let scfg = mem + 67584 in let _is = fg_sg_init_strs(strb) in
  fg_sc_eq_str(p, fg_ugrd_cstr_len(p), strb + 0, 14, scfg + (_is & 0));

/// Matches NUL-terminated CLI flag for sg chk.
effect(mmap) fn fg_eq_sg_chk(p:int, mem:int) -> int =
  let strb = mem + 58368 in let scfg = mem + 67584 in let _is = fg_sg_init_strs(strb) in
  fg_sc_eq_str(p, fg_ugrd_cstr_len(p), strb + 15, 25, scfg + (_is & 0));

/// Validates target path for storage-guard (fail-closed, NUL-terminated).
effect(mmap, fs_ro, openat, close, write) fn fg_sg_check_path(raw:int, mem:int) -> int =
  let strb = mem + 58368 in let scfg = mem + 67584 in let pathb = mem + 49152 in let _is = fg_sg_init_strs(strb) in
  fg_sc_path_valid(raw, scfg + (_is & 0)) == 0 ? (
    let w = sys_write(1, strb + 363, 22) in 78 + (w & 0)
  ) : (
    let n = fg_ugrd_cstr_len(raw) in let _cp = fg_ugrd_cp(pathb, 0, raw, n, scfg) + fg_sb(pathb, n, 0) in let fd = sys_openat(0 - 100, pathb + (_cp & 0), 196608, 0) in
    fd < 0 ? (
      let w = sys_write(1, strb + 385, 19) in 79 + (w & 0)
    ) : (
      let _cl = sys_close(fd) in
      let w = sys_write(1, strb + 404, 14) in 0 + ((_cl + w) & 0)
    )
  );

/// Executes sg subcommand handler.
effect(mmap, fs_ro, openat, read, close, getdents64, write) fn fg_do_sg(argc:int, mem:int) -> int =
  let ob = mem in let dbuf = mem + 16384 in let pathb = mem + 49152 in let fbuf = mem + 50176 in let strb = mem + 58368 in let units = mem + 65536 in let excl = mem + 66048 in let busy = mem + 66560 in
  let needle = mem + 67072 in let scfg = mem + 67584 in let acfg = mem + 67840 in let sub = mem + 68096 in let _is = fg_sg_init_strs(strb) in
  let _i0 = buf_set_u64(acfg, 0, argc) + buf_set_u64(acfg, 8, strb + 96) +
            buf_set_u64(acfg, 16, 0) + buf_set_u64(acfg, 24, 0) +
            buf_set_u64(acfg, 32, 0) + buf_set_u64(acfg, 40, 0) +
            buf_set_u64(acfg, 48, 0) + buf_set_u64(acfg, 64, 5) +
            buf_set_u64(acfg, 80, dbuf) + buf_set_u64(acfg, 96, strb) +
            buf_set_u64(acfg, 104, scfg) + buf_set_u64(acfg, 112, units) +
            buf_set_u64(acfg, 120, excl) + buf_set_u64(acfg, 128, busy) +
            buf_set_u64(acfg, 136, pathb) + buf_set_u64(acfg, 144, fbuf) +
            buf_set_u64(acfg, 152, needle) + buf_set_u64(acfg, 176, sub) +
            buf_set_u64(acfg, 192, ob) in
  let _du = fg_sg_add_uniq(units, acfg, 32, strb + 102, 14, sub, scfg) +
            fg_sg_add_uniq(units, acfg, 32, strb + 116, 26, sub, scfg) +
            fg_sg_add_uniq(units, acfg, 32, strb + 142, 35, sub, scfg) in
  let _pa = iterate(fg_sg_arg_step, 32, 0, acfg + ((_is + _i0 + _du) & 0)) in let new_uc = iterate(fg_sg_flt_step, 32, 0, acfg + (_pa & 0)) in let _uc = buf_set_u64(acfg, 32, new_uc) in
  let pfd = sys_openat(0 - 100, buf_u64(acfg, 8), 65536, 0) in
  let _sc = pfd < 0 ? (
    fg_sg_add_uniq(busy, acfg, 48, strb + 227, 16, sub, scfg) + (_uc & 0)
  ) : (
    let _pfd = buf_set_u64(acfg, 56, pfd) in let _lp = iterate(fg_sg_loop_step, 64, 0, acfg + (_pfd & 0)) in let _cl = sys_close(pfd) in
    (_lp + _cl + _uc) & 0
  ) in
  let bcnt = buf_u64(acfg, 48) in
  let _srt = bcnt > 1 ? (
    let _s0 = buf_set_u64(sub, 0, busy) + buf_set_u64(sub, 8, bcnt) + buf_set_u64(sub, 24, scfg) in
    iterate(fg_sg_sort_i, 32, 0, sub + ((_s0 + _sc) & 0)) & 0
  ) : (_sc & 0) in
  let quiet = buf_u64(acfg, 24) in let is_json = buf_u64(acfg, 16) in
  let _out = quiet == 1 ? (_srt & 0) : (
    is_json == 1 ? (
      let _h = fg_ugrd_cp(ob, 0, strb + 309, 14, scfg) in let p1 = iterate(fg_sg_emit_j_step, 32, 14, acfg + ((_h + _srt) & 0)) in
      let _t = bcnt > 0 ?
        fg_ugrd_cp(ob, p1, strb + 323, 17, scfg) :
        fg_ugrd_cp(ob, p1, strb + 340, 18, scfg) in
      let tlen = bcnt > 0 ? 17 : 18 in
      sys_write(1, ob + (_t & 0), p1 + tlen)
    ) : (
      bcnt == 0 ? sys_write(1, strb + 358, 5) : (
        let p1 = iterate(fg_sg_emit_p_step, 32, 0, acfg + (_srt & 0)) in let _nl = fg_sb(ob, p1, 10) in
        sys_write(1, ob + (_nl & 0), p1 + 1)
      )
    )
  ) in
  (bcnt > 0 ? 75 : 0) + (_out & 0);


// =========================================================================
// Native pure-GS zero-libc --workspace-protect (capsule & ledger parity)
// =========================================================================
/// Initializes ledger verifier string pool word iw0.
effect(mmap) fn fg_wp_iw0(b:int) -> int = buf_set_u64(b,0,8102938293810179373) + buf_set_u64(b,8,8390050456938046305) + buf_set_u64(b,16,8031938131742974821) + buf_set_u64(b,24,3271129974504123250) + buf_set_u64(b,32,3275352116401500784) + buf_set_u64(b,40,7021161758322944099) + buf_set_u64(b,48,8097862650668542068) + buf_set_u64(b,56,28263141367117171) + buf_set_u64(b,64,7815279654878784813) + buf_set_u64(b,72,3242717528684589925) + buf_set_u64(b,80,3276762806965597741) + buf_set_u64(b,88,3242717511558653292) + buf_set_u64(b,96,8516025894697134637) + buf_set_u64(b,104,8299960843193250401) + buf_set_u64(b,112,8391100500073149029) + buf_set_u64(b,120,7162743645905449583) + buf_set_u64(b,128,8243124913752601135) + buf_set_u64(b,136,7815279654878785401);
/// Initializes ledger verifier string pool word iw1.
effect(mmap) fn fg_wp_iw1(b:int) -> int = buf_set_u64(b,144,8386112019199193957) + buf_set_u64(b,152,7379555244520272757) + buf_set_u64(b,160,8390050456753431913) + buf_set_u64(b,168,4996218651208344421) + buf_set_u64(b,176,6127785307363756370) + buf_set_u64(b,184,4992598942643738190) + buf_set_u64(b,192,5928222843049085508) + buf_set_u64(b,200,5135305668001746783) + buf_set_u64(b,208,8865973863509348933) + buf_set_u64(b,216,7308345433982591778) + buf_set_u64(b,224,2459563780554910047) + buf_set_u64(b,232,8463496752511721516) + buf_set_u64(b,240,2318265438153876083) + buf_set_u64(b,248,7307484473462191650) + buf_set_u64(b,256,7310875413188321892) + buf_set_u64(b,264,9035755136716507773) + buf_set_u64(b,272,7307484473462191626) + buf_set_u64(b,280,7379555244527482212);
/// Initializes ledger verifier string pool word iw2.
effect(mmap) fn fg_wp_iw2(b:int) -> int = buf_set_u64(b,288,7809653445423818089) + buf_set_u64(b,296,7956017156253901929) + buf_set_u64(b,304,7306919307200592743) + buf_set_u64(b,312,8367752027160141682) + buf_set_u64(b,320,7309942666754880882) + buf_set_u64(b,328,2459029316100387681) + buf_set_u64(b,336,7791925590283676527) + buf_set_u64(b,344,7741511229405357157) + buf_set_u64(b,352,7310305785733462562) + buf_set_u64(b,360,8030869648866156588) + buf_set_u64(b,368,8028900134403842670) + buf_set_u64(b,376,8386107321400781667) + buf_set_u64(b,384,7308254207167767144) + buf_set_u64(b,392,2480198475529414500) + buf_set_u64(b,400,3199090019644350522) + buf_set_u64(b,408,7957705928737956384) + buf_set_u64(b,416,7310308017975605794) + buf_set_u64(b,424,7022364357790168419);
/// Initializes ledger verifier string pool word iw3.
effect(mmap) fn fg_wp_iw3(b:int) -> int = buf_set_u64(b,432,7308254207167767156) + buf_set_u64(b,440,2480198475529414500) + buf_set_u64(b,448,3199090019644350522) + buf_set_u64(b,456,7957705928737956384) + buf_set_u64(b,464,7022922066754026018) + buf_set_u64(b,472,7957705966452238700) + buf_set_u64(b,480,5207110392832752930) + buf_set_u64(b,488,4850179171081208645) + buf_set_u64(b,496,5211862482226005323) + buf_set_u64(b,504,4847360028133316362) + buf_set_u64(b,512,5070857765049548107) + buf_set_u64(b,520,4854687258093832513) + buf_set_u64(b,528,5062418978861958472) + buf_set_u64(b,536,5281982745147673157) + buf_set_u64(b,544,5927123344457028435) + buf_set_u64(b,552,2631);
/// Initializes ledger verifier state/constants (strs).
effect(mmap) fn fg_wp_init_strs(b:int) -> int = fg_wp_iw0(b) + fg_wp_iw1(b) + fg_wp_iw2(b) + fg_wp_iw3(b);

/// Iterate step for ledger verifier (cid).
effect(mmap) fn fg_wp_cid_step(ok:int, i:int, cfg:int) -> int =
  ok == 0 ? 0 : (
    let p = buf_u64(cfg, 0) in let c = fg_ub(p, i) in
    let safe = ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) ||
                (c >= 97 && c <= 122) || c == 45 || c == 95 || c == 46) ? 1 : 0 in
    safe == 0 ? 0 : (
      (c == 46 && i > 0 && fg_ub(p, i - 1) == 46) ? 0 : 1
    )
  );

/// Performs ledger verifier operation (cid valid).
effect(mmap) fn fg_wp_cid_valid(p:int, n:int, cfg:int) -> int =
  (n <= 0 || n > 200 || fg_ub(p, 0) == 46) ? 0 : (
    let _c = buf_set_u64(cfg, 0, p) in
    iterate(fg_wp_cid_step, n, 1, cfg + (_c & 0))
  );

/// Matches NUL-terminated CLI flag for wp.
effect(mmap) fn fg_eq_wp(p:int, mem:int) -> int =
  let strb = mem + 58368 in let scfg = mem + 67584 in let _is = fg_wp_init_strs(strb) in
  fg_sc_eq_str(p, fg_ugrd_cstr_len(p), strb + 0, 19, scfg + (_is & 0));

/// Matches NUL-terminated CLI flag for wp chk.
effect(mmap) fn fg_eq_wp_chk(p:int, mem:int) -> int =
  let strb = mem + 58368 in let scfg = mem + 67584 in let _is = fg_wp_init_strs(strb) in
  fg_sc_eq_str(p, fg_ugrd_cstr_len(p), strb + 20, 30, scfg + (_is & 0));

/// Validates target path for ledger verifier (fail-closed, NUL-terminated).
effect(mmap, fs_ro, openat, close, write) fn fg_wp_check_path(raw:int, mem:int) -> int =
  let strb = mem + 58368 in let scfg = mem + 67584 in let pathb = mem + 49152 in let _is = fg_wp_init_strs(strb) in
  fg_sc_path_valid(raw, scfg + (_is & 0)) == 0 ? (
    let w = sys_write(1, strb + 483, 22) in 78 + (w & 0)
  ) : (
    let n = fg_ugrd_cstr_len(raw) in let _cp = fg_ugrd_cp(pathb, 0, raw, n, scfg) + fg_sb(pathb, n, 0) in let fd = sys_openat(0 - 100, pathb + (_cp & 0), 196608, 0) in
    fd < 0 ? (
      let w = sys_write(1, strb + 505, 19) in 79 + (w & 0)
    ) : (
      let _cl = sys_close(fd) in
      let w = sys_write(1, strb + 524, 14) in 0 + ((_cl + w) & 0)
    )
  );

// acfg: [0]=argc [8]=cid_p [16]=cid_l [24]=cdir_p [32]=cdir_l [40]=vled_p [48]=json [56]=strb [64]=scfg
/// Iterate step parsing CLI flags for ledger verifier.
effect(mmap) fn fg_wp_arg_step(dummy:int, k:int, acfg:int) -> int =
  let i = k + 2 in let argc = buf_u64(acfg, 0) in
  i >= argc ? 0 : (
    let a = cli_argv_ptr(i) in let al = fg_ugrd_cstr_len(a) in let strb = buf_u64(acfg, 56) in let scfg = buf_u64(acfg, 64) in
    fg_sc_eq_str(a, al, strb + 95, 6, scfg) == 1 ? (buf_set_u64(acfg, 48, 1) & 0) : (
    fg_sc_eq_str(a, al, strb + 51, 12, scfg) == 1 && i + 1 < argc ? (
      let v = cli_argv_ptr(i + 1) in
      (buf_set_u64(acfg, 8, v) + buf_set_u64(acfg, 16, fg_ugrd_cstr_len(v))) & 0
    ) : (
    fg_sc_eq_str(a, al, strb + 64, 14, scfg) == 1 && i + 1 < argc ? (
      let v = cli_argv_ptr(i + 1) in
      (buf_set_u64(acfg, 24, v) + buf_set_u64(acfg, 32, fg_ugrd_cstr_len(v))) & 0
    ) : (
    fg_sc_eq_str(a, al, strb + 79, 15, scfg) == 1 && i + 1 < argc ? (
      buf_set_u64(acfg, 40, cli_argv_ptr(i + 1)) & 0
    ) : 0)))
  );

/// Emits ledger verifier output (emit cid).
effect(mmap, write) fn fg_wp_emit_cid(ob:int, is_json:int, cid_p:int, cid_l:int, cid_ok:int, st_p:int, st_l:int, ver:int, strb:int, scfg:int) -> int =
  is_json == 0 ? (
    ver == 1 ? sys_write(1, strb + 174, 9) : sys_write(1, strb + 183, 11)
  ) : (
    let _a = fg_ugrd_cp(ob, 0, strb + 215, 16, scfg) in
    let p1 = cid_ok == 1 ? (
      let _cp = fg_ugrd_cp(ob, 16, cid_p, cid_l, scfg) in
      16 + cid_l + (_cp & 0)
    ) : 16 in
    let _b = fg_ugrd_cp(ob, p1, strb + 231, 14, scfg) in let p2 = p1 + 14 in let _s = fg_ugrd_cp(ob, p2, st_p, st_l, scfg) in let p3 = p2 + st_l in
    let _c = fg_ugrd_cp(ob, p3, strb + 245, 15, scfg) in let p4 = p3 + 15 in let tp = ver == 1 ? strb + 260 : strb + 266 in let tl = ver == 1 ? 6 : 7 in let _t = fg_ugrd_cp(ob, p4, tp, tl, scfg) in
    sys_write(1, ob + ((_a + _b + _s + _c + _t) & 0), p4 + tl)
  );

/// Performs ledger verifier operation (verify ledger).
effect(mmap, fs_ro, openat, read, close, write) fn fg_wp_verify_ledger(mem:int, vled_p:int, is_json:int, strb:int, scfg:int) -> int =
  let sb = mem + 69120 in let fbuf = mem + 70656 in let pathb = mem + 49152 in
  fg_sc_path_valid(vled_p, scfg) == 0 ? (
    let w = is_json == 1 ? sys_write(1, strb + 341, 47) : sys_write(1, strb + 204, 11) in
    78 + (w & 0)
  ) : (
    let vn = fg_ugrd_cstr_len(vled_p) in let _cp = fg_ugrd_cp(pathb, 0, vled_p, vn, scfg) + fg_sb(pathb, vn, 0) in let sr = fg_sc_secure_stat(pathb + (_cp & 0), sb) in
    sr != 0 ? (
      let w = is_json == 1 ? sys_write(1, strb + 388, 48) : sys_write(1, strb + 204, 11) in
      78 + (w & 0)
    ) : (
      let fd = sys_openat(0 - 100, pathb, 131072, 0) in
      fd < 0 ? (
        let w = is_json == 1 ? sys_write(1, strb + 388, 48) : sys_write(1, strb + 204, 11) in
        78 + (w & 0)
      ) : (
        let rn = fg_ugrd_read_all(fd, fbuf, 65536, scfg) in let _cl = sys_close(fd) in let _tc = buf_set_u64(scfg + 128, 0, fbuf) + buf_set_u64(scfg + 128, 8, rn) in
        let js = rn > 0 ? iterate(fg_sg_trim_s_step, 256, 0, scfg + 128 + (_tc & 0)) : 0 in let _tc2 = buf_set_u64(scfg + 128, 16, js) in let je = rn > 0 ? iterate(fg_sg_trim_e_step, 256, rn, scfg + 128 + (_tc2 & 0)) : 0 in
        let ok = (rn >= 2 && je > js + 1 && fg_ub(fbuf, js) == 123 && fg_ub(fbuf, je - 1) == 125 &&
                  fg_ugrd_find_sub(fbuf, je, strb + 163, 11, js, scfg) >= 0) ? 1 : 0 in
        ok == 1 ? (
          let w = is_json == 1 ? sys_write(1, strb + 305, 36) : sys_write(1, strb + 194, 10) in
          0 + ((_cl + w) & 0)
        ) : (
          let w = is_json == 1 ? sys_write(1, strb + 436, 47) : sys_write(1, strb + 204, 11) in
          78 + ((_cl + w) & 0)
        )
      )
    )
  );

/// Executes wp subcommand handler.
effect(mmap, fs_ro, openat, read, close, write) fn fg_do_wp(argc:int, mem:int) -> int =
  let ob = mem in let pathb = mem + 49152 in let fbuf = mem + 50176 in let strb = mem + 58368 in let scfg = mem + 67584 in let acfg = mem + 67840 in let sub = mem + 68096 in let _is = fg_wp_init_strs(strb) in
  let _i0 = buf_set_u64(acfg, 0, argc) + buf_set_u64(acfg, 8, 0) +
            buf_set_u64(acfg, 16, 0) + buf_set_u64(acfg, 24, strb + 102) +
            buf_set_u64(acfg, 32, 44) + buf_set_u64(acfg, 40, 0) +
            buf_set_u64(acfg, 48, 0) + buf_set_u64(acfg, 56, strb) +
            buf_set_u64(acfg, 64, scfg) in
  let _pa = iterate(fg_wp_arg_step, 16, 0, acfg + ((_is + _i0) & 0)) in let is_json = buf_u64(acfg, 48) in let vled_p = buf_u64(acfg, 40) in
  vled_p != 0 ? (fg_wp_verify_ledger(mem, vled_p, is_json, strb, scfg) + (_pa & 0)) : (
    let cid_p = buf_u64(acfg, 8) in let cid_l = buf_u64(acfg, 16) in let cdir_p = buf_u64(acfg, 24) in let cdir_l = buf_u64(acfg, 32) in
    cid_p == 0 ? (
      let w = sys_write(2, strb + 538, 16) in 78 + ((_pa + w) & 0)
    ) : (
      let cid_ok = fg_wp_cid_valid(cid_p, cid_l, sub) in let dir_ok = fg_sc_path_valid(cdir_p, scfg) in
      (cid_ok == 0 || dir_ok == 0) ? (
        let w = fg_wp_emit_cid(ob, is_json, cid_p, cid_l, cid_ok, strb + 291, 7, 0, strb, scfg) in
        78 + ((_pa + w) & 0)
      ) : (
        let _dcp = fg_ugrd_cp(pathb, 0, cdir_p, cdir_l, scfg) + fg_sb(pathb, cdir_l, 0) in let dfd = sys_openat(0 - 100, pathb + (_dcp & 0), 196608, 0) in
        dfd < 0 ? (
          let w = fg_wp_emit_cid(ob, is_json, cid_p, cid_l, 1, strb + 298, 7, 0, strb, scfg) in
          10 + ((_pa + w) & 0)
        ) : (
          let _cl0 = sys_close(dfd) in let _p1 = fg_sg_mk_path(pathb, cdir_p, cdir_l, cid_p, cid_l, strb + 147, 7, scfg) in let sfd = sys_openat(0 - 100, pathb + (_p1 & 0), 131072, 0) in
          sfd < 0 ? (
            let w = fg_wp_emit_cid(ob, is_json, cid_p, cid_l, 1, strb + 298, 7, 0, strb, scfg) in
            10 + ((_pa + _cl0 + w) & 0)
          ) : (
            let rn = fg_ugrd_read_all(sfd, fbuf, 256, scfg) in let _cl1 = sys_close(sfd) in
            rn <= 0 ? (
              let w = fg_wp_emit_cid(ob, is_json, cid_p, cid_l, 1, strb + 281, 10, 0, strb, scfg) in
              10 + ((_pa + _cl0 + _cl1 + w) & 0)
            ) : (
              let _tc = buf_set_u64(sub, 0, fbuf) + buf_set_u64(sub, 8, rn) in let cs = iterate(fg_sg_trim_s_step, 256, 0, sub + (_tc & 0)) in let _tc2 = buf_set_u64(sub, 16, cs) in
              let ce = iterate(fg_sg_trim_e_step, 256, rn, sub + (_tc2 & 0)) in let clen = ce > cs ? ce - cs : 0 in let ver = fg_sc_eq_str(fbuf + cs, clen, strb + 155, 8, scfg) in let st_p = ver == 1 ? strb + 273 : strb + 281 in
              let st_l = ver == 1 ? 8 : 10 in let w = fg_wp_emit_cid(ob, is_json, cid_p, cid_l, 1, st_p, st_l, ver, strb, scfg) in
              (ver == 1 ? 0 : 10) + ((_pa + _cl0 + _cl1 + w) & 0)
            )
          )
        )
      )
    )
  );


// ===== Mailbox longterm backup (GS-FLEET-SBIN-ZERO-LIBC) =====
/// Initializes mailbox-longterm-backup string pool iw0.
effect(mmap) fn fg_mb_iw0(b:int) -> int = buf_set_u64(b,0,8026096685789556013) + buf_set_u64(b,8,7310581819142581624) + buf_set_u64(b,16,8460965594855730546) + buf_set_u64(b,24,7811882150188089456) + buf_set_u64(b,32,7453016943754768226) + buf_set_u64(b,40,7161112829745063284) + buf_set_u64(b,48,7380385434711389547) + buf_set_u64(b,56,7218475257721742708) + buf_set_u64(b,64,3242713182412568946) + buf_set_u64(b,72,8678263224730217773) + buf_set_u64(b,80,8243122680554810413) + buf_set_u64(b,88,8103501179102834029) + buf_set_u64(b,96,7811882150188089432) + buf_set_u64(b,104,7453016943754768226) + buf_set_u64(b,112,7161112829745063284) + buf_set_u64(b,120,3418902227350222187);
/// Initializes mailbox-longterm-backup string pool iw1.
effect(mmap) fn fg_mb_iw1(b:int) -> int = buf_set_u64(b,128,8027796281842295149) + buf_set_u64(b,136,8241998737307825267) + buf_set_u64(b,144,8516025886005357871) + buf_set_u64(b,152,3416934072498221665) + buf_set_u64(b,160,8391162071780320612) + buf_set_u64(b,168,8317990617786180457) + buf_set_u64(b,176,8028843334840579177) + buf_set_u64(b,184,3418902227350219619) + buf_set_u64(b,192,8534995789211134316) + buf_set_u64(b,200,7021797314963272293) + buf_set_u64(b,208,7018630648259503463) + buf_set_u64(b,216,7811882150226257268) + buf_set_u64(b,224,7453016943754768226) + buf_set_u64(b,232,7378707280393561460) + buf_set_u64(b,240,8243124630319294835) + buf_set_u64(b,248,8316510670626055785);
/// Initializes mailbox-longterm-backup string pool iw2.
effect(mmap) fn fg_mb_iw2(b:int) -> int = buf_set_u64(b,256,3418922014264553071) + buf_set_u64(b,264,8391162071817808226) + buf_set_u64(b,272,7165064753834910569) + buf_set_u64(b,280,8103501179102822507) + buf_set_u64(b,288,32762592274376192) + buf_set_u64(b,296,7020267838157106477) + buf_set_u64(b,304,8387794255836179561) + buf_set_u64(b,312,8027716007091860069) + buf_set_u64(b,320,7306363812251202675) + buf_set_u64(b,328,34177672043310448) + buf_set_u64(b,336,7306363812251185459) + buf_set_u64(b,344,8749486259312209264) + buf_set_u64(b,352,7307984491639091712) + buf_set_u64(b,360,7526762302095061093) + buf_set_u64(b,368,3242644723835369836) + buf_set_u64(b,376,7311925430773443373);
/// Initializes mailbox-longterm-backup string pool iw3.
effect(mmap) fn fg_mb_iw3(b:int) -> int = buf_set_u64(b,384,13564676989022817) + buf_set_u64(b,392,8751390605029044271) + buf_set_u64(b,400,7810770566350843763) + buf_set_u64(b,408,7881702269307021359) + buf_set_u64(b,416,5278585310069325925) + buf_set_u64(b,424,4846227651298280012) + buf_set_u64(b,432,5065499905268667723) + buf_set_u64(b,440,5999164402972181844) + buf_set_u64(b,448,5278585310069328467) + buf_set_u64(b,456,4846227651298280012) + buf_set_u64(b,464,5065499905268667723) + buf_set_u64(b,472,5278577467476624724) + buf_set_u64(b,480,5278585310069328460) + buf_set_u64(b,488,4846227651298280012) + buf_set_u64(b,496,5933864437647693131) + buf_set_u64(b,504,6000776347062718037);
/// Initializes mailbox-longterm-backup string pool iw4.
effect(mmap) fn fg_mb_iw4(b:int) -> int = buf_set_u64(b,512,6363377693911764319) + buf_set_u64(b,520,4418125016189715039) + buf_set_u64(b,528,4705521996950817615) + buf_set_u64(b,536,4702425793819724873) + buf_set_u64(b,544,5931879788843453251) + buf_set_u64(b,552,6000776381289611615) + buf_set_u64(b,560,6363377693911764319) + buf_set_u64(b,568,4418125016189715039) + buf_set_u64(b,576,5496996620749918789) + buf_set_u64(b,584,6000776385718604383) + buf_set_u64(b,592,6363377693911764319) + buf_set_u64(b,600,4418125016189715039) + buf_set_u64(b,608,5423265565719548485) + buf_set_u64(b,616,5496996620749981450) + buf_set_u64(b,624,5423250129607479106) + buf_set_u64(b,632,5935553347200045141);
/// Initializes mailbox-longterm-backup string pool iw5.
effect(mmap) fn fg_mb_iw5(b:int) -> int = buf_set_u64(b,640,8888709573655155525) + buf_set_u64(b,648,3558162813679855906) + buf_set_u64(b,656,3180161891840504418) + buf_set_u64(b,664,2466321564961436706) + buf_set_u64(b,672,3256719550794838066) + buf_set_u64(b,680,3472339291346318898) + buf_set_u64(b,688,6583555816781000762) + buf_set_u64(b,696,4189022124003041915) + buf_set_u64(b,704,3616721686548722210) + buf_set_u64(b,712,3475143046599160365) + buf_set_u64(b,720,6736578388366998064) + buf_set_u64(b,728,2466321560594709339) + buf_set_u64(b,736,3775198888783393121) + buf_set_u64(b,744,4189021006118878498) + buf_set_u64(b,752,4189022124003041826) + buf_set_u64(b,760,34);
/// Initializes mailbox-longterm-backup string pool.
effect(mmap) fn fg_mb_init_strs(b:int) -> int = fg_mb_iw0(b) + fg_mb_iw1(b) + fg_mb_iw2(b) + fg_mb_iw3(b) + fg_mb_iw4(b) + fg_mb_iw5(b);

/// Matches NUL-terminated CLI flag --mailbox-longterm-backup.
effect(mmap) fn fg_eq_mb_bak(p:int, mem:int) -> int =
  let s = mem + 325632 in let c = mem + 326656 in let _i = fg_mb_init_strs(s) in
  fg_sc_eq_str(p, fg_ugrd_cstr_len(p), s + 0, 25, c + (_i & 0));

/// Matches NUL-terminated CLI flag --mailbox-longterm-backup-selftest.
effect(mmap) fn fg_eq_mb_st(p:int, mem:int) -> int =
  let s = mem + 325632 in let c = mem + 326656 in let _i = fg_mb_init_strs(s) in
  fg_sc_eq_str(p, fg_ugrd_cstr_len(p), s + 26, 34, c + (_i & 0));

/// Matches NUL-terminated CLI flag --dry-run for mailbox backup.
effect(mmap) fn fg_eq_mb_dry(p:int, mem:int) -> int =
  let s = mem + 325632 in let c = mem + 326656 in let _i = fg_mb_init_strs(s) in
  fg_sc_eq_str(p, fg_ugrd_cstr_len(p), s + 61, 9, c + (_i & 0));

/// Iterate step scanning for needle sub-slice in JSON buffer.
effect(mmap) fn fg_mb_find_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (
    let b = buf_u64(cfg, 0) in let n = buf_u64(cfg, 8) in
    let k = buf_u64(cfg, 16) in let kl = buf_u64(cfg, 24) in
    i + kl > n ? acc : (
      fg_sc_eq_str(b + i, kl, k, kl, cfg + 32) == 1 ? i : acc
    )
  );

/// Finds key substring offset in bounded buffer or -1.
effect(mmap) fn fg_mb_find(b:int, n:int, k:int, kl:int, cfg:int) -> int =
  (n <= 0 || kl <= 0 || kl > n || n > 1024) ? (0 - 1) : (
    let _c = buf_set_u64(cfg, 0, b) + buf_set_u64(cfg, 8, n) +
             buf_set_u64(cfg, 16, k) + buf_set_u64(cfg, 24, kl) in
    iterate(fg_mb_find_step, n, 0 - 1, cfg + (_c & 0))
  );

/// Validates snapshot JSON buffer has non-empty id and time fields.
effect(mmap) fn fg_mb_json_ok(b:int, n:int, s:int, cfg:int) -> int =
  let p1 = fg_mb_find(b, n, s + 747, 6, cfg) in
  let p2 = fg_mb_find(b, n, s + 753, 8, cfg) in
  (p1 >= 0 && p2 >= 0 && p1 + 7 < n && fg_ub(b, p1 + 6) != 34 && p2 + 9 < n && fg_ub(b, p2 + 8) != 34) ? 1 : 0;

/// Built-in positive and negative selftest for --mailbox-longterm-backup.
effect(mmap, write) fn fg_mb_selftest(mem:int) -> int =
  let s = mem + 325632 in let c = mem + 326656 in let _i = fg_mb_init_strs(s) in
  let ok1 = fg_eq_mb_bak(s + 0, mem) == 1 ? 1 : 0 in
  let ok2 = fg_eq_mb_st(s + 26, mem) == 1 ? 1 : 0 in
  let ok3 = fg_eq_mb_dry(s + 61, mem) == 1 ? 1 : 0 in
  let ok4 = fg_eq_mb_bak(s + 71, mem) == 0 ? 1 : 0 in
  let ok5 = fg_eq_mb_bak(s + 98, mem) == 0 ? 1 : 0 in
  let ok6 = fg_mb_json_ok(s + 646, 49, s, c) == 1 ? 1 : 0 in
  let ok7 = fg_mb_json_ok(s + 646, 0, s, c) == 0 ? 1 : 0 in
  let ok8 = fg_mb_json_ok(s + 695, 33, s, c) == 0 ? 1 : 0 in
  let ok9 = fg_mb_json_ok(s + 728, 19, s, c) == 0 ? 1 : 0 in
  let ok = (ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7 + ok8 + ok9) == 9 ? 1 : 0 in
  let w = ok == 1 ? sys_write(1, s + 418, 32) : sys_write(1, s + 450, 32) in
  ok == 1 && w == 32 ? (0 + (_i & 0)) : 1;

/// Executes fail-closed --mailbox-longterm-backup [--dry-run].
effect(mmap, fs_ro, fs_rw, openat, read, write, close, fork, execve, wait4, exit_group) fn fg_do_mb_bak(argc:int, mem:int) -> int =
  let s = mem + 325632 in let _i = fg_mb_init_strs(s) in
  let is_dry = (argc == 3 && fg_eq_mb_dry(cli_argv_ptr(2), mem) == 1) ? 1 : 0 in
  (argc != 2 && is_dry == 0) ? (let w = sys_write(1, s + 531, 27) in 64 + ((_i + w) & 0)) : (
    let mfd = sys_openat(0 - 100, s + 123, 196608, 0) in
    mfd < 0 ? (let w = sys_write(1, s + 558, 32) in 2 + ((_i + w) & 0)) : (
      let _mc = sys_close(mfd) in
      is_dry == 1 ? (let w = sys_write(1, s + 482, 28) in 0 + ((_i + _mc + w) & 0)) : (
        let lfd = sys_openat(0 - 100, s + 150, 131137, 384) in
        lfd < 0 ? (let w = sys_write(1, s + 590, 27) in 1 + ((_i + _mc + w) & 0)) : (
          let fl = sys_flock(lfd, 2) in
          fl < 0 ? (let _lc = sys_close(lfd) in let w = sys_write(1, s + 590, 27) in 75 + ((_i + _mc + _lc + w) & 0)) : (
            let _ug = sys_unlinkat(0 - 100, s + 187, 0) in
            let hb = mem + 326800 in let hfd = sys_openat(0 - 100, s + 392, 131072, 0) in
            let hn = hfd >= 0 ? sys_read(hfd, hb, 127) : 0 in
            let _hc = hfd >= 0 ? sys_close(hfd) : 0 in
            let hlen = (hn > 0 && fg_ub(hb, hn - 1) == 10) ? hn - 1 : (hn > 0 ? hn : 0) in
            let _hz = fg_sb(hb, hlen, 0) in
            let envp = mem + 327000 in let wstat = mem + 327024 in let argv = mem + 327040 in
            let _e0 = buf_set_u64(envp, 0, 0) in
            let _a1 = buf_set_u64(argv, 0, s + 259) + buf_set_u64(argv, 8, s + 275) + buf_set_u64(argv, 16, 0) in
            let r1 = fg_run_argv(s + 259, argv, envp, wstat) + ((_ug + _hc + _hz + _e0 + _a1) & 0) in
            let _a2 = buf_set_u64(argv, 8, s + 282) + buf_set_u64(argv, 16, s + 140) + buf_set_u64(argv, 24, s + 296) + buf_set_u64(argv, 32, s + 302) + buf_set_u64(argv, 40, s + 316) + buf_set_u64(argv, 48, hb) + buf_set_u64(argv, 56, 0) in
            let r2 = r1 != 0 ? r1 : fg_run_argv(s + 259, argv, envp, wstat) + (_a2 & 0) in
            let _a3 = buf_set_u64(argv, 8, s + 289) + buf_set_u64(argv, 16, s + 296) + buf_set_u64(argv, 24, s + 302) + buf_set_u64(argv, 32, s + 323) + buf_set_u64(argv, 40, s + 336) + buf_set_u64(argv, 48, s + 339) + buf_set_u64(argv, 56, s + 353) + buf_set_u64(argv, 64, s + 356) + buf_set_u64(argv, 72, s + 371) + buf_set_u64(argv, 80, s + 375) + buf_set_u64(argv, 88, s + 389) + buf_set_u64(argv, 96, 0) in
            let r3 = r2 != 0 ? r2 : fg_run_argv(s + 259, argv, envp, wstat) + (_a3 & 0) in
            let _ul = sys_flock(lfd, 8) in let _lc = sys_close(lfd) in
            r3 != 0 ? (let w = sys_write(1, s + 617, 29) in r3 + ((_ul + _lc + w) & 0)) : (
              let w = sys_write(1, s + 510, 21) in 0 + ((_ul + _lc + w) & 0)
            )
          )
        )
      )
    )
  );

/// Program entrypoint dispatching fleet-manifest-gc CLI subcommands.
effect(mmap, fs_ro, fs_rw, openat, read, write, close, getdents64, time, fork, execve, wait4, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(524288) in let argc = cli_argc() in let is_st = argc >= 2 ? fg_eq_selftest(cli_argv_ptr(1)) : 0 in
  is_st == 1 ? (
    let ok0 = fg_selftest(mem, mem + 128) in let sm = mem + 323712 in let so1 = mem + 323800 in let so2 = mem + 323840 in let _sh0 = fg_sha_mem(sm, 0, mem, so1) in
    let ok_e = (fg_ub(so1, 0) == 227 && fg_ub(so1, 1) == 176 && fg_ub(so1, 2) == 196 && fg_ub(so1, 3) == 66 && fg_ub(so1, 31) == 85) ? 1 : 0 in
    let _sabc = fg_sb(sm, 0, 97) + fg_sb(sm, 1, 98) + fg_sb(sm, 2, 99) in let _sh1 = fg_sha_mem(sm, 3, mem, so2) in
    let ok_a = (fg_ub(so2, 0) == 186 && fg_ub(so2, 1) == 120 && fg_ub(so2, 2) == 22 && fg_ub(so2, 3) == 191 && fg_ub(so2, 31) == 173) ? 1 : 0 in
    let stbl = mem + 324096 in let _st0 = buf_set_u64(stbl, 48, 10) + buf_set_u64(stbl + 64, 48, 30) + buf_set_u64(stbl + 128, 48, 20) in let _st1 = fg_sort_desc_mtime(stbl, 3, mem + 323200, mem + 323456) in
    let ok_s = buf_u64(stbl, 48) == 30 && buf_u64(stbl + 64, 48) == 20 && buf_u64(stbl + 128, 48) == 10 ? 1 : 0 in
    let ok = ok0 == 1 && ok_e == 1 && ok_a == 1 && ok_s == 1 ? (1 + ((_sh0 + _sabc + _sh1 + _st0 + _st1) & 0)) : 0 in let ob = mem + 256 in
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
      let rc = fg_do_auto_cleanup(mem) in let w = rc == 0 ? sys_write(1, "GS_AUTO_CLEANUP=OK\n", 19) : 0 in
      sys_exit(rc == 0 && w == 19 ? 0 : (rc != 0 ? rc : 1))
    ) : (
    let is_amc = argc >= 3 ? fg_eq_am_chk(cli_argv_ptr(1)) : 0 in
    is_amc == 1 ? sys_exit(fg_am_check_path(cli_argv_ptr(2), mem)) : (
      let is_am = argc >= 2 ? fg_eq_am(cli_argv_ptr(1)) : 0 in
      is_am == 1 ? sys_exit(fg_do_am(argc, mem)) : (
    let is_scc = argc >= 3 ? fg_eq_sc_chk(cli_argv_ptr(1)) : 0 in
    is_scc == 1 ? sys_exit(fg_sc_check_path(cli_argv_ptr(2), mem)) : (
      let is_sc = argc >= 2 ? fg_eq_sc(cli_argv_ptr(1)) : 0 in
      is_sc == 1 ? sys_exit(fg_do_sc(argc, mem)) : (
    let is_ugrdc = argc >= 3 ? fg_eq_ugrd_chk(cli_argv_ptr(1)) : 0 in
    is_ugrdc == 1 ? sys_exit(fg_ug_check_path(cli_argv_ptr(2), mem)) : (
      let is_ugrd = argc >= 2 ? fg_eq_ugrd(cli_argv_ptr(1)) : 0 in
      is_ugrd == 1 ? sys_exit(fg_do_ugrd(argc, mem)) : (
    let is_sgc = argc >= 3 ? fg_eq_sg_chk(cli_argv_ptr(1), mem) : 0 in
    is_sgc == 1 ? sys_exit(fg_sg_check_path(cli_argv_ptr(2), mem)) : (
      let is_sg = argc >= 2 ? fg_eq_sg(cli_argv_ptr(1), mem) : 0 in
      is_sg == 1 ? sys_exit(fg_do_sg(argc, mem)) : (
    let is_wpc = argc >= 3 ? fg_eq_wp_chk(cli_argv_ptr(1), mem) : 0 in
    is_wpc == 1 ? sys_exit(fg_wp_check_path(cli_argv_ptr(2), mem)) : (
      let is_wp = argc >= 2 ? fg_eq_wp(cli_argv_ptr(1), mem) : 0 in
      is_wp == 1 ? sys_exit(fg_do_wp(argc, mem)) : (
      let is_mbst = argc >= 2 ? fg_eq_mb_st(cli_argv_ptr(1), mem) : 0 in
      is_mbst == 1 ? sys_exit(fg_mb_selftest(mem)) : (
        let is_mb = argc >= 2 ? fg_eq_mb_bak(cli_argv_ptr(1), mem) : 0 in
        is_mb == 1 ? sys_exit(fg_do_mb_bak(argc, mem)) : fg_run_default_or_fsgc(argc, mem)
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
    )
    )
    )
  );
