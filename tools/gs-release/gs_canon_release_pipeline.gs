/// Unified pure-GS zero-libc canonical + release gate pipeline CLI (295870).
/// Combines gs_canon_gate_295500, gs_release_manifest_gen_295470, and
/// gs_release_verify_295240 in a single zero-fork, zero-Python ELF64 runner.
/// Usage: pipeline <file.gs> <version> <elf_count> <sha256_64hex>
/// Exit: 0 = PIPELINE_OK, 1 = fail-closed (PIPELINE_FAIL or invalid args/IO).
/// Zero .rodata, zero libc, zero python, fn params <= 6, iterate() nargs <= 6.

/// Read one byte at arena offset off.
effect(mmap) fn rd_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Write one byte val into pre-zeroed arena slot at byte offset off.
effect(mmap) fn wr_u8_z(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) << 3 in
  let old = buf_u64(b, a) in
  let _w = buf_set_u64(b, a, old | ((val & 255) << sh)) in
  b;

/// Append one byte ch to stdout buffer at arena[3145728 + cur], cursor at 1200.
effect(mmap) fn out_ch(b: int, ch: int) -> int =
  let cur = buf_u64(b, 1200) in
  let _w = wr_u8_z(b, 3145728 + cur, ch) in
  let _n = buf_set_u64(b, 1200, cur + 1) in
  b;

/// Append byte i of packed qword at arena[1208].
effect(mmap) fn out_q_step(b: int, i: int) -> int =
  out_ch(b, (buf_u64(b, 1208) >> (i << 3)) & 255);

/// Append n bytes of packed little-endian qword qval to stdout buffer.
effect(mmap) fn out_q(b: int, qval: int, n: int) -> int =
  let _q = buf_set_u64(b, 1208, qval) in
  iterate(out_q_step, n, b);

/// Push decimal digit onto scratch stack at arena[1216..1375].
effect(mmap) fn dec_push(b: int, i: int) -> int =
  let v = buf_u64(b, 1384) in
  v == 0 ? b :
  (let d = v % 10 in
   let sp = buf_u64(b, 1392) in
   let _w = buf_set_u64(b, 1216 + (sp << 3), d + 48) in
   let _s = buf_set_u64(b, 1392, sp + 1) in
   let _v = buf_set_u64(b, 1384, v / 10) in
   b);

/// Pop decimal digit from scratch stack into stdout buffer.
effect(mmap) fn dec_pop(b: int, i: int) -> int =
  let sp = buf_u64(b, 1392) in
  let _s = buf_set_u64(b, 1392, sp - 1) in
  out_ch(b, buf_u64(b, 1216 + ((sp - 1) << 3)));

/// Emit non-negative integer val as ASCII base-10.
effect(mmap) fn out_dec(b: int, val: int) -> int =
  val == 0 ? out_ch(b, 48) :
  (let _v = buf_set_u64(b, 1384, val) in
   let _s = buf_set_u64(b, 1392, 0) in
   let b1 = iterate(dec_push, 20, b) in
   let sp = buf_u64(b1, 1392) in
   iterate(dec_pop, sp, b1));

/// Copy byte i of cli_argv(arena[1400]) to arena[arena[1408] + i].
effect(mmap) fn argv_step(b: int, i: int) -> int =
  buf_u64(b, 1416) == 1 ? b :
  (let ch = cli_argv_byte(buf_u64(b, 1400), i) in
   ch <= 0 ? (let _d = buf_set_u64(b, 1416, 1) in b) :
   (let _w = wr_u8_z(b, buf_u64(b, 1408) + i, ch) in
    let _l = buf_set_u64(b, 1424, i + 1) in
    b));

/// Copy NUL-terminated cli_argv(idx) into arena[dst..dst+maxn], storing len in 1424.
effect(mmap) fn copy_argv_z(b: int, idx: int, dst: int, maxn: int) -> int =
  let _a = buf_set_u64(b, 1400, idx) in
  let _b = buf_set_u64(b, 1408, dst) in
  let _c = buf_set_u64(b, 1416, 0) in
  let _d = buf_set_u64(b, 1424, 0) in
  iterate(argv_step, maxn, b);

/// Return 1 if path in arena[0..plen) ends with ".gs".
effect(mmap) fn is_gs_ext(b: int, plen: int) -> int =
  plen < 4 ? 0 :
  (rd_u8(b, plen - 3) == 46 && rd_u8(b, plen - 2) == 103 && rd_u8(b, plen - 1) == 115) ? 1 : 0;

/// Return 1 if byte is ASCII identifier char (a-z, A-Z, 0-9, _).
fn is_ident(ch: int) -> int =
  (ch >= 97 && ch <= 122) ? 1 :
  (ch >= 65 && ch <= 90) ? 1 :
  (ch >= 48 && ch <= 57) ? 1 :
  ch == 95 ? 1 : 0;

/// Return 1 if byte is a clean terminator after a path literal prefix.
fn is_path_end(ch: int) -> int =
  (ch == 47 || ch == 32 || ch == 9 || ch == 10 || ch == 13 ||
   ch == 34 || ch == 39 || ch == 41 || ch == 59 || ch == 44) ? 1 : 0;

/// Return 1 if byte is safe version char [A-Za-z0-9._-].
fn is_ver_ch(ch: int) -> int =
  ((ch >= 48) && (ch <= 57)) ? 1 :
  ((ch >= 65) && (ch <= 90)) ? 1 :
  ((ch >= 97) && (ch <= 122)) ? 1 :
  (ch == 46 || ch == 95 || ch == 45) ? 1 : 0;

/// Return 1 if byte is lowercase hex [0-9a-f].
fn is_lhex(ch: int) -> int =
  ((ch >= 48) && (ch <= 57)) ? 1 :
  ((ch >= 97) && (ch <= 102)) ? 1 : 0;

/// Check if byte offset off matches "iterate(" (8 bytes).
effect(mmap) fn match_iterate(b: int, off: int, end: int) -> int =
  (off + 8) > end ? 0 :
  (off > 4096 && is_ident(rd_u8(b, off - 1)) == 1) ? 0 :
  (rd_u8(b, off) == 105 && rd_u8(b, off + 1) == 116 &&
   rd_u8(b, off + 2) == 101 && rd_u8(b, off + 3) == 114 &&
   rd_u8(b, off + 4) == 97 && rd_u8(b, off + 5) == 116 &&
   rd_u8(b, off + 6) == 101 && rd_u8(b, off + 7) == 40) ? 1 : 0;

/// Check if byte offset off matches hardcoded temp prefix followed by boundary (4+ bytes).
effect(mmap) fn match_tmp(b: int, off: int, end: int) -> int =
  (off + 4) > end ? 0 :
  (rd_u8(b, off) == 47 && rd_u8(b, off + 1) == 116 &&
   rd_u8(b, off + 2) == 109 && rd_u8(b, off + 3) == 112) ?
    ((off + 4) == end ? 1 : is_path_end(rd_u8(b, off + 4))) : 0;

/// Check if byte offset off matches hardcoded var-temp prefix (8 bytes).
effect(mmap) fn match_var_tmp(b: int, off: int, end: int) -> int =
  (off + 8) > end ? 0 :
  (rd_u8(b, off) == 47 && rd_u8(b, off + 1) == 118 &&
   rd_u8(b, off + 2) == 97 && rd_u8(b, off + 3) == 114 &&
   rd_u8(b, off + 4) == 47 && rd_u8(b, off + 5) == 116 &&
   rd_u8(b, off + 6) == 109 && rd_u8(b, off + 7) == 112) ? 1 : 0;

/// Check if byte offset off matches hardcoded var-state prefix (12 bytes).
effect(mmap) fn match_var_gsd(b: int, off: int, end: int) -> int =
  (off + 12) > end ? 0 :
  (rd_u8(b, off) == 47 && rd_u8(b, off + 1) == 118 &&
   rd_u8(b, off + 2) == 97 && rd_u8(b, off + 3) == 114 &&
   rd_u8(b, off + 4) == 47 && rd_u8(b, off + 5) == 108 &&
   rd_u8(b, off + 6) == 105 && rd_u8(b, off + 7) == 98 &&
   rd_u8(b, off + 8) == 47 && rd_u8(b, off + 9) == 103 &&
   rd_u8(b, off + 10) == 115 && rd_u8(b, off + 11) == 100) ? 1 : 0;

/// Check if byte offset off matches hardcoded opt-live prefix (12 bytes).
effect(mmap) fn match_opt_code(b: int, off: int, end: int) -> int =
  (off + 12) > end ? 0 :
  (rd_u8(b, off) == 47 && rd_u8(b, off + 1) == 111 &&
   rd_u8(b, off + 2) == 112 && rd_u8(b, off + 3) == 116 &&
   rd_u8(b, off + 4) == 47 && rd_u8(b, off + 5) == 103 &&
   rd_u8(b, off + 6) == 115 && rd_u8(b, off + 7) == 45 &&
   rd_u8(b, off + 8) == 99 && rd_u8(b, off + 9) == 111 &&
   rd_u8(b, off + 10) == 100 && rd_u8(b, off + 11) == 101) ? 1 : 0;

/// Check if byte offset off matches internal fleet hostname (10 bytes).
effect(mmap) fn match_fleet_host(b: int, off: int, end: int) -> int =
  (off + 10) > end ? 0 :
  (rd_u8(b, off) == 100 && rd_u8(b, off + 1) == 101 &&
   (rd_u8(b, off + 2) == 51 || rd_u8(b, off + 2) == 50) &&
   rd_u8(b, off + 3) == 45 && rd_u8(b, off + 4) == 110 &&
   rd_u8(b, off + 5) == 101 && rd_u8(b, off + 6) == 116 &&
   rd_u8(b, off + 7) == 99 && rd_u8(b, off + 8) == 117 &&
   rd_u8(b, off + 9) == 112) ? 1 : 0;

/// Step inside count_paren_args: arena[1104]=pos,[1112]=end,[1120]=depth,[1128]=commas,[1136]=nonws,[1144]=done.
effect(mmap) fn paren_arg_step(b: int, i: int) -> int =
  buf_u64(b, 1144) == 1 ? b :
  (let p = buf_u64(b, 1104) in
   let end = buf_u64(b, 1112) in
   p >= end ? (let _d = buf_set_u64(b, 1144, 1) in b) :
   (let ch = rd_u8(b, p) in
    let _np = buf_set_u64(b, 1104, p + 1) in
    let dep = buf_u64(b, 1120) in
    ch == 40 ? (let _dp = buf_set_u64(b, 1120, dep + 1) in b) :
    ch == 41 ?
      (dep == 0 ? (let _dn = buf_set_u64(b, 1144, 1) in b) :
       (let _dp = buf_set_u64(b, 1120, dep - 1) in b)) :
    (dep == 0 && ch == 44) ?
      (let _cm = buf_set_u64(b, 1128, buf_u64(b, 1128) + 1) in b) :
    (dep == 0 && ch != 32 && ch != 9 && ch != 10 && ch != 13) ?
      (let _nw = buf_set_u64(b, 1136, 1) in b) : b));

/// Count top-level comma-separated arguments starting right after '('.
effect(mmap) fn count_paren_args(b: int, start_pos: int, end_pos: int) -> int =
  let _p = buf_set_u64(b, 1104, start_pos) in
  let _e = buf_set_u64(b, 1112, end_pos) in
  let _d = buf_set_u64(b, 1120, 0) in
  let _c = buf_set_u64(b, 1128, 0) in
  let _w = buf_set_u64(b, 1136, 0) in
  let _f = buf_set_u64(b, 1144, 0) in
  let lim = (end_pos - start_pos) > 1024 ? 1024 : (end_pos - start_pos) in
  let b1 = lim <= 0 ? b : iterate(paren_arg_step, lim, b) in
  buf_u64(b1, 1136) == 0 ? 0 : (buf_u64(b1, 1128) + 1);

/// Step helper to locate '(' inside [1152..1160), saving offset at arena[1168].
effect(mmap) fn find_lpar_step(b: int, i: int) -> int =
  buf_u64(b, 1168) != 0 ? b :
  (let p = buf_u64(b, 1152) + i in
   p >= buf_u64(b, 1160) ? b :
   rd_u8(b, p) == 40 ? (let _f = buf_set_u64(b, 1168, p) in b) : b);

/// Find offset of '(' inside [start_pos..end_pos), or 0 if not found.
effect(mmap) fn find_lpar(b: int, start_pos: int, end_pos: int) -> int =
  let _s = buf_set_u64(b, 1152, start_pos) in
  let _e = buf_set_u64(b, 1160, end_pos) in
  let _r = buf_set_u64(b, 1168, 0) in
  let lim = (end_pos - start_pos) > 256 ? 256 : (end_pos - start_pos) in
  let b1 = lim <= 0 ? b : iterate(find_lpar_step, lim, b) in
  buf_u64(b1, 1168);

/// Step helper to locate "fn " keyword inside [1152..1160), saving offset at arena[1176].
effect(mmap) fn find_fn_kw_step(b: int, i: int) -> int =
  buf_u64(b, 1176) != 0 ? b :
  (let p = buf_u64(b, 1152) + i in
   (p + 3) > buf_u64(b, 1160) ? b :
   (p > buf_u64(b, 1152) && is_ident(rd_u8(b, p - 1)) == 1) ? b :
   (rd_u8(b, p) == 102 && rd_u8(b, p + 1) == 110 && rd_u8(b, p + 2) == 32) ?
     (let _f = buf_set_u64(b, 1176, p) in b) : b);

/// Scan comment bytes [1152..1160) for hardcoded host paths and fleet hostnames.
effect(mmap) fn scan_comment_leak_step(b: int, i: int) -> int =
  let p = buf_u64(b, 1152) + i in
  let le = buf_u64(b, 1160) in
  p >= le ? b :
  (let b1 = (match_var_gsd(b, p, le) == 1 || match_opt_code(b, p, le) == 1 ||
             match_var_tmp(b, p, le) == 1 || match_tmp(b, p, le) == 1) ?
     (let _bx = buf_set_u64(b, 1064, buf_u64(b, 1064) + 1) in b) : b in
   match_fleet_host(b1, p, le) == 1 ?
     (let _lk = buf_set_u64(b1, 1088, buf_u64(b1, 1088) + 1) in b1) : b1);

/// Scan line bytes [1152..1160) for iterate(>6), hardcoded host paths, and fleet hostnames.
effect(mmap) fn scan_tok_step(b: int, i: int) -> int =
  let p = buf_u64(b, 1152) + i in
  let le = buf_u64(b, 1160) in
  p >= le ? b :
  (let b1 = match_iterate(b, p, le) == 1 ?
     (let na = count_paren_args(b, p + 8, buf_u64(b, 1024) + 4096) in
      na > 6 ? (let _v = buf_set_u64(b, 1048, buf_u64(b, 1048) + 1) in b) : b) : b in
   let b2 = (match_var_gsd(b1, p, le) == 1 || match_opt_code(b1, p, le) == 1 ||
             match_var_tmp(b1, p, le) == 1 || match_tmp(b1, p, le) == 1) ?
     (let _bx = buf_set_u64(b1, 1064, buf_u64(b1, 1064) + 1) in b1) : b1 in
   match_fleet_host(b2, p, le) == 1 ?
     (let _lk = buf_set_u64(b2, 1088, buf_u64(b2, 1088) + 1) in b2) : b2);

/// Scan one source line starting at arena[1096] up to next newline or EOF.
effect(mmap) fn find_nl_step(b: int, i: int) -> int =
  buf_u64(b, 1184) != 0 ? b :
  (let p = buf_u64(b, 1096) + i in
   p >= buf_u64(b, 1192) ? (let _e = buf_set_u64(b, 1184, p) in b) :
   rd_u8(b, p) == 10 ? (let _e = buf_set_u64(b, 1184, p) in b) : b);

/// Inspect one source line for doc comments, top-level fn defs, iterate(>6), paths, and leaks.
effect(mmap) fn process_line_step(b: int, i: int) -> int =
  let ls = buf_u64(b, 1096) in
  let fend = buf_u64(b, 1192) in
  ls >= fend ? b :
  (let _nl0 = buf_set_u64(b, 1184, 0) in
   let rem = fend - ls in
   let lim = rem > 2048 ? 2048 : rem in
   let b1 = iterate(find_nl_step, lim, b) in
   let le0 = buf_u64(b1, 1184) in
   let le = le0 == 0 ? (ls + lim) : le0 in
   let _next = buf_set_u64(b1, 1096, le < fend ? (le + 1) : fend) in
   let ln = le - ls in
   ln == 0 ? b1 :
   (ln >= 3 && rd_u8(b1, ls) == 47 && rd_u8(b1, ls + 1) == 47 && rd_u8(b1, ls + 2) == 47) ?
     (let _d = buf_set_u64(b1, 1072, 1) in
      let _cs = buf_set_u64(b1, 1152, ls) in
      let _ce = buf_set_u64(b1, 1160, le) in
      iterate(scan_comment_leak_step, ln, b1)) :
   (ln >= 2 && rd_u8(b1, ls) == 47 && rd_u8(b1, ls + 1) == 47) ?
     (let _cs = buf_set_u64(b1, 1152, ls) in
      let _ce = buf_set_u64(b1, 1160, le) in
      iterate(scan_comment_leak_step, ln, b1)) :
   (let _ts = buf_set_u64(b1, 1152, ls) in
    let _te = buf_set_u64(b1, 1160, le) in
    let b2 = iterate(scan_tok_step, ln, b1) in
    let c0 = rd_u8(b2, ls) in
    let is_top = (c0 == 102 || c0 == 101 || c0 == 112) ? 1 : 0 in
    is_top == 0 ?
      (c0 == 32 || c0 == 9 ? b2 : (let _rd = buf_set_u64(b2, 1072, 0) in b2)) :
    (let _fs = buf_set_u64(b2, 1152, ls) in
     let _fe = buf_set_u64(b2, 1160, le) in
     let _fr = buf_set_u64(b2, 1176, 0) in
     let b3 = iterate(find_fn_kw_step, ln, b2) in
     let fpos = buf_u64(b3, 1176) in
     fpos == 0 ? b3 :
     (let _nd = buf_u64(b3, 1072) == 0 ? buf_set_u64(b3, 1056, buf_u64(b3, 1056) + 1) : 0 in
      let _rd = buf_set_u64(b3, 1072, 0) in
      let lp = find_lpar(b3, fpos + 3, le) in
      lp == 0 ? b3 :
      (let np = count_paren_args(b3, lp + 1, fend) in
       np > 6 ? (let _fg = buf_set_u64(b3, 1040, buf_u64(b3, 1040) + 1) in b3) : b3)))));

/// Validate all version bytes in arena[512 .. 512+vlen).
effect(mmap) fn ver_chk_step(b: int, i: int) -> int =
  is_ver_ch(rd_u8(b, 512 + i)) == 1 ? b :
  (let _f = buf_set_u64(b, 1456, 1) in b);

/// Check version is non-empty, <= 64 B, and safe charset only.
effect(mmap) fn check_version(b: int, vlen: int) -> int =
  (vlen <= 0 || vlen > 64) ? 1 :
  (let _f = buf_set_u64(b, 1456, 0) in
   let bc = iterate(ver_chk_step, vlen, b) in
   buf_u64(bc, 1456));

/// Validate all elf_count bytes in arena[640 .. 640+elen) are decimal digits.
effect(mmap) fn ecnt_chk_step(b: int, i: int) -> int =
  let ch = rd_u8(b, 640 + i) in
  (ch < 48 || ch > 57) ?
    (let _e = buf_set_u64(b, 1456, 1) in b) :
    (let _a = buf_set_u64(b, 1464, buf_u64(b, 1464) * 10 + (ch - 48)) in b);

/// Check elf_count is non-empty decimal integer >= 1.
effect(mmap) fn check_elf_count(b: int, elen: int) -> int =
  (elen <= 0 || elen > 10) ? 1 :
  (let _a = buf_set_u64(b, 1464, 0) in
   let _e = buf_set_u64(b, 1456, 0) in
   let bc = iterate(ecnt_chk_step, elen, b) in
   (buf_u64(bc, 1456) != 0 || buf_u64(bc, 1464) < 1) ? 1 : 0);

/// Verify all 64 bytes starting at arena[1696] are lowercase hex.
effect(mmap) fn hex_chk_step(b: int, i: int) -> int =
  is_lhex(rd_u8(b, buf_u64(b, 1696) + i)) == 0 ?
    (let _e = buf_set_u64(b, 1704, 1) in b) : b;

/// Return 1 if arena[off .. off+slen) is exactly 64 lowercase hex digits.
effect(mmap) fn is_sha256_hex(b: int, off: int, slen: int) -> int =
  slen != 64 ? 0 :
  (let _p = buf_set_u64(b, 1696, off) in
   let _e = buf_set_u64(b, 1704, 0) in
   let b1 = iterate(hex_chk_step, 64, b) in
   buf_u64(b1, 1704) == 0 ? 1 : 0);

/// Append one byte ch to in-memory manifest buffer at arena[2200000 + cursor].
effect(mmap) fn man_ch(b: int, ch: int) -> int =
  let p = buf_u64(b, 1472) in
  let _w = wr_u8_z(b, 2200000 + p, ch) in
  let _u = buf_set_u64(b, 1472, p + 1) in
  b;

/// Copy slice byte arena[1480 + i] to manifest buffer.
effect(mmap) fn man_copy_step(b: int, i: int) -> int =
  man_ch(b, rd_u8(b, buf_u64(b, 1480) + i));

/// Append arena[off .. off+slen) to manifest buffer.
effect(mmap) fn man_slice(b: int, off: int, slen: int) -> int =
  let _s = buf_set_u64(b, 1480, off) in
  iterate(man_copy_step, slen, b);

/// Build canonical 7-key manifest in arena[2200000..], storing length in 1488.
effect(mmap) fn build_manifest(b: int, vlen: int, elen: int) -> int =
  let _z = buf_set_u64(b, 1472, 0) in
  let b1 = man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(b, 118), 101), 114), 115), 105), 111), 110), 61) in
  let b2 = man_slice(b1, 512, vlen) in
  let b3 = man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(b2, 10), 101), 108), 102), 95), 99), 111), 117) in
  let b4 = man_slice(man_ch(man_ch(man_ch(b3, 110), 116), 61), 640, elen) in
  let b5 = man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(b4, 10), 116), 97), 114), 95), 100), 101), 116) in
  let b6 = man_ch(man_ch(man_ch(b5, 61), 49), 10) in
  let b7 = man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(b6, 112), 121), 116), 104), 111), 110), 95), 99) in
  let b8 = man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(b7, 97), 108), 108), 115), 61), 48), 10) in
  let b9 = man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(b8, 105), 110), 116), 101), 114), 110), 97), 108) in
  let ba = man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(b9, 95), 108), 101), 97), 107), 115), 61), 48) in
  let bb = man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(ba, 10), 112), 111), 115), 116), 95), 117), 110) in
  let bc = man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(bb, 105), 110), 115), 116), 97), 108), 108), 95) in
  let bd = man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(bc, 102), 105), 108), 101), 115), 61), 48), 10) in
  let be = man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(man_ch(bd, 115), 104), 97), 50), 53), 54), 61) in
  let bf = man_ch(man_slice(be, 704, 64), 10) in
  let _ml = buf_set_u64(bf, 1488, buf_u64(bf, 1472)) in
  bf;

/// Mix one byte of slice starting at slot 1496 into 64-bit FNV-1a hash in slot 1560.
effect(mmap) fn fnv_step(b: int, i: int) -> int =
  let base = buf_u64(b, 1496) in
  let h0 = buf_u64(b, 1560) in
  let _u = buf_set_u64(b, 1560, (h0 ^ rd_u8(b, base + i)) * 1099511628211) in
  b;

/// Compute 64-bit FNV-1a hash of arena[off .. off + slen).
effect(mmap) fn fnv1a_slice(b: int, off: int, slen: int) -> int =
  let _p0 = buf_set_u64(b, 1496, off) in
  let _p1 = buf_set_u64(b, 1560, 14695981039346656037) in
  let b1 = iterate(fnv_step, slen, b) in
  buf_u64(b1, 1560);

/// Find newline (10) from slot 1568 within maxn bytes.
effect(mmap) fn man_nl_step(b: int, i: int) -> int =
  buf_u64(b, 1584) != 0 ? b :
  (rd_u8(b, buf_u64(b, 1568) + i) == 10 ?
     (let _r = buf_set_u64(b, 1576, i) in let _d = buf_set_u64(b, 1584, 1) in b) : b);

/// Return length until newline (or maxn) starting at off.
effect(mmap) fn span_until_nl(b: int, off: int, maxn: int) -> int =
  let _a = buf_set_u64(b, 1568, off) in
  let _b = buf_set_u64(b, 1576, maxn) in
  let _c = buf_set_u64(b, 1584, 0) in
  let b1 = iterate(man_nl_step, maxn, b) in
  buf_u64(b1, 1576);

/// Find '=' (61) from slot 1592 within maxn bytes.
effect(mmap) fn man_eq_step(b: int, i: int) -> int =
  buf_u64(b, 1608) != 0 ? b :
  (rd_u8(b, buf_u64(b, 1592) + i) == 61 ?
     (let _r = buf_set_u64(b, 1600, i) in let _d = buf_set_u64(b, 1608, 1) in b) : b);

/// Return length until '=' (or maxn) starting at off.
effect(mmap) fn span_until_eq(b: int, off: int, maxn: int) -> int =
  let _a = buf_set_u64(b, 1592, off) in
  let _b = buf_set_u64(b, 1600, maxn) in
  let _c = buf_set_u64(b, 1608, 0) in
  let b1 = iterate(man_eq_step, maxn, b) in
  buf_u64(b1, 1600);

/// Accumulate decimal integer from arena[1672..], setting 1688=1 on non-digit.
effect(mmap) fn dec_parse_step(b: int, i: int) -> int =
  let ch = rd_u8(b, buf_u64(b, 1672) + i) in
  (ch < 48 || ch > 57) ?
    (let _e = buf_set_u64(b, 1688, 1) in b) :
    (let _v = buf_set_u64(b, 1680, buf_u64(b, 1680) * 10 + (ch - 48)) in b);

/// Parse unsigned decimal integer at [off, off+slen); stores value in 1680, returns 0 on ok.
effect(mmap) fn parse_uint(b: int, off: int, slen: int) -> int =
  (slen <= 0 || slen > 12) ? 1 :
  (let _p = buf_set_u64(b, 1672, off) in
   let _v = buf_set_u64(b, 1680, 0) in
   let _e = buf_set_u64(b, 1688, 0) in
   let b1 = iterate(dec_parse_step, slen, b) in
   buf_u64(b1, 1688));

/// Scan in-memory manifest byte i for internal host/fleet leaks.
effect(mmap) fn scan_man_leak_step(b: int, i: int) -> int =
  let mlen = buf_u64(b, 1488) in
  let p = 2200000 + i in
  let mend = 2200000 + mlen in
  let h1 = match_var_gsd(b, p, mend) in
  let h2 = match_opt_code(b, p, mend) in
  let h3 = match_fleet_host(b, p, mend) in
  (h1 | h2 | h3) != 0 ? (let _c = buf_set_u64(b, 1664, buf_u64(b, 1664) + 1) in b) : b;

/// Store precomputed FNV-1a-64 hashes of the 7 required manifest keys at slots 1504..1552.
effect(mmap) fn init_key_hashes(b: int) -> int =
  let _0 = buf_set_u64(b, 1504, 13502572527641750071) in
  let _1 = buf_set_u64(b, 1512, 14978123053603966314) in
  let _2 = buf_set_u64(b, 1520, 17840579937192560694) in
  let _3 = buf_set_u64(b, 1528, 4135007024467531089) in
  let _4 = buf_set_u64(b, 1536, 15594818104536701695) in
  let _5 = buf_set_u64(b, 1544, 17149530956472443062) in
  let _6 = buf_set_u64(b, 1552, 3586541440702749786) in
  b;

/// Match key hash against 7 required manifest keys and validate value.
effect(mmap) fn handle_kv(b: int, kh: int, voff: int, vlen: int) -> int =
  kh == buf_u64(b, 1504) ?
    (vlen <= 0 ? 1 : (buf_u64(b, 1648) & 1) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1648, buf_u64(b, 1648) | 1) in 0)) :
  kh == buf_u64(b, 1512) ?
    (parse_uint(b, voff, vlen) != 0 ? 1 : buf_u64(b, 1680) < 1 ? 1 :
     (buf_u64(b, 1648) & 2) != 0 ? 1 :
     (let _n = buf_set_u64(b, 1656, buf_u64(b, 1680)) in
      let _f = buf_set_u64(b, 1648, buf_u64(b, 1648) | 2) in 0)) :
  kh == buf_u64(b, 1520) ?
    ((vlen != 1 || rd_u8(b, voff) != 49) ? 1 : (buf_u64(b, 1648) & 4) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1648, buf_u64(b, 1648) | 4) in 0)) :
  kh == buf_u64(b, 1528) ?
    ((vlen != 1 || rd_u8(b, voff) != 48) ? 1 : (buf_u64(b, 1648) & 8) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1648, buf_u64(b, 1648) | 8) in 0)) :
  kh == buf_u64(b, 1536) ?
    ((vlen != 1 || rd_u8(b, voff) != 48) ? 1 : (buf_u64(b, 1648) & 16) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1648, buf_u64(b, 1648) | 16) in 0)) :
  kh == buf_u64(b, 1544) ?
    ((vlen != 1 || rd_u8(b, voff) != 48) ? 1 : (buf_u64(b, 1648) & 32) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1648, buf_u64(b, 1648) | 32) in 0)) :
  kh == buf_u64(b, 1552) ?
    (is_sha256_hex(b, voff, vlen) != 1 ? 1 : (buf_u64(b, 1648) & 64) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1648, buf_u64(b, 1648) | 64) in 0)) :
  0;

/// Parse one manifest KEY=VALUE line starting at slot 1616 up to slot 1624.
effect(mmap) fn parse_man_line_step(b: int, i: int) -> int =
  buf_u64(b, 1632) != 0 ? b :
  (let pos = buf_u64(b, 1616) in
   let end = buf_u64(b, 1624) in
   pos >= end ? (let _d = buf_set_u64(b, 1632, 1) in b) :
   (let llen = span_until_nl(b, pos, end - pos) in
    let _np = buf_set_u64(b, 1616, pos + llen + 1) in
    llen == 0 ? b :
    (let eq = span_until_eq(b, pos, llen) in
     (eq <= 0 || eq >= llen) ?
       (let _e = buf_set_u64(b, 1640, 1) in let _d = buf_set_u64(b, 1632, 1) in b) :
     (let kh = fnv1a_slice(b, pos, eq) in
      handle_kv(b, kh, pos + eq + 1, llen - eq - 1) != 0 ?
        (let _e = buf_set_u64(b, 1640, 1) in let _d = buf_set_u64(b, 1632, 1) in b) : b))));

/// Emit compact PIPELINE_OK summary line to stdout and return 0.
effect(mmap, write) fn emit_ok(b: int) -> int =
  let _c0 = buf_set_u64(b, 1200, 0) in
  let b1 = out_q(b, 4994009628729690448, 8) in
  let b2 = out_q(b1, 8029462264019636063, 8) in
  let b3 = out_q(b2, 7953758402921839982, 8) in
  let b4 = out_q(b3, 7741473854834697833, 8) in
  let b5 = out_q(b4, 4429684311572444704, 8) in
  let b6 = out_q(b5, 7160554548281502575, 8) in
  let b7 = out_q(b6, 263946401135, 5) in
  let b8 = out_dec(b7, buf_u64(b7, 1656)) in
  let b9 = out_dec(out_q(b8, 4410840872387503648, 8), buf_u64(b8, 1040)) in
  let ba = out_dec(out_q(out_q(b9, 8387777775933876512, 8), 15670, 2), buf_u64(b9, 1048)) in
  let bb = out_dec(out_q(ba, 17279303656893984, 7), buf_u64(ba, 1056)) in
  let bc = out_dec(out_q(bb, 17280360554390048, 7), buf_u64(bb, 1064)) in
  let bd = out_dec(out_q(out_q(bc, 7955443151205787168, 8), 61, 1), buf_u64(bc, 1080)) in
  let be = out_ch(out_dec(out_q(bd, 17296878612081696, 7), buf_u64(bd, 1088) + buf_u64(bd, 1664)), 10) in
  let _w = sys_write(1, be + 3145728, buf_u64(be, 1200)) in
  0;

/// Emit PIPELINE_FAIL summary line with counters and stage code (1=canon,2=manifest,3=verify), return 1.
effect(mmap, write) fn emit_fail(b: int, stage: int) -> int =
  let _c0 = buf_set_u64(b, 1200, 0) in
  let b1 = out_q(b, 4994009628729690448, 8) in
  let b2 = out_q(b1, 8391086042739983967, 8) in
  let b3 = out_dec(out_q(b2, 1030055777, 4), stage) in
  let b4 = out_dec(out_q(b3, 4410840872387503648, 8), buf_u64(b3, 1040)) in
  let b5 = out_dec(out_q(out_q(b4, 8387777775933876512, 8), 15670, 2), buf_u64(b4, 1048)) in
  let b6 = out_dec(out_q(b5, 17279303656893984, 7), buf_u64(b5, 1056)) in
  let b7 = out_dec(out_q(b6, 17280360554390048, 7), buf_u64(b6, 1064)) in
  let b8 = out_dec(out_q(out_q(b7, 7955443151205787168, 8), 61, 1), buf_u64(b7, 1080)) in
  let b9 = out_ch(out_dec(out_q(b8, 17296878612081696, 7), buf_u64(b8, 1088) + buf_u64(b8, 1664)), 10) in
  let _w = sys_write(1, b9 + 3145728, buf_u64(b9, 1200)) in
  1;

/// Run Stage 2 (manifest gen) + Stage 3 (manifest verify & leak scan) in memory.
effect(mmap, write) fn run_manifest_and_verify(b: int) -> int =
  let b1 = copy_argv_z(b, 2, 512, 65) in
  let vlen = buf_u64(b1, 1424) in
  let _vl = buf_set_u64(b1, 1432, vlen) in
  check_version(b1, vlen) != 0 ? emit_fail(b1, 2) :
  (let b2 = copy_argv_z(b1, 3, 640, 12) in
   let elen = buf_u64(b2, 1424) in
   let _el = buf_set_u64(b2, 1440, elen) in
   check_elf_count(b2, elen) != 0 ? emit_fail(b2, 2) :
   (let b3 = copy_argv_z(b2, 4, 704, 66) in
    let hlen = buf_u64(b3, 1424) in
    let _hl = buf_set_u64(b3, 1448, hlen) in
    is_sha256_hex(b3, 704, hlen) != 1 ? emit_fail(b3, 2) :
    (let bm = build_manifest(b3, vlen, elen) in
     let mlen = buf_u64(bm, 1488) in
     let _l0 = buf_set_u64(bm, 1664, 0) in
     let bl = iterate(scan_man_leak_step, mlen, bm) in
     buf_u64(bl, 1664) != 0 ? emit_fail(bl, 3) :
     (let bk = init_key_hashes(bl) in
      let _p0 = buf_set_u64(bk, 1616, 2200000) in
      let _p1 = buf_set_u64(bk, 1624, 2200000 + mlen) in
      let _p2 = buf_set_u64(bk, 1632, 0) in
      let _p3 = buf_set_u64(bk, 1640, 0) in
      let _p4 = buf_set_u64(bk, 1648, 0) in
      let _p5 = buf_set_u64(bk, 1656, 0) in
      let bp = iterate(parse_man_line_step, 64, bk) in
      (buf_u64(bp, 1640) != 0 || buf_u64(bp, 1648) != 127) ? emit_fail(bp, 3) :
      emit_ok(bp)))));

/// Entrypoint: pipeline <file.gs> <version> <elf_count> <sha256_64hex>.
effect(mmap, openat, read, write, close) fn main() -> int =
  let argc = cli_argc() in
  argc != 5 ? 1 :
  (let b0 = sys_mmap_rw(4194304) in
   let b1 = copy_argv_z(b0, 1, 0, 511) in
   let plen = buf_u64(b1, 1424) in
   is_gs_ext(b1, plen) == 0 ?
     (let _fx = buf_set_u64(b1, 1080, 1) in emit_fail(b1, 1)) :
   (let fd = sys_openat(0 - 100, b1, 131072, 0) in
    fd < 0 ? 1 :
    (let nread = sys_read(fd, b1 + 4096, 2097152) in
     let _cl = sys_close(fd) in
     nread <= 0 ? 1 :
     (let _nr = buf_set_u64(b1, 1024, nread) in
      let _ps = buf_set_u64(b1, 1096, 4096) in
      let _fe = buf_set_u64(b1, 1192, 4096 + nread) in
      let b2 = iterate(process_line_step, 40000, b1) in
      let bad = buf_u64(b2, 1040) + buf_u64(b2, 1048) + buf_u64(b2, 1056) +
                buf_u64(b2, 1064) + buf_u64(b2, 1080) + buf_u64(b2, 1088) in
      bad > 0 ? emit_fail(b2, 1) : run_manifest_and_verify(b2)))));
