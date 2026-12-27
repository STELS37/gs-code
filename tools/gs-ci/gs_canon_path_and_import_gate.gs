// Pure-GS zero-libc canonical repo-wide path, import, effect & direct-build.tsv gate
// (GS-CANON-ARCH-ENFORCEMENT-FULL-SWEEP-CI salt=49401 + GS-CANON-GATE-DECLARATIVE-DEP-AUDIT-V1 salt=121401).
// Usage:
//   gs_canon_path_and_import_gate.elf --selftest
//   gs_canon_path_and_import_gate.elf --check-db <direct-build.tsv>
//   gs_canon_path_and_import_gate.elf --check-seed-bundle <dir>
//   gs_canon_path_and_import_gate.elf --preflip-seed-bundle <dir> <mini.gs> <out.elf>
//   gs_canon_path_and_import_gate.elf --check-direct-build <tsv>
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

/// Opens file path p read-only via openat.
effect(openat) fn w27_cpi_fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Reads up to n bytes from descriptor fd into buf.
effect(read)   fn w27_cpi_fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Writes up to n bytes from buf to descriptor fd.
effect(write)  fn w27_cpi_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Closes file descriptor fd.
effect(close)  fn w27_cpi_fx_close(fd:int) -> int = sys_close(fd);
/// Maps n bytes of anonymous read-write memory.
effect(mmap)   fn w27_cpi_fx_mmap_rw(n:int) -> int = sys_mmap_rw(n);

/// Reads an unsigned byte at offset i from buffer p.
effect(mmap) fn cb(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Writes byte value v at offset i in buffer p.
effect(mmap) fn w27_cpi_wb(p:int, i:int, v:int) -> int = let r = buf_set_byte(p, i, v & 255) in r & 0;

/// Reads a 64-bit integer state field at offset off.
effect(mmap) fn w27_cpi_st_get(st:int, off:int) -> int =
  cb(st, off) | (cb(st, off + 1) << 8) | (cb(st, off + 2) << 16) | (cb(st, off + 3) << 24) |
  (cb(st, off + 4) << 32) | (cb(st, off + 5) << 40) | (cb(st, off + 6) << 48) | (cb(st, off + 7) << 56);

/// Writes a 64-bit integer state field v at offset off.
effect(mmap) fn w27_cpi_st_set(st:int, off:int, v:int) -> int =
  let a = w27_cpi_wb(st, off, v & 255) | w27_cpi_wb(st, off + 1, (v >> 8) & 255) in
  let b = w27_cpi_wb(st, off + 2, (v >> 16) & 255) | w27_cpi_wb(st, off + 3, (v >> 24) & 255) in
  let c = w27_cpi_wb(st, off + 4, (v >> 32) & 255) | w27_cpi_wb(st, off + 5, (v >> 40) & 255) in
  let d = w27_cpi_wb(st, off + 6, (v >> 48) & 255) | w27_cpi_wb(st, off + 7, (v >> 56) & 255) in
  (a | b | c | d) & 0;

/// Increments a 64-bit integer state counter at offset off by 1.
effect(mmap) fn w27_cpi_st_inc(st:int, off:int) -> int = w27_cpi_st_set(st, off, w27_cpi_st_get(st, off) + 1);

/// Fold step that copies one byte of CLI argument idx into dst.
effect(mmap) fn argv_copy_step(i:int, k:int, idx:int, dst:int) -> int =
  let c = cli_argv_byte(idx, i) & 255 in
  let u = w27_cpi_wb(dst, i, c) in
  c == 0 ? i : i + 1 + u;
/// Copies NUL-terminated CLI argument idx into dst and returns its length.
effect(mmap) fn argv_copy(idx:int, dst:int) -> int = iterate(argv_copy_step, 4096, 0, idx, dst);

/// Fold step that checks byte equality across slices a and b.
effect(mmap) fn eq_mem_step(st:int, k:int, a:int, b:int, n:int) -> int = st < 0 || st >= n ? st : (cb(a, st) == cb(b, st) ? st + 1 : 0 - 1);
/// Returns nonzero when the n-byte buffers a and b are identical.
effect(mmap) fn eq_mem(a:int, b:int, n:int) -> int = n <= 0 ? 1 : (iterate(eq_mem_step, n + 1, 0, a, b, n) == n ? 1 : 0);

/// Fold step that tests for needle ndl at haystack offset pos.
effect(mmap) fn w27_cpi_find_sub_step(pos:int, k:int, hay:int, hlen:int, ndl:int, nlen:int) -> int =
  pos < 0 ? pos :
  pos + nlen > hlen ? 0 - 1 :
  eq_mem(hay + pos, ndl, nlen) == 1 ? (0 - 100 - pos) : pos + 1;
/// Returns the offset of needle ndl inside haystack hay or -1 if absent.
effect(mmap) fn w27_cpi_find_sub(hay:int, hlen:int, ndl:int, nlen:int) -> int =
  nlen <= 0 || nlen > hlen ? 0 - 1 :
  let r = iterate(w27_cpi_find_sub_step, hlen + 1, 0, hay, hlen, ndl, nlen) in
  r <= (0 - 100) ? (0 - 100 - r) : 0 - 1;

/// Fold step that copies one byte from src to dst.
effect(mmap) fn w27_cpi_copy_step(i:int, k:int, dst:int, src:int, n:int) -> int =
  i >= n ? i : (let u = w27_cpi_wb(dst, i, cb(src, i)) in i + 1 + u);
/// Copies n bytes from src into dst.
effect(mmap) fn w27_cpi_copy_bytes(dst:int, src:int, n:int) -> int = n <= 0 ? 0 : iterate(w27_cpi_copy_step, n + 1, 0, dst, src, n);

/// Fold step that extracts decimal digits in reverse order into tmp.
effect(mmap) fn fmt_u64_rev(acc:int, k:int, tmp:int) -> int =
  let cur = acc >> 16 in
  let len = acc & 65535 in
  (cur == 0 && len > 0) ? acc :
  let u = w27_cpi_wb(tmp, len, 48 + (cur % 10)) in
  (((cur / 10) << 16) | (len + 1)) + u;

/// Fold step that copies reversed decimal digits into dst in forward order.
effect(mmap) fn rev_copy_step(i:int, k:int, dst:int, tmp:int, n:int) -> int =
  i >= n ? i : (let u = w27_cpi_wb(dst, i, cb(tmp, n - 1 - i)) in i + 1 + u);

/// Formats unsigned integer v in decimal and writes it to descriptor fd.
effect(write, mmap) fn w27_cpi_write_u64(fd:int, v:int, tmp:int, out:int) -> int =
  v == 0 ? (let u = w27_cpi_wb(out, 0, 48) in w27_cpi_fx_write(fd, out, 1) + u) :
  let acc = iterate(fmt_u64_rev, 24, v << 16, tmp) in
  let n = acc & 65535 in
  let u = iterate(rev_copy_step, n + 1, 0, out, tmp, n) in
  w27_cpi_fx_write(fd, out, n) + (u & 0);

/// Returns nonzero when path p can be opened read-only.
effect(openat, close) fn w27_cpi_file_exists(p:int) -> int =
  let fd = w27_cpi_fx_open_ro(p) in
  fd < 0 ? 0 : (let u = w27_cpi_fx_close(fd) in 1 + (u & 0));

/// Fold step that tracks the index of the last '/' separator in path p.
effect(mmap) fn w27_cpi_last_slash_step(acc:int, k:int, p:int, n:int) -> int =
  let pos = acc & 65535 in
  let best = acc >> 16 in
  pos >= n ? acc : (cb(p, pos) == 47 ? (((pos + 1) << 16) | (pos + 1)) : ((best << 16) | (pos + 1)));

/// Resolves a parsed import path relative to the source directory and verifies it exists.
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

/// Initializes string needle literals used for import and path scanning in arena mem.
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
  // "--preflip-seed-bundle" (21 B) at mem+36384
  let pf = mem + 36384 in
  let u12 = w27_cpi_wb(pf,0,45)+w27_cpi_wb(pf,1,45)+w27_cpi_wb(pf,2,112)+w27_cpi_wb(pf,3,114)+w27_cpi_wb(pf,4,101)+w27_cpi_wb(pf,5,102)+w27_cpi_wb(pf,6,108)+w27_cpi_wb(pf,7,105)+w27_cpi_wb(pf,8,112)+w27_cpi_wb(pf,9,45)+w27_cpi_wb(pf,10,115)+w27_cpi_wb(pf,11,101)+w27_cpi_wb(pf,12,101)+w27_cpi_wb(pf,13,100)+w27_cpi_wb(pf,14,45)+w27_cpi_wb(pf,15,98)+w27_cpi_wb(pf,16,117)+w27_cpi_wb(pf,17,110)+w27_cpi_wb(pf,18,100)+w27_cpi_wb(pf,19,108)+w27_cpi_wb(pf,20,101) in
  let cdb = mem + 36416 in
  let u_cdb = w27_cpi_wb(cdb,0,45)+w27_cpi_wb(cdb,1,45)+w27_cpi_wb(cdb,2,99)+w27_cpi_wb(cdb,3,104)+w27_cpi_wb(cdb,4,101)+w27_cpi_wb(cdb,5,99)+w27_cpi_wb(cdb,6,107)+w27_cpi_wb(cdb,7,45)+w27_cpi_wb(cdb,8,100)+w27_cpi_wb(cdb,9,105)+w27_cpi_wb(cdb,10,114)+w27_cpi_wb(cdb,11,101)+w27_cpi_wb(cdb,12,99)+w27_cpi_wb(cdb,13,116)+w27_cpi_wb(cdb,14,45)+w27_cpi_wb(cdb,15,98)+w27_cpi_wb(cdb,16,117)+w27_cpi_wb(cdb,17,105)+w27_cpi_wb(cdb,18,108)+w27_cpi_wb(cdb,19,100) in
  let nbs = mem + 36448 in
  let u_nbs = w27_cpi_wb(nbs,0,98)+w27_cpi_wb(nbs,1,111)+w27_cpi_wb(nbs,2,111)+w27_cpi_wb(nbs,3,116)+w27_cpi_wb(nbs,4,115)+w27_cpi_wb(nbs,5,116)+w27_cpi_wb(nbs,6,114)+w27_cpi_wb(nbs,7,97)+w27_cpi_wb(nbs,8,112)+w27_cpi_wb(nbs,9,47) in
  let nop = mem + 36480 in
  let u_nop = w27_cpi_wb(nop,0,47)+w27_cpi_wb(nop,1,111)+w27_cpi_wb(nop,2,112)+w27_cpi_wb(nop,3,116)+w27_cpi_wb(nop,4,47) in
  (u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8 + u9 + u10 + u11 + u12 + u_cdb + u_nbs + u_nop) & 0;

/// Fold step that advances past leading ASCII whitespace characters.
effect(mmap) fn w27_cpi_skip_ws_step(i:int, k:int, s:int, n:int) -> int = i >= n ? i : ((cb(s, i) == 32 || cb(s, i) == 9) ? i + 1 : i);
/// Returns the index of the first non-whitespace byte in s[0..n].
effect(mmap) fn w27_cpi_skip_ws(s:int, n:int) -> int = iterate(w27_cpi_skip_ws_step, n + 1, 0, s, n);

/// Fold step that searches for a closing double-quote character.
effect(mmap) fn w27_cpi_find_q_step(i:int, k:int, s:int, n:int) -> int = i < 0 ? i : (i >= n ? 0 - 1 : (cb(s, i) == 34 ? (0 - 100 - i) : i + 1));
/// Returns the index of the first double-quote in s[0..n] or -1 if absent.
effect(mmap) fn find_q(s:int, n:int) -> int =
  let r = iterate(w27_cpi_find_q_step, n + 1, 0, s, n) in
  r <= (0 - 100) ? (0 - 100 - r) : 0 - 1;

/// Validates one source line for canonical import and path rules.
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
  ) : 0;

/// Prints a structured path/import gate violation message for code rc.
effect(write, mmap) fn emit_issue(mem:int, rc:int) -> int =
  let st = mem + 32768 in
  let pbuf = mem + 8192 in
  let flen = w27_cpi_st_get(st, 32) in
  let u1 = w27_cpi_st_inc(st, 16) in
  let u2 = rc == 1 ? sys_write(2, "FAIL E_STALE_PARTS_PATH ", 24) :
           (rc == 2 ? sys_write(2, "FAIL E_BAD_EFFECT_CLI_ARGS ", 27) :
                      sys_write(2, "FAIL E_MISSING_IMPORT ", 22)) in
  let u3 = w27_cpi_fx_write(2, pbuf, flen) in
  let u4 = sys_write(2, "\n", 1) in
  (u1 + u2 + u3 + u4) & 0;

/// Fold step that splits a source buffer into lines and scans each one.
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
    let u = (rc == 4) ? w27_cpi_st_inc(st, 8) : ((rc == 1 || rc == 2 || rc == 3) ? emit_issue(mem, rc) : 0) in
    let us = w27_cpi_st_set(st, 48, i + 1) in
    i + 1 + ((u + us) & 0)
  ) : (i + 1);

/// Loads and scans a single .gs file for canonical path and import violations.
effect(openat, read, write, close, mmap) fn scan_one_file(mem:int, file_len:int) -> int =
  let pbuf = mem + 8192 in
  let st = mem + 32768 in
  let fbuf = mem + 262144 in
  let fd = w27_cpi_fx_open_ro(pbuf) in
  fd < 0 ? (let u = w27_cpi_st_inc(st, 16) + sys_write(2, "FAIL E_UNREADABLE ", 18) + w27_cpi_fx_write(2, pbuf, file_len) + sys_write(2, "\n", 1) in 1 + (u & 0)) :
  let n = w27_cpi_fx_read(fd, fbuf, 524280) in
  let uc = w27_cpi_fx_close(fd) in
  let uf = w27_cpi_st_inc(st, 0) + w27_cpi_st_set(st, 24, n) + w27_cpi_st_set(st, 32, file_len) + w27_cpi_st_set(st, 48, 0) in
  n <= 0 ? ((uc + uf) & 0) :
  let us = iterate(w27_cpi_scan_byte_step, n, 0, mem) in
  (uc + uf + us) & 0;

/// Fold step that splits a file-list buffer into paths and scans each file.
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
/// Prints a structured direct-build gate violation for token tok.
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

/// Returns nonzero when the .gs source file at path declares a main function.
effect(openat, read, close, mmap) fn file_has_fn_main(mem:int, path:int) -> int =
  let fd = w27_cpi_fx_open_ro(path) in
  fd < 0 ? 0 :
  let fbuf = mem + 262144 in
  let n = w27_cpi_fx_read(fd, fbuf, 524280) in
  let uc = w27_cpi_fx_close(fd) in
  (n >= 7 && w27_cpi_find_sub(fbuf, n, mem + 36096, 7) >= 0) ? (1 + (uc & 0)) : (uc & 0);

/// Checks whether a direct-build target is shadowed by an existing source file.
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

/// Validates a single direct-build target token against filesystem and main checks.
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

/// Fold step that scans tokens on a direct-build manifest line.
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

/// Scans one line of a direct-build manifest for policy compliance.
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

/// Fold step that iterates over lines of a direct-build manifest buffer.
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

/// Runs internal self-tests covering path, import, and direct-build gate checks.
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
  // Case I: pure-GS FIPS 180-4 SHA-256("abc") vector
  let ui_k = pf_init_k(mem + 57344) + pf_init_h(mem) in
  let ui_m = w27_cpi_wb(tb,0,97)+w27_cpi_wb(tb,1,98)+w27_cpi_wb(tb,2,99) in
  let ui_e = w27_cpi_wb(mem+58112,0,98)+w27_cpi_wb(mem+58112,1,97)+w27_cpi_wb(mem+58112,2,55)+w27_cpi_wb(mem+58112,3,56)+w27_cpi_wb(mem+58112,4,49)+w27_cpi_wb(mem+58112,5,54)+w27_cpi_wb(mem+58112,6,98)+w27_cpi_wb(mem+58112,7,102)+w27_cpi_wb(mem+58112,8,56)+w27_cpi_wb(mem+58112,9,102)+w27_cpi_wb(mem+58112,10,48)+w27_cpi_wb(mem+58112,11,49)+w27_cpi_wb(mem+58112,12,99)+w27_cpi_wb(mem+58112,13,102)+w27_cpi_wb(mem+58112,14,101)+w27_cpi_wb(mem+58112,15,97)+w27_cpi_wb(mem+58112,16,52)+w27_cpi_wb(mem+58112,17,49)+w27_cpi_wb(mem+58112,18,52)+w27_cpi_wb(mem+58112,19,49)+w27_cpi_wb(mem+58112,20,52)+w27_cpi_wb(mem+58112,21,48)+w27_cpi_wb(mem+58112,22,100)+w27_cpi_wb(mem+58112,23,101)+w27_cpi_wb(mem+58112,24,53)+w27_cpi_wb(mem+58112,25,100)+w27_cpi_wb(mem+58112,26,97)+w27_cpi_wb(mem+58112,27,101)+w27_cpi_wb(mem+58112,28,50)+w27_cpi_wb(mem+58112,29,50)+w27_cpi_wb(mem+58112,30,50)+w27_cpi_wb(mem+58112,31,51)+w27_cpi_wb(mem+58112,32,98)+w27_cpi_wb(mem+58112,33,48)+w27_cpi_wb(mem+58112,34,48)+w27_cpi_wb(mem+58112,35,51)+w27_cpi_wb(mem+58112,36,54)+w27_cpi_wb(mem+58112,37,49)+w27_cpi_wb(mem+58112,38,97)+w27_cpi_wb(mem+58112,39,51)+w27_cpi_wb(mem+58112,40,57)+w27_cpi_wb(mem+58112,41,54)+w27_cpi_wb(mem+58112,42,49)+w27_cpi_wb(mem+58112,43,55)+w27_cpi_wb(mem+58112,44,55)+w27_cpi_wb(mem+58112,45,97)+w27_cpi_wb(mem+58112,46,57)+w27_cpi_wb(mem+58112,47,99)+w27_cpi_wb(mem+58112,48,98)+w27_cpi_wb(mem+58112,49,52)+w27_cpi_wb(mem+58112,50,49)+w27_cpi_wb(mem+58112,51,48)+w27_cpi_wb(mem+58112,52,102)+w27_cpi_wb(mem+58112,53,102)+w27_cpi_wb(mem+58112,54,54)+w27_cpi_wb(mem+58112,55,49)+w27_cpi_wb(mem+58112,56,102)+w27_cpi_wb(mem+58112,57,50)+w27_cpi_wb(mem+58112,58,48)+w27_cpi_wb(mem+58112,59,48)+w27_cpi_wb(mem+58112,60,49)+w27_cpi_wb(mem+58112,61,53)+w27_cpi_wb(mem+58112,62,97)+w27_cpi_wb(mem+58112,63,100) in
  let ui_f = pf_finalize_buf(mem, tb, 3, 3) in
  let r_i = eq_mem(mem + 58048, mem + 58112, 64) + ((ui_k + ui_m + ui_e + ui_f) & 0) in
  // Case J: w_exit_norm decodes exit(2)=512 -> 2 and SIGKILL=9 -> 137
  let r_j = (pf_w_exit_norm(512) == 2 && pf_w_exit_norm(9) == 137) ? 1 : 0 in
  // Case K: valid direct-build.tsv row -> 0
  let uk = w27_cpi_wb(tb,0,97)+w27_cpi_wb(tb,1,46)+w27_cpi_wb(tb,2,101)+w27_cpi_wb(tb,3,108)+w27_cpi_wb(tb,4,102)+w27_cpi_wb(tb,5,9)+w27_cpi_wb(tb,6,100)+w27_cpi_wb(tb,7,101)+w27_cpi_wb(tb,8,102)+w27_cpi_wb(tb,9,97)+w27_cpi_wb(tb,10,117)+w27_cpi_wb(tb,11,108)+w27_cpi_wb(tb,12,116)+w27_cpi_wb(tb,13,9)+w27_cpi_wb(tb,14,48)+w27_cpi_wb(tb,15,9)+w27_cpi_wb(tb,16,64)+w27_cpi_wb(tb,17,71)+w27_cpi_wb(tb,18,83)+w27_cpi_wb(tb,19,95)+w27_cpi_wb(tb,20,83)+w27_cpi_wb(tb,21,69)+w27_cpi_wb(tb,22,69)+w27_cpi_wb(tb,23,68)+w27_cpi_wb(tb,24,64)+w27_cpi_wb(tb,25,9)+w27_cpi_wb(tb,26,45)+w27_cpi_wb(tb,27,45)+w27_cpi_wb(tb,28,100)+w27_cpi_wb(tb,29,101)+w27_cpi_wb(tb,30,116)+w27_cpi_wb(tb,31,45)+w27_cpi_wb(tb,32,99)+w27_cpi_wb(tb,33,111)+w27_cpi_wb(tb,34,109)+w27_cpi_wb(tb,35,112)+w27_cpi_wb(tb,36,105)+w27_cpi_wb(tb,37,108)+w27_cpi_wb(tb,38,101)+w27_cpi_wb(tb,39,9)+w27_cpi_wb(tb,40,115)+w27_cpi_wb(tb,41,114)+w27_cpi_wb(tb,42,99)+w27_cpi_wb(tb,43,46)+w27_cpi_wb(tb,44,103)+w27_cpi_wb(tb,45,115) in
  let r_k = db2_scan_line(mem, tb, 46, 0, 0) + (uk & 0) in
  // Case L: hardcoded /opt/ -> 1, empty cmd -> 2
  let ul1 = w27_cpi_wb(tb,0,97)+w27_cpi_wb(tb,1,46)+w27_cpi_wb(tb,2,101)+w27_cpi_wb(tb,3,108)+w27_cpi_wb(tb,4,102)+w27_cpi_wb(tb,5,9)+w27_cpi_wb(tb,6,100)+w27_cpi_wb(tb,7,101)+w27_cpi_wb(tb,8,102)+w27_cpi_wb(tb,9,97)+w27_cpi_wb(tb,10,117)+w27_cpi_wb(tb,11,108)+w27_cpi_wb(tb,12,116)+w27_cpi_wb(tb,13,9)+w27_cpi_wb(tb,14,48)+w27_cpi_wb(tb,15,9)+w27_cpi_wb(tb,16,47)+w27_cpi_wb(tb,17,111)+w27_cpi_wb(tb,18,112)+w27_cpi_wb(tb,19,116)+w27_cpi_wb(tb,20,47)+w27_cpi_wb(tb,21,103)+w27_cpi_wb(tb,22,115)+w27_cpi_wb(tb,23,47)+w27_cpi_wb(tb,24,115)+w27_cpi_wb(tb,25,101)+w27_cpi_wb(tb,26,101)+w27_cpi_wb(tb,27,100)+w27_cpi_wb(tb,28,9)+w27_cpi_wb(tb,29,45)+w27_cpi_wb(tb,30,45)+w27_cpi_wb(tb,31,100)+w27_cpi_wb(tb,32,101)+w27_cpi_wb(tb,33,116)+w27_cpi_wb(tb,34,45)+w27_cpi_wb(tb,35,99)+w27_cpi_wb(tb,36,111)+w27_cpi_wb(tb,37,109)+w27_cpi_wb(tb,38,112)+w27_cpi_wb(tb,39,105)+w27_cpi_wb(tb,40,108)+w27_cpi_wb(tb,41,101)+w27_cpi_wb(tb,42,9)+w27_cpi_wb(tb,43,115)+w27_cpi_wb(tb,44,114)+w27_cpi_wb(tb,45,99)+w27_cpi_wb(tb,46,46)+w27_cpi_wb(tb,47,103)+w27_cpi_wb(tb,48,115) in
  let r_l1 = db2_scan_line(mem, tb, 49, 0, 0) + (ul1 & 0) in
  let ul2 = w27_cpi_wb(tb,0,97)+w27_cpi_wb(tb,1,46)+w27_cpi_wb(tb,2,101)+w27_cpi_wb(tb,3,108)+w27_cpi_wb(tb,4,102)+w27_cpi_wb(tb,5,9)+w27_cpi_wb(tb,6,100)+w27_cpi_wb(tb,7,101)+w27_cpi_wb(tb,8,102)+w27_cpi_wb(tb,9,97)+w27_cpi_wb(tb,10,117)+w27_cpi_wb(tb,11,108)+w27_cpi_wb(tb,12,116)+w27_cpi_wb(tb,13,9)+w27_cpi_wb(tb,14,48)+w27_cpi_wb(tb,15,9)+w27_cpi_wb(tb,16,64)+w27_cpi_wb(tb,17,71)+w27_cpi_wb(tb,18,83)+w27_cpi_wb(tb,19,95)+w27_cpi_wb(tb,20,83)+w27_cpi_wb(tb,21,69)+w27_cpi_wb(tb,22,69)+w27_cpi_wb(tb,23,68)+w27_cpi_wb(tb,24,64)+w27_cpi_wb(tb,25,9)+w27_cpi_wb(tb,26,9)+w27_cpi_wb(tb,27,115)+w27_cpi_wb(tb,28,114)+w27_cpi_wb(tb,29,99)+w27_cpi_wb(tb,30,46)+w27_cpi_wb(tb,31,103)+w27_cpi_wb(tb,32,115) in
  let r_l2 = db2_scan_line(mem, tb, 33, 0, 0) + (ul2 & 0) in
  let r_l = (r_l1 == 1 && r_l2 == 2) ? 1 : 0 in
  (r_a == 0 && r_b == 1 && r_c == 2 && r_d == 3 && r_e == 3 && r_f == 2 && r_g == 4 && r_h == 1 && r_i == 1 && r_j == 1 && r_k == 0 && r_l == 1) ? (
    let u2 = sys_write(1, "GS_CANON_PATH_IMPORT_SELFTEST=PASS cases=12/12 salt=132191\n", 59) in (u1 + u2) & 0
  ) : (
    let u2 = sys_write(2, "GS_CANON_PATH_IMPORT_SELFTEST=FAIL\n", 35) in 2 + ((u1 + u2) & 0)
  );



/// Writes the seed ELF filename literal into dst at offset off.
effect(mmap) fn sb_put_seed(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 103) + w27_cpi_wb(dst, off + 2, 115) + w27_cpi_wb(dst, off + 3, 45) + w27_cpi_wb(dst, off + 4, 115) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 101) + w27_cpi_wb(dst, off + 7, 100) + w27_cpi_wb(dst, off + 8, 46) + w27_cpi_wb(dst, off + 9, 120) + w27_cpi_wb(dst, off + 10, 56) + w27_cpi_wb(dst, off + 11, 54) + w27_cpi_wb(dst, off + 12, 95) + w27_cpi_wb(dst, off + 13, 54) + w27_cpi_wb(dst, off + 14, 52) + w27_cpi_wb(dst, off + 15, 46) + w27_cpi_wb(dst, off + 16, 101) + w27_cpi_wb(dst, off + 17, 108) + w27_cpi_wb(dst, off + 18, 102) + w27_cpi_wb(dst, off + 19, 0) in 19 + (u & 0);

/// Writes the seed SHA-256 filename literal into dst at offset off.
effect(mmap) fn sb_put_seed_sha(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 103) + w27_cpi_wb(dst, off + 2, 115) + w27_cpi_wb(dst, off + 3, 45) + w27_cpi_wb(dst, off + 4, 115) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 101) + w27_cpi_wb(dst, off + 7, 100) + w27_cpi_wb(dst, off + 8, 46) + w27_cpi_wb(dst, off + 9, 120) + w27_cpi_wb(dst, off + 10, 56) + w27_cpi_wb(dst, off + 11, 54) + w27_cpi_wb(dst, off + 12, 95) + w27_cpi_wb(dst, off + 13, 54) + w27_cpi_wb(dst, off + 14, 52) + w27_cpi_wb(dst, off + 15, 46) + w27_cpi_wb(dst, off + 16, 101) + w27_cpi_wb(dst, off + 17, 108) + w27_cpi_wb(dst, off + 18, 102) + w27_cpi_wb(dst, off + 19, 46) + w27_cpi_wb(dst, off + 20, 115) + w27_cpi_wb(dst, off + 21, 104) + w27_cpi_wb(dst, off + 22, 97) + w27_cpi_wb(dst, off + 23, 50) + w27_cpi_wb(dst, off + 24, 53) + w27_cpi_wb(dst, off + 25, 54) + w27_cpi_wb(dst, off + 26, 0) in 26 + (u & 0);

/// Writes the SHA256SUMS filename literal into dst at offset off.
effect(mmap) fn sb_put_sums(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 115) + w27_cpi_wb(dst, off + 2, 116) + w27_cpi_wb(dst, off + 3, 97) + w27_cpi_wb(dst, off + 4, 103) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 115) + w27_cpi_wb(dst, off + 7, 47) + w27_cpi_wb(dst, off + 8, 83) + w27_cpi_wb(dst, off + 9, 72) + w27_cpi_wb(dst, off + 10, 65) + w27_cpi_wb(dst, off + 11, 50) + w27_cpi_wb(dst, off + 12, 53) + w27_cpi_wb(dst, off + 13, 54) + w27_cpi_wb(dst, off + 14, 83) + w27_cpi_wb(dst, off + 15, 85) + w27_cpi_wb(dst, off + 16, 77) + w27_cpi_wb(dst, off + 17, 83) + w27_cpi_wb(dst, off + 18, 0) in 18 + (u & 0);

/// Writes seed-bundle stage S0 filename literal into dst at offset off.
effect(mmap) fn sb_put_s0(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 115) + w27_cpi_wb(dst, off + 2, 116) + w27_cpi_wb(dst, off + 3, 97) + w27_cpi_wb(dst, off + 4, 103) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 115) + w27_cpi_wb(dst, off + 7, 47) + w27_cpi_wb(dst, off + 8, 103) + w27_cpi_wb(dst, off + 9, 115) + w27_cpi_wb(dst, off + 10, 95) + w27_cpi_wb(dst, off + 11, 108) + w27_cpi_wb(dst, off + 12, 97) + w27_cpi_wb(dst, off + 13, 117) + w27_cpi_wb(dst, off + 14, 110) + w27_cpi_wb(dst, off + 15, 99) + w27_cpi_wb(dst, off + 16, 104) + w27_cpi_wb(dst, off + 17, 101) + w27_cpi_wb(dst, off + 18, 114) + w27_cpi_wb(dst, off + 19, 95) + w27_cpi_wb(dst, off + 20, 112) + w27_cpi_wb(dst, off + 21, 50) + w27_cpi_wb(dst, off + 22, 46) + w27_cpi_wb(dst, off + 23, 101) + w27_cpi_wb(dst, off + 24, 108) + w27_cpi_wb(dst, off + 25, 102) + w27_cpi_wb(dst, off + 26, 0) in 26 + (u & 0);

/// Writes seed-bundle stage S1 filename literal into dst at offset off.
effect(mmap) fn sb_put_s1(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 115) + w27_cpi_wb(dst, off + 2, 116) + w27_cpi_wb(dst, off + 3, 97) + w27_cpi_wb(dst, off + 4, 103) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 115) + w27_cpi_wb(dst, off + 7, 47) + w27_cpi_wb(dst, off + 8, 110) + w27_cpi_wb(dst, off + 9, 97) + w27_cpi_wb(dst, off + 10, 116) + w27_cpi_wb(dst, off + 11, 105) + w27_cpi_wb(dst, off + 12, 118) + w27_cpi_wb(dst, off + 13, 101) + w27_cpi_wb(dst, off + 14, 45) + w27_cpi_wb(dst, off + 15, 114) + w27_cpi_wb(dst, off + 16, 101) + w27_cpi_wb(dst, off + 17, 99) + w27_cpi_wb(dst, off + 18, 111) + w27_cpi_wb(dst, off + 19, 114) + w27_cpi_wb(dst, off + 20, 100) + w27_cpi_wb(dst, off + 21, 45) + w27_cpi_wb(dst, off + 22, 101) + w27_cpi_wb(dst, off + 23, 108) + w27_cpi_wb(dst, off + 24, 102) + w27_cpi_wb(dst, off + 25, 45) + w27_cpi_wb(dst, off + 26, 108) + w27_cpi_wb(dst, off + 27, 105) + w27_cpi_wb(dst, off + 28, 110) + w27_cpi_wb(dst, off + 29, 107) + w27_cpi_wb(dst, off + 30, 101) + w27_cpi_wb(dst, off + 31, 114) + w27_cpi_wb(dst, off + 32, 45) + w27_cpi_wb(dst, off + 33, 108) + w27_cpi_wb(dst, off + 34, 105) + w27_cpi_wb(dst, off + 35, 110) + w27_cpi_wb(dst, off + 36, 117) + w27_cpi_wb(dst, off + 37, 120) + w27_cpi_wb(dst, off + 38, 46) + w27_cpi_wb(dst, off + 39, 101) + w27_cpi_wb(dst, off + 40, 108) + w27_cpi_wb(dst, off + 41, 102) + w27_cpi_wb(dst, off + 42, 0) in 42 + (u & 0);

/// Writes seed-bundle stage S2 filename literal into dst at offset off.
effect(mmap) fn sb_put_s2(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 115) + w27_cpi_wb(dst, off + 2, 116) + w27_cpi_wb(dst, off + 3, 97) + w27_cpi_wb(dst, off + 4, 103) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 115) + w27_cpi_wb(dst, off + 7, 47) + w27_cpi_wb(dst, off + 8, 110) + w27_cpi_wb(dst, off + 9, 97) + w27_cpi_wb(dst, off + 10, 116) + w27_cpi_wb(dst, off + 11, 105) + w27_cpi_wb(dst, off + 12, 118) + w27_cpi_wb(dst, off + 13, 101) + w27_cpi_wb(dst, off + 14, 45) + w27_cpi_wb(dst, off + 15, 114) + w27_cpi_wb(dst, off + 16, 101) + w27_cpi_wb(dst, off + 17, 99) + w27_cpi_wb(dst, off + 18, 111) + w27_cpi_wb(dst, off + 19, 114) + w27_cpi_wb(dst, off + 20, 100) + w27_cpi_wb(dst, off + 21, 45) + w27_cpi_wb(dst, off + 22, 101) + w27_cpi_wb(dst, off + 23, 109) + w27_cpi_wb(dst, off + 24, 105) + w27_cpi_wb(dst, off + 25, 116) + w27_cpi_wb(dst, off + 26, 116) + w27_cpi_wb(dst, off + 27, 101) + w27_cpi_wb(dst, off + 28, 114) + w27_cpi_wb(dst, off + 29, 45) + w27_cpi_wb(dst, off + 30, 108) + w27_cpi_wb(dst, off + 31, 105) + w27_cpi_wb(dst, off + 32, 110) + w27_cpi_wb(dst, off + 33, 117) + w27_cpi_wb(dst, off + 34, 120) + w27_cpi_wb(dst, off + 35, 46) + w27_cpi_wb(dst, off + 36, 101) + w27_cpi_wb(dst, off + 37, 108) + w27_cpi_wb(dst, off + 38, 102) + w27_cpi_wb(dst, off + 39, 0) in 39 + (u & 0);

/// Writes seed-bundle stage S3 filename literal into dst at offset off.
effect(mmap) fn sb_put_s3(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 115) + w27_cpi_wb(dst, off + 2, 116) + w27_cpi_wb(dst, off + 3, 97) + w27_cpi_wb(dst, off + 4, 103) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 115) + w27_cpi_wb(dst, off + 7, 47) + w27_cpi_wb(dst, off + 8, 110) + w27_cpi_wb(dst, off + 9, 97) + w27_cpi_wb(dst, off + 10, 116) + w27_cpi_wb(dst, off + 11, 105) + w27_cpi_wb(dst, off + 12, 118) + w27_cpi_wb(dst, off + 13, 101) + w27_cpi_wb(dst, off + 14, 45) + w27_cpi_wb(dst, off + 15, 114) + w27_cpi_wb(dst, off + 16, 101) + w27_cpi_wb(dst, off + 17, 99) + w27_cpi_wb(dst, off + 18, 111) + w27_cpi_wb(dst, off + 19, 114) + w27_cpi_wb(dst, off + 20, 100) + w27_cpi_wb(dst, off + 21, 45) + w27_cpi_wb(dst, off + 22, 105) + w27_cpi_wb(dst, off + 23, 110) + w27_cpi_wb(dst, off + 24, 115) + w27_cpi_wb(dst, off + 25, 116) + w27_cpi_wb(dst, off + 26, 114) + w27_cpi_wb(dst, off + 27, 117) + w27_cpi_wb(dst, off + 28, 99) + w27_cpi_wb(dst, off + 29, 116) + w27_cpi_wb(dst, off + 30, 105) + w27_cpi_wb(dst, off + 31, 111) + w27_cpi_wb(dst, off + 32, 110) + w27_cpi_wb(dst, off + 33, 45) + w27_cpi_wb(dst, off + 34, 97) + w27_cpi_wb(dst, off + 35, 116) + w27_cpi_wb(dst, off + 36, 108) + w27_cpi_wb(dst, off + 37, 97) + w27_cpi_wb(dst, off + 38, 115) + w27_cpi_wb(dst, off + 39, 46) + w27_cpi_wb(dst, off + 40, 115) + w27_cpi_wb(dst, off + 41, 51) + w27_cpi_wb(dst, off + 42, 50) + w27_cpi_wb(dst, off + 43, 0) in 43 + (u & 0);

/// Writes seed-bundle stage S4 filename literal into dst at offset off.
effect(mmap) fn sb_put_s4(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 115) + w27_cpi_wb(dst, off + 2, 116) + w27_cpi_wb(dst, off + 3, 97) + w27_cpi_wb(dst, off + 4, 103) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 115) + w27_cpi_wb(dst, off + 7, 47) + w27_cpi_wb(dst, off + 8, 110) + w27_cpi_wb(dst, off + 9, 97) + w27_cpi_wb(dst, off + 10, 116) + w27_cpi_wb(dst, off + 11, 105) + w27_cpi_wb(dst, off + 12, 118) + w27_cpi_wb(dst, off + 13, 101) + w27_cpi_wb(dst, off + 14, 45) + w27_cpi_wb(dst, off + 15, 114) + w27_cpi_wb(dst, off + 16, 101) + w27_cpi_wb(dst, off + 17, 99) + w27_cpi_wb(dst, off + 18, 111) + w27_cpi_wb(dst, off + 19, 114) + w27_cpi_wb(dst, off + 20, 100) + w27_cpi_wb(dst, off + 21, 45) + w27_cpi_wb(dst, off + 22, 112) + w27_cpi_wb(dst, off + 23, 114) + w27_cpi_wb(dst, off + 24, 111) + w27_cpi_wb(dst, off + 25, 106) + w27_cpi_wb(dst, off + 26, 101) + w27_cpi_wb(dst, off + 27, 99) + w27_cpi_wb(dst, off + 28, 116) + w27_cpi_wb(dst, off + 29, 111) + w27_cpi_wb(dst, off + 30, 114) + w27_cpi_wb(dst, off + 31, 45) + w27_cpi_wb(dst, off + 32, 108) + w27_cpi_wb(dst, off + 33, 105) + w27_cpi_wb(dst, off + 34, 110) + w27_cpi_wb(dst, off + 35, 117) + w27_cpi_wb(dst, off + 36, 120) + w27_cpi_wb(dst, off + 37, 46) + w27_cpi_wb(dst, off + 38, 101) + w27_cpi_wb(dst, off + 39, 108) + w27_cpi_wb(dst, off + 40, 102) + w27_cpi_wb(dst, off + 41, 0) in 41 + (u & 0);

/// Writes seed-bundle stage S5 filename literal into dst at offset off.
effect(mmap) fn sb_put_s5(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 115) + w27_cpi_wb(dst, off + 2, 116) + w27_cpi_wb(dst, off + 3, 97) + w27_cpi_wb(dst, off + 4, 103) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 115) + w27_cpi_wb(dst, off + 7, 47) + w27_cpi_wb(dst, off + 8, 110) + w27_cpi_wb(dst, off + 9, 97) + w27_cpi_wb(dst, off + 10, 116) + w27_cpi_wb(dst, off + 11, 105) + w27_cpi_wb(dst, off + 12, 118) + w27_cpi_wb(dst, off + 13, 101) + w27_cpi_wb(dst, off + 14, 45) + w27_cpi_wb(dst, off + 15, 115) + w27_cpi_wb(dst, off + 16, 111) + w27_cpi_wb(dst, off + 17, 117) + w27_cpi_wb(dst, off + 18, 114) + w27_cpi_wb(dst, off + 19, 99) + w27_cpi_wb(dst, off + 20, 101) + w27_cpi_wb(dst, off + 21, 45) + w27_cpi_wb(dst, off + 22, 105) + w27_cpi_wb(dst, off + 23, 110) + w27_cpi_wb(dst, off + 24, 118) + w27_cpi_wb(dst, off + 25, 101) + w27_cpi_wb(dst, off + 26, 110) + w27_cpi_wb(dst, off + 27, 116) + w27_cpi_wb(dst, off + 28, 111) + w27_cpi_wb(dst, off + 29, 114) + w27_cpi_wb(dst, off + 30, 121) + w27_cpi_wb(dst, off + 31, 45) + w27_cpi_wb(dst, off + 32, 98) + w27_cpi_wb(dst, off + 33, 117) + w27_cpi_wb(dst, off + 34, 105) + w27_cpi_wb(dst, off + 35, 108) + w27_cpi_wb(dst, off + 36, 100) + w27_cpi_wb(dst, off + 37, 101) + w27_cpi_wb(dst, off + 38, 114) + w27_cpi_wb(dst, off + 39, 45) + w27_cpi_wb(dst, off + 40, 108) + w27_cpi_wb(dst, off + 41, 105) + w27_cpi_wb(dst, off + 42, 110) + w27_cpi_wb(dst, off + 43, 117) + w27_cpi_wb(dst, off + 44, 120) + w27_cpi_wb(dst, off + 45, 46) + w27_cpi_wb(dst, off + 46, 101) + w27_cpi_wb(dst, off + 47, 108) + w27_cpi_wb(dst, off + 48, 102) + w27_cpi_wb(dst, off + 49, 0) in 49 + (u & 0);

/// Writes seed-bundle stage S6 filename literal into dst at offset off.
effect(mmap) fn sb_put_s6(dst:int, off:int) -> int =
  let u = w27_cpi_wb(dst, off + 0, 47) + w27_cpi_wb(dst, off + 1, 115) + w27_cpi_wb(dst, off + 2, 116) + w27_cpi_wb(dst, off + 3, 97) + w27_cpi_wb(dst, off + 4, 103) + w27_cpi_wb(dst, off + 5, 101) + w27_cpi_wb(dst, off + 6, 115) + w27_cpi_wb(dst, off + 7, 47) + w27_cpi_wb(dst, off + 8, 110) + w27_cpi_wb(dst, off + 9, 97) + w27_cpi_wb(dst, off + 10, 116) + w27_cpi_wb(dst, off + 11, 105) + w27_cpi_wb(dst, off + 12, 118) + w27_cpi_wb(dst, off + 13, 101) + w27_cpi_wb(dst, off + 14, 45) + w27_cpi_wb(dst, off + 15, 115) + w27_cpi_wb(dst, off + 16, 111) + w27_cpi_wb(dst, off + 17, 117) + w27_cpi_wb(dst, off + 18, 114) + w27_cpi_wb(dst, off + 19, 99) + w27_cpi_wb(dst, off + 20, 101) + w27_cpi_wb(dst, off + 21, 45) + w27_cpi_wb(dst, off + 22, 105) + w27_cpi_wb(dst, off + 23, 110) + w27_cpi_wb(dst, off + 24, 118) + w27_cpi_wb(dst, off + 25, 101) + w27_cpi_wb(dst, off + 26, 110) + w27_cpi_wb(dst, off + 27, 116) + w27_cpi_wb(dst, off + 28, 111) + w27_cpi_wb(dst, off + 29, 114) + w27_cpi_wb(dst, off + 30, 121) + w27_cpi_wb(dst, off + 31, 45) + w27_cpi_wb(dst, off + 32, 114) + w27_cpi_wb(dst, off + 33, 101) + w27_cpi_wb(dst, off + 34, 115) + w27_cpi_wb(dst, off + 35, 111) + w27_cpi_wb(dst, off + 36, 108) + w27_cpi_wb(dst, off + 37, 118) + w27_cpi_wb(dst, off + 38, 101) + w27_cpi_wb(dst, off + 39, 114) + w27_cpi_wb(dst, off + 40, 45) + w27_cpi_wb(dst, off + 41, 108) + w27_cpi_wb(dst, off + 42, 105) + w27_cpi_wb(dst, off + 43, 110) + w27_cpi_wb(dst, off + 44, 117) + w27_cpi_wb(dst, off + 45, 120) + w27_cpi_wb(dst, off + 46, 46) + w27_cpi_wb(dst, off + 47, 101) + w27_cpi_wb(dst, off + 48, 108) + w27_cpi_wb(dst, off + 49, 102) + w27_cpi_wb(dst, off + 50, 0) in 50 + (u & 0);

/// Returns nonzero when file path p exists and is non-empty.
effect(openat, read, close, mmap) fn sb_file_nonempty(p:int, tmp:int) -> int =
  let fd = w27_cpi_fx_open_ro(p) in
  fd < 0 ? 0 :
  let n = w27_cpi_fx_read(fd, tmp, 1) in
  let uc = w27_cpi_fx_close(fd) in
  (n > 0 ? 1 : 0) + (uc & 0);

/// Verifies that all required seed-bundle files exist and are non-empty in the directory.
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

/// Executes the --check-seed-bundle CLI subcommand and returns 0 on PASS.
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


// ==== Pre-flip bundle SHA-256 + real compile smoke (salt=131831) ====
// Memory map inside mem (1 MiB, unused range 49152..65535 + fbuf 262144..327679):
//   49152 : src_path (4096 B)
//   53248 : out_path (4096 B)
//   57344 : sha_k[64] (256 B)
//   57600 : sha_h[8] (32 B)
//   57632 : sha_v[8] (32 B)
//   57664 : sha_w[64] (256 B)
//   57920 : sha_blk[128] (128 B)
//   58048 : sha_hex[64] (64 B)
//   58112 : sha_exp[64] (64 B)
//   58176 : sha_total (8 B)
//   58240 : argv[5] (40 B), 58288: envp[1] (8 B), 58304: wstatus (8 B)

/// Masks integer x to an unsigned 32-bit value.
effect(mmap) fn pf_u32(x:int) -> int = x & 4294967295;
/// Rotates 32-bit integer x right by n bits.
effect(mmap) fn pf_rotr(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

/// Reads a little-endian 32-bit integer at p+off.
effect(mmap) fn pf_r32(p:int, off:int) -> int =
  cb(p, off) | (cb(p, off + 1) << 8) | (cb(p, off + 2) << 16) | (cb(p, off + 3) << 24);

/// Writes a little-endian 32-bit integer v at p+off.
effect(mmap) fn pf_w32(p:int, off:int, v:int) -> int =
  (w27_cpi_wb(p, off, v & 255) | w27_cpi_wb(p, off + 1, (v >> 8) & 255) |
   w27_cpi_wb(p, off + 2, (v >> 16) & 255) | w27_cpi_wb(p, off + 3, (v >> 24) & 255)) & 0;

/// Reads a big-endian 32-bit integer at p+off.
effect(mmap) fn pf_r32_be(p:int, off:int) -> int =
  (cb(p, off) << 24) | (cb(p, off + 1) << 16) | (cb(p, off + 2) << 8) | cb(p, off + 3);

/// Writes a little-endian 64-bit integer v at p+off.
effect(mmap) fn pf_w64_le(p:int, off:int, v:int) -> int =
  (pf_w32(p, off, v & 4294967295) | pf_w32(p, off + 4, (v >> 32) & 4294967295)) & 0;

/// Initializes the 64 SHA-256 round constants at kbase.
effect(mmap) fn pf_init_k(kbase:int) -> int =
  let _k0 = pf_w32(kbase, 0, 1116352408) in
  let _k1 = pf_w32(kbase, 4, 1899447441) in
  let _k2 = pf_w32(kbase, 8, 3049323471) in
  let _k3 = pf_w32(kbase, 12, 3921009573) in
  let _k4 = pf_w32(kbase, 16, 961987163) in
  let _k5 = pf_w32(kbase, 20, 1508970993) in
  let _k6 = pf_w32(kbase, 24, 2453635748) in
  let _k7 = pf_w32(kbase, 28, 2870763221) in
  let _k8 = pf_w32(kbase, 32, 3624381080) in
  let _k9 = pf_w32(kbase, 36, 310598401) in
  let _k10 = pf_w32(kbase, 40, 607225278) in
  let _k11 = pf_w32(kbase, 44, 1426881987) in
  let _k12 = pf_w32(kbase, 48, 1925078388) in
  let _k13 = pf_w32(kbase, 52, 2162078206) in
  let _k14 = pf_w32(kbase, 56, 2614888103) in
  let _k15 = pf_w32(kbase, 60, 3248222580) in
  let _k16 = pf_w32(kbase, 64, 3835390401) in
  let _k17 = pf_w32(kbase, 68, 4022224774) in
  let _k18 = pf_w32(kbase, 72, 264347078) in
  let _k19 = pf_w32(kbase, 76, 604807628) in
  let _k20 = pf_w32(kbase, 80, 770255983) in
  let _k21 = pf_w32(kbase, 84, 1249150122) in
  let _k22 = pf_w32(kbase, 88, 1555081692) in
  let _k23 = pf_w32(kbase, 92, 1996064986) in
  let _k24 = pf_w32(kbase, 96, 2554220882) in
  let _k25 = pf_w32(kbase, 100, 2821834349) in
  let _k26 = pf_w32(kbase, 104, 2952996808) in
  let _k27 = pf_w32(kbase, 108, 3210313671) in
  let _k28 = pf_w32(kbase, 112, 3336571891) in
  let _k29 = pf_w32(kbase, 116, 3584528711) in
  let _k30 = pf_w32(kbase, 120, 113926993) in
  let _k31 = pf_w32(kbase, 124, 338241895) in
  let _k32 = pf_w32(kbase, 128, 666307205) in
  let _k33 = pf_w32(kbase, 132, 773529912) in
  let _k34 = pf_w32(kbase, 136, 1294757372) in
  let _k35 = pf_w32(kbase, 140, 1396182291) in
  let _k36 = pf_w32(kbase, 144, 1695183700) in
  let _k37 = pf_w32(kbase, 148, 1986661051) in
  let _k38 = pf_w32(kbase, 152, 2177026350) in
  let _k39 = pf_w32(kbase, 156, 2456956037) in
  let _k40 = pf_w32(kbase, 160, 2730485921) in
  let _k41 = pf_w32(kbase, 164, 2820302411) in
  let _k42 = pf_w32(kbase, 168, 3259730800) in
  let _k43 = pf_w32(kbase, 172, 3345764771) in
  let _k44 = pf_w32(kbase, 176, 3516065817) in
  let _k45 = pf_w32(kbase, 180, 3600352804) in
  let _k46 = pf_w32(kbase, 184, 4094571909) in
  let _k47 = pf_w32(kbase, 188, 275423344) in
  let _k48 = pf_w32(kbase, 192, 430227734) in
  let _k49 = pf_w32(kbase, 196, 506948616) in
  let _k50 = pf_w32(kbase, 200, 659060556) in
  let _k51 = pf_w32(kbase, 204, 883997877) in
  let _k52 = pf_w32(kbase, 208, 958139571) in
  let _k53 = pf_w32(kbase, 212, 1322822218) in
  let _k54 = pf_w32(kbase, 216, 1537002063) in
  let _k55 = pf_w32(kbase, 220, 1747873779) in
  let _k56 = pf_w32(kbase, 224, 1955562222) in
  let _k57 = pf_w32(kbase, 228, 2024104815) in
  let _k58 = pf_w32(kbase, 232, 2227730452) in
  let _k59 = pf_w32(kbase, 236, 2361852424) in
  let _k60 = pf_w32(kbase, 240, 2428436474) in
  let _k61 = pf_w32(kbase, 244, 2756734187) in
  let _k62 = pf_w32(kbase, 248, 3204031479) in
  let _k63 = pf_w32(kbase, 252, 3329325298) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29 + _k30 + _k31 + _k32 + _k33 + _k34 + _k35 + _k36 + _k37 + _k38 + _k39 + _k40 + _k41 + _k42 + _k43 + _k44 + _k45 + _k46 + _k47 + _k48 + _k49 + _k50 + _k51 + _k52 + _k53 + _k54 + _k55 + _k56 + _k57 + _k58 + _k59 + _k60 + _k61 + _k62 + _k63) & 0;

/// Initializes the 8 SHA-256 initial hash state words in arena mem.
effect(mmap) fn pf_init_h(mem:int) -> int =
  let h = mem + 57600 in
  (pf_w32(h, 0, 1779033703) + pf_w32(h, 4, 3144134277) +
   pf_w32(h, 8, 1013904242) + pf_w32(h, 12, 2773480762) +
   pf_w32(h, 16, 1359893119) + pf_w32(h, 20, 2600822924) +
   pf_w32(h, 24, 528734635) + pf_w32(h, 28, 1541459225) +
   w27_cpi_st_set(mem + 58176, 0, 0)) & 0;

/// Fold step that loads one big-endian 32-bit message schedule word from blk.
effect(mmap) fn pf_w_load_step(i:int, k:int, w:int, blk:int) -> int =
  i >= 16 ? i :
  let u = pf_w32(w, i * 4, pf_r32_be(blk, i * 4)) in
  i + 1 + u;

/// Fold step that expands one SHA-256 message schedule word W[16..63].
effect(mmap) fn pf_w_exp_step(i:int, k:int, w:int) -> int =
  let idx = i + 16 in
  let x15 = pf_r32(w, (idx - 15) * 4) in
  let s0 = pf_u32(pf_rotr(x15, 7) ^ pf_rotr(x15, 18) ^ (x15 >> 3)) in
  let x2 = pf_r32(w, (idx - 2) * 4) in
  let s1 = pf_u32(pf_rotr(x2, 17) ^ pf_rotr(x2, 19) ^ (x2 >> 10)) in
  let nv = pf_u32(pf_r32(w, (idx - 16) * 4) + s0 + pf_r32(w, (idx - 7) * 4) + s1) in
  let u = pf_w32(w, idx * 4, nv) in
  i + 1 + u;

/// Fold step that copies one 32-bit word of an 8-word SHA-256 state vector.
effect(mmap) fn pf_copy_u32x8_step(i:int, k:int, dst:int, src:int) -> int =
  let u = pf_w32(dst, i * 4, pf_r32(src, i * 4)) in i + 1 + u;

/// Executes one SHA-256 compression round i on working state in mem.
effect(mmap) fn pf_round_step(i:int, k:int, mem:int) -> int =
  let v = mem + 57632 in
  let w = mem + 57664 in
  let kb = mem + 57344 in
  let a = pf_r32(v, 0) in
  let b = pf_r32(v, 4) in
  let c = pf_r32(v, 8) in
  let d = pf_r32(v, 12) in
  let e = pf_r32(v, 16) in
  let f = pf_r32(v, 20) in
  let g = pf_r32(v, 24) in
  let h = pf_r32(v, 28) in
  let s1 = pf_u32(pf_rotr(e, 6) ^ pf_rotr(e, 11) ^ pf_rotr(e, 25)) in
  let ch = pf_u32((e & f) ^ ((pf_u32(0 - 1 - e)) & g)) in
  let t1 = pf_u32(h + s1 + ch + pf_r32(kb, i * 4) + pf_r32(w, i * 4)) in
  let s0 = pf_u32(pf_rotr(a, 2) ^ pf_rotr(a, 13) ^ pf_rotr(a, 22)) in
  let maj = pf_u32((a & b) ^ (a & c) ^ (b & c)) in
  let t2 = pf_u32(s0 + maj) in
  let u = (pf_w32(v, 28, g) + pf_w32(v, 24, f) + pf_w32(v, 20, e) +
           pf_w32(v, 16, pf_u32(d + t1)) + pf_w32(v, 12, c) +
           pf_w32(v, 8, b) + pf_w32(v, 4, a) + pf_w32(v, 0, pf_u32(t1 + t2))) & 0 in
  i + 1 + u;

/// Fold step that adds working variable v into SHA-256 hash accumulator word i.
effect(mmap) fn pf_add_h_step(i:int, k:int, h:int, v:int) -> int =
  let u = pf_w32(h, i * 4, pf_u32(pf_r32(h, i * 4) + pf_r32(v, i * 4))) in i + 1 + u;

/// Compresses one 64-byte message block blk into the SHA-256 state in mem.
effect(mmap) fn pf_compress(mem:int, blk:int) -> int =
  let w = mem + 57664 in
  let h = mem + 57600 in
  let v = mem + 57632 in
  let u0 = iterate(pf_w_load_step, 16, 0, w, blk) in
  let u1 = iterate(pf_w_exp_step, 48, 0, w) in
  let u2 = iterate(pf_copy_u32x8_step, 8, 0, v, h) in
  let u3 = iterate(pf_round_step, 64, 0, mem) in
  let u4 = iterate(pf_add_h_step, 8, 0, h, v) in
  (u0 + u1 + u2 + u3 + u4) & 0;

/// Fold step that zeroes one byte in the SHA-256 padding tail buffer.
effect(mmap) fn pf_zero_step(i:int, k:int, p:int, off:int) -> int =
  let u = w27_cpi_wb(p, off + i, 0) in i + 1 + u;

/// Writes a big-endian 64-bit integer v at p+off.
effect(mmap) fn pf_write_be64(p:int, off:int, v:int) -> int =
  (w27_cpi_wb(p, off, (v >> 56) & 255) + w27_cpi_wb(p, off + 1, (v >> 48) & 255) +
   w27_cpi_wb(p, off + 2, (v >> 40) & 255) + w27_cpi_wb(p, off + 3, (v >> 32) & 255) +
   w27_cpi_wb(p, off + 4, (v >> 24) & 255) + w27_cpi_wb(p, off + 5, (v >> 16) & 255) +
   w27_cpi_wb(p, off + 6, (v >> 8) & 255) + w27_cpi_wb(p, off + 7, v & 255)) & 0;

/// Converts a 4-bit nibble n to its lowercase hex ASCII character.
effect(mmap) fn pf_hex_digit(n:int) -> int =
  let x = n & 15 in x < 10 ? (48 + x) : (87 + x);

/// Fold step that formats one SHA-256 state word as 8 hex characters.
effect(mmap) fn pf_emit_hex_step(i:int, k:int, h:int, out:int) -> int =
  let w = pf_r32(h, i * 4) in
  let o = i * 8 in
  let u = (w27_cpi_wb(out, o, pf_hex_digit(w >> 28)) + w27_cpi_wb(out, o + 1, pf_hex_digit(w >> 24)) +
           w27_cpi_wb(out, o + 2, pf_hex_digit(w >> 20)) + w27_cpi_wb(out, o + 3, pf_hex_digit(w >> 16)) +
           w27_cpi_wb(out, o + 4, pf_hex_digit(w >> 12)) + w27_cpi_wb(out, o + 5, pf_hex_digit(w >> 8)) +
           w27_cpi_wb(out, o + 6, pf_hex_digit(w >> 4)) + w27_cpi_wb(out, o + 7, pf_hex_digit(w))) & 0 in
  i + 1 + u;

/// Applies SHA-256 padding and length encoding to the remaining tail buffer.
effect(mmap) fn pf_finalize_buf(mem:int, tail:int, tlen:int, total:int) -> int =
  let blk = mem + 57920 in
  let u0 = iterate(pf_zero_step, 128, 0, blk, 0) in
  let u1 = w27_cpi_copy_bytes(blk, tail, tlen) in
  let u2 = w27_cpi_wb(blk, tlen, 128) in
  let bits = total * 8 in
  let u3 = tlen <= 55 ? (
    let ub = pf_write_be64(blk, 56, bits) in
    pf_compress(mem, blk) + ub
  ) : (
    let ub = pf_write_be64(blk, 120, bits) in
    pf_compress(mem, blk) + pf_compress(mem, blk + 64) + ub
  ) in
  let u4 = iterate(pf_emit_hex_step, 8, 0, mem + 57600, mem + 58048) in
  (u0 + u1 + u2 + u3 + u4) & 0;

/// Fold step that compresses one 64-byte block from the read chunk buffer.
effect(mmap) fn pf_chunk_step(bidx:int, k:int, mem:int, nblocks:int) -> int =
  bidx >= nblocks ? bidx :
  let u = pf_compress(mem, mem + 262144 + bidx * 64) in
  bidx + 1 + u;

/// Streams descriptor fd in chunks through the SHA-256 compressor.
effect(openat, read, close, mmap) fn pf_sha_fd_loop(fd:int, k:int, mem:int) -> int =
  fd < 0 ? fd :
  let n = w27_cpi_fx_read(fd, mem + 262144, 65536) in
  n <= 0 ? (
    let tot = w27_cpi_st_get(mem + 58176, 0) in
    let u = pf_finalize_buf(mem, mem + 262144, 0, tot) in
    (0 - 10) + (u & 0)
  ) :
  let tot0 = w27_cpi_st_get(mem + 58176, 0) in
  let ut = w27_cpi_st_set(mem + 58176, 0, tot0 + n) in
  let nblk = n / 64 in
  let rem = n - nblk * 64 in
  let uc = iterate(pf_chunk_step, nblk, 0, mem, nblk) in
  rem == 0 ? (fd + ((ut + uc) & 0)) : (
    let uf = pf_finalize_buf(mem, mem + 262144 + nblk * 64, rem, tot0 + n) in
    (0 - 10) + ((ut + uc + uf) & 0)
  );

/// Computes the lowercase hex SHA-256 digest of file path into arena mem.
effect(openat, read, close, mmap) fn pf_sha256_file(mem:int, path:int) -> int =
  let ui = pf_init_k(mem + 57344) + pf_init_h(mem) in
  let fd = w27_cpi_fx_open_ro(path) in
  fd < 0 ? (0 - 1 + (ui & 0)) :
  let r = iterate(pf_sha_fd_loop, 2048, fd, mem) in
  let uc = w27_cpi_fx_close(fd) in
  (r == (0 - 10) ? 0 : 0 - 2) + ((ui + uc) & 0);

/// Returns nonzero when byte c is a lowercase hexadecimal ASCII character.
effect(mmap) fn pf_is_hex_lower(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

/// Fold step that checks whether byte i of p is a lowercase hex digit.
effect(mmap) fn pf_check_hex_step(i:int, k:int, p:int) -> int =
  i < 0 || i >= 64 ? i : (pf_is_hex_lower(cb(p, i)) == 1 ? i + 1 : 0 - 1);

/// Reads the expected 64-hex SHA-256 digest from sha_path into arena mem.
effect(openat, read, close, mmap) fn pf_read_exp_sha(mem:int, sha_path:int) -> int =
  let fd = w27_cpi_fx_open_ro(sha_path) in
  fd < 0 ? 0 :
  let n = w27_cpi_fx_read(fd, mem + 58112, 64) in
  let uc = w27_cpi_fx_close(fd) in
  n < 64 ? (0 + (uc & 0)) :
  (iterate(pf_check_hex_step, 64, 0, mem + 58112) == 64 ? 1 : 0) + (uc & 0);

/// Returns nonzero when file p starts with the 4-byte ELF magic header.
effect(openat, read, close, mmap) fn pf_check_elf_magic(p:int, tmp:int) -> int =
  let fd = w27_cpi_fx_open_ro(p) in
  fd < 0 ? 0 :
  let n = w27_cpi_fx_read(fd, tmp, 4) in
  let uc = w27_cpi_fx_close(fd) in
  (n == 4 && cb(tmp, 0) == 127 && cb(tmp, 1) == 69 && cb(tmp, 2) == 76 && cb(tmp, 3) == 70 ? 1 : 0) + (uc & 0);

/// Extracts the normalized exit code from a wait4 status word ws.
effect(mmap) fn pf_w_exit_norm(ws:int) -> int =
  let sig = ws & 127 in
  sig != 0 ? (128 + sig) : ((ws >> 8) & 255);

/// Runs seed_path --det-compile src_path out_path and verifies exit code 0.
effect(fork, execve, wait4, exit, mmap) fn pf_run_det_compile(mem:int, seed_path:int, src_path:int, out_path:int) -> int =
  let ap = mem + 58240 in
  let ep = mem + 58288 in
  let sp = mem + 58304 in
  let u0 = pf_w64_le(ap, 0, seed_path) +
           pf_w64_le(ap, 8, mem + 35072) +
           pf_w64_le(ap, 16, src_path) +
           pf_w64_le(ap, 24, out_path) +
           pf_w64_le(ap, 32, 0) +
           pf_w64_le(ep, 0, 0) +
           pf_w64_le(sp, 0, 0) in
  let pid = sys_fork() + (u0 & 0) in
  pid < 0 ? 254 :
  pid == 0 ? (
    let ex = sys_execve(seed_path, ap, ep) in
    sys_exit(127 + (ex & 0))
  ) :
  let wp = sys_wait4(pid, sp, 0, 0) in
  wp < 0 ? 253 : pf_w_exit_norm(pf_r32(sp, 0));

/// Verifies SHA-256, ELF magic, and deterministic rebuild checks before seed-bundle flip.
effect(openat, read, write, close, fork, execve, wait4, exit, mmap) fn do_preflip_seed_bundle(mem:int) -> int =
  let dlen0 = argv_copy(2, mem) in
  let dlen = (dlen0 > 1 && cb(mem, dlen0 - 1) == 47) ? (dlen0 - 1) : dlen0 in
  let slen = argv_copy(3, mem + 49152) in
  let olen = argv_copy(4, mem + 53248) in
  (dlen <= 0 || slen <= 0 || olen <= 0) ? (
    let u = sys_write(2, "GS_SEED_BUNDLE_PREFLIP=FAIL reason=E_PREFLIP_ARG salt=131831\n", 61) in 2 + (u & 0)
  ) :
  let brc = sb_check_dir(mem, dlen) in
  brc != 0 ? (
    let u1 = sys_write(2, "GS_SEED_BUNDLE_PREFLIP=FAIL reason=E_BUNDLE_INCOMPLETE code=", 60) in
    let u2 = w27_cpi_write_u64(2, brc, mem + 33024, mem + 33280) in
    let u3 = sys_write(2, " salt=131831\n", 13) in
    2 + ((u1 + u2 + u3) & 0)
  ) :
  // Read expected SHA-256 from <dir>/gs-seed.x86_64.elf.sha256
  let cand = mem + 16384 in
  let uc0 = w27_cpi_copy_bytes(cand, mem, dlen) in
  let l1 = sb_put_seed_sha(cand, dlen) in
  pf_read_exp_sha(mem, cand) == 0 ? (
    let u = sys_write(2, "GS_SEED_BUNDLE_PREFLIP=FAIL reason=E_BUNDLE_SEED_SHA_INVALID salt=131831\n", 73) in
    2 + ((uc0 + l1 + u) & 0)
  ) :
  // Compute streaming SHA-256 of <dir>/gs-seed.x86_64.elf and compare
  let l0 = sb_put_seed(cand, dlen) in
  let shrc = pf_sha256_file(mem, cand) in
  (shrc != 0 || eq_mem(mem + 58048, mem + 58112, 64) == 0) ? (
    let u = sys_write(2, "GS_SEED_BUNDLE_PREFLIP=FAIL reason=E_BUNDLE_SEED_SHA_MISMATCH salt=131831\n", 74) in
    2 + ((l0 + shrc + u) & 0)
  ) :
  // Run real gs-seed.x86_64.elf --det-compile <mini.gs> <out.elf> (envp=[])
  let crc = pf_run_det_compile(mem, cand, mem + 49152, mem + 53248) in
  crc != 0 ? (
    let u1 = sys_write(2, "GS_SEED_BUNDLE_PREFLIP=FAIL reason=E_PREFLIP_COMPILE_FAIL rc=", 61) in
    let u2 = w27_cpi_write_u64(2, crc, mem + 33024, mem + 33280) in
    let u3 = sys_write(2, " salt=131831\n", 13) in
    2 + ((u1 + u2 + u3) & 0)
  ) :
  pf_check_elf_magic(mem + 53248, mem + 33024) == 0 ? (
    let u = sys_write(2, "GS_SEED_BUNDLE_PREFLIP=FAIL reason=E_PREFLIP_ELF_INVALID salt=131831\n", 69) in
    2 + (u & 0)
  ) :
  let u = sys_write(1, "GS_SEED_BUNDLE_PREFLIP=PASS files=10 sha=OK smoke=ELF salt=131831\n", 66) in
  u & 0;


// ==== Strict direct-build.tsv gate (salt=132191) ====
// Rejects: hardcoded bootstrap/, /opt/, gs-seed.x86_64.elf; empty col4/col5 or <6 cols; duplicate col1 targets.
// Table at mem+524288 (max 4096 entries x 16 B: +0 offset in lbuf, +8 len). State count at mem+58320.

/// Fold step that searches for a tab delimiter in slice s[0..n].
effect(mmap) fn db2_find_tab_step(pos:int, k:int, s:int, n:int) -> int =
  pos < 0 ? pos : (pos >= n ? (0 - 1) : (cb(s, pos) == 9 ? (0 - 100 - pos) : pos + 1));

/// Returns the index of the first tab byte in s[0..n] or -1 if absent.
effect(mmap) fn db2_find_tab(s:int, n:int) -> int =
  let r = iterate(db2_find_tab_step, n + 1, 0, s, n) in
  r <= (0 - 100) ? (0 - 100 - r) : (0 - 1);

/// Fold step that checks for duplicate direct-build target keys.
effect(mmap) fn db2_dup_step(i:int, k:int, mem:int, cnt:int, ls:int, tlen:int) -> int =
  i < 0 || i >= cnt ? i :
  let ent = mem + 524288 + i * 16 in
  let elen = w27_cpi_st_get(ent, 8) in
  let eoff = w27_cpi_st_get(ent, 0) in
  (elen == tlen && eq_mem(mem + 65536 + eoff, ls, tlen) == 1) ? (0 - 1) : (i + 1);

/// Validates one line of the direct-build table for format and uniqueness.
effect(mmap) fn db2_scan_line(mem:int, ls:int, llen:int, loff:int, track_dup:int) -> int =
  llen <= 0 ? 0 :
  cb(ls, 0) == 35 ? 0 :
  // Hardcoded path checks: bootstrap/ (10), /opt/ (5), gs-seed.x86_64.elf (18)
  w27_cpi_find_sub(ls, llen, mem + 36448, 10) >= 0 ? 1 :
  w27_cpi_find_sub(ls, llen, mem + 36480, 5) >= 0 ? 1 :
  w27_cpi_find_sub(ls, llen, mem + 35840, 18) >= 0 ? 1 :
  // Parse cols 1..5 via tabs
  let t1 = db2_find_tab(ls, llen) in
  t1 <= 0 ? 2 :
  let p2 = t1 + 1 in
  let d2 = db2_find_tab(ls + p2, llen - p2) in
  d2 < 0 ? 2 :
  let p3 = p2 + d2 + 1 in
  let d3 = db2_find_tab(ls + p3, llen - p3) in
  d3 < 0 ? 2 :
  let p4 = p3 + d3 + 1 in
  let d4 = db2_find_tab(ls + p4, llen - p4) in
  d4 <= 0 ? 2 :
  let p5 = p4 + d4 + 1 in
  let d5 = db2_find_tab(ls + p5, llen - p5) in
  d5 <= 0 ? 2 :
  let p6 = p5 + d5 + 1 in
  p6 >= llen ? 2 :
  track_dup == 0 ? 0 :
  let cnt = w27_cpi_st_get(mem + 58320, 0) in
  let d = iterate(db2_dup_step, cnt + 1, 0, mem, cnt, ls, t1) in
  d < 0 ? 3 :
  let ent = mem + 524288 + cnt * 16 in
  let u = w27_cpi_st_set(ent, 0, loff) + w27_cpi_st_set(ent, 8, t1) + w27_cpi_st_set(mem + 58320, 0, cnt + 1) in
  u & 0;

/// Fold step that scans each line of the direct-build table buffer.
effect(write, mmap) fn db2_line_step(i:int, k:int, mem:int) -> int =
  let st = mem + 32768 in
  let llen = w27_cpi_st_get(st, 40) in
  i >= llen ? i :
  let lbuf = mem + 65536 in
  let c = cb(lbuf, i) in
  (c == 10 || i + 1 == llen) ? (
    let lstart = w27_cpi_st_get(st, 56) in
    let plen = (c == 10) ? (i - lstart) : (i + 1 - lstart) in
    let rc = plen > 0 ? db2_scan_line(mem, lbuf + lstart, plen, lstart, 1) : 0 in
    let u0 = plen > 0 && cb(lbuf + lstart, 0) != 35 ? w27_cpi_st_inc(st, 0) : 0 in
    let u1 = rc != 0 ? (
      let ui = w27_cpi_st_inc(st, 16) in
      let uw = rc == 1 ? sys_write(2, "FAIL E_DB_HARDCODED_PATH\n", 25) :
               rc == 2 ? sys_write(2, "FAIL E_DB_EMPTY_CMD\n", 20) :
                         sys_write(2, "FAIL E_DB_DUP_TARGET\n", 21) in
      ui + uw
    ) : 0 in
    let u2 = w27_cpi_st_set(st, 56, i + 1) in
    i + 1 + ((u0 + u1 + u2) & 0)
  ) : (i + 1);

/// Executes the --check-direct-build CLI subcommand against the given table.
effect(openat, read, write, close, mmap) fn do_check_direct_build(mem:int) -> int =
  let alen = argv_copy(2, mem) in
  alen <= 0 ? (let u = sys_write(2, "FAIL E_DB_ARG\n", 14) in 2 + (u & 0)) :
  let fd = w27_cpi_fx_open_ro(mem) in
  fd < 0 ? (let u = sys_write(2, "FAIL E_DB_OPEN\n", 15) in 2 + (u & 0)) :
  let llen = w27_cpi_fx_read(fd, mem + 65536, 196600) in
  let uc = w27_cpi_fx_close(fd) in
  llen <= 0 ? (let u = sys_write(2, "FAIL E_DB_EMPTY\n", 16) in 2 + ((u + uc) & 0)) :
  let st = mem + 32768 in
  let uz = w27_cpi_st_set(st, 0, 0) + w27_cpi_st_set(st, 16, 0) +
           w27_cpi_st_set(st, 40, llen) + w27_cpi_st_set(st, 56, 0) +
           w27_cpi_st_set(mem + 58320, 0, 0) in
  let ur = iterate(db2_line_step, llen, 0, mem) in
  let rows = w27_cpi_st_get(st, 0) in
  let iss = w27_cpi_st_get(st, 16) in
  let u1 = iss == 0 ? sys_write(1, "GS_DIRECT_BUILD_CHECK=PASS rows=", 32) :
                      sys_write(1, "GS_DIRECT_BUILD_CHECK=FAIL rows=", 32) in
  let u2 = w27_cpi_write_u64(1, rows, mem + 33024, mem + 33280) in
  let u3 = sys_write(1, " issues=", 8) in
  let u4 = w27_cpi_write_u64(1, iss, mem + 33024, mem + 33280) in
  let u5 = sys_write(1, " salt=132191\n", 13) in
  (iss == 0 ? 0 : 2) + ((uc + uz + ur + u1 + u2 + u3 + u4 + u5) & 0);

/// Executes the legacy --check-db validation subcommand.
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

/// Allocates arena memory and dispatches gs_canon_path_and_import_gate CLI modes.
effect(openat, read, write, close, fork, execve, wait4, exit, mmap, exit_group) fn main() -> int =
  let mem = w27_cpi_fx_mmap_rw(1048576) in
  let ui = init_needles(mem) in
  let argc = cli_argc() in
  argc < 2 ? (let u = sys_write(2, "Usage: gs_canon_path_and_import_gate.elf [--selftest | --check-db <tsv> | --check-seed-bundle <dir> | <gs_paths_file>]\n", 119) in 2 + ((u + ui) & 0)) :
  let alen = argv_copy(1, mem) in
  (alen == 10 && eq_mem(mem, mem + 34560, 10) == 1) ? (w27_cpi_do_selftest(mem) + (ui & 0)) :
  (alen == 10 && eq_mem(mem, mem + 34816, 10) == 1 && argc >= 3) ? (do_check_db(mem) + (ui & 0)) :
  (alen == 19 && eq_mem(mem, mem + 36352, 19) == 1 && argc >= 3) ? (do_check_seed_bundle(mem) + (ui & 0)) :
  (alen == 21 && eq_mem(mem, mem + 36384, 21) == 1 && argc >= 5) ? (do_preflip_seed_bundle(mem) + (ui & 0)) :
  (alen == 20 && eq_mem(mem, mem + 36416, 20) == 1 && argc >= 3) ? (do_check_direct_build(mem) + (ui & 0)) :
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
