/// Pure-GS zero-libc content-addressed GSBI v1 cache & fast lookup (GS-ATLAS-BIN-CACHE).
/// Format GSBI v1: 32B header + N*8B sorted packed entries + raw TSV line pool.
/// Zero .rodata, zero libc, zero python, fn params <= 6, iterate() nargs <= 6, doc_cov=100%.

/// Read one unsigned byte at arena offset off.
effect(mmap) fn gac_rd_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Write one unsigned byte val into arena at byte offset off via RMW u64.
effect(mmap) fn gac_wr_u8(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) << 3 in
  let m = 255 << sh in
  let old = buf_u64(b, a) in
  let _w = buf_set_u64(b, a, (old & (0 - 1 - m)) | ((val & 255) << sh)) in
  b;

/// Read packed line_off (low 32 bits) from an 8-byte GSBI entry.
fn gac_ent_loff(e: int) -> int =
  e & 4294967295;

/// Read packed name_off (bits 32..47) from an 8-byte GSBI entry.
fn gac_ent_noff(e: int) -> int =
  (e >> 32) & 65535;

/// Read packed line_len (bits 48..63) from an 8-byte GSBI entry.
fn gac_ent_llen(e: int) -> int =
  (e >> 48) & 65535;

/// Pack line_off, name_off, and line_len into one 8-byte GSBI entry.
fn gac_ent_pack(loff: int, noff: int, llen: int) -> int =
  (loff & 4294967295) | ((noff & 65535) << 32) | ((llen & 65535) << 48);

/// Append one byte ch to output buffer at arena[18939904 + cur].
effect(mmap) fn gac_out_ch(b: int, ch: int) -> int =
  let cur = buf_u64(b, 0) in
  let _w = gac_wr_u8(b, 18939904 + cur, ch) in
  let _n = buf_set_u64(b, 0, cur + 1) in
  b;

/// Append byte i of packed little-endian qword at arena[8].
effect(mmap) fn gac_out_q_step(b: int, i: int) -> int =
  gac_out_ch(b, (buf_u64(b, 8) >> (i << 3)) & 255);

/// Append n bytes of packed little-endian qword qval to output buffer.
effect(mmap) fn gac_out_q(b: int, qval: int, n: int) -> int =
  let _q = buf_set_u64(b, 8, qval) in
  iterate(gac_out_q_step, n, b);

/// Copy byte i of arena[arena[16] + i] into output buffer.
effect(mmap) fn gac_out_slice_step(b: int, i: int) -> int =
  gac_out_ch(b, gac_rd_u8(b, buf_u64(b, 16) + i));

/// Append arena[off .. off + slen) to output buffer.
effect(mmap) fn gac_out_slice(b: int, off: int, slen: int) -> int =
  slen <= 0 ? b :
  (let _s = buf_set_u64(b, 16, off) in
   iterate(gac_out_slice_step, slen, b));

/// Push one decimal digit onto scratch stack at arena[512..671].
effect(mmap) fn gac_dec_push(b: int, i: int) -> int =
  let v = buf_u64(b, 24) in
  v == 0 ? b :
  (let q = v / 10 in
   let d = v - q * 10 in
   let k = buf_u64(b, 32) in
   let _w = buf_set_u64(b, 512 + k * 8, 48 + d) in
   let _v = buf_set_u64(b, 24, q) in
   let _k = buf_set_u64(b, 32, k + 1) in
   b);

/// Emit one popped decimal digit from scratch stack.
effect(mmap) fn gac_dec_pop(b: int, i: int) -> int =
  let k = buf_u64(b, 32) - 1 - i in
  gac_out_ch(b, buf_u64(b, 512 + k * 8));

/// Append non-negative integer v in decimal to output buffer.
effect(mmap) fn gac_out_dec(b: int, v: int) -> int =
  v == 0 ? gac_out_ch(b, 48) :
  (let _v = buf_set_u64(b, 24, v) in
   let _k = buf_set_u64(b, 32, 0) in
   let b1 = iterate(gac_dec_push, 20, b) in
   iterate(gac_dec_pop, buf_u64(b1, 32), b1));

/// Copy one byte of argv[arena[56]] into arena[arena[40] + i] until NUL.
effect(mmap) fn gac_copy_argv_step(b: int, i: int) -> int =
  buf_u64(b, 64) != i ? b :
  (let ch = cli_argv_byte(buf_u64(b, 56), i) in
   ch == 0 ? b :
   (let _w = gac_wr_u8(b, buf_u64(b, 40) + i, ch) in
    let _l = buf_set_u64(b, 64, i + 1) in
    b));

/// Copy argv[idx] as NUL-terminated string to arena[dst], storing length at arena[64].
effect(mmap) fn gac_copy_argv(b: int, idx: int, dst: int, maxl: int) -> int =
  let _d = buf_set_u64(b, 40, dst) in
  let _m = buf_set_u64(b, 48, maxl) in
  let _i = buf_set_u64(b, 56, idx) in
  let _l = buf_set_u64(b, 64, 0) in
  let b1 = iterate(gac_copy_argv_step, maxl, b) in
  let _z = gac_wr_u8(b1, dst + buf_u64(b1, 64), 0) in
  b1;

/// Perform one read chunk into arena[arena[80]] up to 65536 bytes.
effect(mmap, read) fn gac_slurp_step(b: int, i: int) -> int =
  buf_u64(b, 96) != 0 ? b :
  (let rem = buf_u64(b, 88) in
   rem <= 0 ? (let _d = buf_set_u64(b, 96, 1) in b) :
   (let want = rem > 65536 ? 65536 : rem in
    let got = sys_read(buf_u64(b, 72), b + buf_u64(b, 80), want) in
    got <= 0 ? (let _d = buf_set_u64(b, 96, 1) in b) :
    (let _c = buf_set_u64(b, 80, buf_u64(b, 80) + got) in
     let _r = buf_set_u64(b, 88, rem - got) in
     b)));

/// Read entire file at NUL-terminated path arena[path_off] into arena[dst..dst+cap).
effect(mmap, openat, read, close) fn gac_slurp_file(b: int, path_off: int, dst: int, cap: int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 131072, 0) in
  fd < 0 ? (0 - 1) :
  (let _f = buf_set_u64(b, 72, fd) in
   let _c = buf_set_u64(b, 80, dst) in
   let _r = buf_set_u64(b, 88, cap) in
   let _d = buf_set_u64(b, 96, 0) in
   let b1 = iterate(gac_slurp_step, 512, b) in
   let _cl = sys_close(fd) in
   buf_u64(b1, 80) - dst);

/// Compare byte i of arena[arena[256]+i] and arena[arena[264]+i] into arena[240].
effect(mmap) fn gac_cmp_bytes_step(b: int, i: int) -> int =
  buf_u64(b, 240) != 0 ? b :
  (let ca = gac_rd_u8(b, buf_u64(b, 256) + i) in
   let cb = gac_rd_u8(b, buf_u64(b, 264) + i) in
   ca == cb ? b :
   (let _r = buf_set_u64(b, 240, ca < cb ? 1 : 2) in b));

/// Compare two byte slices; returns 0 (eq), 1 (a<b), or 2 (a>b).
effect(mmap) fn gac_cmp_slices(b: int, aoff: int, alen: int, boff: int, blen: int) -> int =
  let mn = alen < blen ? alen : blen in
  let _r = buf_set_u64(b, 240, 0) in
  let _a = buf_set_u64(b, 256, aoff) in
  let _b = buf_set_u64(b, 264, boff) in
  let b1 = mn > 0 ? iterate(gac_cmp_bytes_step, mn, b) : b in
  let res = buf_u64(b1, 240) in
  res != 0 ? res :
  (alen == blen ? 0 : (alen < blen ? 1 : 2));

/// Advance scan index at arena[248] while byte != tab (9) and < max_end.
effect(mmap) fn gac_find_tab_step(b: int, i: int) -> int =
  buf_u64(b, 240) != 0 ? b :
  (let p = buf_u64(b, 256) + i in
   gac_rd_u8(b, p) == 9 ?
     (let _l = buf_set_u64(b, 248, i) in
      let _d = buf_set_u64(b, 240, 1) in b) :
     b);

/// Compute symbol name length inside a TSV line starting at arena[noff_abs], bounded by rem.
effect(mmap) fn gac_sym_name_len(b: int, noff_abs: int, rem: int) -> int =
  rem <= 0 ? 0 :
  (let _r = buf_set_u64(b, 240, 0) in
   let _l = buf_set_u64(b, 248, rem) in
   let _p = buf_set_u64(b, 256, noff_abs) in
   let b1 = iterate(gac_find_tab_step, rem, b) in
   buf_u64(b1, 248));

/// Compare two packed GSBI entries ea and eb relative to base buffer base_off by (name, line).
effect(mmap) fn gac_cmp_entries(b: int, base_off: int, ea: int, eb: int) -> int =
  let la = gac_ent_loff(ea) in
  let lb = gac_ent_loff(eb) in
  let noa = gac_ent_noff(ea) in
  let nob = gac_ent_noff(eb) in
  let lla = gac_ent_llen(ea) in
  let llb = gac_ent_llen(eb) in
  let nla = gac_sym_name_len(b, base_off + la + noa, lla - noa) in
  let nlb = gac_sym_name_len(b, base_off + lb + nob, llb - nob) in
  let rc = gac_cmp_slices(b, base_off + la + noa, nla, base_off + lb + nob, nlb) in
  rc != 0 ? rc : gac_cmp_slices(b, base_off + la, lla, base_off + lb, llb);

/// Compare entry symbol name against query at arena[1792..1792+qlen).
effect(mmap) fn gac_cmp_entry_query(b: int, base_off: int, e: int, qlen: int) -> int =
  let loff = gac_ent_loff(e) in
  let noff = gac_ent_noff(e) in
  let llen = gac_ent_llen(e) in
  let nlen = gac_sym_name_len(b, base_off + loff + noff, llen - noff) in
  gac_cmp_slices(b, base_off + loff + noff, nlen, 1792, qlen);

/// Emit one TSV line entry (from base_off) into output buffer with trailing newline.
effect(mmap) fn gac_emit_entry_line(b: int, base_off: int, e: int) -> int =
  let loff = gac_ent_loff(e) in
  let llen = gac_ent_llen(e) in
  gac_out_ch(gac_out_slice(b, base_off + loff, llen), 10);

/// Scan up to 1024 bytes of TSV per outer step to record non-comment symbol rows.
effect(mmap) fn gac_parse_tsv_byte(b: int, i: int) -> int =
  let p = buf_u64(b, 112) in
  let tlen = buf_u64(b, 104) in
  p >= tlen ? b :
  (let ch = gac_rd_u8(b, 65536 + p) in
   let _np = buf_set_u64(b, 112, p + 1) in
   ch == 10 ?
     (let ls = buf_u64(b, 128) in
      let ll = buf_u64(b, 136) in
      let noff = buf_u64(b, 144) in
      let td = buf_u64(b, 152) in
      let _rs1 = buf_set_u64(b, 128, p + 1) in
      let _rs2 = buf_set_u64(b, 136, 0) in
      let _rs3 = buf_set_u64(b, 144, 0) in
      let _rs4 = buf_set_u64(b, 152, 0) in
      (ll <= 0 || td == 0 || gac_rd_u8(b, 65536 + ls) == 35 || noff >= ll) ? b :
      (let n = buf_u64(b, 120) in
       n >= 131072 ? b :
       (let _e = buf_set_u64(b, 16842752 + n * 8, gac_ent_pack(ls, noff, ll)) in
        let _nn = buf_set_u64(b, 120, n + 1) in
        b))) :
     (let ll = buf_u64(b, 136) in
      let td = buf_u64(b, 152) in
      let _t = (td == 0 && ch == 9) ?
        (let _nf = buf_set_u64(b, 144, ll + 1) in
         buf_set_u64(b, 152, 1)) : 0 in
      let _ll = buf_set_u64(b, 136, ll + 1) in
      b));

/// Outer chunk loop for TSV line parsing (1024 bytes per step).
effect(mmap) fn gac_parse_tsv_chunk(b: int, i: int) -> int =
  buf_u64(b, 112) >= buf_u64(b, 104) ? b :
  iterate(gac_parse_tsv_byte, 1024, b);

/// Store entry e from the left run into dst[k] and advance i and k.
effect(mmap) fn gac_merge_take_left(b: int, e: int) -> int =
  let k = buf_u64(b, 208) in
  let dst = buf_u64(b, 224) in
  let _w = buf_set_u64(b, dst + k * 8, e) in
  let _i = buf_set_u64(b, 192, buf_u64(b, 192) + 1) in
  let _k = buf_set_u64(b, 208, k + 1) in
  b;

/// Store entry e from the right run into dst[k] and advance j and k.
effect(mmap) fn gac_merge_take_right(b: int, e: int) -> int =
  let k = buf_u64(b, 208) in
  let dst = buf_u64(b, 224) in
  let _w = buf_set_u64(b, dst + k * 8, e) in
  let _j = buf_set_u64(b, 200, buf_u64(b, 200) + 1) in
  let _k = buf_set_u64(b, 208, k + 1) in
  b;

/// Merge one element of [left..mid) and [mid..right) from sort_src_off into sort_dst_off.
effect(mmap) fn gac_merge_elem(b: int, step_i: int) -> int =
  let k = buf_u64(b, 208) in
  let r = buf_u64(b, 184) in
  k >= r ? b :
  (let li = buf_u64(b, 192) in
   let rj = buf_u64(b, 200) in
   let m = buf_u64(b, 176) in
   let src = buf_u64(b, 216) in
   li >= m ? gac_merge_take_right(b, buf_u64(b, src + rj * 8)) :
   (rj >= r ? gac_merge_take_left(b, buf_u64(b, src + li * 8)) :
    (let ea = buf_u64(b, src + li * 8) in
     let eb = buf_u64(b, src + rj * 8) in
     gac_cmp_entries(b, 65536, ea, eb) <= 1 ?
       gac_merge_take_left(b, ea) :
       gac_merge_take_right(b, eb))));

/// Merge one pair of adjacent runs of size sort_width.
effect(mmap) fn gac_merge_run(b: int, run_idx: int) -> int =
  let left = buf_u64(b, 168) in
  let n = buf_u64(b, 120) in
  left >= n ? b :
  (let w = buf_u64(b, 160) in
   let m0 = left + w in
   let m = m0 < n ? m0 : n in
   let r0 = left + w + w in
   let r = r0 < n ? r0 : n in
   let _m = buf_set_u64(b, 176, m) in
   let _r = buf_set_u64(b, 184, r) in
   let _i = buf_set_u64(b, 192, left) in
   let _j = buf_set_u64(b, 200, m) in
   let _k = buf_set_u64(b, 208, left) in
   let b1 = iterate(gac_merge_elem, r - left, b) in
   let _nl = buf_set_u64(b1, 168, r) in
   b1);

/// Execute one pass of bottom-up iterative mergesort over n_entries.
effect(mmap) fn gac_sort_pass_fn(b: int, p: int) -> int =
  let n = buf_u64(b, 120) in
  let w = buf_u64(b, 160) in
  w >= n ? b :
  (let par = buf_u64(b, 232) in
   let src = (par & 1) == 0 ? 16842752 : 17891328 in
   let dst = (par & 1) == 0 ? 17891328 : 16842752 in
   let _s = buf_set_u64(b, 216, src) in
   let _d = buf_set_u64(b, 224, dst) in
   let _l = buf_set_u64(b, 168, 0) in
   let runs = (n + w + w - 1) / (w + w) in
   let b1 = iterate(gac_merge_run, runs, b) in
   let _nw = buf_set_u64(b1, 160, w + w) in
   let _np = buf_set_u64(b1, 232, par + 1) in
   b1);

/// Copy one sorted entry line into the output pool and emit its 8-byte table record.
effect(mmap) fn gac_emit_gsbi_entry(b: int, i: int) -> int =
  let src = (buf_u64(b, 232) & 1) == 0 ? 16842752 : 17891328 in
  let e = buf_u64(b, src + i * 8) in
  let pcur = buf_u64(b, 272) in
  let noff = gac_ent_noff(e) in
  let llen = gac_ent_llen(e) in
  let _w = buf_set_u64(b, 18939904 + 32 + i * 8, gac_ent_pack(pcur, noff, llen)) in
  let _np = buf_set_u64(b, 272, pcur + llen + 1) in
  b;

/// Copy one sorted line's bytes into the output string pool.
effect(mmap) fn gac_emit_gsbi_pool_line(b: int, i: int) -> int =
  let src = (buf_u64(b, 232) & 1) == 0 ? 16842752 : 17891328 in
  let e = buf_u64(b, src + i * 8) in
  gac_emit_entry_line(b, 65536, e);

/// Write bytes of output buffer [18939904..18939904+total) to fd in one call.
effect(openat, write, close) fn gac_write_out_file(b: int, path_off: int, total: int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 131649, 420) in
  fd < 0 ? 1 :
  (let _w = sys_write(fd, b + 18939904, total) in
   let _c = sys_close(fd) in
   0);

/// Build GSBI index from argv[2] (symbols.tsv) and write to argv[3] (out.gsbi).
effect(mmap, openat, read, write, close) fn gac_cmd_build(b: int) -> int =
  let tlen = gac_slurp_file(b, 1280, 65536, 16777216) in
  tlen < 0 ? 1 :
  (let _tl = buf_set_u64(b, 104, tlen) in
   let _p0 = buf_set_u64(b, 112, 0) in
   let _n0 = buf_set_u64(b, 120, 0) in
   let _l0 = buf_set_u64(b, 128, 0) in
   let _ll = buf_set_u64(b, 136, 0) in
   let _nf = buf_set_u64(b, 144, 0) in
   let _td = buf_set_u64(b, 152, 0) in
   let chunks = (tlen + 1023) / 1024 in
   let b1 = chunks > 0 ? iterate(gac_parse_tsv_chunk, chunks, b) : b in
   let n = buf_u64(b1, 120) in
   let _sw = buf_set_u64(b1, 160, 1) in
   let _sp = buf_set_u64(b1, 232, 0) in
   let b2 = n > 1 ? iterate(gac_sort_pass_fn, 18, b1) : b1 in
   let pool_off = 32 + n * 8 in
   let _pcur = buf_set_u64(b2, 272, 0) in
   let b3 = n > 0 ? iterate(gac_emit_gsbi_entry, n, b2) : b2 in
   let pool_len = buf_u64(b3, 272) in
   let _m = buf_set_u64(b3, 18939904, 4294967296 | 1229083463) in
   let _n = buf_set_u64(b3, 18939912, n) in
   let _o = buf_set_u64(b3, 18939920, pool_off) in
   let _pl = buf_set_u64(b3, 18939928, pool_len) in
   let _oc = buf_set_u64(b3, 0, pool_off) in
   let b4 = n > 0 ? iterate(gac_emit_gsbi_pool_line, n, b3) : b3 in
   let total = buf_u64(b4, 0) in
   let rc = gac_write_out_file(b4, 1792, total) in
   rc != 0 ? 1 :
   (let _oc2 = buf_set_u64(b4, 0, 0) in
    let b5 = gac_out_q(b4, 5284202714807554887, 8) in
    let b6 = gac_out_q(b5, 7954799824646128716, 8) in
    let b7 = gac_out_dec(gac_out_q(b6, 67565831942772, 6), n) in
    let b8 = gac_out_q(b7, 17296853162353184, 7) in
    let b9 = gac_out_dec(b8, total) in
    let b10 = gac_out_ch(b9, 10) in
    let _w = sys_write(1, b10 + 18939904, buf_u64(b10, 0)) in
    0));

/// Validate GSBI header at arena[65536] against file size flen; returns 1 if valid.
effect(mmap) fn gac_gsbi_hdr_ok(b: int, flen: int) -> int =
  flen < 32 ? 0 :
  (let mv = buf_u64(b, 65536) in
   let mag = mv & 4294967295 in
   let ver = (mv >> 32) & 4294967295 in
   let n = buf_u64(b, 65544) in
   let poff = buf_u64(b, 65552) in
   let plen = buf_u64(b, 65560) in
   (mag != 1229083463 || ver != 1) ? 0 :
   poff != 32 + n * 8 ? 0 :
   poff + plen > flen ? 0 :
   (let _n = buf_set_u64(b, 280, n) in
    let _o = buf_set_u64(b, 288, poff) in
    let _l = buf_set_u64(b, 296, plen) in
    1));

/// Perform one binary-search step (lower_bound) against query at arena[1792].
effect(mmap) fn gac_bsearch_step(b: int, i: int) -> int =
  let lo = buf_u64(b, 312) in
  let hi = buf_u64(b, 320) in
  lo >= hi ? b :
  (let mid = lo + ((hi - lo) >> 1) in
   let e = buf_u64(b, 65536 + 32 + mid * 8) in
   let pool = 65536 + buf_u64(b, 288) in
   let rc = gac_cmp_entry_query(b, pool, e, buf_u64(b, 304)) in
   rc == 1 ?
     (let _l = buf_set_u64(b, 312, mid + 1) in b) :
     (let _h = buf_set_u64(b, 320, mid) in b));

/// Flagged single match-emission step starting at arena[336]; stops on mismatch.
effect(mmap) fn gac_emit_match_step(b: int, i: int) -> int =
  buf_u64(b, 352) != 0 ? b :
  (let idx = buf_u64(b, 336) in
   idx >= buf_u64(b, 280) ? (let _d = buf_set_u64(b, 352, 1) in b) :
   (let e = buf_u64(b, 65536 + 32 + idx * 8) in
    let pool = 65536 + buf_u64(b, 288) in
    let rc = gac_cmp_entry_query(b, pool, e, buf_u64(b, 304)) in
    rc != 0 ? (let _d = buf_set_u64(b, 352, 1) in b) :
    (let _ni = buf_set_u64(b, 336, idx + 1) in
     let _mc = buf_set_u64(b, 344, buf_u64(b, 344) + 1) in
     gac_emit_entry_line(b, pool, e))));

/// Outer chunk loop emitting all consecutive matching symbol lines (1024 per chunk).
effect(mmap) fn gac_emit_match_chunk(b: int, i: int) -> int =
  buf_u64(b, 352) != 0 ? b : iterate(gac_emit_match_step, 1024, b);

/// Lookup symbol name argv[3] in GSBI index argv[2] via O(log N) binary search.
effect(mmap, openat, read, write, close) fn gac_cmd_lookup(b: int) -> int =
  let qlen = buf_u64(b, 64) in
  let _ql = buf_set_u64(b, 304, qlen) in
  let flen = gac_slurp_file(b, 1280, 65536, 16777216) in
  (flen < 0 || gac_gsbi_hdr_ok(b, flen) == 0) ? 2 :
  (let n = buf_u64(b, 280) in
   let _lo = buf_set_u64(b, 312, 0) in
   let _hi = buf_set_u64(b, 320, n) in
   let b1 = n > 0 ? iterate(gac_bsearch_step, 20, b) : b in
   let pos = buf_u64(b1, 312) in
   let _mi = buf_set_u64(b1, 336, pos) in
   let _mc = buf_set_u64(b1, 344, 0) in
   let _dn = buf_set_u64(b1, 352, 0) in
   let _oc = buf_set_u64(b1, 0, 0) in
   let rem = n - pos in
   let chunks = (rem + 1023) / 1024 in
   let b2 = chunks > 0 ? iterate(gac_emit_match_chunk, chunks, b1) : b1 in
   buf_u64(b2, 344) == 0 ? 1 :
   (let _w = sys_write(1, b2 + 18939904, buf_u64(b2, 0)) in
    0));

/// Verify adjacent sorted pair (i, i+1) inside GSBI index table.
effect(mmap) fn gac_verify_step(b: int, i: int) -> int =
  buf_u64(b, 352) != 0 ? b :
  (let idx = buf_u64(b, 360) in
   let _ni = buf_set_u64(b, 360, idx + 1) in
   idx + 1 >= buf_u64(b, 280) ? b :
   (let ea = buf_u64(b, 65536 + 32 + idx * 8) in
    let eb = buf_u64(b, 65536 + 32 + (idx + 1) * 8) in
    let pool = 65536 + buf_u64(b, 288) in
    let rc = gac_cmp_entries(b, pool, ea, eb) in
    rc == 2 ? (let _bad = buf_set_u64(b, 352, 1) in b) : b));

/// Outer chunk loop for GSBI sort verification (1024 entries per step).
effect(mmap) fn gac_verify_chunk(b: int, i: int) -> int =
  (buf_u64(b, 352) != 0 || buf_u64(b, 360) + 1 >= buf_u64(b, 280)) ? b :
  iterate(gac_verify_step, 1024, b);

/// Verify GSBI file magic, header bounds, and full non-decreasing sort order.
effect(mmap, openat, read, write, close) fn gac_cmd_verify(b: int) -> int =
  let flen = gac_slurp_file(b, 1280, 65536, 16777216) in
  (flen < 0 || gac_gsbi_hdr_ok(b, flen) == 0) ? 2 :
  (let n = buf_u64(b, 280) in
   let _bad = buf_set_u64(b, 352, 0) in
   let _vi = buf_set_u64(b, 360, 0) in
   let chunks = (n + 1023) / 1024 in
   let b1 = n > 1 ? iterate(gac_verify_chunk, chunks, b) : b in
   buf_u64(b1, 352) != 0 ? 1 :
   (let _oc = buf_set_u64(b1, 0, 0) in
    let b2 = gac_out_q(b1, 5928239451754091335, 8) in
    let b3 = gac_out_q(b2, 7286907000789222985, 8) in
    let b4 = gac_out_q(b3, 17296852977349742, 7) in
    let b5 = gac_out_dec(b4, n) in
    let b6 = gac_out_q(b5, 4423772284795188000, 8) in
    let b7 = gac_out_ch(gac_out_ch(b6, 49), 10) in
    let _w = sys_write(1, b7 + 18939904, buf_u64(b7, 0)) in
    0));


/// Mix one 64-bit integer with SplitMix64 avalanche constants.
fn gac_mix64(x: int) -> int =
  let a = (x ^ (x >> 30)) * (0 - 4658895280553007687) in
  let c = (a ^ (a >> 27)) * (0 - 7723592293110705685) in
  c ^ (c >> 31);

/// Fold one 8-byte word at chunk offset into 128-bit hash state (arena[3088..3104]).
effect(mmap) fn gac_hash_word_step(b: int, i: int) -> int =
  let cur = buf_u64(b, 3104) in
  let tot = buf_u64(b, 3080) in
  cur + 8 > tot ? b :
  (let base = buf_u64(b, 3072) in
   let w = buf_u64(b, base + cur) in
   let h0 = gac_mix64(buf_u64(b, 3088) ^ w ^ (cur + 1)) in
   let h1 = gac_mix64(buf_u64(b, 3096) ^ (w + h0) ^ (cur * 31 + 7)) in
   let _a = buf_set_u64(b, 3088, h0) in
   let _b = buf_set_u64(b, 3096, h1) in
   let _c = buf_set_u64(b, 3104, cur + 8) in
   b);

/// Fold up to 1024 8-byte words per chunk iteration.
effect(mmap) fn gac_hash_chunk(b: int, i: int) -> int =
  iterate(gac_hash_word_step, 1024, b);

/// Fold one remaining tail byte into 128-bit hash state.
effect(mmap) fn gac_hash_tail_step(b: int, i: int) -> int =
  let cur = buf_u64(b, 3104) in
  let tot = buf_u64(b, 3080) in
  cur >= tot ? b :
  (let base = buf_u64(b, 3072) in
   let by = gac_rd_u8(b, base + cur) in
   let h0 = gac_mix64(buf_u64(b, 3088) ^ (by + 257) ^ cur) in
   let h1 = gac_mix64(buf_u64(b, 3096) ^ (by * 131 + h0)) in
   let _a = buf_set_u64(b, 3088, h0) in
   let _b = buf_set_u64(b, 3096, h1) in
   let _c = buf_set_u64(b, 3104, cur + 1) in
   b);

/// Compute 128-bit deterministic content hash over arena[base..base+slen) into [3088..3104].
effect(mmap) fn gac_hash_buf(b: int, base: int, slen: int) -> int =
  let _ba = buf_set_u64(b, 3072, base) in
  let _ln = buf_set_u64(b, 3080, slen) in
  let _h0 = buf_set_u64(b, 3088, gac_mix64(slen ^ 305419896)) in
  let _h1 = buf_set_u64(b, 3096, gac_mix64(slen + 2271560481)) in
  let _cu = buf_set_u64(b, 3104, 0) in
  let nwords = slen / 8 in
  let nchunks = (nwords + 1023) / 1024 in
  let b1 = nchunks > 0 ? iterate(gac_hash_chunk, nchunks, b) : b in
  let rem = slen - buf_u64(b1, 3104) in
  let b2 = rem > 0 ? iterate(gac_hash_tail_step, rem, b1) : b1 in
  b2;

/// Write 56-byte GSBC v1 metadata buffer at arena[3200] to path at argv[path_off].
effect(openat, write, close) fn gac_write_meta(b: int, path_off: int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 131649, 384) in
  fd < 0 ? 1 :
  (let _w = sys_write(fd, b + 3200, 56) in
   let _c = sys_close(fd) in
   0);

/// Build GSBI cache from argv[2] (tsv) -> argv[3] (gsbi) and argv[4] (meta).
effect(mmap, openat, read, write, close) fn gac_cmd_build_cache(b: int, quiet: int) -> int =
  let tlen = gac_slurp_file(b, 1280, 65536, 16777216) in
  tlen < 0 ? 1 :
  (let bh = gac_hash_buf(b, 65536, tlen) in
   let th0 = buf_u64(bh, 3088) in
   let th1 = buf_u64(bh, 3096) in
   let _tl = buf_set_u64(bh, 104, tlen) in
   let _p0 = buf_set_u64(bh, 112, 0) in
   let _n0 = buf_set_u64(bh, 120, 0) in
   let _l0 = buf_set_u64(bh, 128, 0) in
   let _ll = buf_set_u64(bh, 136, 0) in
   let _nf = buf_set_u64(bh, 144, 0) in
   let _td = buf_set_u64(bh, 152, 0) in
   let chunks = (tlen + 1023) / 1024 in
   let b1 = chunks > 0 ? iterate(gac_parse_tsv_chunk, chunks, bh) : bh in
   let n = buf_u64(b1, 120) in
   let _sw = buf_set_u64(b1, 160, 1) in
   let _sp = buf_set_u64(b1, 232, 0) in
   let b2 = n > 1 ? iterate(gac_sort_pass_fn, 18, b1) : b1 in
   let pool_off = 32 + n * 8 in
   let _pcur = buf_set_u64(b2, 272, 0) in
   let b3 = n > 0 ? iterate(gac_emit_gsbi_entry, n, b2) : b2 in
   let pool_len = buf_u64(b3, 272) in
   let _m = buf_set_u64(b3, 18939904, 4294967296 | 1229083463) in
   let _n = buf_set_u64(b3, 18939912, n) in
   let _o = buf_set_u64(b3, 18939920, pool_off) in
   let _pl = buf_set_u64(b3, 18939928, pool_len) in
   let _oc = buf_set_u64(b3, 0, pool_off) in
   let b4 = n > 0 ? iterate(gac_emit_gsbi_pool_line, n, b3) : b3 in
   let total = buf_u64(b4, 0) in
   let bg = gac_hash_buf(b4, 18939904, total) in
   let gh0 = buf_u64(bg, 3088) in
   let gh1 = buf_u64(bg, 3096) in
   let _m0 = buf_set_u64(bg, 3200, 211581817671) in
   let _m1 = buf_set_u64(bg, 3208, tlen) in
   let _m2 = buf_set_u64(bg, 3216, th0) in
   let _m3 = buf_set_u64(bg, 3224, th1) in
   let _m4 = buf_set_u64(bg, 3232, total) in
   let _m5 = buf_set_u64(bg, 3240, gh0) in
   let _m6 = buf_set_u64(bg, 3248, gh1) in
   let rc1 = gac_write_out_file(bg, 1792, total) in
   let rc2 = gac_write_meta(bg, 2304) in
   (rc1 != 0 || rc2 != 0) ? 1 :
   (quiet == 1 ? 0 :
    (let _oc2 = buf_set_u64(bg, 0, 0) in
     let b5 = gac_out_q(bg, 5284202714807554887, 8) in
     let b6 = gac_out_q(b5, 7954799824646128716, 8) in
     let b7 = gac_out_dec(gac_out_q(b6, 67565831942772, 6), n) in
     let b8 = gac_out_q(b7, 17296853162353184, 7) in
     let b9 = gac_out_dec(b8, total) in
     let b10 = gac_out_ch(b9, 10) in
     let _w = sys_write(1, b10 + 18939904, buf_u64(b10, 0)) in
     0)));

/// Verify GSBI cache content hashes & header against TSV and GSBC v1 metadata.
effect(mmap, openat, read, write, close) fn gac_cmd_verify_cache(b: int, quiet: int) -> int =
  let mlen = gac_slurp_file(b, 2304, 3200, 128) in
  mlen != 56 ? 1 :
  (buf_u64(b, 3200) != 211581817671 ? 1 :
   (let exp_tlen = buf_u64(b, 3208) in
    let exp_th0 = buf_u64(b, 3216) in
    let exp_th1 = buf_u64(b, 3224) in
    let exp_glen = buf_u64(b, 3232) in
    let exp_gh0 = buf_u64(b, 3240) in
    let exp_gh1 = buf_u64(b, 3248) in
    let tlen = gac_slurp_file(b, 1280, 65536, 16777216) in
    tlen != exp_tlen ? 1 :
    (let bt = gac_hash_buf(b, 65536, tlen) in
     (buf_u64(bt, 3088) != exp_th0 || buf_u64(bt, 3096) != exp_th1) ? 1 :
     (let glen = gac_slurp_file(bt, 1792, 65536, 16777216) in
      glen != exp_glen ? 1 :
      (let bg = gac_hash_buf(bt, 65536, glen) in
       (buf_u64(bg, 3088) != exp_gh0 || buf_u64(bg, 3096) != exp_gh1) ? 1 :
       (gac_gsbi_hdr_ok(bg, glen) == 0 ? 1 :
        (quiet == 1 ? 0 :
         (let _oc = buf_set_u64(bg, 0, 0) in
          let b1 = gac_out_q(bg, 5928239451653428039, 8) in
          let b2 = gac_out_q(b1, 2897553470867017, 7) in
          let _w = sys_write(1, b2 + 18939904, buf_u64(b2, 0)) in
          0))))))));

/// Ensure cache is fresh and untampered; auto-rebuild deterministically if not.
effect(mmap, openat, read, write, close) fn gac_cmd_ensure_cache(b: int) -> int =
  let vrc = gac_cmd_verify_cache(b, 1) in
  vrc == 0 ?
    (let _oc = buf_set_u64(b, 0, 0) in
     let b1 = gac_out_q(b, 4846228750456738631, 8) in
     let b2 = gac_out_q(b1, 2907423490655560, 7) in
     let _w = sys_write(1, b2 + 18939904, buf_u64(b2, 0)) in
     0) :
    (let brc = gac_cmd_build_cache(b, 1) in
     brc != 0 ? 1 :
     (let _oc = buf_set_u64(b, 0, 0) in
      let b1 = gac_out_q(b, 4846228750456738631, 8) in
      let b2 = gac_out_q(b1, 5284202603291297096, 8) in
      let b3 = gac_out_q(b2, 672844, 3) in
      let _w = sys_write(1, b3 + 18939904, buf_u64(b3, 0)) in
      0));

/// Return 1 if argv[1] matches "build".
effect(mmap) fn gac_is_build(b: int) -> int =
  (gac_rd_u8(b, 768) == 98 && gac_rd_u8(b, 769) == 117 && gac_rd_u8(b, 770) == 105 &&
   gac_rd_u8(b, 771) == 108 && gac_rd_u8(b, 772) == 100 && gac_rd_u8(b, 773) == 0) ? 1 : 0;

/// Return 1 if argv[1] matches "verify".
effect(mmap) fn gac_is_verify(b: int) -> int =
  (gac_rd_u8(b, 768) == 118 && gac_rd_u8(b, 769) == 101 && gac_rd_u8(b, 770) == 114 &&
   gac_rd_u8(b, 771) == 105 && gac_rd_u8(b, 772) == 102 && gac_rd_u8(b, 773) == 121 &&
   gac_rd_u8(b, 774) == 0) ? 1 : 0;

/// Return 1 if argv[1] matches "ensure".
effect(mmap) fn gac_is_ensure(b: int) -> int =
  (gac_rd_u8(b, 768) == 101 && gac_rd_u8(b, 769) == 110 && gac_rd_u8(b, 770) == 115 &&
   gac_rd_u8(b, 771) == 117 && gac_rd_u8(b, 772) == 114 && gac_rd_u8(b, 773) == 101 &&
   gac_rd_u8(b, 774) == 0) ? 1 : 0;

/// Return 1 if argv[1] matches "lookup".
effect(mmap) fn gac_is_lookup(b: int) -> int =
  (gac_rd_u8(b, 768) == 108 && gac_rd_u8(b, 769) == 111 && gac_rd_u8(b, 770) == 111 &&
   gac_rd_u8(b, 771) == 107 && gac_rd_u8(b, 772) == 117 && gac_rd_u8(b, 773) == 112 &&
   gac_rd_u8(b, 774) == 0) ? 1 : 0;

/// Emit concise usage message to stderr and return exit code 2.
effect(mmap, write) fn gac_emit_usage(b: int) -> int =
  let _oc = buf_set_u64(b, 0, 0) in
  let b1 = gac_out_q(b, 7431003592361866101, 8) in
  let b2 = gac_out_q(b1, 6877948174361780083, 8) in
  let b3 = gac_out_q(b2, 7521962882069588322, 8) in
  let b4 = gac_out_q(b3, 2661, 2) in
  let _w = sys_write(2, b4 + 18939904, buf_u64(b4, 0)) in
  2;

/// Entrypoint: dispatch build, verify, ensure, or lookup on GSBC v1 cache.
effect(mmap, openat, read, write, close) fn main() -> int =
  let argc = cli_argc() in
  let b0 = sys_mmap_rw(33554432) in
  argc < 4 ? gac_emit_usage(b0) :
  (let b1 = gac_copy_argv(b0, 1, 768, 32) in
   let b2 = gac_copy_argv(b1, 2, 1280, 512) in
   let b3 = gac_copy_argv(b2, 3, 1792, 512) in
   gac_is_lookup(b3) == 1 ? gac_cmd_lookup(b3) :
   (argc < 5 ? gac_emit_usage(b3) :
    (let b4 = gac_copy_argv(b3, 4, 2304, 512) in
     gac_is_build(b4) == 1 ? gac_cmd_build_cache(b4, 0) :
     (gac_is_verify(b4) == 1 ? gac_cmd_verify_cache(b4, 0) :
      (gac_is_ensure(b4) == 1 ? gac_cmd_ensure_cache(b4) : gac_emit_usage(b4))))));
