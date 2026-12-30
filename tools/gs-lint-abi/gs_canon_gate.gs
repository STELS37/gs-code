/// Unified pure-GS zero-libc canonical-file gate CLI (295500).
/// Usage: gs_canon_gate_295500 <file.gs>
/// Enforces:
///   (1) fn params <= 6 (fn_gt6)
///   (2) iterate() nargs <= 6 (iter_gt6)
///   (3) doc comment (///) presence on top-level fn (nodoc)
///   (4) zero hardcoded host paths: /opt/gs-code-live, /var/lib/gsd, /var/tmp, /tmp (boxed)
///   (5) zero foreign extensions: input path must end with .gs (foreign)
/// Exit: 0 = CANON_OK, 1 = CANON_FAIL or invalid args/IO.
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

/// Push decimal digit onto scratch stack at arena[1216..].
effect(mmap) fn dec_push(b: int, i: int) -> int =
  let v = buf_u64(b, 1248) in
  v == 0 ? b :
  (let d = v % 10 in
   let sp = buf_u64(b, 1256) in
   let _w = buf_set_u64(b, 1216 + (sp << 3), d + 48) in
   let _s = buf_set_u64(b, 1256, sp + 1) in
   let _v = buf_set_u64(b, 1248, v / 10) in
   b);

/// Pop decimal digit from scratch stack into stdout buffer.
effect(mmap) fn dec_pop(b: int, i: int) -> int =
  let sp = buf_u64(b, 1256) in
  let _s = buf_set_u64(b, 1256, sp - 1) in
  out_ch(b, buf_u64(b, 1216 + ((sp - 1) << 3)));

/// Emit non-negative integer val as ASCII base-10.
effect(mmap) fn out_dec(b: int, val: int) -> int =
  val == 0 ? out_ch(b, 48) :
  (let _v = buf_set_u64(b, 1248, val) in
   let _s = buf_set_u64(b, 1256, 0) in
   let b1 = iterate(dec_push, 20, b) in
   let sp = buf_u64(b1, 1256) in
   iterate(dec_pop, sp, b1));

/// Copy byte i of cli_argv(arena[1264]) to arena[arena[1272] + i].
effect(mmap) fn argv_step(b: int, i: int) -> int =
  buf_u64(b, 1280) == 1 ? b :
  (let ch = cli_argv_byte(buf_u64(b, 1264), i) in
   ch <= 0 ? (let _d = buf_set_u64(b, 1280, 1) in b) :
   (let _w = wr_u8_z(b, buf_u64(b, 1272) + i, ch) in
    let _l = buf_set_u64(b, 1288, i + 1) in
    b));

/// Copy NUL-terminated cli_argv(idx) into arena[dst..dst+maxn].
effect(mmap) fn copy_argv_z(b: int, idx: int, dst: int, maxn: int) -> int =
  let _a = buf_set_u64(b, 1264, idx) in
  let _b = buf_set_u64(b, 1272, dst) in
  let _c = buf_set_u64(b, 1280, 0) in
  let _d = buf_set_u64(b, 1288, 0) in
  iterate(argv_step, maxn, b);

/// Return 1 if path in arena[0..len) ends with ".gs" (zero foreign extensions).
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

/// Check if byte offset off matches "iterate(" (8 bytes).
effect(mmap) fn match_iterate(b: int, off: int, end: int) -> int =
  (off + 8) > end ? 0 :
  (off > 4096 && is_ident(rd_u8(b, off - 1)) == 1) ? 0 :
  (rd_u8(b, off) == 105 && rd_u8(b, off + 1) == 116 &&
   rd_u8(b, off + 2) == 101 && rd_u8(b, off + 3) == 114 &&
   rd_u8(b, off + 4) == 97 && rd_u8(b, off + 5) == 116 &&
   rd_u8(b, off + 6) == 101 && rd_u8(b, off + 7) == 40) ? 1 : 0;

/// Check if byte offset off matches "/tmp" followed by boundary (4+ bytes).
effect(mmap) fn match_tmp(b: int, off: int, end: int) -> int =
  (off + 4) > end ? 0 :
  (rd_u8(b, off) == 47 && rd_u8(b, off + 1) == 116 &&
   rd_u8(b, off + 2) == 109 && rd_u8(b, off + 3) == 112) ?
    ((off + 4) == end ? 1 : is_path_end(rd_u8(b, off + 4))) : 0;

/// Check if byte offset off matches "/var/tmp" (8 bytes).
effect(mmap) fn match_var_tmp(b: int, off: int, end: int) -> int =
  (off + 8) > end ? 0 :
  (rd_u8(b, off) == 47 && rd_u8(b, off + 1) == 118 &&
   rd_u8(b, off + 2) == 97 && rd_u8(b, off + 3) == 114 &&
   rd_u8(b, off + 4) == 47 && rd_u8(b, off + 5) == 116 &&
   rd_u8(b, off + 6) == 109 && rd_u8(b, off + 7) == 112) ? 1 : 0;

/// Check if byte offset off matches "/var/lib/gsd" (12 bytes).
effect(mmap) fn match_var_gsd(b: int, off: int, end: int) -> int =
  (off + 12) > end ? 0 :
  (rd_u8(b, off) == 47 && rd_u8(b, off + 1) == 118 &&
   rd_u8(b, off + 2) == 97 && rd_u8(b, off + 3) == 114 &&
   rd_u8(b, off + 4) == 47 && rd_u8(b, off + 5) == 108 &&
   rd_u8(b, off + 6) == 105 && rd_u8(b, off + 7) == 98 &&
   rd_u8(b, off + 8) == 47 && rd_u8(b, off + 9) == 103 &&
   rd_u8(b, off + 10) == 115 && rd_u8(b, off + 11) == 100) ? 1 : 0;

/// Check if byte offset off matches "/opt/gs-code-live" (17 bytes).
effect(mmap) fn match_opt_live(b: int, off: int, end: int) -> int =
  (off + 17) > end ? 0 :
  (rd_u8(b, off) == 47 && rd_u8(b, off + 1) == 111 &&
   rd_u8(b, off + 2) == 112 && rd_u8(b, off + 3) == 116 &&
   rd_u8(b, off + 4) == 47 && rd_u8(b, off + 5) == 103 &&
   rd_u8(b, off + 6) == 115 && rd_u8(b, off + 7) == 45 &&
   rd_u8(b, off + 8) == 99 && rd_u8(b, off + 9) == 111 &&
   rd_u8(b, off + 10) == 100 && rd_u8(b, off + 11) == 101 &&
   rd_u8(b, off + 12) == 45 && rd_u8(b, off + 13) == 108 &&
   rd_u8(b, off + 14) == 105 && rd_u8(b, off + 15) == 118 &&
   rd_u8(b, off + 16) == 101) ? 1 : 0;

/// Step inside count_paren_args: arena[1104]=pos, [1112]=end, [1120]=depth, [1128]=commas, [1136]=nonws, [1144]=done.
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

/// Scan line bytes [1152..1160) for iterate(>6) and hardcoded host paths.
effect(mmap) fn scan_tok_step(b: int, i: int) -> int =
  let p = buf_u64(b, 1152) + i in
  let le = buf_u64(b, 1160) in
  p >= le ? b :
  (let b1 = match_iterate(b, p, le) == 1 ?
     (let na = count_paren_args(b, p + 8, buf_u64(b, 1024) + 4096) in
      na > 6 ? (let _v = buf_set_u64(b, 1048, buf_u64(b, 1048) + 1) in b) : b) : b in
   (match_var_gsd(b1, p, le) == 1 || match_opt_live(b1, p, le) == 1 ||
    match_var_tmp(b1, p, le) == 1 || match_tmp(b1, p, le) == 1) ?
     (let _bx = buf_set_u64(b1, 1064, buf_u64(b1, 1064) + 1) in b1) : b1);

/// Scan one line starting at arena[1096] up to next newline or EOF.
effect(mmap) fn find_nl_step(b: int, i: int) -> int =
  buf_u64(b, 1184) != 0 ? b :
  (let p = buf_u64(b, 1096) + i in
   p >= buf_u64(b, 1192) ? (let _e = buf_set_u64(b, 1184, p) in b) :
   rd_u8(b, p) == 10 ? (let _e = buf_set_u64(b, 1184, p) in b) : b);

/// Inspect one line for doc comments, top-level fn defs, iterate(>6), and hardcoded host paths.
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
     (let _d = buf_set_u64(b1, 1072, 1) in b1) :
   (ln >= 2 && rd_u8(b1, ls) == 47 && rd_u8(b1, ls + 1) == 47) ? b1 :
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

/// Emit compact canonical summary line and return 0 if clean, 1 otherwise.
effect(mmap, write) fn finish_report(b: int) -> int =
  let fg = buf_u64(b, 1040) in
  let ig = buf_u64(b, 1048) in
  let nd = buf_u64(b, 1056) in
  let bx = buf_u64(b, 1064) in
  let fx = buf_u64(b, 1080) in
  let bad = (fg + ig + nd + bx + fx) > 0 ? 1 : 0 in
  let _c0 = buf_set_u64(b, 1200, 0) in
  let b1 = bad == 0 ? (out_q(b, 5426660865947353411, 8)) : (out_q(out_q(b, 4703551650777678147, 8), 19529, 2)) in
  let b2 = out_dec(out_q(b1, 4410840872387503648, 8), fg) in
  let b3 = out_dec(out_q(out_q(b2, 8387777775933876512, 8), 15670, 2), ig) in
  let b4 = out_dec(out_q(b3, 17279303656893984, 7), nd) in
  let b5 = out_dec(out_q(b4, 17280360554390048, 7), bx) in
  let b6 = out_dec(out_q(out_q(b5, 7955443151205787168, 8), 61, 1), fx) in
  let b7 = out_ch(b6, 10) in
  let _w = sys_write(1, b7 + 3145728, buf_u64(b7, 1200)) in
  bad;

/// Entrypoint: gs_canon_gate_295500 <file.gs>, exit 0=clean / 1=violation.
effect(mmap, openat, read, write, close) fn main() -> int =
  let argc = cli_argc() in
  argc != 2 ? 1 :
  (let b0 = sys_mmap_rw(4194304) in
   let b1 = copy_argv_z(b0, 1, 0, 511) in
   let plen = buf_u64(b1, 1288) in
   is_gs_ext(b1, plen) == 0 ?
     (let _fx = buf_set_u64(b1, 1080, 1) in finish_report(b1)) :
   (let fd = sys_openat(0 - 100, b1, 0, 0) in
    fd < 0 ? 1 :
    (let nread = sys_read(fd, b1 + 4096, 2097152) in
     let _cl = sys_close(fd) in
     nread <= 0 ? 1 :
     (let _nr = buf_set_u64(b1, 1024, nread) in
      let _ps = buf_set_u64(b1, 1096, 4096) in
      let _fe = buf_set_u64(b1, 1192, 4096 + nread) in
      let b2 = iterate(process_line_step, 40000, b1) in
      finish_report(b2)))));
