// tools/gs-fleet-monitor/gs_unit_drift.gs
// Canonical pure-GS zero-libc systemd unit drift detector.
// Salt: 131811 (GS-CANON-LIVE-UNIT-DRIFT-CHECKER-PURE-GS-V1)
//
// Compares declared KEY=VALUE contract (concatenated repo unit + drop-ins;
// last occurrence wins) against live `systemctl show` output across 8 keys:
//   0: ExecStartPre
//   1: ExecStart
//   2: ProtectSystem
//   3: ProtectHome
//   4: ReadWritePaths
//   5: LimitNOFILE
//   6: MemoryMax
//   7: RuntimeDirectoryPreserve
//
// Normalizes boolean synonyms (yes==true, no==false) and extracts `argv[]=`
// from systemd braced ExecStart/ExecStartPre values automatically.
//
// Exit codes (fail-closed):
//   0 = GS_UNIT_DRIFT=OK (or --selftest PASS)
//   1 = usage or file open error
//   2 = GS_UNIT_DRIFT=FAIL (drift detected or --selftest FAIL)
//
// Usage:
//   gs_unit_drift.elf --selftest
//   gs_unit_drift.elf <declared_kv_file> <live_kv_file>

/// Opens a file path read-only with raw Linux openat syscall.
effect(openat) fn ud_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Reads bytes from a file descriptor into a buffer.
effect(read)   fn ud_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Writes bytes from a buffer to a file descriptor.
effect(write)  fn ud_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Closes an open file descriptor.
effect(close)  fn ud_close(fd:int) -> int = sys_close(fd);
/// Allocates an anonymous read-write memory mapping.
effect(mmap)   fn ud_mmap_rw(n:int) -> int = sys_mmap_rw(n);

/// Writes a byte to a buffer with bounds safety.
effect(mmap) fn ud_cb(p:int, i:int) -> int = buf_byte(p, i) & 255;

/// Stores a byte value at buffer offset.
effect(mmap) fn ud_put(p:int, i:int, b:int) -> int =
  let _w = buf_set_byte(p, i, b & 255) in (_w & 0);

// Store 8-bit ASCII byte helper
/// Stores a 64-bit unsigned integer into the buffer in little-endian.
effect(mmap) fn ud_put_u64(p:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(p, off + 0, v & 255) in
  let _1 = buf_set_byte(p, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(p, off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(p, off + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(p, off + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(p, off + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(p, off + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(p, off + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

/// Reads a 64-bit unsigned integer from the buffer in little-endian.
effect(mmap) fn ud_get_u64(p:int, off:int) -> int =
  (ud_cb(p, off + 0)) |
  (ud_cb(p, off + 1) << 8) |
  (ud_cb(p, off + 2) << 16) |
  (ud_cb(p, off + 3) << 24) |
  (ud_cb(p, off + 4) << 32) |
  (ud_cb(p, off + 5) << 40) |
  (ud_cb(p, off + 6) << 48) |
  (ud_cb(p, off + 7) << 56);

/// Appends a single raw byte to the output buffer.
effect(mmap, write) fn ud_emit_b(p:int, n:int) -> int =
  let _w = ud_write(1, p, n) in (_w & 0);

/// Appends a single ASCII character to the output buffer.
effect(mmap, write) fn ud_emit_c(tmp:int, c:int) -> int =
  let _p = ud_put(tmp, 0, c) in ud_emit_b(tmp, 1);

/// Appends a single decimal digit character to the output buffer.
effect(mmap, write) fn ud_emit_digit(tmp:int, d:int) -> int =
  ud_emit_c(tmp, 48 + (d & 15));

// Copy literal string into buffer using 8-char chunks is verbose; write byte helper
/// Returns 1 if the byte is ASCII whitespace.
effect(mmap) fn ud_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

/// Compares one byte position between memory slice and literal.
effect(mmap) fn ud_match_str_step(acc:int, i:int, ctx:int) -> int =
  acc == 0 ? 0 :
  (let p1 = ud_get_u64(ctx, 0) in
   let o1 = ud_get_u64(ctx, 8) in
   let p2 = ud_get_u64(ctx, 16) in
   let o2 = ud_get_u64(ctx, 24) in
   ud_cb(p1, o1 + i) == ud_cb(p2, o2 + i) ? 1 : 0);

/// Returns 1 if two memory slices of length n are equal.
effect(mmap) fn ud_mem_eq(p1:int, o1:int, p2:int, o2:int, n:int, ctx:int) -> int =
  let _0 = ud_put_u64(ctx, 0, p1) in
  let _1 = ud_put_u64(ctx, 8, o1) in
  let _2 = ud_put_u64(ctx, 16, p2) in
  let _3 = ud_put_u64(ctx, 24, o2) in
  n == 0 ? 1 : iterate(ud_match_str_step, n, 1, ctx + ((_0 + _1 + _2 + _3) & 0));

// Normalize boolean yes->true (len=4), no->false (len=5)
// Returns 1 if buf[off..off+len] == "yes" or "true"
/// Checks whether a token slice represents boolean true.
effect(mmap) fn ud_is_true_tok(p:int, o:int, n:int) -> int =
  (n == 3 && ud_cb(p, o) == 121 && ud_cb(p, o + 1) == 101 && ud_cb(p, o + 2) == 115) ? 1 :
  ((n == 4 && ud_cb(p, o) == 116 && ud_cb(p, o + 1) == 114 && ud_cb(p, o + 2) == 117 && ud_cb(p, o + 3) == 101) ? 1 : 0);

/// Checks whether a token slice represents boolean false.
effect(mmap) fn ud_is_false_tok(p:int, o:int, n:int) -> int =
  (n == 2 && ud_cb(p, o) == 110 && ud_cb(p, o + 1) == 111) ? 1 :
  ((n == 5 && ud_cb(p, o) == 102 && ud_cb(p, o + 1) == 97 && ud_cb(p, o + 2) == 108 && ud_cb(p, o + 3) == 115 && ud_cb(p, o + 4) == 101) ? 1 : 0);

// Match key name against canonical IDs 0..7
// 0: ExecStartPre (12)
// 1: ExecStart (9)
// 2: ProtectSystem (13)
// 3: ProtectHome (11)
// 4: ReadWritePaths (14)
// 5: LimitNOFILE (11)
// 6: MemoryMax (9)
// 7: RuntimeDirectoryPreserve (24)
/// Maps a recognized systemd unit key name to its numeric ID.
effect(mmap) fn ud_key_id(p:int, o:int, n:int) -> int =
  (n == 12 && ud_cb(p, o) == 69 && ud_cb(p, o + 1) == 120 && ud_cb(p, o + 2) == 101 && ud_cb(p, o + 3) == 99 &&
   ud_cb(p, o + 4) == 83 && ud_cb(p, o + 5) == 116 && ud_cb(p, o + 6) == 97 && ud_cb(p, o + 7) == 114 &&
   ud_cb(p, o + 8) == 116 && ud_cb(p, o + 9) == 80 && ud_cb(p, o + 10) == 114 && ud_cb(p, o + 11) == 101) ? 0 :
  ((n == 9 && ud_cb(p, o) == 69 && ud_cb(p, o + 1) == 120 && ud_cb(p, o + 2) == 101 && ud_cb(p, o + 3) == 99 &&
    ud_cb(p, o + 4) == 83 && ud_cb(p, o + 5) == 116 && ud_cb(p, o + 6) == 97 && ud_cb(p, o + 7) == 114 &&
    ud_cb(p, o + 8) == 116) ? 1 :
  ((n == 13 && ud_cb(p, o) == 80 && ud_cb(p, o + 1) == 114 && ud_cb(p, o + 2) == 111 && ud_cb(p, o + 3) == 116 &&
    ud_cb(p, o + 4) == 101 && ud_cb(p, o + 5) == 99 && ud_cb(p, o + 6) == 116 && ud_cb(p, o + 7) == 83 &&
    ud_cb(p, o + 8) == 121 && ud_cb(p, o + 9) == 115 && ud_cb(p, o + 10) == 116 && ud_cb(p, o + 11) == 101 &&
    ud_cb(p, o + 12) == 109) ? 2 :
  ((n == 11 && ud_cb(p, o) == 80 && ud_cb(p, o + 1) == 114 && ud_cb(p, o + 2) == 111 && ud_cb(p, o + 3) == 116 &&
    ud_cb(p, o + 4) == 101 && ud_cb(p, o + 5) == 99 && ud_cb(p, o + 6) == 116 && ud_cb(p, o + 7) == 72 &&
    ud_cb(p, o + 8) == 111 && ud_cb(p, o + 9) == 109 && ud_cb(p, o + 10) == 101) ? 3 :
  ((n == 14 && ud_cb(p, o) == 82 && ud_cb(p, o + 1) == 101 && ud_cb(p, o + 2) == 97 && ud_cb(p, o + 3) == 100 &&
    ud_cb(p, o + 4) == 87 && ud_cb(p, o + 5) == 114 && ud_cb(p, o + 6) == 105 && ud_cb(p, o + 7) == 116 &&
    ud_cb(p, o + 8) == 101 && ud_cb(p, o + 9) == 80 && ud_cb(p, o + 10) == 97 && ud_cb(p, o + 11) == 116 &&
    ud_cb(p, o + 12) == 104 && ud_cb(p, o + 13) == 115) ? 4 :
  ((n == 11 && ud_cb(p, o) == 76 && ud_cb(p, o + 1) == 105 && ud_cb(p, o + 2) == 109 && ud_cb(p, o + 3) == 105 &&
    ud_cb(p, o + 4) == 116 && ud_cb(p, o + 5) == 78 && ud_cb(p, o + 6) == 79 && ud_cb(p, o + 7) == 70 &&
    ud_cb(p, o + 8) == 73 && ud_cb(p, o + 9) == 76 && ud_cb(p, o + 10) == 69) ? 5 :
  ((n == 9 && ud_cb(p, o) == 77 && ud_cb(p, o + 1) == 101 && ud_cb(p, o + 2) == 109 && ud_cb(p, o + 3) == 111 &&
    ud_cb(p, o + 4) == 114 && ud_cb(p, o + 5) == 121 && ud_cb(p, o + 6) == 77 && ud_cb(p, o + 7) == 97 &&
    ud_cb(p, o + 8) == 120) ? 6 :
  ((n == 24 && ud_cb(p, o) == 82 && ud_cb(p, o + 1) == 117 && ud_cb(p, o + 2) == 110 && ud_cb(p, o + 3) == 116 &&
    ud_cb(p, o + 4) == 105 && ud_cb(p, o + 5) == 109 && ud_cb(p, o + 6) == 101 && ud_cb(p, o + 7) == 68 &&
    ud_cb(p, o + 8) == 105 && ud_cb(p, o + 9) == 114 && ud_cb(p, o + 10) == 101 && ud_cb(p, o + 11) == 99 &&
    ud_cb(p, o + 12) == 116 && ud_cb(p, o + 13) == 111 && ud_cb(p, o + 14) == 114 && ud_cb(p, o + 15) == 121 &&
    ud_cb(p, o + 16) == 80 && ud_cb(p, o + 17) == 114 && ud_cb(p, o + 18) == 101 && ud_cb(p, o + 19) == 115 &&
    ud_cb(p, o + 20) == 101 && ud_cb(p, o + 21) == 114 && ud_cb(p, o + 22) == 118 && ud_cb(p, o + 23) == 101) ? 7 :
  (0 - 1))))))));

// Scan buffer for "argv[]=" starting at off, up to end
/// Scans one byte while locating an argv token boundary.
effect(mmap) fn ud_find_argv_step(found:int, i:int, ctx:int) -> int =
  found >= 0 ? found :
  (let p = ud_get_u64(ctx, 0) in
   let base = ud_get_u64(ctx, 8) in
   let o = base + i in
   (ud_cb(p, o) == 97 && ud_cb(p, o + 1) == 114 && ud_cb(p, o + 2) == 103 &&
    ud_cb(p, o + 3) == 118 && ud_cb(p, o + 4) == 91 && ud_cb(p, o + 5) == 93 &&
    ud_cb(p, o + 6) == 61) ? (o + 7) : (0 - 1));

/// Scans one byte looking for a semicolon delimiter.
effect(mmap) fn ud_find_semi_step(found:int, i:int, ctx:int) -> int =
  found >= 0 ? found :
  (let p = ud_get_u64(ctx, 0) in
   let base = ud_get_u64(ctx, 8) in
   let o = base + i in
   ud_cb(p, o) == 59 ? o : (0 - 1));

// Trim leading ws: returns new offset
/// Advances start index past leading whitespace.
effect(mmap) fn ud_ltrim_step(pos:int, i:int, ctx:int) -> int =
  let p = ud_get_u64(ctx, 0) in
  let lim = ud_get_u64(ctx, 8) in
  pos < lim && ud_is_ws(ud_cb(p, pos)) == 1 ? (pos + 1) : pos;

// Trim trailing ws: returns new end
/// Retreats end index past trailing whitespace.
effect(mmap) fn ud_rtrim_step(ep:int, i:int, ctx:int) -> int =
  let p = ud_get_u64(ctx, 0) in
  let lo = ud_get_u64(ctx, 8) in
  ep > lo && ud_is_ws(ud_cb(p, ep - 1)) == 1 ? (ep - 1) : ep;

// Normalize value slice [s..e) into table slot: writes (off, len) into slot table (16B per key).
// Handles `{ ... argv[]=CMD ; ... }` for ExecStart / ExecStartPre.
/// Stores a parsed unit key value into the comparison table.
effect(mmap) fn ud_store_val(buf:int, s0:int, e0:int, tbl:int, kid:int, ctx:int) -> int =
  let _a = ud_put_u64(ctx, 0, buf) in
  let _b = ud_put_u64(ctx, 8, e0) in
  let s1 = (e0 > s0) ? iterate(ud_ltrim_step, e0 - s0, s0, ctx + ((_a + _b) & 0)) : s0 in
  let _c = ud_put_u64(ctx, 8, s1) in
  let e1 = (e0 > s1) ? iterate(ud_rtrim_step, e0 - s1, e0, ctx + (_c & 0)) : s1 in
  let len1 = e1 - s1 in
  // Check braced systemd format for ExecStartPre (0) or ExecStart (1)
  let braced = ((kid == 0 || kid == 1) && len1 > 8 && ud_cb(buf, s1) == 123) ? 1 : 0 in
  let _d = ud_put_u64(ctx, 8, s1) in
  let ap = (braced == 1 && len1 > 7) ? iterate(ud_find_argv_step, len1 - 7, 0 - 1, ctx + (_d & 0)) : (0 - 1) in
  let s2 = ap >= 0 ? ap : s1 in
  let _e = ud_put_u64(ctx, 8, s2) in
  let sp = (ap >= 0 && e1 > s2) ? iterate(ud_find_semi_step, e1 - s2, 0 - 1, ctx + (_e & 0)) : (0 - 1) in
  let e2 = sp >= 0 ? sp : e1 in
  let _f = ud_put_u64(ctx, 8, e2) in
  let s3 = (e2 > s2) ? iterate(ud_ltrim_step, e2 - s2, s2, ctx + (_f & 0)) : s2 in
  let _g = ud_put_u64(ctx, 8, s3) in
  let e3 = (e2 > s3) ? iterate(ud_rtrim_step, e2 - s3, e2, ctx + (_g & 0)) : s3 in
  let slot = tbl + (kid * 16) in
  let _w0 = ud_put_u64(slot, 0, s3) in
  let _w1 = ud_put_u64(slot, 8, e3 - s3) in
  (_w0 + _w1) & 0;

// Parse one line [ls..le) into tbl
/// Scans one byte looking for '=' in a key=value line.
effect(mmap) fn ud_find_eq_step(found:int, i:int, ctx:int) -> int =
  found >= 0 ? found :
  (let p = ud_get_u64(ctx, 0) in
   let base = ud_get_u64(ctx, 8) in
   ud_cb(p, base + i) == 61 ? (base + i) : (0 - 1));

/// Parses one systemd unit key=value line into the table.
effect(mmap) fn ud_parse_line(buf:int, ls:int, le:int, tbl:int, ctx:int) -> int =
  let len = le - ls in
  len <= 1 ? 0 :
  (let fc = ud_cb(buf, ls) in
   (fc == 35 || fc == 59 || fc == 91) ? 0 :
   (let _0 = ud_put_u64(ctx, 0, buf) in
    let _1 = ud_put_u64(ctx, 8, ls) in
    let eq = iterate(ud_find_eq_step, len, 0 - 1, ctx + ((_0 + _1) & 0)) in
    eq <= ls ? 0 :
    (let kid = ud_key_id(buf, ls, eq - ls) in
     kid < 0 ? 0 : ud_store_val(buf, eq + 1, le, tbl, kid, ctx))));

// Scan entire buffer line by line.
// ctx layout for parse:
//   0: buf, 8: total_len, 16: cur_pos, 24: tbl, 32: sub_ctx
/// Scans one byte looking for the next newline delimiter.
effect(mmap) fn ud_find_nl_step(found:int, i:int, ctx:int) -> int =
  found >= 0 ? found :
  (let p = ud_get_u64(ctx, 0) in
   let base = ud_get_u64(ctx, 8) in
   ud_cb(p, base + i) == 10 ? (base + i) : (0 - 1));

/// Parses one line slice from the unit file buffer.
effect(mmap) fn ud_parse_step(acc:int, i:int, ctx:int) -> int =
  let buf = ud_get_u64(ctx, 0) in
  let total = ud_get_u64(ctx, 8) in
  let pos = ud_get_u64(ctx, 16) in
  let tbl = ud_get_u64(ctx, 24) in
  let sctx = ud_get_u64(ctx, 32) in
  pos >= total ? acc :
  (let rem = total - pos in
   let _a = ud_put_u64(sctx, 0, buf) in
   let _b = ud_put_u64(sctx, 8, pos) in
   let nl = iterate(ud_find_nl_step, rem, 0 - 1, sctx + ((_a + _b) & 0)) in
   let le = nl >= 0 ? nl : total in
   let _p = ud_parse_line(buf, pos, le, tbl, sctx) in
   let npos = nl >= 0 ? (nl + 1) : total in
   let _u = ud_put_u64(ctx, 16, npos) in
   acc + ((_p + _u) & 0));

/// Initializes one slot in the unit property comparison table.
effect(mmap) fn ud_init_tbl_step(acc:int, k:int, tbl:int) -> int =
  let _0 = ud_put_u64(tbl + (k * 16), 0, 0) in
  let _1 = ud_put_u64(tbl + (k * 16), 8, 0) in
  acc + ((_0 + _1) & 0);

/// Parses an entire unit file buffer into the property table.
effect(mmap) fn ud_parse_buf(buf:int, total:int, tbl:int, ctx:int, sctx:int) -> int =
  let _i = iterate(ud_init_tbl_step, 8, 0, tbl) in
  let _0 = ud_put_u64(ctx, 0, buf) in
  let _1 = ud_put_u64(ctx, 8, total) in
  let _2 = ud_put_u64(ctx, 16, 0) in
  let _3 = ud_put_u64(ctx, 24, tbl) in
  let _4 = ud_put_u64(ctx, 32, sctx) in
  iterate(ud_parse_step, 512, 0, ctx + ((_i + _0 + _1 + _2 + _3 + _4) & 0));

// Compare two parsed key values (with boolean synonym normalization)
/// Returns 1 if two parsed property table values match.
effect(mmap) fn ud_vals_eq(b1:int, t1:int, b2:int, t2:int, k:int, ctx:int) -> int =
  let o1 = ud_get_u64(t1 + (k * 16), 0) in
  let n1 = ud_get_u64(t1 + (k * 16), 8) in
  let o2 = ud_get_u64(t2 + (k * 16), 0) in
  let n2 = ud_get_u64(t2 + (k * 16), 8) in
  (ud_is_true_tok(b1, o1, n1) == 1 && ud_is_true_tok(b2, o2, n2) == 1) ? 1 :
  ((ud_is_false_tok(b1, o1, n1) == 1 && ud_is_false_tok(b2, o2, n2) == 1) ? 1 :
  (n1 != n2 ? 0 : ud_mem_eq(b1, o1, b2, o2, n1, ctx)));

// Emit "DRIFT key=<id>\n"
/// Writes a numeric drift field identifier to output.
effect(mmap, write) fn ud_emit_drift_id(tmp:int, k:int) -> int =
  let _0 = ud_put(tmp, 0, 68) in
  let _1 = ud_put(tmp, 1, 82) in
  let _2 = ud_put(tmp, 2, 73) in
  let _3 = ud_put(tmp, 3, 70) in
  let _4 = ud_put(tmp, 4, 84) in
  let _5 = ud_put(tmp, 5, 32) in
  let _6 = ud_put(tmp, 6, 107) in
  let _7 = ud_put(tmp, 7, 101) in
  let _8 = ud_put(tmp, 8, 121) in
  let _9 = ud_put(tmp, 9, 61) in
  let _a = ud_put(tmp, 10, 48 + k) in
  let _b = ud_put(tmp, 11, 10) in
  ud_emit_b(tmp, 12 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b) & 0));

// Emit "GS_UNIT_DRIFT=OK checked=8 drift=0\n"
/// Writes the OK status message to stdout.
effect(mmap, write) fn ud_emit_ok(tmp:int) -> int =
  let _0 = ud_put_u64(tmp, 0, 6869195932435436359) in
  let _1 = ud_put_u64(tmp, 8, 5426623508170494532) in
  let _2 = ud_put_u64(tmp, 16, 7234306451087844128) in
  let _3 = ud_put_u64(tmp, 24, 8387507296051148861) in
  let _4 = ud_put(tmp, 32, 61) in
  let _5 = ud_put(tmp, 33, 48) in
  let _6 = ud_put(tmp, 34, 10) in
  ud_emit_b(tmp, 35 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0));

// Emit "GS_UNIT_DRIFT=FAIL checked=8 drift=<d>\n"
/// Writes the FAIL drift status message to stdout.
effect(mmap, write) fn ud_emit_fail(tmp:int, d:int) -> int =
  let _0 = ud_put_u64(tmp, 0, 6869195932435436359) in
  let _1 = ud_put_u64(tmp, 8, 4703514293000819268) in
  let _2 = ud_put_u64(tmp, 16, 7738140083766709321) in
  let _3 = ud_put_u64(tmp, 24, 7598245610872726629) in
  let _4 = ud_put(tmp, 32, 102) in
  let _5 = ud_put(tmp, 33, 116) in
  let _6 = ud_put(tmp, 34, 61) in
  let _7 = ud_put(tmp, 35, 48 + (d & 15)) in
  let _8 = ud_put(tmp, 36, 10) in
  ud_emit_b(tmp, 37 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0));

// Emit "GS_UNIT_DRIFT=ERR_OPEN\n"
/// Writes the file-open error diagnostic to stderr.
effect(mmap, write) fn ud_emit_err_open(tmp:int) -> int =
  let _0 = ud_put_u64(tmp, 0, 6869195932435436359) in
  let _1 = ud_put_u64(tmp, 8, 5928211916668883524) in
  let _2 = ud_put(tmp, 16, 82) in
  let _3 = ud_put(tmp, 17, 95) in
  let _4 = ud_put(tmp, 18, 79) in
  let _5 = ud_put(tmp, 19, 80) in
  let _6 = ud_put(tmp, 20, 69) in
  let _7 = ud_put(tmp, 21, 78) in
  let _8 = ud_put(tmp, 22, 10) in
  ud_emit_b(tmp, 23 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0));

// Emit "GS_UNIT_DRIFT_SELFTEST=PASS cases=6/6\n"
/// Writes the selftest PASS message to stdout.
effect(mmap, write) fn ud_emit_st_pass(tmp:int) -> int =
  let _0 = ud_put_u64(tmp, 0, 6869195932435436359) in
  let _1 = ud_put_u64(tmp, 8, 4995441227245113924) in
  let _2 = ud_put_u64(tmp, 16, 5781870213235754572) in
  let _3 = ud_put_u64(tmp, 24, 7310293698524435265) in
  let _4 = ud_put(tmp, 32, 115) in
  let _5 = ud_put(tmp, 33, 61) in
  let _6 = ud_put(tmp, 34, 54) in
  let _7 = ud_put(tmp, 35, 47) in
  let _8 = ud_put(tmp, 36, 54) in
  let _9 = ud_put(tmp, 37, 10) in
  ud_emit_b(tmp, 38 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0));

/// Checks whether a CLI argument matches --policy.
effect(mmap) fn ud_is_policy_flag(p:int) -> int =
  (p != 0 &&
   ud_cb(p, 0) == 45 && ud_cb(p, 1) == 45 &&
   ud_cb(p, 2) == 112 && ud_cb(p, 3) == 111 &&
   ud_cb(p, 4) == 108 && ud_cb(p, 5) == 105 &&
   ud_cb(p, 6) == 99 && ud_cb(p, 7) == 121 &&
   ud_cb(p, 8) == 0) ? 1 : 0;

/// Formats and appends an unsigned 64-bit integer in decimal.
effect(mmap, write) fn ud_emit_u64_dec(tmp:int, v:int) -> int =
  v >= 10 ?
    (let q = v / 10 in
     let r = v - (q * 10) in
     let _0 = ud_put(tmp, 0, 48 + (q % 10)) in
     let _1 = ud_put(tmp, 1, 48 + r) in
     ud_emit_b(tmp, 2 + ((_0 + _1) & 0))) :
    (let _0 = ud_put(tmp, 0, 48 + v) in
     ud_emit_b(tmp, 1 + (_0 & 0)));

/// Writes the policy validation PASS summary line.
effect(mmap, write) fn ud_emit_policy_ok(tmp:int, rows:int) -> int =
  let _0 = ud_put_u64(tmp, 0, 6869195932435436359) in
  let _1 = ud_put_u64(tmp, 8, 5715172742694261316) in
  let _2 = ud_put_u64(tmp, 16, 2327040757376174412) in
  let _3 = ud_put(tmp, 24, 114) in
  let _4 = ud_put(tmp, 25, 111) in
  let _5 = ud_put(tmp, 26, 119) in
  let _6 = ud_put(tmp, 27, 115) in
  let _7 = ud_put(tmp, 28, 61) in
  let _w = ud_emit_b(tmp, 29 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0)) in
  let _n = ud_emit_u64_dec(tmp, rows) in
  let _e = ud_emit_c(tmp, 10) in
  (_w + _n + _e) & 0;

// Validate a 7-column TSV policy buffer; returns row count (>=0) or -1 if malformed.
/// Counts tab characters in one step across a policy line.
effect(mmap) fn ud_cnt_tabs_step(acc:int, i:int, ctx:int) -> int =
  let p = ud_get_u64(ctx, 0) in
  let o = ud_get_u64(ctx, 8) in
  ud_cb(p, o + i) == 9 ? (acc + 1) : acc;

/// Validates one TSV line in the unit drift policy file.
effect(mmap) fn ud_policy_line_step(acc:int, i:int, ctx:int) -> int =
  acc < 0 ? acc :
  (let p = ud_get_u64(ctx, 0) in
   let tot = ud_get_u64(ctx, 8) in
   let pos = ud_get_u64(ctx, 16) in
   let sctx = ud_get_u64(ctx, 24) in
   pos >= tot ? acc :
   (let _a = ud_put_u64(sctx, 0, p) in
    let _b = ud_put_u64(sctx, 8, pos) in
    let nl = iterate(ud_find_nl_step, tot - pos, 0 - 1, sctx + ((_a + _b) & 0)) in
    let le = nl >= 0 ? nl : tot in
    let len = le - pos in
    let npos = nl >= 0 ? (nl + 1) : tot in
    let _u = ud_put_u64(ctx, 16, npos) in
    (len == 0 || (len == 1 && ud_cb(p, pos) == 13) || ud_cb(p, pos) == 35) ? (acc + (_u & 0)) :
    (let nt = iterate(ud_cnt_tabs_step, len, 0, sctx + ((_a + _b) & 0)) in
     nt == 6 ? (acc + 1 + (_u & 0)) : (0 - 1))));

/// Validates all lines of a loaded unit drift policy buffer.
effect(mmap) fn ud_validate_policy_buf(buf:int, n:int, ctx:int, sctx:int) -> int =
  let _0 = ud_put_u64(ctx, 0, buf) in
  let _1 = ud_put_u64(ctx, 8, n) in
  let _2 = ud_put_u64(ctx, 16, 0) in
  let _3 = ud_put_u64(ctx, 24, sctx) in
  iterate(ud_policy_line_step, 512, 0, ctx + ((_0 + _1 + _2 + _3) & 0));

/// Executes the --policy TSV validation mode.
effect(mmap, openat, read, write, close) fn ud_run_policy(path:int, mem:int) -> int =
  let fd = ud_open_ro(path) in
  fd < 0 ? (let _e = ud_emit_err_open(mem + 133632) in 1 + (_e & 0)) :
  (let n = ud_read(fd, mem + 0, 65536) in
   let _c = ud_close(fd) in
   let rows = ud_validate_policy_buf(mem + 0, n > 0 ? n : 0, mem + 132096, mem + 132608) in
   rows > 0 ?
     (let _w = ud_emit_policy_ok(mem + 133632, rows) in 0 + ((_c + _w) & 0)) :
     (let _w = ud_emit_fail(mem + 133632, 0) in 2 + ((_c + _w) & 0)));

// Count drifts across 8 keys
/// Compares one property ID between baseline and live unit tables.
effect(mmap, write) fn ud_cmp_step(acc:int, k:int, c:int) -> int =
  let b1 = ud_get_u64(c, 0) in
  let t1 = ud_get_u64(c, 8) in
  let b2 = ud_get_u64(c, 16) in
  let t2 = ud_get_u64(c, 24) in
  let sctx = ud_get_u64(c, 32) in
  let tmp = ud_get_u64(c, 40) in
  let silent = ud_get_u64(c, 48) in
  let eq = ud_vals_eq(b1, t1, b2, t2, k, sctx) in
  eq == 1 ? acc :
  (let _w = silent == 0 ? ud_emit_drift_id(tmp, k) : 0 in
   acc + 1 + (_w & 0));

/// Compares baseline and live unit property tables for drift.
effect(mmap, write) fn ud_compare(b1:int, n1:int, b2:int, n2:int, mem:int, silent:int) -> int =
  let t1 = mem + 131072 in
  let t2 = mem + 131584 in
  let pctx = mem + 132096 in
  let sctx = mem + 132608 in
  let cctx = mem + 133120 in
  let tmp = mem + 133632 in
  let _p1 = ud_parse_buf(b1, n1, t1, pctx, sctx) in
  let _p2 = ud_parse_buf(b2, n2, t2, pctx, sctx) in
  let _0 = ud_put_u64(cctx, 0, b1) in
  let _1 = ud_put_u64(cctx, 8, t1) in
  let _2 = ud_put_u64(cctx, 16, b2) in
  let _3 = ud_put_u64(cctx, 24, t2) in
  let _4 = ud_put_u64(cctx, 32, sctx) in
  let _5 = ud_put_u64(cctx, 40, tmp) in
  let _6 = ud_put_u64(cctx, 48, silent) in
  iterate(ud_cmp_step, 8, 0, cctx + ((_p1 + _p2 + _0 + _1 + _2 + _3 + _4 + _5 + _6) & 0));

/// Checks whether a CLI argument matches --selftest.
effect(mmap) fn ud_is_selftest(p:int) -> int =
  (p != 0 &&
   ud_cb(p, 0) == 45 && ud_cb(p, 1) == 45 &&
   ud_cb(p, 2) == 115 && ud_cb(p, 3) == 101 &&
   ud_cb(p, 4) == 108 && ud_cb(p, 5) == 102 &&
   ud_cb(p, 6) == 116 && ud_cb(p, 7) == 101 &&
   ud_cb(p, 8) == 115 && ud_cb(p, 9) == 116 &&
   ud_cb(p, 10) == 0) ? 1 : 0;

// Helper to write short ASCII bytes into buffer for selftest
/// Writes the baseline fixture buffer for unit drift self-tests.
effect(mmap) fn ud_wr_st_base(b:int) -> int =
  // "ProtectSystem=strict\nProtectHome=true\nMemoryMax=512M\nLimitNOFILE=65536\n" (71 bytes)
  let _0 = ud_put_u64(b, 0, 6013540689842762320) in
  let _1 = ud_put_u64(b, 8, 8391118070784226169) in
  let _2 = ud_put_u64(b, 16, 8030569091387582834) in
  let _3 = ud_put_u64(b, 24, 7308620127273182580) in
  let _4 = ud_put_u64(b, 32, 7299502001915851837) in
  let _5 = ud_put_u64(b, 40, 4429397218896801645) in
  let _6 = ud_put_u64(b, 48, 7883916229817282869) in
  let _7 = ud_put_u64(b, 56, 4993446653174117481) in
  let _8 = ud_put(b, 64, 61) in
  let _9 = ud_put(b, 65, 54) in
  let _a = ud_put(b, 66, 53) in
  let _b = ud_put(b, 67, 53) in
  let _c = ud_put(b, 68, 51) in
  let _d = ud_put(b, 69, 54) in
  let _e = ud_put(b, 70, 10) in
  71 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e) & 0);

/// Runs the built-in unit drift parser and comparison self-tests.
effect(mmap, write) fn ud_run_selftest(mem:int) -> int =
  let b1 = mem + 0 in
  let b2 = mem + 65536 in
  let n1 = ud_wr_st_base(b1) in
  // Case 1: exact match -> 0 drift
  let d1 = ud_compare(b1, n1, b1, n1, mem, 1) in
  // Case 2: MemoryMax drift (byte 48 '5'->'9')
  let n2 = ud_wr_st_base(b2) in
  let _m2 = ud_put(b2, 48, 57) in
  let d2 = ud_compare(b1, n1, b2, n2, mem, 1) in
  // Case 3: ProtectSystem drift (byte 14 's'->'n')
  let n3 = ud_wr_st_base(b2) in
  let _m3 = ud_put(b2, 14, 110) in
  let d3 = ud_compare(b1, n1, b2, n3, mem, 1) in
  // Case 4: LimitNOFILE drift (byte 65 '6'->'9')
  let n4 = ud_wr_st_base(b2) in
  let _m4 = ud_put(b2, 65, 57) in
  let d4 = ud_compare(b1, n1, b2, n4, mem, 1) in
  // Case 5: multi-drift (MemoryMax + LimitNOFILE -> 2)
  let n5 = ud_wr_st_base(b2) in
  let _m5a = ud_put(b2, 48, 57) in
  let _m5b = ud_put(b2, 65, 57) in
  let d5 = ud_compare(b1, n1, b2, n5, mem, 1) in
  // Case 6: batch TSV policy validation (1 valid row -> 1, malformed row -> -1)
  let pb = mem + 196608 in
  let _p0 = ud_put(pb, 0, 97) in
  let _p1 = ud_put(pb, 1, 9) in
  let _p2 = ud_put(pb, 2, 45) in
  let _p3 = ud_put(pb, 3, 9) in
  let _p4 = ud_put(pb, 4, 115) in
  let _p5 = ud_put(pb, 5, 9) in
  let _p6 = ud_put(pb, 6, 121) in
  let _p7 = ud_put(pb, 7, 9) in
  let _p8 = ud_put(pb, 8, 53) in
  let _p9 = ud_put(pb, 9, 9) in
  let _pa = ud_put(pb, 10, 54) in
  let _pb = ud_put(pb, 11, 9) in
  let _pc = ud_put(pb, 12, 110) in
  let _pd = ud_put(pb, 13, 10) in
  let r6a = ud_validate_policy_buf(pb, 14, mem + 132096, mem + 132608) in
  let r6b = ud_validate_policy_buf(pb, 5, mem + 132096, mem + 132608) in
  let ok = (d1 == 0 && d2 == 1 && d3 == 1 && d4 == 1 && d5 == 2 && r6a == 1 && r6b < 0) ? 1 : 0 in
  let _w = ok == 1 ? ud_emit_st_pass(mem + 133632) : ud_emit_fail(mem + 133632, 9) in
  ok == 1 ? (0 + ((_m2 + _m3 + _m4 + _m5a + _m5b + _p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _pa + _pb + _pc + _pd + _w) & 0)) : 2;


// =========================================================================
// --swap-monitor (GS-FLEET-SBIN-ZERO-LIBC)
// Replaces /usr/local/bin/server-swap-monitor.sh policy evaluation in zero-libc pure GS.
// Strictly read-only /proc/meminfo parsing; never mutates live swap.
// Exit codes:
//   0  = OK / NO_SWAP / WARN_NO_RAM / RESET_ELIGIBLE (policy evaluated)
//   64 = invalid CLI flag or missing argument (fail-closed)
//   65 = cannot open or read meminfo file (fail-closed)
// =========================================================================

/// Returns 1 if NUL-terminated string p equals "--swap-monitor".
effect(mmap) fn sm_is_swap_monitor_flag(p:int) -> int =
  (ud_cb(p,0)==45 && ud_cb(p,1)==45 && ud_cb(p,2)==115 && ud_cb(p,3)==119 &&
   ud_cb(p,4)==97 && ud_cb(p,5)==112 && ud_cb(p,6)==45 && ud_cb(p,7)==109 &&
   ud_cb(p,8)==111 && ud_cb(p,9)==110 && ud_cb(p,10)==105 && ud_cb(p,11)==116 &&
   ud_cb(p,12)==111 && ud_cb(p,13)==114 && ud_cb(p,14)==0) ? 1 : 0;

/// Returns 1 if NUL-terminated string p equals "--dry-run".
effect(mmap) fn sm_is_dry_run_flag(p:int) -> int =
  (ud_cb(p,0)==45 && ud_cb(p,1)==45 && ud_cb(p,2)==100 && ud_cb(p,3)==114 &&
   ud_cb(p,4)==121 && ud_cb(p,5)==45 && ud_cb(p,6)==114 && ud_cb(p,7)==117 &&
   ud_cb(p,8)==110 && ud_cb(p,9)==0) ? 1 : 0;

/// Returns 1 if NUL-terminated string p equals "--meminfo".
effect(mmap) fn sm_is_meminfo_flag(p:int) -> int =
  (ud_cb(p,0)==45 && ud_cb(p,1)==45 && ud_cb(p,2)==109 && ud_cb(p,3)==101 &&
   ud_cb(p,4)==109 && ud_cb(p,5)==105 && ud_cb(p,6)==110 && ud_cb(p,7)==102 &&
   ud_cb(p,8)==111 && ud_cb(p,9)==0) ? 1 : 0;

/// Writes "/proc/meminfo\0" into dst.
effect(mmap) fn sm_wr_proc_meminfo(dst:int) -> int =
  let _ = ud_put(dst,0,47) + ud_put(dst,1,112) + ud_put(dst,2,114) + ud_put(dst,3,111) +
          ud_put(dst,4,99) + ud_put(dst,5,47) + ud_put(dst,6,109) + ud_put(dst,7,101) +
          ud_put(dst,8,109) + ud_put(dst,9,105) + ud_put(dst,10,110) + ud_put(dst,11,102) +
          ud_put(dst,12,111) + ud_put(dst,13,0) in
  (_ & 0);

/// Checks if line at buf[o..n) starts with "SwapTotal:".
effect(mmap) fn sm_at_swap_total(buf:int, o:int, n:int) -> int =
  (o + 10 <= n &&
   ud_cb(buf,o+0)==83 && ud_cb(buf,o+1)==119 && ud_cb(buf,o+2)==97 && ud_cb(buf,o+3)==112 &&
   ud_cb(buf,o+4)==84 && ud_cb(buf,o+5)==111 && ud_cb(buf,o+6)==116 && ud_cb(buf,o+7)==97 &&
   ud_cb(buf,o+8)==108 && ud_cb(buf,o+9)==58) ? 1 : 0;

/// Checks if line at buf[o..n) starts with "SwapFree:".
effect(mmap) fn sm_at_swap_free(buf:int, o:int, n:int) -> int =
  (o + 9 <= n &&
   ud_cb(buf,o+0)==83 && ud_cb(buf,o+1)==119 && ud_cb(buf,o+2)==97 && ud_cb(buf,o+3)==112 &&
   ud_cb(buf,o+4)==70 && ud_cb(buf,o+5)==114 && ud_cb(buf,o+6)==101 && ud_cb(buf,o+7)==101 &&
   ud_cb(buf,o+8)==58) ? 1 : 0;

/// Checks if line at buf[o..n) starts with "MemAvailable:".
effect(mmap) fn sm_at_mem_avail(buf:int, o:int, n:int) -> int =
  (o + 13 <= n &&
   ud_cb(buf,o+0)==77 && ud_cb(buf,o+1)==101 && ud_cb(buf,o+2)==109 && ud_cb(buf,o+3)==65 &&
   ud_cb(buf,o+4)==118 && ud_cb(buf,o+5)==97 && ud_cb(buf,o+6)==105 && ud_cb(buf,o+7)==108 &&
   ud_cb(buf,o+8)==97 && ud_cb(buf,o+9)==98 && ud_cb(buf,o+10)==108 && ud_cb(buf,o+11)==101 &&
   ud_cb(buf,o+12)==58) ? 1 : 0;

/// Skips spaces/tabs starting at offset o up to n.
effect(mmap) fn sm_skip_ws_step(pos:int, i:int, ctx:int) -> int =
  let buf = ud_get_u64(ctx, 0) in
  let n = ud_get_u64(ctx, 8) in
  (pos < n && (ud_cb(buf, pos) == 32 || ud_cb(buf, pos) == 9)) ? (pos + 1) : pos;

/// Parses a non-negative decimal integer starting at buf[pos..n).
effect(mmap) fn sm_parse_u64_step(acc:int, i:int, ctx:int) -> int =
  let buf = ud_get_u64(ctx, 0) in
  let n = ud_get_u64(ctx, 8) in
  let st = ud_get_u64(ctx, 16) in
  let p = st + i in
  (acc < 0 || p >= n) ? acc :
  (let c = ud_cb(buf, p) in
   (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : (0 - acc - 1));

/// Parses a decimal unsigned 64-bit integer starting at offset.
effect(mmap) fn sm_parse_u64_at(buf:int, start:int, n:int, ctx:int) -> int =
  let _0 = ud_put_u64(ctx, 0, buf) in
  let _1 = ud_put_u64(ctx, 8, n) in
  let p0 = iterate(sm_skip_ws_step, 32, start, ctx + ((_0 + _1) & 0)) in
  let _2 = ud_put_u64(ctx, 16, p0) in
  let r = iterate(sm_parse_u64_step, 24, 0, ctx + (_2 & 0)) in
  r < 0 ? (0 - r - 1) : r;

/// Advances line offset to the next line in buf[pos..n) and records SwapTotal/SwapFree/MemAvailable in ctx[32..56].
effect(mmap) fn sm_scan_line_step(pos:int, i:int, ctx:int) -> int =
  let buf = ud_get_u64(ctx, 0) in
  let n = ud_get_u64(ctx, 8) in
  pos >= n ? n :
  (let _st = sm_at_swap_total(buf, pos, n) == 1 ?
     ud_put_u64(ctx, 32, sm_parse_u64_at(buf, pos + 10, n, ctx + 64)) : 0 in
   let _sf = sm_at_swap_free(buf, pos, n) == 1 ?
     ud_put_u64(ctx, 40, sm_parse_u64_at(buf, pos + 9, n, ctx + 64)) : 0 in
   let _ma = sm_at_mem_avail(buf, pos, n) == 1 ?
     ud_put_u64(ctx, 48, sm_parse_u64_at(buf, pos + 13, n, ctx + 64)) : 0 in
   let next_p = iterate(sm_find_nl_step, 256, pos, ctx + ((_st + _sf + _ma) & 0)) in
   next_p < n ? (next_p + 1) : n);

/// Scans one byte looking for a newline in /proc/meminfo buffer.
effect(mmap) fn sm_find_nl_step(pos:int, i:int, ctx:int) -> int =
  let buf = ud_get_u64(ctx, 0) in
  let n = ud_get_u64(ctx, 8) in
  (pos < n && ud_cb(buf, pos) != 10) ? (pos + 1) : pos;

/// Formats and writes a non-negative integer in decimal to stdout using scratch buffer tmp.
effect(mmap, write) fn sm_emit_u64_step(acc:int, i:int, ctx:int) -> int =
  let tmp = ud_get_u64(ctx, 0) in
  acc == 0 ? 0 :
  (let pos = ud_get_u64(ctx, 8) in
   let _p = ud_put(tmp, pos, 48 + (acc % 10)) in
   let _u = ud_put_u64(ctx, 8, pos + 1) in
   (acc / 10) + ((_p + _u) & 0));

/// Reverses decimal digits into the output buffer during formatting.
effect(mmap, write) fn sm_emit_rev_step(acc:int, i:int, ctx:int) -> int =
  let tmp = ud_get_u64(ctx, 0) in
  let len = ud_get_u64(ctx, 8) in
  let _w = ud_emit_c(tmp + 64, ud_cb(tmp, len - 1 - i)) in
  (_w & 0);

/// Formats and emits a 64-bit unsigned integer to stdout.
effect(mmap, write) fn sm_emit_u64(v:int, tmp:int, ctx:int) -> int =
  v <= 0 ? ud_emit_c(tmp + 64, 48) :
  (let _0 = ud_put_u64(ctx, 0, tmp) in
   let _1 = ud_put_u64(ctx, 8, 0) in
   let _2 = iterate(sm_emit_u64_step, 24, v, ctx + ((_0 + _1) & 0)) in
   let len = ud_get_u64(ctx, 8) in
   iterate(sm_emit_rev_step, len, 0, ctx + (_2 & 0)));

/// Writes a fixed ASCII string helper: "SWAP_MONITOR action="
effect(mmap, write) fn sm_emit_swap_hdr(tmp:int) -> int =
  let _ = ud_put(tmp,0,115)+ud_put(tmp,1,119)+ud_put(tmp,2,97)+ud_put(tmp,3,112)+ud_put(tmp,4,61) in
  ud_emit_b(tmp, 5);

/// Emits the RAM used percentage label and value.
effect(mmap, write) fn sm_emit_pct_used(tmp:int) -> int =
  let _ = ud_put(tmp,0,37)+ud_put(tmp,1,32)+ud_put(tmp,2,117)+ud_put(tmp,3,115)+ud_put(tmp,4,101)+ud_put(tmp,5,100)+ud_put(tmp,6,32)+ud_put(tmp,7,40) in
  ud_emit_b(tmp, 8);

/// Emits the RAM MiB metric prefix.
effect(mmap, write) fn sm_emit_mib_ram(tmp:int) -> int =
  let _ = ud_put(tmp,0,32)+ud_put(tmp,1,77)+ud_put(tmp,2,105)+ud_put(tmp,3,66)+ud_put(tmp,4,41)+ud_put(tmp,5,44)+ud_put(tmp,6,32)+ud_put(tmp,7,82)+
          ud_put(tmp,8,65)+ud_put(tmp,9,77)+ud_put(tmp,10,32)+ud_put(tmp,11,97)+ud_put(tmp,12,118)+ud_put(tmp,13,97)+ud_put(tmp,14,105)+ud_put(tmp,15,108)+
          ud_put(tmp,16,97)+ud_put(tmp,17,98)+ud_put(tmp,18,108)+ud_put(tmp,19,101)+ud_put(tmp,20,61) in
  ud_emit_b(tmp, 21);

/// Emits the MiB unit suffix followed by newline.
effect(mmap, write) fn sm_emit_mib_nl(tmp:int) -> int =
  let _ = ud_put(tmp,0,32)+ud_put(tmp,1,77)+ud_put(tmp,2,105)+ud_put(tmp,3,66)+ud_put(tmp,4,10) in
  ud_emit_b(tmp, 5);

/// Emits the action= JSON/log prefix for swap/memory checks.
effect(mmap, write) fn sm_emit_action_prefix(tmp:int) -> int =
  let _ = ud_put(tmp,0,83)+ud_put(tmp,1,87)+ud_put(tmp,2,65)+ud_put(tmp,3,80)+ud_put(tmp,4,95)+ud_put(tmp,5,77)+ud_put(tmp,6,79)+ud_put(tmp,7,78)+
          ud_put(tmp,8,73)+ud_put(tmp,9,84)+ud_put(tmp,10,79)+ud_put(tmp,11,82)+ud_put(tmp,12,32)+ud_put(tmp,13,97)+ud_put(tmp,14,99)+ud_put(tmp,15,116)+
          ud_put(tmp,16,105)+ud_put(tmp,17,111)+ud_put(tmp,18,110)+ud_put(tmp,19,61) in
  ud_emit_b(tmp, 20);

/// Emits the no_swap action status.
effect(mmap, write) fn sm_emit_act_no_swap(tmp:int) -> int =
  let _ = ud_put(tmp,0,78)+ud_put(tmp,1,79)+ud_put(tmp,2,95)+ud_put(tmp,3,83)+ud_put(tmp,4,87)+ud_put(tmp,5,65)+ud_put(tmp,6,80)+ud_put(tmp,7,10) in
  ud_emit_b(tmp, 8);

/// Emits the ok action status.
effect(mmap, write) fn sm_emit_act_ok(tmp:int) -> int =
  let _ = ud_put(tmp,0,79)+ud_put(tmp,1,75)+ud_put(tmp,2,10) in
  ud_emit_b(tmp, 3);

/// Emits the warn action status.
effect(mmap, write) fn sm_emit_act_warn(tmp:int) -> int =
  let _ = ud_put(tmp,0,87)+ud_put(tmp,1,65)+ud_put(tmp,2,82)+ud_put(tmp,3,78)+ud_put(tmp,4,95)+ud_put(tmp,5,78)+ud_put(tmp,6,79)+ud_put(tmp,7,95)+
          ud_put(tmp,8,82)+ud_put(tmp,9,65)+ud_put(tmp,10,77)+ud_put(tmp,11,10) in
  ud_emit_b(tmp, 12);

/// Emits the reset_dry_run action status.
effect(mmap, write) fn sm_emit_act_reset_dr(tmp:int, dry_run:int) -> int =
  let _ = ud_put(tmp,0,82)+ud_put(tmp,1,69)+ud_put(tmp,2,83)+ud_put(tmp,3,69)+ud_put(tmp,4,84)+ud_put(tmp,5,95)+ud_put(tmp,6,69)+ud_put(tmp,7,76)+
          ud_put(tmp,8,73)+ud_put(tmp,9,71)+ud_put(tmp,10,73)+ud_put(tmp,11,66)+ud_put(tmp,12,76)+ud_put(tmp,13,69)+ud_put(tmp,14,32)+ud_put(tmp,15,100)+
          ud_put(tmp,16,114)+ud_put(tmp,17,121)+ud_put(tmp,18,95)+ud_put(tmp,19,114)+ud_put(tmp,20,117)+ud_put(tmp,21,110)+ud_put(tmp,22,61)+
          ud_put(tmp,23,dry_run == 1 ? 49 : 48)+ud_put(tmp,24,10) in
  ud_emit_b(tmp, 25);

/// Emits a CLI argument error message for memory-check mode.
effect(mmap, write) fn sm_emit_err_arg(tmp:int) -> int =
  let _ = ud_put(tmp,0,69)+ud_put(tmp,1,82)+ud_put(tmp,2,82)+ud_put(tmp,3,32)+ud_put(tmp,4,115)+ud_put(tmp,5,119)+ud_put(tmp,6,97)+ud_put(tmp,7,112)+
          ud_put(tmp,8,45)+ud_put(tmp,9,109)+ud_put(tmp,10,111)+ud_put(tmp,11,110)+ud_put(tmp,12,105)+ud_put(tmp,13,116)+ud_put(tmp,14,111)+ud_put(tmp,15,114)+
          ud_put(tmp,16,58)+ud_put(tmp,17,32)+ud_put(tmp,18,98)+ud_put(tmp,19,97)+ud_put(tmp,20,100)+ud_put(tmp,21,32)+ud_put(tmp,22,97)+ud_put(tmp,23,114)+
          ud_put(tmp,24,103)+ud_put(tmp,25,10) in
  ud_write(2, tmp, 26);

/// Emits an I/O error message for memory-check mode.
effect(mmap, write) fn sm_emit_err_io(tmp:int) -> int =
  let _ = ud_put(tmp,0,69)+ud_put(tmp,1,82)+ud_put(tmp,2,82)+ud_put(tmp,3,32)+ud_put(tmp,4,115)+ud_put(tmp,5,119)+ud_put(tmp,6,97)+ud_put(tmp,7,112)+
          ud_put(tmp,8,45)+ud_put(tmp,9,109)+ud_put(tmp,10,111)+ud_put(tmp,11,110)+ud_put(tmp,12,105)+ud_put(tmp,13,116)+ud_put(tmp,14,111)+ud_put(tmp,15,114)+
          ud_put(tmp,16,58)+ud_put(tmp,17,32)+ud_put(tmp,18,105)+ud_put(tmp,19,111)+ud_put(tmp,20,10) in
  ud_write(2, tmp, 21);

/// Evaluates server-swap-monitor.sh policy over meminfo_path without mutating live swap.
effect(openat, read, write, close, mmap) fn sm_eval_meminfo(meminfo_path:int, dry_run:int, mem:int) -> int =
  let buf = mem + 0 in
  let ctx = mem + 131072 in
  let tmp = mem + 133632 in
  let ectx = mem + 134144 in
  let fd = ud_open_ro(meminfo_path) in
  fd < 0 ? (let _e = sm_emit_err_io(tmp) in 65 + (_e & 0)) :
  (let n = ud_read(fd, buf, 65536) in
   let _c = ud_close(fd) in
   n <= 0 ? (let _e = sm_emit_err_io(tmp) in 65 + ((_c + _e) & 0)) :
   (let _0 = ud_put_u64(ctx, 0, buf) in
    let _1 = ud_put_u64(ctx, 8, n) in
    let _2 = ud_put_u64(ctx, 32, 0) in
    let _3 = ud_put_u64(ctx, 40, 0) in
    let _4 = ud_put_u64(ctx, 48, 0) in
    let _s = iterate(sm_scan_line_step, 512, 0, ctx + ((_0 + _1 + _2 + _3 + _4) & 0)) in
    let swap_total = ud_get_u64(ctx, 32) in
    let swap_free = ud_get_u64(ctx, 40) in
    let mem_avail = ud_get_u64(ctx, 48) in
    swap_total == 0 ?
      (let _w1 = sm_emit_action_prefix(tmp) in
       let _w2 = sm_emit_act_no_swap(tmp) in
       0 + ((_c + _s + _w1 + _w2) & 0)) :
    (let raw_used = swap_total - swap_free in
     let swap_used = raw_used > 0 ? raw_used : 0 in
     let swap_pct = (swap_used * 100) / swap_total in
     let safety_buffer_kb = 1048576 in
     let _p1 = sm_emit_swap_hdr(tmp) in
     let _p2 = sm_emit_u64(swap_pct, tmp, ectx) in
     let _p3 = sm_emit_pct_used(tmp) in
     let _p4 = sm_emit_u64(swap_used / 1024, tmp, ectx) in
     let _p5 = sm_emit_mib_ram(tmp) in
     let _p6 = sm_emit_u64(mem_avail / 1024, tmp, ectx) in
     let _p7 = sm_emit_mib_nl(tmp) in
     let _ap = sm_emit_action_prefix(tmp) in
     let _ac = swap_pct <= 80 ? sm_emit_act_ok(tmp) :
               (mem_avail <= swap_used + safety_buffer_kb ? sm_emit_act_warn(tmp) :
                sm_emit_act_reset_dr(tmp, dry_run)) in
     0 + ((_c + _s + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _ap + _ac) & 0))));

/// Fail-closed CLI handler for --swap-monitor [--dry-run] [--meminfo <path>].
effect(openat, read, write, close, mmap) fn sm_run_cli(argc:int, mem:int) -> int =
  let tmp = mem + 133632 in
  let def_path = mem + 135168 in
  let _dp = sm_wr_proc_meminfo(def_path) in
  argc == 2 ? sm_eval_meminfo(def_path, 0, mem) :
  (argc == 3 ?
    (let a2 = cli_argv_ptr(2) in
     sm_is_dry_run_flag(a2) == 1 ? sm_eval_meminfo(def_path, 1, mem) :
     (let _e = sm_emit_err_arg(tmp) in 64 + ((_dp + _e) & 0))) :
   (argc == 4 ?
     (let a2 = cli_argv_ptr(2) in
      let a3 = cli_argv_ptr(3) in
      sm_is_meminfo_flag(a2) == 1 ? sm_eval_meminfo(a3, 0, mem) :
      (let _e = sm_emit_err_arg(tmp) in 64 + ((_dp + _e) & 0))) :
    (argc == 5 ?
      (let a2 = cli_argv_ptr(2) in
       let a3 = cli_argv_ptr(3) in
       let a4 = cli_argv_ptr(4) in
       (sm_is_dry_run_flag(a2) == 1 && sm_is_meminfo_flag(a3) == 1) ? sm_eval_meminfo(a4, 1, mem) :
       ((sm_is_meminfo_flag(a2) == 1 && sm_is_dry_run_flag(a4) == 1) ? sm_eval_meminfo(a3, 1, mem) :
        (let _e = sm_emit_err_arg(tmp) in 64 + ((_dp + _e) & 0)))) :
     (let _e = sm_emit_err_arg(tmp) in 64 + ((_dp + _e) & 0)))));

/// Dispatches gs_unit_drift CLI subcommands and returns exit code.
effect(openat, read, write, close, mmap) fn ud_main() -> int =
  let mem = ud_mmap_rw(262144) in
  let argc = cli_argc() in
  argc < 2 ? (let _e = ud_emit_err_open(mem + 133632) in 1 + (_e & 0)) :
  (let a1 = cli_argv_ptr(1) in
   ud_is_selftest(a1) == 1 ? ud_run_selftest(mem) :
   sm_is_swap_monitor_flag(a1) == 1 ? sm_run_cli(argc, mem) :
   (argc < 3 ? (let _e = ud_emit_err_open(mem + 133632) in 1 + (_e & 0)) :
    (let a2 = cli_argv_ptr(2) in
     ud_is_policy_flag(a1) == 1 ? ud_run_policy(a2, mem) :
     (let fd1 = ud_open_ro(a1) in
     let fd2 = ud_open_ro(a2) in
     (fd1 < 0 || fd2 < 0) ?
       (let _c1 = fd1 >= 0 ? ud_close(fd1) : 0 in
        let _c2 = fd2 >= 0 ? ud_close(fd2) : 0 in
        let _e = ud_emit_err_open(mem + 133632) in
        1 + ((_c1 + _c2 + _e) & 0)) :
     (let n1 = ud_read(fd1, mem + 0, 65536) in
      let n2 = ud_read(fd2, mem + 65536, 65536) in
      let _c1 = ud_close(fd1) in
      let _c2 = ud_close(fd2) in
      let d = ud_compare(mem + 0, n1 > 0 ? n1 : 0, mem + 65536, n2 > 0 ? n2 : 0, mem, 0) in
      let _w = d == 0 ? ud_emit_ok(mem + 133632) : ud_emit_fail(mem + 133632, d) in
      (d == 0 ? 0 : 2) + ((_c1 + _c2 + _w) & 0))))));

/// Entry point for gs_unit_drift CLI.
fn main() -> int = ud_main();
