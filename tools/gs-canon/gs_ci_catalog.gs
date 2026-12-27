import "gs_ob_common.gs"
import "std/slice.gs"

// tools/gs-canon/gs_ci_catalog.gs
// Pure-GS Zero-Libc CI Catalog Validator (DET=1, zero_libc=1)
// Single-pass O(N) JSON parser validating BOTH:
//   - ci/checks.tsv (canonical SSOT)
//   - ci/direct-build.tsv (direct build manifest)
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


/// gs_ci_catalog: gcic aget (st, base_off, idx) -> int = bslice_get_u64_le(st, base_off + idx * 8);.
fn gcic_aget(st:int, base_off:int, idx:int) -> int = bslice_get_u64_le(st, base_off + idx * 8);
/// gs_ci_catalog: gcic aset (st, base_off, idx, v) -> int = bslice_put_u64_le_ret(st, base_off + idx * 8, v);.
fn gcic_aset(st:int, base_off:int, idx:int, v:int) -> int = (let _bsu0 = buf_set_u64(st, base_off + idx * 8, v) in st);

// Memory map inside 1 MiB mmap buffer `st`:
//   0..511        scalar slots 0..63
//   512..767      int reverse-digit scratch buffer (do NOT use slots 64..95!)
//   768..1023     scalar slots 96..127 (parser/path state uses 100..112)
//   1024..61439   output buffer (up to 60000 B)
//   65536..589823 input JSON buffer (up to 524288 B)
/// gs_ci_catalog: off chk off -> int = 2697152;      // 512 * 8.
fn off_chk_off() -> int = 2697152;      // 512 * 8
/// gs_ci_catalog: off chk len -> int = 2701248;      // 512 * 8.
fn off_chk_len() -> int = 2701248;      // 512 * 8
/// gs_ci_catalog: off chk mand -> int = 2705344;     // 512 * 8.
fn off_chk_mand() -> int = 2705344;     // 512 * 8
/// gs_ci_catalog: off chk indeg -> int = 2709440;    // 512 * 8.
fn off_chk_indeg() -> int = 2709440;    // 512 * 8
/// gs_ci_catalog: off chk done -> int = 2713536;     // 512 * 8.
fn off_chk_done() -> int = 2713536;     // 512 * 8
/// gs_ci_catalog: off edge from -> int = 2717632;    // 2048 * 8.
fn off_edge_from() -> int = 2717632;    // 2048 * 8
/// gs_ci_catalog: off edge off -> int = 2734016;     // 2048 * 8.
fn off_edge_off() -> int = 2734016;     // 2048 * 8
/// gs_ci_catalog: off edge len -> int = 2750400;     // 2048 * 8.
fn off_edge_len() -> int = 2750400;     // 2048 * 8
/// gs_ci_catalog: off edge to -> int = 2766784;      // 2048 * 8.
fn off_edge_to() -> int = 2766784;      // 2048 * 8
/// gs_ci_catalog: off path off -> int = 2783168;     // 2048 * 8.
fn off_path_off() -> int = 2783168;     // 2048 * 8
/// gs_ci_catalog: off path len -> int = 2799552;     // 2048 * 8.
fn off_path_len() -> int = 2799552;     // 2048 * 8
/// gs_ci_catalog: off stk type -> int = 2815936;     // 64 * 8 (1=obj, 2=arr).
fn off_stk_type() -> int = 2815936;     // 64 * 8 (1=obj, 2=arr)
/// gs_ci_catalog: off stk ekey -> int = 2816448;     // 64 * 8 (1=expect key, 0=expect value).
fn off_stk_ekey() -> int = 2816448;     // 64 * 8 (1=expect key, 0=expect value)
/// gs_ci_catalog: off path scr -> int = 2816960;     // 1024 B null-terminated path scratch.
fn off_path_scr() -> int = 2816960;     // 1024 B null-terminated path scratch

// Output buffer helpers (st + 1024, up to 60000 B)
/// gs_ci_catalog: ob put (st, b) -> int =.
fn ob_put(st:int, b:int) -> int =
  let n = sget(st, 0) in
  n >= 60000 ? st :
  let u = wr_b(st, 1024 + n, b) in
  sset(st + (u & 0), 0, n + 1);

/// gs_ci_catalog: ob put2 (st, a, b) -> int = ob_put(ob_put(st, a), b);.
fn ob_put2(st:int, a:int, b:int) -> int = ob_put(ob_put(st, a), b);




effect(write, mem)

// File reader into st + 65536 (up to 524288 B)
/// gs_ci_catalog: read fd step [effect(read, mem)] (acc, i, st) -> int =.
effect(read, mem) fn read_fd_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 2097152 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 2097152 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + 65536 + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n;

/// gs_ci_catalog: read file [effect(openat, read, close, mem)] (st, path) -> int =.
effect(openat, read, close, mem) fn read_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let s0 = sset(sset(st, 2, fd), 3, 0) in
  let n = iterate(read_fd_step, 64, 0, s0) in
  let cl = sys_close(fd + (n & 0)) in
  n + (cl & 0);

// Slice equality inside input buffer (slot 5 = in_ptr)
/// gs_ci_catalog: slice eq step (acc, i, st) -> int =.
fn slice_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let buf = sget(st, 5) in
  ub(buf, sget(st, 13) + i) == ub(buf, sget(st, 15) + i) ? 1 : 0;

/// gs_ci_catalog: slice eq (st, off_a, len_a, off_b, ...) -> int =.
fn slice_eq(st:int, off_a:int, len_a:int, off_b:int, len_b:int) -> int =
  len_a != len_b ? 0 :
  len_a == 0 ? 1 :
  let s0 = sset(sset(st, 13, off_a), 15, off_b) in
  iterate(slice_eq_step, len_a, 1, s0);

// Exact ASCII key matchers
/// gs_ci_catalog: is key id (buf, off, len) -> int =.
fn is_key_id(buf:int, off:int, len:int) -> int =
  len == 2 && ub(buf, off) == 105 && ub(buf, off + 1) == 100 ? 1 : 0;

/// gs_ci_catalog: is key checks (buf, off, len) -> int =.
fn is_key_checks(buf:int, off:int, len:int) -> int =
  len == 6
  && ub(buf, off) == 99 && ub(buf, off + 1) == 104 && ub(buf, off + 2) == 101
  && ub(buf, off + 3) == 99 && ub(buf, off + 4) == 107 && ub(buf, off + 5) == 115 ? 1 : 0;

/// gs_ci_catalog: is key source (buf, off, len) -> int =.
fn is_key_source(buf:int, off:int, len:int) -> int =
  len == 6
  && ub(buf, off) == 115 && ub(buf, off + 1) == 111 && ub(buf, off + 2) == 117
  && ub(buf, off + 3) == 114 && ub(buf, off + 4) == 99 && ub(buf, off + 5) == 101 ? 1 : 0;

/// gs_ci_catalog: is key inputs (buf, off, len) -> int =.
fn is_key_inputs(buf:int, off:int, len:int) -> int =
  len == 6
  && ub(buf, off) == 105 && ub(buf, off + 1) == 110 && ub(buf, off + 2) == 112
  && ub(buf, off + 3) == 117 && ub(buf, off + 4) == 116 && ub(buf, off + 5) == 115 ? 1 : 0;

/// gs_ci_catalog: is key mandatory (buf, off, len) -> int =.
fn is_key_mandatory(buf:int, off:int, len:int) -> int =
  len == 9
  && ub(buf, off) == 109 && ub(buf, off + 1) == 97 && ub(buf, off + 2) == 110
  && ub(buf, off + 3) == 100 && ub(buf, off + 4) == 97 && ub(buf, off + 5) == 116
  && ub(buf, off + 6) == 111 && ub(buf, off + 7) == 114 && ub(buf, off + 8) == 121 ? 1 : 0;

/// gs_ci_catalog: is key depends on (buf, off, len) -> int =.
fn is_key_depends_on(buf:int, off:int, len:int) -> int =
  len == 10
  && ub(buf, off) == 100 && ub(buf, off + 1) == 101 && ub(buf, off + 2) == 112
  && ub(buf, off + 3) == 101 && ub(buf, off + 4) == 110 && ub(buf, off + 5) == 100
  && ub(buf, off + 6) == 115 && ub(buf, off + 7) == 95 && ub(buf, off + 8) == 111
  && ub(buf, off + 9) == 110 ? 1 : 0;

/// gs_ci_catalog: is key schema ver (buf, off, len) -> int =.
fn is_key_schema_ver(buf:int, off:int, len:int) -> int =
  len == 14
  && ub(buf, off) == 115 && ub(buf, off + 1) == 99 && ub(buf, off + 2) == 104
  && ub(buf, off + 3) == 101 && ub(buf, off + 4) == 109 && ub(buf, off + 5) == 97
  && ub(buf, off + 6) == 95 && ub(buf, off + 7) == 118 && ub(buf, off + 8) == 101
  && ub(buf, off + 9) == 114 && ub(buf, off + 10) == 115 && ub(buf, off + 11) == 105
  && ub(buf, off + 12) == 111 && ub(buf, off + 13) == 110 ? 1 : 0;

/// gs_ci_catalog: is val sv v1 (buf, off, len) -> int =.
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

/// gs_ci_catalog: record path (st, off, len) -> int =.
fn record_path(st:int, off:int, len:int) -> int =
  len <= 0 ? st :
  let pn = sget(st, 107) in
  pn >= 2048 ? sset(st, 25, 1) :
  let u0 = gcic_aset(st, off_path_off(), pn, off) in
  let u1 = gcic_aset(u0, off_path_len(), pn, len) in
  s_inc(u1, 107);

/// gs_ci_catalog: record edge (st, from_idx, off, len) -> int =.
fn record_edge(st:int, from_idx:int, off:int, len:int) -> int =
  len <= 0 ? st :
  let en = sget(st, 10) in
  en >= 2048 ? sset(st, 25, 1) :
  let u0 = gcic_aset(st, off_edge_from(), en, from_idx) in
  let u1 = gcic_aset(u0, off_edge_off(), en, off) in
  let u2 = gcic_aset(u1, off_edge_len(), en, len) in
  let u3 = gcic_aset(u2, off_edge_to(), en, 0 - 1) in
  s_inc(u3, 10);

/// gs_ci_catalog: on string (st, off, len) -> int =.
fn on_string(st:int, off:int, len:int) -> int =
  let d = sget(st, 103) in
  let ek = gcic_aget(st, off_stk_ekey(), d) in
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
      let u0 = gcic_aset(st, off_chk_off(), ci, off) in
      let u1 = gcic_aset(u0, off_chk_len(), ci, len) in
      sset(u1, 18, 1)
    ) :
    ck == 4 ? record_path(st, off, len) : st
  ) :
  (d == 4 && sget(st, 108) == 1) ? record_edge(st, sget(st, 17), off, len) :
  (d == 4 && sget(st, 109) == 1) ? s_inc(record_path(st, off, len), 23) :
  st;

/// gs_ci_catalog: scan json step (acc, i, st) -> int =.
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
    let u = gcic_aset(st, off_stk_ekey(), d, 0) in
    acc + (u & 0)
  ) :
  c == 44 ? (
    let d = sget(st, 103) in
    gcic_aget(st, off_stk_type(), d) == 1 ?
      (let u = gcic_aset(st, off_stk_ekey(), d, 1) in acc + (u & 0)) : acc
  ) :
  c == 123 ? (
    let nd = sget(st, 103) + 1 in
    nd >= 64 ? (let u = sset(st, 25, 1) in acc + (u & 0)) :
    let u0 = sset(st, 103, nd) in
    let u1 = gcic_aset(u0, off_stk_type(), nd, 1) in
    let u2 = gcic_aset(u1, off_stk_ekey(), nd, 1) in
    let u3 = (nd == 3 && sget(u2, 106) == 1) ? (
      let ci = sget(u2, 8) in
      ci >= 512 ? sset(u2, 25, 1) :
      sset(sset(sset(sset(sset(u2, 17, ci), 18, 0), 22, 0), 23, 0), 105, 0)
    ) : u2 in
    acc + (u3 & 0)
  ) :
  c == 91 ? (
    let nd = sget(st, 103) + 1 in
    nd >= 64 ? (let u = sset(st, 25, 1) in acc + (u & 0)) :
    let u0 = sset(st, 103, nd) in
    let u1 = gcic_aset(u0, off_stk_type(), nd, 2) in
    let u2 = gcic_aset(u1, off_stk_ekey(), nd, 0) in
    let u3 = (nd == 2 && sget(u2, 104) == 2) ? sset(sset(u2, 106, 1), 12, 1) : u2 in
    let u4 = (nd == 4 && sget(u3, 106) == 1 && sget(u3, 105) == 2) ? sset(u3, 108, 1) : u3 in
    let u5 = (nd == 4 && sget(u4, 106) == 1 && sget(u4, 105) == 5) ? sset(u4, 109, 1) : u4 in
    acc + (u5 & 0)
  ) :
  c == 125 ? (
    let d = sget(st, 103) in
    let u0 = (d == 3 && sget(st, 106) == 1) ? (
      let ci = sget(st, 17) in
      (sget(st, 18) == 0 || gcic_aget(st, off_chk_len(), ci) == 0) ? sset(st, 25, 1) :
      let m = sget(st, 22) in
      let w0 = gcic_aset(st, off_chk_mand(), ci, m) in
      let w1 = gcic_aset(w0, off_chk_indeg(), ci, 0) in
      let w2 = gcic_aset(w1, off_chk_done(), ci, 0) in
      let w3 = m == 1 ? s_inc(w2, 9) : w2 in
      let w4 = sget(w3, 23) == 0 ? sset(w3, 24, 1) : w3 in
      s_inc(w4, 8)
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
   && gcic_aget(st, off_stk_ekey(), 3) == 0) ? (
    c == 116 ? (let u = sset(st, 22, 1) in acc + (u & 0)) :
    c == 102 ? (let u = sset(st, 22, 0) in acc + (u & 0)) : acc
  ) : acc;

// Validation Step 1: duplicate check IDs
/// gs_ci_catalog: gcic dup inner step (acc, j, st) -> int =.
fn gcic_dup_inner_step(acc:int, j:int, st:int) -> int =
  sget(st, 31) != 0 ? acc :
  let i = sget(st, 51) in
  j <= i ? acc :
  slice_eq(st, gcic_aget(st, off_chk_off(), i), gcic_aget(st, off_chk_len(), i),
               gcic_aget(st, off_chk_off(), j), gcic_aget(st, off_chk_len(), j)) == 1 ?
    (let u = sset(sset(st, 31, 1), 42, j) in acc + (u & 0)) : acc;

/// gs_ci_catalog: gcic dup outer step (acc, i, st) -> int =.
fn gcic_dup_outer_step(acc:int, i:int, st:int) -> int =
  sget(st, 31) != 0 ? acc :
  let s0 = sset(st, 51, i) in
  let r = iterate(gcic_dup_inner_step, sget(s0, 8), 0, s0) in
  acc + (r & 0);

// Validation Step 2: resolve depends_on edges -> indices + build indegrees
/// gs_ci_catalog: dep find step (acc, v, st) -> int =.
fn dep_find_step(acc:int, v:int, st:int) -> int =
  acc >= 0 ? acc :
  let e = sget(st, 52) in
  slice_eq(st, gcic_aget(st, off_edge_off(), e), gcic_aget(st, off_edge_len(), e),
               gcic_aget(st, off_chk_off(), v), gcic_aget(st, off_chk_len(), v)) == 1 ? v : acc;

/// gs_ci_catalog: dep resolve step (acc, e, st) -> int =.
fn dep_resolve_step(acc:int, e:int, st:int) -> int =
  sget(st, 32) != 0 ? acc :
  let s0 = sset(st, 52, e) in
  let v = iterate(dep_find_step, sget(s0, 8), 0 - 1, s0) in
  v < 0 ? (let u = sset(sset(s0, 32, 1), 43, e) in acc + (u & 0)) :
  let u0 = gcic_aset(s0, off_edge_to(), e, v) in
  let from = gcic_aget(u0, off_edge_from(), e) in
  let u1 = gcic_aset(u0, off_chk_indeg(), from, gcic_aget(u0, off_chk_indeg(), from) + 1) in
  acc + (u1 & 0);

// Validation Step 3: Kahn's iterative topo-sort + cycle detection
/// gs_ci_catalog: kahn find step (acc, u, st) -> int =.
fn kahn_find_step(acc:int, u:int, st:int) -> int =
  acc >= 0 ? acc :
  (gcic_aget(st, off_chk_done(), u) == 0 && gcic_aget(st, off_chk_indeg(), u) == 0) ? u : acc;

/// gs_ci_catalog: kahn dec step (acc, e, st) -> int =.
fn kahn_dec_step(acc:int, e:int, st:int) -> int =
  gcic_aget(st, off_edge_to(), e) != sget(st, 53) ? acc :
  let from = gcic_aget(st, off_edge_from(), e) in
  let u = gcic_aset(st, off_chk_indeg(), from, gcic_aget(st, off_chk_indeg(), from) - 1) in
  acc + (u & 0);

/// gs_ci_catalog: kahn outer step (acc, step, st) -> int =.
fn kahn_outer_step(acc:int, step:int, st:int) -> int =
  sget(st, 33) != 0 ? acc :
  let u = iterate(kahn_find_step, sget(st, 8), 0 - 1, st) in
  u < 0 ? (let s1 = sset(st, 33, 1) in acc + (s1 & 0)) :
  let u0 = gcic_aset(st, off_chk_done(), u, 1) in
  let u1 = s_inc(sset(u0, 53, u), 26) in
  let r = iterate(kahn_dec_step, sget(u1, 10), 0, u1) in
  acc + (r & 0);

// Validation Step 4: path existence check (source + inputs[]) via sys_openat
/// gs_ci_catalog: gcic copy path step (acc, i, st) -> int =.
fn gcic_copy_path_step(acc:int, i:int, st:int) -> int =
  let u = wr_b(st, off_path_scr() + i, ub(sget(st, 5), sget(st, 13) + i)) in
  acc + (u & 0);

/// gs_ci_catalog: path check step [effect(openat, close, mem)] (acc, p, st) -> int =.
effect(openat, close, mem) fn path_check_step(acc:int, p:int, st:int) -> int =
  sget(st, 110) != 0 ? acc :
  let off = gcic_aget(st, off_path_off(), p) in
  let len = gcic_aget(st, off_path_len(), p) in
  (len <= 0 || len >= 1020) ? acc :
  let s0 = sset(st, 13, off) in
  let cp = iterate(gcic_copy_path_step, len, 0, s0) in
  let z = wr_b(s0 + (cp & 0), off_path_scr() + len, 0) in
  let fd = sys_openat(0 - 100, z + off_path_scr(), 131072, 0) in
  fd < 0 ? (let u = sset(sset(st, 110, 1), 111, p) in acc + (u & 0)) :
  let cl = sys_close(fd) in
  acc + (cl & 0);

/// gs_ci_catalog: gcic validate buf [effect(openat, close, mem)] (st, in_len, check_paths) -> int =.
effect(openat, close, mem) fn gcic_validate_buf(st:int, in_len:int, check_paths:int) -> int =
  let s0 = sset(sset(sset(st, 4, in_len), 5, st + 65536), 8, 0) in
  let s1 = sset(sset(sset(sset(s0, 9, 0), 10, 0), 11, 0), 12, 0) in
  let s2 = sset(sset(sset(sset(sset(sset(s1, 23, 0), 24, 0), 25, 0), 26, 0), 31, 0), 32, 0) in
  let s3 = sset(sset(sset(sset(s2, 33, 0), 41, 0), 100, 0), 101, 0) in
  let s4 = sset(sset(sset(sset(s3, 103, 0), 104, 0), 105, 0), 106, 0) in
  let s5 = sset(sset(sset(sset(s4, 107, 0), 108, 0), 109, 0), 110, 0) in
  let rp = iterate(scan_json_step, in_len, 0, s5) in
  let s6 = s5 + (rp & 0) in
  (sget(s6, 25) != 0 || sget(s6, 103) != 0 || sget(s6, 11) == 0 || sget(s6, 12) == 0 || sget(s6, 8) == 0) ?
    (let f = sset(s6, 41, 1) in 10 + (f & 0)) :
  sget(s6, 9) != sget(s6, 8) ? (let f = sset(s6, 41, 5) in 10 + (f & 0)) :
  sget(s6, 24) != 0 ? (let f = sset(s6, 41, 7) in 10 + (f & 0)) :
  let rd = iterate(gcic_dup_outer_step, sget(s6, 8), 0, s6) in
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

/// gs_ci_catalog: emit result [effect(write, mem)] (st, rc) -> int =.
effect(write, mem) fn emit_result(st:int, rc:int) -> int =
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
          ec == 5 ? ob_put4(o, 77, 65, 78, 68) :
          ec == 6 ? ob_put4(o, 80, 65, 84, 72) :
          ec == 7 ? ob_put4(o, 73, 78, 80, 84) :
          ob_put4(o, 73, 79, 69, 82) in
  let o = ob_put(o, 10) in
  ob_flush(o);

/// gs_ci_catalog: pb (base, off, b) -> int =.
fn pb(base:int, off:int, b:int) -> int =
  let u = wr_b(base, off, b) in off + 1 + (u & 0);

/// gs_ci_catalog: put hdr (b) -> int =.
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

/// gs_ci_catalog: put chk ex (b, off, id_ch, dep_ch, ...) -> int =.
fn put_chk_ex(b:int, off:int, id_ch:int, dep_ch:int, mand_v:int, has_inp:int) -> int =
  let o = pb(b, off, 123) in
  let o = pb(b, o, 34) in let o = pb(b, o, 105) in let o = pb(b, o, 100) in
  let o = pb(b, o, 34) in let o = pb(b, o, 58) in let o = pb(b, o, 34) in
  let o = pb(b, o, id_ch) in let o = pb(b, o, 34) in let o = pb(b, o, 44) in
  let o = pb(b, o, 34) in let o = pb(b, o, 105) in let o = pb(b, o, 110) in
  let o = pb(b, o, 112) in let o = pb(b, o, 117) in let o = pb(b, o, 116) in
  let o = pb(b, o, 115) in let o = pb(b, o, 34) in let o = pb(b, o, 58) in
  let o = pb(b, o, 91) in
  let o = has_inp == 0 ? o : pb(b, pb(b, pb(b, o, 34), 97), 34) in
  let o = pb(b, o, 93) in let o = pb(b, o, 44) in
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
  let o = mand_v == 1 ?
    pb(b, pb(b, pb(b, pb(b, o, 116), 114), 117), 101) :
    pb(b, pb(b, pb(b, pb(b, pb(b, o, 102), 97), 108), 115), 101) in
  pb(b, o, 125);

/// gs_ci_catalog: put chk (b, off, id_ch, dep_ch) -> int =.
fn put_chk(b:int, off:int, id_ch:int, dep_ch:int) -> int =
  put_chk_ex(b, off, id_ch, dep_ch, 1, 1);

/// gs_ci_catalog: run selftest [effect(openat, close, write, mem)] (st) -> int =.
effect(openat, close, write, mem) fn run_selftest(st:int) -> int =
  let b = st + 65536 in
  let o1 = put_hdr(b) in
  let o1 = put_chk(b, o1, 97, 0) in
  let o1 = pb(b, o1, 44) in
  let o1 = put_chk(b, o1, 98, 97) in
  let o1 = pb(b, pb(b, o1, 93), 125) in
  let r1 = gcic_validate_buf(st, o1, 0) in
  let p1 = (r1 == 0 && sget(st, 8) == 2 && sget(st, 9) == 2 && sget(st, 10) == 1 && sget(st, 26) == 2) ? 1 : 0 in

  let o2 = put_hdr(b) in
  let o2 = put_chk(b, o2, 97, 98) in
  let o2 = pb(b, o2, 44) in
  let o2 = put_chk(b, o2, 98, 97) in
  let o2 = pb(b, pb(b, o2, 93), 125) in
  let r2 = gcic_validate_buf(st, o2, 0) in
  let p2 = (r2 == 13 && sget(st, 41) == 4) ? 1 : 0 in

  let o3 = put_hdr(b) in
  let o3 = put_chk(b, o3, 97, 122) in
  let o3 = pb(b, pb(b, o3, 93), 125) in
  let r3 = gcic_validate_buf(st, o3, 0) in
  let p3 = (r3 == 13 && sget(st, 41) == 3) ? 1 : 0 in

  let o4 = put_hdr(b) in
  let o4 = put_chk(b, o4, 97, 0) in
  let o4 = pb(b, o4, 44) in
  let o4 = put_chk(b, o4, 97, 0) in
  let o4 = pb(b, pb(b, o4, 93), 125) in
  let r4 = gcic_validate_buf(st, o4, 0) in
  let p4 = (r4 == 11 && sget(st, 41) == 2) ? 1 : 0 in

  let o5 = put_hdr(b) in
  let o5 = put_chk_ex(b, o5, 97, 0, 0, 1) in
  let o5 = pb(b, pb(b, o5, 93), 125) in
  let r5 = gcic_validate_buf(st, o5, 0) in
  let p5 = (r5 == 10 && sget(st, 41) == 5) ? 1 : 0 in

  let o6 = put_hdr(b) in
  let o6 = put_chk_ex(b, o6, 97, 0, 1, 0) in
  let o6 = pb(b, pb(b, o6, 93), 125) in
  let r6 = gcic_validate_buf(st, o6, 0) in
  let p6 = (r6 == 10 && sget(st, 41) == 7) ? 1 : 0 in

  let passed = p1 + p2 + p3 + p4 + p5 + p6 in
  let o = sset(st, 0, 0) in
  let o = ob_put4(o, 71, 83, 95, 67) in
  let o = ob_put4(o, 73, 95, 67, 65) in
  let o = ob_put4(o, 84, 95, 83, 84) in
  let o = ob_put(o, 32) in
  let o = ob_put_int(o, passed) in
  let o = ob_put(o, 47) in
  let o = ob_put(o, 54) in
  let o = ob_put(o, 32) in
  let o = passed == 6 ? ob_put2(o, 79, 75) : ob_put4(o, 70, 65, 73, 76) in
  let o = ob_put(o, 10) in
  let fl = ob_flush(o) in
  (passed == 6 ? 0 : 1) + (fl & 0);

/// gs_ci_catalog: is selftest (p) -> int = ub(p, 0) == 45 && ub(p, 2) == 115 && ub(p, 3) == 101 ? 1 : 0;.
fn is_selftest(p:int) -> int = (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 101 && ub(p, 4) == 108 && ub(p, 5) == 102 && ub(p, 6) == 116 && ub(p, 7) == 101 && ub(p, 8) == 115 && ub(p, 9) == 116 && ub(p, 10) == 0) ? 1 : 0;
/// gs_ci_catalog: is check graph (p) -> int =.
fn is_check_graph(p:int) -> int =
  (ub(p, 0) == 99 && ub(p, 1) == 104 && ub(p, 2) == 101 && ub(p, 3) == 99 && ub(p, 4) == 107 && ub(p, 5) == 45 && ub(p, 6) == 103 && ub(p, 7) == 114 && ub(p, 8) == 97 && ub(p, 9) == 112 && ub(p, 10) == 104 && ub(p, 11) == 0) ? 1 : 0;
/// gs_ci_catalog: is no discovery (p) -> int =.
fn is_no_discovery(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 110 && ub(p, 3) == 111 && ub(p, 4) == 45 && ub(p, 5) == 100 && ub(p, 6) == 105 && ub(p, 7) == 115 && ub(p, 8) == 99 && ub(p, 9) == 111 && ub(p, 10) == 118 && ub(p, 11) == 101 && ub(p, 12) == 114 && ub(p, 13) == 121 && ub(p, 14) == 0) ? 1 : 0;
/// gs_ci_catalog: is check (p) -> int =.
fn is_check(p:int) -> int =
  (ub(p, 0) == 99 && ub(p, 1) == 104 && ub(p, 2) == 101 && ub(p, 3) == 99 && ub(p, 4) == 107 && ub(p, 5) == 0) ? 1 :
  (ub(p, 0) == 118 && ub(p, 1) == 97 && ub(p, 2) == 108 && ub(p, 3) == 105 && ub(p, 4) == 100 && ub(p, 5) == 97 && ub(p, 6) == 116 && ub(p, 7) == 101 && ub(p, 8) == 0) ? 1 : 0;

// Pure-GS --run-check <id> [catalog.json] (zero-libc, O(N), fork/execve/wait4)
/// gs_ci_catalog: rc is key cmd (buf, off, len) -> int =.
fn rc_is_key_cmd(buf:int, off:int, len:int) -> int =
  len == 7
  && ub(buf, off) == 99 && ub(buf, off + 1) == 111 && ub(buf, off + 2) == 109
  && ub(buf, off + 3) == 109 && ub(buf, off + 4) == 97 && ub(buf, off + 5) == 110
  && ub(buf, off + 6) == 100 ? 1 : 0;

/// gs_ci_catalog: rc eq target step (acc, i, st) -> int =.
fn rc_eq_target_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let tc = ub(sget(st, 126), i) in
  let bc = ub(st + 65536, sget(st, 116) + i) in
  tc == 0 || bc != tc ? 0 : 1;

/// gs_ci_catalog: rc eq target (st, s_off, len) -> int =.
fn rc_eq_target(st:int, s_off:int, len:int) -> int =
  len < 0 ? 0 :
  ub(sget(st, 126), len) != 0 ? 0 :
  len == 0 ? 1 :
  iterate(rc_eq_target_step, len, 1, st);

/// gs_ci_catalog: rc on str close (st, i) -> int =.
fn rc_on_str_close(st:int, i:int) -> int =
  let d = sget(st, 117) in
  let s_off = sget(st, 116) in
  let len = i - s_off in
  let ev = sget(st, 121) in
  let ic = sget(st, 118) in
  let buf = st + 65536 in
  d == 1 && ev == 0 && ic == 0 ? (
    is_key_checks(buf, s_off, len) == 1 ? sset(st, 119, 1) : st
  ) :
  d == 3 && ic == 1 && sget(st, 127) == 0 ? (
    ev == 0 ? (
      let k = is_key_id(buf, s_off, len) == 1 ? 1 :
              rc_is_key_cmd(buf, s_off, len) == 1 ? 2 : 0 in
      sset(st, 120, k)
    ) :
    sget(st, 120) == 1 ? (
      rc_eq_target(st, s_off, len) == 1 ? sset(st, 122, 1) : st
    ) : st
  ) : st;

/// gs_ci_catalog: rc scan step (acc, i, st) -> int =.
fn rc_scan_step(acc:int, i:int, st:int) -> int =
  sget(st, 123) != 0 || sget(st, 118) == 2 ? acc :
  let c = ub(st + 65536, i) in
  sget(st, 114) != 0 ? (
    sget(st, 115) != 0 ? (let u = sset(st, 115, 0) in acc + (u & 0)) :
    c == 92 ? (let u = sset(st, 115, 1) in acc + (u & 0)) :
    c == 34 ? (
      let u0 = sset(st, 114, 0) in
      let u1 = rc_on_str_close(u0, i) in
      acc + (u1 & 0)
    ) : acc
  ) :
  c == 34 ? (let u = sset(sset(st, 114, 1), 116, i + 1) in acc + (u & 0)) :
  c == 123 ? (
    let nd = sget(st, 117) + 1 in
    let u0 = sset(st, 117, nd) in
    let u1 = (nd == 3 && sget(u0, 118) == 1) ?
      sset(sset(sset(sset(sset(sset(u0, 122, 0), 124, 0), 125, 0), 120, 0), 121, 0), 127, 0) : u0 in
    acc + (u1 & 0)
  ) :
  c == 125 ? (
    let d = sget(st, 117) in
    let u0 = (d == 3 && sget(st, 118) == 1 && sget(st, 122) == 1) ? sset(st, 123, 1) : st in
    let u1 = sset(u0, 117, d - 1) in
    acc + (u1 & 0)
  ) :
  c == 91 ? (
    let nd = sget(st, 117) + 1 in
    let u0 = sset(st, 117, nd) in
    let u1 = (nd == 2 && sget(u0, 119) == 1) ? sset(sset(u0, 118, 1), 119, 0) :
             (nd == 4 && sget(u0, 118) == 1 && sget(u0, 121) == 1 && sget(u0, 120) == 2) ?
               sset(sset(u0, 124, i), 127, nd) : u0 in
    acc + (u1 & 0)
  ) :
  c == 93 ? (
    let d = sget(st, 117) in
    let u0 = (sget(st, 127) == d && d > 0) ?
               sset(sset(sset(sset(st, 125, i + 1), 127, 0), 120, 0), 121, 0) : st in
    let u1 = (d == 2 && sget(u0, 118) == 1) ? sset(u0, 118, 2) : u0 in
    let u2 = sset(u1, 117, d - 1) in
    acc + (u2 & 0)
  ) :
  c == 58 ? (
    let d = sget(st, 117) in
    let u = (d == 1 || (d == 3 && sget(st, 118) == 1 && sget(st, 127) == 0)) ? sset(st, 121, 1) : st in
    acc + (u & 0)
  ) :
  c == 44 ? (
    let d = sget(st, 117) in
    let u = (d == 1 || (d == 3 && sget(st, 118) == 1 && sget(st, 127) == 0)) ?
              sset(sset(st, 121, 0), 120, 0) : st in
    acc + (u & 0)
  ) : acc;

/// gs_ci_catalog: rc cmd parse step (acc, i, st) -> int =.
fn rc_cmd_parse_step(acc:int, i:int, st:int) -> int =
  sget(st, 122) != 0 ? acc :
  let pos = sget(st, 124) + 1 + i in
  pos >= sget(st, 125) ? acc :
  let c = ub(st + 65536, pos) in
  let ao = sget(st, 120) in
  sget(st, 114) != 0 ? (
    ao >= 237000 ? (let u = sset(st, 122, 1) in acc + (u & 0)) :
    sget(st, 115) != 0 ? (
      let out_c = c == 110 ? 10 : c == 116 ? 9 : c == 114 ? 13 : c in
      let uw = wr_b(st + 2899152, ao, out_c) in
      let us = sset(sset(st, 115, 0), 120, ao + 1) in
      acc + ((uw + us) & 0)
    ) :
    c == 92 ? (let us = sset(st, 115, 1) in acc + (us & 0)) :
    c == 34 ? (
      let uw = wr_b(st + 2899152, ao, 0) in
      let us = sset(sset(st, 114, 0), 120, ao + 1) in
      acc + ((uw + us) & 0)
    ) :
    let uw = wr_b(st + 2899152, ao, c) in
    let us = sset(st, 120, ao + 1) in
    acc + ((uw + us) & 0)
  ) :
  c == 34 ? (
    let argc = sget(st, 121) in
    argc >= 30 ? (let u = sset(st, 122, 1) in acc + (u & 0)) :
    let _u1 = buf_set_u64(st, 2897152 + argc * 8, st + 2899152 + ao) in
    let us = sset(sset(sset(st, 114, 1), 115, 0), 121, argc + 1) in
    acc + ((st + us) & 0)
  ) : acc;

/// gs_ci_catalog: rc has slash step (acc, i, st) -> int =.
fn rc_has_slash_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let c = ub(sget(st, 126), i) in
  c == 0 ? 2 : c == 47 ? 1 : 0;

/// gs_ci_catalog: rc has slash (st, p) -> int =.
fn rc_has_slash(st:int, p:int) -> int =
  let s0 = sset(st, 126, p) in
  iterate(rc_has_slash_step, 512, 0, s0) == 1 ? 1 : 0;

/// gs_ci_catalog: rc is sh (p) -> int =.
fn rc_is_sh(p:int) -> int =
  ub(p, 0) == 115 && ub(p, 1) == 104 && ub(p, 2) == 0 ? 1 : 0;


/// gs_ci_catalog: rc setup const strs (st) -> int =.
fn rc_setup_const_strs(st:int) -> int =
  let b1 = st + 2898152 in
  let o = pb(b1, 0, 80) in let o = pb(b1, o, 65) in
  let o = pb(b1, o, 84) in let o = pb(b1, o, 72) in
  let o = pb(b1, o, 61) in let o = pb(b1, o, 47) in
  let o = pb(b1, o, 117) in let o = pb(b1, o, 115) in
  let o = pb(b1, o, 114) in let o = pb(b1, o, 47) in
  let o = pb(b1, o, 108) in let o = pb(b1, o, 111) in
  let o = pb(b1, o, 99) in let o = pb(b1, o, 97) in
  let o = pb(b1, o, 108) in let o = pb(b1, o, 47) in
  let o = pb(b1, o, 98) in let o = pb(b1, o, 105) in
  let o = pb(b1, o, 110) in let o = pb(b1, o, 58) in
  let o = pb(b1, o, 47) in let o = pb(b1, o, 117) in
  let o = pb(b1, o, 115) in let o = pb(b1, o, 114) in
  let o = pb(b1, o, 47) in let o = pb(b1, o, 98) in
  let o = pb(b1, o, 105) in let o = pb(b1, o, 110) in
  let o = pb(b1, o, 58) in let o = pb(b1, o, 47) in
  let o = pb(b1, o, 98) in let o = pb(b1, o, 105) in
  let o = pb(b1, o, 110) in let o = pb(b1, o, 0) in
  let b2 = st + 2898252 in
  let o = pb(b2, 0, 47) in let o = pb(b2, o, 117) in
  let o = pb(b2, o, 115) in let o = pb(b2, o, 114) in
  let o = pb(b2, o, 47) in let o = pb(b2, o, 98) in
  let o = pb(b2, o, 105) in let o = pb(b2, o, 110) in
  let o = pb(b2, o, 47) in let o = pb(b2, o, 101) in
  let o = pb(b2, o, 110) in let o = pb(b2, o, 118) in
  let o = pb(b2, o, 0) in
  let b3 = st + 2898272 in
  let o = pb(b3, 0, 47) in let o = pb(b3, o, 98) in
  let o = pb(b3, o, 105) in let o = pb(b3, o, 110) in
  let o = pb(b3, o, 47) in let o = pb(b3, o, 115) in
  let o = pb(b3, o, 104) in let o = pb(b3, o, 0) in
  let b4 = st + 2898288 in
  let o = pb(b4, 0, 99) in let o = pb(b4, o, 105) in
  let o = pb(b4, o, 47) in let o = pb(b4, o, 109) in
  let o = pb(b4, o, 97) in let o = pb(b4, o, 110) in
  let o = pb(b4, o, 100) in let o = pb(b4, o, 97) in
  let o = pb(b4, o, 116) in let o = pb(b4, o, 111) in
  let o = pb(b4, o, 114) in let o = pb(b4, o, 121) in
  let o = pb(b4, o, 45) in let o = pb(b4, o, 99) in
  let o = pb(b4, o, 104) in let o = pb(b4, o, 101) in
  let o = pb(b4, o, 99) in let o = pb(b4, o, 107) in
  let o = pb(b4, o, 115) in let o = pb(b4, o, 46) in
  let o = pb(b4, o, 106) in let o = pb(b4, o, 115) in
  let o = pb(b4, o, 111) in let o = pb(b4, o, 110) in
  let o = pb(b4, o, 0) in
  let _u1 = buf_set_u64(st, 2897664, st + 2898152) in
  let _u2 = buf_set_u64(st, 2897672, 0) in
  let _u3 = buf_set_u64(st, 2898652, 0) in
  st + ((o + st + st + st) & 0);

/// gs_ci_catalog: rc cp argv step (acc, i, st) -> int =.
fn rc_cp_argv_step(acc:int, i:int, st:int) -> int =
  let v = buf_u64(st, 2897152 + i * 8) in
  let _u1 = buf_set_u64(st, 2897408 + (i + 1) * 8, v) in
  acc + (st & 0);

/// gs_ci_catalog: rc ob put cstr step [effect(write, mem)] (acc, i, st) -> int =.
effect(write, mem) fn rc_ob_put_cstr_step(acc:int, i:int, st:int) -> int =
  sget(st, 127) != 0 ? acc :
  let c = ub(sget(st, 126), i) in
  c == 0 ? (let st = sset(st, 127, 1) in acc + (st & 0)) :
  ob_put(st, c);

/// gs_ci_catalog: rc emit status [effect(write, mem)] (st, target, rc, tag) -> int =.
effect(write, mem) fn rc_emit_status(st:int, target:int, rc:int, tag:int) -> int =
  let o = sset(st, 0, 0) in
  let o = ob_put4(o, 71, 83, 95, 67) in
  let o = ob_put4(o, 73, 95, 82, 85) in
  let o = ob_put4(o, 78, 95, 67, 72) in
  let o = ob_put4(o, 69, 67, 75, 95) in
  let o = rc == 0 ? ob_put2(o, 79, 75) : ob_put4(o, 70, 65, 73, 76) in
  let o = ob_put4(o, 32, 105, 100, 61) in
  let s1 = sset(sset(o, 126, target), 127, 0) in
  let o = iterate(rc_ob_put_cstr_step, 128, 0, s1) in
  let o = ob_put4(o, 32, 114, 99, 61) in
  let o = ob_put_int(o, rc) in
  let o = tag == 1 ? (
    let t = ob_put4(o, 32, 99, 111, 100) in
    let t = ob_put2(t, 101, 61) in
    ob_put4(t, 78, 79, 84, 70)
  ) : tag == 2 ? (
    let t = ob_put4(o, 32, 99, 111, 100) in
    let t = ob_put2(t, 101, 61) in
    ob_put4(t, 78, 79, 67, 77)
  ) : tag == 3 ? (
    let t = ob_put4(o, 32, 99, 111, 100) in
    let t = ob_put2(t, 101, 61) in
    ob_put4(t, 73, 79, 69, 82)
  ) : o in
  let o = ob_put(o, 10) in
  ob_flush(o);

/// gs_ci_catalog: run check exec [effect(openat, read, close, write, fork, execve, wait4, mem)] (st, target, n) -> int =.
effect(openat, read, close, write, fork, execve, wait4, mem) fn run_check_exec(st:int, target:int, n:int) -> int =
  let sa = sset(sset(sset(sset(sset(st, 113, n), 114, 0), 115, 0), 116, 0), 117, 0) in
  let sb = sset(sset(sset(sset(sset(sa, 118, 0), 119, 0), 120, 0), 121, 0), 122, 0) in
  let s0 = sset(sset(sset(sset(sset(sb, 123, 0), 124, 0), 125, 0), 126, target), 127, 0) in
  let sc = iterate(rc_scan_step, n, 0, s0) in
  let sd = s0 + (sc & 0) in
  let found = sget(sd, 123) in
  let cs = sget(sd, 124) in
  let ce = sget(sd, 125) in
  found != 1 ?
    (let fl = rc_emit_status(sd, target, 14, 1) in 14 + (fl & 0)) :
  cs <= 0 || ce <= cs ?
    (let fl = rc_emit_status(sd, target, 15, 2) in 15 + (fl & 0)) :
  let clen = (ce - cs) - 1 in
  let s1 = sset(sset(sset(sset(sset(sd, 114, 0), 115, 0), 120, 0), 121, 0), 122, 0) in
  let pr = iterate(rc_cmd_parse_step, clen, 0, s1) in
  let se = s1 + (pr & 0) in
  let argc = sget(se, 121) in
  let perr = sget(se, 122) in
  perr != 0 || argc <= 0 ?
    (let fl = rc_emit_status(se, target, 15, 2) in 15 + (fl & 0)) :
  let _u2 = buf_set_u64(se, 2897152 + argc * 8, 0) in
  let sf = se + (se & 0) in
  let cmd0 = buf_u64(sf, 2897152) in
  let use_sl = rc_has_slash(sf, cmd0) in
  let use_sh = rc_is_sh(cmd0) in
  let pid = sys_fork() + ((use_sl + use_sh) & 0) in
  pid < 0 ? (let fl = rc_emit_status(sf, target, 126, 0) in 126 + (fl & 0)) :
  pid == 0 ? (
    let ex = use_sl == 1 ? sys_execve(cmd0, sf + 2897152, sf + 2897664) :
             use_sh == 1 ? sys_execve(sf + 2898272, sf + 2897152, sf + 2897664) :
             (let ue = (let _bsu1 = buf_set_u64(sf, 2897408, sf + 2898252) in sf) in
              let cp = iterate(rc_cp_argv_step, argc + 1, 0, sf + (ue & 0)) in
              sys_execve(sf + 2898252 + (cp & 0), sf + 2897408, sf + 2897664)) in
    sys_exit(127 + (ex & 0))
  ) : (
    let wp = sys_wait4(pid, sf + 2898652, 0, 0) in
    let ws = buf_u64(sf + (wp & 0), 2898652) in
    let rc = (ws & 127) != 0 ? (128 + (ws & 127)) : ((ws >> 8) & 255) in
    let fl = rc_emit_status(sf, target, rc, 0) in
    rc + (fl & 0)
  );

/// gs_ci_catalog: run check cmd [effect(openat, read, close, write, fork, execve, wait4, mem)] (st, target, cat_path) -> int =.
effect(openat, read, close, write, fork, execve, wait4, mem) fn run_check_cmd(st:int, target:int, cat_path:int) -> int =
  let st1 = rc_setup_const_strs(st) in
  let path = cat_path == 0 ? st1 + 2898288 : cat_path in
  let n = read_file(st1, path) in
  n <= 0 ? (let fl = rc_emit_status(st1, target, 203, 3) in 203 + (fl & 0)) :
  run_check_exec(st1, target, n);

/// gs_ci_catalog: is run check (p) -> int =.
fn is_run_check(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 114 && ub(p, 3) == 117 && ub(p, 4) == 110 && ub(p, 5) == 45 && ub(p, 6) == 99 && ub(p, 7) == 104 && ub(p, 8) == 101 && ub(p, 9) == 99 && ub(p, 10) == 107 && ub(p, 11) == 0) ? 1 : 0;

// Pure-GS --stats [catalog.json] and --list-zero-py [catalog.json] (zero-libc, O(N))
/// gs_ci_catalog: st is key tool (buf, off, len) -> int =.
fn st_is_key_tool(buf:int, off:int, len:int) -> int =
  len == 4
  && ub(buf, off) == 116 && ub(buf, off + 1) == 111
  && ub(buf, off + 2) == 111 && ub(buf, off + 3) == 108 ? 1 : 0;

/// gs_ci_catalog: st has py step (acc, i, st) -> int =.
fn st_has_py_step(acc:int, i:int, st:int) -> int =
  buf_u64(st, 2899240) != 0 ? acc :
  let base = st + 65536 + buf_u64(st, 2899224) in
  let len = buf_u64(st, 2899232) in
  let c0 = ub(base, i) in
  let hit_py = (i + 3 <= len && c0 == 46 && ub(base, i + 1) == 112 && ub(base, i + 2) == 121) ? 1 : 0 in
  let hit_python = (i + 6 <= len && c0 == 112 && ub(base, i + 1) == 121
    && ub(base, i + 2) == 116 && ub(base, i + 3) == 104
    && ub(base, i + 4) == 111 && ub(base, i + 5) == 110) ? 1 : 0 in
  (hit_py == 1 || hit_python == 1) ? (let u = (let _bsu2 = buf_set_u64(st, 2899240, 1) in st) in 1 + (u & 0)) : acc;

/// gs_ci_catalog: st str has py (st, off, len) -> int =.
fn st_str_has_py(st:int, off:int, len:int) -> int =
  len < 3 ? 0 :
  let u0 = (let _bsu3 = buf_set_u64(st, 2899224, off) in st) in
  let u1 = (let _bsu4 = st + (u0 & 0) in let _bsu5 = buf_set_u64(_bsu4, 2899232, len) in _bsu4) in
  let u2 = (let _bsu6 = st + (u1 & 0) in let _bsu7 = buf_set_u64(_bsu6, 2899240, 0) in _bsu6) in
  let n = len - 2 in
  let r = iterate(st_has_py_step, n, 0, st + (u2 & 0)) in
  buf_u64(st + (r & 0), 2899240);

/// gs_ci_catalog: st ob put slice step [effect(write, mem)] (acc, i, st) -> int =.
effect(write, mem) fn st_ob_put_slice_step(acc:int, i:int, st:int) -> int =
  let c = ub(st + 65536, buf_u64(st, 2899208) + i) in
  ob_put(st, c);

/// gs_ci_catalog: st flush if needed [effect(write, mem)] (st) -> int =.
effect(write, mem) fn st_flush_if_needed(st:int) -> int =
  sget(st, 0) >= 55000 ? (
    let fl = ob_flush(st) in
    sset(st + (fl & 0), 0, 0)
  ) : st;

/// gs_ci_catalog: st on obj end [effect(write, fs_ro, proc, mem)] (st) -> int =.
effect(write, fs_ro, proc, mem) fn st_on_obj_end(st:int) -> int =
  let tot = buf_u64(st, 2899160) + 1 in
  let man = buf_u64(st, 2899168) + buf_u64(st, 2899192) in
  let upy = buf_u64(st, 2899200) in
  let zp = buf_u64(st, 2899176) + (upy == 0 ? 1 : 0) in
  let up = buf_u64(st, 2899184) + upy in
  let u0 = (let _bsu8 = buf_set_u64(st, 2899160, tot) in st) in
  let u1 = (let _bsu9 = st + (u0 & 0) in let _bsu10 = buf_set_u64(_bsu9, 2899168, man) in _bsu9) in
  let u2 = (let _bsu11 = st + (u1 & 0) in let _bsu12 = buf_set_u64(_bsu11, 2899176, zp) in _bsu11) in
  let u3 = (let _bsu13 = st + (u2 & 0) in let _bsu14 = buf_set_u64(_bsu13, 2899184, up) in _bsu13) in
  let s1 = st + (u3 & 0) in
  (((buf_u64(s1, 2899152) == 1 && upy == 0) || (buf_u64(s1, 2899152) == 2 && upy == 1)) && buf_u64(s1, 2899216) > 0) ? (
    let s2 = st_flush_if_needed(s1) in
    let s3 = iterate(st_ob_put_slice_step, buf_u64(s2, 2899216), 0, s2) in
    ob_put(s3, 10)
  ) : s1;

/// gs_ci_catalog: st on str close (st, i) -> int =.
fn st_on_str_close(st:int, i:int) -> int =
  let d = sget(st, 117) in
  let s_off = sget(st, 116) in
  let len = i - s_off in
  let ev = sget(st, 121) in
  let ic = sget(st, 118) in
  let buf = st + 65536 in
  d == 1 && ev == 0 && ic == 0 ? (
    is_key_checks(buf, s_off, len) == 1 ? sset(st, 119, 1) : st
  ) :
  d == 3 && ic == 1 && sget(st, 127) == 0 ? (
    ev == 0 ? (
      let k = is_key_id(buf, s_off, len) == 1 ? 1 :
              rc_is_key_cmd(buf, s_off, len) == 1 ? 2 :
              st_is_key_tool(buf, s_off, len) == 1 ? 3 :
              is_key_mandatory(buf, s_off, len) == 1 ? 4 : 0 in
      sset(st, 120, k)
    ) :
    sget(st, 120) == 1 ? (
      let u0 = (let _bsu15 = buf_set_u64(st, 2899208, s_off) in st) in
      let u1 = (let _bsu16 = st + (u0 & 0) in let _bsu17 = buf_set_u64(_bsu16, 2899216, len) in _bsu16) in
      st + (u1 & 0)
    ) :
    sget(st, 120) == 3 ? (
      st_str_has_py(st, s_off, len) == 1 ? (let u = (let _bsu18 = buf_set_u64(st, 2899200, 1) in st) in st + (u & 0)) : st
    ) : st
  ) :
  ic == 1 && sget(st, 127) == 4 && d == 4 ? (
    st_str_has_py(st, s_off, len) == 1 ? (let u = (let _bsu19 = buf_set_u64(st, 2899200, 1) in st) in st + (u & 0)) : st
  ) : st;

/// gs_ci_catalog: st scan step [effect(write, fs_ro, proc, mem)] (acc, i, st) -> int =.
effect(write, fs_ro, proc, mem) fn st_scan_step(acc:int, i:int, st:int) -> int =
  sget(st, 118) == 2 ? acc :
  let c = ub(st + 65536, i) in
  sget(st, 114) != 0 ? (
    sget(st, 115) != 0 ? (let u = sset(st, 115, 0) in acc + (u & 0)) :
    c == 92 ? (let u = sset(st, 115, 1) in acc + (u & 0)) :
    c == 34 ? (
      let u0 = sset(st, 114, 0) in
      let u1 = st_on_str_close(u0, i) in
      acc + (u1 & 0)
    ) : acc
  ) :
  c == 34 ? (let u = sset(sset(st, 114, 1), 116, i + 1) in acc + (u & 0)) :
  c == 116 && sget(st, 117) == 3 && sget(st, 118) == 1 && sget(st, 121) == 1 && sget(st, 120) == 4 ? (
    let u = (let _bsu20 = buf_set_u64(st, 2899192, 1) in st) in acc + (u & 0)
  ) :
  c == 123 ? (
    let nd = sget(st, 117) + 1 in
    let u0 = sset(st, 117, nd) in
    let u1 = (nd == 3 && sget(u0, 118) == 1) ? (
      let _u1 = buf_set_u64(u0, 2899192, 0) in
      let w1 = (let _bsu21 = u0 + (u0 & 0) in let _bsu22 = buf_set_u64(_bsu21, 2899200, 0) in _bsu21) in
      let w2 = (let _bsu23 = u0 + (w1 & 0) in let _bsu24 = buf_set_u64(_bsu23, 2899208, 0) in _bsu23) in
      let w3 = (let _bsu25 = u0 + (w2 & 0) in let _bsu26 = buf_set_u64(_bsu25, 2899216, 0) in _bsu25) in
      sset(sset(sset(u0 + (w3 & 0), 120, 0), 121, 0), 127, 0)
    ) : u0 in
    acc + (u1 & 0)
  ) :
  c == 125 ? (
    let d = sget(st, 117) in
    let u0 = (d == 3 && sget(st, 118) == 1) ? st_on_obj_end(st) : st in
    let u1 = sset(u0, 117, d - 1) in
    acc + (u1 & 0)
  ) :
  c == 91 ? (
    let nd = sget(st, 117) + 1 in
    let u0 = sset(st, 117, nd) in
    let u1 = (nd == 2 && sget(u0, 119) == 1) ? sset(sset(u0, 118, 1), 119, 0) :
             (nd == 4 && sget(u0, 118) == 1 && sget(u0, 121) == 1 && sget(u0, 120) == 2) ?
               sset(u0, 127, nd) : u0 in
    acc + (u1 & 0)
  ) :
  c == 93 ? (
    let d = sget(st, 117) in
    let u0 = (sget(st, 127) == d && d > 0) ? sset(sset(sset(st, 127, 0), 120, 0), 121, 0) : st in
    let u1 = (d == 2 && sget(u0, 118) == 1) ? sset(u0, 118, 2) : u0 in
    let u2 = sset(u1, 117, d - 1) in
    acc + (u2 & 0)
  ) :
  c == 58 ? (
    let d = sget(st, 117) in
    let u = (d == 1 || (d == 3 && sget(st, 118) == 1 && sget(st, 127) == 0)) ? sset(st, 121, 1) : st in
    acc + (u & 0)
  ) :
  c == 44 ? (
    let d = sget(st, 117) in
    let u = (d == 1 || (d == 3 && sget(st, 118) == 1 && sget(st, 127) == 0)) ?
              sset(sset(st, 121, 0), 120, 0) : st in
    acc + (u & 0)
  ) : acc;

/// gs_ci_catalog: run stats cmd [effect(openat, read, close, write, mem)] (st, cat_path, mode) -> int =.
effect(openat, read, close, write, mem) fn run_stats_cmd(st:int, cat_path:int, mode:int) -> int =
  let st1 = rc_setup_const_strs(st) in
  let path = cat_path == 0 ? st1 + 2898288 : cat_path in
  let n = read_file(st1, path) in
  n <= 0 ? (let fl = rc_emit_status(st1, path, 203, 3) in 203 + (fl & 0)) :
  (n >= 4 && (buf_byte(st1 + 65536, 0) & 255) == 35 && (buf_byte(st1 + 65536, 1) & 255) == 105
   && (buf_byte(st1 + 65536, 2) & 255) == 100 && (buf_byte(st1 + 65536, 3) & 255) == 9) ? (
    let rc = gcic_validate_tsv_buf(st1, n) in
    rc != 0 ? (let fl = emit_tsv_result(st1, rc) in rc + (fl & 0)) :
    (mode == 1 || mode == 2) ? 0 : (
      let cnt = sget(st1, 115) in
      let o = sset(st1, 0, 0) in
      let o = ob_put4(o, 71, 83, 95, 67) in
      let o = ob_put4(o, 73, 95, 83, 84) in
      let o = ob_put4(o, 65, 84, 83, 32) in
      let o = ob_put4(o, 116, 111, 116, 97) in
      let o = ob_put2(o, 108, 61) in
      let o = ob_put_int(o, cnt) in
      let o = ob_put4(o, 32, 109, 97, 110) in
      let o = ob_put4(o, 100, 97, 116, 111) in
      let o = ob_put2(o, 114, 121) in
      let o = ob_put_int(ob_put(o, 61), cnt) in
      let o = ob_put4(o, 32, 122, 101, 114) in
      let o = ob_put4(o, 111, 95, 112, 121) in
      let o = ob_put_int(ob_put(o, 61), cnt) in
      let o = ob_put4(o, 32, 117, 115, 101) in
      let o = ob_put4(o, 115, 95, 112, 121) in
      let o = ob_put_int(ob_put(o, 61), 0) in
      let fl = ob_flush(ob_put(o, 10)) in
      (fl & 0)
    )
  ) :
  let u0 = (let _bsu27 = buf_set_u64(st1, 2899152, mode) in st1) in
  let u1 = (let _bsu28 = st1 + (u0 & 0) in let _bsu29 = buf_set_u64(_bsu28, 2899160, 0) in _bsu28) in
  let u2 = (let _bsu30 = st1 + (u1 & 0) in let _bsu31 = buf_set_u64(_bsu30, 2899168, 0) in _bsu30) in
  let u3 = (let _bsu32 = st1 + (u2 & 0) in let _bsu33 = buf_set_u64(_bsu32, 2899176, 0) in _bsu32) in
  let u4 = (let _bsu34 = st1 + (u3 & 0) in let _bsu35 = buf_set_u64(_bsu34, 2899184, 0) in _bsu34) in
  let sa = sset(sset(sset(sset(sset(st1 + (u4 & 0), 0, 0), 113, n), 114, 0), 115, 0), 116, 0) in
  let sb = sset(sset(sset(sset(sset(sa, 117, 0), 118, 0), 119, 0), 120, 0), 121, 0) in
  let s0 = sset(sb, 127, 0) in
  let sc = iterate(st_scan_step, n, 0, s0) in
  let sd = s0 + (sc & 0) in
  (mode == 1 || mode == 2) ? (
    let fl = ob_flush(sd) in
    (fl & 0)
  ) : (
    let o = sset(sd, 0, 0) in
    let o = ob_put4(o, 71, 83, 95, 67) in
    let o = ob_put4(o, 73, 95, 83, 84) in
    let o = ob_put4(o, 65, 84, 83, 32) in
    let o = ob_put4(o, 116, 111, 116, 97) in
    let o = ob_put2(o, 108, 61) in
    let o = ob_put_int(o, buf_u64(sd, 2899160)) in
    let o = ob_put4(o, 32, 109, 97, 110) in
    let o = ob_put4(o, 100, 97, 116, 111) in
    let o = ob_put2(o, 114, 121) in
    let o = ob_put_int(ob_put(o, 61), buf_u64(sd, 2899168)) in
    let o = ob_put4(o, 32, 122, 101, 114) in
    let o = ob_put4(o, 111, 95, 112, 121) in
    let o = ob_put_int(ob_put(o, 61), buf_u64(sd, 2899176)) in
    let o = ob_put4(o, 32, 117, 115, 101) in
    let o = ob_put4(o, 115, 95, 112, 121) in
    let o = ob_put_int(ob_put(o, 61), buf_u64(sd, 2899184)) in
    let o = ob_put(o, 10) in
    let fl = ob_flush(o) in
    (fl & 0)
  );

/// gs_ci_catalog: is stats (p) -> int =.
fn is_stats(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 116
  && ub(p, 4) == 97 && ub(p, 5) == 116 && ub(p, 6) == 115 && ub(p, 7) == 0 ? 1 : 0;

/// gs_ci_catalog: is list zero py (p) -> int =.
fn is_list_zero_py(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 108 && ub(p, 3) == 105 && ub(p, 4) == 115 && ub(p, 5) == 116 && ub(p, 6) == 45 && ub(p, 7) == 122 && ub(p, 8) == 101 && ub(p, 9) == 114 && ub(p, 10) == 111 && ub(p, 11) == 45 && ub(p, 12) == 112 && ub(p, 13) == 121 && ub(p, 14) == 0) ? 1 : 0;

/// gs_ci_catalog: is list uses py (p) -> int =.
fn is_list_uses_py(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 108 && ub(p, 3) == 105 && ub(p, 4) == 115 && ub(p, 5) == 116 && ub(p, 6) == 45 && ub(p, 7) == 117 && ub(p, 8) == 115 && ub(p, 9) == 101 && ub(p, 10) == 115 && ub(p, 11) == 45 && ub(p, 12) == 112 && ub(p, 13) == 121 && ub(p, 14) == 0) ? 1 : 0;

/// gs_ci_catalog: is help (p) -> int =.
fn is_help(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 104 && ub(p, 3) == 101 && ub(p, 4) == 108 && ub(p, 5) == 112 && ub(p, 6) == 0) ? 1 :
  (ub(p, 0) == 45 && ub(p, 1) == 104 && ub(p, 2) == 0) ? 1 : 0;

/// gs_ci_catalog: gcic run help [effect(write, mem)] (st) -> int =.
effect(write, mem) fn gcic_run_help(st:int) -> int =
  let o = sset(st, 0, 0) in
  let o = ob_put4(o, 103, 115, 95, 99) in
  let o = ob_put4(o, 105, 95, 99, 97) in
  let o = ob_put4(o, 116, 97, 108, 111) in
  let o = ob_put4(o, 103, 32, 40, 112) in
  let o = ob_put4(o, 117, 114, 101, 45) in
  let o = ob_put4(o, 71, 83, 32, 122) in
  let o = ob_put4(o, 101, 114, 111, 45) in
  let o = ob_put4(o, 108, 105, 98, 99) in
  let o = ob_put4(o, 41, 10, 117, 115) in
  let o = ob_put4(o, 97, 103, 101, 58) in
  let o = ob_put4(o, 10, 32, 32, 45) in
  let o = ob_put4(o, 45, 115, 101, 108) in
  let o = ob_put4(o, 102, 116, 101, 115) in
  let o = ob_put4(o, 116, 10, 32, 32) in
  let o = ob_put4(o, 45, 45, 104, 101) in
  let o = ob_put4(o, 108, 112, 32, 124) in
  let o = ob_put4(o, 32, 45, 104, 10) in
  let o = ob_put4(o, 32, 32, 99, 104) in
  let o = ob_put4(o, 101, 99, 107, 32) in
  let o = ob_put4(o, 60, 99, 97, 116) in
  let o = ob_put4(o, 97, 108, 111, 103) in
  let o = ob_put4(o, 46, 106, 115, 111) in
  let o = ob_put4(o, 110, 62, 10, 32) in
  let o = ob_put4(o, 32, 118, 97, 108) in
  let o = ob_put4(o, 105, 100, 97, 116) in
  let o = ob_put4(o, 101, 32, 60, 99) in
  let o = ob_put4(o, 97, 116, 97, 108) in
  let o = ob_put4(o, 111, 103, 46, 106) in
  let o = ob_put4(o, 115, 111, 110, 62) in
  let o = ob_put4(o, 10, 32, 32, 99) in
  let o = ob_put4(o, 104, 101, 99, 107) in
  let o = ob_put4(o, 45, 103, 114, 97) in
  let o = ob_put4(o, 112, 104, 32, 60) in
  let o = ob_put4(o, 99, 97, 116, 97) in
  let o = ob_put4(o, 108, 111, 103, 46) in
  let o = ob_put4(o, 106, 115, 111, 110) in
  let o = ob_put4(o, 62, 10, 32, 32) in
  let o = ob_put4(o, 45, 45, 110, 111) in
  let o = ob_put4(o, 45, 100, 105, 115) in
  let o = ob_put4(o, 99, 111, 118, 101) in
  let o = ob_put4(o, 114, 121, 32, 60) in
  let o = ob_put4(o, 99, 97, 116, 97) in
  let o = ob_put4(o, 108, 111, 103, 46) in
  let o = ob_put4(o, 106, 115, 111, 110) in
  let o = ob_put4(o, 62, 10, 32, 32) in
  let o = ob_put4(o, 45, 45, 115, 116) in
  let o = ob_put4(o, 97, 116, 115, 32) in
  let o = ob_put4(o, 91, 99, 97, 116) in
  let o = ob_put4(o, 97, 108, 111, 103) in
  let o = ob_put4(o, 46, 106, 115, 111) in
  let o = ob_put4(o, 110, 93, 10, 32) in
  let o = ob_put4(o, 32, 45, 45, 108) in
  let o = ob_put4(o, 105, 115, 116, 45) in
  let o = ob_put4(o, 122, 101, 114, 111) in
  let o = ob_put4(o, 45, 112, 121, 32) in
  let o = ob_put4(o, 91, 99, 97, 116) in
  let o = ob_put4(o, 97, 108, 111, 103) in
  let o = ob_put4(o, 46, 106, 115, 111) in
  let o = ob_put4(o, 110, 93, 10, 32) in
  let o = ob_put4(o, 32, 45, 45, 108) in
  let o = ob_put4(o, 105, 115, 116, 45) in
  let o = ob_put4(o, 117, 115, 101, 115) in
  let o = ob_put4(o, 45, 112, 121, 32) in
  let o = ob_put4(o, 91, 99, 97, 116) in
  let o = ob_put4(o, 97, 108, 111, 103) in
  let o = ob_put4(o, 46, 106, 115, 111) in
  let o = ob_put4(o, 110, 93, 10, 32) in
  let o = ob_put4(o, 32, 45, 45, 114) in
  let o = ob_put4(o, 117, 110, 45, 99) in
  let o = ob_put4(o, 104, 101, 99, 107) in
  let o = ob_put4(o, 32, 60, 105, 100) in
  let o = ob_put4(o, 62, 32, 91, 99) in
  let o = ob_put4(o, 97, 116, 97, 108) in
  let o = ob_put4(o, 111, 103, 46, 106) in
  let o = ob_put4(o, 115, 111, 110, 93) in
  let o = ob_put(o, 10) in
  let fl = ob_flush(o) in (fl & 0);

// Pure-GS zero-libc --tsv-affected <checks.tsv> <file1> [file2 ...]
/// gs_ci_catalog: is tsv affected (p) -> int =.
fn is_tsv_affected(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 116 && ub(p, 3) == 115 && ub(p, 4) == 118
  && ub(p, 5) == 45 && ub(p, 6) == 97 && ub(p, 7) == 102 && ub(p, 8) == 102 && ub(p, 9) == 101
  && ub(p, 10) == 99 && ub(p, 11) == 116 && ub(p, 12) == 101 && ub(p, 13) == 100 && ub(p, 14) == 0 ? 1 : 0;

/// gs_ci_catalog: tsv cstr len step (acc, i, p) -> int =.
fn tsv_cstr_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (ub(p, i) == 0 ? i : acc);
/// gs_ci_catalog: tsv cstr len (p) -> int =.
fn tsv_cstr_len(p:int) -> int =
  let r = iterate(tsv_cstr_len_step, 512, 0 - 1, p) in r < 0 ? 512 : r;

/// gs_ci_catalog: tsv is global checks (p, len) -> int =.
fn tsv_is_global_checks(p:int, len:int) -> int =
  len == 13 && ub(p, 0) == 99 && ub(p, 1) == 105 && ub(p, 2) == 47
  && ub(p, 3) == 99 && ub(p, 4) == 104 && ub(p, 5) == 101 && ub(p, 6) == 99
  && ub(p, 7) == 107 && ub(p, 8) == 115 && ub(p, 9) == 46 && ub(p, 10) == 116
  && ub(p, 11) == 115 && ub(p, 12) == 118 ? 1 : 0;

/// gs_ci_catalog: tsv is global seed (p, len) -> int =.
fn tsv_is_global_seed(p:int, len:int) -> int =
  len == 28 && ub(p, 0) == 98 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 116
  && ub(p, 4) == 115 && ub(p, 5) == 116 && ub(p, 6) == 114 && ub(p, 7) == 97
  && ub(p, 8) == 112 && ub(p, 9) == 47 && ub(p, 10) == 103 && ub(p, 11) == 115
  && ub(p, 12) == 45 && ub(p, 13) == 115 && ub(p, 14) == 101 && ub(p, 15) == 101
  && ub(p, 16) == 100 && ub(p, 17) == 46 && ub(p, 18) == 120 && ub(p, 19) == 56
  && ub(p, 20) == 54 && ub(p, 21) == 95 && ub(p, 22) == 54 && ub(p, 23) == 52
  && ub(p, 24) == 46 && ub(p, 25) == 101 && ub(p, 26) == 108 && ub(p, 27) == 102 ? 1 : 0;

/// gs_ci_catalog: tsv load chg step (acc, i, st) -> int =.
fn tsv_load_chg_step(acc:int, i:int, st:int) -> int =
  let raw_p = cli_argv_ptr(3 + i) in
  let p = (ub(raw_p, 0) == 46 && ub(raw_p, 1) == 47) ? (raw_p + 2) : raw_p in
  let len = tsv_cstr_len(p) in
  let s1 = gcic_aset(st, 2822152, i, p) in
  let s2 = gcic_aset(s1, 2822664, i, len) in
  let g = (tsv_is_global_checks(p, len) == 1 || tsv_is_global_seed(p, len) == 1) ? 1 : 0 in
  let s3 = g == 1 ? sset(s2, 116, 1) : s2 in
  acc + (s3 & 0);

/// gs_ci_catalog: tsv tok eq step (acc, i, st) -> int =.
fn tsv_tok_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  ub(st + 65536, sget(st, 122) + i) == ub(sget(st, 125), i) ? 1 : 0;

/// gs_ci_catalog: tsv tok matches one (st, off, len, cp, ...) -> int =.
fn tsv_tok_matches_one(st:int, off:int, len:int, cp:int, clen:int) -> int =
  len == 0 ? 0 :
  (len == 1 && ub(st + 65536, off) == 45) ? 0 :
  let is_dir = ub(st + 65536, off + len - 1) == 47 ? 1 : 0 in
  (is_dir == 0 && len != clen) ? 0 :
  (is_dir == 1 && clen < len) ? 0 :
  let s0 = sset(sset(st, 122, off), 125, cp) in
  iterate(tsv_tok_eq_step, len, 1, s0);

/// gs_ci_catalog: tsv tok match step (acc, k, st) -> int =.
fn tsv_tok_match_step(acc:int, k:int, st:int) -> int =
  acc != 0 ? 1 :
  let cp = gcic_aget(st, 2822152, k) in
  let clen = gcic_aget(st, 2822664, k) in
  tsv_tok_matches_one(st, sget(st, 126), sget(st, 127), cp, clen);

/// gs_ci_catalog: tsv tok matches any (st, off, len) -> int =.
fn tsv_tok_matches_any(st:int, off:int, len:int) -> int =
  len == 0 ? 0 :
  let s0 = sset(sset(st, 126, off), 127, len) in
  iterate(tsv_tok_match_step, sget(s0, 115), 0, s0);

/// gs_ci_catalog: tsv emit id step (acc, i, st) -> int =.
fn tsv_emit_id_step(acc:int, i:int, st:int) -> int =
  let u = ob_put(st, ub(st + 65536, sget(st, 120) + i)) in
  acc + (u & 0);

// Register-packed single-pass O(N) state machine over ci/checks.tsv bytes.
// Zero sget/sset on non-delimiter bytes!
// Bit layout of `state` (59 bits, fits in positive 63-bit int):
//   bit  0     : skip (comment line '#')
//   bit  1     : at_sol (at start of line)
//   bits 2..5  : col (0..7, saturated at 6)
//   bit  6     : hit (1 if matched)
//   bits 7..26 : tok_off (0..1048575)
//   bits 27..46: id_off (0..1048575)
//   bits 47..58: id_len (0..4095)
/// gs_ci_catalog: tsv pack (skip, at_sol, col, hit, ...) -> int =.
fn tsv_pack(skip:int, at_sol:int, col:int, hit:int, tok_off:int, id_off:int, id_len:int) -> int =
  let cc = col > 6 ? 6 : col in
  let il = id_len > 4095 ? 4095 : id_len in
  (skip & 1)
  | ((at_sol & 1) << 1)
  | ((cc & 15) << 2)
  | ((hit & 1) << 6)
  | ((tok_off & 1048575) << 7)
  | ((id_off & 1048575) << 27)
  | ((il & 4095) << 47);

/// gs_ci_catalog: tsv finish line (st, state, end_off) -> int =.
fn tsv_finish_line(st:int, state:int, end_off:int) -> int =
  let skip = state & 1 in
  let at_sol = (state >> 1) & 1 in
  (skip != 0 || at_sol != 0) ? 0 : (
    let col = (state >> 2) & 15 in
    let hit0 = (state >> 6) & 1 in
    let tok_off = (state >> 7) & 1048575 in
    let id_off = (state >> 27) & 1048575 in
    let id_len = col == 0 ? (end_off - id_off) : ((state >> 47) & 4095) in
    let hit = (hit0 == 0 && (col == 4 || col == 5)) ? (
      tsv_tok_matches_any(st, tok_off, end_off - tok_off)
    ) : hit0 in
    (hit != 0 && id_len > 0) ? (
      let s1 = sset(st, 120, id_off) in
      let r_e = iterate(tsv_emit_id_step, id_len, 0, s1) in
      let u_nl = ob_put(s1 + (r_e & 0), 10) in
      u_nl & 0
    ) : 0
  );

/// gs_ci_catalog: tsv byte one (state, i, c, st) -> int =.
fn tsv_byte_one(state:int, i:int, c:int, st:int) -> int =
  let skip = state & 1 in
  c == 10 ? (
    let em = tsv_finish_line(st, state, i) in
    2 + (em & 0)
  ) : (
    skip != 0 ? state : (
      let at_sol = (state >> 1) & 1 in
      at_sol != 0 ? (
        c == 35 ? 1 : (
          let g = sget(st, 116) in
          c == 9 ? tsv_pack(0, 0, 1, g, i + 1, i, 0) : tsv_pack(0, 0, 0, g, i, i, 0)
        )
      ) : (
        let col = (state >> 2) & 15 in
        col >= 6 ? state : (
          c == 9 ? (
            let hit0 = (state >> 6) & 1 in
            let tok_off = (state >> 7) & 1048575 in
            let id_off = (state >> 27) & 1048575 in
            let id_len = col == 0 ? (i - id_off) : ((state >> 47) & 4095) in
            let hit = (hit0 == 0 && (col == 4 || col == 5)) ? (
              tsv_tok_matches_any(st, tok_off, i - tok_off)
            ) : hit0 in
            tsv_pack(0, 0, col + 1, hit, i + 1, id_off, id_len)
          ) : (
            (c == 44 && col == 5) ? (
              let hit0 = (state >> 6) & 1 in
              let tok_off = (state >> 7) & 1048575 in
              let id_off = (state >> 27) & 1048575 in
              let id_len = (state >> 47) & 4095 in
              let hit = hit0 == 0 ? tsv_tok_matches_any(st, tok_off, i - tok_off) : 1 in
              tsv_pack(0, 0, 5, hit, i + 1, id_off, id_len)
            ) : state
          )
        )
      )
    )
  );

/// gs_ci_catalog: tsv byte step (state, i, st) -> int =.
fn tsv_byte_step(state:int, i:int, st:int) -> int =
  let base = sget(st, 118) in
  let pos = base + i in
  tsv_byte_one(state, pos, buf_byte(st + 65536, pos) & 255, st);

/// gs_ci_catalog: tsv step8 (state, base, w, st) -> int =.
fn tsv_step8(state:int, base:int, w:int, st:int) -> int =
  let s0 = tsv_byte_one(state, base, w & 255, st) in
  let s1 = tsv_byte_one(s0, base + 1, (w >> 8) & 255, st) in
  let s2 = tsv_byte_one(s1, base + 2, (w >> 16) & 255, st) in
  let s3 = tsv_byte_one(s2, base + 3, (w >> 24) & 255, st) in
  let s4 = tsv_byte_one(s3, base + 4, (w >> 32) & 255, st) in
  let s5 = tsv_byte_one(s4, base + 5, (w >> 40) & 255, st) in
  let s6 = tsv_byte_one(s5, base + 6, (w >> 48) & 255, st) in
  tsv_byte_one(s6, base + 7, (w >> 56) & 255, st);

// 8-byte SWAR scanner for delimiters '\n' (0x0a), '\t' (0x09), ',' (0x2c).
// 0x0101010101010101 = 72340172838076673
// 0x8080808080808080 = 72340172838076673 << 7
/// gs_ci_catalog: tsv swar has (w, rep) -> int =.
fn tsv_swar_has(w:int, rep:int) -> int =
  let lo = 72340172838076673 in
  let hi = lo << 7 in
  let x = w ^ rep in
  (x - lo) & (x ^ (0 - 1)) & hi;

/// gs_ci_catalog: tsv swar step (state, q, st) -> int =.
fn tsv_swar_step(state:int, q:int, st:int) -> int =
  let off = q << 3 in
  let w = buf_u64(st + 65536, off) in
  let skip = state & 1 in
  let at_sol = (state >> 1) & 1 in
  let col = (state >> 2) & 15 in
  let m_nl = tsv_swar_has(w, 723401728380766730) in
  (skip != 0 || col >= 6) ? (
    m_nl == 0 ? state : tsv_step8(state, off, w, st)
  ) : (
    let m_tb = tsv_swar_has(w, 651061555542690057) in
    let m_cm = col == 5 ? tsv_swar_has(w, 3182967604875373612) : 0 in
    (at_sol == 0 && m_nl == 0 && m_tb == 0 && m_cm == 0) ? state : tsv_step8(state, off, w, st)
  );

/// gs_ci_catalog: run tsv affected [effect(openat, read, close, write, mem)] (st, argc) -> int =.
effect(openat, read, close, write, mem) fn run_tsv_affected(st:int, argc:int) -> int =
  let tsv_p = cli_argv_ptr(2) in
  let n = read_file(st, tsv_p) in
  n <= 0 ? 203 :
  let raw_chg = argc - 3 in
  raw_chg <= 0 ? 0 :
  let n_chg = raw_chg > 64 ? 64 : raw_chg in
  let s0 = sset(sset(sset(sset(st, 0, 0), 115, n_chg), 116, 0), 117, n) in
  let r_chg = iterate(tsv_load_chg_step, n_chg, 0, s0) in
  let nq = n >> 3 in
  let tail_off = nq << 3 in
  let tail_len = n - tail_off in
  let mid_st = iterate(tsv_swar_step, nq, 2, s0 + (r_chg & 0)) in
  let s1 = sset(s0, 118, tail_off) in
  let final_st = iterate(tsv_byte_step, tail_len, mid_st, s1) in
  let em_last = tsv_finish_line(s1, final_st, n) in
  let fl = ob_flush(s1 + (em_last & 0)) in
  fl & 0;

// Compact pure-GS zero-libc validator for ci/checks.tsv (no JSON needed).
// Validates: '#id\t' header, 8 tab-separated cols per data row, non-empty unique id.
// Scalars: 113=skip, 114=at_sol, 115=row_cnt, 116=dep_cnt, 117=col, 118=id_off,
//          119=id_len, 120=err, 121=seen_hdr, 122=tab_cnt.
// Uses off_chk_off() (600000) and off_chk_len() (604096) for up to 512 unique IDs.
/// gs_ci_catalog: tv eq id step (acc, i, st) -> int =.
fn tv_eq_id_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  (buf_byte(st + 65536, sget(st, 123) + i) & 255) == (buf_byte(st + 65536, sget(st, 124) + i) & 255) ? 1 : 0;

/// gs_ci_catalog: tv find dup step (acc, k, st) -> int =.
fn tv_find_dup_step(acc:int, k:int, st:int) -> int =
  acc != 0 ? 1 :
  let l2 = gcic_aget(st, off_chk_len(), k) in
  l2 != sget(st, 119) ? 0 :
  let s0 = sset(sset(st, 123, sget(st, 118)), 124, gcic_aget(st, off_chk_off(), k)) in
  iterate(tv_eq_id_step, l2, 1, s0);

/// gs_ci_catalog: tv finish row (st, end_off) -> int =.
fn tv_finish_row(st:int, end_off:int) -> int =
  sget(st, 120) != 0 ? 0 :
  let at_sol = sget(st, 114) in
  let skip = sget(st, 113) in
  (at_sol != 0 || skip != 0) ? 0 : (
    let tc = sget(st, 122) in
    let id_len = tc == 0 ? (end_off - sget(st, 118)) : sget(st, 119) in
    (tc != 7 || id_len <= 0) ? (let u = sset(st, 120, 10) in u & 0) : (
      let cnt = sget(st, 115) in
      cnt >= 512 ? (let u = sset(st, 120, 10) in u & 0) : (
        let s1 = sset(st, 119, id_len) in
        let dup = iterate(tv_find_dup_step, cnt, 0, s1) in
        dup != 0 ? (let u = sset(s1, 120, 11) in u & 0) : (
          let u1 = gcic_aset(s1, off_chk_off(), cnt, sget(s1, 118)) in
          let u2 = gcic_aset(u1, off_chk_len(), cnt, id_len) in
          let u3 = sset(u2, 115, cnt + 1) in
          u3 & 0
        )
      )
    )
  );

/// gs_ci_catalog: tv byte step (acc, i, st) -> int =.
fn tv_byte_step(acc:int, i:int, st:int) -> int =
  sget(st, 120) != 0 ? acc :
  let c = buf_byte(st + 65536, i) & 255 in
  c == 10 ? (
    let f = tv_finish_row(st, i) in
    let s1 = sset(sset(sset(sset(st + (f & 0), 113, 0), 114, 1), 117, 0), 122, 0) in
    acc + (s1 & 0)
  ) : (
    sget(st, 114) != 0 ? (
      c == 35 ? (
        let s1 = sset(sset(st, 113, 1), 114, 0) in
        acc + (s1 & 0)
      ) : (
        let s1 = sset(sset(sset(sset(sset(st, 114, 0), 117, 0), 118, i), 119, 0), 122, 0) in
        c == 9 ? (let s2 = sset(sset(s1, 117, 1), 122, 1) in acc + (s2 & 0)) : (acc + (s1 & 0))
      )
    ) : (
      sget(st, 113) != 0 ? acc : (
        c == 9 ? (
          let col = sget(st, 117) in
          let s1 = col == 0 ? sset(st, 119, i - sget(st, 118)) : st in
          let s2 = sset(sset(s1, 117, col + 1), 122, sget(s1, 122) + 1) in
          acc + (s2 & 0)
        ) : (
          (c == 44 && sget(st, 117) == 6) ? (
            let s1 = sset(st, 116, sget(st, 116) + 1) in
            acc + (s1 & 0)
          ) : acc
        )
      )
    )
  );

/// gs_ci_catalog: gcic validate tsv buf (st, n) -> int =.
fn gcic_validate_tsv_buf(st:int, n:int) -> int =
  (n < 4 || (buf_byte(st + 65536, 0) & 255) != 35 || (buf_byte(st + 65536, 1) & 255) != 105
   || (buf_byte(st + 65536, 2) & 255) != 100 || (buf_byte(st + 65536, 3) & 255) != 9) ? 10 :
  let s0 = sset(sset(sset(sset(sset(st, 0, 0), 113, 0), 114, 1), 115, 0), 116, 0) in
  let s1 = sset(sset(sset(sset(s0, 117, 0), 119, 0), 120, 0), 122, 0) in
  let r = iterate(tv_byte_step, n, 0, s1) in
  let f = tv_finish_row(s1 + (r & 0), n) in
  let s2 = s1 + (f & 0) in
  let err = sget(s2, 120) in
  err != 0 ? err : (
    let cnt = sget(s2, 115) in
    cnt <= 0 ? 10 : 0
  );

/// gs_ci_catalog: emit tsv result [effect(write, mem)] (st, rc) -> int =.
effect(write, mem) fn emit_tsv_result(st:int, rc:int) -> int =
  let o = sset(st, 0, 0) in
  rc == 0 ? (
    let o = ob_put4(o, 71, 83, 95, 67) in
    let o = ob_put4(o, 73, 95, 84, 83) in
    let o = ob_put4(o, 86, 95, 79, 75) in
    let o = ob_put4(o, 32, 99, 104, 101) in
    let o = ob_put4(o, 99, 107, 115, 61) in
    let o = ob_put_int(o, sget(st, 115)) in
    let o = ob_put(o, 10) in
    ob_flush(o)
  ) : (
    let o = ob_put4(o, 71, 83, 95, 67) in
    let o = ob_put4(o, 73, 95, 84, 83) in
    let o = ob_put4(o, 86, 95, 70, 65) in
    let o = ob_put4(o, 73, 76, 32, 114) in
    let o = ob_put_int(ob_put2(o, 99, 61), rc) in
    let o = ob_put(o, 10) in
    ob_flush(o)
  );

/// gs_ci_catalog: is check tsv (p) -> int =.
fn is_check_tsv(p:int) -> int =
  ub(p, 0) == 99 && ub(p, 1) == 104 && ub(p, 2) == 101 && ub(p, 3) == 99 && ub(p, 4) == 107
  && ub(p, 5) == 45 && ub(p, 6) == 116 && ub(p, 7) == 115 && ub(p, 8) == 118 && ub(p, 9) == 0 ? 1 : 0;

/// gs_ci_catalog: main [effect(openat, read, close, write, mmap, fork, execve, wait4, exit_group, mem)] (argc_dummy) -> int =.
effect(openat, read, close, write, mmap, fork, execve, wait4, exit_group, mem) fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(4194304) in
  st < 0 ? sys_exit(202) :
  let a1 = cli_argv_ptr(1) in
  is_help(a1) == 1 ? sys_exit(gcic_run_help(st)) :
  is_selftest(a1) == 1 ? sys_exit(run_selftest(st)) :
  is_check_tsv(a1) == 1 ? (
    argc < 3 ? sys_exit(201) :
    let n = read_file(st, cli_argv_ptr(2)) in
    n <= 0 ? (let fl = emit_tsv_result(st, 203) in sys_exit(203 + (fl & 0))) :
    let rc = gcic_validate_tsv_buf(st, n) in
    let fl = emit_tsv_result(st, rc) in
    sys_exit(rc + (fl & 0))
  ) :
  is_tsv_affected(a1) == 1 ? (
    argc < 3 ? sys_exit(201) :
    sys_exit(run_tsv_affected(st, argc))
  ) :
  is_list_uses_py(a1) == 1 ? (
    let cat_p = argc >= 3 ? cli_argv_ptr(2) : 0 in
    sys_exit(run_stats_cmd(st, cat_p, 2))
  ) :
  is_stats(a1) == 1 ? (
    let cat_p = argc >= 3 ? cli_argv_ptr(2) : 0 in
    sys_exit(run_stats_cmd(st, cat_p, 0))
  ) :
  is_list_zero_py(a1) == 1 ? (
    let cat_p = argc >= 3 ? cli_argv_ptr(2) : 0 in
    sys_exit(run_stats_cmd(st, cat_p, 1))
  ) :
  is_run_check(a1) == 1 ? (
    argc < 3 ? sys_exit(201) :
    let target = cli_argv_ptr(2) in
    let cat_p = argc >= 4 ? cli_argv_ptr(3) : 0 in
    sys_exit(run_check_cmd(st, target, cat_p))
  ) :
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
    let rc = gcic_validate_buf(st, n, chk_p) in
    let fl = emit_result(st, rc) in
    sys_exit(rc + (fl & 0))
  ) : sys_exit(201);
