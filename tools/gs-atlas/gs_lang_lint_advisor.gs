/// Return unsigned byte at arena[off].
effect(mmap) fn rd_u8(b: int, off: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) << 3 in
  (buf_u64(b, a) >> sh) & 255;

/// OR byte val into zeroed arena[off].
effect(mmap) fn wr_u8_z(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) << 3 in
  let _w = buf_set_u64(b, a, buf_u64(b, a) | ((val & 255) << sh)) in
  b;

/// Append one byte ch to stdout buffer at arena[2097152 + cur], cursor at 1200.
effect(mmap) fn out_ch(b: int, ch: int) -> int =
  let cur = buf_u64(b, 1200) in
  let _w = wr_u8_z(b, 2097152 + cur, ch) in
  let _n = buf_set_u64(b, 1200, cur + 1) in
  b;

/// Append byte i of packed qword at arena[1208].
effect(mmap) fn out_q_step(b: int, i: int) -> int =
  out_ch(b, (buf_u64(b, 1208) >> (i << 3)) & 255);

/// Append n bytes of packed little-endian qword qval to stdout buffer.
effect(mmap) fn out_q(b: int, qval: int, n: int) -> int =
  let _q = buf_set_u64(b, 1208, qval) in
  iterate(out_q_step, n, b);

/// Push decimal digit onto scratch stack at arena[1224..1383].
effect(mmap) fn dec_push(b: int, _i: int) -> int =
  let v = buf_u64(b, 1384) in
  v == 0 ? b :
  (let sp = buf_u64(b, 1392) in
   let _w = buf_set_u64(b, 1224 + (sp << 3), (v % 10) + 48) in
   let _s = buf_set_u64(b, 1392, sp + 1) in
   let _v = buf_set_u64(b, 1384, v / 10) in
   b);

/// Pop decimal digit from scratch stack into stdout buffer.
effect(mmap) fn dec_pop(b: int, _i: int) -> int =
  let sp = buf_u64(b, 1392) in
  let _s = buf_set_u64(b, 1392, sp - 1) in
  out_ch(b, buf_u64(b, 1224 + ((sp - 1) << 3)));

/// Emit non-negative integer val as ASCII base-10.
effect(mmap) fn out_dec(b: int, val: int) -> int =
  val == 0 ? out_ch(b, 48) :
  (let _v = buf_set_u64(b, 1384, val) in
   let _s = buf_set_u64(b, 1392, 0) in
   let b1 = iterate(dec_push, 20, b) in
   iterate(dec_pop, buf_u64(b1, 1392), b1));

/// Copy byte i of cli_argv(arena[1400]) to arena[arena[1408] + i].
effect(mmap) fn argv_step(b: int, i: int) -> int =
  buf_u64(b, 1416) == 1 ? b :
  (let ch = cli_argv_byte(buf_u64(b, 1400), i) in
   ch <= 0 ? (let _d = buf_set_u64(b, 1416, 1) in b) :
   (let _w = wr_u8_z(b, buf_u64(b, 1408) + i, ch) in
    let _l = buf_set_u64(b, 1424, i + 1) in
    b));

/// Copy NUL-terminated cli_argv(idx) into arena[dst..dst+maxn].
effect(mmap) fn copy_argv_z(b: int, idx: int, dst: int, maxn: int) -> int =
  let _a = buf_set_u64(b, 1400, idx) in
  let _b = buf_set_u64(b, 1408, dst) in
  let _c = buf_set_u64(b, 1416, 0) in
  let _d = buf_set_u64(b, 1424, 0) in
  iterate(argv_step, maxn, b);

/// Emit one diagnostic line with code prefix and 1-based line number.
effect(mmap) fn emit_diag_head(b: int, line: int) -> int =
  out_q(b, 138634414404, 5);

/// Emit DIAG MAIN_NO_EFFECT line.
effect(mmap) fn emit_main_no_eff(b: int, line: int) -> int =
  let b1 = out_q(out_q(out_q(out_q(b, 5278585039284685124, 8), 5063811106679447374, 8), 7308895158388671301, 8), 61, 1) in
  let b2 = out_dec(b1, line) in
  out_q(out_q(out_q(out_q(b2, 7233130046811629600, 8), 8386658421572984676, 8), 8386112003083493727, 8), 175009641, 4);

/// Emit DIAG FN_GT6 line.
effect(mmap) fn emit_fn_gt6(b: int, line: int) -> int =
  let b1 = out_q(out_q(out_q(b, 6867503586234943812, 8), 7308895158386709575, 8), 61, 1) in
  let b2 = out_dec(b1, line) in
  out_q(out_q(out_q(out_q(b2, 7021179389348505632, 8), 7881706585697774435, 8), 7016449290325811059, 8), 44584297842, 5);

/// Emit DIAG ITER_GT6 line.
effect(mmap) fn emit_iter_gt6(b: int, line: int) -> int =
  let b1 = out_q(out_q(out_q(b, 4995698289643964740, 8), 7596482089181470546, 8), 4023662, 3) in
  let b2 = out_dec(b1, line) in
  out_q(out_q(out_q(out_q(b2, 7021179389348505632, 8), 7020660411051504499, 8), 7236828713800986719, 8), 2942767532565343, 7);

/// Emit DIAG DOC_MISSING line.
effect(mmap) fn emit_doc_missing(b: int, line: int) -> int =
  let b1 = out_q(out_q(out_q(b, 4850170229126416708, 8), 5138124847104740703, 8), 67505853393952, 6) in
  let b2 = out_dec(b1, line) in
  out_q(out_q(out_q(out_q(b2, 7233130046811629600, 8), 7308339893509578596, 8), 7232614371345331039, 8), 680815, 3);

/// Emit DIAG DOC_SPLIT line.
effect(mmap) fn emit_doc_split(b: int, line: int) -> int =
  let b1 = out_q(out_q(out_q(b, 4850170229126416708, 8), 7791320029140636511, 8), 1030057577, 4) in
  let b2 = out_dec(b1, line) in
  out_q(out_q(out_q(out_q(b2, 8029141280949364768, 8), 7088493668580943222, 8), 7378408453832664677, 8), 44902344038, 5);

/// Emit DIAG SILENT_ERR line.
effect(mmap) fn emit_silent_err(b: int, line: int) -> int =
  let b1 = out_q(out_q(out_q(b, 5497016218281920836, 8), 2329014415209549381, 8), 263694739820, 5) in
  let b2 = out_dec(b1, line) in
  out_q(out_q(out_q(out_q(b2, 7882774293059823648, 8), 6874570461487789161, 8), 8241417385280955746, 8), 11469482980453, 6);

/// Return 1 if arena[p..] starts with triple-slash doc comment.
effect(mmap) fn m_doc(b: int, p: int) -> int =
  (p + 3 <= buf_u64(b, 1480) && rd_u8(b, p + 0) == 47 && rd_u8(b, p + 1) == 47 && rd_u8(b, p + 2) == 47) ? 1 : 0;

/// Return 1 if arena[p..] starts with effect(.
effect(mmap) fn m_eff(b: int, p: int) -> int =
  (p + 7 <= buf_u64(b, 1480) && rd_u8(b, p + 0) == 101 && rd_u8(b, p + 1) == 102 && rd_u8(b, p + 2) == 102 && rd_u8(b, p + 3) == 101 && rd_u8(b, p + 4) == 99 && rd_u8(b, p + 5) == 116 && rd_u8(b, p + 6) == 40) ? 1 : 0;

/// Return 1 if arena[p..] starts with fn .
effect(mmap) fn m_fn(b: int, p: int) -> int =
  (p + 3 <= buf_u64(b, 1480) && rd_u8(b, p + 0) == 102 && rd_u8(b, p + 1) == 110 && rd_u8(b, p + 2) == 32) ? 1 : 0;

/// Return 1 if arena[p..] starts with pub fn .
effect(mmap) fn m_pub_fn(b: int, p: int) -> int =
  (p + 7 <= buf_u64(b, 1480) && rd_u8(b, p + 0) == 112 && rd_u8(b, p + 1) == 117 && rd_u8(b, p + 2) == 98 && rd_u8(b, p + 3) == 32 && rd_u8(b, p + 4) == 102 && rd_u8(b, p + 5) == 110 && rd_u8(b, p + 6) == 32) ? 1 : 0;

/// Return 1 if arena[p..] starts with fn main().
effect(mmap) fn m_main(b: int, p: int) -> int =
  (p + 9 <= buf_u64(b, 1480) && rd_u8(b, p + 0) == 102 && rd_u8(b, p + 1) == 110 && rd_u8(b, p + 2) == 32 && rd_u8(b, p + 3) == 109 && rd_u8(b, p + 4) == 97 && rd_u8(b, p + 5) == 105 && rd_u8(b, p + 6) == 110 && rd_u8(b, p + 7) == 40 && rd_u8(b, p + 8) == 41) ? 1 : 0;

/// Return 1 if arena[p..] starts with iterate(.
effect(mmap) fn m_iter(b: int, p: int) -> int =
  (p + 8 <= buf_u64(b, 1480) && rd_u8(b, p + 0) == 105 && rd_u8(b, p + 1) == 116 && rd_u8(b, p + 2) == 101 && rd_u8(b, p + 3) == 114 && rd_u8(b, p + 4) == 97 && rd_u8(b, p + 5) == 116 && rd_u8(b, p + 6) == 101 && rd_u8(b, p + 7) == 40) ? 1 : 0;

/// Return 1 if arena[p..] starts with return 1.
effect(mmap) fn m_ret1(b: int, p: int) -> int =
  (p + 8 <= buf_u64(b, 1480) && rd_u8(b, p + 0) == 114 && rd_u8(b, p + 1) == 101 && rd_u8(b, p + 2) == 116 && rd_u8(b, p + 3) == 117 && rd_u8(b, p + 4) == 114 && rd_u8(b, p + 5) == 110 && rd_u8(b, p + 6) == 32 && rd_u8(b, p + 7) == 49) ? 1 : 0;

/// Return 1 if arena[p..] starts with return 2.
effect(mmap) fn m_ret2(b: int, p: int) -> int =
  (p + 8 <= buf_u64(b, 1480) && rd_u8(b, p + 0) == 114 && rd_u8(b, p + 1) == 101 && rd_u8(b, p + 2) == 116 && rd_u8(b, p + 3) == 117 && rd_u8(b, p + 4) == 114 && rd_u8(b, p + 5) == 110 && rd_u8(b, p + 6) == 32 && rd_u8(b, p + 7) == 50) ? 1 : 0;

/// Return 1 if arena[p..] starts with sys_write(.
effect(mmap) fn m_sysw(b: int, p: int) -> int =
  (p + 10 <= buf_u64(b, 1480) && rd_u8(b, p + 0) == 115 && rd_u8(b, p + 1) == 121 && rd_u8(b, p + 2) == 115 && rd_u8(b, p + 3) == 95 && rd_u8(b, p + 4) == 119 && rd_u8(b, p + 5) == 114 && rd_u8(b, p + 6) == 105 && rd_u8(b, p + 7) == 116 && rd_u8(b, p + 8) == 101 && rd_u8(b, p + 9) == 40) ? 1 : 0;


/// Check 4 bytes from p for newline using single-pass early stop.
effect(mmap) fn find_nl_4(b: int, p: int, fend: int) -> int =
  (p >= fend || rd_u8(b, p) == 10) ? p :
  (p + 1 >= fend || rd_u8(b, p + 1) == 10) ? (p + 1) :
  (p + 2 >= fend || rd_u8(b, p + 2) == 10) ? (p + 2) :
  (p + 3 >= fend || rd_u8(b, p + 3) == 10) ? (p + 3) : (p + 4);

/// Advance line end cursor at slot 1612 by up to 4 bytes per step until newline or EOF.
effect(mmap) fn find_nl_step(b: int, _i: int) -> int =
  let p = buf_u64(b, 1612) in
  let fend = buf_u64(b, 1480) in
  (p >= fend || rd_u8(b, p) == 10) ? b :
  (let _n = buf_set_u64(b, 1612, find_nl_4(b, p, fend)) in b);

/// Advance first-non-space cursor at slot 1620 over spaces and tabs.
effect(mmap) fn skip_ws_step(b: int, _i: int) -> int =
  let p = buf_u64(b, 1620) in
  let le = buf_u64(b, 1612) in
  let ch = p < le ? rd_u8(b, p) : 0 in
  (p >= le || (ch != 32 && ch != 9 && ch != 13)) ? b :
  (let _n = buf_set_u64(b, 1620, p + 1) in b);

/// Count comma-separated args inside parens starting at slot 1636.
effect(mmap) fn count_args_step(b: int, i: int) -> int =
  buf_u64(b, 1644) == 1 ? b :
  (let p = buf_u64(b, 1628) + i in
   let le = buf_u64(b, 1612) in
   p >= le ? (let _d = buf_set_u64(b, 1644, 1) in b) :
   (let ch = rd_u8(b, p) in
    let dep = buf_u64(b, 1636) in
    ch == 40 ? (let _x = buf_set_u64(b, 1636, dep + 1) in b) :
    ch == 41 ? (dep <= 1 ? (let _d = buf_set_u64(b, 1644, 1) in b) : (let _x = buf_set_u64(b, 1636, dep - 1) in b)) :
    (ch == 44 && dep == 1) ? (let _c = buf_set_u64(b, 1652, buf_u64(b, 1652) + 1) in b) :
    (ch != 32 && ch != 9 && dep == 1) ? (let _nz = buf_set_u64(b, 1660, 1) in b) : b));

/// Count args of paren list starting at '(' at arena[p]; returns arg count.
effect(mmap) fn count_paren_args(b: int, p: int) -> int =
  let _s = buf_set_u64(b, 1628, p) in
  let _d = buf_set_u64(b, 1636, 0) in
  let _x = buf_set_u64(b, 1644, 0) in
  let _c = buf_set_u64(b, 1652, 0) in
  let _z = buf_set_u64(b, 1660, 0) in
  let b1 = iterate(count_args_step, 128, b) in
  buf_u64(b1, 1660) == 0 ? 0 : (buf_u64(b1, 1652) + 1);

/// Find '(' starting from slot 1628 within current line.
effect(mmap) fn find_lp_step(b: int, _i: int) -> int =
  let p = buf_u64(b, 1628) in
  let le = buf_u64(b, 1612) in
  (p >= le || rd_u8(b, p) == 40) ? b :
  (let _n = buf_set_u64(b, 1628, p + 1) in b);

/// Advance cursor 1668 across current line with first-char fast filter.
effect(mmap) fn scan_inline_step(b: int, _i: int) -> int =
  let p = buf_u64(b, 1668) in
  let le = buf_u64(b, 1612) in
  p >= le ? b :
  (let ch = rd_u8(b, p) in
   let b1 = (ch == 115 && m_sysw(b, p) == 1) ? (let _sw = buf_set_u64(b, 1540, 1) in b) : b in
   let b2 = (ch == 105 && m_iter(b1, p) == 1) ?
     (let nargs = count_paren_args(b1, p + 7) in
      nargs > 6 ?
        (let _k = buf_set_u64(b1, 1564, buf_u64(b1, 1564) + 1) in
         let _t = buf_set_u64(b1, 1596, buf_u64(b1, 1596) + 1) in
         emit_iter_gt6(b1, buf_u64(b1, 1508))) : b1) : b1 in
   let b3 = (ch == 114 && (m_ret1(b2, p) == 1 || m_ret2(b2, p) == 1)) ?
     (let _se = buf_set_u64(b2, 1676, 1) in
      let _sl = buf_set_u64(b2, 1684, buf_u64(b2, 1508)) in b2) : b2 in
   let _n = buf_set_u64(b3, 1668, p + 1) in
   b3);

/// Increment finding counter at slot off and total findings at 1596.
effect(mmap) fn bump_finding(b: int, off: int) -> int =
  let _k = buf_set_u64(b, off, buf_u64(b, off) + 1) in
  let _t = buf_set_u64(b, 1596, buf_u64(b, 1596) + 1) in
  b;

/// Check if fn keyword appears on the same line starting at p after effect(...).
effect(mmap) fn find_fn_after_eff(b: int, p: int) -> int =
  let _s = buf_set_u64(b, 1628, p) in
  let _d = buf_set_u64(b, 1636, 0) in
  let b1 = iterate(skip_to_rparen_step, 64, b) in
  let q = buf_u64(b1, 1628) in
  let _ws = buf_set_u64(b1, 1620, q) in
  let b2 = iterate(skip_ws_step, 64, b1) in
  buf_u64(b2, 1620);

/// Advance slot 1628 past matching ')' of effect(...).
effect(mmap) fn skip_to_rparen_step(b: int, _i: int) -> int =
  let p = buf_u64(b, 1628) in
  let le = buf_u64(b, 1612) in
  let d = buf_u64(b, 1636) in
  (p >= le || d == 2) ? b :
  (let ch = rd_u8(b, p) in
   let _nd = (d == 1 && ch == 41) ? buf_set_u64(b, 1636, 2) : (ch == 40 ? buf_set_u64(b, 1636, 1) : 0) in
   let _n = buf_set_u64(b, 1628, p + 1) in
   b);

/// Inspect one line for effect/fn/doc/main/iterate/return defects.
effect(mmap) fn process_line(b: int, fns: int, le: int, line: int) -> int =
  let is_doc = m_doc(b, fns) in
  let is_eff = m_eff(b, fns) in
  let is_fn_bare = (m_fn(b, fns) == 1 || m_pub_fn(b, fns) == 1) ? 1 : 0 in
  let eff_fn_pos = is_eff == 1 ? find_fn_after_eff(b, fns) : fns in
  let is_eff_fn = (is_eff == 1 && (m_fn(b, eff_fn_pos) == 1 || m_pub_fn(b, eff_fn_pos) == 1)) ? 1 : 0 in
  let fn_pos = is_eff_fn == 1 ? eff_fn_pos : fns in
  let is_any_fn = (is_fn_bare == 1 || is_eff_fn == 1) ? 1 : 0 in
  let b1 = (is_fn_bare == 1 && m_main(b, fns) == 1 && buf_u64(b, 1524) == 0) ?
    emit_main_no_eff(bump_finding(b, 1548), line) : b in
  let b2 = is_any_fn == 1 ?
    (let _lp0 = buf_set_u64(b1, 1628, fn_pos) in
     let bx = iterate(find_lp_step, 64, b1) in
     let nargs = count_paren_args(bx, buf_u64(bx, 1628)) in
     nargs > 6 ? emit_fn_gt6(bump_finding(bx, 1556), line) : bx) : b1 in
  let b3 = is_any_fn == 1 ?
    ((is_fn_bare == 1 && buf_u64(b2, 1516) == 1 && buf_u64(b2, 1524) == 1) ?
       emit_doc_split(bump_finding(b2, 1580), line) :
     (buf_u64(b2, 1516) == 0 && (buf_u64(b2, 1524) == 0 || buf_u64(b2, 1532) == 0)) ?
       emit_doc_missing(bump_finding(b2, 1572), line) : b2) : b2 in
  let _il = buf_set_u64(b3, 1668, fns) in
  let b4 = is_doc == 1 ? b3 : iterate(scan_inline_step, le - fns, b3) in
  let prev_doc = buf_u64(b4, 1516) in
  let _p2 = buf_set_u64(b4, 1532, prev_doc) in
  let _pd = buf_set_u64(b4, 1516, is_doc) in
  let _pe = buf_set_u64(b4, 1524, (is_eff == 1 && is_eff_fn == 0) ? 1 : (is_doc == 1 ? buf_u64(b4, 1524) : 0)) in
  b4;

/// Advance line-by-line scan over arena[1472..1480).
effect(mmap) fn scan_line_step(b: int, _i: int) -> int =
  let pos = buf_u64(b, 1500) in
  let fend = buf_u64(b, 1480) in
  pos >= fend ? b :
  (let _ls = buf_set_u64(b, 1604, pos) in
   let _le0 = buf_set_u64(b, 1612, pos) in
   let b1 = iterate(find_nl_step, 128, b) in
   let le = buf_u64(b1, 1612) in
   let _ws0 = buf_set_u64(b1, 1620, pos) in
   let b2 = iterate(skip_ws_step, 64, b1) in
   let fns = buf_u64(b2, 1620) in
   let line = buf_u64(b2, 1508) in
   let b3 = fns < le ? process_line(b2, fns, le, line) : b2 in
   let _np = buf_set_u64(b3, 1500, le < fend ? le + 1 : fend) in
   let _nl = buf_set_u64(b3, 1508, line + 1) in
   b3);

/// Emit summary line and return 0 if findings==0 else 1.
effect(mmap, write) fn finish_lint(b: int) -> int =
  let b0 = (buf_u64(b, 1676) == 1 && buf_u64(b, 1540) == 0) ?
    emit_silent_err(bump_finding(b, 1588), buf_u64(b, 1684)) : b in
  let tot = buf_u64(b0, 1596) in
  let b1 = tot == 0 ?
    out_q(out_q(out_q(b0, 2327040903321897292, 8), 8315736635898489190, 8), 667709, 3) :
    (let ba = out_q(out_q(out_q(b0, 5278577613505186124, 8), 7956000642104172620, 8), 4027239, 3) in
     let bb = out_dec(ba, tot) in
     let bc = out_q(out_q(bb, 8029460113467206944, 8), 263710991711, 5) in
     let bd = out_dec(bc, buf_u64(b0, 1548)) in
     let be = out_q(bd, 4410840872387503648, 8) in
     let bf = out_dec(be, buf_u64(b0, 1556)) in
     let bg = out_q(out_q(bf, 8387777775933876512, 8), 15670, 2) in
     let bh = out_dec(bg, buf_u64(b0, 1564)) in
     let bi = out_q(out_q(bh, 8316298443373896736, 8), 263728294259, 5) in
     let bj = out_dec(bi, buf_u64(b0, 1572)) in
     let bk = out_q(out_q(bj, 7813872207015142432, 8), 4027497, 3) in
     let bl = out_dec(bk, buf_u64(b0, 1580)) in
     let bm = out_q(out_q(bl, 6878243912791192352, 8), 1030910565, 4) in
     let bn = out_dec(bm, buf_u64(b0, 1588)) in
     out_ch(bn, 10)) in
  let _w = sys_write(1, b1 + 2097152, buf_u64(b1, 1200)) in
  tot == 0 ? 0 : 1;

/// Entrypoint: gs_lang_lint_advisor <file.gs>.
effect(mmap, openat, read, write, close) fn main() -> int =
  cli_argc() != 2 ? 2 :
  (let b0 = sys_mmap_rw(4194304) in
   let b1 = copy_argv_z(b0, 1, 0, 511) in
   let fd = sys_openat(0 - 100, b1, 131072, 0) in
   fd < 0 ? 2 :
   (let nread = sys_read(fd, b1 + 4096, 1048576) in
    let _cl = sys_close(fd) in
    nread <= 0 ? 2 :
    (let _fs = buf_set_u64(b1, 1472, 4096) in
     let _fe = buf_set_u64(b1, 1480, 4096 + nread) in
     let _p0 = buf_set_u64(b1, 1500, 4096) in
     let _l0 = buf_set_u64(b1, 1508, 1) in
     let b2 = iterate(scan_line_step, 8192, b1) in
     finish_lint(b2))));
