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

effect(openat) fn ud_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(read)   fn ud_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write)  fn ud_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close)  fn ud_close(fd:int) -> int = sys_close(fd);
effect(mmap)   fn ud_mmap_rw(n:int) -> int = sys_mmap_rw(n);

effect(mmap) fn ud_cb(p:int, i:int) -> int = buf_byte(p, i) & 255;

effect(mmap) fn ud_put(p:int, i:int, b:int) -> int =
  let _w = buf_set_byte(p, i, b & 255) in (_w & 0);

// Store 8-bit ASCII byte helper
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

effect(mmap) fn ud_get_u64(p:int, off:int) -> int =
  (ud_cb(p, off + 0)) |
  (ud_cb(p, off + 1) << 8) |
  (ud_cb(p, off + 2) << 16) |
  (ud_cb(p, off + 3) << 24) |
  (ud_cb(p, off + 4) << 32) |
  (ud_cb(p, off + 5) << 40) |
  (ud_cb(p, off + 6) << 48) |
  (ud_cb(p, off + 7) << 56);

effect(mmap, write) fn ud_emit_b(p:int, n:int) -> int =
  let _w = ud_write(1, p, n) in (_w & 0);

effect(mmap, write) fn ud_emit_c(tmp:int, c:int) -> int =
  let _p = ud_put(tmp, 0, c) in ud_emit_b(tmp, 1);

effect(mmap, write) fn ud_emit_digit(tmp:int, d:int) -> int =
  ud_emit_c(tmp, 48 + (d & 15));

// Copy literal string into buffer using 8-char chunks is verbose; write byte helper
effect(mmap) fn ud_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

effect(mmap) fn ud_match_str_step(acc:int, i:int, ctx:int) -> int =
  acc == 0 ? 0 :
  (let p1 = ud_get_u64(ctx, 0) in
   let o1 = ud_get_u64(ctx, 8) in
   let p2 = ud_get_u64(ctx, 16) in
   let o2 = ud_get_u64(ctx, 24) in
   ud_cb(p1, o1 + i) == ud_cb(p2, o2 + i) ? 1 : 0);

effect(mmap) fn ud_mem_eq(p1:int, o1:int, p2:int, o2:int, n:int, ctx:int) -> int =
  let _0 = ud_put_u64(ctx, 0, p1) in
  let _1 = ud_put_u64(ctx, 8, o1) in
  let _2 = ud_put_u64(ctx, 16, p2) in
  let _3 = ud_put_u64(ctx, 24, o2) in
  n == 0 ? 1 : iterate(ud_match_str_step, n, 1, ctx + ((_0 + _1 + _2 + _3) & 0));

// Normalize boolean yes->true (len=4), no->false (len=5)
// Returns 1 if buf[off..off+len] == "yes" or "true"
effect(mmap) fn ud_is_true_tok(p:int, o:int, n:int) -> int =
  (n == 3 && ud_cb(p, o) == 121 && ud_cb(p, o + 1) == 101 && ud_cb(p, o + 2) == 115) ? 1 :
  ((n == 4 && ud_cb(p, o) == 116 && ud_cb(p, o + 1) == 114 && ud_cb(p, o + 2) == 117 && ud_cb(p, o + 3) == 101) ? 1 : 0);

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
effect(mmap) fn ud_find_argv_step(found:int, i:int, ctx:int) -> int =
  found >= 0 ? found :
  (let p = ud_get_u64(ctx, 0) in
   let base = ud_get_u64(ctx, 8) in
   let o = base + i in
   (ud_cb(p, o) == 97 && ud_cb(p, o + 1) == 114 && ud_cb(p, o + 2) == 103 &&
    ud_cb(p, o + 3) == 118 && ud_cb(p, o + 4) == 91 && ud_cb(p, o + 5) == 93 &&
    ud_cb(p, o + 6) == 61) ? (o + 7) : (0 - 1));

effect(mmap) fn ud_find_semi_step(found:int, i:int, ctx:int) -> int =
  found >= 0 ? found :
  (let p = ud_get_u64(ctx, 0) in
   let base = ud_get_u64(ctx, 8) in
   let o = base + i in
   ud_cb(p, o) == 59 ? o : (0 - 1));

// Trim leading ws: returns new offset
effect(mmap) fn ud_ltrim_step(pos:int, i:int, ctx:int) -> int =
  let p = ud_get_u64(ctx, 0) in
  let lim = ud_get_u64(ctx, 8) in
  pos < lim && ud_is_ws(ud_cb(p, pos)) == 1 ? (pos + 1) : pos;

// Trim trailing ws: returns new end
effect(mmap) fn ud_rtrim_step(ep:int, i:int, ctx:int) -> int =
  let p = ud_get_u64(ctx, 0) in
  let lo = ud_get_u64(ctx, 8) in
  ep > lo && ud_is_ws(ud_cb(p, ep - 1)) == 1 ? (ep - 1) : ep;

// Normalize value slice [s..e) into table slot: writes (off, len) into slot table (16B per key).
// Handles `{ ... argv[]=CMD ; ... }` for ExecStart / ExecStartPre.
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
effect(mmap) fn ud_find_eq_step(found:int, i:int, ctx:int) -> int =
  found >= 0 ? found :
  (let p = ud_get_u64(ctx, 0) in
   let base = ud_get_u64(ctx, 8) in
   ud_cb(p, base + i) == 61 ? (base + i) : (0 - 1));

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
effect(mmap) fn ud_find_nl_step(found:int, i:int, ctx:int) -> int =
  found >= 0 ? found :
  (let p = ud_get_u64(ctx, 0) in
   let base = ud_get_u64(ctx, 8) in
   ud_cb(p, base + i) == 10 ? (base + i) : (0 - 1));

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

effect(mmap) fn ud_init_tbl_step(acc:int, k:int, tbl:int) -> int =
  let _0 = ud_put_u64(tbl + (k * 16), 0, 0) in
  let _1 = ud_put_u64(tbl + (k * 16), 8, 0) in
  acc + ((_0 + _1) & 0);

effect(mmap) fn ud_parse_buf(buf:int, total:int, tbl:int, ctx:int, sctx:int) -> int =
  let _i = iterate(ud_init_tbl_step, 8, 0, tbl) in
  let _0 = ud_put_u64(ctx, 0, buf) in
  let _1 = ud_put_u64(ctx, 8, total) in
  let _2 = ud_put_u64(ctx, 16, 0) in
  let _3 = ud_put_u64(ctx, 24, tbl) in
  let _4 = ud_put_u64(ctx, 32, sctx) in
  iterate(ud_parse_step, 512, 0, ctx + ((_i + _0 + _1 + _2 + _3 + _4) & 0));

// Compare two parsed key values (with boolean synonym normalization)
effect(mmap) fn ud_vals_eq(b1:int, t1:int, b2:int, t2:int, k:int, ctx:int) -> int =
  let o1 = ud_get_u64(t1 + (k * 16), 0) in
  let n1 = ud_get_u64(t1 + (k * 16), 8) in
  let o2 = ud_get_u64(t2 + (k * 16), 0) in
  let n2 = ud_get_u64(t2 + (k * 16), 8) in
  (ud_is_true_tok(b1, o1, n1) == 1 && ud_is_true_tok(b2, o2, n2) == 1) ? 1 :
  ((ud_is_false_tok(b1, o1, n1) == 1 && ud_is_false_tok(b2, o2, n2) == 1) ? 1 :
  (n1 != n2 ? 0 : ud_mem_eq(b1, o1, b2, o2, n1, ctx)));

// Emit "DRIFT key=<id>\n"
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

effect(mmap) fn ud_is_policy_flag(p:int) -> int =
  (p != 0 &&
   ud_cb(p, 0) == 45 && ud_cb(p, 1) == 45 &&
   ud_cb(p, 2) == 112 && ud_cb(p, 3) == 111 &&
   ud_cb(p, 4) == 108 && ud_cb(p, 5) == 105 &&
   ud_cb(p, 6) == 99 && ud_cb(p, 7) == 121 &&
   ud_cb(p, 8) == 0) ? 1 : 0;

effect(mmap, write) fn ud_emit_u64_dec(tmp:int, v:int) -> int =
  v >= 10 ?
    (let q = v / 10 in
     let r = v - (q * 10) in
     let _0 = ud_put(tmp, 0, 48 + (q % 10)) in
     let _1 = ud_put(tmp, 1, 48 + r) in
     ud_emit_b(tmp, 2 + ((_0 + _1) & 0))) :
    (let _0 = ud_put(tmp, 0, 48 + v) in
     ud_emit_b(tmp, 1 + (_0 & 0)));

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
effect(mmap) fn ud_cnt_tabs_step(acc:int, i:int, ctx:int) -> int =
  let p = ud_get_u64(ctx, 0) in
  let o = ud_get_u64(ctx, 8) in
  ud_cb(p, o + i) == 9 ? (acc + 1) : acc;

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

effect(mmap) fn ud_validate_policy_buf(buf:int, n:int, ctx:int, sctx:int) -> int =
  let _0 = ud_put_u64(ctx, 0, buf) in
  let _1 = ud_put_u64(ctx, 8, n) in
  let _2 = ud_put_u64(ctx, 16, 0) in
  let _3 = ud_put_u64(ctx, 24, sctx) in
  iterate(ud_policy_line_step, 512, 0, ctx + ((_0 + _1 + _2 + _3) & 0));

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

effect(mmap) fn ud_is_selftest(p:int) -> int =
  (p != 0 &&
   ud_cb(p, 0) == 45 && ud_cb(p, 1) == 45 &&
   ud_cb(p, 2) == 115 && ud_cb(p, 3) == 101 &&
   ud_cb(p, 4) == 108 && ud_cb(p, 5) == 102 &&
   ud_cb(p, 6) == 116 && ud_cb(p, 7) == 101 &&
   ud_cb(p, 8) == 115 && ud_cb(p, 9) == 116 &&
   ud_cb(p, 10) == 0) ? 1 : 0;

// Helper to write short ASCII bytes into buffer for selftest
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

effect(openat, read, write, close, mmap) fn ud_main() -> int =
  let mem = ud_mmap_rw(262144) in
  let argc = cli_argc() in
  argc < 2 ? (let _e = ud_emit_err_open(mem + 133632) in 1 + (_e & 0)) :
  (let a1 = cli_argv_ptr(1) in
   ud_is_selftest(a1) == 1 ? ud_run_selftest(mem) :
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

fn main() -> int = ud_main();
