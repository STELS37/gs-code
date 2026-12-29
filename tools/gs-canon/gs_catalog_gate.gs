import "std/slice.gs"
import std/slice
import "gs_ob_common.gs"
import "../gs-symbol-store/gs_symstore_cas_common.gs"
// tools/gs-canon/gs_catalog_gate.gs
// Pure-GS Zero-Libc Mandatory CI Catalog Validator (DET=2/2, zero_libc=1)
// Validates canonical ci/checks.tsv:
//   - Valid JSON object with non-empty "checks" array (rc=15)
//   - All 13 required canonical fields on every check entry (rc=11)
//   - Unique check id across catalog (rc=12)
//   - All depends_on references exist (rc=13)
//   - No cycles in depends_on graph via iterative Kahn topo-sort (rc=14)
//   - All inputs file paths exist on disk (rc=16)
//   - All non-builtin tool paths exist on disk (rc=17)
// Subcommands:
//   --self-test                     (runs 6 frozen golden-vector cases)
//   check <catalog_path> [root_dir] (validates catalog file against root_dir)
//   (no args)                       (validates ci/checks.tsv against .)




// Existing scratch below 2 MiB remains at its original offsets. The catalog
// occupies an independent 2 MiB region. Six 1024-word tables reuse the old
// catalog prefix [65536,114688), and its next byte is the EOF probe.
/// Return the isolated catalog byte-buffer base in the 4 MiB arena.
fn cgt_catalog_base(st:int) -> int = st + 2097152;
/// Maximum complete catalog bytes, excluding the separate EOF probe.
fn cgt_catalog_cap() -> int = 2097152;
/// Maximum TSV rows shared by the validator and its passive planners.
fn cgt_row_cap() -> int = 1024;

/// Read bounded catalog bytes and distinguish EOF, read failure and overflow.
effect(openat, read, close) fn read_loop_step(acc:int, i:int, st:int) -> int =
  sget(st, 91) != 0 ? acc :
  let rem = cgt_catalog_cap() - acc in
  let chunk = rem <= 0 ? 1 : (rem > 65536 ? 65536 : rem) in
  let dst = rem <= 0 ? st + 114688 : cgt_catalog_base(st) + acc in
  let n = sys_read(sget(st, 2), dst, chunk) in
  (n < 0 || n > chunk) ? (let u = sset(st, 91, 2) in acc + (u & 0)) :
  n == 0 ? (let u = sset(st, 91, 1) in acc + (u & 0)) :
  rem <= 0 ? (let u = sset(st, 91, 3) in acc + (u & 0)) : acc + n;

/// Return only a complete catalog byte count; -1 missing, -2 read/incomplete, -3 overflow.
effect(openat, read, close) fn read_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let s1 = sset(sset(st, 2, fd), 91, 0) in
  let n = iterate(read_loop_step, 4096, 0, s1) in
  let cl = sys_close(fd + (n & 0)) in
  let status = sget(s1 + (cl & 0), 91) in
  let s2 = sset(s1, 3, n) in
  (status == 1 ? n : (status == 3 ? (0 - 3) : (0 - 2))) + (s2 & 0);

/// Map a failed catalog read to the existing missing or explicit completeness status.
fn cgt_read_rc(n:int) -> int = n == (0 - 3) ? 205 : n == (0 - 2) ? 204 : 203;

/// gs_catalog_gate: cstr copy step (acc, i, ctx) -> int =.
fn cstr_copy_step(acc:int, i:int, ctx:int) -> int =
  buf_u64(ctx, 16) != 0 ? acc :
  let dst = buf_u64(ctx, 0) in
  let src = buf_u64(ctx, 8) in
  let b = ub(src, i) in
  b == 0 ? (let u = (let _bsw28 = buf_set_u64(ctx, 16, 1) in ctx) in acc + (u & 0)) :
  let u = wr_b(dst, acc, b) in
  (acc + 1) + (u & 0);

/// gs_catalog_gate: set root (st, root_ptr) -> int =.
fn set_root(st:int, root_ptr:int) -> int =
  let _u1 = buf_set_u64(st, 560, st + 1133000) in
  let _u2 = buf_set_u64(st, 568, root_ptr) in
  let _u3 = buf_set_u64(st, 576, 0) in
  let len = iterate(cstr_copy_step, 1000, 0, st + 560) in
  sset(st, 20, len);

/// gs_catalog_gate: gctg set root dot (st) -> int =.
fn gctg_set_root_dot(st:int) -> int =
  let u = wr_b(st, 1133000, 46) in
  sset(st + (u & 0), 20, 1);

/// gs_catalog_gate: copy in step (acc, i, st) -> int =.
fn copy_in_step(acc:int, i:int, st:int) -> int =
  let base = sget(st, 22) in
  let pos = sget(st, 32) in
  let off = sget(st, 33) in
  let u = wr_b(st, 1136000 + off + i, ub(base, pos + i)) in
  acc + (u & 0);

/// gs_catalog_gate: copy root step (acc, i, st) -> int =.
fn copy_root_step(acc:int, i:int, st:int) -> int =
  let u = wr_b(st, 1136000 + i, ub(st, 1133000 + i)) in
  acc + (u & 0);

/// gs_catalog_gate: path exists [effect(openat, read, close)] (st, pstart, plen) -> int =.
effect(openat, read, close) fn path_exists(st:int, pstart:int, plen:int) -> int =
  plen <= 0 ? 0 :
  let base = sget(st, 22) in
  let is_abs = ub(base, pstart) == 47 ? 1 : 0 in
  let rlen = sget(st, 20) in
  let off0 = is_abs == 1 ? 0 :
    (let r1 = iterate(copy_root_step, rlen, 0, st) in
     let u1 = wr_b(st + (r1 & 0), 1136000 + rlen, 47) in
     (rlen + 1) + (u1 & 0)) in
  let s1 = sset(sset(st, 32, pstart), 33, off0) in
  let r2 = iterate(copy_in_step, plen > 3000 ? 3000 : plen, 0, s1) in
  let end_off = off0 + (plen > 3000 ? 3000 : plen) in
  let u2 = wr_b(s1 + (r2 & 0), 1136000 + end_off, 0) in
  let fd = sys_openat(0 - 100, st + 1136000 + (u2 & 0), 131072, 0) in
  fd < 0 ? 0 :
  let cl = sys_close(fd) in
  1 + (cl & 0);

/// gs_catalog_gate: eq bytes step (acc, i, st) -> int =.
fn eq_bytes_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let base = sget(st, 22) in
  let a = sget(st, 34) in
  let b = sget(st, 35) in
  ub(base, a + i) == ub(base, b + i) ? 1 : 0;

/// gs_catalog_gate: slice eq (st, a_start, a_len, b_start, ...) -> int =.
fn slice_eq(st:int, a_start:int, a_len:int, b_start:int, b_len:int) -> int =
  a_len != b_len ? 0 :
  let s1 = sset(sset(st, 34, a_start), 35, b_start) in
  iterate(eq_bytes_step, a_len, 1, s1);

/// gs_catalog_gate: eq lit2 (b, s, c0, c1) -> int =.
fn eq_lit2(b:int, s:int, c0:int, c1:int) -> int =
  (ub(b, s) == c0 && ub(b, s + 1) == c1) ? 1 : 0;
/// gs_catalog_gate: eq lit3 (b, s, c0, c1, ...) -> int =.
fn eq_lit3(b:int, s:int, c0:int, c1:int, c2:int) -> int =
  (ub(b, s) == c0 && ub(b, s + 1) == c1 && ub(b, s + 2) == c2) ? 1 : 0;
/// gs_catalog_gate: eq lit4 (b, s, c0, c1, ...) -> int =.
fn eq_lit4(b:int, s:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (eq_lit2(b, s, c0, c1) == 1 && eq_lit2(b, s + 2, c2, c3) == 1) ? 1 : 0;

/// gs_catalog_gate: is builtin tool (b, s, len) -> int =.
fn is_builtin_tool(b:int, s:int, len:int) -> int =
  (len == 2 && eq_lit2(b, s, 115, 104) == 1) ? 1 :
  (len == 2 && eq_lit2(b, s, 103, 115) == 1) ? 1 :
  (len == 7 && eq_lit4(b, s, 103, 115, 45, 115) == 1 && eq_lit3(b, s + 4, 101, 101, 100) == 1) ? 1 :
  (len == 3 && eq_lit3(b, s, 103, 105, 116) == 1) ? 1 :
  (len == 3 && eq_lit3(b, s, 101, 110, 118) == 1) ? 1 :
  (len == 4 && eq_lit4(b, s, 98, 97, 115, 104) == 1) ? 1 :
  (len == 7 && eq_lit4(b, s, 112, 121, 116, 104) == 1 && eq_lit3(b, s + 4, 111, 110, 51) == 1) ? 1 : 0;

/// gs_catalog_gate: classify key (b, s, len) -> int =.
fn classify_key(b:int, s:int, len:int) -> int =
  (len == 2 && eq_lit2(b, s, 105, 100) == 1) ? 0 :
  (len == 4 && eq_lit4(b, s, 116, 111, 111, 108) == 1) ? 2 :
  (len == 6 && eq_lit4(b, s, 115, 111, 117, 114) == 1 && eq_lit2(b, s + 4, 99, 101) == 1) ? 1 :
  (len == 6 && eq_lit4(b, s, 105, 110, 112, 117) == 1 && eq_lit2(b, s + 4, 116, 115) == 1) ? 3 :
  (len == 6 && eq_lit4(b, s, 115, 116, 97, 116) == 1 && eq_lit2(b, s + 4, 117, 115) == 1) ? 12 :
  (len == 6 && eq_lit4(b, s, 99, 104, 101, 99) == 1 && eq_lit2(b, s + 4, 107, 115) == 1) ? 20 :
  (len == 7 && eq_lit4(b, s, 99, 111, 109, 109) == 1 && eq_lit3(b, s + 4, 97, 110, 100) == 1) ? 11 :
  (len == 8 && eq_lit4(b, s, 101, 120, 112, 101) == 1 && eq_lit4(b, s + 4, 99, 116, 101, 100) == 1) ? 5 :
  (len == 9 && eq_lit4(b, s, 109, 97, 110, 100) == 1 && eq_lit4(b, s + 4, 97, 116, 111, 114) == 1 && ub(b, s + 8) == 121) ? 9 :
  (len == 10 && eq_lit4(b, s, 100, 101, 112, 101) == 1 && eq_lit4(b, s + 4, 110, 100, 115, 95) == 1 && eq_lit2(b, s + 8, 111, 110) == 1) ? 4 :
  (len == 11 && eq_lit4(b, s, 118, 101, 114, 105) == 1 && eq_lit4(b, s + 4, 102, 105, 101, 100) == 1 && eq_lit3(b, s + 8, 95, 97, 116) == 1) ? 7 :
  (len == 12 && eq_lit4(b, s, 109, 97, 120, 95) == 1 && eq_lit4(b, s + 4, 97, 103, 101, 95) == 1 && eq_lit4(b, s + 8, 100, 97, 121, 115) == 1) ? 8 :
  (len == 13 && eq_lit4(b, s, 114, 101, 97, 108) == 1 && eq_lit4(b, s + 4, 95, 102, 97, 105) == 1 && eq_lit4(b, s + 8, 108, 117, 114, 101) == 1 && ub(b, s + 12) == 115) ? 6 :
  (len == 14 && eq_lit4(b, s, 101, 120, 101, 109) == 1 && eq_lit4(b, s + 4, 112, 116, 95, 115) == 1 && eq_lit4(b, s + 8, 99, 114, 105, 112) == 1 && eq_lit2(b, s + 12, 116, 115) == 1) ? 21 :
  (len == 18 && eq_lit4(b, s, 108, 101, 103, 97) == 1 && eq_lit4(b, s + 4, 99, 121, 95, 111) == 1 && eq_lit4(b, s + 8, 98, 108, 105, 103) == 1 && eq_lit4(b, s + 12, 97, 116, 105, 111) == 1 && eq_lit2(b, s + 16, 110, 115) == 1) ? 10 :
  (0 - 1);

/// gs_catalog_gate: is ws (c) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;.

/// gs_catalog_gate: scan str step (acc, i, st) -> int =.
fn scan_str_step(acc:int, i:int, st:int) -> int =
  let done = sget(st, 36) in
  done == 1 ? acc :
  let len = sget(st, 3) in
  let base = sget(st, 22) in
  acc >= len ? (let u = sset(sset(st, 11, 1), 36, 1) in acc + (u & 0)) :
  let c = ub(base, acc) in
  let esc = sget(st, 37) in
  esc == 1 ? (let u = sset(st, 37, 0) in (acc + 1) + (u & 0)) :
  c == 92 ? (let u = sset(st, 37, 1) in (acc + 1) + (u & 0)) :
  c == 34 ? (let u = sset(st, 36, 1) in acc + (u & 0)) :
  (acc + 1);

/// gs_catalog_gate: read json str (st, p) -> int =.
fn read_json_str(st:int, p:int) -> int =
  let s0 = sset(sset(st, 36, 0), 37, 0) in
  let end_q = iterate(scan_str_step, 4096, p + 1, s0) in
  let s1 = sset(sset(s0, 38, p + 1), 39, end_q - (p + 1)) in
  (end_q + 1) + (s1 & 0);

/// gs_catalog_gate: record check id (st, s, len) -> int =.
fn record_check_id(st:int, s:int, len:int) -> int =
  let idx = sget(st, 4) in
  idx >= 512 ? sset(st, 11, 1) :
  let off = 1048576 + idx * 24 in
  let _u1 = buf_set_u64(st, off, s) in
  let _u2 = buf_set_u64(st, off + 8, len) in
  let s1 = sset(sset(st, 14, idx), 4, idx + 1) in
  sset(s1, 31, 1);

/// gs_catalog_gate: record dep (st, from_idx, s, len) -> int =.
fn record_dep(st:int, from_idx:int, s:int, len:int) -> int =
  let ne = sget(st, 15) in
  ne >= 2048 ? sset(st, 11, 1) :
  let off = 1065000 + ne * 24 in
  let _u1 = buf_set_u64(st, off, from_idx) in
  let _u2 = buf_set_u64(st, off + 8, s) in
  let _u3 = buf_set_u64(st, off + 16, len) in
  sset(st, 15, ne + 1);

/// gs_catalog_gate: record src (st, s, len) -> int =.
fn record_src(st:int, s:int, len:int) -> int =
  let ns = sget(st, 46) in
  ns >= 1024 ? st :
  let off = 1200000 + ns * 16 in
  let u1 = (let _bsw29 = buf_set_u64(st, off, s) in st) in
  let u2 = (let _bsw30 = buf_set_u64(u1, off + 8, len) in u1) in
  sset(u2, 46, ns + 1);

/// gs_catalog_gate: on str token [effect(openat, read, close)] (st, s, len) -> int =.
effect(openat, read, close) fn on_str_token(st:int, s:int, len:int) -> int =
  let base = sget(st, 22) in
  let in_ch = sget(st, 16) in
  let od = sget(st, 17) in
  let ad = sget(st, 18) in
  let exp = sget(st, 23) in
  let kind = classify_key(base, s, len) in
  (od == 1 && ad == 0 && exp == 0 && kind == 21) ? sset(st, 19, 21) :
  (in_ch == 0 && od == 1 && ad == 0 && exp == 0 && kind == 20) ? sset(st, 19, 20) :
  (sget(st, 47) == 1 && od == 1 && ad == 1) ? record_src(st, s, len) :
  (in_ch == 1 && od == 2 && ad == 1 && exp == 0) ?
    ((kind >= 0 && kind <= 12) ?
      let m = sget(st, 13) | (1 << kind) in
      sset(sset(st, 13, m), 19, kind) :
      sset(st, 19, 0 - 1)) :
  (in_ch == 1 && od == 2 && ad == 1 && exp == 1) ?
    let k = sget(st, 19) in
    let s1 = sset(st, 23, 0) in
    (k == 0 ? record_check_id(s1, s, len) :
     (k == 1 ? record_src(s1, s, len) :
     (k == 2 ? ((sget(s1, 21) == 0 && is_builtin_tool(base, s, len) == 0 && path_exists(s1, s, len) == 0) ? s_inc(s1, 10) : s1) : s1))) :
  (in_ch == 1 && od == 2 && ad == 2) ?
    let k = sget(st, 19) in
    (k == 4 ? record_dep(st, sget(st, 14), s, len) :
     (k == 3 ? ((sget(st, 21) == 0 && path_exists(st, s, len) == 0) ? s_inc(st, 9) : st) : st)) :
  st;

/// gs_catalog_gate: scan step [effect(openat, read, close)] (pos, i, st) -> int =.
effect(openat, read, close) fn scan_step(pos:int, i:int, st:int) -> int =
  let len = sget(st, 3) in
  let pe = sget(st, 11) in
  (pos >= len || pe != 0) ? pos :
  let base = sget(st, 22) in
  let c = ub(base, pos) in
  bslice_is_ws(c) == 1 ? (pos + 1) :
  c == 34 ?
    (let np = read_json_str(st, pos) in
     let s = sget(st, 38) in
     let sl = sget(st, 39) in
     let u = on_str_token(st, s, sl) in
     np + (u & 0)) :
  c == 58 ?
    (let u = (sget(st, 16) == 1 && sget(st, 17) == 2 && sget(st, 18) == 1) ? sset(st, 23, 1) : st in
     (pos + 1) + (u & 0)) :
  c == 44 ?
    (let u = (sget(st, 16) == 1 && sget(st, 17) == 2 && sget(st, 18) == 1) ? sset(st, 23, 0) : st in
     (pos + 1) + (u & 0)) :
  c == 91 ?
    (let ad = sget(st, 18) in
     let in_ch = sget(st, 16) in
     let s0 = (sget(st, 17) == 1 && ad == 0 && sget(st, 19) == 21) ? sset(st, 47, 1) : st in
     let s1 = (in_ch == 0 && sget(s0, 17) == 1 && ad == 0 && sget(s0, 19) == 20) ?
       sset(sset(s0, 16, 1), 18, 1) :
       sset(s0, 18, ad + 1) in
     let s2 = (sget(s1, 16) == 1 && sget(s1, 17) == 2 && sget(s1, 18) == 2) ? sset(s1, 23, 0) : s1 in
     (pos + 1) + (s2 & 0)) :
  c == 93 ?
    (let ad = sget(st, 18) in
     let s1 = ad <= 0 ? sset(st, 11, 1) :
       (sget(st, 47) == 1 && sget(st, 17) == 1 && ad == 1) ? sset(sset(st, 47, 0), 18, 0) :
       (sget(st, 16) == 1 && sget(st, 17) == 1 && ad == 1) ? sset(sset(st, 16, 2), 18, 0) :
       sset(st, 18, ad - 1) in
     (pos + 1) + (s1 & 0)) :
  c == 123 ?
    (let od = sget(st, 17) in
     let s1 = sset(st, 17, od + 1) in
     let s2 = (sget(s1, 16) == 1 && od == 1 && sget(s1, 18) == 1) ?
       sset(sset(sset(sset(s1, 13, 0), 23, 0), 31, 0), 14, sget(s1, 4)) : s1 in
     (pos + 1) + (s2 & 0)) :
  c == 125 ?
    (let od = sget(st, 17) in
     let s1 = od <= 0 ? sset(st, 11, 1) :
       ((sget(st, 16) == 1 && od == 2 && sget(st, 18) == 1) ?
         (let m = sget(st, 13) in
          let u1 = m != 8191 ? s_inc(st, 6) : st in
          let u2 = sget(u1, 31) == 0 ? s_inc(u1, 6) : u1 in
          sset(sset(u2, 17, 1), 23, 0)) :
         sset(st, 17, od - 1)) in
     (pos + 1) + (s1 & 0)) :
  (pos + 1);

/// gs_catalog_gate: dup inner step (acc, j, st) -> int =.
fn dup_inner_step(acc:int, j:int, st:int) -> int =
  let i = sget(st, 40) in
  j <= i ? acc :
  let oi = 1048576 + i * 24 in
  let oj = 1048576 + j * 24 in
  slice_eq(st, buf_u64(st, oi), buf_u64(st, oi + 8), buf_u64(st, oj), buf_u64(st, oj + 8)) == 1 ?
    (acc + 1) : acc;

/// gs_catalog_gate: dup outer step (acc, i, st) -> int =.
fn dup_outer_step(acc:int, i:int, st:int) -> int =
  let nc = sget(st, 4) in
  let s1 = sset(st, 40, i) in
  let dups = iterate(dup_inner_step, nc, 0, s1) in
  (acc + dups) + (s1 & 0);

/// gs_catalog_gate: find id step (acc, j, st) -> int =.
fn find_id_step(acc:int, j:int, st:int) -> int =
  acc >= 0 ? acc :
  let oj = 1048576 + j * 24 in
  slice_eq(st, sget(st, 41), sget(st, 42), buf_u64(st, oj), buf_u64(st, oj + 8)) == 1 ? j : acc;

/// gs_catalog_gate: resolve dep step (acc, e, st) -> int =.
fn resolve_dep_step(acc:int, e:int, st:int) -> int =
  let off = 1065000 + e * 24 in
  let ds = buf_u64(st, off + 8) in
  let dl = buf_u64(st, off + 16) in
  let s1 = sset(sset(st, 41, ds), 42, dl) in
  let idx = iterate(find_id_step, sget(s1, 4), 0 - 1, s1) in
  let u = bslice_put_u32_le_ret(s1, 1115000 + e * 4, idx) in
  idx < 0 ? ((acc + 1) + (u & 0)) : (acc + (u & 0));

/// gs_catalog_gate: init node step (acc, i, st) -> int =.
fn init_node_step(acc:int, i:int, st:int) -> int =
  let _u1 = buf_set_u64(st, 1124000 + i * 8, 0) in
  acc + (st & 0);

/// gs_catalog_gate: zero deg step (acc, i, st) -> int =.
fn zero_deg_step(acc:int, i:int, st:int) -> int =
  let _u1 = buf_set_u64(st, 1128100 + i * 8, 0) in
  acc + (st & 0);

/// gs_catalog_gate: edge deg step (acc, e, st) -> int =.
fn edge_deg_step(acc:int, e:int, st:int) -> int =
  let to = bslice_get_u32_le(st, 1115000 + e * 4) in
  to < 0 ? acc :
  let from = buf_u64(st, 1065000 + e * 24) in
  (buf_u64(st, 1124000 + from * 8) == 0 && buf_u64(st, 1124000 + to * 8) == 0) ?
    (let d = buf_u64(st, 1128100 + from * 8) in
     let _u1 = buf_set_u64(st, 1128100 + from * 8, d + 1) in
     acc + (st & 0)) : acc;

/// gs_catalog_gate: remove zero step (acc, i, st) -> int =.
fn remove_zero_step(acc:int, i:int, st:int) -> int =
  (buf_u64(st, 1124000 + i * 8) == 0 && buf_u64(st, 1128100 + i * 8) == 0) ?
    (let u = (let _bsw31 = buf_set_u64(st, 1124000 + i * 8, 2) in st) in (acc + 1) + (u & 0)) : acc;

/// gs_catalog_gate: kahn round step (rem, r, st) -> int =.
fn kahn_round_step(rem:int, r:int, st:int) -> int =
  rem == 0 ? 0 :
  let nc = sget(st, 4) in
  let ne = sget(st, 15) in
  let z = iterate(zero_deg_step, nc, 0, st) in
  let d = iterate(edge_deg_step, ne, 0, st + (z & 0)) in
  let rm = iterate(remove_zero_step, nc, 0, st + (d & 0)) in
  rm == 0 ? rem : (rem - rm);

/// gs_catalog_gate: validate buf (st, base, len, skip_fs) -> int =.
fn validate_buf(st:int, base:int, len:int, skip_fs:int) -> int =
  let s0 = sset(sset(sset(sset(sset(st, 3, len), 4, 0), 5, 0), 6, 0), 7, 0) in
  let s1 = sset(sset(sset(sset(sset(s0, 8, 0), 9, 0), 10, 0), 11, 0), 12, 0) in
  let s2 = sset(sset(sset(sset(sset(s1, 13, 0), 14, 0), 15, 0), 16, 0), 17, 0) in
  let s2b = sset(sset(s2, 46, 0), 47, 0) in
  let s3 = sset(sset(sset(sset(sset(s2b, 18, 0), 19, 0 - 1), 21, skip_fs), 22, base), 23, 0) in
  let end_pos = iterate(scan_step, len + 8, 0, s3) in
  let pe = sget(s3 + (end_pos & 0), 11) in
  let nc = sget(s3, 4) in
  let in_ch = sget(s3, 16) in
  (pe != 0 || in_ch != 2 || nc <= 0 || sget(s3, 17) != 0 || sget(s3, 18) != 0) ? 15 :
  sget(s3, 6) > 0 ? 11 :
  let dups = iterate(dup_outer_step, nc, 0, s3) in
  dups > 0 ? 12 :
  let ne = sget(s3, 15) in
  let miss_d = iterate(resolve_dep_step, ne, 0, s3) in
  miss_d > 0 ? 13 :
  let in_n = iterate(init_node_step, nc, 0, s3) in
  let rem = iterate(kahn_round_step, nc, nc, s3 + (in_n & 0)) in
  rem > 0 ? 14 :
  sget(s3, 9) > 0 ? 16 :
  sget(s3, 10) > 0 ? 17 : 0;

/// gs_catalog_gate: tj (st, p, b) -> int =.
fn tj(st:int, p:int, b:int) -> int =
  let u = wr_b(st, 1142000 + p, b) in (p + 1) + (u & 0);
/// gs_catalog_gate: tj4 (st, p, a, b, ...) -> int =.
fn tj4(st:int, p:int, a:int, b:int, c:int, d:int) -> int =
  tj(st, tj(st, tj(st, tj(st, p, a), b), c), d);

/// gs_catalog_gate: copy base entry (st, p, id_ch, dep_ch, ...) -> int =.
fn copy_base_entry(st:int, p:int, id_ch:int, dep_ch:int, drop_status:int) -> int =
  let p1 = tj4(st, p, 123, 34, 105, 100) in
  let p2 = tj4(st, p1, 34, 58, 34, id_ch) in
  let p3 = tj4(st, p2, 34, 44, 34, 115) in
  let p4 = tj4(st, p3, 111, 117, 114, 99) in
  let p5 = tj4(st, p4, 101, 34, 58, 34) in
  let p6 = tj4(st, p5, 115, 34, 44, 34) in
  let p7 = tj4(st, p6, 116, 111, 111, 108) in
  let p8 = tj4(st, p7, 34, 58, 34, 115) in
  let p9 = tj4(st, p8, 104, 34, 44, 34) in
  let pa = tj4(st, p9, 105, 110, 112, 117) in
  let pb = tj4(st, pa, 116, 115, 34, 58) in
  let pc = tj4(st, pb, 91, 93, 44, 34) in
  let pd = tj4(st, pc, 100, 101, 112, 101) in
  let pe = tj4(st, pd, 110, 100, 115, 95) in
  let pf = tj4(st, pe, 111, 110, 34, 58) in
  let pg = dep_ch == 0 ? tj(st, tj(st, pf, 91), 93) :
    tj(st, tj4(st, tj(st, pf, 91), 34, dep_ch, 34, 93), 44) in
  let pg2 = dep_ch == 0 ? tj(st, pg, 44) : pg in
  let ph = tj4(st, pg2, 34, 101, 120, 112) in
  let pi = tj4(st, ph, 101, 99, 116, 101) in
  let pj = tj4(st, pi, 100, 34, 58, 49) in
  let pk = tj4(st, pj, 44, 34, 114, 101) in
  let pl = tj4(st, pk, 97, 108, 95, 102) in
  let pm = tj4(st, pl, 97, 105, 108, 117) in
  let pn = tj4(st, pm, 114, 101, 115, 34) in
  let po = tj4(st, pn, 58, 91, 93, 44) in
  let pp = tj4(st, po, 34, 118, 101, 114) in
  let pq = tj4(st, pp, 105, 102, 105, 101) in
  let pr = tj4(st, pq, 100, 95, 97, 116) in
  let ps = tj4(st, pr, 34, 58, 34, 100) in
  let pt = tj4(st, ps, 34, 44, 34, 109) in
  let pu = tj4(st, pt, 97, 120, 95, 97) in
  let pv = tj4(st, pu, 103, 101, 95, 100) in
  let pw = tj4(st, pv, 97, 121, 115, 34) in
  let px = tj4(st, pw, 58, 49, 44, 34) in
  let py = tj4(st, px, 109, 97, 110, 100) in
  let pz = tj4(st, py, 97, 116, 111, 114) in
  let q0 = tj4(st, pz, 121, 34, 58, 116) in
  let q1 = tj4(st, q0, 114, 117, 101, 44) in
  let q2 = tj4(st, q1, 34, 108, 101, 103) in
  let q3 = tj4(st, q2, 97, 99, 121, 95) in
  let q4 = tj4(st, q3, 111, 98, 108, 105) in
  let q5 = tj4(st, q4, 103, 97, 116, 105) in
  let q6 = tj4(st, q5, 111, 110, 115, 34) in
  let q7 = tj4(st, q6, 58, 91, 93, 44) in
  let q8 = tj4(st, q7, 34, 99, 111, 109) in
  let q9 = tj4(st, q8, 109, 97, 110, 100) in
  let qa = tj4(st, q9, 34, 58, 91, 93) in
  drop_status == 1 ? tj(st, qa, 125) :
  let qb = tj4(st, qa, 44, 34, 115, 116) in
  let qc = tj4(st, qb, 97, 116, 117, 115) in
  let qd = tj4(st, qc, 34, 58, 34, 97) in
  tj(st, tj(st, qd, 34), 125);

/// gs_catalog_gate: tj hdr (st) -> int =.
fn tj_hdr(st:int) -> int =
  let p1 = tj4(st, 0, 123, 34, 99, 104) in
  let p2 = tj4(st, p1, 101, 99, 107, 115) in
  tj4(st, p2, 34, 58, 91, 32);

/// gs_catalog_gate: tj end (st, p) -> int =.
fn tj_end(st:int, p:int) -> int =
  tj(st, tj(st, p, 93), 125);

/// gs_catalog_gate: run selftest [effect(write, fs_ro)] (st) -> int =.
effect(write, fs_ro) fn run_selftest(st:int) -> int =
  let p1 = tj_end(st, copy_base_entry(st, tj_hdr(st), 97, 0, 0)) in
  let r1 = validate_buf(st, st + 1142000, p1, 1) in
  let p2 = tj_end(st, copy_base_entry(st, tj_hdr(st), 97, 0, 1)) in
  let r2 = validate_buf(st, st + 1142000, p2, 1) in
  let p3a = tj(st, copy_base_entry(st, tj_hdr(st), 97, 0, 0), 44) in
  let p3 = tj_end(st, copy_base_entry(st, p3a, 97, 0, 0)) in
  let r3 = validate_buf(st, st + 1142000, p3, 1) in
  let p4 = tj_end(st, copy_base_entry(st, tj_hdr(st), 97, 122, 0)) in
  let r4 = validate_buf(st, st + 1142000, p4, 1) in
  let p5a = tj(st, copy_base_entry(st, tj_hdr(st), 97, 98, 0), 44) in
  let p5 = tj_end(st, copy_base_entry(st, p5a, 98, 97, 0)) in
  let r5 = validate_buf(st, st + 1142000, p5, 1) in
  let p6 = tj4(st, 0, 123, 34, 120, 125) in
  let r6 = validate_buf(st, st + 1142000, p6, 1) in
  let ok = (r1 == 0 && r2 == 11 && r3 == 12 && r4 == 13 && r5 == 14 && r6 == 15) ? 1 : 0 in
  let o1 = ob_put4(ob_put4(ob_put4(sset(st, 0, 0), 71, 83, 95, 67), 65, 84, 65, 76), 79, 71, 95, 83) in
  let o2 = ob_put4(ob_put4(o1, 69, 76, 70, 84), 69, 83, 84, 61) in
  let o3 = ok == 1 ? ob_put4(ob_put4(o2, 80, 65, 83, 83), 32, 54, 47, 54) :
    ob_put(ob_put_int(ob_put(ob_put_int(ob_put(ob_put_int(ob_put(ob_put_int(ob_put(ob_put_int(ob_put(ob_put_int(ob_put4(o2, 70, 65, 73, 76), r1), 44), r2), 44), r3), 44), r4), 44), r5), 44), r6), 32) in
  let fl = ob_flush(ob_put(o3, 10)) in
  (ok == 1 ? 0 : 1) + (fl & 0);

/// gs_catalog_gate: is selftest (a1) -> int =.
fn is_selftest(a1:int) -> int =
  (ub(a1, 0) == 45 && ub(a1, 1) == 45 && ub(a1, 2) == 115 && ub(a1, 3) == 101 && ub(a1, 4) == 108 && ub(a1, 5) == 102 && ub(a1, 6) == 45 && ub(a1, 7) == 116 && ub(a1, 8) == 101 && ub(a1, 9) == 115 && ub(a1, 10) == 116 && ub(a1, 11) == 0) ? 1 :
  (ub(a1, 0) == 45 && ub(a1, 1) == 45 && ub(a1, 2) == 115 && ub(a1, 3) == 101 && ub(a1, 4) == 108 && ub(a1, 5) == 102 && ub(a1, 6) == 116 && ub(a1, 7) == 101 && ub(a1, 8) == 115 && ub(a1, 9) == 116 && ub(a1, 10) == 0) ? 1 : 0;


/// gs_catalog_gate: cstr len step (acc, i, p) -> int =.
fn cstr_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (ub(p, i) == 0 ? i : acc);

/// gs_catalog_gate: d name is test script (p, len) -> int =.
fn d_name_is_test_script(p:int, len:int) -> int =
  len < 9 ? 0 :
  (ub(p, 0) == 116 && ub(p, 1) == 101 && ub(p, 2) == 115 && ub(p, 3) == 116 && ub(p, 4) == 45) ?
    ((ub(p, len - 3) == 46 && ((ub(p, len - 2) == 112 && ub(p, len - 1) == 121) || (ub(p, len - 2) == 115 && ub(p, len - 1) == 104))) ? 1 : 0) :
    0;

/// gs_catalog_gate: copy dname step (acc, i, st) -> int =.
fn copy_dname_step(acc:int, i:int, st:int) -> int =
  let u = wr_b(st, 1310000 + 8 + i, ub(sget(st, 54), i)) in
  acc + (u & 0);

/// gs_catalog_gate: eq scr src step (acc, i, st) -> int =.
fn eq_scr_src_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let base = sget(st, 22) in
  let off_s = sget(st, 56) in
  let off_scr = sget(st, 57) in
  ub(base, off_s + i) == ub(st, off_scr + i) ? 1 : 0;

/// gs_catalog_gate: match src step (acc, j, st) -> int =.
fn match_src_step(acc:int, j:int, st:int) -> int =
  acc == 1 ? 1 :
  let off = 1200000 + j * 16 in
  let s = buf_u64(st, off) in
  let sl = buf_u64(st, off + 8) in
  let dlen = sget(st, 55) in
  let m1 = (sl == dlen) ?
    iterate(eq_scr_src_step, dlen, 1, sset(sset(st, 56, s), 57, 1310008)) : 0 in
  let m2 = (m1 == 0 && sl == (dlen + 8)) ?
    iterate(eq_scr_src_step, dlen + 8, 1, sset(sset(st, 56, s), 57, 1310000)) : 0 in
  (m1 == 1 || m2 == 1) ? 1 : 0;

/// gs_catalog_gate: check dirent name (st, name_ptr) -> int =.
fn check_dirent_name(st:int, name_ptr:int) -> int =
  let nlen_raw = iterate(cstr_len_step, 256, 0 - 1, name_ptr) in
  let nlen = nlen_raw < 0 ? 0 : nlen_raw in
  d_name_is_test_script(name_ptr, nlen) == 0 ? st :
  let p0 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(st, 1310000, 115), 1310001, 99), 1310002, 114), 1310003, 105), 1310004, 112), 1310005, 116), 1310006, 115), 1310007, 47) in
  let s1 = sset(sset(p0, 54, name_ptr), 55, nlen) in
  let cp = iterate(copy_dname_step, nlen, 0, s1) in
  let s2 = s_inc(s1 + (cp & 0), 50) in
  let found = iterate(match_src_step, sget(s2, 46), 0, s2) in
  found == 1 ? s2 : s_inc(s2, 49);

/// gs_catalog_gate: walk dirents step (acc, i, st) -> int =.
fn walk_dirents_step(acc:int, i:int, st:int) -> int =
  let pos = sget(st, 52) in
  let nread = sget(st, 53) in
  pos >= nread ? acc :
  let rec_ptr = st + 1240000 + pos in
  let reclen = bslice_get_u16_le(rec_ptr, 16) in
  reclen <= 0 ? (let u = sset(st, 52, nread) in acc + (u & 0)) :
  let u1 = check_dirent_name(st, rec_ptr + 19) in
  let u2 = sset(u1, 52, pos + reclen) in
  acc + (u2 & 0);

/// gs_catalog_gate: getdents loop step [effect(getdents64)] (acc, i, st) -> int =.
effect(getdents64) fn getdents_loop_step(acc:int, i:int, st:int) -> int =
  sget(st, 51) != 0 ? acc :
  let nr = sys_getdents64(sget(st, 48), st + 1240000, 65536) in
  nr <= 0 ? (let u = sset(st, 51, 1) in acc + (u & 0)) :
  let s1 = sset(sset(st, 52, 0), 53, nr) in
  let w = iterate(walk_dirents_step, 4096, 0, s1) in
  acc + (w & 0);

/// gs_catalog_gate: run discovery [effect(openat, getdents64, close)] (st) -> int =.
effect(openat, getdents64, close) fn run_discovery(st:int) -> int =
  let rlen = sget(st, 20) in
  let r1 = iterate(copy_root_step, rlen, 0, st) in
  let u1 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(st + (r1 & 0), 1136000 + rlen, 47), 1136001 + rlen, 115), 1136002 + rlen, 99), 1136003 + rlen, 114), 1136004 + rlen, 105), 1136005 + rlen, 112), 1136006 + rlen, 116), 1136007 + rlen, 115), 1136008 + rlen, 0) in
  let fd = sys_openat(0 - 100, st + 1136000 + (u1 & 0), 65536, 0) in
  fd < 0 ? 0 :
  let s1 = sset(sset(sset(sset(st, 48, fd), 49, 0), 50, 0), 51, 0) in
  let lp = iterate(getdents_loop_step, 16, 0, s1) in
  let cl = sys_close(fd + (lp & 0)) in
  sget(s1 + (cl & 0), 49) > 0 ? 18 : 0;

// Direct TSV validator for ci/checks.tsv (auto-detected when file starts with '#id\t').
// Scalars: 60=skip, 61=at_sol, 62=tab_cnt, 63=row_cnt, 64=id_off, 65=id_len, 66=err.
// Stores up to 1024 unique id offsets/lengths in [65536,81920).
/// gs_catalog_gate: cgt eq step (acc, i, st) -> int =.
fn cgt_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  (buf_byte(cgt_catalog_base(st), sget(st, 67) + i) & 255) == (buf_byte(cgt_catalog_base(st), sget(st, 68) + i) & 255) ? 1 : 0;

/// gs_catalog_gate: cgt dup step (acc, k, st) -> int =.
fn cgt_dup_step(acc:int, k:int, st:int) -> int =
  acc != 0 ? 1 :
  let l2 = buf_u64(st, 73728 + k * 8) in
  l2 != sget(st, 65) ? 0 :
  let s0 = sset(sset(st, 67, sget(st, 64)), 68, buf_u64(st, 65536 + k * 8)) in
  iterate(cgt_eq_step, l2, 1, s0);

/// gs_catalog_gate: cgt finish row (st, end_off) -> int =.
fn cgt_finish_row(st:int, end_off:int) -> int =
  sget(st, 66) != 0 ? 0 :
  (sget(st, 60) != 0 || sget(st, 61) != 0) ? 0 : (
    let tc = sget(st, 62) in
    let id_len = tc == 0 ? (end_off - sget(st, 64)) : sget(st, 65) in
    (tc != 7 || id_len <= 0) ? (let u = sset(st, 66, 11) in u & 0) : (
      let cnt = sget(st, 63) in
      cnt >= cgt_row_cap() ? (let u = sset(st, 66, 15) in u & 0) : (
        let s1 = sset(st, 65, id_len) in
        let dup = iterate(cgt_dup_step, cnt, 0, s1) in
        dup != 0 ? (let u = sset(s1, 66, 12) in u & 0) : (
          let _u1 = buf_set_u64(s1, 65536 + cnt * 8, sget(s1, 64)) in
          let _u2 = buf_set_u64(s1, 73728 + cnt * 8, id_len) in
          let u3 = sset(s1, 63, cnt + 1) in
          u3 & 0
        )
      )
    )
  );

/// gs_catalog_gate: cgt byte step (acc, i, st) -> int =.
fn cgt_byte_step(acc:int, i:int, st:int) -> int =
  sget(st, 66) != 0 ? acc :
  let c = buf_byte(cgt_catalog_base(st), i) & 255 in
  c == 10 ? (
    let f = cgt_finish_row(st, i) in
    let s1 = sset(sset(sset(st + (f & 0), 60, 0), 61, 1), 62, 0) in
    acc + (s1 & 0)
  ) : (
    sget(st, 61) != 0 ? (
      c == 35 ? (let s1 = sset(sset(st, 60, 1), 61, 0) in acc + (s1 & 0)) : (
        let s1 = sset(sset(sset(sset(st, 61, 0), 62, 0), 64, i), 65, 0) in
        c == 9 ? (let s2 = sset(s1, 62, 1) in acc + (s2 & 0)) : (acc + (s1 & 0))
      )
    ) : (
      sget(st, 60) != 0 ? acc : (
        c == 9 ? (
          let tc = sget(st, 62) in
          let s1 = tc == 0 ? sset(st, 65, i - sget(st, 64)) : st in
          let s2 = sset(s1, 62, tc + 1) in
          acc + (s2 & 0)
        ) : acc
      )
    )
  );

/// gs_catalog_gate: validate tsv buf (st, n) -> int =.
fn validate_tsv_buf(st:int, n:int) -> int =
  n > cgt_catalog_cap() ? 205 :
  (n < 4 || ub(cgt_catalog_base(st), 0) != 35 || ub(cgt_catalog_base(st), 1) != 105
   || ub(cgt_catalog_base(st), 2) != 100 || ub(cgt_catalog_base(st), 3) != 9) ? 15 :
  let s0 = sset(sset(sset(sset(sset(st, 60, 0), 61, 1), 62, 0), 63, 0), 66, 0) in
  let r = iterate(cgt_byte_step, n, 0, s0) in
  let f = cgt_finish_row(s0 + (r & 0), n) in
  let s1 = s0 + (f & 0) in
  let err = sget(s1, 66) in
  err != 0 ? err : (
    let cnt = sget(s1, 63) in
    let s2 = sset(s1, 4, cnt) in
    cnt <= 0 ? (15 + (s2 & 0)) : (0 + (s2 & 0))
  );

/// gs_catalog_gate: run check [effect(openat, read, close, write, mmap, getdents64)] (st, cat_path) -> int =.
effect(openat, read, close, write, mmap, getdents64) fn run_check(st:int, cat_path:int) -> int =
  let n = read_file(st, cat_path) in
  n <= (0 - 2) ? (let rc = cgt_read_rc(n) in let w = sys_write(1, "GS_CATALOG_GATE=FAIL rc=", 24) + sys_write_i64(1, rc) + sys_write(1, "\n", 1) in rc + (w & 0)) :
  n <= 0 ? (let fl = ob_flush(ob_put(ob_put4(ob_put4(sset(st, 0, 0), 78, 79, 70, 73), 76, 69, 32, 33), 10)) in 2 + (fl & 0)) :
  let is_tsv = (n >= 4 && ub(cgt_catalog_base(st), 0) == 35 && ub(cgt_catalog_base(st), 1) == 105 && ub(cgt_catalog_base(st), 2) == 100 && ub(cgt_catalog_base(st), 3) == 9) ? 1 : 0 in
  let rc0 = is_tsv == 1 ? validate_tsv_buf(st, n) : validate_buf(st, cgt_catalog_base(st), n, 0) in
  let rc = rc0 != 0 ? rc0 : run_discovery(st) in
  let o1 = ob_put4(ob_put4(ob_put4(sset(st, 0, 0), 71, 83, 95, 67), 65, 84, 65, 76), 79, 71, 95, 71) in
  let o2 = ob_put4(o1, 65, 84, 69, 61) in
  let o3 = rc == 0 ?
    ob_put_int(ob_put(ob_put(ob_put4(ob_put_int(ob_put4(ob_put4(ob_put4(o2, 79, 75, 32, 99), 104, 101, 99, 107), 115, 61, 32, 32), sget(st, 4)), 32, 100, 105, 115), 99), 61), sget(st, 50)) :
    ob_put_int(ob_put4(ob_put4(o2, 70, 65, 73, 76), 32, 114, 99, 61), rc) in
  let fl = ob_flush(ob_put(o3, 10)) in
  rc + (fl & 0);

/// gs_catalog_gate: run default [effect(write, fs_ro)] (st) -> int =.
effect(write, fs_ro) fn run_default(st:int) -> int =
  let p = gctg_set_root_dot(st) in
  let fl = ob_flush(ob_put(ob_put4(ob_put4(sset(p, 0, 0), 85, 83, 65, 71), 69, 32, 33, 33), 10)) in
  2 + (fl & 0);


// Phase 1->3: Self-contained SHA-256 + --tsv-reconcile + --tsv-run-cached
/// gs_catalog_gate: c2 m32 (x) -> int = x & 4294967295;.
fn c2_m32(x:int) -> int = x & 4294967295;
/// gs_catalog_gate: c2 rotr32 (x, n) -> int = c2_m32((c2_m32(x) >> n) | (c2_m32(x) << (32 - n)));.
/// gs_catalog_gate: c2 bswap32 (x) -> int =.
fn c2_bswap32(x:int) -> int =
  ((x & 255) << 24) | (((x >> 8) & 255) << 16) | (((x >> 16) & 255) << 8) | ((x >> 24) & 255);
/// gs_catalog_gate: c2 hex nib (v) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);.
fn c2_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);

/// gs_catalog_gate: c2 get u32 (b, o) -> int =.
fn c2_get_u32(b:int, o:int) -> int =
  (buf_byte(b, o) << 24) | (buf_byte(b, o + 1) << 16) | (buf_byte(b, o + 2) << 8) | buf_byte(b, o + 3);

/// gs_catalog_gate: c2 set u32 (b, o, v) -> int =.
fn c2_set_u32(b:int, o:int, v:int) -> int =
  let u = c2_m32(v) in
  let _0 = buf_set_byte(b, o, (u >> 24) & 255) in
  let _1 = buf_set_byte(b, o + 1, (u >> 16) & 255) in
  let _2 = buf_set_byte(b, o + 2, (u >> 8) & 255) in
  let _3 = buf_set_byte(b, o + 3, u & 255) in
  (_0 + _1 + _2 + _3) & 0;



/// gs_catalog_gate: c2 u64 (b, o) -> int = buf_u64(b, o);.


// ---- Fast packed u32-pair helpers for K/W inside c ----
/// gs_catalog_gate: c2 ld w32 (b, base, idx) -> int =.
fn c2_ld_w32(b:int, base:int, idx:int) -> int =
  let q = buf_u64(b, base + ((idx >> 1) << 3)) in
  ((idx & 1) == 0 ? q : (q >> 32)) & 4294967295;

// ---- FIPS 180-4 SHA-256 ----
/// gs_catalog_gate: c2 kval (i) -> int = sha256_k(i);.
fn c2_kval(i:int) -> int = sha256_k(i);

/// gs_catalog_gate: c2 init k step (st, i, c) -> int =.
fn c2_init_k_step(st:int, i:int, c:int) -> int =
  let k0 = c2_kval(i * 2) & 4294967295 in
  let k1 = c2_kval(i * 2 + 1) & 4294967295 in
  let u = buf_set_u64(c, 320 + i * 8, k0 | (k1 << 32)) in
  st + (u & 0);

/// gs_catalog_gate: c2 init (c) -> int =.
fn c2_init(c:int) -> int =
  let _k0 = iterate(c2_init_k_step, 32, 0, c) in
  let _h0 = c2_set_u32(c, 0, 1779033703) in let _h1 = c2_set_u32(c, 4, 3144134277) in
  let _h2 = c2_set_u32(c, 8, 1013904242) in let _h3 = c2_set_u32(c, 12, 2773480762) in
  let _h4 = c2_set_u32(c, 16, 1359893119) in let _h5 = c2_set_u32(c, 20, 2600822924) in
  let _h6 = c2_set_u32(c, 24, 528734635) in let _h7 = c2_set_u32(c, 28, 1541459225) in
  let _tl = buf_set_u64(c, 96, 0) in
  let _bl = buf_set_u64(c, 104, 0) in
  (_k0+_h0+_h1+_h2+_h3+_h4+_h5+_h6+_h7+_tl+_bl) & 0;

/// gs_catalog_gate: c2 exp 2x s (acc, i, c) -> int =.
fn c2_exp_2x_s(acc:int, i:int, c:int) -> int =
  let idx0 = 16 + i * 2 in
  let idx1 = idx0 + 1 in
  let w15a = c2_ld_w32(c, 640, idx0 - 15) in
  let w2a = c2_ld_w32(c, 640, idx0 - 2) in
  let s0a = (((w15a >> 7) | (w15a << 25)) ^ ((w15a >> 18) | (w15a << 14)) ^ (w15a >> 3)) & 4294967295 in
  let s1a = (((w2a >> 17) | (w2a << 15)) ^ ((w2a >> 19) | (w2a << 13)) ^ (w2a >> 10)) & 4294967295 in
  let w0 = (c2_ld_w32(c, 640, idx0 - 16) + s0a + c2_ld_w32(c, 640, idx0 - 7) + s1a) & 4294967295 in
  let w15b = c2_ld_w32(c, 640, idx1 - 15) in
  let w2b = (idx1 - 2 == idx0) ? w0 : c2_ld_w32(c, 640, idx1 - 2) in
  let s0b = (((w15b >> 7) | (w15b << 25)) ^ ((w15b >> 18) | (w15b << 14)) ^ (w15b >> 3)) & 4294967295 in
  let s1b = (((w2b >> 17) | (w2b << 15)) ^ ((w2b >> 19) | (w2b << 13)) ^ (w2b >> 10)) & 4294967295 in
  let w1 = (c2_ld_w32(c, 640, idx1 - 16) + s0b + c2_ld_w32(c, 640, idx1 - 7) + s1b) & 4294967295 in
  let _s = buf_set_u64(c, 640 + (idx0 >> 1) * 8, w0 | (w1 << 32)) in
  acc + (_s & 0);

/// gs_catalog_gate: c2 rnd 8x s (acc, i, c) -> int =.
fn c2_rnd_8x_s(acc:int, i:int, c:int) -> int =
  let o = i * 32 in
  let k01 = buf_u64(c, 320 + o) in let k23 = buf_u64(c, 328 + o) in
  let k45 = buf_u64(c, 336 + o) in let k67 = buf_u64(c, 344 + o) in
  let w01 = buf_u64(c, 640 + o) in let w23 = buf_u64(c, 648 + o) in
  let w45 = buf_u64(c, 656 + o) in let w67 = buf_u64(c, 664 + o) in
  let a0 = buf_u64(c, 128) in let b0 = buf_u64(c, 136) in
  let c0 = buf_u64(c, 144) in let d0 = buf_u64(c, 152) in
  let e0 = buf_u64(c, 160) in let f0 = buf_u64(c, 168) in
  let g0 = buf_u64(c, 176) in let h0 = buf_u64(c, 184) in
  let t1_0 = (h0 + (((e0 >> 6) | (e0 << 26)) ^ ((e0 >> 11) | (e0 << 21)) ^ ((e0 >> 25) | (e0 << 7))) + ((e0 & f0) ^ ((e0 ^ 4294967295) & g0)) + (k01 & 4294967295) + (w01 & 4294967295)) & 4294967295 in
  let t2_0 = ((((a0 >> 2) | (a0 << 30)) ^ ((a0 >> 13) | (a0 << 19)) ^ ((a0 >> 22) | (a0 << 10))) + ((a0 & b0) ^ (a0 & c0) ^ (b0 & c0))) & 4294967295 in
  let a1 = (t1_0 + t2_0) & 4294967295 in let e1 = (d0 + t1_0) & 4294967295 in
  let t1_1 = (g0 + (((e1 >> 6) | (e1 << 26)) ^ ((e1 >> 11) | (e1 << 21)) ^ ((e1 >> 25) | (e1 << 7))) + ((e1 & e0) ^ ((e1 ^ 4294967295) & f0)) + ((k01 >> 32) & 4294967295) + ((w01 >> 32) & 4294967295)) & 4294967295 in
  let t2_1 = ((((a1 >> 2) | (a1 << 30)) ^ ((a1 >> 13) | (a1 << 19)) ^ ((a1 >> 22) | (a1 << 10))) + ((a1 & a0) ^ (a1 & b0) ^ (a0 & b0))) & 4294967295 in
  let a2 = (t1_1 + t2_1) & 4294967295 in let e2 = (c0 + t1_1) & 4294967295 in
  let t1_2 = (f0 + (((e2 >> 6) | (e2 << 26)) ^ ((e2 >> 11) | (e2 << 21)) ^ ((e2 >> 25) | (e2 << 7))) + ((e2 & e1) ^ ((e2 ^ 4294967295) & e0)) + (k23 & 4294967295) + (w23 & 4294967295)) & 4294967295 in
  let t2_2 = ((((a2 >> 2) | (a2 << 30)) ^ ((a2 >> 13) | (a2 << 19)) ^ ((a2 >> 22) | (a2 << 10))) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295 in
  let a3 = (t1_2 + t2_2) & 4294967295 in let e3 = (b0 + t1_2) & 4294967295 in
  let t1_3 = (e0 + (((e3 >> 6) | (e3 << 26)) ^ ((e3 >> 11) | (e3 << 21)) ^ ((e3 >> 25) | (e3 << 7))) + ((e3 & e2) ^ ((e3 ^ 4294967295) & e1)) + ((k23 >> 32) & 4294967295) + ((w23 >> 32) & 4294967295)) & 4294967295 in
  let t2_3 = ((((a3 >> 2) | (a3 << 30)) ^ ((a3 >> 13) | (a3 << 19)) ^ ((a3 >> 22) | (a3 << 10))) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295 in
  let a4 = (t1_3 + t2_3) & 4294967295 in let e4 = (a0 + t1_3) & 4294967295 in
  let t1_4 = (e1 + (((e4 >> 6) | (e4 << 26)) ^ ((e4 >> 11) | (e4 << 21)) ^ ((e4 >> 25) | (e4 << 7))) + ((e4 & e3) ^ ((e4 ^ 4294967295) & e2)) + (k45 & 4294967295) + (w45 & 4294967295)) & 4294967295 in
  let t2_4 = ((((a4 >> 2) | (a4 << 30)) ^ ((a4 >> 13) | (a4 << 19)) ^ ((a4 >> 22) | (a4 << 10))) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295 in
  let a5 = (t1_4 + t2_4) & 4294967295 in let e5 = (a1 + t1_4) & 4294967295 in
  let t1_5 = (e2 + (((e5 >> 6) | (e5 << 26)) ^ ((e5 >> 11) | (e5 << 21)) ^ ((e5 >> 25) | (e5 << 7))) + ((e5 & e4) ^ ((e5 ^ 4294967295) & e3)) + ((k45 >> 32) & 4294967295) + ((w45 >> 32) & 4294967295)) & 4294967295 in
  let t2_5 = ((((a5 >> 2) | (a5 << 30)) ^ ((a5 >> 13) | (a5 << 19)) ^ ((a5 >> 22) | (a5 << 10))) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295 in
  let a6 = (t1_5 + t2_5) & 4294967295 in let e6 = (a2 + t1_5) & 4294967295 in
  let t1_6 = (e3 + (((e6 >> 6) | (e6 << 26)) ^ ((e6 >> 11) | (e6 << 21)) ^ ((e6 >> 25) | (e6 << 7))) + ((e6 & e5) ^ ((e6 ^ 4294967295) & e4)) + (k67 & 4294967295) + (w67 & 4294967295)) & 4294967295 in
  let t2_6 = ((((a6 >> 2) | (a6 << 30)) ^ ((a6 >> 13) | (a6 << 19)) ^ ((a6 >> 22) | (a6 << 10))) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295 in
  let a7 = (t1_6 + t2_6) & 4294967295 in let e7 = (a3 + t1_6) & 4294967295 in
  let t1_7 = (e4 + (((e7 >> 6) | (e7 << 26)) ^ ((e7 >> 11) | (e7 << 21)) ^ ((e7 >> 25) | (e7 << 7))) + ((e7 & e6) ^ ((e7 ^ 4294967295) & e5)) + ((k67 >> 32) & 4294967295) + ((w67 >> 32) & 4294967295)) & 4294967295 in
  let t2_7 = ((((a7 >> 2) | (a7 << 30)) ^ ((a7 >> 13) | (a7 << 19)) ^ ((a7 >> 22) | (a7 << 10))) + ((a7 & a6) ^ (a7 & a5) ^ (a6 & a5))) & 4294967295 in
  let a8 = (t1_7 + t2_7) & 4294967295 in let e8 = (a4 + t1_7) & 4294967295 in
  let _w = buf_set_u64(c, 128, a8) + buf_set_u64(c, 136, a7) + buf_set_u64(c, 144, a6) +
           buf_set_u64(c, 152, a5) + buf_set_u64(c, 160, e8) + buf_set_u64(c, 168, e7) +
           buf_set_u64(c, 176, e6) + buf_set_u64(c, 184, e5) in
  acc + (_w & 0);

/// gs_catalog_gate: c2 compress ptr (c, src) -> int =.
fn c2_compress_ptr(c:int, src:int) -> int =
  let q0 = buf_u64(src, 0) in let q1 = buf_u64(src, 8) in
  let q2 = buf_u64(src, 16) in let q3 = buf_u64(src, 24) in
  let q4 = buf_u64(src, 32) in let q5 = buf_u64(src, 40) in
  let q6 = buf_u64(src, 48) in let q7 = buf_u64(src, 56) in
  let _l =
    buf_set_u64(c, 640, c2_bswap32(q0 & 4294967295) | (c2_bswap32((q0 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 648, c2_bswap32(q1 & 4294967295) | (c2_bswap32((q1 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 656, c2_bswap32(q2 & 4294967295) | (c2_bswap32((q2 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 664, c2_bswap32(q3 & 4294967295) | (c2_bswap32((q3 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 672, c2_bswap32(q4 & 4294967295) | (c2_bswap32((q4 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 680, c2_bswap32(q5 & 4294967295) | (c2_bswap32((q5 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 688, c2_bswap32(q6 & 4294967295) | (c2_bswap32((q6 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 696, c2_bswap32(q7 & 4294967295) | (c2_bswap32((q7 >> 32) & 4294967295) << 32)) in
  let _e = iterate(c2_exp_2x_s, 24, 0, c + (_l & 0)) in
  let h0 = c2_get_u32(c, 0) in let h1 = c2_get_u32(c, 4) in
  let h2 = c2_get_u32(c, 8) in let h3 = c2_get_u32(c, 12) in
  let h4 = c2_get_u32(c, 16) in let h5 = c2_get_u32(c, 20) in
  let h6 = c2_get_u32(c, 24) in let h7 = c2_get_u32(c, 28) in
  let _cp =
    buf_set_u64(c, 128, h0) + buf_set_u64(c, 136, h1) +
    buf_set_u64(c, 144, h2) + buf_set_u64(c, 152, h3) +
    buf_set_u64(c, 160, h4) + buf_set_u64(c, 168, h5) +
    buf_set_u64(c, 176, h6) + buf_set_u64(c, 184, h7) in
  let _r = iterate(c2_rnd_8x_s, 8, 0, c + ((_e + _cp) & 0)) in
  let _ad =
    c2_set_u32(c, 0, c2_m32(h0 + buf_u64(c, 128))) +
    c2_set_u32(c, 4, c2_m32(h1 + buf_u64(c, 136))) +
    c2_set_u32(c, 8, c2_m32(h2 + buf_u64(c, 144))) +
    c2_set_u32(c, 12, c2_m32(h3 + buf_u64(c, 152))) +
    c2_set_u32(c, 16, c2_m32(h4 + buf_u64(c, 160))) +
    c2_set_u32(c, 20, c2_m32(h5 + buf_u64(c, 168))) +
    c2_set_u32(c, 24, c2_m32(h6 + buf_u64(c, 176))) +
    c2_set_u32(c, 28, c2_m32(h7 + buf_u64(c, 184))) in
  (_r + _ad) & 0;

/// gs_catalog_gate: c2 compress (c) -> int = c2_compress_ptr(c, c + 32);.
fn c2_compress(c:int) -> int = c2_compress_ptr(c, c + 32);

/// gs_catalog_gate: c2 blk step (acc, i, c) -> int =.
fn c2_blk_step(acc:int, i:int, c:int) -> int =
  let src = acc & 281474976710655 in
  let _cm = c2_compress_ptr(c, src + (i << 6)) in
  src + (_cm & 0);

/// gs_catalog_gate: c2 feed step (acc, i, c) -> int =.
fn c2_feed_step(acc:int, i:int, c:int) -> int =
  let src = acc & 281474976710655 in
  let bl = buf_u64(c, 104) in
  let _b = buf_set_byte(c, 32 + bl, buf_byte(src, i)) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let _cm = c2_compress(c + (_b & 0)) in
     let _wb = buf_set_u64(c + (_cm & 0), 104, 0) in
     src + (_wb & 0)) :
    (let _wb = buf_set_u64(c + (_b & 0), 104, nbl) in
     src + (_wb & 0));

/// gs_catalog_gate: c2 update (c, src, n) -> int =.
fn c2_update(c:int, src:int, n:int) -> int =
  let tl = buf_u64(c, 96) + n * 8 in
  let _wt = buf_set_u64(c, 96, tl) in
  let bl = buf_u64(c, 104) in
  (bl == 0 && n >= 64) ? (
    let nblk = n >> 6 in
    let _fb = iterate(c2_blk_step, nblk, src, c + (_wt & 0)) in
    let off = nblk << 6 in
    let rem = n - off in
    let _fr = rem > 0 ? iterate(c2_feed_step, rem, src + off, c + (_fb & 0)) : 0 in
    (_wt + _fb + _fr) & 0
  ) : (
    let _f = n > 0 ? iterate(c2_feed_step, n, src, c + (_wt & 0)) : 0 in
    (_wt + _f) & 0
  );

/// gs_catalog_gate: c2 zero pad step (acc, i, c) -> int =.
fn c2_zero_pad_step(acc:int, i:int, c:int) -> int =
  let bl = buf_u64(c, 104) in
  let _b = buf_set_byte(c, 32 + bl + i, 0) in
  acc + (_b & 0);

/// gs_catalog_gate: c2 hex step (acc, i, c) -> int =.
fn c2_hex_step(acc:int, i:int, c:int) -> int =
  let v = buf_byte(c, i) in
  let _0 = buf_set_byte(c, 240 + i * 2, c2_hex_nib(v >> 4)) in
  let _1 = buf_set_byte(c, 240 + i * 2 + 1, c2_hex_nib(v)) in
  acc + ((_0 + _1) & 0);

/// gs_catalog_gate: c2 final hex (c) -> int =.
fn c2_final_hex(c:int) -> int =
  let bits = buf_u64(c, 96) in
  let bl0 = buf_u64(c, 104) in
  let _p1 = buf_set_byte(c, 32 + bl0, 128) in
  let bl1 = bl0 + 1 in
  let c1 = c + (_p1 & 0) in
  let _wb1 = buf_set_u64(c1, 104, bl1) in
  let c2 = bl1 > 56 ?
    (let _z = (64 - bl1) > 0 ? iterate(c2_zero_pad_step, 64 - bl1, 0, c1 + (_wb1 & 0)) : 0 in
     let _cm = c2_compress(c1 + (_z & 0)) in
     let _w0 = buf_set_u64(c1 + (_cm & 0), 104, 0) in
     c1 + (_w0 & 0)) :
    (c1 + (_wb1 & 0)) in
  let bl2 = buf_u64(c2, 104) in
  let _z2 = (56 - bl2) > 0 ? iterate(c2_zero_pad_step, 56 - bl2, 0, c2) : 0 in
  let c3 = c2 + (_z2 & 0) in
  let _t0 = c2_set_u32(c3, 88, (bits >> 32) & 4294967295) in
  let _t1 = c2_set_u32(c3, 92, bits & 4294967295) in
  let _cm = c2_compress(c3 + ((_t0 + _t1) & 0)) in
  let _hx = iterate(c2_hex_step, 32, 0, c3 + (_cm & 0)) in
  (_hx + _cm) & 0;


/// gs_catalog_gate: p13 len s (acc, i, p) -> int = acc != 0 ? acc : (ub(p, i) == 0 ? i + 1 : 0);.
fn p13_len_s(acc:int, i:int, p:int) -> int = acc != 0 ? acc : (ub(p, i) == 0 ? i + 1 : 0);
/// gs_catalog_gate: p13 cp s (acc, i, st) -> int =.
fn p13_cp_s(acc:int, i:int, st:int) -> int =
  let u = wr_b(sget(st, 71), i, ub(sget(st, 70), sget(st, 72) + i)) in acc + (u & 0);
/// gs_catalog_gate: p13 eq s (acc, i, st) -> int =.
fn p13_eq_s(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 : (ub(sget(st, 70), sget(st, 72) + i) == ub(sget(st, 71), sget(st, 73) + i) ? 1 : 0);

/// gs_catalog_gate: p13 r2 s [effect(read)] (acc, i, st) -> int =.
effect(read) fn p13_r2_s(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 524288 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 524288 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + 1048576 + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : (n > chunk ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n);

/// gs_catalog_gate: p13 read2 [effect(openat, read, close)] (st, path) -> int =.
effect(openat, read, close) fn p13_read2(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = iterate(p13_r2_s, 16, 0, sset(sset(st, 2, fd), 3, 0)) in
  n + (sys_close(fd + (n & 0)) & 0);

/// gs_catalog_gate: p13 exists [effect(openat, close)] (st, buf, off, len) -> int =.
effect(openat, close) fn p13_exists(st:int, buf:int, off:int, len:int) -> int =
  len <= 0 || len >= 1020 ? 0 :
  let r = iterate(p13_cp_s, len, 0, sset(sset(sset(st, 70, buf), 71, st + 1614000), 72, off)) in
  let z = wr_b(st + 1614000, len, 0) in
  let fd = sys_openat(0 - 100, st + 1614000 + ((r + z) & 0), 131072, 0) in
  fd < 0 ? 0 : 1 + (sys_close(fd) & 0);

/// gs_catalog_gate: p13 aget (st, base, idx) -> int = buf_u64(st, base + idx * 8);.
fn p13_aget(st:int, base:int, idx:int) -> int = buf_u64(st, base + idx * 8);
/// gs_catalog_gate: p13 aset (st, base, idx, v) -> int =.
fn p13_aset(st:int, base:int, idx:int, v:int) -> int =
  let u = buf_set_u64(st, base + idx * 8, v) in st + (u & 0);

/// gs_catalog_gate: p13 rec col4 [effect(openat, close)] (st, end_off) -> int =.
effect(openat, close) fn p13_rec_col4(st:int, end_off:int) -> int =
  let so = sget(st, 77) in
  let sl = end_off - so in
  let cnt = sget(st, 78) in
  cnt >= cgt_row_cap() || sl <= 0 ? st :
  let u2 = sset(p13_aset(p13_aset(st, 98304, cnt, so), 106496, cnt, sl), 78, cnt + 1) in
  ((sl == 1 && ub(cgt_catalog_base(st), so) == 45) || (sl == 2 && ub(cgt_catalog_base(st), so) == 115 && ub(cgt_catalog_base(st), so + 1) == 104)) ? u2 :
  p13_exists(u2, cgt_catalog_base(st), so, sl) == 1 ? u2 : sset(u2, 79, sget(u2, 79) + 1);

/// gs_catalog_gate: p13 rec tsv s [effect(openat, close)] (acc, i, st) -> int =.
effect(openat, close) fn p13_rec_tsv_s(acc:int, i:int, st:int) -> int =
  let c = ub(cgt_catalog_base(st), i) in
  c == 10 ? (
    let s1 = (sget(st, 74) == 0 && sget(st, 75) == 0 && sget(st, 76) == 4) ? p13_rec_col4(st, i) : st in
    acc + (sset(sset(s1, 74, 0), 75, 1) & 0)
  ) :
  sget(st, 75) != 0 ? (
    c == 35 ? (acc + (sset(sset(st, 74, 1), 75, 0) & 0)) :
    (acc + (sset(sset(sset(st, 75, 0), 76, 0), 77, i) & 0))
  ) :
  sget(st, 74) != 0 ? acc :
  c == 9 ? (
    let col = sget(st, 76) in
    let s1 = col == 4 ? p13_rec_col4(st, i) : st in
    acc + (sset(sset(s1, 76, col + 1), 77, i + 1) & 0)
  ) : acc;

/// gs_catalog_gate: p13 match tsv s (acc, k, st) -> int =.
fn p13_match_tsv_s(acc:int, k:int, st:int) -> int =
  acc != 0 ? 1 :
  let lb = p13_aget(st, 106496, k) in
  lb != sget(st, 73) ? 0 :
  iterate(p13_eq_s, lb, 1, sset(sset(sset(st, 70, st + 1048576), 71, cgt_catalog_base(st)), 73, p13_aget(st, 98304, k)));

/// gs_catalog_gate: p13 rec pp s [effect(openat, close)] (acc, i, st) -> int =.
effect(openat, close) fn p13_rec_pp_s(acc:int, i:int, st:int) -> int =
  let b = st + 1048576 in
  let c = ub(b, i) in
  c == 10 ? (acc + (sset(sset(st, 82, 0), 83, 0) & 0)) :
  sget(st, 83) != 0 ? (
    i < sget(st, 84) ? acc :
    c == 34 ? (
      let off = sget(st, 84) in
      let len = i - off in
      let u1 = sset(st, 80, sget(st, 80) + 1) in
      let u2 = p13_exists(u1, b, off, len) == 1 ? u1 : sset(u1, 81, sget(u1, 81) + 1) in
      let u3 = sset(sset(u2, 72, off), 73, len) in
      let m = iterate(p13_match_tsv_s, sget(u3, 78), 0, u3) in
      let u4 = m != 0 ? sset(u3, 85, sget(u3, 85) + 1) : u3 in
      acc + (sset(sset(u4, 83, 0), 82, 1) & 0)
    ) : acc
  ) :
  sget(st, 82) != 0 ? acc :
  (c == 34 && i + 8 < sget(st, 86) && ub(b, i + 1) == 112 && ub(b, i + 2) == 97
   && ub(b, i + 3) == 116 && ub(b, i + 4) == 104 && ub(b, i + 5) == 34
   && ub(b, i + 6) == 58 && ub(b, i + 7) == 34) ? (
    acc + (sset(sset(st, 83, 1), 84, i + 8) & 0)
  ) : acc;

/// gs_catalog_gate: p13 reconcile [effect(openat, read, close, write)] (st, tsv_p, pp_p) -> int =.
effect(openat, read, close, write) fn p13_reconcile(st:int, tsv_p:int, pp_p:int) -> int =
  let n_tsv = read_file(st, tsv_p) in
  n_tsv <= 0 ? cgt_read_rc(n_tsv) :
  let vrc = validate_tsv_buf(st, n_tsv) in
  vrc != 0 ? vrc :
  let n_pp = p13_read2(st, pp_p) in
  n_pp <= 0 ? 203 :
  let s0 = sset(sset(sset(sset(sset(st, 74, 0), 75, 1), 76, 0), 77, 0), 78, 0) in
  let s1 = sset(sset(sset(sset(sset(s0, 79, 0), 80, 0), 81, 0), 82, 0), 83, 0) in
  let s2 = sset(sset(s1, 85, 0), 86, n_pp) in
  let r1 = iterate(p13_rec_tsv_s, n_tsv, 0, s2) in
  let r2 = iterate(p13_rec_pp_s, n_pp, 0, s2 + (r1 & 0)) in
  let s3 = s2 + (r2 & 0) in
  let drift = sget(s3, 79) + sget(s3, 81) in
  let rc = drift == 0 ? 0 : 12 in
  let o = sset(s3, 0, 0) in
  let o = ob_put4(o, 84, 83, 86, 95) in
  let o = ob_put4(o, 82, 69, 67, 79) in
  let o = ob_put4(o, 78, 67, 73, 76) in
  let o = rc == 0 ? ob_put4(o, 69, 95, 79, 75) : ob_put(ob_put(ob_put4(o, 69, 95, 70, 65), 73), 76) in
  let o = ob_put4(o, 32, 116, 115, 118) in
  let o = ob_put_int(ob_put(o, 61), sget(s3, 78)) in
  let o = ob_put4(o, 32, 112, 112, 61) in
  let o = ob_put_int(o, sget(s3, 80)) in
  let o = ob_put4(o, 32, 109, 61, 0) in
  let o = sset(o, 0, sget(o, 0) - 1) in
  let o = ob_put_int(o, sget(s3, 85)) in
  let o = ob_put4(o, 32, 109, 116, 61) in
  let o = ob_put_int(o, sget(s3, 79)) in
  let o = ob_put4(o, 32, 109, 112, 61) in
  let o = ob_put_int(o, sget(s3, 81)) in
  let o = ob_put4(o, 32, 100, 114, 105) in
  let o = ob_put_int(ob_put(ob_put(ob_put(o, 102), 116), 61), drift) in
  rc + (ob_flush(ob_put(o, 10)) & 0);

/// gs_catalog_gate: p13 hash file [effect(openat, read, close)] (st, off, len) -> int =.
effect(openat, read, close) fn p13_hash_file(st:int, off:int, len:int) -> int =
  len <= 0 || len >= 1020 || ((len == 1 && ub(cgt_catalog_base(st), off) == 45) || (len == 2 && ub(cgt_catalog_base(st), off) == 115 && ub(cgt_catalog_base(st), off + 1) == 104)) ? 0 :
  let r = iterate(p13_cp_s, len, 0, sset(sset(sset(st, 70, cgt_catalog_base(st)), 71, st + 1614000), 72, off)) in
  let z = wr_b(st + 1614000, len, 0) in
  let fn2 = p13_read2(st + ((r + z) & 0), st + 1614000) in
  fn2 < 0 ? 0 : (c2_update(st + 1572864, st + 1048576, fn2) & 0);

/// gs_catalog_gate: p13 h inp s [effect(openat, read, close)] (acc, i, st) -> int =.
effect(openat, read, close) fn p13_h_inp_s(acc:int, i:int, st:int) -> int =
  let end_i = sget(st, 77) in
  let ts = sget(st, 76) in
  ub(cgt_catalog_base(st), i) == 44 ? (
    let h = p13_hash_file(st, ts, i - ts) in acc + (sset(st + (h & 0), 76, i + 1) & 0)
  ) : i == end_i - 1 ? (acc + (p13_hash_file(st, ts, end_i - ts) & 0)) : acc;

/// gs_catalog_gate: p13 prep s [effect(openat, read, close)] (acc, rel, st) -> int =.
effect(openat, read, close) fn p13_prep_s(acc:int, rel:int, st:int) -> int =
  let i = sget(st, 74) + rel in
  let col = sget(st, 75) in
  ub(cgt_catalog_base(st), i) == 9 ? (
    let cs = sget(st, 76) in
    let h = col == 4 ? p13_hash_file(st, cs, i - cs) :
            col == 5 ? (iterate(p13_h_inp_s, i - cs, cs, sset(st, 77, i)) & 0) : 0 in
    acc + (sset(sset(st + (h & 0), 75, col + 1), 76, i + 1) & 0)
  ) : acc;

/// gs_catalog_gate: p13 ld chg s (acc, i, st) -> int =.
fn p13_ld_chg_s(acc:int, i:int, st:int) -> int =
  let p = cli_argv_ptr(4 + i) in
  let r = iterate(p13_len_s, 1024, 0, p) in
  acc + (p13_aset(p13_aset(st, 1612888, i, p), 1613400, i, r > 0 ? r - 1 : 0) & 0);

/// gs_catalog_gate: p13 match chg s (acc, k, st) -> int =.
fn p13_match_chg_s(acc:int, k:int, st:int) -> int =
  acc != 0 ? 1 :
  let clen = p13_aget(st, 1613400, k) in
  let want = sget(st, 73) in
  clen != want ? 0 :
  let eq = iterate(p13_eq_s, clen, 1, sset(sset(sset(st, 70, cgt_catalog_base(st)), 71, p13_aget(st, 1612888, k)), 73, 0)) in
  eq + (sset(st + (eq & 0), 73, want) & 0);

/// Record a single affected row, including a complete final row without LF.
fn p13_finish_affected_row(st:int, end_off:int) -> int =
  let rs = sget(st, 74) in let rcnt = sget(st, 78) in
  (sget(st, 88) != 0 || sget(st, 89) != 1 || end_off <= rs) ? st :
  (rcnt >= cgt_row_cap()) ? sset(st, 92, 15) :
  sset(p13_aset(p13_aset(st, 81920, rcnt, rs), 90112, rcnt, end_off), 78, rcnt + 1);

/// gs_catalog_gate: p13 scan s (acc, i, st) -> int =.
fn p13_scan_s(acc:int, i:int, st:int) -> int =
  let c = ub(cgt_catalog_base(st), i) in
  c == 10 ? (
    let s1 = p13_finish_affected_row(st, i) in
    acc + (sset(sset(sset(sset(sset(s1, 88, 0), 90, 1), 75, 0), 89, 0), 74, i + 1) & 0)
  ) :
  sget(st, 90) != 0 ? (
    let s1 = sset(sset(st, 90, 0), 74, i) in
    c == 35 ? (acc + (sset(s1, 88, 1) & 0)) : (acc + (sset(sset(s1, 75, 0), 76, i) & 0))
  ) :
  sget(st, 88) != 0 ? acc :
  c == 9 ? (
    let col = sget(st, 75) in
    let ts = sget(st, 76) in
    let h = (sget(st, 89) == 0 && (col == 4 || col == 5) && i > ts) ?
      iterate(p13_match_chg_s, sget(st, 87), 0, sset(sset(st, 72, ts), 73, i - ts)) : sget(st, 89) in
    acc + (sset(sset(sset(st, 75, col + 1), 76, i + 1), 89, h) & 0)
  ) :
  (c == 44 && sget(st, 75) == 5 && sget(st, 89) == 0) ? (
    let ts = sget(st, 76) in
    let h = i > ts ? iterate(p13_match_chg_s, sget(st, 87), 0, sset(sset(st, 72, ts), 73, i - ts)) : 0 in
    acc + (sset(sset(st, 89, h), 76, i + 1) & 0)
  ) : acc;


/// gs_catalog_gate: p13 run1 s [effect(openat, read, close, write)] (acc, idx, st) -> int =.
effect(openat, read, close, write) fn p13_run1_s(acc:int, idx:int, st:int) -> int =
  sget(st, 92) != 0 ? acc :
  let rs = p13_aget(st, 81920, idx) in
  let re = p13_aget(st, 90112, idx) in
  let ci = c2_init(st + 1572864) in
  let hu = c2_update(st + 1572864 + (ci & 0), cgt_catalog_base(st) + rs, re - rs) in
  let s0 = sset(sset(sset(st + (hu & 0), 74, rs), 75, 0), 76, rs) in
  let r0 = iterate(p13_prep_s, re - rs, 0, s0) in
  let cmd_off = sget(s0 + (r0 & 0), 76) in
  (cmd_off < rs || cmd_off > re) ? (acc + (sset(st, 92, 15) & 0)) :
  let cl = re - cmd_off in
  // The validated catalog is immutable. Output its exact command span directly;
  // no command scratch limit or truncation can turn a plan into a partial recipe.
  let hx = c2_final_hex(st + 1572864 + (r0 & 0)) in
  let dlen = sget(s0, 80) in
  let c1 = iterate(p13_cp_s, dlen, 0, sset(sset(sset(s0 + (hx & 0), 70, sget(s0, 79)), 71, st + 1575000), 72, 0)) in
  let sl = wr_b(st + 1575000 + (c1 & 0), dlen, 47) in
  let c2 = iterate(p13_cp_s, 64, 0, sset(sset(sset(s0 + (sl & 0), 70, st + 1573104), 71, st + 1575000 + dlen + 1), 72, 0)) in
  let e0 = wr_b(st + 1575000 + (c2 & 0), dlen + 65, 46) in
  let e1 = wr_b(e0, dlen + 66, 111) in
  let e2 = wr_b(e1, dlen + 67, 107) in
  let e3 = wr_b(e2, dlen + 68, 0) in
  let cfd = sys_openat(0 - 100, st + 1575000 + (e3 & 0), 131072, 0) in
  cfd >= 0 ? (
    let cl2 = sys_close(cfd) in
    acc + (sset(st, 81, sget(st, 81) + 1) & 0) + (cl2 & 0)
  ) : (
    let o = ob_put(ob_put4(sset(st, 0, 0), 77, 73, 83, 83), 9) in
    let fl0 = ob_flush(o) in
    fl0 != 5 ? (acc + (sset(st, 92, 207) & 0)) :
    let w1 = sys_write(1, st + 1573104 + (fl0 & 0), 64) in
    w1 != 64 ? (acc + (sset(st, 92, 207) & 0)) :
    let o2 = ob_flush(ob_put(sset(st + (w1 & 0), 0, 0), 9)) in
    o2 != 1 ? (acc + (sset(st, 92, 207) & 0)) :
    let w2 = sys_write(1, cgt_catalog_base(st) + cmd_off + (o2 & 0), cl) in
    w2 != cl ? (acc + (sset(st, 92, 207) & 0)) :
    let o3 = ob_flush(ob_put(sset(st + (w2 & 0), 0, 0), 10)) in
    o3 != 1 ? (acc + (sset(st, 92, 207) & 0)) :
    acc + (sset(st, 82, sget(st, 82) + 1) & 0)
  );

/// gs_catalog_gate: p13 run cached [effect(openat, read, close, write)] (st, argc) -> int =.
effect(openat, read, close, write) fn p13_run_cached(st:int, argc:int) -> int =
  let n = read_file(st, cli_argv_ptr(2)) in
  n <= 0 ? cgt_read_rc(n) :
  let vrc = validate_tsv_buf(st, n) in
  vrc != 0 ? vrc :
  let cdir = cli_argv_ptr(3) in
  let dr = iterate(p13_len_s, 1024, 0, cdir) in
  let dlen = dr > 0 ? dr - 1 : 0 in
  let raw_chg = argc - 4 in
  raw_chg > 64 ? 206 :
  let n_chg = raw_chg < 0 ? 0 : raw_chg in
  let s0 = sset(sset(sset(sset(sset(st, 87, n_chg), 88, 0), 89, 0), 90, 1), 74, 0) in
  let s1 = sset(sset(sset(sset(sset(s0, 75, 0), 76, 0), 78, 0), 79, cdir), 80, dlen) in
  let s2 = sset(sset(sset(sset(sset(s1, 81, 0), 82, 0), 83, 0), 84, 0), 92, 0) in
  let r_chg = iterate(p13_ld_chg_s, n_chg, 0, s2) in
  let sc = iterate(p13_scan_s, n, 0, s2 + (r_chg & 0)) in
  let s3 = p13_finish_affected_row(s2 + (sc & 0), n) in
  sget(s3, 92) != 0 ? sget(s3, 92) :
  let aff = sget(s3, 78) in
  let rr = iterate(p13_run1_s, aff, 0, s3) in
  let sf = s3 + (rr & 0) in
  sget(sf, 92) != 0 ? sget(sf, 92) :
  let o = ob_put4(ob_put4(ob_put4(sset(sf, 0, 0), 71, 83, 95, 84), 83, 86, 95, 67), 65, 67, 72, 69) in
  let o = ob_put_int(ob_put(ob_put(ob_put4(ob_put4(o, 32, 97, 102, 102), 101, 99, 116, 101), 100), 61), aff) in
  let o = ob_put_int(ob_put(ob_put(ob_put4(o, 32, 104, 105, 116), 115), 61), sget(sf, 81)) in
  let o = ob_put_int(ob_put(ob_put(ob_put4(o, 32, 109, 105, 115), 115), 61), sget(sf, 82)) in
  let end = ob_put(o, 10) in let want = sget(end, 0) in
  let w = ob_flush(end) in (w == want) ? 0 : 207;

/// gs_catalog_gate: main [effect(openat, read, close, write, mmap, getdents64, exit_group)] (argc_dummy) -> int =.
effect(openat, read, close, write, mmap, getdents64, exit_group) fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let st = sys_mmap_rw(4194304) in
  st <= 0 ? sys_exit(202) :
  argc < 2 ? sys_exit(run_default(st)) :
  let a1 = cli_argv_ptr(1) in
  is_selftest(a1) == 1 ? sys_exit(run_selftest(st)) :
  (buf_u64(a1, 0) == 7309955131942120749 && buf_u64(a1, 8) == 28548172543324003) ? (argc < 4 ? sys_exit(201) : sys_exit(p13_reconcile(st, cli_argv_ptr(2), cli_argv_ptr(3)))) :
  (buf_u64(a1, 0) == 8462876636548967725 && buf_u64(a1, 8) == 7234303152485510510 && buf_u64(a1, 9) == 28258996689396525) ? (argc < 4 ? sys_exit(201) : sys_exit(p13_run_cached(st, argc))) :
  argc < 3 ? sys_exit(run_check(gctg_set_root_dot(st), a1)) :
  let s1 = argc >= 4 ? set_root(st, cli_argv_ptr(3)) : gctg_set_root_dot(st) in
  sys_exit(run_check(s1, cli_argv_ptr(2)));
