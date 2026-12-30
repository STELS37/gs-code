/// Pure-GS zero-libc core prototype for gs-webscreen (Goal #4 Wave 4 #10, 296500).
/// Exact parity port of _classify_tab, _tab_slot_score, and _sanitize_filename
/// from /srv/projects/gs-webscreen/src/gs_webscreen.py.
/// Usage:
///   gs_webscreen_core classify <url> <endpoint>
///   gs_webscreen_core sanitize <filename>
/// Zero .rodata, zero libc, zero python, fn params <= 6, iterate() nargs <= 6.
///
/// Arena layout (65536 B mmap RW, pre-zeroed):
///   [0..1023]      : arg1 (url or filename), lowercased copy at [1024..2047]
///   [2048..2559]   : arg2 (endpoint)
///   [4096..4111]   : cmd buffer
///   [4200..4400]   : scalars (cur, len, scratch, out_cur, group, rank, slot, score, idx)
///   [8192..9215]   : pattern buffer (for substring matching)
///   [16384..20479] : output buffer

/// Read one byte at arena offset off.
effect(mmap) fn rd_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Write one byte val into arena at offset off (preserving neighboring bytes).
effect(mmap) fn wr_u8(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) << 3 in
  let mask = 255 << sh in
  let old = buf_u64(b, a) in
  let nv = (old & (mask ^ (0 - 1))) | ((val & 255) << sh) in
  let _w = buf_set_u64(b, a, nv) in
  b;

/// Append one byte ch to stdout buffer at arena[16384 + cur], cursor at 4208.
effect(mmap) fn out_ch(b: int, ch: int) -> int =
  let cur = buf_u64(b, 4208) in
  let _w = wr_u8(b, 16384 + cur, ch) in
  let _n = buf_set_u64(b, 4208, cur + 1) in
  b;

/// Append byte i of packed qword at arena[4216].
effect(mmap) fn out_q_step(b: int, i: int) -> int =
  out_ch(b, (buf_u64(b, 4216) >> (i << 3)) & 255);

/// Append n bytes of packed little-endian qword qval to stdout buffer.
effect(mmap) fn out_q(b: int, qval: int, n: int) -> int =
  let _q = buf_set_u64(b, 4216, qval) in
  iterate(out_q_step, n, b);

/// Convert ASCII uppercase byte to lowercase.
fn to_lower_b(c: int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;

/// Copy argv[idx] byte i into dst_off; stop flag at 4224, len at 4232.
effect(mmap) fn copy_argv_step(b: int, i: int) -> int =
  buf_u64(b, 4224) != 0 ? b :
  (let c = cli_argv_byte(buf_u64(b, 4240), i) in
   (c == 0 || i >= buf_u64(b, 4248)) ?
     (let _s = buf_set_u64(b, 4224, 1) in b) :
     (let _w = wr_u8(b, buf_u64(b, 4256) + i, c) in
      let _l = buf_set_u64(b, 4232, i + 1) in b));

/// Copy argv[arg_idx] into arena[dst_off..dst_off+max_len], returning length.
effect(mmap) fn copy_argv_to(b: int, arg_idx: int, dst_off: int, max_len: int) -> int =
  let _a = buf_set_u64(b, 4224, 0) in
  let _l = buf_set_u64(b, 4232, 0) in
  let _i = buf_set_u64(b, 4240, arg_idx) in
  let _m = buf_set_u64(b, 4248, max_len) in
  let _d = buf_set_u64(b, 4256, dst_off) in
  let b1 = iterate(copy_argv_step, max_len, b) in
  buf_u64(b1, 4232);

/// Lowercase byte i from arena[0..] to arena[1024..].
effect(mmap) fn lower_arg1_step(b: int, i: int) -> int =
  i >= buf_u64(b, 4264) ? b :
  wr_u8(b, 1024 + i, to_lower_b(rd_u8(b, i)));

/// Store byte i of pattern qword (at 4216) into arena[8192 + base + i].
effect(mmap) fn pat_q_step(b: int, i: int) -> int =
  let base = buf_u64(b, 4272) in
  wr_u8(b, 8192 + base + i, (buf_u64(b, 4216) >> (i << 3)) & 255);

/// Append n bytes of qword qval into pattern buffer at arena[8192 + pat_len].
effect(mmap) fn pat_q(b: int, qval: int, n: int) -> int =
  let cur = buf_u64(b, 4280) in
  let _b = buf_set_u64(b, 4272, cur) in
  let _q = buf_set_u64(b, 4216, qval) in
  let b1 = iterate(pat_q_step, n, b) in
  let _n = buf_set_u64(b, 4280, cur + n) in
  b1;

/// Reset pattern buffer length to 0.
effect(mmap) fn pat_reset(b: int) -> int =
  let _n = buf_set_u64(b, 4280, 0) in b;

/// Compare byte k of haystack[pos+k] vs pattern[k]. Flag at 4288.
effect(mmap) fn match_at_step(b: int, k: int) -> int =
  buf_u64(b, 4288) == 0 ? b :
  (let h = rd_u8(b, buf_u64(b, 4296) + buf_u64(b, 4304) + k) in
   let p = rd_u8(b, 8192 + k) in
   h != p ? (let _f = buf_set_u64(b, 4288, 0) in b) : b);

/// Scan haystack position pos; found offset stored at 4320 (-1 if none).
effect(mmap) fn find_pat_step(b: int, pos: int) -> int =
  buf_u64(b, 4320) >= 0 ? b :
  (let hlen = buf_u64(b, 4312) in
   let plen = buf_u64(b, 4280) in
   (pos + plen > hlen) ? b :
   (let _f = buf_set_u64(b, 4288, 1) in
    let _p = buf_set_u64(b, 4304, pos) in
    let b1 = iterate(match_at_step, plen, b) in
    buf_u64(b1, 4288) == 1 ? (let _o = buf_set_u64(b1, 4320, pos) in b1) : b1));

/// Search for pattern[0..pat_len] in arena[h_off..h_off+h_len]. Returns offset or -1.
effect(mmap) fn find_pat(b: int, h_off: int, h_len: int) -> int =
  let _h = buf_set_u64(b, 4296, h_off) in
  let _hl = buf_set_u64(b, 4312, h_len) in
  let _r = buf_set_u64(b, 4320, 0 - 1) in
  let plen = buf_u64(b, 4280) in
  (plen <= 0 || plen > h_len) ? (0 - 1) :
  (let b1 = iterate(find_pat_step, h_len, b) in
   buf_u64(b1, 4320));

/// Write non-negative integer decimal digits into stdout buffer (up to 10 digits).
effect(mmap) fn out_uint_step(b: int, i: int) -> int =
  let v = buf_u64(b, 4336) in
  let cnt = buf_u64(b, 4344) in
  (v == 0 && cnt > 0) ? b :
  (let d = v % 10 in
   let _w = wr_u8(b, 4352 + cnt, 48 + d) in
   let _v = buf_set_u64(b, 4336, v / 10) in
   let _c = buf_set_u64(b, 4344, cnt + 1) in
   b);

/// Flush reversed decimal digits from arena[4352..].
effect(mmap) fn out_uint_flush(b: int, i: int) -> int =
  let cnt = buf_u64(b, 4344) in
  i >= cnt ? b :
  out_ch(b, rd_u8(b, 4352 + (cnt - 1 - i)));

/// Emit unsigned decimal integer val to stdout buffer.
effect(mmap) fn out_uint(b: int, val: int) -> int =
  let _v = buf_set_u64(b, 4336, val) in
  let _c = buf_set_u64(b, 4344, 0) in
  let b1 = iterate(out_uint_step, 12, b) in
  iterate(out_uint_flush, buf_u64(b1, 4344), b1);

/// Parse /u/<digits> after offset u_pos in lowercased url (at 1024..).
/// Accumulates decimal value at 4368; stop flag at 4376.
effect(mmap) fn parse_u_idx_step(b: int, i: int) -> int =
  buf_u64(b, 4376) != 0 ? b :
  (let pos = buf_u64(b, 4384) + i in
   pos >= buf_u64(b, 4264) ? (let _s = buf_set_u64(b, 4376, 1) in b) :
   (let ch = rd_u8(b, 1024 + pos) in
    (ch >= 48 && ch <= 57) ?
      (let _v = buf_set_u64(b, 4368, buf_u64(b, 4368) * 10 + (ch - 48)) in b) :
      (let _s = buf_set_u64(b, 4376, 1) in b)));

/// Helper: check tender keyword match against lowercased url[1024..].
effect(mmap) fn is_tender_host(b: int, ulen: int) -> int =
  let b1 = pat_reset(b) in
  let b1 = pat_q(b1, 111476637577826, 6) in
  let b1 = pat_q(b1, 1919251566, 4) in
  find_pat(b1, 1024, ulen) >= 0 ? 1 :
  (let b2 = pat_reset(b1) in
   let b2 = pat_q(b2, 8388285724468995437, 8) in
   find_pat(b2, 1024, ulen) >= 0 ? 1 :
  (let b3 = pat_reset(b2) in
   let b3 = pat_q(b3, 8030594753801185392, 8) in
   find_pat(b3, 1024, ulen) >= 0 ? 1 :
  (let b4 = pat_reset(b3) in
   let b4 = pat_q(b4, 125848790134635, 6) in
   find_pat(b4, 1024, ulen) >= 0 ? 1 :
  (let b5 = pat_reset(b4) in
   let b5 = pat_q(b5, 29673003305099642, 7) in
   find_pat(b5, 1024, ulen) >= 0 ? 1 :
  (let b6 = pat_reset(b5) in
   let b6 = pat_q(b6, 31371731322236786, 7) in
   let b6 = pat_q(b6, 26482, 2) in
   find_pat(b6, 1024, ulen) >= 0 ? 1 :
  (let b7 = pat_reset(b6) in
   let b7 = pat_q(b7, 7741231884950397555, 8) in
   let b7 = pat_q(b7, 1953718573, 4) in
   find_pat(b7, 1024, ulen) >= 0 ? 1 :
  (let b8 = pat_reset(b7) in
   let b8 = pat_q(b8, 29117745621329268, 7) in
   find_pat(b8, 1024, ulen) >= 0 ? 1 : 0)))))));

/// Classify tab (url at 1024.. len at 4264, ep at 2048.. len at 4432).
/// Outputs: GROUP=<name> RANK=<int> SLOT=<idx> SCORE=<int>\n
effect(mmap, write) fn run_classify(b: int) -> int =
  let ulen = buf_u64(b, 4264) in
  let elen = buf_u64(b, 4432) in
  // Check gemini.google.com
  let bg = pat_reset(b) in
  let bg = pat_q(bg, 7434995957771363687, 8) in
  let bg = pat_q(bg, 8026309974049648495, 8) in
  let bg = pat_q(bg, 109, 1) in
  let is_gem = find_pat(bg, 1024, ulen) >= 0 ? 1 : 0 in
  let b1 = (is_gem == 1) ?
    (let bp = pat_reset(bg) in
     let bp = pat_q(bp, 3110191, 3) in
     let upos = find_pat(bp, 1024, ulen) in
     let _z = buf_set_u64(bp, 4368, 0) in
     let _st = buf_set_u64(bp, 4376, 0) in
     let _up = buf_set_u64(bp, 4384, upos + 3) in
     let bi = upos >= 0 ? iterate(parse_u_idx_step, 8, bp) : bp in
     let idx = buf_u64(bi, 4368) in
     let ba = pat_reset(bi) in
     let ba = pat_q(ba, 128017496498479, 6) in
     let has_agent = find_pat(ba, 1024, ulen) >= 0 ? 1 : 0 in
     let bp2 = pat_reset(ba) in
     let bp2 = pat_q(bp2, 1886413103, 4) in
     let has_app = find_pat(bp2, 1024, ulen) >= 0 ? 1 : 0 in
     let score = has_agent == 1 ? 3 : (has_app == 1 ? 2 : 1) in
     let _g = buf_set_u64(bp2, 4392, 1) in
     let _r = buf_set_u64(bp2, 4400, 10 + idx) in
     let _sl = buf_set_u64(bp2, 4408, idx) in
     let _sc = buf_set_u64(bp2, 4416, score) in
     bp2) :
  // Check chatgpt.com or openai.com
  (let bc = pat_reset(bg) in
   let bc = pat_q(bc, 3347424012679604323, 8) in
   let bc = pat_q(bc, 7171939, 3) in
   let is_cg1 = find_pat(bc, 1024, ulen) >= 0 ? 1 : 0 in
   let bo = pat_reset(bc) in
   let bo = pat_q(bo, 7146765525868441711, 8) in
   let bo = pat_q(bo, 28015, 2) in
   let is_cg2 = find_pat(bo, 1024, ulen) >= 0 ? 1 : 0 in
   (is_cg1 == 1 || is_cg2 == 1) ?
     (let be1 = pat_reset(bo) in
      let be1 = pat_q(be1, 58489707245882, 6) in
      let is_c1 = find_pat(be1, 2048, elen) >= 0 ? 1 : 0 in
      let be2 = pat_reset(be1) in
      let be2 = pat_q(be2, 61788242129210, 6) in
      let is_c2 = find_pat(be2, 2048, elen) >= 0 ? 1 : 0 in
      let rk = is_c1 == 1 ? 21 : (is_c2 == 1 ? 22 : 25) in
      let sl = is_c1 == 1 ? 1 : (is_c2 == 1 ? 2 : 0) in
      let _g = buf_set_u64(be2, 4392, 1) in
      let _r = buf_set_u64(be2, 4400, rk) in
      let _sl = buf_set_u64(be2, 4408, sl) in
      let _sc = buf_set_u64(be2, 4416, 1) in
      be2) :
  // Check play.google.com
  (let bpl = pat_reset(bo) in
   let bpl = pat_q(bpl, 8029750109927468144, 8) in
   let bpl = pat_q(bpl, 30803244232305767, 7) in
   find_pat(bpl, 1024, ulen) >= 0 ?
     (let bdv = pat_reset(bpl) in
      let bdv = pat_q(bdv, 8101813437696664623, 8) in
      let bdv = pat_q(bdv, 796095077, 4) in
      let has_dev = find_pat(bdv, 1024, ulen) >= 0 ? 1 : 0 in
      let _g = buf_set_u64(bdv, 4392, 2) in
      let _r = buf_set_u64(bdv, 4400, 30) in
      let _sl = buf_set_u64(bdv, 4408, 0) in
      let _sc = buf_set_u64(bdv, 4416, has_dev == 1 ? 3 : 1) in
      bdv) :
  // Check accounts.google.com
  (let bac = pat_reset(bpl) in
   let bac = pat_q(bac, 8319395862319162209, 8) in
   let bac = pat_q(bac, 3343197489899464494, 8) in
   let bac = pat_q(bac, 7171939, 3) in
   find_pat(bac, 1024, ulen) >= 0 ?
     (let _g = buf_set_u64(bac, 4392, 2) in
      let _r = buf_set_u64(bac, 4400, 35) in
      let _sl = buf_set_u64(bac, 4408, 0) in
      let _sc = buf_set_u64(bac, 4416, 1) in
      bac) :
  // Check tender hosts
  (is_tender_host(bac, ulen) == 1 ?
     (let _g = buf_set_u64(bac, 4392, 3) in
      let _r = buf_set_u64(bac, 4400, 50) in
      let _sl = buf_set_u64(bac, 4408, 0) in
      let _sc = buf_set_u64(bac, 4416, 1) in
      bac) :
     (let _g = buf_set_u64(bac, 4392, 4) in
      let _r = buf_set_u64(bac, 4400, 70) in
      let _sl = buf_set_u64(bac, 4408, 0) in
      let _sc = buf_set_u64(bac, 4416, 1) in
      bac))))) in
  // Emit: GROUP=<g> RANK=<r> SLOT=<s> SCORE=<sc>\n
  let grp = buf_u64(b1, 4392) in
  let o1 = out_q(b1, 67415237939783, 6) in
  let o2 = grp == 1 ? out_q(o1, 26977, 2) :
           grp == 2 ? out_q(o1, 2036427888, 4) :
           grp == 3 ? out_q(o1, 125779802219892, 6) :
                      out_q(o1, 491327616111, 5) in
  let o3 = out_q(o2, 67393644745248, 6) in
  let o4 = out_uint(o3, buf_u64(o3, 4400)) in
  let o5 = out_q(o4, 67432316949280, 6) in
  let o6 = out_uint(o5, buf_u64(o5, 4408)) in
  let o7 = out_q(o6, 17246193398797088, 7) in
  let o8 = out_uint(o7, buf_u64(o7, 4416)) in
  let o9 = out_ch(o8, 10) in
  let _w = sys_write(1, o9 + 16384, buf_u64(o9, 4208)) in
  0;

/// Find last '/' position in arg1[0..len]; store start index at 4424.
effect(mmap) fn find_base_step(b: int, i: int) -> int =
  i >= buf_u64(b, 4264) ? b :
  (let c = rd_u8(b, i) in
   c == 47 ? (let _s = buf_set_u64(b, 4424, i + 1) in b) : b);

/// Copy sanitized byte i from arg1[base+i], skipping / \ : NUL \r \n and < 32.
/// Leading '.' skipped while out_len (4208) == 0. Capped at 140 bytes.
effect(mmap) fn san_copy_step(b: int, i: int) -> int =
  let base = buf_u64(b, 4424) in
  let flen = buf_u64(b, 4264) in
  let oln = buf_u64(b, 4208) in
  (base + i >= flen || oln >= 140) ? b :
  (let c = rd_u8(b, base + i) in
   (c < 32 || c == 47 || c == 92 || c == 58 || c == 0 || c == 13 || c == 10) ? b :
   (oln == 0 && c == 46) ? b :
   out_ch(b, c));

/// Sanitize filename (arg1[0..len]) with exact parity to _sanitize_filename.
effect(mmap, write) fn run_sanitize(b: int) -> int =
  let _bs = buf_set_u64(b, 4424, 0) in
  let b1 = iterate(find_base_step, buf_u64(b, 4264), b) in
  let b2 = iterate(san_copy_step, buf_u64(b1, 4264), b1) in
  let b3 = buf_u64(b2, 4208) == 0 ?
    (let t = out_q(b2, 7074702434289610869, 8) in out_q(t, 28265, 2)) : b2 in
  let b4 = out_ch(b3, 10) in
  let _w = sys_write(1, b4 + 16384, buf_u64(b4, 4208)) in
  0;

/// Entrypoint: classify <url> <ep> | sanitize <filename>.
effect(mmap, write) fn main() -> int =
  let argc = cli_argc() in
  argc < 3 ? 1 :
  (let b0 = sys_mmap_rw(65536) in
   let c0 = cli_argv_byte(1, 0) in
   // 'c' = classify (argc >= 4)
   c0 == 99 ?
     (argc < 4 ? 1 :
      (let ulen = copy_argv_to(b0, 2, 0, 1000) in
       let _ul = buf_set_u64(b0, 4264, ulen) in
       let elen = copy_argv_to(b0, 3, 2048, 500) in
       let _el = buf_set_u64(b0, 4432, elen) in
       let b1 = iterate(lower_arg1_step, ulen, b0) in
       run_classify(b1))) :
   // 's' = sanitize (argc >= 3)
   c0 == 115 ?
     (let flen = copy_argv_to(b0, 2, 0, 1000) in
      let _fl = buf_set_u64(b0, 4264, flen) in
      run_sanitize(b0)) :
   1);
