// tools/gs-canon/gs_ci_catalog.gs
// Pure-GS Zero-Libc CI Catalog Validator (DET=1, zero_libc=1)
// Single-pass O(N) JSON parser validating BOTH:
//   - ci/mandatory-checks.json (92+ checks)
//   - evolution/ci-mandatory-catalog.json (52+ checks)
//
// Checks: schema_version=="gs-ci-catalog/v1", non-empty checks[], unique id,
// depends_on resolution, iterative Kahn topo-sort + cycle detection, and
// source/inputs path existence (via sys_openat/sys_close).
//
// Subcommands:
//   --selftest
//   check <catalog.json>         (full validation incl. path existence)
//   validate <catalog.json>      (alias for check)
//   check-graph <catalog.json>   (skip fs path checks; schema+dup+deps+cycles)
//
// Exit codes (matching scripts/gs-ci-catalog.py):
//   0   RC_OK
//   10  RC_SCHEMA
//   11  RC_DUPLICATE
//   12  RC_MISSING_PATH
//   13  RC_DEPENDENCY (unknown depends_on or cycle)
//   201 RC_USAGE
//   202 RC_MMAP
//   203 RC_IO

fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;
fn rd32(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64(p:int, off:int) -> int =
  (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);
fn wr32(p:int, off:int, v:int) -> int =
  let p1 = wr_b(p, off, v) in
  let p2 = wr_b(p1, off + 1, v >> 8) in
  let p3 = wr_b(p2, off + 2, v >> 16) in
  wr_b(p3, off + 3, v >> 24);
fn wr64(p:int, off:int, v:int) -> int =
  let p1 = wr32(p, off, v) in wr32(p1, off + 4, v >> 32);

fn sget(st:int, idx:int) -> int = rd64(st, idx * 8);
fn sset(st:int, idx:int, v:int) -> int = wr64(st, idx * 8, v);
fn s_inc(st:int, idx:int) -> int = sset(st, idx, sget(st, idx) + 1);
fn aget(st:int, base_off:int, idx:int) -> int = rd64(st, base_off + idx * 8);
fn aset(st:int, base_off:int, idx:int, v:int) -> int = wr64(st, base_off + idx * 8, v);

// Memory map inside 1 MiB mmap buffer `st`:
//   0..511        scalar slots 0..63
//   512..767      int reverse-digit scratch buffer (do NOT use slots 64..95!)
//   768..1023     scalar slots 96..127 (parser/path state uses 100..112)
//   1024..61439   output buffer (up to 60000 B)
//   65536..589823 input JSON buffer (up to 524288 B)
fn off_chk_off() -> int = 600000;      // 512 * 8
fn off_chk_len() -> int = 604096;      // 512 * 8
fn off_chk_mand() -> int = 608192;     // 512 * 8
fn off_chk_indeg() -> int = 612288;    // 512 * 8
fn off_chk_done() -> int = 616384;     // 512 * 8
fn off_edge_from() -> int = 620480;    // 2048 * 8
fn off_edge_off() -> int = 636864;     // 2048 * 8
fn off_edge_len() -> int = 653248;     // 2048 * 8
fn off_edge_to() -> int = 669632;      // 2048 * 8
fn off_path_off() -> int = 686016;     // 2048 * 8
fn off_path_len() -> int = 702400;     // 2048 * 8
fn off_stk_type() -> int = 718784;     // 64 * 8 (1=obj, 2=arr)
fn off_stk_ekey() -> int = 719296;     // 64 * 8 (1=expect key, 0=expect value)
fn off_path_scr() -> int = 719808;     // 1024 B null-terminated path scratch

// Output buffer helpers (st + 1024, up to 60000 B)
fn ob_put(st:int, b:int) -> int =
  let n = sget(st, 0) in
  n >= 60000 ? st :
  let u = wr_b(st, 1024 + n, b) in
  sset(st + (u & 0), 0, n + 1);

fn ob_put2(st:int, a:int, b:int) -> int = ob_put(ob_put(st, a), b);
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

// File reader into st + 65536 (up to 524288 B)
effect(read)
fn read_fd_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 524288 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 524288 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + 65536 + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n;

effect(openat, read, close)
fn read_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let s0 = sset(sset(st, 2, fd), 3, 0) in
  let n = iterate(read_fd_step, 16, 0, s0) in
  let cl = sys_close(fd + (n & 0)) in
  n + (cl & 0);

// Slice equality inside input buffer (slot 5 = in_ptr)
fn slice_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let buf = sget(st, 5) in
  ub(buf, sget(st, 13) + i) == ub(buf, sget(st, 15) + i) ? 1 : 0;

fn slice_eq(st:int, off_a:int, len_a:int, off_b:int, len_b:int) -> int =
  len_a != len_b ? 0 :
  len_a == 0 ? 1 :
  let s0 = sset(sset(st, 13, off_a), 15, off_b) in
  iterate(slice_eq_step, len_a, 1, s0);

// Exact ASCII key matchers
fn is_key_id(buf:int, off:int, len:int) -> int =
  len == 2 && ub(buf, off) == 105 && ub(buf, off + 1) == 100 ? 1 : 0;

fn is_key_checks(buf:int, off:int, len:int) -> int =
  len == 6
  && ub(buf, off) == 99 && ub(buf, off + 1) == 104 && ub(buf, off + 2) == 101
  && ub(buf, off + 3) == 99 && ub(buf, off + 4) == 107 && ub(buf, off + 5) == 115 ? 1 : 0;

fn is_key_source(buf:int, off:int, len:int) -> int =
  len == 6
  && ub(buf, off) == 115 && ub(buf, off + 1) == 111 && ub(buf, off + 2) == 117
  && ub(buf, off + 3) == 114 && ub(buf, off + 4) == 99 && ub(buf, off + 5) == 101 ? 1 : 0;

fn is_key_inputs(buf:int, off:int, len:int) -> int =
  len == 6
  && ub(buf, off) == 105 && ub(buf, off + 1) == 110 && ub(buf, off + 2) == 112
  && ub(buf, off + 3) == 117 && ub(buf, off + 4) == 116 && ub(buf, off + 5) == 115 ? 1 : 0;

fn is_key_mandatory(buf:int, off:int, len:int) -> int =
  len == 9
  && ub(buf, off) == 109 && ub(buf, off + 1) == 97 && ub(buf, off + 2) == 110
  && ub(buf, off + 3) == 100 && ub(buf, off + 4) == 97 && ub(buf, off + 5) == 116
  && ub(buf, off + 6) == 111 && ub(buf, off + 7) == 114 && ub(buf, off + 8) == 121 ? 1 : 0;

fn is_key_depends_on(buf:int, off:int, len:int) -> int =
  len == 10
  && ub(buf, off) == 100 && ub(buf, off + 1) == 101 && ub(buf, off + 2) == 112
  && ub(buf, off + 3) == 101 && ub(buf, off + 4) == 110 && ub(buf, off + 5) == 100
  && ub(buf, off + 6) == 115 && ub(buf, off + 7) == 95 && ub(buf, off + 8) == 111
  && ub(buf, off + 9) == 110 ? 1 : 0;

fn is_key_schema_ver(buf:int, off:int, len:int) -> int =
  len == 14
  && ub(buf, off) == 115 && ub(buf, off + 1) == 99 && ub(buf, off + 2) == 104
  && ub(buf, off + 3) == 101 && ub(buf, off + 4) == 109 && ub(buf, off + 5) == 97
  && ub(buf, off + 6) == 95 && ub(buf, off + 7) == 118 && ub(buf, off + 8) == 101
  && ub(buf, off + 9) == 114 && ub(buf, off + 10) == 115 && ub(buf, off + 11) == 105
  && ub(buf, off + 12) == 111 && ub(buf, off + 13) == 110 ? 1 : 0;

fn is_val_sv_v1(buf:int, off:int, len:int) -> int =
  len == 16
  && ub(buf, off) == 103 && ub(buf, off + 1) == 115 && ub(buf, off + 2) == 45
  && ub(buf, off + 3) == 99 && ub(buf, off + 4) == 105 && ub(buf, off + 5) == 45
  && ub(buf, off + 6) == 99 && ub(buf, off + 7) == 97 && ub(buf, off + 8) == 116
  && ub(buf, off + 9) == 97 && ub(buf, off + 10) == 108 && ub(buf, off + 11) == 111
  && ub(buf, off + 12) == 103 && ub(buf, off + 13) == 47 && ub(buf, off + 14) == 118
  && ub(buf, off + 15) == 49 ? 1 : 0;

// Parser/path state slots (100..112, clear of 512..767 rev-digit scratch):
//   100=in_str, 101=esc, 102=str_start, 103=depth,
//   104=root_key_id, 105=chk_key_id, 106=in_checks_arr,
//   107=n_paths, 108=in_dep_arr, 109=in_inp_arr,
//   110=path_fail, 111=bad_path_idx

fn record_path(st:int, off:int, len:int) -> int =
  len <= 0 ? st :
  let pn = sget(st, 107) in
  pn >= 2048 ? sset(st, 25, 1) :
  let u0 = aset(st, off_path_off(), pn, off) in
  let u1 = aset(u0, off_path_len(), pn, len) in
  s_inc(u1, 107);

fn record_edge(st:int, from_idx:int, off:int, len:int) -> int =
  len <= 0 ? st :
  let en = sget(st, 10) in
  en >= 2048 ? sset(st, 25, 1) :
  let u0 = aset(st, off_edge_from(), en, from_idx) in
  let u1 = aset(u0, off_edge_off(), en, off) in
  let u2 = aset(u1, off_edge_len(), en, len) in
  let u3 = aset(u2, off_edge_to(), en, 0 - 1) in
  s_inc(u3, 10);

fn on_string(st:int, off:int, len:int) -> int =
  let d = sget(st, 103) in
  let ek = aget(st, off_stk_ekey(), d) in
  let buf = sget(st, 5) in
  d == 1 ? (
    ek == 1 ? (
      let rk = is_key_schema_ver(buf, off, len) == 1 ? 1 :
               is_key_checks(buf, off, len) == 1 ? 2 : 0 in
      sset(st, 104, rk)
    ) :
    sget(st, 104) == 1 ? (
      is_val_sv_v1(buf, off, len) == 1 ? sset(st, 11, 1) : sset(st, 25, 1)
    ) : st
  ) :
  (d == 3 && sget(st, 106) == 1) ? (
    ek == 1 ? (
      let ck = is_key_id(buf, off, len) == 1 ? 1 :
               is_key_depends_on(buf, off, len) == 1 ? 2 :
               is_key_mandatory(buf, off, len) == 1 ? 3 :
               is_key_source(buf, off, len) == 1 ? 4 :
               is_key_inputs(buf, off, len) == 1 ? 5 : 0 in
      sset(st, 105, ck)
    ) :
    let ck = sget(st, 105) in
    ck == 1 ? (
      let ci = sget(st, 17) in
      let u0 = aset(st, off_chk_off(), ci, off) in
      let u1 = aset(u0, off_chk_len(), ci, len) in
      sset(u1, 18, 1)
    ) :
    ck == 4 ? record_path(st, off, len) : st
  ) :
  (d == 4 && sget(st, 108) == 1) ? record_edge(st, sget(st, 17), off, len) :
  (d == 4 && sget(st, 109) == 1) ? record_path(st, off, len) :
  st;

fn scan_json_step(acc:int, i:int, st:int) -> int =
  sget(st, 25) != 0 ? acc :
  let c = ub(sget(st, 5), i) in
  let in_str = sget(st, 100) in
  in_str != 0 ? (
    let esc = sget(st, 101) in
    esc != 0 ? (let u = sset(st, 101, 0) in acc + (u & 0)) :
    c == 92 ? (let u = sset(st, 101, 1) in acc + (u & 0)) :
    c == 34 ? (
      let u0 = sset(st, 100, 0) in
      let ss = sget(u0, 102) in
      let u1 = on_string(u0, ss, i - ss) in
      acc + (u1 & 0)
    ) : acc
  ) :
  c == 34 ? (let u = sset(sset(st, 100, 1), 102, i + 1) in acc + (u & 0)) :
  c == 58 ? (
    let d = sget(st, 103) in
    let u = aset(st, off_stk_ekey(), d, 0) in
    acc + (u & 0)
  ) :
  c == 44 ? (
    let d = sget(st, 103) in
    aget(st, off_stk_type(), d) == 1 ?
      (let u = aset(st, off_stk_ekey(), d, 1) in acc + (u & 0)) : acc
  ) :
  c == 123 ? (
    let nd = sget(st, 103) + 1 in
    nd >= 64 ? (let u = sset(st, 25, 1) in acc + (u & 0)) :
    let u0 = sset(st, 103, nd) in
    let u1 = aset(u0, off_stk_type(), nd, 1) in
    let u2 = aset(u1, off_stk_ekey(), nd, 1) in
    let u3 = (nd == 3 && sget(u2, 106) == 1) ? (
      let ci = sget(u2, 8) in
      ci >= 512 ? sset(u2, 25, 1) :
      sset(sset(sset(sset(u2, 17, ci), 18, 0), 22, 0), 105, 0)
    ) : u2 in
    acc + (u3 & 0)
  ) :
  c == 91 ? (
    let nd = sget(st, 103) + 1 in
    nd >= 64 ? (let u = sset(st, 25, 1) in acc + (u & 0)) :
    let u0 = sset(st, 103, nd) in
    let u1 = aset(u0, off_stk_type(), nd, 2) in
    let u2 = aset(u1, off_stk_ekey(), nd, 0) in
    let u3 = (nd == 2 && sget(u2, 104) == 2) ? sset(sset(u2, 106, 1), 12, 1) : u2 in
    let u4 = (nd == 4 && sget(u3, 106) == 1 && sget(u3, 105) == 2) ? sset(u3, 108, 1) : u3 in
    let u5 = (nd == 4 && sget(u4, 106) == 1 && sget(u4, 105) == 5) ? sset(u4, 109, 1) : u4 in
    acc + (u5 & 0)
  ) :
  c == 125 ? (
    let d = sget(st, 103) in
    let u0 = (d == 3 && sget(st, 106) == 1) ? (
      let ci = sget(st, 17) in
      (sget(st, 18) == 0 || aget(st, off_chk_len(), ci) == 0) ? sset(st, 25, 1) :
      let m = sget(st, 22) in
      let w0 = aset(st, off_chk_mand(), ci, m) in
      let w1 = aset(w0, off_chk_indeg(), ci, 0) in
      let w2 = aset(w1, off_chk_done(), ci, 0) in
      let w3 = m == 1 ? s_inc(w2, 9) : w2 in
      s_inc(w3, 8)
    ) : st in
    let nd = d - 1 in
    let u1 = nd < 0 ? sset(u0, 25, 1) : sset(u0, 103, nd) in
    acc + (u1 & 0)
  ) :
  c == 93 ? (
    let d = sget(st, 103) in
    let u0 = d == 2 ? sset(st, 106, 0) : st in
    let u1 = d == 4 ? sset(sset(u0, 108, 0), 109, 0) : u0 in
    let nd = d - 1 in
    let u2 = nd < 0 ? sset(u1, 25, 1) : sset(u1, 103, nd) in
    acc + (u2 & 0)
  ) :
  (sget(st, 103) == 3 && sget(st, 106) == 1 && sget(st, 105) == 3
   && aget(st, off_stk_ekey(), 3) == 0) ? (
    c == 116 ? (let u = sset(st, 22, 1) in acc + (u & 0)) :
    c == 102 ? (let u = sset(st, 22, 0) in acc + (u & 0)) : acc
  ) : acc;

// Validation Step 1: duplicate check IDs
fn dup_inner_step(acc:int, j:int, st:int) -> int =
  sget(st, 31) != 0 ? acc :
  let i = sget(st, 51) in
  j <= i ? acc :
  slice_eq(st, aget(st, off_chk_off(), i), aget(st, off_chk_len(), i),
               aget(st, off_chk_off(), j), aget(st, off_chk_len(), j)) == 1 ?
    (let u = sset(sset(st, 31, 1), 42, j) in acc + (u & 0)) : acc;

fn dup_outer_step(acc:int, i:int, st:int) -> int =
  sget(st, 31) != 0 ? acc :
  let s0 = sset(st, 51, i) in
  let r = iterate(dup_inner_step, sget(s0, 8), 0, s0) in
  acc + (r & 0);

// Validation Step 2: resolve depends_on edges -> indices + build indegrees
fn dep_find_step(acc:int, v:int, st:int) -> int =
  acc >= 0 ? acc :
  let e = sget(st, 52) in
  slice_eq(st, aget(st, off_edge_off(), e), aget(st, off_edge_len(), e),
               aget(st, off_chk_off(), v), aget(st, off_chk_len(), v)) == 1 ? v : acc;

fn dep_resolve_step(acc:int, e:int, st:int) -> int =
  sget(st, 32) != 0 ? acc :
  let s0 = sset(st, 52, e) in
  let v = iterate(dep_find_step, sget(s0, 8), 0 - 1, s0) in
  v < 0 ? (let u = sset(sset(s0, 32, 1), 43, e) in acc + (u & 0)) :
  let u0 = aset(s0, off_edge_to(), e, v) in
  let from = aget(u0, off_edge_from(), e) in
  let u1 = aset(u0, off_chk_indeg(), from, aget(u0, off_chk_indeg(), from) + 1) in
  acc + (u1 & 0);

// Validation Step 3: Kahn's iterative topo-sort + cycle detection
fn kahn_find_step(acc:int, u:int, st:int) -> int =
  acc >= 0 ? acc :
  (aget(st, off_chk_done(), u) == 0 && aget(st, off_chk_indeg(), u) == 0) ? u : acc;

fn kahn_dec_step(acc:int, e:int, st:int) -> int =
  aget(st, off_edge_to(), e) != sget(st, 53) ? acc :
  let from = aget(st, off_edge_from(), e) in
  let u = aset(st, off_chk_indeg(), from, aget(st, off_chk_indeg(), from) - 1) in
  acc + (u & 0);

fn kahn_outer_step(acc:int, step:int, st:int) -> int =
  sget(st, 33) != 0 ? acc :
  let u = iterate(kahn_find_step, sget(st, 8), 0 - 1, st) in
  u < 0 ? (let s1 = sset(st, 33, 1) in acc + (s1 & 0)) :
  let u0 = aset(st, off_chk_done(), u, 1) in
  let u1 = s_inc(sset(u0, 53, u), 26) in
  let r = iterate(kahn_dec_step, sget(u1, 10), 0, u1) in
  acc + (r & 0);

// Validation Step 4: path existence check (source + inputs[]) via sys_openat
fn copy_path_step(acc:int, i:int, st:int) -> int =
  let u = wr_b(st, off_path_scr() + i, ub(sget(st, 5), sget(st, 13) + i)) in
  acc + (u & 0);

effect(openat, close)
fn path_check_step(acc:int, p:int, st:int) -> int =
  sget(st, 110) != 0 ? acc :
  let off = aget(st, off_path_off(), p) in
  let len = aget(st, off_path_len(), p) in
  (len <= 0 || len >= 1020) ? acc :
  let s0 = sset(st, 13, off) in
  let cp = iterate(copy_path_step, len, 0, s0) in
  let z = wr_b(s0 + (cp & 0), off_path_scr() + len, 0) in
  let fd = sys_openat(0 - 100, z + off_path_scr(), 0, 0) in
  fd < 0 ? (let u = sset(sset(st, 110, 1), 111, p) in acc + (u & 0)) :
  let cl = sys_close(fd) in
  acc + (cl & 0);

effect(openat, close)
fn validate_buf(st:int, in_len:int, check_paths:int) -> int =
  let s0 = sset(sset(sset(st, 4, in_len), 5, st + 65536), 8, 0) in
  let s1 = sset(sset(sset(sset(s0, 9, 0), 10, 0), 11, 0), 12, 0) in
  let s2 = sset(sset(sset(sset(s1, 25, 0), 26, 0), 31, 0), 32, 0) in
  let s3 = sset(sset(sset(sset(s2, 33, 0), 41, 0), 100, 0), 101, 0) in
  let s4 = sset(sset(sset(sset(s3, 103, 0), 104, 0), 105, 0), 106, 0) in
  let s5 = sset(sset(sset(sset(s4, 107, 0), 108, 0), 109, 0), 110, 0) in
  let rp = iterate(scan_json_step, in_len, 0, s5) in
  let s6 = s5 + (rp & 0) in
  (sget(s6, 25) != 0 || sget(s6, 103) != 0 || sget(s6, 11) == 0 || sget(s6, 12) == 0 || sget(s6, 8) == 0) ?
    (let f = sset(s6, 41, 1) in 10 + (f & 0)) :
  let rd = iterate(dup_outer_step, sget(s6, 8), 0, s6) in
  let s7 = s6 + (rd & 0) in
  sget(s7, 31) != 0 ? (let f = sset(s7, 41, 2) in 11 + (f & 0)) :
  let re = iterate(dep_resolve_step, sget(s7, 10), 0, s7) in
  let s8 = s7 + (re & 0) in
  sget(s8, 32) != 0 ? (let f = sset(s8, 41, 3) in 13 + (f & 0)) :
  let rk = iterate(kahn_outer_step, sget(s8, 8), 0, s8) in
  let s9 = s8 + (rk & 0) in
  (sget(s9, 33) != 0 || sget(s9, 26) != sget(s9, 8)) ?
    (let f = sset(s9, 41, 4) in 13 + (f & 0)) :
  check_paths == 0 ? 0 :
  let rpt = iterate(path_check_step, sget(s9, 107), 0, s9) in
  let s10 = s9 + (rpt & 0) in
  sget(s10, 110) != 0 ? (let f = sset(s10, 41, 6) in 12 + (f & 0)) :
  0;

effect(write)
fn emit_result(st:int, rc:int) -> int =
  let o = sset(st, 0, 0) in
  rc == 0 ? (
    // "GS_CI_CATALOG_OK checks=N mandatory=M deps=D topo=T paths=P\n"
    let o = ob_put4(o, 71, 83, 95, 67) in
    let o = ob_put4(o, 73, 95, 67, 65) in
    let o = ob_put4(o, 84, 65, 76, 79) in
    let o = ob_put4(o, 71, 95, 79, 75) in
    let o = ob_put4(o, 32, 99, 104, 101) in
    let o = ob_put4(o, 99, 107, 115, 61) in
    let o = ob_put_int(o, sget(st, 8)) in
    let o = ob_put4(o, 32, 109, 97, 110) in
    let o = ob_put4(o, 100, 97, 116, 111) in
    let o = ob_put2(o, 114, 121) in
    let o = ob_put_int(ob_put(o, 61), sget(st, 9)) in
    let o = ob_put4(o, 32, 100, 101, 112) in
    let o = ob_put_int(ob_put2(o, 115, 61), sget(st, 10)) in
    let o = ob_put4(o, 32, 116, 111, 112) in
    let o = ob_put_int(ob_put2(o, 111, 61), sget(st, 26)) in
    let o = ob_put4(o, 32, 112, 97, 116) in
    let o = ob_put_int(ob_put2(ob_put(o, 104), 115, 61), sget(st, 107)) in
    let o = ob_put(o, 10) in
    ob_flush(o)
  ) :
  let ec = sget(st, 41) in
  let o = ob_put4(o, 71, 83, 95, 67) in
  let o = ob_put4(o, 73, 95, 67, 65) in
  let o = ob_put4(o, 84, 65, 76, 79) in
  let o = ob_put4(o, 71, 95, 70, 65) in
  let o = ob_put4(o, 73, 76, 32, 114) in
  let o = ob_put_int(ob_put2(o, 99, 61), rc) in
  let o = ob_put4(o, 32, 99, 111, 100) in
  let o = ob_put2(o, 101, 61) in
  let o = ec == 1 ? ob_put4(o, 83, 67, 72, 77) :
          ec == 2 ? ob_put4(o, 68, 85, 80, 73) :
          ec == 3 ? ob_put4(o, 85, 78, 75, 68) :
          ec == 4 ? ob_put4(o, 67, 89, 67, 76) :
          ec == 6 ? ob_put4(o, 80, 65, 84, 72) :
          ob_put4(o, 73, 79, 69, 82) in
  let o = ob_put(o, 10) in
  ob_flush(o);

fn pb(base:int, off:int, b:int) -> int =
  let u = wr_b(base, off, b) in off + 1 + (u & 0);

fn put_hdr(b:int) -> int =
  let o = pb(b, 0, 123) in let o = pb(b, o, 34) in
  let o = pb(b, o, 115) in let o = pb(b, o, 99) in let o = pb(b, o, 104) in let o = pb(b, o, 101) in
  let o = pb(b, o, 109) in let o = pb(b, o, 97) in let o = pb(b, o, 95) in let o = pb(b, o, 118) in
  let o = pb(b, o, 101) in let o = pb(b, o, 114) in let o = pb(b, o, 115) in let o = pb(b, o, 105) in
  let o = pb(b, o, 111) in let o = pb(b, o, 110) in let o = pb(b, o, 34) in let o = pb(b, o, 58) in
  let o = pb(b, o, 34) in
  let o = pb(b, o, 103) in let o = pb(b, o, 115) in let o = pb(b, o, 45) in let o = pb(b, o, 99) in
  let o = pb(b, o, 105) in let o = pb(b, o, 45) in let o = pb(b, o, 99) in let o = pb(b, o, 97) in
  let o = pb(b, o, 116) in let o = pb(b, o, 97) in let o = pb(b, o, 108) in let o = pb(b, o, 111) in
  let o = pb(b, o, 103) in let o = pb(b, o, 47) in let o = pb(b, o, 118) in let o = pb(b, o, 49) in
  let o = pb(b, o, 34) in let o = pb(b, o, 44) in let o = pb(b, o, 34) in
  let o = pb(b, o, 99) in let o = pb(b, o, 104) in let o = pb(b, o, 101) in let o = pb(b, o, 99) in
  let o = pb(b, o, 107) in let o = pb(b, o, 115) in let o = pb(b, o, 34) in let o = pb(b, o, 58) in
  pb(b, o, 91);

fn put_chk(b:int, off:int, id_ch:int, dep_ch:int) -> int =
  let o = pb(b, off, 123) in
  let o = pb(b, o, 34) in let o = pb(b, o, 105) in let o = pb(b, o, 100) in
  let o = pb(b, o, 34) in let o = pb(b, o, 58) in let o = pb(b, o, 34) in
  let o = pb(b, o, id_ch) in let o = pb(b, o, 34) in let o = pb(b, o, 44) in
  let o = pb(b, o, 34) in let o = pb(b, o, 100) in let o = pb(b, o, 101) in
  let o = pb(b, o, 112) in let o = pb(b, o, 101) in let o = pb(b, o, 110) in
  let o = pb(b, o, 100) in let o = pb(b, o, 115) in let o = pb(b, o, 95) in
  let o = pb(b, o, 111) in let o = pb(b, o, 110) in let o = pb(b, o, 34) in
  let o = pb(b, o, 58) in let o = pb(b, o, 91) in
  let o = dep_ch == 0 ? o : pb(b, pb(b, pb(b, o, 34), dep_ch), 34) in
  let o = pb(b, o, 93) in let o = pb(b, o, 44) in
  let o = pb(b, o, 34) in let o = pb(b, o, 109) in let o = pb(b, o, 97) in
  let o = pb(b, o, 110) in let o = pb(b, o, 100) in let o = pb(b, o, 97) in
  let o = pb(b, o, 116) in let o = pb(b, o, 111) in let o = pb(b, o, 114) in
  let o = pb(b, o, 121) in let o = pb(b, o, 34) in let o = pb(b, o, 58) in
  let o = pb(b, o, 116) in let o = pb(b, o, 114) in let o = pb(b, o, 117) in
  let o = pb(b, o, 101) in pb(b, o, 125);

effect(openat, close, write)
fn run_selftest(st:int) -> int =
  let b = st + 65536 in
  let o1 = put_hdr(b) in
  let o1 = put_chk(b, o1, 97, 0) in
  let o1 = pb(b, o1, 44) in
  let o1 = put_chk(b, o1, 98, 97) in
  let o1 = pb(b, pb(b, o1, 93), 125) in
  let r1 = validate_buf(st, o1, 0) in
  let p1 = (r1 == 0 && sget(st, 8) == 2 && sget(st, 10) == 1 && sget(st, 26) == 2) ? 1 : 0 in

  let o2 = put_hdr(b) in
  let o2 = put_chk(b, o2, 97, 98) in
  let o2 = pb(b, o2, 44) in
  let o2 = put_chk(b, o2, 98, 97) in
  let o2 = pb(b, pb(b, o2, 93), 125) in
  let r2 = validate_buf(st, o2, 0) in
  let p2 = (r2 == 13 && sget(st, 41) == 4) ? 1 : 0 in

  let o3 = put_hdr(b) in
  let o3 = put_chk(b, o3, 97, 122) in
  let o3 = pb(b, pb(b, o3, 93), 125) in
  let r3 = validate_buf(st, o3, 0) in
  let p3 = (r3 == 13 && sget(st, 41) == 3) ? 1 : 0 in

  let o4 = put_hdr(b) in
  let o4 = put_chk(b, o4, 97, 0) in
  let o4 = pb(b, o4, 44) in
  let o4 = put_chk(b, o4, 97, 0) in
  let o4 = pb(b, pb(b, o4, 93), 125) in
  let r4 = validate_buf(st, o4, 0) in
  let p4 = (r4 == 11 && sget(st, 41) == 2) ? 1 : 0 in

  let passed = p1 + p2 + p3 + p4 in
  let o = sset(st, 0, 0) in
  let o = ob_put4(o, 71, 83, 95, 67) in
  let o = ob_put4(o, 73, 95, 67, 65) in
  let o = ob_put4(o, 84, 95, 83, 84) in
  let o = ob_put(o, 32) in
  let o = ob_put_int(o, passed) in
  let o = ob_put(o, 47) in
  let o = ob_put(o, 52) in
  let o = ob_put(o, 32) in
  let o = passed == 4 ? ob_put2(o, 79, 75) : ob_put4(o, 70, 65, 73, 76) in
  let o = ob_put(o, 10) in
  let fl = ob_flush(o) in
  (passed == 4 ? 0 : 1) + (fl & 0);

fn is_selftest(p:int) -> int = ub(p, 0) == 45 && ub(p, 2) == 115 ? 1 : 0;
fn is_check_graph(p:int) -> int =
  ub(p, 0) == 99 && ub(p, 5) == 45 && ub(p, 6) == 103 ? 1 : 0;
fn is_no_discovery(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 110 && ub(p, 3) == 111
  && ub(p, 4) == 45 && ub(p, 5) == 100 ? 1 : 0;
fn is_check(p:int) -> int =
  (ub(p, 0) == 99 && ub(p, 1) == 104 && ub(p, 2) == 101)
  || (ub(p, 0) == 118 && ub(p, 1) == 97 && ub(p, 2) == 108) ? 1 : 0;

effect(openat, read, close, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(1048576) in
  st < 0 ? sys_exit(202) :
  let a1 = cli_argv_ptr(1) in
  is_selftest(a1) == 1 ? sys_exit(run_selftest(st)) :
  (is_check(a1) == 1 || is_no_discovery(a1) == 1) ? (
    argc < 3 ? sys_exit(201) :
    let chk_p = is_check_graph(a1) == 1 ? 0 : 1 in
    let path = cli_argv_ptr(2) in
    let n = read_file(st, path) in
    n <= 0 ? (
      let s0 = sset(st, 41, 5) in
      let fl = emit_result(s0, 203) in
      sys_exit(203 + (fl & 0))
    ) :
    let rc = validate_buf(st, n, chk_p) in
    let fl = emit_result(st, rc) in
    sys_exit(rc + (fl & 0))
  ) : sys_exit(201);
