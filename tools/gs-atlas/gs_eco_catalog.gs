/// Pure-GS zero-libc ecosystem catalog indexer/query prototype (gs_eco_catalog.gs).
/// Reads Atlas symbols TSV + gs.projects.jsonl passports and emits a ranked catalog.
/// Zero .rodata, zero libc, zero python, fn params <= 6, iterate() nargs <= 6, doc_cov=100%.

/// Read one byte at arena offset off.
effect(mmap) fn rd_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Write one byte val into arena at byte offset off (RMW u64).
effect(mmap) fn wr_u8(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) << 3 in
  let m = 255 << sh in
  let old = buf_u64(b, a) in
  let _w = buf_set_u64(b, a, (old & (0 - 1 - m)) | ((val & 255) << sh)) in
  b;

/// Lowercase ASCII byte ch (A-Z -> a-z).
fn to_lower(ch: int) -> int =
  (ch >= 65 && ch <= 90) ? (ch + 32) : ch;

/// Append one byte ch to output buffer at arena[21037056 + cur], cursor at 0.
effect(mmap) fn out_ch(b: int, ch: int) -> int =
  let cur = buf_u64(b, 0) in
  let _w = wr_u8(b, 21037056 + cur, ch) in
  let _n = buf_set_u64(b, 0, cur + 1) in
  b;

/// Append byte i of packed qword at arena[8].
effect(mmap) fn out_q_step(b: int, i: int) -> int =
  out_ch(b, (buf_u64(b, 8) >> (i << 3)) & 255);

/// Append n bytes of packed little-endian qword qval to output buffer.
effect(mmap) fn out_q(b: int, qval: int, n: int) -> int =
  let _q = buf_set_u64(b, 8, qval) in
  iterate(out_q_step, n, b);

/// Copy byte i of arena[arena[16] + i] into output buffer.
effect(mmap) fn out_slice_step(b: int, i: int) -> int =
  out_ch(b, rd_u8(b, buf_u64(b, 16) + i));

/// Append arena[off .. off + slen) to output buffer.
effect(mmap) fn out_slice(b: int, off: int, slen: int) -> int =
  slen <= 0 ? b :
  (let _s = buf_set_u64(b, 16, off) in
   iterate(out_slice_step, slen, b));

/// Push decimal digit onto scratch stack at arena[512..671].
effect(mmap) fn dec_push(b: int, i: int) -> int =
  let v = buf_u64(b, 24) in
  v == 0 ? b :
  (let d = v % 10 in
   let sp = buf_u64(b, 32) in
   let _w = buf_set_u64(b, 512 + (sp << 3), d + 48) in
   let _s = buf_set_u64(b, 32, sp + 1) in
   let _v = buf_set_u64(b, 24, v / 10) in
   b);

/// Pop decimal digit from scratch stack into output buffer.
effect(mmap) fn dec_pop(b: int, i: int) -> int =
  let sp = buf_u64(b, 32) in
  let _s = buf_set_u64(b, 32, sp - 1) in
  out_ch(b, buf_u64(b, 512 + ((sp - 1) << 3)));

/// Emit signed integer val as ASCII base-10.
effect(mmap) fn out_dec(b: int, val: int) -> int =
  val == 0 ? out_ch(b, 48) :
  (let b0 = val < 0 ? out_ch(b, 45) : b in
   let x = val < 0 ? (0 - val) : val in
   let _v = buf_set_u64(b0, 24, x) in
   let _s = buf_set_u64(b0, 32, 0) in
   let b1 = iterate(dec_push, 20, b0) in
   let sp = buf_u64(b1, 32) in
   iterate(dec_pop, sp, b1));

/// Copy byte i of cli_argv(arena[40]) to arena[arena[48] + i].
effect(mmap) fn argv_step(b: int, i: int) -> int =
  buf_u64(b, 56) == 1 ? b :
  (let ch = cli_argv_byte(buf_u64(b, 40), i) in
   ch <= 0 ? (let _d = buf_set_u64(b, 56, 1) in b) :
   (let _w = wr_u8(b, buf_u64(b, 48) + i, ch) in
    let _l = buf_set_u64(b, 64, i + 1) in
    b));

/// Copy NUL-terminated cli_argv(idx) into arena[dst..dst+maxn], storing len at 64.
effect(mmap) fn copy_argv(b: int, idx: int, dst: int, maxn: int) -> int =
  let _a = buf_set_u64(b, 40, idx) in
  let _d = buf_set_u64(b, 48, dst) in
  let _f = buf_set_u64(b, 56, 0) in
  let _l = buf_set_u64(b, 64, 0) in
  let b1 = iterate(argv_step, maxn, b) in
  let ln = buf_u64(b1, 64) in
  wr_u8(b1, dst + ln, 0);

/// Lowercase one byte of QUERY_BUF at offset 3072 + i.
effect(mmap) fn lower_q_step(b: int, i: int) -> int =
  wr_u8(b, 3072 + i, to_lower(rd_u8(b, 3072 + i)));

/// Parse one decimal digit of TOPK_BUF at 3584 + i.
effect(mmap) fn parse_topk_step(b: int, i: int) -> int =
  buf_u64(b, 376) == 1 ? b :
  (let ch = rd_u8(b, 3584 + i) in
   (ch < 48 || ch > 57) ? (let _d = buf_set_u64(b, 376, 1) in b) :
   (let _v = buf_set_u64(b, 368, buf_u64(b, 368) * 10 + (ch - 48)) in b));

/// Parse decimal top_k argument clamped to [1, 64], defaulting to 10.
effect(mmap) fn parse_topk(b: int, ln: int) -> int =
  ln <= 0 ? 10 :
  (let _v = buf_set_u64(b, 368, 0) in
   let _d = buf_set_u64(b, 376, 0) in
   let b1 = iterate(parse_topk_step, ln, b) in
   let v = buf_u64(b1, 368) in
   v < 1 ? 1 : (v > 64 ? 64 : v));

/// Read one chunk from arena[104] into arena[112 + 128] up to arena[120].
effect(mmap, read) fn read_loop_step(b: int, i: int) -> int =
  buf_u64(b, 136) == 1 ? b :
  (let got = buf_u64(b, 128) in
   let rem = buf_u64(b, 120) - got in
   rem <= 0 ? (let _d = buf_set_u64(b, 136, 1) in b) :
   (let n = sys_read(buf_u64(b, 104), b + buf_u64(b, 112) + got, rem) in
    n <= 0 ? (let _d = buf_set_u64(b, 136, 1) in b) :
    (let _g = buf_set_u64(b, 128, got + n) in b)));

/// Open path at path_off and read up to maxn bytes into dst_off; return bytes read.
effect(mmap, openat, read, close) fn slurp_file(b: int, path_off: int, dst_off: int, maxn: int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 131072, 0) in
  fd < 0 ? (0 - 1) :
  (let _fd = buf_set_u64(b, 104, fd) in
   let _ds = buf_set_u64(b, 112, dst_off) in
   let _mx = buf_set_u64(b, 120, maxn) in
   let _gt = buf_set_u64(b, 128, 0) in
   let _dn = buf_set_u64(b, 136, 0) in
   let b1 = iterate(read_loop_step, 32, b) in
   let _cl = sys_close(fd) in
   buf_u64(b1, 128));

/// Advance line end finder until newline (10) or arena[232].
effect(mmap) fn find_nl_step(b: int, i: int) -> int =
  buf_u64(b, 248) == 1 ? b :
  (let p = buf_u64(b, 240) in
   p >= buf_u64(b, 232) ? (let _d = buf_set_u64(b, 248, 1) in b) :
   (rd_u8(b, p) == 10 ? (let _d = buf_set_u64(b, 248, 1) in b) :
    (let _p = buf_set_u64(b, 240, p + 1) in b)));

/// Find byte offset of next newline or end in arena[start..end).
effect(mmap) fn find_nl(b: int, start: int, end_off: int) -> int =
  let _p = buf_set_u64(b, 240, start) in
  let _e = buf_set_u64(b, 232, end_off) in
  let _d = buf_set_u64(b, 248, 0) in
  let b1 = iterate(find_nl_step, 4096, b) in
  buf_u64(b1, 240);

/// Advance tab finder until byte 9 or arena[232].
effect(mmap) fn find_tab_step(b: int, i: int) -> int =
  buf_u64(b, 248) == 1 ? b :
  (let p = buf_u64(b, 240) in
   p >= buf_u64(b, 232) ? (let _d = buf_set_u64(b, 248, 1) in b) :
   (rd_u8(b, p) == 9 ? (let _d = buf_set_u64(b, 248, 1) in b) :
    (let _p = buf_set_u64(b, 240, p + 1) in b)));

/// Find byte offset of next tab or end in arena[start..end).
effect(mmap) fn find_tab(b: int, start: int, end_off: int) -> int =
  let _p = buf_set_u64(b, 240, start) in
  let _e = buf_set_u64(b, 232, end_off) in
  let _d = buf_set_u64(b, 248, 0) in
  let b1 = iterate(find_tab_step, 2048, b) in
  buf_u64(b1, 240);

/// Advance colon finder until byte 58 (':') or arena[232].
effect(mmap) fn find_colon_step(b: int, i: int) -> int =
  buf_u64(b, 248) == 1 ? b :
  (let p = buf_u64(b, 240) in
   p >= buf_u64(b, 232) ? (let _d = buf_set_u64(b, 248, 1) in b) :
   (rd_u8(b, p) == 58 ? (let _d = buf_set_u64(b, 248, 1) in b) :
    (let _p = buf_set_u64(b, 240, p + 1) in b)));

/// Find byte offset of ':' in location field or end_off.
effect(mmap) fn find_colon(b: int, start: int, end_off: int) -> int =
  let _p = buf_set_u64(b, 240, start) in
  let _e = buf_set_u64(b, 232, end_off) in
  let _d = buf_set_u64(b, 248, 0) in
  let b1 = iterate(find_colon_step, 512, b) in
  buf_u64(b1, 240);

/// Compare query byte i against lowercased arena[arena[336] + i].
effect(mmap) fn cmp_q_step(b: int, i: int) -> int =
  buf_u64(b, 392) == 1 ? b :
  (to_lower(rd_u8(b, buf_u64(b, 336) + i)) == rd_u8(b, 3072 + i) ? b :
   (let _eq = buf_set_u64(b, 400, 0) in
    let _dn = buf_set_u64(b, 392, 1) in b));

/// Test case-insensitive match of QUERY_BUF at arena[pos..pos+qlen).
effect(mmap) fn match_at(b: int, pos: int, qlen: int) -> int =
  let _a = buf_set_u64(b, 336, pos) in
  let _e = buf_set_u64(b, 400, 1) in
  let _d = buf_set_u64(b, 392, 0) in
  let b1 = iterate(cmp_q_step, qlen, b) in
  buf_u64(b1, 400);

/// Scan haystack position for case-insensitive query match.
effect(mmap) fn ci_has_step(b: int, i: int) -> int =
  buf_u64(b, 272) == 1 ? b :
  (let p = buf_u64(b, 256) + i in
   let ql = buf_u64(b, 88) in
   p + ql > buf_u64(b, 264) ? b :
   (match_at(b, p, ql) == 1 ?
    (let _f = buf_set_u64(b, 272, 1) in b) : b));

/// Return 1 if arena[start..end) contains QUERY_BUF (case-insensitive), else 0.
effect(mmap) fn ci_contains(b: int, start: int, end_off: int) -> int =
  let ql = buf_u64(b, 88) in
  (ql <= 0 || end_off - start < ql) ? 0 :
  (let span = end_off - start - ql + 1 in
   let lim = span > 1024 ? 1024 : span in
   let _bs = buf_set_u64(b, 256, start) in
   let _be = buf_set_u64(b, 264, end_off) in
   let _bf = buf_set_u64(b, 272, 0) in
   let b1 = iterate(ci_has_step, lim, b) in
   buf_u64(b1, 272));

/// Return 1 if location starts with "std/" or "tools/".
effect(mmap) fn is_lib_path(b: int, loc_s: int, loc_e: int) -> int =
  let ln = loc_e - loc_s in
  let is_std = ln >= 4 && rd_u8(b, loc_s) == 115 && rd_u8(b, loc_s + 1) == 116 && rd_u8(b, loc_s + 2) == 100 && rd_u8(b, loc_s + 3) == 47 in
  let is_tls = ln >= 6 && rd_u8(b, loc_s) == 116 && rd_u8(b, loc_s + 1) == 111 && rd_u8(b, loc_s + 2) == 111 && rd_u8(b, loc_s + 3) == 108 && rd_u8(b, loc_s + 4) == 115 && rd_u8(b, loc_s + 5) == 47 in
  (is_std || is_tls) ? 1 : 0;

/// Shift top-K slot j right by one to make room at arena[320].
effect(mmap) fn top_shift_step(b: int, i: int) -> int =
  let pos = buf_u64(b, 320) in
  let kmax = buf_u64(b, 96) in
  let cur_n = buf_u64(b, 176) in
  let hi = cur_n < kmax ? cur_n : (kmax - 1) in
  let j = hi - i in
  j <= pos ? b :
  (let src = 4096 + ((j - 1) << 5) in
   let dst = 4096 + (j << 5) in
   let _s0 = buf_set_u64(b, dst + 0, buf_u64(b, src + 0)) in
   let _s1 = buf_set_u64(b, dst + 8, buf_u64(b, src + 8)) in
   let _s2 = buf_set_u64(b, dst + 16, buf_u64(b, src + 16)) in
   let _s3 = buf_set_u64(b, dst + 24, buf_u64(b, src + 24)) in
   b);

/// Find insertion index in descending TOP_TABLE for score arena[288].
effect(mmap) fn top_find_step(b: int, i: int) -> int =
  buf_u64(b, 328) == 1 ? b :
  (i >= buf_u64(b, 176) ? (let _p = buf_set_u64(b, 320, i) in let _d = buf_set_u64(b, 328, 1) in b) :
   (buf_u64(b, 288) > buf_u64(b, 4096 + (i << 5)) ?
    (let _p = buf_set_u64(b, 320, i) in let _d = buf_set_u64(b, 328, 1) in b) : b));

/// Insert (score, ls, le, path_len) into TOP_TABLE if it qualifies for top_k.
effect(mmap) fn top_insert(b: int, score: int, ls: int, le: int, plen: int) -> int =
  let cur_n = buf_u64(b, 176) in
  let kmax = buf_u64(b, 96) in
  (cur_n >= kmax && score <= buf_u64(b, 4096 + ((kmax - 1) << 5))) ? b :
  (let _sc = buf_set_u64(b, 288, score) in
   let _ls = buf_set_u64(b, 296, ls) in
   let _le = buf_set_u64(b, 304, le) in
   let _pl = buf_set_u64(b, 312, plen) in
   let _ps = buf_set_u64(b, 320, cur_n < kmax ? cur_n : kmax) in
   let _dn = buf_set_u64(b, 328, 0) in
   let b1 = iterate(top_find_step, kmax, b) in
   let pos = buf_u64(b1, 320) in
   pos >= kmax ? b1 :
   (let b2 = iterate(top_shift_step, kmax, b1) in
    let dst = 4096 + (pos << 5) in
    let _s0 = buf_set_u64(b2, dst + 0, score) in
    let _s1 = buf_set_u64(b2, dst + 8, ls) in
    let _s2 = buf_set_u64(b2, dst + 16, le) in
    let _s3 = buf_set_u64(b2, dst + 24, plen) in
    let nn = cur_n < kmax ? (cur_n + 1) : kmax in
    let _nn = buf_set_u64(b2, 176, nn) in
    b2));

/// Process one line of atlas-symbols.tsv and update counts and TOP_TABLE.
effect(mmap) fn process_sym_line(b: int, ls: int, le: int) -> int =
  (le <= ls || rd_u8(b, ls) == 35) ? b :
  (let _st = buf_set_u64(b, 152, buf_u64(b, 152) + 1) in
   let t1 = find_tab(b, ls, le) in
   let t2 = find_tab(b, t1 < le ? (t1 + 1) : le, le) in
   let t3 = find_tab(b, t2 < le ? (t2 + 1) : le, le) in
   let t4 = find_tab(b, t3 < le ? (t3 + 1) : le, le) in
   let f_s = t1 < le ? (t1 + 1) : le in
   let sig_s = t2 < le ? (t2 + 1) : le in
   let eff_s = t3 < le ? (t3 + 1) : le in
   let doc_s = t4 < le ? (t4 + 1) : le in
   let m_fn = ci_contains(b, f_s, t2) in
   let m_loc = ci_contains(b, ls, t1) in
   let m_doc = ci_contains(b, doc_s, le) in
   let m_sig = ci_contains(b, sig_s, t3) in
   let raw = (m_fn * 100) + (m_loc * 40) + (m_doc * 25) + (m_sig * 10) in
   raw == 0 ? b :
   (let _mc = buf_set_u64(b, 168, buf_u64(b, 168) + 1) in
    let ql = buf_u64(b, 88) in
    let fn_pre = (m_fn == 1 && (t2 - f_s) >= ql && match_at(b, f_s, ql) == 1) ? 30 : 0 in
    let lib_b = is_lib_path(b, ls, t1) * 15 in
    let pure_b = ((t4 - eff_s) == 1 && rd_u8(b, eff_s) == 45) ? 10 : 0 in
    let score = raw + fn_pre + lib_b + pure_b in
    let col = find_colon(b, ls, t1) in
    let plen = col - ls in
    top_insert(b, score, ls, le, plen)));

/// Scan step over atlas-symbols.tsv lines starting at arena[144].
effect(mmap) fn scan_syms_step(b: int, i: int) -> int =
  let pos = buf_u64(b, 144) in
  let lim = 65536 + buf_u64(b, 72) in
  pos >= lim ? b :
  (let le = find_nl(b, pos, lim) in
   let _np = buf_set_u64(b, 144, le < lim ? (le + 1) : lim) in
   process_sym_line(b, pos, le));

/// Count JSONL passport rows (lines beginning with '{') in PASS_BUF.
effect(mmap) fn scan_pass_step(b: int, i: int) -> int =
  let pos = buf_u64(b, 144) in
  let lim = 16842752 + buf_u64(b, 80) in
  pos >= lim ? b :
  (let le = find_nl(b, pos, lim) in
   let _np = buf_set_u64(b, 144, le < lim ? (le + 1) : lim) in
   (le > pos && rd_u8(b, pos) == 123) ?
     (let _pc = buf_set_u64(b, 160, buf_u64(b, 160) + 1) in b) : b);

/// Compare exact byte i of path arena[arena[336]+i] vs PASS_BUF[arena[344]+i].
effect(mmap) fn eq_path_step(b: int, i: int) -> int =
  buf_u64(b, 392) == 1 ? b :
  (rd_u8(b, buf_u64(b, 336) + i) == rd_u8(b, buf_u64(b, 344) + i) ? b :
   (let _eq = buf_set_u64(b, 400, 0) in
    let _dn = buf_set_u64(b, 392, 1) in b));

/// Check if needle arena[p_off..p_off+p_len) occurs at PASS_BUF offset off.
effect(mmap) fn exact_at(b: int, p_off: int, off: int, p_len: int) -> int =
  let _a = buf_set_u64(b, 336, p_off) in
  let _b = buf_set_u64(b, 344, off) in
  let _e = buf_set_u64(b, 400, 1) in
  let _d = buf_set_u64(b, 392, 0) in
  let b1 = iterate(eq_path_step, p_len, b) in
  buf_u64(b1, 400);

/// Scan PASS_BUF chunk for exact path match preceded by quote (34) and followed by quote (34).
effect(mmap) fn has_pass_step(b: int, i: int) -> int =
  buf_u64(b, 360) == 1 ? b :
  (let p_off = buf_u64(b, 256) in
   let p_len = buf_u64(b, 264) in
   let off = buf_u64(b, 352) + i in
   let end_p = 16842752 + buf_u64(b, 80) in
   off + p_len + 1 >= end_p ? b :
   ((rd_u8(b, off - 1) == 34 && rd_u8(b, off + p_len) == 34 && rd_u8(b, off) == rd_u8(b, p_off) && exact_at(b, p_off, off, p_len) == 1) ?
    (let _h = buf_set_u64(b, 360, 1) in b) : b));

/// Outer block loop checking PASS_BUF for quoted exact path string.
effect(mmap) fn has_pass_blk(b: int, blk: int) -> int =
  buf_u64(b, 360) == 1 ? b :
  (let base = 16842752 + 1 + (blk << 12) in
   let end_p = 16842752 + buf_u64(b, 80) in
   base >= end_p ? b :
   (let _bs = buf_set_u64(b, 352, base) in
    iterate(has_pass_step, 4096, b)));

/// Return 1 if quoted path arena[p_off..p_off+p_len) exists in PASS_BUF.
effect(mmap) fn has_passport(b: int, p_off: int, p_len: int) -> int =
  p_len <= 0 ? 0 :
  (let _po = buf_set_u64(b, 256, p_off) in
   let _pl = buf_set_u64(b, 264, p_len) in
   let _ht = buf_set_u64(b, 360, 0) in
   let nblk = (buf_u64(b, 80) >> 12) + 1 in
   let b1 = iterate(has_pass_blk, nblk, b) in
   buf_u64(b1, 360));

/// Emit CLI usage text.
effect(mmap) fn emit_usage(b: int) -> int =
  let b1 = out_q(b, 7431003592361866101, 8) in
  let b2 = out_q(b1, 7017557576386961267, 8) in
  let b3 = out_q(b2, 8303547441587446132, 8) in
  let b4 = out_q(b3, 8371755666890714489, 8) in
  let b5 = out_q(b4, 8314049790643959411, 8) in
  let b6 = out_q(b5, 7651179760922357875, 8) in
  let b7 = out_q(b6, 8159432077367734131, 8) in
  let b8 = out_q(b7, 8384330583977911669, 8) in
  out_q(b8, 11396349653103, 6);

/// Emit GS_ECO_CATALOG header prefix.
effect(mmap) fn emit_hdr1(b: int) -> int =
  let b1 = out_q(b, 4854686073673962311, 8) in
  let b2 = out_q(b1, 8151593731447936065, 8) in
  out_q(b2, 264030545269, 5);

/// Emit syms= label.
effect(mmap) fn emit_hdr2(b: int) -> int =
  out_q(b, 67565967209248, 6);

/// Emit passports= label.
effect(mmap) fn emit_hdr3(b: int) -> int =
  let b1 = out_q(b, 8245933083897983008, 8) in
  out_q(b1, 4027252, 3);

/// Emit matched= label.
effect(mmap) fn emit_hdr4(b: int) -> int =
  let b1 = out_q(b, 7234303152804162848, 8) in
  out_q(b1, 61, 1);

/// Emit shown= label.
effect(mmap) fn emit_hdr5(b: int) -> int =
  out_q(b, 17291432828629792, 7);

/// Emit TSV column header row.
effect(mmap) fn emit_cols(b: int) -> int =
  let b1 = out_q(b, 8026385445198651762, 8) in
  let b2 = out_q(b1, 8102947016898340210, 8) in
  let b3 = out_q(b2, 7017575154179142255, 8) in
  let b4 = out_q(b3, 7959380107140753780, 8) in
  let b5 = out_q(b4, 7598427366224393315, 8) in
  let b6 = out_q(b5, 677073167778410087, 8) in
  let b7 = out_q(b6, 7208420648834983525, 8) in
  out_q(b7, 680815, 3);

/// Emit YES passport marker.
effect(mmap) fn emit_yes(b: int) -> int =
  out_q(b, 156452185, 4);

/// Emit NO passport marker.
effect(mmap) fn emit_no(b: int) -> int =
  out_q(b, 610126, 3);

/// Emit file open error prefix.
effect(mmap) fn emit_open_err(b: int) -> int =
  let b1 = out_q(b, 7954887939405795909, 8) in
  out_q(b1, 748834954349209120, 8);


/// Emit one ranked catalog row from TOP_TABLE[idx].
effect(mmap) fn emit_row_step(b: int, idx: int) -> int =
  let eoff = 4096 + (idx << 5) in
  let score = buf_u64(b, eoff + 0) in
  let ls = buf_u64(b, eoff + 8) in
  let le = buf_u64(b, eoff + 16) in
  let plen = buf_u64(b, eoff + 24) in
  let hp = has_passport(b, ls, plen) in
  let b1 = out_ch(out_dec(b, idx + 1), 9) in
  let b2 = out_ch(out_dec(b1, score), 9) in
  let b3 = hp == 1 ? emit_yes(b2) : emit_no(b2) in
  out_ch(out_slice(b3, ls, le - ls), 10);

/// Write output buffer to stdout fd and return exit code rc.
effect(write) fn flush_rc(b: int, fd: int, rc: int) -> int =
  let _w = sys_write(fd, b + 21037056, buf_u64(b, 0)) in
  rc;

/// Entrypoint: parse argv, load Atlas symbols and passports, rank, and emit TSV catalog.
effect(mmap, openat, read, write, close) fn main() -> int =
  let argc = cli_argc() in
  let b0 = sys_mmap_rw(33554432) in
  argc < 4 ?
    (let _c0 = buf_set_u64(b0, 0, 0) in
     flush_rc(emit_usage(b0), 2, 2)) :
  (let b1 = copy_argv(b0, 1, 1024, 512) in
   let b2 = copy_argv(b1, 2, 2048, 512) in
   let b3 = copy_argv(b2, 3, 3072, 128) in
   let ql = buf_u64(b3, 64) in
   let _ql = buf_set_u64(b3, 88, ql) in
   let b4 = ql > 0 ? iterate(lower_q_step, ql, b3) : b3 in
   let b5 = argc >= 5 ? copy_argv(b4, 4, 3584, 16) : b4 in
   let tk = argc >= 5 ? parse_topk(b5, buf_u64(b5, 64)) : 10 in
   let _tk = buf_set_u64(b5, 96, tk) in
   let slen = slurp_file(b5, 1024, 65536, 16777216) in
   let plen = slurp_file(b5, 2048, 16842752, 4194304) in
   (slen < 0 || plen < 0) ?
     (let _c0 = buf_set_u64(b5, 0, 0) in
      flush_rc(emit_open_err(b5), 2, 1)) :
   (let _sl = buf_set_u64(b5, 72, slen) in
    let _pl = buf_set_u64(b5, 80, plen) in
    let _sp0 = buf_set_u64(b5, 144, 65536) in
    let _st0 = buf_set_u64(b5, 152, 0) in
    let _mc0 = buf_set_u64(b5, 168, 0) in
    let _tn0 = buf_set_u64(b5, 176, 0) in
    let b6 = iterate(scan_syms_step, 65536, b5) in
    let _sp1 = buf_set_u64(b6, 144, 16842752) in
    let _pc0 = buf_set_u64(b6, 160, 0) in
    let b7 = iterate(scan_pass_step, 4096, b6) in
    let _c0 = buf_set_u64(b7, 0, 0) in
    let shown = buf_u64(b7, 176) in
    let b8 = out_slice(emit_hdr1(b7), 3072, ql) in
    let b9 = out_dec(emit_hdr2(b8), buf_u64(b8, 152)) in
    let b10 = out_dec(emit_hdr3(b9), buf_u64(b9, 160)) in
    let b11 = out_dec(emit_hdr4(b10), buf_u64(b10, 168)) in
    let b12 = out_ch(out_dec(emit_hdr5(b11), shown), 10) in
    let b13 = emit_cols(b12) in
    let b14 = shown > 0 ? iterate(emit_row_step, shown, b13) : b13 in
    flush_rc(b14, 1, 0)));
