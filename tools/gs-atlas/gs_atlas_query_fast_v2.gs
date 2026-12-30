/// Pure-GS zero-libc v2 FNV-1a bucketed Atlas query CLI (symbol, callers, roadmap, boot).
/// Usage: gs_atlas_query_fast_v2 <symbol|callers|roadmap|boot> [query]
/// Reads /tmp/gs_atlas_fast_idx/{s,c}_XX.tsv and live evolution/atlas-{roadmap.tsv,boot.txt} read-only.
/// Exit: 0=found/ok, 1=miss/missing/tampered, 2=usage.

/// Read one byte from arena[off].
effect(mmap) fn rd_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Write one byte into pre-zeroed arena[off] via 8-byte RMW.
effect(mmap) fn wr_u8_z(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) << 3 in
  let old = buf_u64(b, a) in
  let _w = buf_set_u64(b, a, old | ((val & 255) << sh)) in
  b;

/// Overwrite one byte at arena[off] via masked 8-byte RMW.
effect(mmap) fn wr_u8(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) << 3 in
  let m = (0 - 1) ^ (255 << sh) in
  let old = buf_u64(b, a) & m in
  let _w = buf_set_u64(b, a, old | ((val & 255) << sh)) in
  b;

/// Copy one byte of cli_argv into arena[dst+i], stopping at NUL/EOF.
effect(mmap) fn copy_argv_step(b: int, i: int) -> int =
  buf_u64(b, 304) != 0 ? b :
  (let idx = buf_u64(b, 288) in
   let dst = buf_u64(b, 280) in
   let ch = cli_argv_byte(idx, i) in
   ch <= 0 ?
     (let _l = buf_set_u64(b, 296, i) in
      let _d = buf_set_u64(b, 304, 1) in
      b) :
     wr_u8_z(b, dst + i, ch));

/// Copy NUL-terminated cli_argv(idx) into arena[dst..dst+maxn), length in arena[296].
effect(mmap) fn copy_argv_z(b: int, idx: int, dst: int, maxn: int) -> int =
  let _p0 = buf_set_u64(b, 280, dst) in
  let _p1 = buf_set_u64(b, 288, idx) in
  let _p2 = buf_set_u64(b, 296, maxn) in
  let _p3 = buf_set_u64(b, 304, 0) in
  iterate(copy_argv_step, maxn, b);

/// Parse argv[1] into mode: 0=callers, 1=symbol, 2=roadmap, 3=boot, 9=invalid.
effect(mmap) fn parse_mode(b: int, mlen: int) -> int =
  (mlen == 7 && rd_u8(b, 1024) == 99 && rd_u8(b, 1025) == 97 && rd_u8(b, 1026) == 108 &&
   rd_u8(b, 1027) == 108 && rd_u8(b, 1028) == 101 && rd_u8(b, 1029) == 114 && rd_u8(b, 1030) == 115) ? 0 :
  (mlen == 6 && rd_u8(b, 1024) == 115 && rd_u8(b, 1025) == 121 && rd_u8(b, 1026) == 109 &&
   rd_u8(b, 1027) == 98 && rd_u8(b, 1028) == 111 && rd_u8(b, 1029) == 108) ? 1 :
  (mlen == 7 && rd_u8(b, 1024) == 114 && rd_u8(b, 1025) == 111 && rd_u8(b, 1026) == 97 &&
   rd_u8(b, 1027) == 100 && rd_u8(b, 1028) == 109 && rd_u8(b, 1029) == 97 && rd_u8(b, 1030) == 112) ? 2 :
  (mlen == 4 && rd_u8(b, 1024) == 98 && rd_u8(b, 1025) == 111 && rd_u8(b, 1026) == 111 &&
   rd_u8(b, 1027) == 116) ? 3 :
  9;

/// Return 1 if query equals "OPEN" (case-insensitive ASCII).
effect(mmap) fn is_query_open(b: int, qlen: int) -> int =
  qlen != 4 ? 0 :
  ((rd_u8(b, 512) | 32) == 111 && (rd_u8(b, 513) | 32) == 112 &&
   (rd_u8(b, 514) | 32) == 101 && (rd_u8(b, 515) | 32) == 110) ? 1 : 0;

/// One byte step of 32-bit FNV-1a hash over query bytes at arena[512+i].
effect(mmap) fn fnv32_step(b: int, i: int) -> int =
  let ch = rd_u8(b, 512 + i) in
  let h0 = buf_u64(b, 312) ^ ch in
  let h1 = (h0 * 16777619) & 4294967295 in
  let _u = buf_set_u64(b, 312, h1) in
  b;

/// Compute 32-bit FNV-1a hash of query at arena[512..512+qlen).
effect(mmap) fn calc_fnv32(b: int, qlen: int) -> int =
  let _h = buf_set_u64(b, 312, 2166136261) in
  let b1 = iterate(fnv32_step, qlen, b) in
  buf_u64(b1, 312) & 4294967295;

/// Convert nibble 0..15 to lowercase ASCII hex byte.
fn hex_char(n: int) -> int =
  let v = n & 15 in
  v < 10 ? (48 + v) : (87 + v);

/// Write "/tmp/gs_atlas_fast_idx/{s|c}_XX.tsv\0" into arena[0..32].
effect(mmap) fn build_bucket_path(b: int, mode: int, bkt: int) -> int =
  let _00 = wr_u8_z(b, 0, 47) in
  let _01 = wr_u8_z(b, 1, 116) in
  let _02 = wr_u8_z(b, 2, 109) in
  let _03 = wr_u8_z(b, 3, 112) in
  let _04 = wr_u8_z(b, 4, 47) in
  let _05 = wr_u8_z(b, 5, 103) in
  let _06 = wr_u8_z(b, 6, 115) in
  let _07 = wr_u8_z(b, 7, 95) in
  let _08 = wr_u8_z(b, 8, 97) in
  let _09 = wr_u8_z(b, 9, 116) in
  let _10 = wr_u8_z(b, 10, 108) in
  let _11 = wr_u8_z(b, 11, 97) in
  let _12 = wr_u8_z(b, 12, 115) in
  let _13 = wr_u8_z(b, 13, 95) in
  let _14 = wr_u8_z(b, 14, 102) in
  let _15 = wr_u8_z(b, 15, 97) in
  let _16 = wr_u8_z(b, 16, 115) in
  let _17 = wr_u8_z(b, 17, 116) in
  let _18 = wr_u8_z(b, 18, 95) in
  let _19 = wr_u8_z(b, 19, 105) in
  let _20 = wr_u8_z(b, 20, 100) in
  let _21 = wr_u8_z(b, 21, 120) in
  let _22 = wr_u8_z(b, 22, 47) in
  let _23 = wr_u8_z(b, 23, mode == 1 ? 115 : 99) in
  let _24 = wr_u8_z(b, 24, 95) in
  let _25 = wr_u8_z(b, 25, hex_char(bkt >> 4)) in
  let _26 = wr_u8_z(b, 26, hex_char(bkt & 15)) in
  let _27 = wr_u8_z(b, 27, 46) in
  let _28 = wr_u8_z(b, 28, 116) in
  let _29 = wr_u8_z(b, 29, 115) in
  let _30 = wr_u8_z(b, 30, 118) in
  wr_u8_z(b, 31, 0);

/// Write "/opt/gs-code-live/evolution/atlas-" prefix into arena[0..34].
effect(mmap) fn write_evo_prefix(b: int) -> int =
  let _00 = wr_u8_z(b, 0, 47) in
  let _01 = wr_u8_z(b, 1, 111) in
  let _02 = wr_u8_z(b, 2, 112) in
  let _03 = wr_u8_z(b, 3, 116) in
  let _04 = wr_u8_z(b, 4, 47) in
  let _05 = wr_u8_z(b, 5, 103) in
  let _06 = wr_u8_z(b, 6, 115) in
  let _07 = wr_u8_z(b, 7, 45) in
  let _08 = wr_u8_z(b, 8, 99) in
  let _09 = wr_u8_z(b, 9, 111) in
  let _10 = wr_u8_z(b, 10, 100) in
  let _11 = wr_u8_z(b, 11, 101) in
  let _12 = wr_u8_z(b, 12, 45) in
  let _13 = wr_u8_z(b, 13, 108) in
  let _14 = wr_u8_z(b, 14, 105) in
  let _15 = wr_u8_z(b, 15, 118) in
  let _16 = wr_u8_z(b, 16, 101) in
  let _17 = wr_u8_z(b, 17, 47) in
  let _18 = wr_u8_z(b, 18, 101) in
  let _19 = wr_u8_z(b, 19, 118) in
  let _20 = wr_u8_z(b, 20, 111) in
  let _21 = wr_u8_z(b, 21, 108) in
  let _22 = wr_u8_z(b, 22, 117) in
  let _23 = wr_u8_z(b, 23, 116) in
  let _24 = wr_u8_z(b, 24, 105) in
  let _25 = wr_u8_z(b, 25, 111) in
  let _26 = wr_u8_z(b, 26, 110) in
  let _27 = wr_u8_z(b, 27, 47) in
  let _28 = wr_u8_z(b, 28, 97) in
  let _29 = wr_u8_z(b, 29, 116) in
  let _30 = wr_u8_z(b, 30, 108) in
  let _31 = wr_u8_z(b, 31, 97) in
  let _32 = wr_u8_z(b, 32, 115) in
  wr_u8_z(b, 33, 45);

/// Write "/opt/gs-code-live/evolution/atlas-roadmap.tsv\0" into arena[0..46].
effect(mmap) fn build_roadmap_path(b: int) -> int =
  let b1 = write_evo_prefix(b) in
  let _34 = wr_u8_z(b1, 34, 114) in
  let _35 = wr_u8_z(b1, 35, 111) in
  let _36 = wr_u8_z(b1, 36, 97) in
  let _37 = wr_u8_z(b1, 37, 100) in
  let _38 = wr_u8_z(b1, 38, 109) in
  let _39 = wr_u8_z(b1, 39, 97) in
  let _40 = wr_u8_z(b1, 40, 112) in
  let _41 = wr_u8_z(b1, 41, 46) in
  let _42 = wr_u8_z(b1, 42, 116) in
  let _43 = wr_u8_z(b1, 43, 115) in
  let _44 = wr_u8_z(b1, 44, 118) in
  wr_u8_z(b1, 45, 0);

/// Write "/opt/gs-code-live/evolution/atlas-boot.txt\0" into arena[0..43].
effect(mmap) fn build_boot_path(b: int) -> int =
  let b1 = write_evo_prefix(b) in
  let _34 = wr_u8_z(b1, 34, 98) in
  let _35 = wr_u8_z(b1, 35, 111) in
  let _36 = wr_u8_z(b1, 36, 111) in
  let _37 = wr_u8_z(b1, 37, 116) in
  let _38 = wr_u8_z(b1, 38, 46) in
  let _39 = wr_u8_z(b1, 39, 116) in
  let _40 = wr_u8_z(b1, 40, 120) in
  let _41 = wr_u8_z(b1, 41, 116) in
  wr_u8_z(b1, 42, 0);

/// Read loop step into arena[65536 + total_read].
effect(mmap, read) fn read_chunk_step(b: int, i: int) -> int =
  buf_u64(b, 328) != 0 ? b :
  (let tr = buf_u64(b, 320) in
   let rem = buf_u64(b, 344) - tr in
   rem <= 0 ? (let _d = buf_set_u64(b, 328, 1) in b) :
   (let fd = buf_u64(b, 336) in
    let n = sys_read(fd, b + 65536 + tr, rem) in
    n <= 0 ? (let _d = buf_set_u64(b, 328, 1) in b) :
    (let _t = buf_set_u64(b, 320, tr + n) in b)));

/// Copy one byte from arena[480+i] into output buffer arena[16384+out_len+i].
effect(mmap) fn copy_out_step(b: int, i: int) -> int =
  let src = buf_u64(b, 480) + i in
  let dst = buf_u64(b, 376) + 16384 + i in
  wr_u8(b, dst, rd_u8(b, src));

/// Append bytes arena[start..end) to output buffer arena[16384+out_len].
effect(mmap) fn append_line(b: int, start: int, end: int) -> int =
  let len = end - start in
  let out_len = buf_u64(b, 376) in
  (len <= 0 || out_len + len > 32700) ? b :
  (let _s = buf_set_u64(b, 480, start) in
   let b1 = iterate(copy_out_step, len, b) in
   let _o = buf_set_u64(b1, 376, out_len + len) in
   b1);

/// Emit one ASCII byte to output buffer arena[16384+out_len].
effect(mmap) fn emit_out_byte(b: int, ch: int) -> int =
  let o = buf_u64(b, 376) in
  o >= 32760 ? b :
  (let _w = wr_u8(b, 16384 + o, ch) in
   let _u = buf_set_u64(b, 376, o + 1) in
   b);

/// Collect decimal digits of arena[432] in reverse into arena[456..].
effect(mmap) fn dec_rev_step(b: int, i: int) -> int =
  let v = buf_u64(b, 432) in
  (i > 0 && v == 0) ? b :
  (let d = v - ((v / 10) * 10) in
   let p = buf_u64(b, 448) in
   let _w = wr_u8(b, 456 + p, 48 + d) in
   let _v = buf_set_u64(b, 432, v / 10) in
   let _p = buf_set_u64(b, 448, p + 1) in
   b);

/// Emit collected decimal digits in forward order into output buffer.
effect(mmap) fn dec_fwd_step(b: int, i: int) -> int =
  let p = buf_u64(b, 448) in
  let ch = rd_u8(b, 456 + (p - 1 - i)) in
  emit_out_byte(b, ch);

/// Append unsigned integer val in decimal ASCII to output buffer.
effect(mmap) fn emit_out_u64(b: int, val: int) -> int =
  let _v = buf_set_u64(b, 432, val) in
  let _p = buf_set_u64(b, 448, 0) in
  let b1 = iterate(dec_rev_step, 16, b) in
  let nd = buf_u64(b1, 448) in
  iterate(dec_fwd_step, nd, b1);

/// Append "# showing <hits>/<total>\n" footer for truncated callers output.
effect(mmap) fn emit_showing_footer(b: int, hits: int, total: int) -> int =
  let _0 = emit_out_byte(b, 35) in
  let _1 = emit_out_byte(b, 32) in
  let _2 = emit_out_byte(b, 115) in
  let _3 = emit_out_byte(b, 104) in
  let _4 = emit_out_byte(b, 111) in
  let _5 = emit_out_byte(b, 119) in
  let _6 = emit_out_byte(b, 105) in
  let _7 = emit_out_byte(b, 110) in
  let _8 = emit_out_byte(b, 103) in
  let _9 = emit_out_byte(b, 32) in
  let b1 = emit_out_u64(b, hits) in
  let _s = emit_out_byte(b1, 47) in
  let b2 = emit_out_u64(b1, total) in
  emit_out_byte(b2, 10);

/// Append "# boot <emitted>/<total> B\n" footer when boot output is capped.
effect(mmap) fn emit_boot_footer(b: int, emitted: int, total: int) -> int =
  let _0 = emit_out_byte(b, 35) in
  let _1 = emit_out_byte(b, 32) in
  let _2 = emit_out_byte(b, 98) in
  let _3 = emit_out_byte(b, 111) in
  let _4 = emit_out_byte(b, 111) in
  let _5 = emit_out_byte(b, 116) in
  let _6 = emit_out_byte(b, 32) in
  let b1 = emit_out_u64(b, emitted) in
  let _s = emit_out_byte(b1, 47) in
  let b2 = emit_out_u64(b1, total) in
  let _sp = emit_out_byte(b2, 32) in
  let _B = emit_out_byte(b2, 66) in
  emit_out_byte(b2, 10);

/// Verify query bytes arena[512..512+qlen) match arena[416+i].
effect(mmap) fn eq_q_step(b: int, i: int) -> int =
  buf_u64(b, 440) != 0 ? b :
  (rd_u8(b, buf_u64(b, 416) + i) != rd_u8(b, 512 + i) ?
    (let _f = buf_set_u64(b, 440, 1) in b) :
    b);

/// Fast check: 1-instruction qword0 compare when qlen>=8, else byte checks.
effect(mmap) fn match_query_at(b: int, pos: int, qlen: int) -> int =
  (qlen >= 8 ? (buf_u64(b, pos) != buf_u64(b, 504)) : (rd_u8(b, pos) != buf_u64(b, 472))) ? 0 :
  rd_u8(b, pos + qlen - 1) != buf_u64(b, 496) ? 0 :
  (qlen >= 8 && qlen <= 8) ? 1 :
  (let _p = buf_set_u64(b, 416, pos) in
   let _f = buf_set_u64(b, 440, 0) in
   let b1 = iterate(eq_q_step, qlen, b) in
   buf_u64(b1, 440) == 0 ? 1 : 0);

/// At a tab byte pos, test if "\t" + query + ("\t" or (callers && "\n")) matches.
effect(mmap) fn check_tab_match(b: int, pos: int, end: int, qlen: int) -> int =
  let aft = pos + 1 + qlen in
  aft >= end ? 0 :
  (let tc = rd_u8(b, aft) in
   let mode = buf_u64(b, 272) in
   let ok_term = (tc == 9 || (mode == 0 && tc == 10)) ? 1 : 0 in
   ok_term == 0 ? 0 : match_query_at(b, pos + 1, qlen));

/// Find line start scanning backward from pos (at most 1024 bytes).
effect(mmap) fn rfind_nl_step(b: int, i: int) -> int =
  buf_u64(b, 440) != 0 ? b :
  (let p = buf_u64(b, 416) - i in
   p <= 65536 ?
     (let _ls = buf_set_u64(b, 392, 65536) in let _f = buf_set_u64(b, 440, 1) in b) :
   rd_u8(b, p - 1) == 10 ?
     (let _ls = buf_set_u64(b, 392, p) in let _f = buf_set_u64(b, 440, 1) in b) :
     b);

/// Find line end scanning forward from pos (at most 1024 bytes).
effect(mmap) fn ffind_nl_step(b: int, i: int) -> int =
  buf_u64(b, 440) != 0 ? b :
  (let p = buf_u64(b, 416) + i in
   let end = buf_u64(b, 352) in
   p >= end ?
     (let _le = buf_set_u64(b, 400, end) in let _f = buf_set_u64(b, 440, 1) in b) :
   rd_u8(b, p) == 10 ?
     (let _le = buf_set_u64(b, 400, p + 1) in let _f = buf_set_u64(b, 440, 1) in b) :
     b);

/// Return nonzero if 8-byte word w contains byte value 0x09 (tab) or 0x0A (newline).
fn swar_has_tab_or_nl(w: int) -> int =
  let lo = 72340172838076673 in
  let hi = 0 - 9187201950435737472 in
  let xt = w ^ 651061555542690057 in
  let xn = w ^ 723401728380766730 in
  let mt = (xt - lo) & ((0 - 1) ^ xt) & hi in
  let mn = (xn - lo) & ((0 - 1) ^ xn) & hi in
  (mt | mn) != 0 ? 1 : 0;

/// Return nonzero if 8-byte word w contains byte q0 (ultra-rare filter for callers fast path).
fn swar_has_byte(w: int, pat: int) -> int =
  let lo = 72340172838076673 in
  let hi = 0 - 9187201950435737472 in
  let x = w ^ pat in
  ((x - lo) & ((0 - 1) ^ x) & hi) != 0 ? 1 : 0;

/// At candidate byte pos matching q0, verify preceding '\t' and record exact match line.
effect(mmap) fn callers_hit_at(b: int, pos: int) -> int =
  pos <= 65536 ? b :
  rd_u8(b, pos - 1) != 9 ? b :
  (let qlen = buf_u64(b, 264) in
   let end = buf_u64(b, 352) in
   let aft = pos + qlen in
   aft >= end ? b :
   (let tc = rd_u8(b, aft) in
    (tc != 9 && tc != 10) ? b :
    (match_query_at(b, pos, qlen) == 0 ? b :
     (let _p0 = buf_set_u64(b, 416, pos) in
      let _f0 = buf_set_u64(b, 440, 0) in
      let b1 = iterate(rfind_nl_step, 1024, b) in
      let ls = buf_u64(b1, 392) in
      ls == buf_u64(b1, 488) ? b1 :
      (let _dedup = buf_set_u64(b1, 488, ls) in
       let _p1 = buf_set_u64(b1, 416, aft) in
       let _f1 = buf_set_u64(b1, 440, 0) in
       let b2 = iterate(ffind_nl_step, 1024, b1) in
       let le = buf_u64(b2, 400) in
       let tot = buf_u64(b2, 368) + 1 in
       let _ut = buf_set_u64(b2, 368, tot) in
       let hits = buf_u64(b2, 360) in
       hits < 5 ?
         (let b3 = append_line(b2, ls, le) in
          let _uh = buf_set_u64(b3, 360, hits + 1) in
          b3) :
         b2)))));

/// Check 8 bytes of a word that passed SWAR filter for callers mode.
effect(mmap) fn callers_word8(b: int, base: int) -> int =
  let q0 = buf_u64(b, 472) in
  let b0 = rd_u8(b, base) == q0 ? callers_hit_at(b, base) : b in
  let b1 = rd_u8(b0, base + 1) == q0 ? callers_hit_at(b0, base + 1) : b0 in
  let b2 = rd_u8(b1, base + 2) == q0 ? callers_hit_at(b1, base + 2) : b1 in
  let b3 = rd_u8(b2, base + 3) == q0 ? callers_hit_at(b2, base + 3) : b2 in
  let b4 = rd_u8(b3, base + 4) == q0 ? callers_hit_at(b3, base + 4) : b3 in
  let b5 = rd_u8(b4, base + 5) == q0 ? callers_hit_at(b4, base + 5) : b4 in
  let b6 = rd_u8(b5, base + 6) == q0 ? callers_hit_at(b5, base + 6) : b5 in
  rd_u8(b6, base + 7) == q0 ? callers_hit_at(b6, base + 7) : b6;

/// Fast callers scan step: SWAR-filter for query[0] byte (skips ~85%+ of words outright!).
effect(mmap) fn scan_callers_step(b: int, i: int) -> int =
  let base = 65536 + (i << 3) in
  let w = buf_u64(b, base) in
  swar_has_byte(w, buf_u64(b, 464)) == 0 ? b : callers_word8(b, base);

/// At candidate byte pos matching q0 in roadmap, verify line-start/tab boundary and exact match.
effect(mmap) fn roadmap_hit_at(b: int, pos: int) -> int =
  let qlen = buf_u64(b, 264) in
  let end = buf_u64(b, 352) in
  let is_op = buf_u64(b, 424) in
  let at_bol = pos == 65536 ? 1 : (rd_u8(b, pos - 1) == 10 ? 1 : 0) in
  let at_tab = (pos > 65536 && rd_u8(b, pos - 1) == 9) ? 1 : 0 in
  ((is_op == 1 && at_tab == 0) || (is_op == 0 && at_bol == 0 && at_tab == 0)) ? b :
  (let aft = pos + qlen in
   aft >= end ? b :
   rd_u8(b, aft) != 9 ? b :
   (match_query_at(b, pos, qlen) == 0 ? b :
    (let _p0 = buf_set_u64(b, 416, pos) in
     let _f0 = buf_set_u64(b, 440, 0) in
     let b1 = iterate(rfind_nl_step, 1024, b) in
     let ls = buf_u64(b1, 392) in
     ls == buf_u64(b1, 488) ? b1 :
     (let _dedup = buf_set_u64(b1, 488, ls) in
      let _p1 = buf_set_u64(b1, 416, aft) in
      let _f1 = buf_set_u64(b1, 440, 0) in
      let b2 = iterate(ffind_nl_step, 1024, b1) in
      let le = buf_u64(b2, 400) in
      let tot = buf_u64(b2, 368) + 1 in
      let _ut = buf_set_u64(b2, 368, tot) in
      let hits = buf_u64(b2, 360) in
      hits < 5 ?
        (let b3 = append_line(b2, ls, le) in
         let _uh = buf_set_u64(b3, 360, hits + 1) in
         (hits + 1) >= 5 ? (let _d = buf_set_u64(b3, 384, 1) in b3) : b3) :
        b2))));

/// Check 8 bytes of a word that passed SWAR filter for roadmap mode.
effect(mmap) fn roadmap_word8(b: int, base: int) -> int =
  let q0 = buf_u64(b, 472) in
  let b0 = rd_u8(b, base) == q0 ? roadmap_hit_at(b, base) : b in
  let b1 = (buf_u64(b0, 384) == 0 && rd_u8(b0, base + 1) == q0) ? roadmap_hit_at(b0, base + 1) : b0 in
  let b2 = (buf_u64(b1, 384) == 0 && rd_u8(b1, base + 2) == q0) ? roadmap_hit_at(b1, base + 2) : b1 in
  let b3 = (buf_u64(b2, 384) == 0 && rd_u8(b2, base + 3) == q0) ? roadmap_hit_at(b2, base + 3) : b2 in
  let b4 = (buf_u64(b3, 384) == 0 && rd_u8(b3, base + 4) == q0) ? roadmap_hit_at(b3, base + 4) : b3 in
  let b5 = (buf_u64(b4, 384) == 0 && rd_u8(b4, base + 5) == q0) ? roadmap_hit_at(b4, base + 5) : b4 in
  let b6 = (buf_u64(b5, 384) == 0 && rd_u8(b5, base + 6) == q0) ? roadmap_hit_at(b5, base + 6) : b5 in
  (buf_u64(b6, 384) == 0 && rd_u8(b6, base + 7) == q0) ? roadmap_hit_at(b6, base + 7) : b6;

/// Fast roadmap scan step: SWAR-filter for query[0] byte (skips ~95%+ of words!).
effect(mmap) fn scan_roadmap_step(b: int, i: int) -> int =
  buf_u64(b, 384) != 0 ? b :
  (let base = 65536 + (i << 3) in
   let w = buf_u64(b, base) in
   swar_has_byte(w, buf_u64(b, 464)) == 0 ? b : roadmap_word8(b, base));

/// At a newline, commit/reset current line state (symbol & roadmap modes).
effect(mmap) fn finish_line(b: int, pos: int) -> int =
  let m = buf_u64(b, 408) in
  let ls = buf_u64(b, 392) in
  let _ls = buf_set_u64(b, 392, pos + 1) in
  let _rm = buf_set_u64(b, 408, 0) in
  m == 0 ? b :
    (let tot = buf_u64(b, 368) + 1 in
     let _ut = buf_set_u64(b, 368, tot) in
     let hits = buf_u64(b, 360) in
     hits < 5 ?
       (let b2 = append_line(b, ls, pos + 1) in
        let _uh = buf_set_u64(b2, 360, hits + 1) in
        (hits + 1) >= 5 ? (let _d = buf_set_u64(b2, 384, 1) in b2) : b2) :
       b);

/// Process a single byte at pos during symbol/roadmap scan.
effect(mmap) fn handle_byte(b: int, pos: int) -> int =
  buf_u64(b, 384) != 0 ? b :
  (let end = buf_u64(b, 352) in
   pos >= end ? b :
   (let ch = rd_u8(b, pos) in
    ch == 10 ? finish_line(b, pos) :
    (ch != 9 || buf_u64(b, 408) != 0) ? b :
      (check_tab_match(b, pos, end, buf_u64(b, 264)) == 1 ?
        (let _m = buf_set_u64(b, 408, 1) in b) :
        (buf_u64(b, 272) == 2 && buf_u64(b, 424) == 0 &&
         (pos - buf_u64(b, 392)) == buf_u64(b, 264) &&
         match_query_at(b, buf_u64(b, 392), buf_u64(b, 264)) == 1 ?
           (let _m = buf_set_u64(b, 408, 1) in b) :
           b))));

/// Process 8 bytes of a word containing at least one tab or newline.
effect(mmap) fn handle_word8(b: int, base: int) -> int =
  let b1 = handle_byte(b, base) in
  let b2 = handle_byte(b1, base + 1) in
  let b3 = handle_byte(b2, base + 2) in
  let b4 = handle_byte(b3, base + 3) in
  let b5 = handle_byte(b4, base + 4) in
  let b6 = handle_byte(b5, base + 5) in
  let b7 = handle_byte(b6, base + 6) in
  handle_byte(b7, base + 7);

/// SWAR 8-byte/step scan over loaded symbol/roadmap buffer.
effect(mmap) fn scan_word_step(b: int, i: int) -> int =
  buf_u64(b, 384) != 0 ? b :
  (let base = 65536 + (i << 3) in
   let w = buf_u64(b, base) in
   swar_has_tab_or_nl(w) == 0 ? b : handle_word8(b, base));

/// Execute SWAR O(N) query against loaded bucket/roadmap buffer.
effect(mmap, write) fn run_query(b: int, total_read: int, mode: int) -> int =
  let _se = buf_set_u64(b, 352, 65536 + total_read) in
  let _ls = buf_set_u64(b, 392, 65536) in
  let _m = buf_set_u64(b, 408, 0) in
  let _h = buf_set_u64(b, 360, 0) in
  let _t = buf_set_u64(b, 368, 0) in
  let _o = buf_set_u64(b, 376, 0) in
  let _d = buf_set_u64(b, 384, 0) in
  let _dd = buf_set_u64(b, 488, 0) in
  let qlen = buf_u64(b, 264) in
  let q0 = rd_u8(b, 512) in
  let _q0 = buf_set_u64(b, 472, q0) in
  let _p0 = buf_set_u64(b, 464, q0 * 72340172838076673) in
  let _ql = buf_set_u64(b, 496, rd_u8(b, 512 + qlen - 1)) in
  let _qw = buf_set_u64(b, 504, buf_u64(b, 512)) in
  let nwords = (total_read + 7) >> 3 in
  let b1 = mode == 0 ? iterate(scan_callers_step, nwords, b) : (mode == 2 ? iterate(scan_roadmap_step, nwords, b) : iterate(scan_word_step, nwords, b)) in
  let hits = buf_u64(b1, 360) in
  let tot = buf_u64(b1, 368) in
  let b2 = (mode == 0 && tot > hits) ? emit_showing_footer(b1, hits, tot) : b1 in
  let out_len = buf_u64(b2, 376) in
  let _wr = out_len > 0 ? sys_write(1, b2 + 16384, out_len) : 0 in
  tot > 0 ? 0 : 1;

/// Boot scan step: collect up to 5 lines capped at 720 B.
effect(mmap) fn boot_scan_step(b: int, i: int) -> int =
  buf_u64(b, 384) != 0 ? b :
  (let pos = 65536 + i in
   rd_u8(b, pos) != 10 ? b :
     (let ls = buf_u64(b, 392) in
      let len = (pos + 1) - ls in
      let emitted = buf_u64(b, 376) in
      let hits = buf_u64(b, 360) in
      (emitted + len > 720 && emitted > 0) ?
        (let _d = buf_set_u64(b, 384, 1) in b) :
        (let _ls = buf_set_u64(b, 392, pos + 1) in
         let b1 = append_line(b, ls, pos + 1) in
         let _uh = buf_set_u64(b1, 360, hits + 1) in
         (hits + 1) >= 5 ? (let _d = buf_set_u64(b1, 384, 1) in b1) : b1)));

/// Execute compact boot subcommand (max 5 lines, max 720 B).
effect(mmap, write) fn run_boot(b: int, total_read: int) -> int =
  let _ls = buf_set_u64(b, 392, 65536) in
  let _h = buf_set_u64(b, 360, 0) in
  let _o = buf_set_u64(b, 376, 0) in
  let _d = buf_set_u64(b, 384, 0) in
  let b1 = iterate(boot_scan_step, total_read, b) in
  let emitted = buf_u64(b1, 376) in
  let b2 = emitted < total_read ? emit_boot_footer(b1, emitted, total_read) : b1 in
  let out_len = buf_u64(b2, 376) in
  let _wr = out_len > 0 ? sys_write(1, b2 + 16384, out_len) : 0 in
  0;

/// CLI entrypoint: gs_atlas_query_fast_v2 <symbol|callers|roadmap|boot> [query].
effect(mmap, openat, read, close, write) fn main() -> int =
  let argc = cli_argc() in
  argc < 2 ? 2 :
  argc > 3 ? 2 :
  (let b0 = sys_mmap_rw(4194304) in
   let b1 = copy_argv_z(b0, 1, 1024, 31) in
   let mlen = buf_u64(b1, 296) in
   let mode = parse_mode(b1, mlen) in
   mode == 9 ? 2 :
   (mode == 3 && argc != 2) ? 2 :
   (mode != 3 && argc != 3) ? 2 :
   (let _m = buf_set_u64(b1, 272, mode) in
    let _cap = buf_set_u64(b1, 344, 4128768) in
    mode == 3 ?
      (let b2 = build_boot_path(b1) in
       let fd = sys_openat(0 - 100, b2, 131072, 0) in
       fd < 0 ? 1 :
       (let _fd = buf_set_u64(b2, 336, fd) in
        let _tr = buf_set_u64(b2, 320, 0) in
        let _rd = buf_set_u64(b2, 328, 0) in
        let b3 = iterate(read_chunk_step, 16, b2) in
        let _cl = sys_close(fd) in
        let total_read = buf_u64(b3, 320) in
        total_read <= 0 ? 1 : run_boot(b3, total_read))) :
    (let b2 = copy_argv_z(b1, 2, 512, 255) in
     let qlen = buf_u64(b2, 296) in
     qlen <= 0 ? 2 :
     (let _q = buf_set_u64(b2, 264, qlen) in
      let is_op = (mode == 2 && is_query_open(b2, qlen) == 1) ? 1 : 0 in
      let _op = buf_set_u64(b2, 424, is_op) in
      let b3 = mode == 2 ? build_roadmap_path(b2) : build_bucket_path(b2, mode, calc_fnv32(b2, qlen) & 255) in
      let fd = sys_openat(0 - 100, b3, 131072, 0) in
      fd < 0 ? 1 :
      (let _fd = buf_set_u64(b3, 336, fd) in
       let _tr = buf_set_u64(b3, 320, 0) in
       let _rd = buf_set_u64(b3, 328, 0) in
       let b4 = iterate(read_chunk_step, 64, b3) in
       let _cl = sys_close(fd) in
       let total_read = buf_u64(b4, 320) in
       total_read <= 0 ? 1 : run_query(b4, total_read, mode))))));
