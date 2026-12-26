// Pure-GS zero-libc canonical repo-wide path, import, effect & direct-build.tsv gate
// (GS-CANON-ARCH-ENFORCEMENT-FULL-SWEEP-CI salt=49401 + GS-CANON-GATE-DECLARATIVE-DEP-AUDIT-V1 salt=121401).
// Usage:
//   gs_canon_path_and_import_gate.elf --selftest
//   gs_canon_path_and_import_gate.elf --check-db <direct-build.tsv>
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

effect(openat) fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 0, 0);
effect(read)   fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write)  fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close)  fn fx_close(fd:int) -> int = sys_close(fd);
effect(mmap)   fn fx_mmap_rw(n:int) -> int = sys_mmap_rw(n);

effect(mmap) fn cb(p:int, i:int) -> int = buf_byte(p, i) & 255;
effect(mmap) fn wb(p:int, i:int, v:int) -> int = let r = buf_set_byte(p, i, v & 255) in r & 0;

effect(mmap) fn st_get(st:int, off:int) -> int =
  cb(st, off) | (cb(st, off + 1) << 8) | (cb(st, off + 2) << 16) | (cb(st, off + 3) << 24) |
  (cb(st, off + 4) << 32) | (cb(st, off + 5) << 40) | (cb(st, off + 6) << 48) | (cb(st, off + 7) << 56);

effect(mmap) fn st_set(st:int, off:int, v:int) -> int =
  let a = wb(st, off, v & 255) | wb(st, off + 1, (v >> 8) & 255) in
  let b = wb(st, off + 2, (v >> 16) & 255) | wb(st, off + 3, (v >> 24) & 255) in
  let c = wb(st, off + 4, (v >> 32) & 255) | wb(st, off + 5, (v >> 40) & 255) in
  let d = wb(st, off + 6, (v >> 48) & 255) | wb(st, off + 7, (v >> 56) & 255) in
  (a | b | c | d) & 0;

effect(mmap) fn st_inc(st:int, off:int) -> int = st_set(st, off, st_get(st, off) + 1);

effect(mmap) fn argv_copy_step(i:int, k:int, idx:int, dst:int) -> int =
  let c = cli_argv_byte(idx, i) & 255 in
  let u = wb(dst, i, c) in
  c == 0 ? i : i + 1 + u;
effect(mmap) fn argv_copy(idx:int, dst:int) -> int = iterate(argv_copy_step, 4096, 0, idx, dst);

effect(mmap) fn eq_mem_step(st:int, k:int, a:int, b:int, n:int) -> int =
  st < 0 || st >= n ? st : (cb(a, st) == cb(b, st) ? st + 1 : 0 - 1);
effect(mmap) fn eq_mem(a:int, b:int, n:int) -> int =
  n <= 0 ? 1 : (iterate(eq_mem_step, n + 1, 0, a, b, n) == n ? 1 : 0);

effect(mmap) fn find_sub_step(pos:int, k:int, hay:int, hlen:int, ndl:int, nlen:int) -> int =
  pos < 0 ? pos :
  pos + nlen > hlen ? 0 - 1 :
  eq_mem(hay + pos, ndl, nlen) == 1 ? (0 - 100 - pos) : pos + 1;
effect(mmap) fn find_sub(hay:int, hlen:int, ndl:int, nlen:int) -> int =
  nlen <= 0 || nlen > hlen ? 0 - 1 :
  let r = iterate(find_sub_step, hlen + 1, 0, hay, hlen, ndl, nlen) in
  r <= (0 - 100) ? (0 - 100 - r) : 0 - 1;

effect(mmap) fn copy_step(i:int, k:int, dst:int, src:int, n:int) -> int =
  i >= n ? i : (let u = wb(dst, i, cb(src, i)) in i + 1 + u);
effect(mmap) fn copy_bytes(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : iterate(copy_step, n + 1, 0, dst, src, n);

effect(mmap) fn fmt_u64_rev(acc:int, k:int, tmp:int) -> int =
  let cur = acc >> 16 in
  let len = acc & 65535 in
  (cur == 0 && len > 0) ? acc :
  let u = wb(tmp, len, 48 + (cur % 10)) in
  (((cur / 10) << 16) | (len + 1)) + u;

effect(mmap) fn rev_copy_step(i:int, k:int, dst:int, tmp:int, n:int) -> int =
  i >= n ? i : (let u = wb(dst, i, cb(tmp, n - 1 - i)) in i + 1 + u);

effect(write, mmap) fn write_u64(fd:int, v:int, tmp:int, out:int) -> int =
  v == 0 ? (let u = wb(out, 0, 48) in fx_write(fd, out, 1) + u) :
  let acc = iterate(fmt_u64_rev, 24, v << 16, tmp) in
  let n = acc & 65535 in
  let u = iterate(rev_copy_step, n + 1, 0, out, tmp, n) in
  fx_write(fd, out, n) + (u & 0);

effect(openat, close) fn file_exists(p:int) -> int =
  let fd = fx_open_ro(p) in
  fd < 0 ? 0 : (let u = fx_close(fd) in 1 + (u & 0));

effect(mmap) fn last_slash_step(acc:int, k:int, p:int, n:int) -> int =
  let pos = acc & 65535 in
  let best = acc >> 16 in
  pos >= n ? acc : (cb(p, pos) == 47 ? (((pos + 1) << 16) | (pos + 1)) : ((best << 16) | (pos + 1)));

effect(openat, close, mmap) fn check_import_exists(mem:int, imp_len:int) -> int =
  let pbuf = mem + 8192 in
  let cand = mem + 16384 in
  let imp_buf = mem + 24576 in
  let file_len = st_get(mem + 32768, 32) in
  let u1 = copy_bytes(cand, imp_buf, imp_len) + wb(cand, imp_len, 0) in
  file_exists(cand) == 1 ? (1 + (u1 & 0)) :
  let u2 = wb(cand, imp_len, 46) + wb(cand, imp_len + 1, 103) + wb(cand, imp_len + 2, 115) + wb(cand, imp_len + 3, 0) in
  file_exists(cand) == 1 ? (1 + (u2 & 0)) :
  let ls = iterate(last_slash_step, file_len + 1, 0, pbuf, file_len) >> 16 in
  ls <= 0 ? 0 :
  let u3 = copy_bytes(cand, pbuf, ls) + copy_bytes(cand + ls, imp_buf, imp_len) + wb(cand, ls + imp_len, 0) in
  file_exists(cand) == 1 ? (1 + (u3 & 0)) : 0;

effect(mmap) fn init_needles(mem:int) -> int =
  // "local-activate-parts/" (21 B) at mem+33792
  let p = mem + 33792 in
  let u1 = wb(p,0,108)+wb(p,1,111)+wb(p,2,99)+wb(p,3,97)+wb(p,4,108)+wb(p,5,45)+wb(p,6,97)+wb(p,7,99)+wb(p,8,116)+wb(p,9,105)+wb(p,10,118)+wb(p,11,97)+wb(p,12,116)+wb(p,13,101)+wb(p,14,45)+wb(p,15,112)+wb(p,16,97)+wb(p,17,114)+wb(p,18,116)+wb(p,19,115)+wb(p,20,47) in
  // "effect(cli_args" (15 B) at mem+34048
  let e = mem + 34048 in
  let u2 = wb(e,0,101)+wb(e,1,102)+wb(e,2,102)+wb(e,3,101)+wb(e,4,99)+wb(e,5,116)+wb(e,6,40)+wb(e,7,99)+wb(e,8,108)+wb(e,9,105)+wb(e,10,95)+wb(e,11,97)+wb(e,12,114)+wb(e,13,103)+wb(e,14,115) in
  // "import \"" (8 B) at mem+34304
  let m = mem + 34304 in
  let u3 = wb(m,0,105)+wb(m,1,109)+wb(m,2,112)+wb(m,3,111)+wb(m,4,114)+wb(m,5,116)+wb(m,6,32)+wb(m,7,34) in
  // "--selftest" (10 B) at mem+34560
  let s = mem + 34560 in
  let u4 = wb(s,0,45)+wb(s,1,45)+wb(s,2,115)+wb(s,3,101)+wb(s,4,108)+wb(s,5,102)+wb(s,6,116)+wb(s,7,101)+wb(s,8,115)+wb(s,9,116) in
  // "--check-db" (10 B) at mem+34816
  let d = mem + 34816 in
  let u5 = wb(d,0,45)+wb(d,1,45)+wb(d,2,99)+wb(d,3,104)+wb(d,4,101)+wb(d,5,99)+wb(d,6,107)+wb(d,7,45)+wb(d,8,100)+wb(d,9,98) in
  // "--det-compile" (13 B) at mem+35072
  let c = mem + 35072 in
  let u6 = wb(c,0,45)+wb(c,1,45)+wb(c,2,100)+wb(c,3,101)+wb(c,4,116)+wb(c,5,45)+wb(c,6,99)+wb(c,7,111)+wb(c,8,109)+wb(c,9,112)+wb(c,10,105)+wb(c,11,108)+wb(c,12,101) in
  // "--dep" (5 B) at mem+35328
  let q = mem + 35328 in
  let u7 = wb(q,0,45)+wb(q,1,45)+wb(q,2,100)+wb(q,3,101)+wb(q,4,112) in
  // ".gs-cache/" (10 B) at mem+35584
  let g = mem + 35584 in
  let u8 = wb(g,0,46)+wb(g,1,103)+wb(g,2,115)+wb(g,3,45)+wb(g,4,99)+wb(g,5,97)+wb(g,6,99)+wb(g,7,104)+wb(g,8,101)+wb(g,9,47) in
  // "gs-seed.x86_64.elf" (18 B) at mem+35840
  let sd = mem + 35840 in
  let u9 = wb(sd,0,103)+wb(sd,1,115)+wb(sd,2,45)+wb(sd,3,115)+wb(sd,4,101)+wb(sd,5,101)+wb(sd,6,100)+wb(sd,7,46)+wb(sd,8,120)+wb(sd,9,56)+wb(sd,10,54)+wb(sd,11,95)+wb(sd,12,54)+wb(sd,13,52)+wb(sd,14,46)+wb(sd,15,101)+wb(sd,16,108)+wb(sd,17,102) in
  // "fn main" (7 B) at mem+36096
  let fm = mem + 36096 in
  let u10 = wb(fm,0,102)+wb(fm,1,110)+wb(fm,2,32)+wb(fm,3,109)+wb(fm,4,97)+wb(fm,5,105)+wb(fm,6,110) in
  (u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8 + u9 + u10) & 0;

effect(mmap) fn skip_ws_step(i:int, k:int, s:int, n:int) -> int =
  i >= n ? i : ((cb(s, i) == 32 || cb(s, i) == 9) ? i + 1 : i);
effect(mmap) fn skip_ws(s:int, n:int) -> int = iterate(skip_ws_step, n + 1, 0, s, n);

effect(mmap) fn find_q_step(i:int, k:int, s:int, n:int) -> int =
  i < 0 ? i : (i >= n ? 0 - 1 : (cb(s, i) == 34 ? (0 - 100 - i) : i + 1));
effect(mmap) fn find_q(s:int, n:int) -> int =
  let r = iterate(find_q_step, n + 1, 0, s, n) in
  r <= (0 - 100) ? (0 - 100 - r) : 0 - 1;

effect(openat, close, mmap) fn scan_line(mem:int, ls:int, llen:int, check_fs:int) -> int =
  let ws = skip_ws(ls, llen) in
  let p = ls + ws in
  let n = llen - ws in
  n <= 1 ? 0 :
  (n >= 2 && cb(p, 0) == 47 && cb(p, 1) == 47) ? 0 :
  find_sub(p, n, mem + 33792, 21) >= 0 ? 1 :
  find_sub(p, n, mem + 34048, 15) >= 0 ? 2 :
  (n >= 9 && eq_mem(p, mem + 34304, 8) == 1) ? (
    let ql = find_q(p + 8, n - 8) in
    ql <= 0 ? 3 :
    check_fs == 0 ? 4 :
    let u = copy_bytes(mem + 24576, p + 8, ql) + wb(mem + 24576, ql, 0) in
    (check_import_exists(mem, ql) == 1 ? 4 : 3) + (u & 0)
  ) : 0;

effect(write, mmap) fn emit_issue(mem:int, rc:int) -> int =
  let st = mem + 32768 in
  let pbuf = mem + 8192 in
  let flen = st_get(st, 32) in
  let u1 = st_inc(st, 16) in
  let u2 = rc == 1 ? sys_write(2, "FAIL E_STALE_PARTS_PATH ", 24) :
           (rc == 2 ? sys_write(2, "FAIL E_BAD_EFFECT_CLI_ARGS ", 27) :
                      sys_write(2, "FAIL E_MISSING_IMPORT ", 22)) in
  let u3 = fx_write(2, pbuf, flen) in
  let u4 = sys_write(2, "\n", 1) in
  (u1 + u2 + u3 + u4) & 0;

effect(openat, write, close, mmap) fn scan_byte_step(i:int, k:int, mem:int) -> int =
  let st = mem + 32768 in
  let flen = st_get(st, 24) in
  i >= flen ? i :
  let fbuf = mem + 262144 in
  let c = cb(fbuf, i) in
  (c == 10 || i + 1 == flen) ? (
    let lstart = st_get(st, 48) in
    let llen = (c == 10) ? (i - lstart) : (i + 1 - lstart) in
    let rc = llen > 0 ? scan_line(mem, fbuf + lstart, llen, 1) : 0 in
    let u = (rc == 4) ? st_inc(st, 8) : ((rc == 1 || rc == 2 || rc == 3) ? emit_issue(mem, rc) : 0) in
    let us = st_set(st, 48, i + 1) in
    i + 1 + ((u + us) & 0)
  ) : (i + 1);

effect(openat, read, write, close, mmap) fn scan_one_file(mem:int, file_len:int) -> int =
  let pbuf = mem + 8192 in
  let st = mem + 32768 in
  let fbuf = mem + 262144 in
  let fd = fx_open_ro(pbuf) in
  fd < 0 ? (let u = st_inc(st, 16) + sys_write(2, "FAIL E_UNREADABLE ", 18) + fx_write(2, pbuf, file_len) + sys_write(2, "\n", 1) in 1 + (u & 0)) :
  let n = fx_read(fd, fbuf, 524280) in
  let uc = fx_close(fd) in
  let uf = st_inc(st, 0) + st_set(st, 24, n) + st_set(st, 32, file_len) + st_set(st, 48, 0) in
  n <= 0 ? ((uc + uf) & 0) :
  let us = iterate(scan_byte_step, n, 0, mem) in
  (uc + uf + us) & 0;

effect(openat, read, write, close, mmap) fn list_byte_step(i:int, k:int, mem:int) -> int =
  let st = mem + 32768 in
  let llen = st_get(st, 40) in
  i >= llen ? i :
  let lbuf = mem + 65536 in
  let c = cb(lbuf, i) in
  (c == 10 || i + 1 == llen) ? (
    let lstart = st_get(st, 56) in
    let plen = (c == 10) ? (i - lstart) : (i + 1 - lstart) in
    let pbuf = mem + 8192 in
    let u1 = plen > 0 ? (copy_bytes(pbuf, lbuf + lstart, plen) + wb(pbuf, plen, 0) + scan_one_file(mem, plen)) : 0 in
    let u2 = st_set(st, 56, i + 1) in
    i + 1 + ((u1 + u2) & 0)
  ) : (i + 1);

// ---- direct-build.tsv declarative checker ----
effect(openat, write, close, mmap) fn emit_db_issue(mem:int, kind:int, tok:int, tlen:int) -> int =
  let st = mem + 32768 in
  let u1 = st_inc(st, 16) in
  let u2 = kind == 1 ? sys_write(2, "FAIL E_DB_MISSING_SRC ", 22) :
           (kind == 2 ? sys_write(2, "FAIL E_DB_MISSING_DEP ", 22) :
           (kind == 4 ? sys_write(2, "FAIL E_DB_HARDCODED_SEED ", 25) :
           (kind == 5 ? sys_write(2, "FAIL E_DB_SIBLING_SHADOW ", 25) :
                        sys_write(2, "FAIL E_DB_BAD_ROW ", 18)))) in
  let u3 = tlen > 0 ? fx_write(2, tok, tlen) : 0 in
  let u4 = sys_write(2, "\n", 1) in
  (u1 + u2 + u3 + u4) & 0;

effect(openat, read, close, mmap) fn file_has_fn_main(mem:int, path:int) -> int =
  let fd = fx_open_ro(path) in
  fd < 0 ? 0 :
  let fbuf = mem + 262144 in
  let n = fx_read(fd, fbuf, 524280) in
  let uc = fx_close(fd) in
  (n >= 7 && find_sub(fbuf, n, mem + 36096, 7) >= 0) ? (1 + (uc & 0)) : (uc & 0);

effect(openat, read, close, mmap) fn check_db_shadow(mem:int, src_ptr:int, src_len:int) -> int =
  let st = mem + 32768 in
  let tgt_ptr = st_get(st, 128) in
  let tgt_len = st_get(st, 136) in
  (tgt_len <= 0 || src_len < 4) ? 0 :
  let is_gs = (cb(src_ptr, src_len - 3) == 46 && cb(src_ptr, src_len - 2) == 103 && cb(src_ptr, src_len - 1) == 115) ? 1 : 0 in
  is_gs == 0 ? 0 :
  let t_slash = iterate(last_slash_step, tgt_len + 1, 0, tgt_ptr, tgt_len) >> 16 in
  let tb_ptr = tgt_ptr + t_slash in
  let tb_raw = tgt_len - t_slash in
  let is_elf = (tb_raw > 4 && cb(tb_ptr, tb_raw - 4) == 46 && cb(tb_ptr, tb_raw - 3) == 101 && cb(tb_ptr, tb_raw - 2) == 108 && cb(tb_ptr, tb_raw - 1) == 102) ? 1 : 0 in
  let tb_len = is_elf == 1 ? (tb_raw - 4) : tb_raw in
  let s_slash = iterate(last_slash_step, src_len + 1, 0, src_ptr, src_len) >> 16 in
  let sb_ptr = src_ptr + s_slash in
  let sb_len = src_len - s_slash - 3 in
  (tb_len <= 0 || (tb_len == sb_len && eq_mem(tb_ptr, sb_ptr, tb_len) == 1)) ? 0 :
  let cand = mem + 16384 in
  let u1 = (s_slash > 0 ? copy_bytes(cand, src_ptr, s_slash) : 0) +
           copy_bytes(cand + s_slash, tb_ptr, tb_len) +
           wb(cand, s_slash + tb_len, 46) +
           wb(cand, s_slash + tb_len + 1, 103) +
           wb(cand, s_slash + tb_len + 2, 115) +
           wb(cand, s_slash + tb_len + 3, 0) in
  file_has_fn_main(mem, cand) + (u1 & 0);

effect(openat, read, write, close, mmap) fn check_db_token(mem:int, tok:int, tlen:int) -> int =
  let st = mem + 32768 in
  let prev = st_get(st, 72) in
  let check_fs = st_get(st, 104) in
  let cur_col = st_get(st, 80) in
  let utgt = cur_col == 0 ? (st_set(st, 128, tok) + st_set(st, 136, tlen)) : 0 in
  let ucol = st_inc(st, 80) in
  let is_seed = (tlen >= 18 && find_sub(tok, tlen, mem + 35840, 18) >= 0) ? 1 : 0 in
  let seed_rc = is_seed == 1 ? (let ue = st_set(st, 96, 4) + emit_db_issue(mem, 4, tok, tlen) in 4 + (ue & 0)) : 0 in
  let err_rc =
    seed_rc != 0 ? seed_rc :
    (prev == 1 && tlen > 0) ? (
      let us = st_inc(st, 64) in
      let is_cache = (tlen >= 10 && eq_mem(tok, mem + 35584, 10) == 1) ? 1 : 0 in
      (is_cache == 1 || check_fs == 0) ? (us & 0) :
      let uc = copy_bytes(mem + 8192, tok, tlen) + wb(mem + 8192, tlen, 0) in
      file_exists(mem + 8192) == 0 ?
        (let ue = st_set(st, 96, 1) + emit_db_issue(mem, 1, tok, tlen) in 1 + ((us + uc + ue) & 0)) :
        (check_db_shadow(mem, tok, tlen) == 1 ?
          (let ue = st_set(st, 96, 5) + emit_db_issue(mem, 5, tok, tlen) in 5 + ((us + uc + ue) & 0)) :
          ((us + uc) & 0))
    ) :
    (prev == 2 && tlen > 0) ? (
      let ud = st_inc(st, 8) in
      check_fs == 0 ? (ud & 0) :
      let uc = copy_bytes(mem + 8192, tok, tlen) + wb(mem + 8192, tlen, 0) in
      file_exists(mem + 8192) == 1 ? ((ud + uc) & 0) :
      (let ue = st_set(st, 96, 2) + emit_db_issue(mem, 2, tok, tlen) in 2 + ((ud + uc + ue) & 0))
    ) : 0 in
  let next_prev =
    (tlen == 13 && eq_mem(tok, mem + 35072, 13) == 1) ? 1 :
    (tlen == 5 && eq_mem(tok, mem + 35328, 5) == 1) ? 2 : 0 in
  let up = st_set(st, 72, next_prev) in
  (utgt + ucol + up + err_rc) & 0;

effect(openat, read, write, close, mmap) fn db_tok_step(i:int, k:int, mem:int) -> int =
  let st = mem + 32768 in
  let lbuf = st_get(st, 112) in
  let llen = st_get(st, 120) in
  i >= llen ? i :
  let c = cb(lbuf, i) in
  (c == 9 || i + 1 == llen) ? (
    let ts = st_get(st, 88) in
    let tl = (c == 9) ? (i - ts) : (i + 1 - ts) in
    let u1 = check_db_token(mem, lbuf + ts, tl) in
    let u2 = st_set(st, 88, i + 1) in
    i + 1 + ((u1 + u2) & 0)
  ) : (i + 1);

effect(openat, read, write, close, mmap) fn scan_db_line(mem:int, ls:int, llen:int, check_fs:int) -> int =
  let st = mem + 32768 in
  llen <= 0 ? 0 :
  cb(ls, 0) == 35 ? 0 :
  let u0 = st_set(st, 72, 0) + st_set(st, 80, 0) + st_set(st, 88, 0) +
           st_set(st, 96, 0) + st_set(st, 104, check_fs) +
           st_set(st, 112, ls) + st_set(st, 120, llen) +
           st_set(st, 128, 0) + st_set(st, 136, 0) in
  let ur = iterate(db_tok_step, llen, 0, mem) in
  let cols = st_get(st, 80) in
  let lrc = st_get(st, 96) in
  let ur_row = st_inc(st, 0) in
  cols < 4 ? (let ue = check_fs == 1 ? emit_db_issue(mem, 3, ls, llen) : 0 in 3 + ((u0 + ur + ur_row + ue) & 0)) :
  lrc + ((u0 + ur + ur_row) & 0);

effect(openat, read, write, close, mmap) fn db_line_step(i:int, k:int, mem:int) -> int =
  let st = mem + 32768 in
  let llen = st_get(st, 40) in
  i >= llen ? i :
  let lbuf = mem + 65536 in
  let c = cb(lbuf, i) in
  (c == 10 || i + 1 == llen) ? (
    let lstart = st_get(st, 56) in
    let plen = (c == 10) ? (i - lstart) : (i + 1 - lstart) in
    let u1 = plen > 0 ? scan_db_line(mem, lbuf + lstart, plen, 1) : 0 in
    let u2 = st_set(st, 56, i + 1) in
    i + 1 + ((u1 + u2) & 0)
  ) : (i + 1);

effect(openat, read, write, close, mmap) fn do_selftest(mem:int) -> int =
  let tb = mem + 36864 in
  let u1 = st_set(mem + 32768, 32, 0) in
  // Case A: comment line with stale path -> 0
  let ua = wb(tb,0,47)+wb(tb,1,47)+wb(tb,2,32)+copy_bytes(tb+3,mem+33792,21) in
  let r_a = scan_line(mem, tb, 24, 0) + (ua & 0) in
  // Case B: code line with stale path -> 1
  let r_b = scan_line(mem, mem + 33792, 21, 0) in
  // Case C: code line with invalid effect(cli_args -> 2
  let r_c = scan_line(mem, mem + 34048, 15, 0) in
  // Case D: missing import -> 3
  let ud = copy_bytes(tb, mem+34304, 8)+wb(tb,8,95)+wb(tb,9,95)+wb(tb,10,120)+wb(tb,11,46)+wb(tb,12,103)+wb(tb,13,115)+wb(tb,14,34) in
  let r_d = scan_line(mem, tb, 15, 1) + (ud & 0) in
  // Case E: malformed direct-build.tsv row (< 4 cols) -> 3
  let ue = wb(tb,0,97)+wb(tb,1,9)+wb(tb,2,98) in
  let r_e = scan_db_line(mem, tb, 3, 0) + (ue & 0) in
  // Case F: direct-build.tsv row with missing --dep file -> 2
  let uf = wb(tb,0,97)+wb(tb,1,9)+wb(tb,2,98)+wb(tb,3,9)+wb(tb,4,48)+wb(tb,5,9)+
           copy_bytes(tb+6, mem+35328, 5)+wb(tb,11,9)+
           wb(tb,12,95)+wb(tb,13,95)+wb(tb,14,122)+wb(tb,15,46)+wb(tb,16,103)+wb(tb,17,115) in
  let r_f = scan_db_line(mem, tb, 18, 1) + (uf & 0) in
  // Case G: direct-build.tsv row with hardcoded gs-seed.x86_64.elf -> 4
  let ug = wb(tb,0,97)+wb(tb,1,9)+wb(tb,2,98)+wb(tb,3,9)+wb(tb,4,48)+wb(tb,5,9)+
           copy_bytes(tb+6, mem+35840, 18) in
  let r_g = scan_db_line(mem, tb, 24, 0) + (ug & 0) in
  (r_a == 0 && r_b == 1 && r_c == 2 && r_d == 3 && r_e == 3 && r_f == 2 && r_g == 4) ? (
    let u2 = sys_write(1, "GS_CANON_PATH_IMPORT_SELFTEST=PASS cases=7/7 salt=131211\n", 57) in (u1 + u2) & 0
  ) : (
    let u2 = sys_write(2, "GS_CANON_PATH_IMPORT_SELFTEST=FAIL\n", 35) in 2 + ((u1 + u2) & 0)
  );

effect(openat, read, write, close, mmap, exit_group) fn do_check_db(mem:int) -> int =
  let alen = argv_copy(2, mem) in
  alen <= 0 ? (let u = sys_write(2, "FAIL E_DB_ARG\n", 14) in 2 + (u & 0)) :
  let fd = fx_open_ro(mem) in
  fd < 0 ? (let u = sys_write(2, "FAIL E_DB_OPEN\n", 15) in 2 + (u & 0)) :
  let llen = fx_read(fd, mem + 65536, 196600) in
  let uc = fx_close(fd) in
  llen <= 0 ? (let u = sys_write(2, "FAIL E_DB_EMPTY\n", 16) in 2 + ((u + uc) & 0)) :
  let st = mem + 32768 in
  let uz = st_set(st, 0, 0) + st_set(st, 8, 0) + st_set(st, 16, 0) +
           st_set(st, 40, llen) + st_set(st, 56, 0) + st_set(st, 64, 0) in
  let ur = iterate(db_line_step, llen, 0, mem) in
  let rows = st_get(st, 0) in
  let deps = st_get(st, 8) in
  let iss = st_get(st, 16) in
  let srcs = st_get(st, 64) in
  let u1 = iss == 0 ? sys_write(1, "GS_CANON_DB_CHECK=PASS rows=", 28) :
                      sys_write(1, "GS_CANON_DB_CHECK=FAIL rows=", 28) in
  let u2 = write_u64(1, rows, mem + 33024, mem + 33280) in
  let u3 = sys_write(1, " src=", 5) in
  let u4 = write_u64(1, srcs, mem + 33024, mem + 33280) in
  let u5 = sys_write(1, " deps=", 6) in
  let u6 = write_u64(1, deps, mem + 33024, mem + 33280) in
  let u7 = sys_write(1, " issues=", 8) in
  let u8 = write_u64(1, iss, mem + 33024, mem + 33280) in
  let u9 = sys_write(1, " salt=121401\n", 13) in
  (iss == 0 ? 0 : 2) + ((uc + uz + ur + u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8 + u9) & 0);

effect(openat, read, write, close, mmap, exit_group) fn main() -> int =
  let mem = fx_mmap_rw(1048576) in
  let ui = init_needles(mem) in
  let argc = cli_argc() in
  argc < 2 ? (let u = sys_write(2, "Usage: gs_canon_path_and_import_gate.elf [--selftest | --check-db <tsv> | <gs_paths_file>]\n", 91) in 2 + ((u + ui) & 0)) :
  let alen = argv_copy(1, mem) in
  (alen == 10 && eq_mem(mem, mem + 34560, 10) == 1) ? (do_selftest(mem) + (ui & 0)) :
  (alen == 10 && eq_mem(mem, mem + 34816, 10) == 1 && argc >= 3) ? (do_check_db(mem) + (ui & 0)) :
  let fd = fx_open_ro(mem) in
  fd < 0 ? (let u = sys_write(2, "FAIL E_LIST_OPEN\n", 17) in 2 + ((u + ui) & 0)) :
  let llen = fx_read(fd, mem + 65536, 196600) in
  let uc = fx_close(fd) in
  llen <= 0 ? (let u = sys_write(2, "FAIL E_LIST_EMPTY\n", 18) in 2 + ((u + uc + ui) & 0)) :
  let st = mem + 32768 in
  let uz = st_set(st, 0, 0) + st_set(st, 8, 0) + st_set(st, 16, 0) + st_set(st, 40, llen) + st_set(st, 56, 0) in
  let ur = iterate(list_byte_step, llen, 0, mem) in
  let files = st_get(st, 0) in
  let imps = st_get(st, 8) in
  let iss = st_get(st, 16) in
  let u1 = iss == 0 ? sys_write(1, "GS_CANON_PATH_IMPORT_SWEEP=PASS files=", 38) :
                      sys_write(1, "GS_CANON_PATH_IMPORT_SWEEP=FAIL files=", 38) in
  let u2 = write_u64(1, files, mem + 33024, mem + 33280) in
  let u3 = sys_write(1, " imports=", 9) in
  let u4 = write_u64(1, imps, mem + 33024, mem + 33280) in
  let u5 = sys_write(1, " issues=", 8) in
  let u6 = write_u64(1, iss, mem + 33024, mem + 33280) in
  let u7 = sys_write(1, " salt=49401\n", 12) in
  (iss == 0 ? 0 : 2) + ((ui + uc + uz + ur + u1 + u2 + u3 + u4 + u5 + u6 + u7) & 0);
