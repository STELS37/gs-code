// Pure-GS zero-libc canonical repo-wide path, import, effect & direct-build.tsv gate
// (GS-CANON-ARCH-ENFORCEMENT-FULL-SWEEP-CI salt=49401 + GS-CANON-GATE-DECLARATIVE-DEP-AUDIT-V1 salt=121401).
// Usage:
//   gs_canon_path_and_import_gate.elf --selftest
//   gs_canon_path_and_import_gate.elf --check-db <direct-build.tsv>
//   gs_canon_path_and_import_gate.elf --check-seed-bundle <dir>
//   gs_canon_path_and_import_gate.elf <gs_paths_file>
// Exit codes:
//   0 = PASS
//   2 = FAIL (stale local-activate-parts/, invalid effect(cli_args), missing import, unreadable file,
//             or malformed/missing source/--dep in direct-build.tsv)
// Memory layout from `mem` (1 MiB):
//   0x00000 (0)       : arg (8 KiB)
//   0x02000 (8192)    : pbuf (8 KiB)
//   0x04000 (16384)   : cand (8 KiB)
//   0x06000 (24576)   : imp_buf (8 KiB)
//   0x08000 (32768)   : st (256 B: +0 files/rows, +8 imports/deps, +16 issues, +24 flen, +32 file_len,
//                       +40 llen, +48 line_start, +56 list_start, +64 db_src, +72 db_prev_kind,
//                       +80 db_cols, +88 db_tok_start, +96 db_line_rc, +104 db_check_fs, +112 db_cur_line,
//                       +120 db_cur_len)
//   0x08100 (33024)   : tmp (256 B)
//   0x08200 (33280)   : out (256 B)
//   0x08400 (33792)   : ndl_parts ("local-activate-parts/", 21 B)
//   0x08500 (34048)   : ndl_eff ("effect(cli_args", 15 B)
//   0x08600 (34304)   : ndl_imp ("import \"", 8 B)
//   0x08700 (34560)   : ndl_self ("--selftest", 10 B)
//   0x08800 (34816)   : ndl_chkdb ("--check-db", 10 B)
//   0x08900 (35072)   : ndl_det ("--det-compile", 13 B)
//   0x08A00 (35328)   : ndl_dep ("--dep", 5 B)
//   0x08B00 (35584)   : ndl_cache (".gs-cache/", 10 B)
//   0x09000 (36864)   : tbuf (4 KiB selftest scratch)
//   0x10000 (65536)   : lbuf (192 KiB)
//   0x40000 (262144)  : fbuf (512 KiB)

effect(openat) fn w27_cpi_fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 0, 0);
effect(read)   fn w27_cpi_fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write)  fn w27_cpi_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close)  fn w27_cpi_fx_close(fd:int) -> int = sys_close(fd);
effect(mmap)   fn w27_cpi_fx_mmap_rw(n:int) -> int = sys_mmap_rw(n);

effect(mmap) fn cb(p:int, i:int) -> int = buf_byte(p, i) & 255;
effect(mmap) fn w27_cpi_wb(p:int, i:int, v:int) -> int = let r = buf_set_byte(p, i, v & 255) in r & 0;

effect(mmap) fn w27_cpi_st_get(st:int, off:int) -> int =
  cb(st, off) | (cb(st, off + 1) << 8) | (cb(st, off + 2) << 16) | (cb(st, off + 3) << 24) |
  (cb(st, off + 4) << 32) | (cb(st, off + 5) << 40) | (cb(st, off + 6) << 48) | (cb(st, off + 7) << 56);

effect(mmap) fn w27_cpi_st_set(st:int, off:int, v:int) -> int =
  let a = w27_cpi_wb(st, off, v & 255) | w27_cpi_wb(st, off + 1, (v >> 8) & 255) in
  let b = w27_cpi_wb(st, off + 2, (v >> 16) & 255) | w27_cpi_wb(st, off + 3, (v >> 24) & 255) in
  let c = w27_cpi_wb(st, off + 4, (v >> 32) & 255) | w27_cpi_wb(st, off + 5, (v >> 40) & 255) in
  let d = w27_cpi_wb(st, off + 6, (v >> 48) & 255) | w27_cpi_wb(st, off + 7, (v >> 56) & 255) in
  (a | b | c | d) & 0;

effect(mmap) fn w27_cpi_st_inc(st:int, off:int) -> int = w27_cpi_st_set(st, off, w27_cpi_st_get(st, off) + 1);

effect(mmap) fn argv_copy_step(i:int, k:int, idx:int, dst:int) -> int =
  let c = cli_argv_byte(idx, i) & 255 in
  let u = w27_cpi_wb(dst, i, c) in
  c == 0 ? i : i + 1 + u;
effect(mmap) fn argv_copy(idx:int, dst:int) -> int = iterate(argv_copy_step, 4096, 0, idx, dst);

effect(mmap) fn eq_mem_step(st:int, k:int, a:int, b:int, n:int) -> int = st < 0 || st >= n ? st : (cb(a, st) == cb(b, st) ? st + 1 : 0 - 1);
effect(mmap) fn eq_mem(a:int, b:int, n:int) -> int = n <= 0 ? 1 : (iterate(eq_mem_step, n + 1, 0, a, b, n) == n ? 1 : 0);

effect(mmap) fn w27_cpi_find_sub_step(pos:int, k:int, hay:int, hlen:int, ndl:int, nlen:int) -> int =
  pos < 0 ? pos :
  pos + nlen > hlen ? 0 - 1 :
  eq_mem(hay + pos, ndl, nlen) == 1 ? (0 - 100 - pos) : pos + 1;
effect(mmap) fn w27_cpi_find_sub(hay:int, hlen:int, ndl:int, nlen:int) -> int =
  nlen <= 0 || nlen > hlen ? 0 - 1 :
  let r = iterate(w27_cpi_find_sub_step, hlen + 1, 0, hay, hlen, ndl, nlen) in
  r <= (0 - 100) ? (0 - 100 - r) : 0 - 1;

effect(mmap) fn w27_cpi_copy_step(i:int, k:int, dst:int, src:int, n:int) -> int =
  i >= n ? i : (let u = w27_cpi_wb(dst, i, cb(src, i)) in i + 1 + u);
effect(mmap) fn w27_cpi_copy_bytes(dst:int, src:int, n:int) -> int = n <= 0 ? 0 : iterate(w27_cpi_copy_step, n + 1, 0, dst, src, n);

effect(mmap) fn fmt_u64_rev(acc:int, k:int, tmp:int) -> int =
  let cur = acc >> 16 in
  let len = acc & 65535 in
  (cur == 0 && len > 0) ? acc :
  let u = w27_cpi_wb(tmp, len, 48 + (cur % 10)) in
  (((cur / 10) << 16) | (len + 1)) + u;

effect(mmap) fn rev_copy_step(i:int, k:int, dst:int, tmp:int, n:int) -> int =
  i >= n ? i : (let u = w27_cpi_wb(dst, i, cb(tmp, n - 1 - i)) in i + 1 + u);

effect(write, mmap) fn w27_cpi_write_u64(fd:int, v:int, tmp:int, out:int) -> int =
  v == 0 ? (let u = w27_cpi_wb(out, 0, 48) in w27_cpi_fx_write(fd, out, 1) + u) :
  let acc = iterate(fmt_u64_rev, 24, v << 16, tmp) in
  let n = acc & 65535 in
  let u = iterate(rev_copy_step, n + 1, 0, out, tmp, n) in
  w27_cpi_fx_write(fd, out, n) + (u & 0);

effect(openat, close) fn w27_cpi_file_exists(p:int) -> int =
  let fd = w27_cpi_fx_open_ro(p) in
  fd < 0 ? 0 : (let u = w27_cpi_fx_close(fd) in 1 + (u & 0));

effect(mmap) fn w27_cpi_last_slash_step(acc:int, k:int, p:int, n:int) -> int =
  let pos = acc & 65535 in
  let best = acc >> 16 in
  pos >= n ? acc : (cb(p, pos) == 47 ? (((pos + 1) << 16) | (pos + 1)) : ((best << 16) | (pos + 1)));

effect(openat, close, mmap) fn check_import_exists(mem:int, imp_len:int) -> int =
  let pbuf = mem + 8192 in
  let cand = mem + 16384 in
  let imp_buf = mem + 24576 in
  let file_len = w27_cpi_st_get(mem + 32768, 32) in
  let u1 = w27_cpi_copy_bytes(cand, imp_buf, imp_len) + w27_cpi_wb(cand, imp_len, 0) in
  w27_cpi_file_exists(cand) == 1 ? (1 + (u1 & 0)) :
  let u2 = w27_cpi_wb(cand, imp_len, 46) + w27_cpi_wb(cand, imp_len + 1, 103) + w27_cpi_wb(cand, imp_len + 2, 115) + w27_cpi_wb(cand, imp_len + 3, 0) in
  w27_cpi_file_exists(cand) == 1 ? (1 + (u2 & 0)) :
  let ls = iterate(w27_cpi_last_slash_step, file_len + 1, 0, pbuf, file_len) >> 16 in
  ls <= 0 ? 0 :
  let u3 = w27_cpi_copy_bytes(cand, pbuf, ls) + w27_cpi_copy_bytes(cand + ls, imp_buf, imp_len) + w27_cpi_wb(cand, ls + imp_len, 0) in
  w27_cpi_file_exists(cand) == 1 ? (1 + (u3 & 0)) : 0;

effect(mmap) fn init_needles(mem:int) -> int =
  // "local-activate-parts/" (21 B) at mem+33792
  let p = mem + 33792 in
  let u1 = w27_cpi_wb(p,0,108)+w27_cpi_wb(p,1,111)+w27_cpi_wb(p,2,99)+w27_cpi_wb(p,3,97)+w27_cpi_wb(p,4,108)+w27_cpi_wb(p,5,45)+w27_cpi_wb(p,6,97)+w27_cpi_wb(p,7,99)+w27_cpi_wb(p,8,116)+w27_cpi_wb(p,9,105)+w27_cpi_wb(p,10,118)+w27_cpi_wb(p,11,97)+w27_cpi_wb(p,12,116)+w27_cpi_wb(p,13,101)+w27_cpi_wb(p,14,45)+w27_cpi_wb(p,15,112)+w27_cpi_wb(p,16,97)+w27_cpi_wb(p,17,114)+w27_cpi_wb(p,18,116)+w27_cpi_wb(p,19,115)+w27_cpi_wb(p,20,47) in
  // "effect(cli_args" (15 B) at mem+34048
  let e = mem + 34048 in
  let u2 = w27_cpi_wb(e,0,101)+w27_cpi_wb(e,1,102)+w27_cpi_wb(e,2,102)+w27_cpi_wb(e,3,101)+w27_cpi_wb(e,4,99)+w27_cpi_wb(e,5,116)+w27_cpi_wb(e,6,40)+w27_cpi_wb(e,7,99)+w27_cpi_wb(e,8,108)+w27_cpi_wb(e,9,105)+w27_cpi_wb(e,10,95)+w27_cpi_wb(e,11,97)+w27_cpi_wb(e,12,114)+w27_cpi_wb(e,13,103)+w27_cpi_wb(e,14,115) in
  // "import \"" (8 B) at mem+34304
  let m = mem + 34304 in
  let u3 = w27_cpi_wb(m,0,105)+w27_cpi_wb(m,1,109)+w27_cpi_wb(m,2,112)+w27_cpi_wb(m,3,111)+w27_cpi_wb(m,4,114)+w27_cpi_wb(m,5,116)+w27_cpi_wb(m,6,32)+w27_cpi_wb(m,7,34) in
  // "--selftest" (10 B) at mem+34560
  let s = mem + 34560 in
  let u4 = w27_cpi_wb(s,0,45)+w27_cpi_wb(s,1,45)+w27_cpi_wb(s,2,115)+w27_cpi_wb(s,3,101)+w27_cpi_wb(s,4,108)+w27_cpi_wb(s,5,102)+w27_cpi_wb(s,6,116)+w27_cpi_wb(s,7,101)+w27_cpi_wb(s,8,115)+w27_cpi_wb(s,9,116) in
  // "--check-db" (10 B) at mem+34816
  let d = mem + 34816 in
  let u5 = w27_cpi_wb(d,0,45)+w27_cpi_wb(d,1,45)+w27_cpi_wb(d,2,99)+w27_cpi_wb(d,3,104)+w27_cpi_wb(d,4,101)+w27_cpi_wb(d,5,99)+w27_cpi_wb(d,6,107)+w27_cpi_wb(d,7,45)+w27_cpi_wb(d,8,100)+w27_cpi_wb(d,9,98) in
  // "--det-compile" (13 B) at mem+35072
  let c = mem + 35072 in
  let u6 = w27_cpi_wb(c,0,45)+w27_cpi_wb(c,1,45)+w27_cpi_wb(c,2,100)+w27_cpi_wb(c,3,101)+w27_cpi_wb(c,4,116)+w27_cpi_wb(c,5,45)+w27_cpi_wb(c,6,99)+w27_cpi_wb(c,7,111)+w27_cpi_wb(c,8,109)+w27_cpi_wb(c,9,112)+w27_cpi_wb(c,10,105)+w27_cpi_wb(c,11,108)+w27_cpi_wb(c,12,101) in
  // "--dep" (5 B) at mem+35328
  let q = mem + 35328 in
  let u7 = w27_cpi_wb(q,0,45)+w27_cpi_wb(q,1,45)+w27_cpi_wb(q,2,100)+w27_cpi_wb(q,3,101)+w27_cpi_wb(q,4,112) in
  // ".gs-cache/" (10 B) at mem+35584
  let g = mem + 35584 in
  let u8 = w27_cpi_wb(g,0,46)+w27_cpi_wb(g,1,103)+w27_cpi_wb(g,2,115)+w27_cpi_wb(g,3,45)+w27_cpi_wb(g,4,99)+w27_cpi_wb(g,5,97)+w27_cpi_wb(g,6,99)+w27_cpi_wb(g,7,104)+w27_cpi_wb(g,8,101)+w27_cpi_wb(g,9,47) in
  // "gs-seed.x86_64.elf" (18 B) at mem+35840
  let sd = mem + 35840 in
  let u9 = w27_cpi_wb(sd,0,103)+w27_cpi_wb(sd,1,115)+w27_cpi_wb(sd,2,45)+w27_cpi_wb(sd,3,115)+w27_cpi_wb(sd,4,101)+w27_cpi_wb(sd,5,101)+w27_cpi_wb(sd,6,100)+w27_cpi_wb(sd,7,46)+w27_cpi_wb(sd,8,120)+w27_cpi_wb(sd,9,56)+w27_cpi_wb(sd,10,54)+w27_cpi_wb(sd,11,95)+w27_cpi_wb(sd,12,54)+w27_cpi_wb(sd,13,52)+w27_cpi_wb(sd,14,46)+w27_cpi_wb(sd,15,101)+w27_cpi_wb(sd,16,108)+w27_cpi_wb(sd,17,102) in
  // "fn main" (7 B) at mem+36096
  let fm = mem + 36096 in
  let u10 = w27_cpi_wb(fm,0,102)+w27_cpi_wb(fm,1,110)+w27_cpi_wb(fm,2,32)+w27_cpi_wb(fm,3,109)+w27_cpi_wb(fm,4,97)+w27_cpi_wb(fm,5,105)+w27_cpi_wb(fm,6,110) in
  // "--check-seed-bundle" (19 B) at mem+36352
  let sb = mem + 36352 in
  let u11 = w27_cpi_wb(sb,0,45)+w27_cpi_wb(sb,1,45)+w27_cpi_wb(sb,2,99)+w27_cpi_wb(sb,3,104)+w27_cpi_wb(sb,4,101)+w27_cpi_wb(sb,5,99)+w27_cpi_wb(sb,6,107)+w27_cpi_wb(sb,7,45)+w27_cpi_wb(sb,8,115)+w27_cpi_wb(sb,9,101)+w27_cpi_wb(sb,10,101)+w27_cpi_wb(sb,11,100)+w27_cpi_wb(sb,12,45)+w27_cpi_wb(sb,13,98)+w27_cpi_wb(sb,14,117)+w27_cpi_wb(sb,15,110)+w27_cpi_wb(sb,16,100)+w27_cpi_wb(sb,17,108)+w27_cpi_wb(sb,18,101) in
  (u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8 + u9 + u10 + u11) & 0;

effect(mmap) fn w27_cpi_skip_ws_step(i:int, k:int, s:int, n:int) -> int = i >= n ? i : ((cb(s, i) == 32 || cb(s, i) == 9) ? i + 1 : i);
effect(mmap) fn w27_cpi_skip_ws(s:int, n:int) -> int = iterate(w27_cpi_skip_ws_step, n + 1, 0, s, n);

effect(mmap) fn w27_cpi_find_q_step(i:int, k:int, s:int, n:int) -> int = i < 0 ? i : (i >= n ? 0 - 1 : (cb(s, i) == 34 ? (0 - 100 - i) : i + 1));
effect(mmap) fn find_q(s:int, n:int) -> int =
  let r = iterate(w27_cpi_find_q_step, n + 1, 0, s, n) in
  r <= (0 - 100) ? (0 - 100 - r) : 0 - 1;

effect(mmap) fn cpi_skip_eff_step(i:int, k:int, p:int, n:int) -> int =
  i < 0 || i >= n ? i : (cb(p, i) == 41 ? (0 - 100 - i) : i + 1);

effect(mmap) fn cpi_check_entry_order(st:int, p:int, n:int) -> int =
  let o0 = (n >= 7 && cb(p,0)==101 && cb(p,1)==102 && cb(p,2)==102 && cb(p,3)==101 && cb(p,4)==99 && cb(p,5)==116 && cb(p,6)==40) ? (
    let r = iterate(cpi_skip_eff_step, n + 1, 7, p, n) in
    r <= (0 - 100) ? (0 - 100 - r + 1 + w27_cpi_skip_ws(p + (0 - 100 - r + 1), n - (0 - 100 - r + 1))) : n
  ) : 0 in
  let q = p + o0 in
  let m = n - o0 in
  (m >= 3 && cb(q,0)==102 && cb(q,1)==110 && cb(q,2)==32) ? (
    (m >= 8 && cb(q,3)==109 && cb(q,4)==97 && cb(q,5)==105 && cb(q,6)==110 && cb(q,7)==40) ? (
      let u = w27_cpi_st_set(st, 144, 1) in u & 0
    ) : (w27_cpi_st_get(st, 144) == 1 ? 5 : 0)
  ) : 0;

effect(openat, close, mmap) fn w27_cpi_scan_line(mem:int, ls:int, llen:int, check_fs:int) -> int =
  let ws = w27_cpi_skip_ws(ls, llen) in
  let p = ls + ws in
  let n = llen - ws in
  n <= 1 ? 0 :
  (n >= 2 && cb(p, 0) == 47 && cb(p, 1) == 47) ? 0 :
  w27_cpi_find_sub(p, n, mem + 33792, 21) >= 0 ? 1 :
  w27_cpi_find_sub(p, n, mem + 34048, 15) >= 0 ? 2 :
  (n >= 9 && eq_mem(p, mem + 34304, 8) == 1) ? (
    let ql = find_q(p + 8, n - 8) in
    ql <= 0 ? 3 :
    check_fs == 0 ? 4 :
    let u = w27_cpi_copy_bytes(mem + 24576, p + 8, ql) + w27_cpi_wb(mem + 24576, ql, 0) in
    (check_import_exists(mem, ql) == 1 ? 4 : 3) + (u & 0)
  ) : cpi_check_entry_order(mem + 32768, p, n);

effect(write, mmap) fn emit_issue(mem:int, rc:int) -> int =
  let st = mem + 32768 in
  let pbuf = mem + 8192 in
  let flen = w27_cpi_st_get(st, 32) in
  let u1 = w27_cpi_st_inc(st, 16) in
  let u2 = rc == 1 ? sys_write(2, "FAIL E_STALE_PARTS_PATH ", 24) :
           (rc == 2 ? sys_write(2, "FAIL E_BAD_EFFECT_CLI_ARGS ", 27) :
           (rc == 5 ? sys_write(2, "FAIL E_ENTRY_HIJACK ", 20) :
                      sys_write(2, "FAIL E_MISSING_IMPORT ", 22))) in
  let u3 = w27_cpi_fx_write(2, pbuf, flen) in
  let u4 = sys_write(2, "\n", 1) in
  (u1 + u2 + u3 + u4) & 0;

effect(openat, write, close, mmap) fn w27_cpi_scan_byte_step(i:int, k:int, mem:int) -> int =
  let st = mem + 32768 in
  let flen = w27_cpi_st_get(st, 24) in
  i >= flen ? i :
  let fbuf = mem + 262144 in
  let c = cb(fbuf, i) in
  (c == 10 || i + 1 == flen) ? (
    let lstart = w27_cpi_st_get(st, 48) in
    let llen = (c == 10) ? (i - lstart) : (i + 1 - lstart) in
    let rc = llen > 0 ? w27_cpi_scan_line(mem, fbuf + lstart, llen, 1) : 0 in
    let u = (rc == 4) ? w27_cpi_st_inc(st, 8) : ((rc == 1 || rc == 2 || rc == 3 || rc == 5) ? emit_issue(mem, rc) : 0) in
    let us = w27_cpi_st_set(st, 48, i + 1) in
    i + 1 + ((u + us) & 0)
  ) : (i + 1);

effect(openat, read, write, close, mmap) fn scan_one_file(mem:int, file_len:int) -> int =
  let pbuf = mem + 8192 in
  let st = mem + 32768 in
  let fbuf = mem + 262144 in
  let fd = w27_cpi_fx_open_ro(pbuf) in
  fd < 0 ? (let u = w27_cpi_st_inc(st, 16) + sys_write(2, "FAIL E_UNREADABLE ", 18) + w27_cpi_fx_write(2, pbuf, file_len) + sys_write(2, "\n", 1) in 1 + (u & 0)) :
  let n = w27_cpi_fx_read(fd, fbuf, 524280) in
  let uc = w27_cpi_fx_close(fd) in
  let uf = w27_cpi_st_inc(st, 0) + w27_cpi_st_set(st, 24, n) + w27_cpi_st_set(st, 32, file_len) + w27_cpi_st_set(st, 48, 0) + w27_cpi_st_set(st, 144, 0) in
  n <= 0 ? ((uc + uf) & 0) :
  let us = iterate(w27_cpi_scan_byte_step, n, 0, mem) in
  (uc + uf + us) & 0;

effect(openat, read, write, close, mmap) fn list_byte_step(i:int, k:int, mem:int) -> int =
  let st = mem + 32768 in
  let llen = w27_cpi_st_get(st, 40) in
  i >= llen ? i :
  let lbuf = mem + 65536 in
  let c = cb(lbuf, i) in
  (c == 10 || i + 1 == llen) ? (
    let lstart = w27_cpi_st_get(st, 56) in
    let plen = (c == 10) ? (i - lstart) : (i + 1 - lstart) in
    let pbuf = mem + 8192 in
    let u1 = plen > 0 ? (w27_cpi_copy_bytes(pbuf, lbuf + lstart, plen) + w27_cpi_wb(pbuf, plen, 0) + scan_one_file(mem, plen)) : 0 in
    let u2 = w27_cpi_st_set(st, 56, i + 1) in
    i + 1 + ((u1 + u2) & 0)
  ) : (i + 1);

// ---- direct-build.tsv declarative checker ----
effect(openat, write, close, mmap) fn emit_db_issue(mem:int, kind:int, tok:int, tlen:int) -> int =
  let st = mem + 32768 in
  let u1 = w27_cpi_st_inc(st, 16) in
  let u2 = kind == 1 ? sys_write(2, "FAIL E_DB_MISSING_SRC ", 22) :
           (kind == 2 ? sys_write(2, "FAIL E_DB_MISSING_DEP ", 22) :
           (kind == 4 ? sys_write(2, "FAIL E_DB_HARDCODED_SEED ", 25) :
           (kind == 5 ? sys_write(2, "FAIL E_DB_SIBLING_SHADOW ", 25) :
                        sys_write(2, "FAIL E_DB_BAD_ROW ", 18)))) in
  let u3 = tlen > 0 ? w27_cpi_fx_write(2, tok, tlen) : 0 in
  let u4 = sys_write(2, "\n", 1) in
  (u1 + u2 + u3 + u4) & 0;

effect(openat, read, close, mmap) fn file_has_fn_main(mem:int, path:int) -> int =
  let fd = w27_cpi_fx_open_ro(path) in
  fd < 0 ? 0 :
  let fbuf = mem + 262144 in
  let n = w27_cpi_fx_read(fd, fbuf, 524280) in
  let uc = w27_cpi_fx_close(fd) in
  (n >= 7 && w27_cpi_find_sub(fbuf, n, mem + 36096, 7) >= 0) ? (1 + (uc & 0)) : (uc & 0);

effect(openat, read, close, mmap) fn check_db_shadow(mem:int, src_ptr:int, src_len:int) -> int =
  let st = mem + 32768 in
  let tgt_ptr = w27_cpi_st_get(st, 128) in
  let tgt_len = w27_cpi_st_get(st, 136) in
  (tgt_len <= 0 || src_len < 4) ? 0 :
  let is_gs = (cb(src_ptr, src_len - 3) == 46 && cb(src_ptr, src_len - 2) == 103 && cb(src_ptr, src_len - 1) == 115) ? 1 : 0 in
  is_gs == 0 ? 0 :
  let t_slash = iterate(w27_cpi_last_slash_step, tgt_len + 1, 0, tgt_ptr, tgt_len) >> 16 in
  let tb_ptr = tgt_ptr + t_slash in
  let tb_raw = tgt_len - t_slash in
  let is_elf = (tb_raw > 4 && cb(tb_ptr, tb_raw - 4) == 46 && cb(tb_ptr, tb_raw - 3) == 101 && cb(tb_ptr, tb_raw - 2) == 108 && cb(tb_ptr, tb_raw - 1) == 102) ? 1 : 0 in
  let tb_len = is_elf == 1 ? (tb_raw - 4) : tb_raw in
  let s_slash = iterate(w27_cpi_last_slash_step, src_len + 1, 0, src_ptr, src_len) >> 16 in
  let sb_ptr = src_ptr + s_slash in
  let sb_len = src_len - s_slash - 3 in
  (tb_len <= 0 || (tb_len == sb_len && eq_mem(tb_ptr, sb_ptr, tb_len) == 1)) ? 0 :
  let cand = mem + 16384 in
  let u1 = (s_slash > 0 ? w27_cpi_copy_bytes(cand, src_ptr, s_slash) : 0) +
           w27_cpi_copy_bytes(cand + s_slash, tb_ptr, tb_len) +
           w27_cpi_wb(cand, s_slash + tb_len, 46) +
           w27_cpi_wb(cand, s_slash + tb_len + 1, 103) +
           w27_cpi_wb(cand, s_slash + tb_len + 2, 115) +
           w27_cpi_wb(cand, s_slash + tb_len + 3, 0) in
  file_has_fn_main(mem, cand) + (u1 & 0);

effect(openat, read, write, close, mmap) fn check_db_token(mem:int, tok:int, tlen:int) -> int =
  let st = mem + 32768 in
  let prev = w27_cpi_st_get(st, 72) in
  let check_fs = w27_cpi_st_get(st, 104) in
  let cur_col = w27_cpi_st_get(st, 80) in
  let utgt = cur_col == 0 ? (w27_cpi_st_set(st, 128, tok) + w27_cpi_st_set(st, 136, tlen)) : 0 in
  let ucol = w27_cpi_st_inc(st, 80) in
  let is_seed = (tlen >= 18 && w27_cpi_find_sub(tok, tlen, mem + 35840, 18) >= 0) ? 1 : 0 in
  let seed_rc = is_seed == 1 ? (let ue = w27_cpi_st_set(st, 96, 4) + emit_db_issue(mem, 4, tok, tlen) in 4 + (ue & 0)) : 0 in
  let err_rc =
    seed_rc != 0 ? seed_rc :
    (prev == 1 && tlen > 0) ? (
      let us = w27_cpi_st_inc(st, 64) in
      let is_cache = (tlen >= 10 && eq_mem(tok, mem + 35584, 10) == 1) ? 1 : 0 in
      (is_cache == 1 || check_fs == 0) ? (us & 0) :
      let uc = w27_cpi_copy_bytes(mem + 8192, tok, tlen) + w27_cpi_wb(mem + 8192, tlen, 0) in
      w27_cpi_file_exists(mem + 8192) == 0 ?
        (let ue = w27_cpi_st_set(st, 96, 1) + emit_db_issue(mem, 1, tok, tlen) in 1 + ((us + uc + ue) & 0)) :
        (check_db_shadow(mem, tok, tlen) == 1 ?
          (let ue = w27_cpi_st_set(st, 96, 5) + emit_db_issue(mem, 5, tok, tlen) in 5 + ((us + uc + ue) & 0)) :
          ((us + uc) & 0))
    ) :
    (prev == 2 && tlen > 0) ? (
      let ud = w27_cpi_st_inc(st, 8) in
      check_fs == 0 ? (ud & 0) :
      let uc = w27_cpi_copy_bytes(mem + 8192, tok, tlen) + w27_cpi_wb(mem + 8192, tlen, 0) in
      w27_cpi_file_exists(mem + 8192) == 1 ? ((ud + uc) & 0) :
      (let ue = w27_cpi_st_set(st, 96, 2) + emit_db_issue(mem, 2, tok, tlen) in 2 + ((ud + uc + ue) & 0))
    ) : 0 in
  let next_prev =
    (tlen == 13 && eq_mem(tok, mem + 35072, 13) == 1) ? 1 :
    (tlen == 5 && eq_mem(tok, mem + 35328, 5) == 1) ? 2 : 0 in
  let up = w27_cpi_st_set(st, 72, next_prev) in
  (utgt + ucol + up + err_rc) & 0;

effect(openat, read, write, close, mmap) fn db_tok_step(i:int, k:int, mem:int) -> int =
  let st = mem + 32768 in
  let lbuf = w27_cpi_st_get(st, 112) in
  let llen = w27_cpi_st_get(st, 120) in
  i >= llen ? i :
  let c = cb(lbuf, i) in
  (c == 9 || i + 1 == llen) ? (
    let ts = w27_cpi_st_get(st, 88) in
    let tl = (c == 9) ? (i - ts) : (i + 1 - ts) in
    let u1 = check_db_token(mem, lbuf + ts, tl) in
    let u2 = w27_cpi_st_set(st, 88, i + 1) in
    i + 1 + ((u1 + u2) & 0)
  ) : (i + 1);

effect(openat, read, write, close, mmap) fn scan_db_line(mem:int, ls:int, llen:int, check_fs:int) -> int =
  let st = mem + 32768 in
  llen <= 0 ? 0 :
  cb(ls, 0) == 35 ? 0 :
  let u0 = w27_cpi_st_set(st, 72, 0) + w27_cpi_st_set(st, 80, 0) + w27_cpi_st_set(st, 88, 0) +
           w27_cpi_st_set(st, 96, 0) + w27_cpi_st_set(st, 104, check_fs) +
           w27_cpi_st_set(st, 112, ls) + w27_cpi_st_set(st, 120, llen) +
           w27_cpi_st_set(st, 128, 0) + w27_cpi_st_set(st, 136, 0) in
  let ur = iterate(db_tok_step, llen, 0, mem) in
  let cols = w27_cpi_st_get(st, 80) in
  let lrc = w27_cpi_st_get(st, 96) in
  let ur_row = w27_cpi_st_inc(st, 0) in
  cols < 4 ? (let ue = check_fs == 1 ? emit_db_issue(mem, 3, ls, llen) : 0 in 3 + ((u0 + ur + ur_row + ue) & 0)) :
  lrc + ((u0 + ur + ur_row) & 0);

effect(openat, read, write, close, mmap) fn db_line_step(i:int, k:int, mem:int) -> int =
  let st = mem + 32768 in
  let llen = w27_cpi_st_get(st, 40) in
  i >= llen ? i :
  let lbuf = mem + 65536 in
  let c = cb(lbuf, i) in
  (c == 10 || i + 1 == llen) ? (
    let lstart = w27_cpi_st_get(st, 56) in
    let plen = (c == 10) ? (i - lstart) : (i + 1 - lstart) in
    let u1 = plen > 0 ? scan_db_line(mem, lbuf + lstart, plen, 1) : 0 in
    let u2 = w27_cpi_st_set(st, 56, i + 1) in
    i + 1 + ((u1 + u2) & 0)
  ) : (i + 1);

effect(openat, read, write, close, mmap) fn w27_cpi_do_selftest(mem:int) -> int =
  let tb = mem + 36864 in
  let u1 = w27_cpi_st_set(mem + 32768, 32, 0) in
  // Case A: comment line with stale path -> 0
  let ua = w27_cpi_wb(tb,0,47)+w27_cpi_wb(tb,1,47)+w27_cpi_wb(tb,2,32)+w27_cpi_copy_bytes(tb+3,mem+33792,21) in
  let r_a = w27_cpi_scan_line(mem, tb, 24, 0) + (ua & 0) in
  // Case B: code line with stale path -> 1
  let r_b = w27_cpi_scan_line(mem, mem + 33792, 21, 0) in
  // Case C: code line with invalid effect(cli_args -> 2
  let r_c = w27_cpi_scan_line(mem, mem + 34048, 15, 0) in
  // Case D: missing import -> 3
  let ud = w27_cpi_copy_bytes(tb, mem+34304, 8)+w27_cpi_wb(tb,8,95)+w27_cpi_wb(tb,9,95)+w27_cpi_wb(tb,10,120)+w27_cpi_wb(tb,11,46)+w27_cpi_wb(tb,12,103)+w27_cpi_wb(tb,13,115)+w27_cpi_wb(tb,14,34) in
  let r_d = w27_cpi_scan_line(mem, tb, 15, 1) + (ud & 0) in
  // Case E: malformed direct-build.tsv row (< 4 cols) -> 3
  let ue = w27_cpi_wb(tb,0,97)+w27_cpi_wb(tb,1,9)+w27_cpi_wb(tb,2,98) in
  let r_e = scan_db_line(mem, tb, 3, 0) + (ue & 0) in
  // Case F: direct-build.tsv row with missing --dep file -> 2
  let uf = w27_cpi_wb(tb,0,97)+w27_cpi_wb(tb,1,9)+w27_cpi_wb(tb,2,98)+w27_cpi_wb(tb,3,9)+w27_cpi_wb(tb,4,48)+w27_cpi_wb(tb,5,9)+
           w27_cpi_copy_bytes(tb+6, mem+35328, 5)+w27_cpi_wb(tb,11,9)+
           w27_cpi_wb(tb,12,95)+w27_cpi_wb(tb,13,95)+w27_cpi_wb(tb,14,122)+w27_cpi_wb(tb,15,46)+w27_cpi_wb(tb,16,103)+w27_cpi_wb(tb,17,115) in
  let r_f = scan_db_line(mem, tb, 18, 1) + (uf & 0) in
  // Case G: direct-build.tsv row with hardcoded gs-seed.x86_64.elf -> 4
  let ug = w27_cpi_wb(tb,0,97)+w27_cpi_wb(tb,1,9)+w27_cpi_wb(tb,2,98)+w27_cpi_wb(tb,3,9)+w27_cpi_wb(tb,4,48)+w27_cpi_wb(tb,5,9)+
           w27_cpi_copy_bytes(tb+6, mem+35840, 18) in
  let r_g = scan_db_line(mem, tb, 24, 0) + (ug & 0) in
  // Case H: missing bundle dir -> fail-closed rc=1
  let uh = w27_cpi_wb(mem,0,47)+w27_cpi_wb(mem,1,95)+w27_cpi_wb(mem,2,95)+w27_cpi_wb(mem,3,110)+w27_cpi_wb(mem,4,111)+w27_cpi_wb(mem,5,0) in
  let r_h = sb_check_dir(mem, 5) + (uh & 0) in
  // Case I: fn h() after fn main() -> 5 (E_ENTRY_HIJACK)
  let ui0 = w27_cpi_st_set(mem + 32768, 144, 0) in
  let ui1 = w27_cpi_wb(tb,0,102)+w27_cpi_wb(tb,1,110)+w27_cpi_wb(tb,2,32)+w27_cpi_wb(tb,3,109)+w27_cpi_wb(tb,4,97)+w27_cpi_wb(tb,5,105)+w27_cpi_wb(tb,6,110)+w27_cpi_wb(tb,7,40) in
  let ri1 = w27_cpi_scan_line(mem, tb, 8, 0) + ((ui0 + ui1) & 0) in
  let ui2 = w27_cpi_wb(tb,3,104)+w27_cpi_wb(tb,4,40) in
  let r_i = w27_cpi_scan_line(mem, tb, 5, 0) + ((ri1 + ui2) & 0) in
  let ui3 = w27_cpi_st_set(mem + 32768, 144, 0) in
  (r_a == 0 && r_b == 1 && r_c == 2 && r_d == 3 && r_e == 3 && r_f == 2 && r_g == 4 && r_h == 1 && r_i == 5 && (ui3 & 0) == 0) ? (
    let u2 = sys_write(1, "GS_CANON_PATH_IMPORT_SELFTEST=PASS cases=9/9 salt=131911\n", 57) in (u1 + u2) & 0
  ) : (
    let u2 = sys_write(2, "GS_CANON_PATH_IMPORT_SELFTEST=FAIL\n", 35) in 2 + ((u1 + u2) & 0)
  );



effect(mmap) fn sb_put_seed(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 103) + w27_cpi_wb(dst, off + 2, 115) + w27_cpi_wb(dst, off + 3, 45) + w27_cpi_wb(dst, off + 4, 115) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 101) + w27_cpi_wb(dst, off + 7, 100) + w27_cpi_wb(dst, off + 8, 46) + w27_cpi_wb(dst, off + 9, 120) + w27_cpi_wb(dst, off + 10, 56) + w27_cpi_wb(dst, off + 11, 54) + w27_cpi_wb(dst, off + 12, 95) + w27_cpi_wb(dst, off + 13, 54) + w27_cpi_wb(dst, off + 14, 52) + w27_cpi_wb(dst, off + 15, 46) + w27_cpi_wb(dst, off + 16, 101) + w27_cpi_wb(dst, off + 17, 108) + w27_cpi_wb(dst, off + 18, 102) + w27_cpi_wb(dst, off + 19, 0) in 19 + (u & 0);

effect(mmap) fn sb_put_seed_sha(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 103) + w27_cpi_wb(dst, off + 2, 115) + w27_cpi_wb(dst, off + 3, 45) + w27_cpi_wb(dst, off + 4, 115) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 101) + w27_cpi_wb(dst, off + 7, 100) + w27_cpi_wb(dst, off + 8, 46) + w27_cpi_wb(dst, off + 9, 120) + w27_cpi_wb(dst, off + 10, 56) + w27_cpi_wb(dst, off + 11, 54) + w27_cpi_wb(dst, off + 12, 95) + w27_cpi_wb(dst, off + 13, 54) + w27_cpi_wb(dst, off + 14, 52) + w27_cpi_wb(dst, off + 15, 46) + w27_cpi_wb(dst, off + 16, 101) + w27_cpi_wb(dst, off + 17, 108) + w27_cpi_wb(dst, off + 18, 102) + w27_cpi_wb(dst, off + 19, 46) + w27_cpi_wb(dst, off + 20, 115) + w27_cpi_wb(dst, off + 21, 104) + w27_cpi_wb(dst, off + 22, 97) + w27_cpi_wb(dst, off + 23, 50) + w27_cpi_wb(dst, off + 24, 53) + w27_cpi_wb(dst, off + 25, 54) + w27_cpi_wb(dst, off + 26, 0) in 26 + (u & 0);

effect(mmap) fn sb_put_sums(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 115) + w27_cpi_wb(dst, off + 2, 116) + w27_cpi_wb(dst, off + 3, 97) + w27_cpi_wb(dst, off + 4, 103) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 115) + w27_cpi_wb(dst, off + 7, 47) + w27_cpi_wb(dst, off + 8, 83) + w27_cpi_wb(dst, off + 9, 72) + w27_cpi_wb(dst, off + 10, 65) + w27_cpi_wb(dst, off + 11, 50) + w27_cpi_wb(dst, off + 12, 53) + w27_cpi_wb(dst, off + 13, 54) + w27_cpi_wb(dst, off + 14, 83) + w27_cpi_wb(dst, off + 15, 85) + w27_cpi_wb(dst, off + 16, 77) + w27_cpi_wb(dst, off + 17, 83) + w27_cpi_wb(dst, off + 18, 0) in 18 + (u & 0);

effect(mmap) fn sb_put_s0(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 115) + w27_cpi_wb(dst, off + 2, 116) + w27_cpi_wb(dst, off + 3, 97) + w27_cpi_wb(dst, off + 4, 103) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 115) + w27_cpi_wb(dst, off + 7, 47) + w27_cpi_wb(dst, off + 8, 103) + w27_cpi_wb(dst, off + 9, 115) + w27_cpi_wb(dst, off + 10, 95) + w27_cpi_wb(dst, off + 11, 108) + w27_cpi_wb(dst, off + 12, 97) + w27_cpi_wb(dst, off + 13, 117) + w27_cpi_wb(dst, off + 14, 110) + w27_cpi_wb(dst, off + 15, 99) + w27_cpi_wb(dst, off + 16, 104) + w27_cpi_wb(dst, off + 17, 101) + w27_cpi_wb(dst, off + 18, 114) + w27_cpi_wb(dst, off + 19, 95) + w27_cpi_wb(dst, off + 20, 112) + w27_cpi_wb(dst, off + 21, 50) + w27_cpi_wb(dst, off + 22, 46) + w27_cpi_wb(dst, off + 23, 101) + w27_cpi_wb(dst, off + 24, 108) + w27_cpi_wb(dst, off + 25, 102) + w27_cpi_wb(dst, off + 26, 0) in 26 + (u & 0);

effect(mmap) fn sb_put_s1(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 115) + w27_cpi_wb(dst, off + 2, 116) + w27_cpi_wb(dst, off + 3, 97) + w27_cpi_wb(dst, off + 4, 103) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 115) + w27_cpi_wb(dst, off + 7, 47) + w27_cpi_wb(dst, off + 8, 110) + w27_cpi_wb(dst, off + 9, 97) + w27_cpi_wb(dst, off + 10, 116) + w27_cpi_wb(dst, off + 11, 105) + w27_cpi_wb(dst, off + 12, 118) + w27_cpi_wb(dst, off + 13, 101) + w27_cpi_wb(dst, off + 14, 45) + w27_cpi_wb(dst, off + 15, 114) + w27_cpi_wb(dst, off + 16, 101) + w27_cpi_wb(dst, off + 17, 99) + w27_cpi_wb(dst, off + 18, 111) + w27_cpi_wb(dst, off + 19, 114) + w27_cpi_wb(dst, off + 20, 100) + w27_cpi_wb(dst, off + 21, 45) + w27_cpi_wb(dst, off + 22, 101) + w27_cpi_wb(dst, off + 23, 108) + w27_cpi_wb(dst, off + 24, 102) + w27_cpi_wb(dst, off + 25, 45) + w27_cpi_wb(dst, off + 26, 108) + w27_cpi_wb(dst, off + 27, 105) + w27_cpi_wb(dst, off + 28, 110) + w27_cpi_wb(dst, off + 29, 107) + w27_cpi_wb(dst, off + 30, 101) + w27_cpi_wb(dst, off + 31, 114) + w27_cpi_wb(dst, off + 32, 45) + w27_cpi_wb(dst, off + 33, 108) + w27_cpi_wb(dst, off + 34, 105) + w27_cpi_wb(dst, off + 35, 110) + w27_cpi_wb(dst, off + 36, 117) + w27_cpi_wb(dst, off + 37, 120) + w27_cpi_wb(dst, off + 38, 46) + w27_cpi_wb(dst, off + 39, 101) + w27_cpi_wb(dst, off + 40, 108) + w27_cpi_wb(dst, off + 41, 102) + w27_cpi_wb(dst, off + 42, 0) in 42 + (u & 0);

effect(mmap) fn sb_put_s2(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 115) + w27_cpi_wb(dst, off + 2, 116) + w27_cpi_wb(dst, off + 3, 97) + w27_cpi_wb(dst, off + 4, 103) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 115) + w27_cpi_wb(dst, off + 7, 47) + w27_cpi_wb(dst, off + 8, 110) + w27_cpi_wb(dst, off + 9, 97) + w27_cpi_wb(dst, off + 10, 116) + w27_cpi_wb(dst, off + 11, 105) + w27_cpi_wb(dst, off + 12, 118) + w27_cpi_wb(dst, off + 13, 101) + w27_cpi_wb(dst, off + 14, 45) + w27_cpi_wb(dst, off + 15, 114) + w27_cpi_wb(dst, off + 16, 101) + w27_cpi_wb(dst, off + 17, 99) + w27_cpi_wb(dst, off + 18, 111) + w27_cpi_wb(dst, off + 19, 114) + w27_cpi_wb(dst, off + 20, 100) + w27_cpi_wb(dst, off + 21, 45) + w27_cpi_wb(dst, off + 22, 101) + w27_cpi_wb(dst, off + 23, 109) + w27_cpi_wb(dst, off + 24, 105) + w27_cpi_wb(dst, off + 25, 116) + w27_cpi_wb(dst, off + 26, 116) + w27_cpi_wb(dst, off + 27, 101) + w27_cpi_wb(dst, off + 28, 114) + w27_cpi_wb(dst, off + 29, 45) + w27_cpi_wb(dst, off + 30, 108) + w27_cpi_wb(dst, off + 31, 105) + w27_cpi_wb(dst, off + 32, 110) + w27_cpi_wb(dst, off + 33, 117) + w27_cpi_wb(dst, off + 34, 120) + w27_cpi_wb(dst, off + 35, 46) + w27_cpi_wb(dst, off + 36, 101) + w27_cpi_wb(dst, off + 37, 108) + w27_cpi_wb(dst, off + 38, 102) + w27_cpi_wb(dst, off + 39, 0) in 39 + (u & 0);

effect(mmap) fn sb_put_s3(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 115) + w27_cpi_wb(dst, off + 2, 116) + w27_cpi_wb(dst, off + 3, 97) + w27_cpi_wb(dst, off + 4, 103) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 115) + w27_cpi_wb(dst, off + 7, 47) + w27_cpi_wb(dst, off + 8, 110) + w27_cpi_wb(dst, off + 9, 97) + w27_cpi_wb(dst, off + 10, 116) + w27_cpi_wb(dst, off + 11, 105) + w27_cpi_wb(dst, off + 12, 118) + w27_cpi_wb(dst, off + 13, 101) + w27_cpi_wb(dst, off + 14, 45) + w27_cpi_wb(dst, off + 15, 114) + w27_cpi_wb(dst, off + 16, 101) + w27_cpi_wb(dst, off + 17, 99) + w27_cpi_wb(dst, off + 18, 111) + w27_cpi_wb(dst, off + 19, 114) + w27_cpi_wb(dst, off + 20, 100) + w27_cpi_wb(dst, off + 21, 45) + w27_cpi_wb(dst, off + 22, 105) + w27_cpi_wb(dst, off + 23, 110) + w27_cpi_wb(dst, off + 24, 115) + w27_cpi_wb(dst, off + 25, 116) + w27_cpi_wb(dst, off + 26, 114) + w27_cpi_wb(dst, off + 27, 117) + w27_cpi_wb(dst, off + 28, 99) + w27_cpi_wb(dst, off + 29, 116) + w27_cpi_wb(dst, off + 30, 105) + w27_cpi_wb(dst, off + 31, 111) + w27_cpi_wb(dst, off + 32, 110) + w27_cpi_wb(dst, off + 33, 45) + w27_cpi_wb(dst, off + 34, 97) + w27_cpi_wb(dst, off + 35, 116) + w27_cpi_wb(dst, off + 36, 108) + w27_cpi_wb(dst, off + 37, 97) + w27_cpi_wb(dst, off + 38, 115) + w27_cpi_wb(dst, off + 39, 46) + w27_cpi_wb(dst, off + 40, 115) + w27_cpi_wb(dst, off + 41, 51) + w27_cpi_wb(dst, off + 42, 50) + w27_cpi_wb(dst, off + 43, 0) in 43 + (u & 0);

effect(mmap) fn sb_put_s4(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 115) + w27_cpi_wb(dst, off + 2, 116) + w27_cpi_wb(dst, off + 3, 97) + w27_cpi_wb(dst, off + 4, 103) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 115) + w27_cpi_wb(dst, off + 7, 47) + w27_cpi_wb(dst, off + 8, 110) + w27_cpi_wb(dst, off + 9, 97) + w27_cpi_wb(dst, off + 10, 116) + w27_cpi_wb(dst, off + 11, 105) + w27_cpi_wb(dst, off + 12, 118) + w27_cpi_wb(dst, off + 13, 101) + w27_cpi_wb(dst, off + 14, 45) + w27_cpi_wb(dst, off + 15, 114) + w27_cpi_wb(dst, off + 16, 101) + w27_cpi_wb(dst, off + 17, 99) + w27_cpi_wb(dst, off + 18, 111) + w27_cpi_wb(dst, off + 19, 114) + w27_cpi_wb(dst, off + 20, 100) + w27_cpi_wb(dst, off + 21, 45) + w27_cpi_wb(dst, off + 22, 112) + w27_cpi_wb(dst, off + 23, 114) + w27_cpi_wb(dst, off + 24, 111) + w27_cpi_wb(dst, off + 25, 106) + w27_cpi_wb(dst, off + 26, 101) + w27_cpi_wb(dst, off + 27, 99) + w27_cpi_wb(dst, off + 28, 116) + w27_cpi_wb(dst, off + 29, 111) + w27_cpi_wb(dst, off + 30, 114) + w27_cpi_wb(dst, off + 31, 45) + w27_cpi_wb(dst, off + 32, 108) + w27_cpi_wb(dst, off + 33, 105) + w27_cpi_wb(dst, off + 34, 110) + w27_cpi_wb(dst, off + 35, 117) + w27_cpi_wb(dst, off + 36, 120) + w27_cpi_wb(dst, off + 37, 46) + w27_cpi_wb(dst, off + 38, 101) + w27_cpi_wb(dst, off + 39, 108) + w27_cpi_wb(dst, off + 40, 102) + w27_cpi_wb(dst, off + 41, 0) in 41 + (u & 0);

effect(mmap) fn sb_put_s5(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 115) + w27_cpi_wb(dst, off + 2, 116) + w27_cpi_wb(dst, off + 3, 97) + w27_cpi_wb(dst, off + 4, 103) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 115) + w27_cpi_wb(dst, off + 7, 47) + w27_cpi_wb(dst, off + 8, 110) + w27_cpi_wb(dst, off + 9, 97) + w27_cpi_wb(dst, off + 10, 116) + w27_cpi_wb(dst, off + 11, 105) + w27_cpi_wb(dst, off + 12, 118) + w27_cpi_wb(dst, off + 13, 101) + w27_cpi_wb(dst, off + 14, 45) + w27_cpi_wb(dst, off + 15, 115) + w27_cpi_wb(dst, off + 16, 111) + w27_cpi_wb(dst, off + 17, 117) + w27_cpi_wb(dst, off + 18, 114) + w27_cpi_wb(dst, off + 19, 99) + w27_cpi_wb(dst, off + 20, 101) + w27_cpi_wb(dst, off + 21, 45) + w27_cpi_wb(dst, off + 22, 105) + w27_cpi_wb(dst, off + 23, 110) + w27_cpi_wb(dst, off + 24, 118) + w27_cpi_wb(dst, off + 25, 101) + w27_cpi_wb(dst, off + 26, 110) + w27_cpi_wb(dst, off + 27, 116) + w27_cpi_wb(dst, off + 28, 111) + w27_cpi_wb(dst, off + 29, 114) + w27_cpi_wb(dst, off + 30, 121) + w27_cpi_wb(dst, off + 31, 45) + w27_cpi_wb(dst, off + 32, 98) + w27_cpi_wb(dst, off + 33, 117) + w27_cpi_wb(dst, off + 34, 105) + w27_cpi_wb(dst, off + 35, 108) + w27_cpi_wb(dst, off + 36, 100) + w27_cpi_wb(dst, off + 37, 101) + w27_cpi_wb(dst, off + 38, 114) + w27_cpi_wb(dst, off + 39, 45) + w27_cpi_wb(dst, off + 40, 108) + w27_cpi_wb(dst, off + 41, 105) + w27_cpi_wb(dst, off + 42, 110) + w27_cpi_wb(dst, off + 43, 117) + w27_cpi_wb(dst, off + 44, 120) + w27_cpi_wb(dst, off + 45, 46) + w27_cpi_wb(dst, off + 46, 101) + w27_cpi_wb(dst, off + 47, 108) + w27_cpi_wb(dst, off + 48, 102) + w27_cpi_wb(dst, off + 49, 0) in 49 + (u & 0);

effect(mmap) fn sb_put_s6(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 115) + w27_cpi_wb(dst, off + 2, 116) + w27_cpi_wb(dst, off + 3, 97) + w27_cpi_wb(dst, off + 4, 103) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 115) + w27_cpi_wb(dst, off + 7, 47) + w27_cpi_wb(dst, off + 8, 110) + w27_cpi_wb(dst, off + 9, 97) + w27_cpi_wb(dst, off + 10, 116) + w27_cpi_wb(dst, off + 11, 105) + w27_cpi_wb(dst, off + 12, 118) + w27_cpi_wb(dst, off + 13, 101) + w27_cpi_wb(dst, off + 14, 45) + w27_cpi_wb(dst, off + 15, 115) + w27_cpi_wb(dst, off + 16, 111) + w27_cpi_wb(dst, off + 17, 117) + w27_cpi_wb(dst, off + 18, 114) + w27_cpi_wb(dst, off + 19, 99) + w27_cpi_wb(dst, off + 20, 101) + w27_cpi_wb(dst, off + 21, 45) + w27_cpi_wb(dst, off + 22, 105) + w27_cpi_wb(dst, off + 23, 110) + w27_cpi_wb(dst, off + 24, 118) + w27_cpi_wb(dst, off + 25, 101) + w27_cpi_wb(dst, off + 26, 110) + w27_cpi_wb(dst, off + 27, 116) + w27_cpi_wb(dst, off + 28, 111) + w27_cpi_wb(dst, off + 29, 114) + w27_cpi_wb(dst, off + 30, 121) + w27_cpi_wb(dst, off + 31, 45) + w27_cpi_wb(dst, off + 32, 114) + w27_cpi_wb(dst, off + 33, 101) + w27_cpi_wb(dst, off + 34, 115) + w27_cpi_wb(dst, off + 35, 111) + w27_cpi_wb(dst, off + 36, 108) + w27_cpi_wb(dst, off + 37, 118) + w27_cpi_wb(dst, off + 38, 101) + w27_cpi_wb(dst, off + 39, 114) + w27_cpi_wb(dst, off + 40, 45) + w27_cpi_wb(dst, off + 41, 108) + w27_cpi_wb(dst, off + 42, 105) + w27_cpi_wb(dst, off + 43, 110) + w27_cpi_wb(dst, off + 44, 117) + w27_cpi_wb(dst, off + 45, 120) + w27_cpi_wb(dst, off + 46, 46) + w27_cpi_wb(dst, off + 47, 101) + w27_cpi_wb(dst, off + 48, 108) + w27_cpi_wb(dst, off + 49, 102) + w27_cpi_wb(dst, off + 50, 0) in 50 + (u & 0);

effect(openat, read, close, mmap) fn sb_file_nonempty(p:int, tmp:int) -> int =
  let fd = w27_cpi_fx_open_ro(p) in
  fd < 0 ? 0 :
  let n = w27_cpi_fx_read(fd, tmp, 1) in
  let uc = w27_cpi_fx_close(fd) in
  (n > 0 ? 1 : 0) + (uc & 0);

effect(openat, read, close, mmap) fn sb_check_dir(mem:int, dir_len:int) -> int =
  let cand = mem + 16384 in
  let tmp = mem + 33024 in
  let uc0 = w27_cpi_copy_bytes(cand, mem, dir_len) in
  let l0 = sb_put_seed(cand, dir_len) in
  sb_file_nonempty(cand, tmp) == 0 ? (1 + ((uc0 + l0) & 0)) :
  let l1 = sb_put_seed_sha(cand, dir_len) in
  sb_file_nonempty(cand, tmp) == 0 ? (2 + (l1 & 0)) :
  let l2 = sb_put_sums(cand, dir_len) in
  sb_file_nonempty(cand, tmp) == 0 ? (3 + (l2 & 0)) :
  let ls0 = sb_put_s0(cand, dir_len) in
  sb_file_nonempty(cand, tmp) == 0 ? (4 + (ls0 & 0)) :
  let ls1 = sb_put_s1(cand, dir_len) in
  sb_file_nonempty(cand, tmp) == 0 ? (5 + (ls1 & 0)) :
  let ls2 = sb_put_s2(cand, dir_len) in
  sb_file_nonempty(cand, tmp) == 0 ? (6 + (ls2 & 0)) :
  let ls3 = sb_put_s3(cand, dir_len) in
  sb_file_nonempty(cand, tmp) == 0 ? (7 + (ls3 & 0)) :
  let ls4 = sb_put_s4(cand, dir_len) in
  sb_file_nonempty(cand, tmp) == 0 ? (8 + (ls4 & 0)) :
  let ls5 = sb_put_s5(cand, dir_len) in
  sb_file_nonempty(cand, tmp) == 0 ? (9 + (ls5 & 0)) :
  let ls6 = sb_put_s6(cand, dir_len) in
  sb_file_nonempty(cand, tmp) == 0 ? (10 + (ls6 & 0)) : 0;

effect(openat, read, write, close, mmap) fn do_check_seed_bundle(mem:int) -> int =
  let dlen0 = argv_copy(2, mem) in
  let dlen = (dlen0 > 1 && cb(mem, dlen0 - 1) == 47) ? (dlen0 - 1) : dlen0 in
  dlen <= 0 ? (let u = sys_write(2, "GS_SEED_BUNDLE_CHECK=FAIL reason=E_BUNDLE_ARG salt=131521\n", 58) in 2 + (u & 0)) :
  let rc = sb_check_dir(mem, dlen) in
  rc == 0 ? (let u = sys_write(1, "GS_SEED_BUNDLE_CHECK=PASS files=10 salt=131521\n", 47) in u & 0) :
  rc == 1 ? (let u = sys_write(2, "GS_SEED_BUNDLE_CHECK=FAIL reason=E_BUNDLE_SEED_MISSING salt=131521\n", 67) in 2 + (u & 0)) :
  rc == 2 ? (let u = sys_write(2, "GS_SEED_BUNDLE_CHECK=FAIL reason=E_BUNDLE_SEED_SHA_MISSING salt=131521\n", 71) in 2 + (u & 0)) :
  rc == 3 ? (let u = sys_write(2, "GS_SEED_BUNDLE_CHECK=FAIL reason=E_BUNDLE_SUMS_MISSING salt=131521\n", 67) in 2 + (u & 0)) :
  let u1 = sys_write(2, "GS_SEED_BUNDLE_CHECK=FAIL reason=E_BUNDLE_STAGE_MISSING idx=", 60) in
  let u2 = w27_cpi_write_u64(2, rc - 4, mem + 33024, mem + 33280) in
  let u3 = sys_write(2, " salt=131521\n", 13) in
  2 + ((u1 + u2 + u3) & 0);

effect(openat, read, write, close, mmap, exit_group) fn do_check_db(mem:int) -> int =
  let alen = argv_copy(2, mem) in
  alen <= 0 ? (let u = sys_write(2, "FAIL E_DB_ARG\n", 14) in 2 + (u & 0)) :
  let fd = w27_cpi_fx_open_ro(mem) in
  fd < 0 ? (let u = sys_write(2, "FAIL E_DB_OPEN\n", 15) in 2 + (u & 0)) :
  let llen = w27_cpi_fx_read(fd, mem + 65536, 196600) in
  let uc = w27_cpi_fx_close(fd) in
  llen <= 0 ? (let u = sys_write(2, "FAIL E_DB_EMPTY\n", 16) in 2 + ((u + uc) & 0)) :
  let st = mem + 32768 in
  let uz = w27_cpi_st_set(st, 0, 0) + w27_cpi_st_set(st, 8, 0) + w27_cpi_st_set(st, 16, 0) +
           w27_cpi_st_set(st, 40, llen) + w27_cpi_st_set(st, 56, 0) + w27_cpi_st_set(st, 64, 0) in
  let ur = iterate(db_line_step, llen, 0, mem) in
  let rows = w27_cpi_st_get(st, 0) in
  let deps = w27_cpi_st_get(st, 8) in
  let iss = w27_cpi_st_get(st, 16) in
  let srcs = w27_cpi_st_get(st, 64) in
  let u1 = iss == 0 ? sys_write(1, "GS_CANON_DB_CHECK=PASS rows=", 28) :
                      sys_write(1, "GS_CANON_DB_CHECK=FAIL rows=", 28) in
  let u2 = w27_cpi_write_u64(1, rows, mem + 33024, mem + 33280) in
  let u3 = sys_write(1, " src=", 5) in
  let u4 = w27_cpi_write_u64(1, srcs, mem + 33024, mem + 33280) in
  let u5 = sys_write(1, " deps=", 6) in
  let u6 = w27_cpi_write_u64(1, deps, mem + 33024, mem + 33280) in
  let u7 = sys_write(1, " issues=", 8) in
  let u8 = w27_cpi_write_u64(1, iss, mem + 33024, mem + 33280) in
  let u9 = sys_write(1, " salt=121401\n", 13) in
  (iss == 0 ? 0 : 2) + ((uc + uz + ur + u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8 + u9) & 0);

effect(openat, read, write, close, mmap, exit_group) fn main() -> int =
  let mem = w27_cpi_fx_mmap_rw(1048576) in
  let ui = init_needles(mem) in
  let argc = cli_argc() in
  argc < 2 ? (let u = sys_write(2, "Usage: gs_canon_path_and_import_gate.elf [--selftest | --check-db <tsv> | --check-seed-bundle <dir> | <gs_paths_file>]\n", 118) in 2 + ((u + ui) & 0)) :
  let alen = argv_copy(1, mem) in
  (alen == 10 && eq_mem(mem, mem + 34560, 10) == 1) ? (w27_cpi_do_selftest(mem) + (ui & 0)) :
  (alen == 10 && eq_mem(mem, mem + 34816, 10) == 1 && argc >= 3) ? (do_check_db(mem) + (ui & 0)) :
  (alen == 19 && eq_mem(mem, mem + 36352, 19) == 1 && argc >= 3) ? (do_check_seed_bundle(mem) + (ui & 0)) :
  let fd = w27_cpi_fx_open_ro(mem) in
  fd < 0 ? (let u = sys_write(2, "FAIL E_LIST_OPEN\n", 17) in 2 + ((u + ui) & 0)) :
  let llen = w27_cpi_fx_read(fd, mem + 65536, 196600) in
  let uc = w27_cpi_fx_close(fd) in
  llen <= 0 ? (let u = sys_write(2, "FAIL E_LIST_EMPTY\n", 18) in 2 + ((u + uc + ui) & 0)) :
  let st = mem + 32768 in
  let uz = w27_cpi_st_set(st, 0, 0) + w27_cpi_st_set(st, 8, 0) + w27_cpi_st_set(st, 16, 0) + w27_cpi_st_set(st, 40, llen) + w27_cpi_st_set(st, 56, 0) in
  let ur = iterate(list_byte_step, llen, 0, mem) in
  let files = w27_cpi_st_get(st, 0) in
  let imps = w27_cpi_st_get(st, 8) in
  let iss = w27_cpi_st_get(st, 16) in
  let u1 = iss == 0 ? sys_write(1, "GS_CANON_PATH_IMPORT_SWEEP=PASS files=", 38) :
                      sys_write(1, "GS_CANON_PATH_IMPORT_SWEEP=FAIL files=", 38) in
  let u2 = w27_cpi_write_u64(1, files, mem + 33024, mem + 33280) in
  let u3 = sys_write(1, " imports=", 9) in
  let u4 = w27_cpi_write_u64(1, imps, mem + 33024, mem + 33280) in
  let u5 = sys_write(1, " issues=", 8) in
  let u6 = w27_cpi_write_u64(1, iss, mem + 33024, mem + 33280) in
  let u7 = sys_write(1, " salt=49401\n", 12) in
  (iss == 0 ? 0 : 2) + ((ui + uc + uz + ur + u1 + u2 + u3 + u4 + u5 + u6 + u7) & 0);
