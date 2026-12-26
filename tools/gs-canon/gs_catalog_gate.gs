// tools/gs-canon/gs_catalog_gate.gs
// Pure-GS Zero-Libc Mandatory CI Catalog Validator (DET=2/2, zero_libc=1)
// Validates ci/mandatory-checks.json:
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
//   (no args)                       (validates ci/mandatory-checks.json against .)

fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;
fn sget(st:int, idx:int) -> int = bslice_get_u64_le(st, idx * 8);
fn sset(st:int, idx:int, v:int) -> int = bslice_put_u64_le_ret(st, idx * 8, v);
fn s_inc(st:int, idx:int) -> int = sset(st, idx, sget(st, idx) + 1);

fn ob_put(st:int, b:int) -> int =
  let n = sget(st, 0) in
  n >= 60000 ? st :
  let u = wr_b(st, 1024 + n, b) in
  sset(st + (u & 0), 0, n + 1);

fn ob_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  ob_put(ob_put(ob_put(ob_put(st, a), b), c), d);

fn rev_digit_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let q = acc / 10 in
  let rem = acc - q * 10 in
  let cnt = sget(st, 1) in
  let u = wr_b(st, 512 + cnt, 48 + rem) in
  let s1 = sset(st + (u & 0), 1, cnt + 1) in
  q + (s1 & 0);

fn emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 1) in
  let idx = cnt - 1 - i in
  let u = ob_put(st, ub(st, 512 + idx)) in
  acc + (u & 0);

fn ob_put_int(st:int, v:int) -> int =
  v == 0 ? ob_put(st, 48) :
  let s0 = v < 0 ? ob_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = sset(s0, 1, 0) in
  let r0 = iterate(rev_digit_step, 22, av, s1) in
  let cnt = sget(s1 + (r0 & 0), 1) in
  let r1 = iterate(emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

effect(write)
fn ob_flush(st:int) -> int =
  let n = sget(st, 0) in
  n <= 0 ? 0 : sys_write(1, st + 1024, n);

effect(openat, read, close)
fn read_loop_step(acc:int, i:int, st:int) -> int =
  let rem = 983000 - acc in
  rem <= 0 ? acc :
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + 65536 + acc, chunk) in
  n <= 0 ? acc : (acc + n);

effect(openat, read, close)
fn read_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let s1 = sset(st, 2, fd) in
  let n = iterate(read_loop_step, 20, 0, s1) in
  let cl = sys_close(fd + (n & 0)) in
  let s2 = sset(s1 + (cl & 0), 3, n) in
  n + (s2 & 0);

fn cstr_copy_step(acc:int, i:int, ctx:int) -> int =
  bslice_get_u64_le(ctx, 16) != 0 ? acc :
  let dst = bslice_get_u64_le(ctx, 0) in
  let src = bslice_get_u64_le(ctx, 8) in
  let b = ub(src, i) in
  b == 0 ? (let u = bslice_put_u64_le_ret(ctx, 16, 1) in acc + (u & 0)) :
  let u = wr_b(dst, acc, b) in
  (acc + 1) + (u & 0);

fn set_root(st:int, root_ptr:int) -> int =
  let s0 = bslice_put_u64_le_ret(st, 560, st + 1133000) in
  let s1 = bslice_put_u64_le_ret(s0, 568, root_ptr) in
  let s2 = bslice_put_u64_le_ret(s1, 576, 0) in
  let len = iterate(cstr_copy_step, 1000, 0, s2 + 560) in
  sset(s2, 20, len);

fn set_root_dot(st:int) -> int =
  let u = wr_b(st, 1133000, 46) in
  sset(st + (u & 0), 20, 1);

fn copy_in_step(acc:int, i:int, st:int) -> int =
  let base = sget(st, 22) in
  let pos = sget(st, 32) in
  let off = sget(st, 33) in
  let u = wr_b(st, 1136000 + off + i, ub(base, pos + i)) in
  acc + (u & 0);

fn copy_root_step(acc:int, i:int, st:int) -> int =
  let u = wr_b(st, 1136000 + i, ub(st, 1133000 + i)) in
  acc + (u & 0);

effect(openat, read, close)
fn path_exists(st:int, pstart:int, plen:int) -> int =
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
  let fd = sys_openat(0 - 100, st + 1136000 + (u2 & 0), 0, 0) in
  fd < 0 ? 0 :
  let cl = sys_close(fd) in
  1 + (cl & 0);

fn eq_bytes_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let base = sget(st, 22) in
  let a = sget(st, 34) in
  let b = sget(st, 35) in
  ub(base, a + i) == ub(base, b + i) ? 1 : 0;

fn slice_eq(st:int, a_start:int, a_len:int, b_start:int, b_len:int) -> int =
  a_len != b_len ? 0 :
  let s1 = sset(sset(st, 34, a_start), 35, b_start) in
  iterate(eq_bytes_step, a_len, 1, s1);

fn eq_lit2(b:int, s:int, c0:int, c1:int) -> int =
  (ub(b, s) == c0 && ub(b, s + 1) == c1) ? 1 : 0;
fn eq_lit3(b:int, s:int, c0:int, c1:int, c2:int) -> int =
  (ub(b, s) == c0 && ub(b, s + 1) == c1 && ub(b, s + 2) == c2) ? 1 : 0;
fn eq_lit4(b:int, s:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (eq_lit2(b, s, c0, c1) == 1 && eq_lit2(b, s + 2, c2, c3) == 1) ? 1 : 0;

fn is_builtin_tool(b:int, s:int, len:int) -> int =
  (len == 2 && eq_lit2(b, s, 115, 104) == 1) ? 1 :
  (len == 2 && eq_lit2(b, s, 103, 115) == 1) ? 1 :
  (len == 7 && eq_lit4(b, s, 103, 115, 45, 115) == 1 && eq_lit3(b, s + 4, 101, 101, 100) == 1) ? 1 :
  (len == 3 && eq_lit3(b, s, 103, 105, 116) == 1) ? 1 :
  (len == 3 && eq_lit3(b, s, 101, 110, 118) == 1) ? 1 :
  (len == 4 && eq_lit4(b, s, 98, 97, 115, 104) == 1) ? 1 :
  (len == 7 && eq_lit4(b, s, 112, 121, 116, 104) == 1 && eq_lit3(b, s + 4, 111, 110, 51) == 1) ? 1 : 0;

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

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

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

fn read_json_str(st:int, p:int) -> int =
  let s0 = sset(sset(st, 36, 0), 37, 0) in
  let end_q = iterate(scan_str_step, 4096, p + 1, s0) in
  let s1 = sset(sset(s0, 38, p + 1), 39, end_q - (p + 1)) in
  (end_q + 1) + (s1 & 0);

fn record_check_id(st:int, s:int, len:int) -> int =
  let idx = sget(st, 4) in
  idx >= 512 ? sset(st, 11, 1) :
  let off = 1048576 + idx * 24 in
  let u1 = bslice_put_u64_le_ret(st, off, s) in
  let u2 = bslice_put_u64_le_ret(u1, off + 8, len) in
  let s1 = sset(sset(u2, 14, idx), 4, idx + 1) in
  sset(s1, 31, 1);

fn record_dep(st:int, from_idx:int, s:int, len:int) -> int =
  let ne = sget(st, 15) in
  ne >= 2048 ? sset(st, 11, 1) :
  let off = 1065000 + ne * 24 in
  let u1 = bslice_put_u64_le_ret(st, off, from_idx) in
  let u2 = bslice_put_u64_le_ret(u1, off + 8, s) in
  let u3 = bslice_put_u64_le_ret(u2, off + 16, len) in
  sset(u3, 15, ne + 1);

fn record_src(st:int, s:int, len:int) -> int =
  let ns = sget(st, 46) in
  ns >= 1024 ? st :
  let off = 1200000 + ns * 16 in
  let u1 = bslice_put_u64_le_ret(st, off, s) in
  let u2 = bslice_put_u64_le_ret(u1, off + 8, len) in
  sset(u2, 46, ns + 1);

effect(openat, read, close)
fn on_str_token(st:int, s:int, len:int) -> int =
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

effect(openat, read, close)
fn scan_step(pos:int, i:int, st:int) -> int =
  let len = sget(st, 3) in
  let pe = sget(st, 11) in
  (pos >= len || pe != 0) ? pos :
  let base = sget(st, 22) in
  let c = ub(base, pos) in
  is_ws(c) == 1 ? (pos + 1) :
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

fn dup_inner_step(acc:int, j:int, st:int) -> int =
  let i = sget(st, 40) in
  j <= i ? acc :
  let oi = 1048576 + i * 24 in
  let oj = 1048576 + j * 24 in
  slice_eq(st, bslice_get_u64_le(st, oi), bslice_get_u64_le(st, oi + 8), bslice_get_u64_le(st, oj), bslice_get_u64_le(st, oj + 8)) == 1 ?
    (acc + 1) : acc;

fn dup_outer_step(acc:int, i:int, st:int) -> int =
  let nc = sget(st, 4) in
  let s1 = sset(st, 40, i) in
  let dups = iterate(dup_inner_step, nc, 0, s1) in
  (acc + dups) + (s1 & 0);

fn find_id_step(acc:int, j:int, st:int) -> int =
  acc >= 0 ? acc :
  let oj = 1048576 + j * 24 in
  slice_eq(st, sget(st, 41), sget(st, 42), bslice_get_u64_le(st, oj), bslice_get_u64_le(st, oj + 8)) == 1 ? j : acc;

fn resolve_dep_step(acc:int, e:int, st:int) -> int =
  let off = 1065000 + e * 24 in
  let ds = bslice_get_u64_le(st, off + 8) in
  let dl = bslice_get_u64_le(st, off + 16) in
  let s1 = sset(sset(st, 41, ds), 42, dl) in
  let idx = iterate(find_id_step, sget(s1, 4), 0 - 1, s1) in
  let u = bslice_put_u32_le_ret(s1, 1115000 + e * 4, idx) in
  idx < 0 ? ((acc + 1) + (u & 0)) : (acc + (u & 0));

fn init_node_step(acc:int, i:int, st:int) -> int =
  let u = bslice_put_u64_le_ret(st, 1124000 + i * 8, 0) in
  acc + (u & 0);

fn zero_deg_step(acc:int, i:int, st:int) -> int =
  let u = bslice_put_u64_le_ret(st, 1128100 + i * 8, 0) in
  acc + (u & 0);

fn edge_deg_step(acc:int, e:int, st:int) -> int =
  let to = bslice_get_u32_le(st, 1115000 + e * 4) in
  to < 0 ? acc :
  let from = bslice_get_u64_le(st, 1065000 + e * 24) in
  (bslice_get_u64_le(st, 1124000 + from * 8) == 0 && bslice_get_u64_le(st, 1124000 + to * 8) == 0) ?
    (let d = bslice_get_u64_le(st, 1128100 + from * 8) in
     let u = bslice_put_u64_le_ret(st, 1128100 + from * 8, d + 1) in
     acc + (u & 0)) : acc;

fn remove_zero_step(acc:int, i:int, st:int) -> int =
  (bslice_get_u64_le(st, 1124000 + i * 8) == 0 && bslice_get_u64_le(st, 1128100 + i * 8) == 0) ?
    (let u = bslice_put_u64_le_ret(st, 1124000 + i * 8, 2) in (acc + 1) + (u & 0)) : acc;

fn kahn_round_step(rem:int, r:int, st:int) -> int =
  rem == 0 ? 0 :
  let nc = sget(st, 4) in
  let ne = sget(st, 15) in
  let z = iterate(zero_deg_step, nc, 0, st) in
  let d = iterate(edge_deg_step, ne, 0, st + (z & 0)) in
  let rm = iterate(remove_zero_step, nc, 0, st + (d & 0)) in
  rm == 0 ? rem : (rem - rm);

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

fn tj(st:int, p:int, b:int) -> int =
  let u = wr_b(st, 1142000 + p, b) in (p + 1) + (u & 0);
fn tj4(st:int, p:int, a:int, b:int, c:int, d:int) -> int =
  tj(st, tj(st, tj(st, tj(st, p, a), b), c), d);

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

fn tj_hdr(st:int) -> int =
  let p1 = tj4(st, 0, 123, 34, 99, 104) in
  let p2 = tj4(st, p1, 101, 99, 107, 115) in
  tj4(st, p2, 34, 58, 91, 32);

fn tj_end(st:int, p:int) -> int =
  tj(st, tj(st, p, 93), 125);

effect(write, fs_ro)
fn run_selftest(st:int) -> int =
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

fn is_selftest(a1:int) -> int =
  (ub(a1, 0) == 45 && ub(a1, 1) == 45 && ub(a1, 2) == 115 && ub(a1, 3) == 101 && ub(a1, 4) == 108 && ub(a1, 5) == 102) ? 1 : 0;

fn rd16(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8);

fn cstr_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (ub(p, i) == 0 ? i : acc);

fn d_name_is_test_script(p:int, len:int) -> int =
  len < 9 ? 0 :
  (ub(p, 0) == 116 && ub(p, 1) == 101 && ub(p, 2) == 115 && ub(p, 3) == 116 && ub(p, 4) == 45) ?
    ((ub(p, len - 3) == 46 && ((ub(p, len - 2) == 112 && ub(p, len - 1) == 121) || (ub(p, len - 2) == 115 && ub(p, len - 1) == 104))) ? 1 : 0) :
    0;

fn copy_dname_step(acc:int, i:int, st:int) -> int =
  let u = wr_b(st, 1310000 + 8 + i, ub(sget(st, 54), i)) in
  acc + (u & 0);

fn eq_scr_src_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let base = sget(st, 22) in
  let off_s = sget(st, 56) in
  let off_scr = sget(st, 57) in
  ub(base, off_s + i) == ub(st, off_scr + i) ? 1 : 0;

fn match_src_step(acc:int, j:int, st:int) -> int =
  acc == 1 ? 1 :
  let off = 1200000 + j * 16 in
  let s = bslice_get_u64_le(st, off) in
  let sl = bslice_get_u64_le(st, off + 8) in
  let dlen = sget(st, 55) in
  let m1 = (sl == dlen) ?
    iterate(eq_scr_src_step, dlen, 1, sset(sset(st, 56, s), 57, 1310008)) : 0 in
  let m2 = (m1 == 0 && sl == (dlen + 8)) ?
    iterate(eq_scr_src_step, dlen + 8, 1, sset(sset(st, 56, s), 57, 1310000)) : 0 in
  (m1 == 1 || m2 == 1) ? 1 : 0;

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

fn walk_dirents_step(acc:int, i:int, st:int) -> int =
  let pos = sget(st, 52) in
  let nread = sget(st, 53) in
  pos >= nread ? acc :
  let rec_ptr = st + 1240000 + pos in
  let reclen = rd16(rec_ptr, 16) in
  reclen <= 0 ? (let u = sset(st, 52, nread) in acc + (u & 0)) :
  let u1 = check_dirent_name(st, rec_ptr + 19) in
  let u2 = sset(u1, 52, pos + reclen) in
  acc + (u2 & 0);

effect(getdents64)
fn getdents_loop_step(acc:int, i:int, st:int) -> int =
  sget(st, 51) != 0 ? acc :
  let nr = sys_getdents64(sget(st, 48), st + 1240000, 65536) in
  nr <= 0 ? (let u = sset(st, 51, 1) in acc + (u & 0)) :
  let s1 = sset(sset(st, 52, 0), 53, nr) in
  let w = iterate(walk_dirents_step, 4096, 0, s1) in
  acc + (w & 0);

effect(openat, getdents64, close)
fn run_discovery(st:int) -> int =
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
// Stores up to 512 unique id (off, len) pairs at st + 1200000 / 1204096 (inside 2 MiB mmap).
fn cgt_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  (buf_byte(st + 65536, sget(st, 67) + i) & 255) == (buf_byte(st + 65536, sget(st, 68) + i) & 255) ? 1 : 0;

fn cgt_dup_step(acc:int, k:int, st:int) -> int =
  acc != 0 ? 1 :
  let l2 = bslice_get_u64_le(st, 1204096 + k * 8) in
  l2 != sget(st, 65) ? 0 :
  let s0 = sset(sset(st, 67, sget(st, 64)), 68, bslice_get_u64_le(st, 1200000 + k * 8)) in
  iterate(cgt_eq_step, l2, 1, s0);

fn cgt_finish_row(st:int, end_off:int) -> int =
  sget(st, 66) != 0 ? 0 :
  (sget(st, 60) != 0 || sget(st, 61) != 0) ? 0 : (
    let tc = sget(st, 62) in
    let id_len = tc == 0 ? (end_off - sget(st, 64)) : sget(st, 65) in
    (tc != 7 || id_len <= 0) ? (let u = sset(st, 66, 11) in u & 0) : (
      let cnt = sget(st, 63) in
      cnt >= 512 ? (let u = sset(st, 66, 15) in u & 0) : (
        let s1 = sset(st, 65, id_len) in
        let dup = iterate(cgt_dup_step, cnt, 0, s1) in
        dup != 0 ? (let u = sset(s1, 66, 12) in u & 0) : (
          let u1 = bslice_put_u64_le_ret(s1, 1200000 + cnt * 8, sget(s1, 64)) in
          let u2 = bslice_put_u64_le_ret(u1, 1204096 + cnt * 8, id_len) in
          let u3 = sset(u2, 63, cnt + 1) in
          u3 & 0
        )
      )
    )
  );

fn cgt_byte_step(acc:int, i:int, st:int) -> int =
  sget(st, 66) != 0 ? acc :
  let c = buf_byte(st + 65536, i) & 255 in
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

fn validate_tsv_buf(st:int, n:int) -> int =
  (n < 4 || ub(st + 65536, 0) != 35 || ub(st + 65536, 1) != 105
   || ub(st + 65536, 2) != 100 || ub(st + 65536, 3) != 9) ? 15 :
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

effect(openat, read, close, write, mmap, getdents64)
fn run_check(st:int, cat_path:int) -> int =
  let n = read_file(st, cat_path) in
  n <= 0 ? (let fl = ob_flush(ob_put(ob_put4(ob_put4(sset(st, 0, 0), 78, 79, 70, 73), 76, 69, 32, 33), 10)) in 2 + (fl & 0)) :
  let is_tsv = (n >= 4 && ub(st + 65536, 0) == 35 && ub(st + 65536, 1) == 105 && ub(st + 65536, 2) == 100 && ub(st + 65536, 3) == 9) ? 1 : 0 in
  let rc0 = is_tsv == 1 ? validate_tsv_buf(st, n) : validate_buf(st, st + 65536, n, 0) in
  let rc = rc0 != 0 ? rc0 : run_discovery(st) in
  let o1 = ob_put4(ob_put4(ob_put4(sset(st, 0, 0), 71, 83, 95, 67), 65, 84, 65, 76), 79, 71, 95, 71) in
  let o2 = ob_put4(o1, 65, 84, 69, 61) in
  let o3 = rc == 0 ?
    ob_put_int(ob_put(ob_put(ob_put4(ob_put_int(ob_put4(ob_put4(ob_put4(o2, 79, 75, 32, 99), 104, 101, 99, 107), 115, 61, 32, 32), sget(st, 4)), 32, 100, 105, 115), 99), 61), sget(st, 50)) :
    ob_put_int(ob_put4(ob_put4(o2, 70, 65, 73, 76), 32, 114, 99, 61), rc) in
  let fl = ob_flush(ob_put(o3, 10)) in
  rc + (fl & 0);

effect(write, fs_ro)
fn run_default(st:int) -> int =
  let p = set_root_dot(st) in
  let fl = ob_flush(ob_put(ob_put4(ob_put4(sset(p, 0, 0), 85, 83, 65, 71), 69, 32, 33, 33), 10)) in
  2 + (fl & 0);

effect(openat, read, close, write, mmap, getdents64, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let st = sys_mmap_rw(2097152) in
  st <= 0 ? sys_exit(202) :
  argc < 2 ? sys_exit(run_default(st)) :
  let a1 = cli_argv_ptr(1) in
  is_selftest(a1) == 1 ? sys_exit(run_selftest(st)) :
  argc < 3 ? sys_exit(run_check(set_root_dot(st), a1)) :
  let s1 = argc >= 4 ? set_root(st, cli_argv_ptr(3)) : set_root_dot(st) in
  sys_exit(run_check(s1, cli_argv_ptr(2)));
