/// Pure-GS zero-libc roadmap <-> tasks loop validator CLI (v2, 297580).
/// Supports both TSV (skipping `#` / `id\t` headers) and JSONL (`gs_init_lite` output).
/// Accepts statuses OPEN, CLAIMED, DONE, and EMPTY (case-insensitive).
/// Emits explicit diagnostic lines to stderr on every fail-closed RC=1 path.
/// Usage: check <roadmap.{tsv,jsonl}> <tasks.{tsv,jsonl}>
/// Exit: 0 = valid loop state, 1 = error (diagnostic on stderr).
/// Arena layout (1 MiB mmap):
///   0..511           : argv[1] roadmap path (NUL-terminated)
///   512..1023        : argv[2] tasks path (NUL-terminated)
///   1024..2047       : 8-byte aligned scratch state slots
///   4096..20479      : up to 2048 x u64 roadmap rm_id FNV-1a hashes
///   20480..36863     : up to 2048 x u64 active-claimed task_id FNV-1a hashes
///   40960..434175    : roadmap bytes (max 384 KiB)
///   434176..827391   : tasks bytes (max 384 KiB)
///   827392..831487   : formatted stdout/stderr buffer (zero .rodata)

/// Read one byte at arena offset off via u64 load + mask.
effect(mmap) fn rd_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Write one byte at arena offset off via read-modify-write u64.
effect(mmap) fn wr_u8(b: int, off: int, val: int) -> int =
  let w = buf_u64(b, off) in
  let _s = buf_set_u64(b, off, (w & (0 - 256)) | (val & 255)) in
  b;

/// Uppercase ASCII letter ch [a-z] -> [A-Z].
fn up_ch(ch: int) -> int =
  (ch >= 97 && ch <= 122) ? (ch - 32) : ch;

/// Copy one byte of argv[slot 1032] into arena[slot 1024 + i].
effect(mmap) fn copy_argv_step(b: int, i: int) -> int =
  buf_u64(b, 1040) != 0 ? b :
  (let idx = buf_u64(b, 1032) in
   let dst = buf_u64(b, 1024) in
   let ch = cli_argv_byte(idx, i) in
   ch <= 0 ?
     (let _w = wr_u8(b, dst + i, 0) in
      let _d = buf_set_u64(b, 1040, 1) in b) :
     wr_u8(b, dst + i, ch));

/// Copy NUL-terminated CLI argument idx into arena[dst .. dst+maxn].
effect(mmap) fn copy_argv_z(b: int, idx: int, dst: int, maxn: int) -> int =
  let _p0 = buf_set_u64(b, 1024, dst) in
  let _p1 = buf_set_u64(b, 1032, idx) in
  let _p2 = buf_set_u64(b, 1040, 0) in
  iterate(copy_argv_step, maxn, b);

/// Mix one byte of slice starting at slot 1048 into 64-bit FNV-1a hash in slot 1056.
effect(mmap) fn fnv_step(b: int, i: int) -> int =
  let base = buf_u64(b, 1048) in
  let h0 = buf_u64(b, 1056) in
  let _u = buf_set_u64(b, 1056, (h0 ^ rd_u8(b, base + i)) * 1099511628211) in
  b;

/// Compute 64-bit FNV-1a hash of arena[off .. off + slen).
effect(mmap) fn fnv1a_slice(b: int, off: int, slen: int) -> int =
  let _p0 = buf_set_u64(b, 1048, off) in
  let _p1 = buf_set_u64(b, 1056, 14695981039346656037) in
  let b1 = iterate(fnv_step, slen, b) in
  buf_u64(b1, 1056);

/// Find first delimiter byte (slot 1082) from slot 1064 within maxn bytes.
effect(mmap) fn find_delim_step(b: int, i: int) -> int =
  buf_u64(b, 1080) != 0 ? b :
  (let ch = rd_u8(b, buf_u64(b, 1064) + i) in
   ch == buf_u64(b, 1088) ?
     (let _r = buf_set_u64(b, 1072, i) in let _d = buf_set_u64(b, 1080, 1) in b) : b);

/// Return length until delim byte (or maxn if not found) starting at off.
effect(mmap) fn span_until(b: int, off: int, maxn: int, delim: int) -> int =
  let _a = buf_set_u64(b, 1064, off) in
  let _b = buf_set_u64(b, 1072, maxn) in
  let _c = buf_set_u64(b, 1080, 0) in
  let _d = buf_set_u64(b, 1088, delim) in
  let b1 = iterate(find_delim_step, maxn, b) in
  buf_u64(b1, 1072);

/// Return length until tab (9) starting at off.
effect(mmap) fn span_until_tab(b: int, off: int, maxn: int) -> int =
  span_until(b, off, maxn, 9);

/// Return length until newline (10) starting at off.
effect(mmap) fn span_until_nl(b: int, off: int, maxn: int) -> int =
  span_until(b, off, maxn, 10);

/// Return 1 if line at off starts with `#` (35) or `id\t` (105,100,9).
effect(mmap) fn is_hdr_or_cmt(b: int, off: int, llen: int) -> int =
  llen >= 1 && rd_u8(b, off) == 35 ? 1 :
  (llen >= 3 ?
    (rd_u8(b, off) == 105 ? (rd_u8(b, off + 1) == 100 ? (rd_u8(b, off + 2) == 9 ? 1 : 0) : 0) : 0) : 0);

/// Check if slice at [off, off+slen) equals "OPEN" (case-insensitive).
effect(mmap) fn eq_open(b: int, off: int, slen: int) -> int =
  slen != 4 ? 0 :
  (up_ch(rd_u8(b, off)) == 79 ? (up_ch(rd_u8(b, off + 1)) == 80 ? (up_ch(rd_u8(b, off + 2)) == 69 ? (up_ch(rd_u8(b, off + 3)) == 78 ? 1 : 0) : 0) : 0) : 0);

/// Check if slice at [off, off+slen) equals "DONE" (case-insensitive).
effect(mmap) fn eq_done(b: int, off: int, slen: int) -> int =
  slen != 4 ? 0 :
  (up_ch(rd_u8(b, off)) == 68 ? (up_ch(rd_u8(b, off + 1)) == 79 ? (up_ch(rd_u8(b, off + 2)) == 78 ? (up_ch(rd_u8(b, off + 3)) == 69 ? 1 : 0) : 0) : 0) : 0);

/// Check if slice at [off, off+slen) equals "EMPTY" (case-insensitive).
effect(mmap) fn eq_empty(b: int, off: int, slen: int) -> int =
  slen != 5 ? 0 :
  (up_ch(rd_u8(b, off)) == 69 ? (up_ch(rd_u8(b, off + 1)) == 77 ? (up_ch(rd_u8(b, off + 2)) == 80 ?
    (up_ch(rd_u8(b, off + 3)) == 84 ? (up_ch(rd_u8(b, off + 4)) == 89 ? 1 : 0) : 0) : 0) : 0) : 0);

/// Check if slice at [off, off+slen) equals "CLAIMED" (case-insensitive).
effect(mmap) fn eq_claimed(b: int, off: int, slen: int) -> int =
  slen != 7 ? 0 :
  (up_ch(rd_u8(b, off)) == 67 ? (up_ch(rd_u8(b, off + 1)) == 76 ? (up_ch(rd_u8(b, off + 2)) == 65 ?
    (up_ch(rd_u8(b, off + 3)) == 73 ? (up_ch(rd_u8(b, off + 4)) == 77 ? (up_ch(rd_u8(b, off + 5)) == 69 ?
      (up_ch(rd_u8(b, off + 6)) == 68 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0);

/// Search hash target (slot 1160) in table base (slot 1144) of count (slot 1152); sets slot 1168=1 if found.
effect(mmap) fn find_hash_step(b: int, i: int) -> int =
  buf_u64(b, 1168) != 0 ? b :
  (buf_u64(b, buf_u64(b, 1144) + (i << 3)) == buf_u64(b, 1160) ?
     (let _f = buf_set_u64(b, 1168, 1) in b) : b);

/// Return 1 if hash h exists in table at tbl with cnt entries, else 0.
effect(mmap) fn hash_in_table(b: int, tbl: int, cnt: int, h: int) -> int =
  cnt <= 0 ? 0 :
  (let _t = buf_set_u64(b, 1144, tbl) in
   let _c = buf_set_u64(b, 1152, cnt) in
   let _h = buf_set_u64(b, 1160, h) in
   let _f = buf_set_u64(b, 1168, 0) in
   let b1 = iterate(find_hash_step, cnt, b) in
   buf_u64(b1, 1168));

/// Append one byte to output buffer (arena[827392]) using cursor at arena[1400].
effect(mmap) fn out_ch(b: int, ch: int) -> int =
  let pos = buf_u64(b, 1400) in
  let _w = wr_u8(b, 827392 + pos, ch) in
  let _p = buf_set_u64(b, 1400, pos + 1) in
  b;

/// Write short diagnostic code to stderr (fd=2) and return 1.
/// Codes: 1=ARGS 2=OPEN_RM 3=OPEN_TK 4=EMPTY_RM 5=EMPTY_TK 6=BAD_RM 7=BAD_TK 8=DANGLING 9=DUP_CLAIM 10=BAD_STATUS 11=NO_OWNER 12=CAP
effect(mmap, write) fn fail_code(b: int, code: int) -> int =
  let _p = buf_set_u64(b, 1400, 0) in
  let b1 = out_ch(out_ch(b, 69), 95) in
  let b2 =
    code == 1 ? out_ch(out_ch(out_ch(out_ch(b1, 65), 82), 71), 83) :
    code == 2 ? out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 79), 80), 69), 78), 95), 82), 77) :
    code == 3 ? out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 79), 80), 69), 78), 95), 84), 75) :
    code == 4 ? out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 69), 77), 80), 84), 89), 95), 82), 77) :
    code == 5 ? out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 69), 77), 80), 84), 89), 95), 84), 75) :
    code == 6 ? out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 66), 65), 68), 95), 82), 77) :
    code == 7 ? out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 66), 65), 68), 95), 84), 75) :
    code == 8 ? out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 68), 65), 78), 71), 76), 73), 78), 71) :
    code == 9 ? out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 68), 85), 80), 95), 67), 76), 65), 73), 77) :
    code == 10 ? out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 83), 84), 65), 84), 85), 83) :
    code == 11 ? out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 78), 79), 79), 87), 78), 69), 82) :
    out_ch(out_ch(out_ch(b1, 67), 65), 80) in
  let b3 = out_ch(b2, 10) in
  let _wr = sys_write(2, b3 + 827392, buf_u64(b3, 1400)) in
  1;

/// Record error code in slot 1224 and mark done (slot 1216=1).
effect(mmap) fn set_err(b: int, code: int) -> int =
  let _e = buf_set_u64(b, 1224, code) in
  let _d = buf_set_u64(b, 1216, 1) in
  b;

/// Match JSON key needle starting at [off, off+llen) with pattern stored in slots 1304/1312.
/// Specifically searches for `"id":"`, `"roadmap_id":"`, `"status":"`, or `"owner":"`.
effect(mmap) fn match_at(b: int, pos: int, rem: int, kkind: int) -> int =
  kkind == 0 ?
    (rem < 6 ? 0 :
     rd_u8(b, pos) == 34 && rd_u8(b, pos + 1) == 105 && rd_u8(b, pos + 2) == 100 &&
     rd_u8(b, pos + 3) == 34 && rd_u8(b, pos + 4) == 58 && rd_u8(b, pos + 5) == 34 ? 6 : 0) :
  kkind == 1 ?
    (rem < 14 ? 0 :
     rd_u8(b, pos) == 34 && rd_u8(b, pos + 1) == 114 && rd_u8(b, pos + 2) == 111 &&
     rd_u8(b, pos + 3) == 97 && rd_u8(b, pos + 4) == 100 && rd_u8(b, pos + 5) == 109 &&
     rd_u8(b, pos + 6) == 97 && rd_u8(b, pos + 7) == 112 && rd_u8(b, pos + 8) == 95 &&
     rd_u8(b, pos + 9) == 105 && rd_u8(b, pos + 10) == 100 && rd_u8(b, pos + 11) == 34 &&
     rd_u8(b, pos + 12) == 58 && rd_u8(b, pos + 13) == 34 ? 14 : 0) :
  kkind == 2 ?
    (rem < 10 ? 0 :
     rd_u8(b, pos) == 34 && rd_u8(b, pos + 1) == 115 && rd_u8(b, pos + 2) == 116 &&
     rd_u8(b, pos + 3) == 97 && rd_u8(b, pos + 4) == 116 && rd_u8(b, pos + 5) == 117 &&
     rd_u8(b, pos + 6) == 115 && rd_u8(b, pos + 7) == 34 && rd_u8(b, pos + 8) == 58 &&
     rd_u8(b, pos + 9) == 34 ? 10 : 0) :
    (rem < 9 ? 0 :
     rd_u8(b, pos) == 34 && rd_u8(b, pos + 1) == 111 && rd_u8(b, pos + 2) == 119 &&
     rd_u8(b, pos + 3) == 110 && rd_u8(b, pos + 4) == 101 && rd_u8(b, pos + 5) == 114 &&
     rd_u8(b, pos + 6) == 34 && rd_u8(b, pos + 7) == 58 && rd_u8(b, pos + 8) == 34 ? 9 : 0);

/// Scan step for JSON string key (slot 1304=base, 1312=llen, 1320=kkind, 1328=found, 1336=voff, 1344=vlen).
effect(mmap) fn json_find_step(b: int, i: int) -> int =
  buf_u64(b, 1328) != 0 ? b :
  (let base = buf_u64(b, 1304) in
   let llen = buf_u64(b, 1312) in
   let klen = match_at(b, base + i, llen - i, buf_u64(b, 1320)) in
   klen == 0 ? b :
   (let voff = base + i + klen in
    let vlen = span_until(b, voff, (base + llen) - voff, 34) in
    let _f = buf_set_u64(b, 1328, 1) in
    let _o = buf_set_u64(b, 1336, voff) in
    let _l = buf_set_u64(b, 1344, vlen) in b));

/// Extract JSON string field kkind (0=id,1=roadmap_id,2=status,3=owner) into slots 1328/1336/1344.
effect(mmap) fn json_get_field(b: int, off: int, llen: int, kkind: int) -> int =
  let _a = buf_set_u64(b, 1304, off) in
  let _b = buf_set_u64(b, 1312, llen) in
  let _c = buf_set_u64(b, 1320, kkind) in
  let _d = buf_set_u64(b, 1328, 0) in
  let _e = buf_set_u64(b, 1336, 0) in
  let _f = buf_set_u64(b, 1344, 0) in
  let b1 = iterate(json_find_step, llen, b) in
  buf_u64(b1, 1328);

/// Store roadmap hash h into table 4096 (max 2048).
effect(mmap) fn add_rm_hash(b: int, h: int) -> int =
  let cnt = buf_u64(b, 1232) in
  cnt >= 2048 ? set_err(b, 12) :
  (let _s = buf_set_u64(b, 4096 + (cnt << 3), h) in
   let _c = buf_set_u64(b, 1232, cnt + 1) in b);

/// Parse one roadmap line (TSV or JSONL) starting at arena[slot 1200] up to end (slot 1208).
effect(mmap) fn parse_rm_line_step(b: int, i: int) -> int =
  buf_u64(b, 1216) != 0 ? b :
  (let pos = buf_u64(b, 1200) in
   let end = buf_u64(b, 1208) in
   pos >= end ? (let _d = buf_set_u64(b, 1216, 1) in b) :
   (let raw_len = span_until_nl(b, pos, end - pos) in
    let llen = (raw_len > 0 ? (rd_u8(b, pos + raw_len - 1) == 13 ? raw_len - 1 : raw_len) : 0) in
    let _np = buf_set_u64(b, 1200, pos + raw_len + 1) in
    llen == 0 ? b :
    (rd_u8(b, pos) == 123 ?
      (json_get_field(b, pos, llen, 0) == 0 ? set_err(b, 6) :
       (let voff = buf_u64(b, 1336) in
        let vlen = buf_u64(b, 1344) in
        vlen <= 0 ? set_err(b, 6) :
        add_rm_hash(b, fnv1a_slice(b, voff, vlen)))) :
     (is_hdr_or_cmt(b, pos, llen) == 1 ? b :
      (let c0 = span_until_tab(b, pos, llen) in
       (c0 <= 0 ? 1 : (c0 >= llen ? 1 : 0)) != 0 ? set_err(b, 6) :
       add_rm_hash(b, fnv1a_slice(b, pos, c0)))))));

/// Apply validated task status slice (soff, slen) with task hash tid_h and owner length o_len.
effect(mmap) fn apply_task_status(b: int, tid_h: int, soff: int, slen: int, o_len: int) -> int =
  let _tc = buf_set_u64(b, 1240, buf_u64(b, 1240) + 1) in
  eq_open(b, soff, slen) == 1 ?
    (let _o = buf_set_u64(b, 1248, buf_u64(b, 1248) + 1) in b) :
  eq_done(b, soff, slen) == 1 ?
    (let _dn = buf_set_u64(b, 1264, buf_u64(b, 1264) + 1) in b) :
  eq_empty(b, soff, slen) == 1 ? b :
  eq_claimed(b, soff, slen) == 1 ?
    (o_len <= 0 ? set_err(b, 11) :
     (let ccnt = buf_u64(b, 1256) in
      hash_in_table(b, 20480, ccnt, tid_h) != 0 ? set_err(b, 9) :
      ccnt >= 2048 ? set_err(b, 12) :
      (let _cs = buf_set_u64(b, 20480 + (ccnt << 3), tid_h) in
       let _cc = buf_set_u64(b, 1256, ccnt + 1) in b))) :
  set_err(b, 10);

/// Parse one JSONL task line.
effect(mmap) fn parse_task_json(b: int, pos: int, llen: int) -> int =
  json_get_field(b, pos, llen, 0) == 0 ? set_err(b, 7) :
  (let tid_off = buf_u64(b, 1336) in
   let tid_len = buf_u64(b, 1344) in
   tid_len <= 0 ? set_err(b, 7) :
   (let tid_h = fnv1a_slice(b, tid_off, tid_len) in
    json_get_field(b, pos, llen, 1) == 0 ? set_err(b, 7) :
    (let rm_off = buf_u64(b, 1336) in
     let rm_len = buf_u64(b, 1344) in
     rm_len <= 0 ? set_err(b, 7) :
     (let rm_h = fnv1a_slice(b, rm_off, rm_len) in
      hash_in_table(b, 4096, buf_u64(b, 1232), rm_h) == 0 ? set_err(b, 8) :
      (json_get_field(b, pos, llen, 2) == 0 ? set_err(b, 7) :
       (let s_off = buf_u64(b, 1336) in
        let s_len = buf_u64(b, 1344) in
        let _ow = json_get_field(b, pos, llen, 3) in
        let o_len = buf_u64(b, 1328) != 0 ? buf_u64(b, 1344) : 0 in
        apply_task_status(b, tid_h, s_off, s_len, o_len)))))));

/// Parse one task line (TSV or JSONL).
effect(mmap) fn parse_task_line_step(b: int, i: int) -> int =
  buf_u64(b, 1216) != 0 ? b :
  (let pos = buf_u64(b, 1200) in
   let end = buf_u64(b, 1208) in
   pos >= end ? (let _d = buf_set_u64(b, 1216, 1) in b) :
   (let raw_len = span_until_nl(b, pos, end - pos) in
    let llen = (raw_len > 0 ? (rd_u8(b, pos + raw_len - 1) == 13 ? raw_len - 1 : raw_len) : 0) in
    let _np = buf_set_u64(b, 1200, pos + raw_len + 1) in
    llen == 0 ? b :
    (rd_u8(b, pos) == 123 ? parse_task_json(b, pos, llen) :
     (is_hdr_or_cmt(b, pos, llen) == 1 ? b :
      (let t_len = span_until_tab(b, pos, llen) in
       (t_len <= 0 ? 1 : (t_len >= llen ? 1 : 0)) != 0 ? set_err(b, 7) :
       (let p1 = pos + t_len + 1 in
        let r_len = span_until_tab(b, p1, (pos + llen) - p1) in
        (r_len <= 0 ? 1 : ((p1 + r_len) >= (pos + llen) ? 1 : 0)) != 0 ? set_err(b, 7) :
        (let rm_h = fnv1a_slice(b, p1, r_len) in
         hash_in_table(b, 4096, buf_u64(b, 1232), rm_h) == 0 ? set_err(b, 8) :
         (let p2 = p1 + r_len + 1 in
          let s_len = span_until_tab(b, p2, (pos + llen) - p2) in
          (s_len <= 0 ? 1 : ((p2 + s_len) >= (pos + llen) ? 1 : 0)) != 0 ? set_err(b, 7) :
          (let p3 = p2 + s_len + 1 in
           let o_len = (pos + llen) - p3 in
           apply_task_status(b, fnv1a_slice(b, pos, t_len), p2, s_len, o_len))))))))));

/// Extract decimal digits of arena[1416] in reverse into arena[1432+i], count in arena[1424].
effect(mmap) fn dec_div_step(b: int, i: int) -> int =
  let v = buf_u64(b, 1416) in
  (v == 0 ? (i == 0 ? 1 : 0) : 1) == 0 ? b :
  (let cnt = buf_u64(b, 1424) in
   let _d = wr_u8(b, 1432 + cnt, 48 + (v % 10)) in
   let _v = buf_set_u64(b, 1416, v / 10) in
   let _c = buf_set_u64(b, 1424, cnt + 1) in b);

/// Emit extracted decimal digits in forward order into stdout buffer.
effect(mmap) fn dec_emit_step(b: int, i: int) -> int =
  out_ch(b, rd_u8(b, 1432 + (buf_u64(b, 1424) - 1 - i)));

/// Append decimal representation of non-negative integer val to stdout buffer.
effect(mmap) fn out_dec(b: int, val: int) -> int =
  let _v = buf_set_u64(b, 1416, val) in
  let _c = buf_set_u64(b, 1424, 0) in
  let b1 = iterate(dec_div_step, 16, b) in
  iterate(dec_emit_step, buf_u64(b1, 1424), b1);

/// Emit "action=CONTINUE\n" or "action=SPAWN_INNOVATOR\n".
effect(mmap) fn emit_action(b: int, open_cnt: int) -> int =
  let b1 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b, 97), 99), 116), 105), 111), 110), 61) in
  open_cnt > 0 ?
    (let b2 = out_ch(out_ch(out_ch(out_ch(b1, 67), 79), 78), 84) in
     out_ch(out_ch(out_ch(out_ch(out_ch(b2, 73), 78), 85), 69), 10)) :
    (let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 83), 80), 65), 87), 78), 95) in
     let b3 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b2, 73), 78), 78), 79), 86), 65) in
     out_ch(out_ch(out_ch(out_ch(b3, 84), 79), 82), 10));

/// Emit compact loop summary line via single sys_write.
effect(mmap, write) fn emit_summary(b: int) -> int =
  let _p = buf_set_u64(b, 1400, 0) in
  let b1 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b, 108), 111), 111), 112), 95), 99), 104), 101) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 99), 107), 61), 111), 107), 32) in
  let b3 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b2, 114), 111), 97), 100), 109), 97), 112), 61) in
  let b4 = out_ch(out_dec(b3, buf_u64(b3, 1232)), 32) in
  let b5 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b4, 116), 97), 115), 107), 115), 61) in
  let b6 = out_ch(out_dec(b5, buf_u64(b5, 1240)), 32) in
  let b7 = out_ch(out_ch(out_ch(out_ch(out_ch(b6, 111), 112), 101), 110), 61) in
  let b8 = out_ch(out_dec(b7, buf_u64(b7, 1248)), 32) in
  let b9 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b8, 99), 108), 97), 105), 109), 101), 100), 61) in
  let ba = out_ch(out_dec(b9, buf_u64(b9, 1256)), 32) in
  let bb = out_ch(out_ch(out_ch(out_ch(out_ch(ba, 100), 111), 110), 101), 61) in
  let bc = out_ch(out_dec(bb, buf_u64(bb, 1264)), 32) in
  let bd = emit_action(bc, buf_u64(bc, 1248)) in
  let _wr = sys_write(1, bd + 827392, buf_u64(bd, 1400)) in
  0;

/// Entrypoint: read roadmap and tasks (TSV or JSONL), validate loop invariants, emit summary or stderr error.
effect(mmap, openat, read, write, close) fn main() -> int =
  let b0 = sys_mmap_rw(1048576) in
  let argc = cli_argc() in
  argc != 3 ? fail_code(b0, 1) :
  (let b1 = copy_argv_z(b0, 1, 0, 511) in
   let b2 = copy_argv_z(b1, 2, 512, 511) in
   let fdr = sys_openat(0 - 100, b2, 131072, 0) in
   fdr < 0 ? fail_code(b2, 2) :
   (let nr = sys_read(fdr, b2 + 40960, 393216) in
    let _cr = sys_close(fdr) in
    nr <= 0 ? fail_code(b2, 4) :
    (let fdt = sys_openat(0 - 100, b2 + 512, 131072, 0) in
     fdt < 0 ? fail_code(b2, 3) :
     (let nt = sys_read(fdt, b2 + 434176, 393216) in
      let _ct = sys_close(fdt) in
      nt <= 0 ? fail_code(b2, 5) :
      (let _r0 = buf_set_u64(b2, 1200, 40960) in
       let _r1 = buf_set_u64(b2, 1208, 40960 + nr) in
       let _r2 = buf_set_u64(b2, 1216, 0) in
       let _r3 = buf_set_u64(b2, 1224, 0) in
       let _r4 = buf_set_u64(b2, 1232, 0) in
       let _r5 = buf_set_u64(b2, 1240, 0) in
       let _r6 = buf_set_u64(b2, 1248, 0) in
       let _r7 = buf_set_u64(b2, 1256, 0) in
       let _r8 = buf_set_u64(b2, 1264, 0) in
       let br = iterate(parse_rm_line_step, 2060, b2) in
       buf_u64(br, 1224) != 0 ? fail_code(br, buf_u64(br, 1224)) :
       buf_u64(br, 1232) <= 0 ? fail_code(br, 4) :
       (let _t0 = buf_set_u64(br, 1200, 434176) in
        let _t1 = buf_set_u64(br, 1208, 434176 + nt) in
        let _t2 = buf_set_u64(br, 1216, 0) in
        let bt = iterate(parse_task_line_step, 2060, br) in
        buf_u64(bt, 1224) != 0 ? fail_code(bt, buf_u64(bt, 1224)) :
        emit_summary(bt)))))));
