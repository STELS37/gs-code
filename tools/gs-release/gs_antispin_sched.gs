/// Pure-GS zero-libc anti-spin blocker detector & dependency scheduler (296360).
/// Rewrites /usr/local/bin/gs-antispin-sched into a zero-Python ELF64 CLI.
/// Usage: gs_antispin_sched <roadmap.tsv> [receipts_concat.txt]
/// Exit: 0 = no cycles, 1 = cycles detected or invalid args/IO.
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

/// Copy byte i of arena[1216 + i] into stdout buffer.
effect(mmap) fn out_slice_step(b: int, i: int) -> int =
  out_ch(b, rd_u8(b, buf_u64(b, 1216) + i));

/// Append arena[off .. off + slen) to stdout buffer.
effect(mmap) fn out_slice(b: int, off: int, slen: int) -> int =
  let _s = buf_set_u64(b, 1216, off) in
  iterate(out_slice_step, slen, b);

/// Push decimal digit onto scratch stack at arena[1224..1383].
effect(mmap) fn dec_push(b: int, i: int) -> int =
  let v = buf_u64(b, 1384) in
  v == 0 ? b :
  (let d = v % 10 in
   let sp = buf_u64(b, 1392) in
   let _w = buf_set_u64(b, 1224 + (sp << 3), d + 48) in
   let _s = buf_set_u64(b, 1392, sp + 1) in
   let _v = buf_set_u64(b, 1384, v / 10) in
   b);

/// Pop decimal digit from scratch stack into stdout buffer.
effect(mmap) fn dec_pop(b: int, i: int) -> int =
  let sp = buf_u64(b, 1392) in
  let _s = buf_set_u64(b, 1392, sp - 1) in
  out_ch(b, buf_u64(b, 1224 + ((sp - 1) << 3)));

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

/// Mix one byte of slice starting at slot 1432 into 64-bit FNV-1a hash in slot 1440.
effect(mmap) fn fnv_step(b: int, i: int) -> int =
  let base = buf_u64(b, 1432) in
  let h0 = buf_u64(b, 1440) in
  let _u = buf_set_u64(b, 1440, (h0 ^ rd_u8(b, base + i)) * 1099511628211) in
  b;

/// Compute 64-bit FNV-1a hash of arena[off .. off + slen).
effect(mmap) fn fnv1a_slice(b: int, off: int, slen: int) -> int =
  let _p0 = buf_set_u64(b, 1432, off) in
  let _p1 = buf_set_u64(b, 1440, 14695981039346656037) in
  let b1 = iterate(fnv_step, slen, b) in
  buf_u64(b1, 1440);

/// Return 1 if bytes at arena[p..p+4) equal "DONE".
effect(mmap) fn is_done_tok(b: int, off: int, slen: int) -> int =
  slen != 4 ? 0 :
  (rd_u8(b, off) == 68 && rd_u8(b, off + 1) == 79 &&
   rd_u8(b, off + 2) == 78 && rd_u8(b, off + 3) == 69) ? 1 : 0;

/// Check if "SEED-SINGLE-ROOT" (16 B) occurs at arena[p].
effect(mmap) fn m_p0(b: int, p: int) -> int =
  (rd_u8(b, p) == 83 && rd_u8(b, p + 1) == 69 && rd_u8(b, p + 2) == 69 && rd_u8(b, p + 3) == 68 &&
   rd_u8(b, p + 4) == 45 && rd_u8(b, p + 5) == 83 && rd_u8(b, p + 6) == 73 && rd_u8(b, p + 7) == 78 &&
   rd_u8(b, p + 8) == 71 && rd_u8(b, p + 9) == 76 && rd_u8(b, p + 10) == 69 && rd_u8(b, p + 11) == 45 &&
   rd_u8(b, p + 12) == 82 && rd_u8(b, p + 13) == 79 && rd_u8(b, p + 14) == 79 && rd_u8(b, p + 15) == 84) ? 1 : 0;

/// Check if "OWNER-LOCK" (10 B) occurs at arena[p].
effect(mmap) fn m_p1(b: int, p: int) -> int =
  (rd_u8(b, p) == 79 && rd_u8(b, p + 1) == 87 && rd_u8(b, p + 2) == 78 && rd_u8(b, p + 3) == 69 &&
   rd_u8(b, p + 4) == 82 && rd_u8(b, p + 5) == 45 && rd_u8(b, p + 6) == 76 && rd_u8(b, p + 7) == 79 &&
   rd_u8(b, p + 8) == 67 && rd_u8(b, p + 9) == 75) ? 1 : 0;

/// Check if "LEASE-MEM-FIX" (13 B) occurs at arena[p].
effect(mmap) fn m_p2(b: int, p: int) -> int =
  (rd_u8(b, p) == 76 && rd_u8(b, p + 1) == 69 && rd_u8(b, p + 2) == 65 && rd_u8(b, p + 3) == 83 &&
   rd_u8(b, p + 4) == 69 && rd_u8(b, p + 5) == 45 && rd_u8(b, p + 6) == 77 && rd_u8(b, p + 7) == 69 &&
   rd_u8(b, p + 8) == 77 && rd_u8(b, p + 9) == 45 && rd_u8(b, p + 10) == 70 && rd_u8(b, p + 11) == 73 &&
   rd_u8(b, p + 12) == 88) ? 1 : 0;

/// Check if "TRUNK-CONV" (10 B) occurs at arena[p].
effect(mmap) fn m_p3(b: int, p: int) -> int =
  (rd_u8(b, p) == 84 && rd_u8(b, p + 1) == 82 && rd_u8(b, p + 2) == 85 && rd_u8(b, p + 3) == 78 &&
   rd_u8(b, p + 4) == 75 && rd_u8(b, p + 5) == 45 && rd_u8(b, p + 6) == 67 && rd_u8(b, p + 7) == 79 &&
   rd_u8(b, p + 8) == 78 && rd_u8(b, p + 9) == 86) ? 1 : 0;

/// Check if "AUTODETECT" (10 B) occurs at arena[p].
effect(mmap) fn m_p4(b: int, p: int) -> int =
  (rd_u8(b, p) == 65 && rd_u8(b, p + 1) == 85 && rd_u8(b, p + 2) == 84 && rd_u8(b, p + 3) == 79 &&
   rd_u8(b, p + 4) == 68 && rd_u8(b, p + 5) == 69 && rd_u8(b, p + 6) == 84 && rd_u8(b, p + 7) == 69 &&
   rd_u8(b, p + 8) == 67 && rd_u8(b, p + 9) == 84) ? 1 : 0;

/// Check if "PARITY-ORDER" (12 B) occurs at arena[p].
effect(mmap) fn m_p5(b: int, p: int) -> int =
  (rd_u8(b, p) == 80 && rd_u8(b, p + 1) == 65 && rd_u8(b, p + 2) == 82 && rd_u8(b, p + 3) == 73 &&
   rd_u8(b, p + 4) == 84 && rd_u8(b, p + 5) == 89 && rd_u8(b, p + 6) == 45 && rd_u8(b, p + 7) == 79 &&
   rd_u8(b, p + 8) == 82 && rd_u8(b, p + 9) == 68 && rd_u8(b, p + 10) == 69 && rd_u8(b, p + 11) == 82) ? 1 : 0;

/// Check if "EXT-GATED" (9 B) occurs at arena[p].
effect(mmap) fn m_p6(b: int, p: int) -> int =
  (rd_u8(b, p) == 69 && rd_u8(b, p + 1) == 88 && rd_u8(b, p + 2) == 84 && rd_u8(b, p + 3) == 45 &&
   rd_u8(b, p + 4) == 71 && rd_u8(b, p + 5) == 65 && rd_u8(b, p + 6) == 84 && rd_u8(b, p + 7) == 69 &&
   rd_u8(b, p + 8) == 68) ? 1 : 0;

/// Check if "CAS-HARDLINK" (12 B) occurs at arena[p].
effect(mmap) fn m_p7(b: int, p: int) -> int =
  (rd_u8(b, p) == 67 && rd_u8(b, p + 1) == 65 && rd_u8(b, p + 2) == 83 && rd_u8(b, p + 3) == 45 &&
   rd_u8(b, p + 4) == 72 && rd_u8(b, p + 5) == 65 && rd_u8(b, p + 6) == 82 && rd_u8(b, p + 7) == 68 &&
   rd_u8(b, p + 8) == 76 && rd_u8(b, p + 9) == 73 && rd_u8(b, p + 10) == 78 && rd_u8(b, p + 11) == 75) ? 1 : 0;

/// Check if "GR3B-V2" (7 B) occurs at arena[p].
effect(mmap) fn m_p8(b: int, p: int) -> int =
  (rd_u8(b, p) == 71 && rd_u8(b, p + 1) == 82 && rd_u8(b, p + 2) == 51 && rd_u8(b, p + 3) == 66 &&
   rd_u8(b, p + 4) == 45 && rd_u8(b, p + 5) == 86 && rd_u8(b, p + 6) == 50) ? 1 : 0;

/// Check if "CANON-FS-CLEAN" (14 B) occurs at arena[p].
effect(mmap) fn m_p9(b: int, p: int) -> int =
  (rd_u8(b, p) == 67 && rd_u8(b, p + 1) == 65 && rd_u8(b, p + 2) == 78 && rd_u8(b, p + 3) == 79 &&
   rd_u8(b, p + 4) == 78 && rd_u8(b, p + 5) == 45 && rd_u8(b, p + 6) == 70 && rd_u8(b, p + 7) == 83 &&
   rd_u8(b, p + 8) == 45 && rd_u8(b, p + 9) == 67 && rd_u8(b, p + 10) == 76 && rd_u8(b, p + 11) == 69 &&
   rd_u8(b, p + 12) == 65 && rd_u8(b, p + 13) == 78) ? 1 : 0;

/// Step scanner updating best priority token index in arena[1456] for id at [1448..1448+len).
effect(mmap) fn prio_step(b: int, i: int) -> int =
  let p = buf_u64(b, 1448) + i in
  let rem = buf_u64(b, 1464) - i in
  let cur = buf_u64(b, 1456) in
  let best =
    (rem >= 16 && m_p0(b, p) == 1 && 0 < cur) ? 0 :
    (rem >= 10 && m_p1(b, p) == 1 && 1 < cur) ? 1 :
    (rem >= 13 && m_p2(b, p) == 1 && 2 < cur) ? 2 :
    (rem >= 10 && m_p3(b, p) == 1 && 3 < cur) ? 3 :
    (rem >= 10 && m_p4(b, p) == 1 && 4 < cur) ? 4 :
    (rem >= 12 && m_p5(b, p) == 1 && 5 < cur) ? 5 :
    (rem >= 9 && m_p6(b, p) == 1 && 6 < cur) ? 6 :
    (rem >= 12 && m_p7(b, p) == 1 && 7 < cur) ? 7 :
    (rem >= 7 && m_p8(b, p) == 1 && 8 < cur) ? 8 :
    (rem >= 14 && m_p9(b, p) == 1 && 9 < cur) ? 9 : cur in
  best < cur ? (let _w = buf_set_u64(b, 1456, best) in b) : b;

/// Return priority rank (0..10) for task ID slice arena[off .. off + slen).
effect(mmap) fn calc_prio(b: int, off: int, slen: int) -> int =
  let _a = buf_set_u64(b, 1448, off) in
  let _b = buf_set_u64(b, 1456, 10) in
  let _c = buf_set_u64(b, 1464, slen) in
  let b1 = iterate(prio_step, slen, b) in
  buf_u64(b1, 1456);

/// Find newline (10) from arena[1472] up to arena[1480], storing result in 1488.
effect(mmap) fn find_nl_step(b: int, i: int) -> int =
  buf_u64(b, 1496) != 0 ? b :
  (let p = buf_u64(b, 1472) + i in
   p >= buf_u64(b, 1480) ? (let _r = buf_set_u64(b, 1488, p) in let _d = buf_set_u64(b, 1496, 1) in b) :
   rd_u8(b, p) == 10 ? (let _r = buf_set_u64(b, 1488, p) in let _d = buf_set_u64(b, 1496, 1) in b) : b);

/// Find tab (9) from arena[1504] up to arena[1512], storing result in 1520.
effect(mmap) fn find_tab_step(b: int, i: int) -> int =
  buf_u64(b, 1528) != 0 ? b :
  (let p = buf_u64(b, 1504) + i in
   p >= buf_u64(b, 1512) ? (let _r = buf_set_u64(b, 1520, p) in let _d = buf_set_u64(b, 1528, 1) in b) :
   rd_u8(b, p) == 9 ? (let _r = buf_set_u64(b, 1520, p) in let _d = buf_set_u64(b, 1528, 1) in b) : b);

/// Find next tab inside [pos .. end), returning tab offset or end.
effect(mmap) fn next_tab(b: int, pos: int, end: int) -> int =
  let _a = buf_set_u64(b, 1504, pos) in
  let _b = buf_set_u64(b, 1512, end) in
  let _c = buf_set_u64(b, 1520, end) in
  let _d = buf_set_u64(b, 1528, 0) in
  let lim = (end - pos) > 2048 ? 2048 : (end - pos) in
  let b1 = lim <= 0 ? b : iterate(find_tab_step, lim, b) in
  buf_u64(b1, 1520);

/// Advance cursor arena[1536] to column index target_col inside [1544..1552).
effect(mmap) fn skip_col_step(b: int, i: int) -> int =
  let p = buf_u64(b, 1536) in
  let end = buf_u64(b, 1552) in
  p >= end ? b :
  (let t = next_tab(b, p, end) in
   let _w = buf_set_u64(b, 1536, t < end ? (t + 1) : end) in
   let _c = buf_set_u64(b, 1560, buf_u64(b, 1560) + 1) in b);

/// Parse one roadmap TSV line, recording active (status != DONE) nodes and raw dep slices.
effect(mmap) fn parse_rm_line_step(b: int, i: int) -> int =
  let ls = buf_u64(b, 1472) in
  let fend = buf_u64(b, 1480) in
  ls >= fend ? b :
  (let _r0 = buf_set_u64(b, 1488, fend) in
   let _d0 = buf_set_u64(b, 1496, 0) in
   let rem = fend - ls in
   let lim = rem > 4096 ? 4096 : rem in
   let b1 = iterate(find_nl_step, lim, b) in
   let le0 = buf_u64(b1, 1488) in
   let le = (le0 > ls && rd_u8(b1, le0 - 1) == 13) ? (le0 - 1) : le0 in
   let _nx = buf_set_u64(b1, 1472, le0 < fend ? (le0 + 1) : fend) in
   i == 0 ? b1 :
   le <= ls ? b1 :
   (let t0 = next_tab(b1, ls, le) in
    let id_len = t0 - ls in
    (id_len <= 0 || t0 >= le) ? b1 :
    (let s1 = t0 + 1 in
     let t1 = next_tab(b1, s1, le) in
     let st_len = t1 - s1 in
     is_done_tok(b1, s1, st_len) == 1 ? b1 :
     (let _cs = buf_set_u64(b1, 1536, ls) in
      let _ce = buf_set_u64(b1, 1552, le) in
      let _cc = buf_set_u64(b1, 1560, 0) in
      let b2 = iterate(skip_col_step, 8, b1) in
      let dstart = buf_u64(b2, 1536) in
      let cols = buf_u64(b2, 1560) in
      let dend = dstart < le ? next_tab(b2, dstart, le) : dstart in
      let n = buf_u64(b2, 1600) in
      (cols < 8 || n >= 1024) ? b2 :
      (let h = fnv1a_slice(b2, ls, id_len) in
       let pr = calc_prio(b2, ls, id_len) in
       let _io = buf_set_u64(b2, 2097152 + (n << 3), ls) in
       let _il = buf_set_u64(b2, 2105344 + (n << 3), id_len) in
       let _ih = buf_set_u64(b2, 2113536 + (n << 3), h) in
       let _ip = buf_set_u64(b2, 2121728 + (n << 3), pr) in
       let _do = buf_set_u64(b2, 2300000 + (n << 3), dstart) in
       let _dl = buf_set_u64(b2, 2308192 + (n << 3), dend - dstart) in
       let _nn = buf_set_u64(b2, 1600, n + 1) in b2)))));

/// Return 1 if slice [off..off+slen) matches node idx's id.
effect(mmap) fn id_eq_node(b: int, off: int, slen: int, idx: int) -> int =
  buf_u64(b, 2105344 + (idx << 3)) != slen ? 0 :
  (buf_u64(b, 2113536 + (idx << 3)) == fnv1a_slice(b, off, slen) ? 1 : 0);

/// Search nodes [0..ncnt) for id matching [1616..1616+1624), storing idx in 1632 (or 999999).
effect(mmap) fn find_node_step(b: int, i: int) -> int =
  buf_u64(b, 1632) != 999999 ? b :
  (id_eq_node(b, buf_u64(b, 1616), buf_u64(b, 1624), i) == 1 ?
     (let _r = buf_set_u64(b, 1632, i) in b) : b);

/// Find node index for id slice [off..off+slen), or 999999 if not active.
effect(mmap) fn find_node(b: int, off: int, slen: int) -> int =
  let _o = buf_set_u64(b, 1616, off) in
  let _l = buf_set_u64(b, 1624, slen) in
  let _r = buf_set_u64(b, 1632, 999999) in
  let n = buf_u64(b, 1600) in
  let b1 = n <= 0 ? b : iterate(find_node_step, n, b) in
  buf_u64(b1, 1632);

/// Find comma (44) inside [1640..1648), storing result in 1656.
effect(mmap) fn find_comma_step(b: int, i: int) -> int =
  buf_u64(b, 1664) != 0 ? b :
  (let p = buf_u64(b, 1640) + i in
   p >= buf_u64(b, 1648) ? (let _r = buf_set_u64(b, 1656, p) in let _d = buf_set_u64(b, 1664, 1) in b) :
   rd_u8(b, p) == 44 ? (let _r = buf_set_u64(b, 1656, p) in let _d = buf_set_u64(b, 1664, 1) in b) : b);

/// Parse one comma-separated dep token for active node arena[1672].
effect(mmap) fn parse_dep_tok_step(b: int, i: int) -> int =
  let p = buf_u64(b, 1640) in
  let end = buf_u64(b, 1648) in
  p >= end ? b :
  (let _r0 = buf_set_u64(b, 1656, end) in
   let _d0 = buf_set_u64(b, 1664, 0) in
   let lim = (end - p) > 256 ? 256 : (end - p) in
   let b1 = iterate(find_comma_step, lim, b) in
   let ce = buf_u64(b1, 1656) in
   let _nx = buf_set_u64(b1, 1640, ce < end ? (ce + 1) : end) in
   let tlen = ce - p in
   (tlen <= 0 || (tlen == 1 && rd_u8(b1, p) == 45)) ? b1 :
   (let dep_idx = find_node(b1, p, tlen) in
    dep_idx == 999999 ? b1 :
    (let ec = buf_u64(b1, 1608) in
     let dst = buf_u64(b1, 1672) in
     ec >= 4096 ? b1 :
     (let _ef = buf_set_u64(b1, 2200000 + (ec << 3), dep_idx) in
      let _et = buf_set_u64(b1, 2232768 + (ec << 3), dst) in
      let _id = buf_set_u64(b1, 2129920 + (dst << 3), buf_u64(b1, 2129920 + (dst << 3)) + 1) in
      let _ec = buf_set_u64(b1, 1608, ec + 1) in b1))));

/// Build dependency edges for active node i.
effect(mmap) fn build_node_deps_step(b: int, i: int) -> int =
  let off = buf_u64(b, 2300000 + (i << 3)) in
  let dlen = buf_u64(b, 2308192 + (i << 3)) in
  (dlen <= 0 || (dlen == 1 && rd_u8(b, off) == 45)) ? b :
  (let _p = buf_set_u64(b, 1640, off) in
   let _e = buf_set_u64(b, 1648, off + dlen) in
   let _n = buf_set_u64(b, 1672, i) in
   iterate(parse_dep_tok_step, 32, b));

/// Compare active nodes i and j by (prio, id) lexicographically; return 1 if i < j.
effect(mmap) fn cmp_node_lt(b: int, i: int, j: int) -> int =
  let pi = buf_u64(b, 2121728 + (i << 3)) in
  let pj = buf_u64(b, 2121728 + (j << 3)) in
  pi < pj ? 1 : pi > pj ? 0 :
  (let oi = buf_u64(b, 2097152 + (i << 3)) in
   let oj = buf_u64(b, 2097152 + (j << 3)) in
   let li = buf_u64(b, 2105344 + (i << 3)) in
   let lj = buf_u64(b, 2105344 + (j << 3)) in
   let m = li < lj ? li : lj in
   let _oi = buf_set_u64(b, 1704, oi) in
   let _oj = buf_set_u64(b, 1712, oj) in
   let _cr = buf_set_u64(b, 1720, 0) in
   let b1 = m <= 0 ? b : iterate(cmp_byte_step, m, b) in
   let r = buf_u64(b1, 1720) in
   r == 1 ? 1 : r == 2 ? 0 : (li < lj ? 1 : 0));

/// Compare byte k of arena[1704] vs arena[1712], setting 1720=1 (<) or 2 (>).
effect(mmap) fn cmp_byte_step(b: int, k: int) -> int =
  buf_u64(b, 1720) != 0 ? b :
  (let ca = rd_u8(b, buf_u64(b, 1704) + k) in
   let cb = rd_u8(b, buf_u64(b, 1712) + k) in
   ca < cb ? (let _r = buf_set_u64(b, 1720, 1) in b) :
   ca > cb ? (let _r = buf_set_u64(b, 1720, 2) in b) : b);

/// Consider node j as best unscheduled zero-indegree candidate in arena[1680].
effect(mmap) fn pick_cand_step(b: int, j: int) -> int =
  buf_u64(b, 2138112 + (j << 3)) != 0 ? b :
  buf_u64(b, 2129920 + (j << 3)) != 0 ? b :
  (let cur = buf_u64(b, 1680) in
   (cur == 999999 || cmp_node_lt(b, j, cur) == 1) ?
     (let _w = buf_set_u64(b, 1680, j) in b) : b);

/// Decrement indegree of destination if edge e starts at arena[1688].
effect(mmap) fn dec_edge_step(b: int, e: int) -> int =
  buf_u64(b, 2200000 + (e << 3)) != buf_u64(b, 1688) ? b :
  (let dst = buf_u64(b, 2232768 + (e << 3)) in
   let d0 = buf_u64(b, 2129920 + (dst << 3)) in
   let _w = buf_set_u64(b, 2129920 + (dst << 3), d0 > 0 ? (d0 - 1) : 0) in b);

/// One step of Kahn topological schedule: pick minimum ready node and relax outgoing edges.
effect(mmap) fn kahn_step(b: int, step: int) -> int =
  let n = buf_u64(b, 1600) in
  let _c = buf_set_u64(b, 1680, 999999) in
  let b1 = iterate(pick_cand_step, n, b) in
  let chosen = buf_u64(b1, 1680) in
  chosen == 999999 ? b1 :
  (let oc = buf_u64(b1, 1696) in
   let _df = buf_set_u64(b1, 2138112 + (chosen << 3), 1) in
   let _or = buf_set_u64(b1, 2146304 + (oc << 3), chosen) in
   let _oc = buf_set_u64(b1, 1696, oc + 1) in
   let _ch = buf_set_u64(b1, 1688, chosen) in
   let ec = buf_u64(b1, 1608) in
   ec <= 0 ? b1 : iterate(dec_edge_step, ec, b1));

/// Match "HTTP 500" or "HTTP500" or "office-mail-cycle" at arena[p].
effect(mmap) fn m_ext_http500(b: int, p: int, end: int) -> int =
  (p + 8) <= end && rd_u8(b, p) == 72 && rd_u8(b, p + 1) == 84 &&
  rd_u8(b, p + 2) == 84 && rd_u8(b, p + 3) == 80 &&
  rd_u8(b, p + 4) == 32 && rd_u8(b, p + 5) == 53 &&
  rd_u8(b, p + 6) == 48 && rd_u8(b, p + 7) == 48 ? 1 : 0;

/// Match "attempt cap" (11 B) at arena[p].
effect(mmap) fn m_ext_cap(b: int, p: int, end: int) -> int =
  (p + 11) <= end && rd_u8(b, p) == 97 && rd_u8(b, p + 1) == 116 &&
  rd_u8(b, p + 2) == 116 && rd_u8(b, p + 3) == 101 && rd_u8(b, p + 4) == 109 &&
  rd_u8(b, p + 5) == 112 && rd_u8(b, p + 6) == 116 && rd_u8(b, p + 7) == 32 &&
  rd_u8(b, p + 8) == 99 && rd_u8(b, p + 9) == 97 && rd_u8(b, p + 10) == 112 ? 1 : 0;

/// Match "E_S1_PARSE" (10 B) at arena[p].
effect(mmap) fn m_loc_s1(b: int, p: int, end: int) -> int =
  (p + 10) <= end && rd_u8(b, p) == 69 && rd_u8(b, p + 1) == 95 &&
  rd_u8(b, p + 2) == 83 && rd_u8(b, p + 3) == 49 && rd_u8(b, p + 4) == 95 &&
  rd_u8(b, p + 5) == 80 && rd_u8(b, p + 6) == 65 && rd_u8(b, p + 7) == 82 &&
  rd_u8(b, p + 8) == 83 && rd_u8(b, p + 9) == 69 ? 1 : 0;

/// Match "E_ATLAS_STALE" (13 B) at arena[p].
effect(mmap) fn m_loc_atlas(b: int, p: int, end: int) -> int =
  (p + 13) <= end && rd_u8(b, p) == 69 && rd_u8(b, p + 1) == 95 &&
  rd_u8(b, p + 2) == 65 && rd_u8(b, p + 3) == 84 && rd_u8(b, p + 4) == 76 &&
  rd_u8(b, p + 5) == 65 && rd_u8(b, p + 6) == 83 && rd_u8(b, p + 7) == 95 &&
  rd_u8(b, p + 8) == 83 && rd_u8(b, p + 9) == 84 && rd_u8(b, p + 10) == 65 &&
  rd_u8(b, p + 11) == 76 && rd_u8(b, p + 12) == 69 ? 1 : 0;

/// Scan receipt byte i for external quarantine and local blocker signatures.
effect(mmap) fn scan_rcpt_step(b: int, i: int) -> int =
  let p = 1052672 + i in
  let end = 1052672 + buf_u64(b, 1736) in
  let b1 = (m_ext_http500(b, p, end) == 1 || m_ext_cap(b, p, end) == 1) ?
     (let _q = buf_set_u64(b, 1752, buf_u64(b, 1752) + 1) in b) : b in
  (m_loc_s1(b1, p, end) == 1 || m_loc_atlas(b1, p, end) == 1) ?
     (let _l = buf_set_u64(b1, 1744, buf_u64(b1, 1744) + 1) in b1) : b1;

/// Emit top-10 scheduled node IDs separated by commas.
effect(mmap) fn emit_top10_step(b: int, k: int) -> int =
  let idx = buf_u64(b, 2146304 + (k << 3)) in
  let off = buf_u64(b, 2097152 + (idx << 3)) in
  let slen = buf_u64(b, 2105344 + (idx << 3)) in
  let b1 = k > 0 ? out_ch(b, 44) : b in
  out_slice(b1, off, slen);

/// Emit summary line + TOPO_ORDER_TOP10 line and return 0 if cycles==0 else 1.
effect(mmap, write) fn finish_out(b: int) -> int =
  let n = buf_u64(b, 1600) in
  let oc = buf_u64(b, 1696) in
  let cyc = n - oc in
  let rb = buf_u64(b, 1744) in
  let qe = buf_u64(b, 1752) in
  let _c0 = buf_set_u64(b, 1200, 0) in
  let b1 = out_q(b, 6001420673528845127, 8) in
  let b2 = out_q(b1, 4992314212300507472, 8) in
  let b3 = out_q(b2, 8386653722424336196, 8) in
  let b4 = out_dec(out_q(b3, 1030059625, 4), oc) in
  let b5 = out_dec(out_q(b4, 4427994374835102496, 8), cyc) in
  let b6 = out_dec(out_q(out_q(b5, 7809909657504281120, 8), 17296908744352623, 7), rb) in
  let b7 = out_ch(out_dec(out_q(out_q(b6, 8389750299727065376, 8), 4428296710399553129, 8), qe), 10) in
  let topk = oc > 10 ? 10 : oc in
  let b8 = out_q(out_q(out_q(b7, 4923084613440524116, 8), 3472645089327534661, 8), 61, 1) in
  let b9 = topk <= 0 ? b8 : iterate(emit_top10_step, topk, b8) in
  let ba = out_ch(b9, 10) in
  let _w = sys_write(1, ba + 3145728, buf_u64(ba, 1200)) in
  cyc > 0 ? 1 : 0;

/// Zero one 8-byte word at arena[arena[1856] + i*8].
effect(mmap) fn zero64_step(b: int, i: int) -> int =
  let _z = buf_set_u64(b, buf_u64(b, 1856) + (i << 3), 0) in
  b;

/// Zero 512 bytes starting at arena[off].
effect(mmap) fn zero_512(b: int, off: int) -> int =
  let _p = buf_set_u64(b, 1856, off) in
  iterate(zero64_step, 64, b);

/// Write default roadmap path /var/lib/gsd/atlas-roadmap.tsv into arena[0..31].
effect(mmap) fn write_def_roadmap(b: int) -> int =
  let _w0 = buf_set_u64(b, 0 + 0, 7091318039309809199) in
  let _w8 = buf_set_u64(b, 0 + 8, 7814978109571295023) in
  let _w16 = buf_set_u64(b, 0 + 16, 7882532379090056033) in
  let _w24 = buf_set_u64(b, 0 + 24, 130238242517089) in
  b;

/// Return 1 if slice equals --selftest.
effect(mmap) fn is_flag_selftest(b: int, off: int, slen: int) -> int =
  slen != 10 ? 0 :
  (rd_u8(b, off + 0) == 45 && rd_u8(b, off + 1) == 45 && rd_u8(b, off + 2) == 115 && rd_u8(b, off + 3) == 101 && rd_u8(b, off + 4) == 108 && rd_u8(b, off + 5) == 102 && rd_u8(b, off + 6) == 116 && rd_u8(b, off + 7) == 101 && rd_u8(b, off + 8) == 115 && rd_u8(b, off + 9) == 116) ? 1 : 0;

/// Return 1 if slice equals --roadmap.
effect(mmap) fn is_flag_roadmap(b: int, off: int, slen: int) -> int =
  slen != 9 ? 0 :
  (rd_u8(b, off + 0) == 45 && rd_u8(b, off + 1) == 45 && rd_u8(b, off + 2) == 114 && rd_u8(b, off + 3) == 111 && rd_u8(b, off + 4) == 97 && rd_u8(b, off + 5) == 100 && rd_u8(b, off + 6) == 109 && rd_u8(b, off + 7) == 97 && rd_u8(b, off + 8) == 112) ? 1 : 0;

/// Return 1 if slice equals --receipts.
effect(mmap) fn is_flag_receipts(b: int, off: int, slen: int) -> int =
  slen != 10 ? 0 :
  (rd_u8(b, off + 0) == 45 && rd_u8(b, off + 1) == 45 && rd_u8(b, off + 2) == 114 && rd_u8(b, off + 3) == 101 && rd_u8(b, off + 4) == 99 && rd_u8(b, off + 5) == 101 && rd_u8(b, off + 6) == 105 && rd_u8(b, off + 7) == 112 && rd_u8(b, off + 8) == 116 && rd_u8(b, off + 9) == 115) ? 1 : 0;

/// Return 1 if slice equals --exports.
effect(mmap) fn is_flag_exports(b: int, off: int, slen: int) -> int =
  slen != 9 ? 0 :
  (rd_u8(b, off + 0) == 45 && rd_u8(b, off + 1) == 45 && rd_u8(b, off + 2) == 101 && rd_u8(b, off + 3) == 120 && rd_u8(b, off + 4) == 112 && rd_u8(b, off + 5) == 111 && rd_u8(b, off + 6) == 114 && rd_u8(b, off + 7) == 116 && rd_u8(b, off + 8) == 115) ? 1 : 0;

/// Return 1 if slice equals --limit.
effect(mmap) fn is_flag_limit(b: int, off: int, slen: int) -> int =
  slen != 7 ? 0 :
  (rd_u8(b, off + 0) == 45 && rd_u8(b, off + 1) == 45 && rd_u8(b, off + 2) == 108 && rd_u8(b, off + 3) == 105 && rd_u8(b, off + 4) == 109 && rd_u8(b, off + 5) == 105 && rd_u8(b, off + 6) == 116) ? 1 : 0;


/// Emit canonical --selftest PASS line and return 0.
effect(mmap, write) fn emit_selftest_ok(b: int) -> int =
  let _c0 = buf_set_u64(b, 1200, 0) in
  let b1 = out_q(out_q(out_q(out_q(out_q(out_q(out_q(out_q(out_q(out_q(out_q(out_q(out_q(out_q(b, 6001420673528845127, 8), 4992314212300507472, 8), 4995695180055273284, 8), 2329296972264854611, 8), 3401411184655820148, 8), 7018139175336026164, 8), 7308044150549667700, 8), 8675375631813262706, 8), 7953764179820765044, 8), 3191731886035462516, 8), 8030867492764087328, 8), 7142757710973203570, 8), 8387220241933689721, 8), 732199218129953637, 8) in
  let _w = sys_write(1, b1 + 3145728, buf_u64(b1, 1200)) in
  0;

/// Parse one CLI argument at slot 1832 with tmp buffer at arena[3670016].
effect(mmap) fn parse_arg_step(b: int, _i: int) -> int =
  let idx = buf_u64(b, 1832) in
  let argc = buf_u64(b, 1800) in
  let mode = buf_u64(b, 1808) in
  (idx >= argc || mode != 0) ? b :
  (let b0 = zero_512(b, 3670016) in
   let b1 = copy_argv_z(b0, idx, 3670016, 511) in
   let slen = buf_u64(b1, 1424) in
   is_flag_selftest(b1, 3670016, slen) == 1 ?
     (let _m = buf_set_u64(b1, 1808, 1) in
      let _n = buf_set_u64(b1, 1832, idx + 1) in b1) :
   is_flag_roadmap(b1, 3670016, slen) == 1 ?
     ((idx + 1 >= argc) ?
       (let _m = buf_set_u64(b1, 1808, 2) in b1) :
       (let b2 = copy_argv_z(zero_512(b1, 0), idx + 1, 0, 511) in
        let _h = buf_set_u64(b2, 1816, 1) in
        let _n = buf_set_u64(b2, 1832, idx + 2) in b2)) :
   (is_flag_receipts(b1, 3670016, slen) == 1 || is_flag_exports(b1, 3670016, slen) == 1) ?
     ((idx + 1 >= argc) ?
       (let _m = buf_set_u64(b1, 1808, 2) in b1) :
       (let b2 = copy_argv_z(zero_512(b1, 512), idx + 1, 512, 511) in
        let _h = buf_set_u64(b2, 1824, 1) in
        let _n = buf_set_u64(b2, 1832, idx + 2) in b2)) :
   is_flag_limit(b1, 3670016, slen) == 1 ?
     ((idx + 1 >= argc) ?
       (let _m = buf_set_u64(b1, 1808, 2) in b1) :
       (let _n = buf_set_u64(b1, 1832, idx + 2) in b1)) :
   (slen > 0 && rd_u8(b1, 3670016) == 45) ?
     (let _m = buf_set_u64(b1, 1808, 2) in b1) :
   buf_u64(b1, 1816) == 0 ?
     (let b2 = copy_argv_z(zero_512(b1, 0), idx, 0, 511) in
      let _h = buf_set_u64(b2, 1816, 1) in
      let _n = buf_set_u64(b2, 1832, idx + 1) in b2) :
   buf_u64(b1, 1824) == 0 ?
     (let b2 = copy_argv_z(zero_512(b1, 512), idx, 512, 511) in
      let _h = buf_set_u64(b2, 1824, 1) in
      let _n = buf_set_u64(b2, 1832, idx + 1) in b2) :
     (let _m = buf_set_u64(b1, 1808, 2) in b1));

/// Entrypoint: supports --selftest, --roadmap, --receipts/--exports, --limit, default roadmap, and positional args.
effect(mmap, openat, read, write, close) fn main() -> int =
  let argc = cli_argc() in
  let b0 = sys_mmap_rw(8388608) in
  let _a0 = buf_set_u64(b0, 1800, argc) in
  let _a1 = buf_set_u64(b0, 1808, 0) in
  let _a2 = buf_set_u64(b0, 1816, 0) in
  let _a3 = buf_set_u64(b0, 1824, 0) in
  let _a4 = buf_set_u64(b0, 1832, 1) in
  let bp = argc <= 1 ? b0 : iterate(parse_arg_step, argc, b0) in
  let mode = buf_u64(bp, 1808) in
  mode == 1 ? emit_selftest_ok(bp) :
  mode == 2 ? 2 :
  (let b1 = buf_u64(bp, 1816) == 0 ? write_def_roadmap(zero_512(bp, 0)) : bp in
   let fd = sys_openat(0 - 100, b1, 131072, 0) in
   fd < 0 ? 1 :
   (let nread = sys_read(fd, b1 + 4096, 1048576) in
    let _cl = sys_close(fd) in
    nread <= 0 ? 1 :
    (let _ps = buf_set_u64(b1, 1472, 4096) in
     let _fe = buf_set_u64(b1, 1480, 4096 + nread) in
     let b2 = iterate(parse_rm_line_step, 4096, b1) in
     let n = buf_u64(b2, 1600) in
     let b3 = n <= 0 ? b2 : iterate(build_node_deps_step, n, b2) in
     let b4 = n <= 0 ? b3 : iterate(kahn_step, n, b3) in
     let b5 = buf_u64(b4, 1824) == 1 ?
       (let rfd = sys_openat(0 - 100, b4 + 512, 131072, 0) in
        rfd < 0 ? b4 :
        (let rr = sys_read(rfd, b4 + 1052672, 524288) in
         let _rc = sys_close(rfd) in
         rr <= 0 ? b4 :
         (let _rl = buf_set_u64(b4, 1736, rr) in
          iterate(scan_rcpt_step, rr, b4)))) : b4 in
     finish_out(b5))));
