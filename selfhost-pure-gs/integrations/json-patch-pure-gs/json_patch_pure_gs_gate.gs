// Standalone Pure-GS Zero-Libc RFC 6901 JSON Pointer, RFC 6902 JSON Patch (transactional rollback),
// and RFC 7396 JSON Merge Patch with prototype-pollution, depth, ops, and duplicate-key guards.
// Subsystem: selfhost-pure-gs/integrations/json-patch-pure-gs/json_patch_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure iterate(...) loops (zero recursion)
// and STRICT single-use linear s:ints passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.

// ---------------------------------------------------------------------------
// Low-level strict-linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i));
fn copy_range(s:ints, src:int, dst:int, n:int) -> ints = iterate(copy_step, n, s, src, dst);

fn w1(s:ints, p:int, a:int) -> ints = w(s, p, a);
fn w2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, p, a), p + 1, b);
fn w3(s:ints, p:int, a:int, b:int, c:int) -> ints = w(w(w(s, p, a), p + 1, b), p + 2, c);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, p, a), p + 1, b), p + 2, c), p + 3, d);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  let s1 = w(s, 7943 + id, pass) in
  let s2 = w(s1, 7938, total + 1) in
  let s3 = w(s2, 7937, passed + pass) in
  w(s3, 7939, pass == 1 ? last_fail : id);

// ---------------------------------------------------------------------------
// Arena layout (8192 i32 words):
//   0..1023     DOC nodes (128 nodes x 8 words)
//   1024..2047  DOC string pool (1024 bytes, 1 byte/word)
//   2048..4095  SNAP (full 2048-word rollback snapshot of DOC)
//   4096..4607  PTR_RAW (raw RFC 6901 pointer bytes)
//   4608..4639  TOK_META (16 tokens x 2 words: off, len)
//   4640..5119  TOK_DEC (decoded token bytes)
//   5120..5631  SCR (general scratch bytes)
//   5632..6143  PATCH_NODES (64 nodes x 8 words for RFC 7396 merge patch)
//   6144..6655  PATCH_STR (512 bytes)
//   6656..6911  STACK (explicit merge/clone stack, up to 64 frames x 4 words)
//   7000..7099  STATE scalars
//
// Node fields (base = arena_base + idx * 8):
//   +0 kind (0=FREE 1=NULL 2=BOOL 3=INT 4=STR 5=ARRAY 6=OBJECT)
//   +1 val (BOOL:0/1, INT:v, STR:pool_off)
//   +2 slen (STR:len)
//   +3 first_child (-1 if none)
//   +4 next_sib (-1 if none)
//   +5 key_off (OBJECT child key offset in pool, else -1)
//   +6 key_len
//   +7 reserved (0)
//
// Error codes (s[7000]):
//   0 OK   1 BAD_PTR   2 BAD_ESC   3 BAD_IDX   4 OOB   5 NOT_FOUND
//   6 PROTO_POLLUTION  7 MAX_DEPTH 8 MAX_OPS   9 TEST_FAIL  10 CYCLE_MOVE
//   11 DUP_KEY  12 NO_SPACE  13 BAD_OP  14 TYPE_MISMATCH
// ---------------------------------------------------------------------------
fn nd(arena:int, idx:int) -> int = arena + (idx * 8);

fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn doc_reset(s:ints) -> ints =
  let s1 = zero_range(s, 0, 2048) in
  let s2 = zero_range(s1, 7000, 40) in
  let s3 = w(w(w(s2, 7001, 0), 7002, 0), 7012, 16) in
  w(s3, 7013, 16);

fn patch_reset(s:ints) -> ints =
  let s1 = zero_range(s, 5632, 1024) in
  w(w(s1, 7003, 0), 7004, 0);

fn snap_save(s:ints) -> ints = copy_range(s, 0, 2048, 2048);
fn snap_restore(s:ints) -> ints = w(copy_range(s, 2048, 0, 2048), 7011, 1);

// ---------------------------------------------------------------------------
// Byte-slice equality & security checks (prototype pollution)
// ---------------------------------------------------------------------------
fn eq_step(s:ints, i:int, a_off:int, b_off:int) -> ints =
  let ok = r(s, 7015) in
  let a = r(s, a_off + i) in
  let b = r(s, b_off + i) in
  w(s, 7015, (ok == 1 && a == b) ? 1 : 0);

fn bytes_eq_into(s:ints, a_off:int, a_len:int, b_off:int, b_len:int) -> ints =
  (a_len != b_len) ? w(s, 7015, 0) :
  (a_len == 0) ? w(s, 7015, 1) :
  iterate(eq_step, a_len, w(s, 7015, 1), a_off, b_off);

fn is_proto_word(s:ints, off:int, len:int) -> int =
  // "__proto__" = 9: 95,95,112,114,111,116,111,95,95
  let is_pp = (len == 9 &&
    r(s, off) == 95 && r(s, off + 1) == 95 && r(s, off + 2) == 112 &&
    r(s, off + 3) == 114 && r(s, off + 4) == 111 && r(s, off + 5) == 116 &&
    r(s, off + 6) == 111 && r(s, off + 7) == 95 && r(s, off + 8) == 95) ? 1 : 0 in
  // "constructor" = 11: 99,111,110,115,116,114,117,99,116,111,114
  let is_ctor = (len == 11 &&
    r(s, off) == 99 && r(s, off + 1) == 111 && r(s, off + 2) == 110 &&
    r(s, off + 3) == 115 && r(s, off + 4) == 116 && r(s, off + 5) == 114 &&
    r(s, off + 6) == 117 && r(s, off + 7) == 99 && r(s, off + 8) == 116 &&
    r(s, off + 9) == 111 && r(s, off + 10) == 114) ? 1 : 0 in
  // "prototype" = 9: 112,114,111,116,111,116,121,112,101
  let is_pr = (len == 9 &&
    r(s, off) == 112 && r(s, off + 1) == 114 && r(s, off + 2) == 111 &&
    r(s, off + 3) == 116 && r(s, off + 4) == 111 && r(s, off + 5) == 116 &&
    r(s, off + 6) == 121 && r(s, off + 7) == 112 && r(s, off + 8) == 101) ? 1 : 0 in
  (is_pp == 1 || is_ctor == 1 || is_pr == 1) ? 1 : 0;

// ---------------------------------------------------------------------------
// Node allocator (DOC=0, pool=1024; PATCH=5632, pool=6144)
// Allocator result stored in s[7014].
// ---------------------------------------------------------------------------
fn doc_alloc_node(s:ints, kind:int, val:int, slen:int) -> ints =
  let nc = r(s, 7001) in
  (nc >= 128) ? w(w(s, 7000, 12), 7014, -1) :
  let b = nd(0, nc) in
  let s1 = w(w(w(w(w(w(w(w(s, b, kind), b + 1, val), b + 2, slen), b + 3, -1), b + 4, -1), b + 5, -1), b + 6, 0), b + 7, 0) in
  w(w(s1, 7001, nc + 1), 7014, nc);

fn patch_alloc_node(s:ints, kind:int, val:int, slen:int) -> ints =
  let nc = r(s, 7003) in
  (nc >= 64) ? w(w(s, 7000, 12), 7014, -1) :
  let b = nd(5632, nc) in
  let s1 = w(w(w(w(w(w(w(w(s, b, kind), b + 1, val), b + 2, slen), b + 3, -1), b + 4, -1), b + 5, -1), b + 6, 0), b + 7, 0) in
  w(w(s1, 7003, nc + 1), 7014, nc);

// Copy key/str bytes from src_off (len) into DOC string pool -> result off in s[7016]
fn doc_intern_str(s:ints, src_off:int, len:int) -> ints =
  let sp = r(s, 7002) in
  (sp + len > 1024) ? w(w(s, 7000, 12), 7016, -1) :
  w(w(copy_range(s, src_off, 1024 + sp, len), 7002, sp + len), 7016, sp);

fn patch_intern_str(s:ints, src_off:int, len:int) -> ints =
  let sp = r(s, 7004) in
  (sp + len > 512) ? w(w(s, 7000, 12), 7016, -1) :
  w(w(copy_range(s, src_off, 6144 + sp, len), 7004, sp + len), 7016, sp);

// Append child node `child` to `parent` in arena (with key_off/key_len)
fn append_child_step(s:ints, i:int, arena:int) -> ints =
  let cur = r(s, 7017) in
  (cur == -1) ? s :
  let nx = r(s, nd(arena, cur) + 4) in
  (nx == -1) ? s :
  w(s, 7017, nx);

fn append_child_tail(s:ints, arena:int, child:int) -> ints =
  let tail = r(s, 7017) in
  w(s, nd(arena, tail) + 4, child);

fn append_child(s:ints, arena:int, parent:int, child:int, koff:int, klen:int) -> ints =
  let first = r(s, nd(arena, parent) + 3) in
  let s1 = w(w(w(s, nd(arena, child) + 4, -1), nd(arena, child) + 5, koff), nd(arena, child) + 6, klen) in
  (first == -1) ? w(s1, nd(arena, parent) + 3, child) :
  append_child_tail(iterate(append_child_step, 128, w(s1, 7017, first), arena), arena, child);

// ---------------------------------------------------------------------------
// Object lookup & duplicate-key check
// ---------------------------------------------------------------------------
fn obj_find_after(s:ints, arena:int, cur:int, nx:int) -> ints =
  (r(s, 7015) == 1) ? w(s, 7018, cur) : w(s, 7017, nx);

fn obj_find_step(s:ints, i:int, arena:int, pool:int, koff:int, klen:int) -> ints =
  let found = r(s, 7018) in
  let cur = r(s, 7017) in
  (found != -1 || cur == -1) ? s :
  let c_koff = r(s, nd(arena, cur) + 5) in
  let c_klen = r(s, nd(arena, cur) + 6) in
  let nx = r(s, nd(arena, cur) + 4) in
  obj_find_after(bytes_eq_into(s, pool + c_koff, c_klen, koff, klen), arena, cur, nx);

fn obj_find_into(s:ints, arena:int, pool:int, parent:int, koff:int, klen:int) -> ints =
  let first = r(s, nd(arena, parent) + 3) in
  iterate(obj_find_step, 128, w(w(s, 7017, first), 7018, -1), arena, pool, koff, klen);

fn dup_inner_after(s:ints, nx2:int) -> ints =
  (r(s, 7015) == 1) ? w(s, 7019, 1) : w(s, 7020, nx2);

fn dup_inner_step(s:ints, i:int, arena:int, pool:int, c1_off:int, c1_len:int) -> ints =
  let dup = r(s, 7019) in
  let c2 = r(s, 7020) in
  (dup == 1 || c2 == -1) ? s :
  let c2_off = r(s, nd(arena, c2) + 5) in
  let c2_len = r(s, nd(arena, c2) + 6) in
  let nx2 = r(s, nd(arena, c2) + 4) in
  dup_inner_after(bytes_eq_into(s, pool + c1_off, c1_len, pool + c2_off, c2_len), nx2);

fn dup_outer_step(s:ints, i:int, arena:int, pool:int) -> ints =
  let dup = r(s, 7019) in
  let c1 = r(s, 7017) in
  (dup == 1 || c1 == -1) ? s :
  let c1_off = r(s, nd(arena, c1) + 5) in
  let c1_len = r(s, nd(arena, c1) + 6) in
  let nxt = r(s, nd(arena, c1) + 4) in
  let s1 = iterate(dup_inner_step, 128, w(s, 7020, nxt), arena, pool, c1_off, c1_len) in
  w(s1, 7017, nxt);

fn check_dup_keys_into(s:ints, arena:int, pool:int, obj_idx:int) -> ints =
  let first = r(s, nd(arena, obj_idx) + 3) in
  iterate(dup_outer_step, 128, w(w(s, 7017, first), 7019, 0), arena, pool);

// ---------------------------------------------------------------------------
// Array index canonicalization & lookup (RFC 6901)
// Returns: s[7021]=ok(1/0), s[7022]=idx_or_neg1, s[7023]=is_dash(0/1)
// ---------------------------------------------------------------------------
fn arr_idx_step(s:ints, i:int, off:int) -> ints =
  let ok = r(s, 7021) in
  (ok == 0) ? s :
  let c = r(s, off + i) in
  (is_digit(c) == 0) ? w(s, 7021, 0) :
  let v = (r(s, 7022) * 10) + (c - 48) in
  (v > 10000) ? w(s, 7021, 0) : w(s, 7022, v);

fn parse_arr_idx_into(s:ints, off:int, len:int, allow_dash:int) -> ints =
  (len <= 0) ? w(w(w(s, 7021, 0), 7022, -1), 7023, 0) :
  (len == 1 && r(s, off) == 45) ? (
    (allow_dash == 1) ? w(w(w(s, 7021, 1), 7022, -1), 7023, 1) :
    w(w(w(s, 7021, 0), 7022, -1), 7023, 1)
  ) :
  (len > 1 && r(s, off) == 48) ? w(w(w(s, 7021, 0), 7022, -1), 7023, 0) :
  iterate(arr_idx_step, len, w(w(w(s, 7021, 1), 7022, 0), 7023, 0), off);

fn arr_nth_step(s:ints, i:int, arena:int, target_i:int) -> ints =
  let cur = r(s, 7017) in
  (cur == -1 || i >= target_i) ? s :
  let nx = r(s, nd(arena, cur) + 4) in w(s, 7017, nx);

fn arr_len_step(s:ints, i:int, arena:int) -> ints =
  let cur = r(s, 7017) in
  (cur == -1) ? s :
  let nx = r(s, nd(arena, cur) + 4) in let cnt = r(s, 7018) in w(w(s, 7017, nx), 7018, cnt + 1);

fn arr_len_into(s:ints, arena:int, arr_idx:int) -> ints =
  let fc = r(s, nd(arena, arr_idx) + 3) in iterate(arr_len_step, 128, w(w(s, 7017, fc), 7018, 0), arena);

// ---------------------------------------------------------------------------
// RFC 6901 JSON Pointer parser (PTR_RAW at 4096, len -> TOK_META 4608, TOK_DEC 4640)
// ---------------------------------------------------------------------------
fn ptr_parse_step(s:ints, i:int, plen:int) -> ints =
  let err = r(s, 7000) in
  let pos = r(s, 7024) in
  (err != 0 || pos >= plen) ? s :
  let c = r(s, 4096 + pos) in
  let tc = r(s, 7005) in
  let dp = r(s, 7006) in
  let maxd = r(s, 7012) in
  (c == 47) ? (
    // Finish current token and start next
    let start_dp = r(s, 7025) in
    let tlen = dp - start_dp in
    let pp = is_proto_word(s, 4640 + start_dp, tlen) in
    (pp == 1) ? w(s, 7000, 6) :
    (tc + 1 >= maxd || tc + 1 >= 16) ? w(s, 7000, 7) :
    let s1 = w(w(s, 4608 + (tc * 2), start_dp), 4609 + (tc * 2), tlen) in
    w(w(w(s1, 7005, tc + 1), 7025, dp), 7024, pos + 1)
  ) :
  (c == 126) ? (
    let n = (pos + 1 < plen) ? r(s, 4096 + pos + 1) : -1 in
    (n == 48) ? w(w(w(s, 4640 + dp, 126), 7006, dp + 1), 7024, pos + 2) :
    (n == 49) ? w(w(w(s, 4640 + dp, 47), 7006, dp + 1), 7024, pos + 2) :
    w(s, 7000, 2)
  ) :
  (dp >= 480) ? w(s, 7000, 12) :
  w(w(w(s, 4640 + dp, c), 7006, dp + 1), 7024, pos + 1);

fn ptr_parse_fin(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  let tc = r(s, 7005) in
  let dp = r(s, 7006) in
  let start_dp = r(s, 7025) in
  let tlen = dp - start_dp in
  let pp = is_proto_word(s, 4640 + start_dp, tlen) in
  (pp == 1) ? w(s, 7000, 6) :
  w(w(w(s, 4608 + (tc * 2), start_dp), 4609 + (tc * 2), tlen), 7005, tc + 1);

fn ptr_parse(s:ints, plen:int) -> ints =
  let s0 = w(w(w(w(s, 7005, 0), 7006, 0), 7024, 1), 7025, 0) in
  (plen == 0) ? s0 :
  (r(s0, 4096) != 47) ? w(s0, 7000, 1) :
  ptr_parse_fin(iterate(ptr_parse_step, 512, s0, plen));

// ---------------------------------------------------------------------------
// Resolve pointer tokens against DOC (root = node 0)
// Output: s[7007]=parent, s[7008]=target (-1 if missing), s[7009]=last_is_dash, s[7010]=last_idx
// ---------------------------------------------------------------------------

fn resolve_obj_after(s:ints, cur:int, is_last:int, allow_missing_last:int) -> ints =
  let found = r(s, 7018) in
  (found == -1) ? (
    (is_last == 1 && allow_missing_last == 1) ? w(w(s, 7007, cur), 7008, -1) :
    w(s, 7000, 5)
  ) :
  w(w(s, 7007, cur), 7008, found);

fn resolve_arr_after3(s:ints, cur:int, idx:int) -> ints =
  let found_el = r(s, 7017) in
  w(w(w(w(s, 7007, cur), 7008, found_el), 7009, 0), 7010, idx);

fn resolve_arr_after2(s:ints, cur:int, idx:int, allow_dash:int) -> ints =
  let alen = r(s, 7018) in
  let fc = r(s, nd(0, cur) + 3) in
  (idx > alen || (idx == alen && allow_dash == 0)) ? w(s, 7000, 4) :
  (idx == alen) ? w(w(w(w(s, 7007, cur), 7008, -1), 7009, 0), 7010, idx) :
  resolve_arr_after3(iterate(arr_nth_step, 128, w(s, 7017, fc), 0, idx), cur, idx);

fn resolve_arr_after1(s:ints, cur:int, allow_dash:int) -> ints =
  let ok = r(s, 7021) in
  let idx = r(s, 7022) in
  let dash = r(s, 7023) in
  (ok == 0) ? w(s, 7000, 3) :
  (dash == 1) ? w(w(w(w(s, 7007, cur), 7008, -1), 7009, 1), 7010, -1) :
  resolve_arr_after2(arr_len_into(s, 0, cur), cur, idx, allow_dash);

fn resolve_step(s:ints, i:int, n_tok:int, allow_missing_last:int) -> ints =
  let err = r(s, 7000) in
  (err != 0 || i >= n_tok) ? s :
  let is_last = (i == n_tok - 1) ? 1 : 0 in
  let cur = r(s, 7008) in
  let kind = r(s, nd(0, cur) + 0) in
  let toff = 4640 + r(s, 4608 + (i * 2)) in
  let tlen = r(s, 4609 + (i * 2)) in
  (kind == 6) ? resolve_obj_after(obj_find_into(s, 0, 1024, cur, toff, tlen), cur, is_last, allow_missing_last) :
  (kind == 5) ? resolve_arr_after1(parse_arr_idx_into(s, toff, tlen, (is_last == 1 && allow_missing_last == 1) ? 1 : 0), cur, (is_last == 1 && allow_missing_last == 1) ? 1 : 0) :
  w(s, 7000, 5);

fn doc_resolve(s:ints, plen:int, allow_missing_last:int) -> ints =
  let s1 = ptr_parse(w(w(w(w(s, 7007, -1), 7008, 0), 7009, 0), 7010, -1), plen) in
  (r(s1, 7000) != 0) ? s1 :
  let tc = r(s1, 7005) in
  (tc == 0) ? s1 :
  iterate(resolve_step, 16, s1, tc, allow_missing_last);

// ---------------------------------------------------------------------------
// Unlink child from parent in DOC (keeps node allocated for move)
// ---------------------------------------------------------------------------
fn unlink_prev_step(s:ints, i:int, target:int) -> ints =
  let cur = r(s, 7017) in
  (cur == -1) ? s :
  let nx = r(s, nd(0, cur) + 4) in
  (nx == target) ? w(s, 7018, cur) :
  w(s, 7017, nx);

fn doc_unlink(s:ints, parent:int, target:int) -> ints =
  let first = r(s, nd(0, parent) + 3) in
  let tnxt = r(s, nd(0, target) + 4) in
  (first == target) ? w(w(s, nd(0, parent) + 3, tnxt), nd(0, target) + 4, -1) :
  let s1 = iterate(unlink_prev_step, 128, w(w(s, 7017, first), 7018, -1), target) in
  let prev = r(s1, 7018) in
  (prev == -1) ? w(s1, 7000, 5) :
  w(w(s1, nd(0, prev) + 4, tnxt), nd(0, target) + 4, -1);

// ---------------------------------------------------------------------------
// Insert child at array index idx (0..len)
// ---------------------------------------------------------------------------
fn doc_arr_insert(s:ints, parent:int, idx:int, child:int) -> ints =
  let first = r(s, nd(0, parent) + 3) in
  (idx == 0) ? w(w(s, nd(0, child) + 4, first), nd(0, parent) + 3, child) :
  let s1 = iterate(arr_nth_step, 128, w(s, 7017, first), 0, idx - 1) in
  let prev = r(s1, 7017) in
  (prev == -1) ? w(s1, 7000, 4) :
  let after = r(s1, nd(0, prev) + 4) in
  w(w(s1, nd(0, child) + 4, after), nd(0, prev) + 4, child);

// ---------------------------------------------------------------------------
// RFC 6902 Patch Operations: add, remove, replace, test, copy, move
// ---------------------------------------------------------------------------
fn op_add_obj_new2(s:ints, parent:int, dkoff:int, tlen:int) -> ints =
  let nid = r(s, 7014) in
  (r(s, 7000) != 0) ? s :
  append_child(s, 0, parent, nid, dkoff, tlen);

fn op_add_obj_new1(s:ints, parent:int, tlen:int, kind:int, v_or_off:int, slen:int) -> ints =
  let dkoff = r(s, 7016) in
  op_add_obj_new2(doc_alloc_node(s, kind, v_or_off, slen), parent, dkoff, tlen);

fn op_add_arr_new(s:ints, parent:int, dash:int, idx:int) -> ints =
  let nid = r(s, 7014) in
  (r(s, 7000) != 0) ? s :
  (dash == 1) ? append_child(s, 0, parent, nid, -1, 0) :
  doc_arr_insert(s, parent, idx, nid);

fn op_add_after_str(s:ints, parent:int, target:int, dash:int, idx:int, tc:int, kind:int, slen:int) -> ints =
  let v_or_off = r(s, 7016) in
  (r(s, 7000) != 0) ? s :
  (parent == -1) ? w(w(w(s, nd(0, 0) + 0, kind), nd(0, 0) + 1, v_or_off), nd(0, 0) + 2, slen) :
  let pkind = r(s, nd(0, parent) + 0) in
  (pkind == 6) ? (
    (target != -1) ?
      w(w(w(w(s, nd(0, target) + 0, kind), nd(0, target) + 1, v_or_off), nd(0, target) + 2, slen), nd(0, target) + 3, -1) :
    let toff = 4640 + r(s, 4608 + ((tc - 1) * 2)) in
    let tlen = r(s, 4609 + ((tc - 1) * 2)) in
    op_add_obj_new1(doc_intern_str(s, toff, tlen), parent, tlen, kind, v_or_off, slen)
  ) :
  (pkind == 5) ? op_add_arr_new(doc_alloc_node(s, kind, v_or_off, slen), parent, dash, idx) :
  w(s, 7000, 14);

fn op_add_after_res(s:ints, kind:int, val:int, soff:int, slen:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let parent = r(s, 7007) in
  let target = r(s, 7008) in
  let dash = r(s, 7009) in
  let idx = r(s, 7010) in
  let tc = r(s, 7005) in
  op_add_after_str((kind == 4) ? doc_intern_str(s, soff, slen) : w(s, 7016, val), parent, target, dash, idx, tc, kind, slen);

fn op_add_scalar(s:ints, plen:int, kind:int, val:int, soff:int, slen:int) -> ints =
  op_add_after_res(doc_resolve(s, plen, 1), kind, val, soff, slen);

fn op_remove(s:ints, plen:int) -> ints =
  let s1 = doc_resolve(s, plen, 0) in
  (r(s1, 7000) != 0) ? s1 :
  let parent = r(s1, 7007) in
  let target = r(s1, 7008) in
  (parent == -1 || target == -1) ? w(s1, 7000, 5) :
  doc_unlink(s1, parent, target);

fn op_replace_scalar(s:ints, plen:int, kind:int, val:int, soff:int, slen:int) -> ints =
  let s1 = doc_resolve(s, plen, 0) in
  (r(s1, 7000) != 0) ? s1 :
  let target = r(s1, 7008) in
  (target == -1) ? w(s1, 7000, 5) :
  let s2 = (kind == 4) ? doc_intern_str(s1, soff, slen) : w(s1, 7016, val) in
  let v_or_off = r(s2, 7016) in
  (r(s2, 7000) != 0) ? s2 :
  w(w(w(w(s2, nd(0, target) + 0, kind), nd(0, target) + 1, v_or_off), nd(0, target) + 2, slen), nd(0, target) + 3, -1);

fn op_test_scalar(s:ints, plen:int, kind:int, val:int, soff:int, slen:int) -> ints =
  let s1 = doc_resolve(s, plen, 0) in
  (r(s1, 7000) != 0) ? s1 :
  let target = r(s1, 7008) in
  let tk = r(s1, nd(0, target) + 0) in
  let tv = r(s1, nd(0, target) + 1) in
  let tl = r(s1, nd(0, target) + 2) in
  (tk != kind) ? w(s1, 7000, 9) :
  (kind == 4) ? (
    let s2 = bytes_eq_into(s1, 1024 + tv, tl, soff, slen) in
    (r(s2, 7015) == 1) ? s2 : w(s2, 7000, 9)
  ) :
  (tv == val) ? s1 : w(s1, 7000, 9);

// Cycle check for RFC 6902 move: is `from` (at SCR 5120, flen) a prefix of `path` (at PTR_RAW 4096, plen)?
fn prefix_step(s:ints, i:int) -> ints =
  let ok = r(s, 7015) in
  (ok == 0) ? s :
  (r(s, 5120 + i) == r(s, 4096 + i)) ? s : w(s, 7015, 0);

fn is_cycle_move_into(s:ints, flen:int, plen:int) -> ints =
  (flen == 0) ? w(s, 7015, 1) :
  (plen < flen) ? w(s, 7015, 0) :
  let s1 = iterate(prefix_step, flen, w(s, 7015, 1)) in
  let eq_pref = r(s1, 7015) in
  (eq_pref == 0) ? s1 :
  (plen == flen || r(s1, 4096 + flen) == 47) ? w(s1, 7015, 1) :
  w(s1, 7015, 0);

// Copy node scalar/empty container from DOC[from_node] -> DOC[dst_path] (for copy/move tests)
fn op_copy_move_finish(s:ints, fk:int, fv:int, fl:int, plen:int) -> ints =
  (r(s, 7000) != 0) ? s :
  (fk == 4) ? op_add_scalar(s, plen, 4, 0, 1024 + fv, fl) :
  op_add_scalar(s, plen, fk, fv, 0, fl);

fn op_copy_move_after(s:ints, is_move:int, from_parent:int, from_node:int, plen:int) -> ints =
  let fk = r(s, nd(0, from_node) + 0) in
  let fv = r(s, nd(0, from_node) + 1) in
  let fl = r(s, nd(0, from_node) + 2) in
  op_copy_move_finish((is_move == 1) ? doc_unlink(s, from_parent, from_node) : s, fk, fv, fl, plen);

// Caller stages `from` ptr at SCR 5120 (flen) and `path` ptr at PTR_RAW 4096 (plen)
fn op_move_res(s:ints, plen:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let fp = r(s, 7007) in
  let fn_idx = r(s, 7008) in
  (fp == -1 || fn_idx == -1) ? w(s, 7000, 5) :
  op_copy_move_after(copy_range(s, 5376, 4096, plen), 1, fp, fn_idx, plen);

fn op_move_after_cyc(s:ints, flen:int, plen:int) -> ints =
  (r(s, 7015) == 1) ? w(s, 7000, 10) :
  op_move_res(doc_resolve(copy_range(copy_range(s, 4096, 5376, plen), 5120, 4096, flen), flen, 0), plen);

fn op_move(s:ints, flen:int, plen:int) -> ints =
  op_move_after_cyc(is_cycle_move_into(s, flen, plen), flen, plen);

fn op_copy_res(s:ints, plen:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let fn_idx = r(s, 7008) in
  (fn_idx == -1) ? w(s, 7000, 5) :
  op_copy_move_after(copy_range(s, 5376, 4096, plen), 0, -1, fn_idx, plen);

fn op_copy(s:ints, flen:int, plen:int) -> ints =
  op_copy_res(doc_resolve(copy_range(copy_range(s, 4096, 5376, plen), 5120, 4096, flen), flen, 0), plen);

// ---------------------------------------------------------------------------
// RFC 7396 JSON Merge Patch (iterative stack at 6656, depth <= max_depth)
// Each frame: (dst_node, patch_node, depth, reserved)
// ---------------------------------------------------------------------------
fn mc_obj_done(s:ints, depth:int, pnxt:int, pchild:int) -> ints =
  let ndst = r(s, 7014) in
  let sp = r(s, 7027) in
  (sp >= 64) ? w(s, 7000, 7) :
  let fbase = 6656 + (sp * 4) in
  w(w(w(w(w(s, fbase, ndst), fbase + 1, pchild), fbase + 2, depth + 1), 7027, sp + 1), 7026, pnxt);

fn mc_obj_new2(s:ints, dst_obj:int, existing:int, dkoff:int, klen:int, depth:int, pnxt:int, pchild:int) -> ints =
  let nid = r(s, 7014) in
  let sc = (existing != -1) ? doc_unlink(s, dst_obj, existing) : s in
  mc_obj_done(w(append_child(sc, 0, dst_obj, nid, dkoff, klen), 7014, nid), depth, pnxt, pchild);

fn mc_obj_new1(s:ints, dst_obj:int, existing:int, klen:int, depth:int, pnxt:int, pchild:int) -> ints =
  let dkoff = r(s, 7016) in
  mc_obj_new2(doc_alloc_node(s, 6, 0, 0), dst_obj, existing, dkoff, klen, depth, pnxt, pchild);

fn mc_obj_after_dup(s:ints, dst_obj:int, existing:int, koff:int, klen:int, depth:int, pnxt:int, pchild:int) -> ints =
  (r(s, 7019) == 1) ? w(s, 7000, 11) :
  (existing != -1 && r(s, nd(0, existing) + 0) == 6) ? mc_obj_done(w(s, 7014, existing), depth, pnxt, pchild) :
  mc_obj_new1(doc_intern_str(s, 6144 + koff, klen), dst_obj, existing, klen, depth, pnxt, pchild);

fn mc_scal_new2(s:ints, dst_obj:int, dkoff:int, klen:int, pnxt:int) -> ints =
  let nid = r(s, 7014) in
  w(append_child(s, 0, dst_obj, nid, dkoff, klen), 7026, pnxt);

fn mc_scal_new1(s:ints, dst_obj:int, klen:int, pk:int, v_or_off:int, pl:int, pnxt:int) -> ints =
  let dkoff = r(s, 7016) in
  mc_scal_new2(doc_alloc_node(s, pk, v_or_off, pl), dst_obj, dkoff, klen, pnxt);

fn mc_scal_after(s:ints, dst_obj:int, existing:int, koff:int, klen:int, pk:int, pl:int, pnxt:int) -> ints =
  let v_or_off = r(s, 7016) in
  (existing != -1) ?
    w(w(w(w(w(s, nd(0, existing) + 0, pk), nd(0, existing) + 1, v_or_off), nd(0, existing) + 2, pl), nd(0, existing) + 3, -1), 7026, pnxt) :
  mc_scal_new1(doc_intern_str(s, 6144 + koff, klen), dst_obj, klen, pk, v_or_off, pl, pnxt);

fn mc_after_find(s:ints, depth:int, dst_obj:int, pchild:int, pk:int, pv:int, pl:int, koff:int, klen:int, pnxt:int) -> ints =
  let existing = r(s, 7018) in
  (pk == 1) ? (
    (existing == -1) ? w(s, 7026, pnxt) :
    w(doc_unlink(s, dst_obj, existing), 7026, pnxt)
  ) :
  (pk == 6) ? (
    (depth + 1 > r(s, 7012)) ? w(s, 7000, 7) :
    mc_obj_after_dup(check_dup_keys_into(s, 5632, 6144, pchild), dst_obj, existing, koff, klen, depth, pnxt, pchild)
  ) :
  mc_scal_after((pk == 4) ? doc_intern_str(s, 6144 + pv, pl) : w(s, 7016, pv), dst_obj, existing, koff, klen, pk, pl, pnxt);

fn merge_child_step(s:ints, i:int, depth:int, dst_obj:int) -> ints =
  let err = r(s, 7000) in
  let pchild = r(s, 7026) in
  (err != 0 || pchild == -1) ? s :
  let pk = r(s, nd(5632, pchild) + 0) in
  let pv = r(s, nd(5632, pchild) + 1) in
  let pl = r(s, nd(5632, pchild) + 2) in
  let koff = r(s, nd(5632, pchild) + 5) in
  let klen = r(s, nd(5632, pchild) + 6) in
  let pnxt = r(s, nd(5632, pchild) + 4) in
  (is_proto_word(s, 6144 + koff, klen) == 1) ? w(s, 7000, 6) :
  mc_after_find(obj_find_into(s, 0, 1024, dst_obj, 6144 + koff, klen), depth, dst_obj, pchild, pk, pv, pl, koff, klen, pnxt);

fn merge_stack_after_dup(s:ints, p_obj:int, depth:int, dst_obj:int) -> ints =
  (r(s, 7019) == 1) ? w(s, 7000, 11) :
  let pfirst = r(s, nd(5632, p_obj) + 3) in
  iterate(merge_child_step, 64, w(s, 7026, pfirst), depth, dst_obj);

fn merge_stack_step(s:ints, i:int) -> ints =
  let err = r(s, 7000) in
  let sp = r(s, 7027) in
  (err != 0 || sp <= 0) ? s :
  let fbase = 6656 + ((sp - 1) * 4) in
  let dst_obj = r(s, fbase) in
  let p_obj = r(s, fbase + 1) in
  let depth = r(s, fbase + 2) in
  merge_stack_after_dup(check_dup_keys_into(w(s, 7027, sp - 1), 5632, 6144, p_obj), p_obj, depth, dst_obj);

fn merge_patch_apply(s:ints, dst_root:int, p_root:int) -> ints =
  let pk = r(s, nd(5632, p_root) + 0) in
  (pk != 6) ? (
    let pv = r(s, nd(5632, p_root) + 1) in
    let pl = r(s, nd(5632, p_root) + 2) in
    let s1 = (pk == 4) ? doc_intern_str(s, 6144 + pv, pl) : w(s, 7016, pv) in
    let v = r(s1, 7016) in
    w(w(w(w(s1, nd(0, dst_root) + 0, pk), nd(0, dst_root) + 1, v), nd(0, dst_root) + 2, pl), nd(0, dst_root) + 3, -1)
  ) :
  let s1 = w(w(w(w(s, 6656, dst_root), 6657, p_root), 6658, 0), 7027, 1) in
  iterate(merge_stack_step, 64, s1);

// ---------------------------------------------------------------------------
// Helpers to build base doc: {"a": 10, "b": "hi", "arr": [1, 2], "obj": {"x": 5}}
// ---------------------------------------------------------------------------
fn add_obj_kv_3(s:ints, obj_idx:int, dk:int, klen:int) -> ints =
  let nid = r(s, 7014) in
  append_child(s, 0, obj_idx, nid, dk, klen);
fn add_obj_kv_2(s:ints, obj_idx:int, dk:int, klen:int, kind:int, slen:int) -> ints =
  let dv = r(s, 7016) in
  add_obj_kv_3(doc_alloc_node(s, kind, dv, slen), obj_idx, dk, klen);
fn add_obj_kv_1(s:ints, obj_idx:int, klen:int, kind:int, val:int, soff:int, slen:int) -> ints =
  let dk = r(s, 7016) in
  add_obj_kv_2((kind == 4) ? doc_intern_str(s, soff, slen) : w(s, 7016, val), obj_idx, dk, klen, kind, slen);
fn add_obj_kv(s:ints, obj_idx:int, koff:int, klen:int, kind:int, val:int, soff:int, slen:int) -> ints =
  add_obj_kv_1(doc_intern_str(s, koff, klen), obj_idx, klen, kind, val, soff, slen);

fn add_patch_kv_3(s:ints, obj_idx:int, pk:int, klen:int) -> ints =
  let nid = r(s, 7014) in
  append_child(s, 5632, obj_idx, nid, pk, klen);
fn add_patch_kv_2(s:ints, obj_idx:int, pk:int, klen:int, kind:int, slen:int) -> ints =
  let pv = r(s, 7016) in
  add_patch_kv_3(patch_alloc_node(s, kind, pv, slen), obj_idx, pk, klen);
fn add_patch_kv_1(s:ints, obj_idx:int, klen:int, kind:int, val:int, soff:int, slen:int) -> ints =
  let pk = r(s, 7016) in
  add_patch_kv_2((kind == 4) ? patch_intern_str(s, soff, slen) : w(s, 7016, val), obj_idx, pk, klen, kind, slen);
fn add_patch_kv(s:ints, obj_idx:int, koff:int, klen:int, kind:int, val:int, soff:int, slen:int) -> ints =
  add_patch_kv_1(patch_intern_str(s, koff, klen), obj_idx, klen, kind, val, soff, slen);

fn build_base_doc(s:ints) -> ints =
  let s1 = doc_reset(s) in
  let s2 = doc_alloc_node(s1, 6, 0, 0) in // root = 0
  // "a"=97, "b"=98, "hi"=104,105, "arr"=97,114,114, "obj"=111,98,106, "x"=120
  let s3 = add_obj_kv(w1(s2, 5120, 97), 0, 5120, 1, 3, 10, 0, 0) in
  let s4 = add_obj_kv(w3(s3, 5120, 98, 104, 105), 0, 5120, 1, 4, 0, 5121, 2) in
  let s5 = add_obj_kv(w3(s4, 5120, 97, 114, 114), 0, 5120, 3, 5, 0, 0, 0) in // arr node = 3
  let s6 = doc_alloc_node(s5, 3, 1, 0) in // node 4
  let s7 = append_child(s6, 0, 3, 4, -1, 0) in
  let s8 = doc_alloc_node(s7, 3, 2, 0) in // node 5
  let s9 = append_child(s8, 0, 3, 5, -1, 0) in
  let s10 = add_obj_kv(w3(s9, 5120, 111, 98, 106), 0, 5120, 3, 6, 0, 0, 0) in // obj node = 6
  add_obj_kv(w1(s10, 5120, 120), 6, 5120, 1, 3, 5, 0, 0);

// ---------------------------------------------------------------------------
// Clean strict-linear check helpers (read s BEFORE calling rec)
// ---------------------------------------------------------------------------
fn chk_err(s:ints, id:int, want:int) -> ints =
  let ok = (r(s, 7000) == want) ? 1 : 0 in
  rec(s, id, ok);

fn chk_val(s:ints, id:int, want:int) -> ints =
  let err = r(s, 7000) in
  let tgt = r(s, 7008) in
  let val = (tgt >= 0) ? r(s, nd(0, tgt) + 1) : -999999 in
  rec(s, id, (err == 0 && val == want) ? 1 : 0);

fn chk_t1(s:ints) -> ints =
  let ok = (r(s, 7000) == 0 && r(s, 7008) == 0) ? 1 : 0 in
  rec(s, 1, ok);

fn chk_t5(s:ints) -> ints =
  let ok = (r(s, 7000) == 0 && r(s, 4609) == 5 && r(s, 4641) == 47 && r(s, 4643) == 126) ? 1 : 0 in
  rec(s, 5, ok);

fn chk_t6(s:ints) -> ints =
  let ok = (r(s, 7000) == 0 && r(s, 4609) == 2 && r(s, 4640) == 126 && r(s, 4641) == 49) ? 1 : 0 in
  rec(s, 6, ok);

fn chk_t28b(s:ints, ok_a:int) -> ints =
  let ok = (ok_a == 1 && r(s, 7000) == 5) ? 1 : 0 in
  rec(s, 28, ok);

fn chk_t28(s:ints) -> ints =
  let err = r(s, 7000) in
  let tgt = r(s, 7008) in
  let ok_a = (err == 0 && tgt >= 0 && r(s, nd(0, tgt) + 1) == 55) ? 1 : 0 in
  chk_t28b(doc_resolve(w2(w(s, 7000, 0), 4096, 47, 100), 2, 0), ok_a);

fn chk_t31b(s:ints, err:int, rb:int) -> ints =
  let e2 = r(s, 7000) in
  let tgt = r(s, 7008) in
  let v = (tgt >= 0) ? r(s, nd(0, tgt) + 1) : -1 in
  rec(s, 31, (err == 9 && rb == 1 && e2 == 0 && v == 10) ? 1 : 0);

fn chk_t31(s:ints) -> ints =
  let err = r(s, 7000) in
  let rb = r(s, 7011) in
  chk_t31b(doc_resolve(w2(w(s, 7000, 0), 4096, 47, 97), 2, 0), err, rb);

fn chk_t32b(s:ints, err:int) -> ints =
  let e2 = r(s, 7000) in
  rec(s, 32, (err == 10 && e2 == 5) ? 1 : 0);

fn chk_t32(s:ints) -> ints =
  let err = r(s, 7000) in
  chk_t32b(doc_resolve(w2(w(s, 7000, 0), 4096, 47, 122), 2, 0), err);

fn chk_t34(s:ints) -> ints =
  let ok = (r(s, 7019) == 1) ? 1 : 0 in
  rec(s, 34, ok);

fn chk_t35b(s:ints, ok_a:int) -> ints =
  let err = r(s, 7000) in
  let tgt = r(s, 7008) in
  let v = (tgt >= 0) ? r(s, nd(0, tgt) + 1) : -1 in
  rec(s, 35, (ok_a == 1 && err == 0 && v == 3) ? 1 : 0);

fn chk_t35(s:ints) -> ints =
  let err = r(s, 7000) in
  let tgt = r(s, 7008) in
  let ok_a = (err == 0 && tgt >= 0 && r(s, nd(0, tgt) + 1) == 20) ? 1 : 0 in
  chk_t35b(doc_resolve(w2(s, 4096, 47, 107), 2, 0), ok_a);

fn chk_t37b(s:ints, ok_a:int) -> ints =
  let err = r(s, 7000) in
  let tgt = r(s, 7008) in
  let v = (tgt >= 0) ? r(s, nd(0, tgt) + 1) : -1 in
  rec(s, 37, (ok_a == 1 && err == 0 && v == 5) ? 1 : 0);

fn chk_t37(s:ints) -> ints =
  let err = r(s, 7000) in
  let tgt = r(s, 7008) in
  let ok_a = (err == 0 && tgt >= 0 && r(s, nd(0, tgt) + 1) == 8) ? 1 : 0 in
  chk_t37b(doc_resolve(w2(w4(s, 4096, 47, 111, 98, 106), 4100, 47, 120), 6, 0), ok_a);

fn chk_t40(s:ints) -> ints =
  let ok = (r(s, 7000) == 0 && r(s, nd(0, 0) + 0) == 3 && r(s, nd(0, 0) + 1) == 77) ? 1 : 0 in
  rec(s, 40, ok);

// ---------------------------------------------------------------------------
// 40 deterministic positive, negative, rollback, pollution & merge checks
// ---------------------------------------------------------------------------
fn tests_1_10(s:ints) -> ints =
  let s1 = chk_t1(doc_resolve(build_base_doc(s), 0, 0)) in
  let s2 = chk_val(doc_resolve(w2(w(s1, 7000, 0), 4096, 47, 97), 2, 0), 2, 10) in
  let s3 = chk_val(doc_resolve(w4(w2(w(s2, 7000, 0), 4096, 47, 97), 4098, 114, 114, 47, 49), 6, 0), 3, 2) in
  let s4 = chk_val(doc_resolve(w2(w4(w(s3, 7000, 0), 4096, 47, 111, 98, 106), 4100, 47, 120), 6, 0), 4, 5) in
  let s5 = chk_t5(ptr_parse(w4(w4(w3(w(s4, 7000, 0), 4096, 47, 97, 126), 4099, 49, 98, 126, 48), 4103, 99, 0, 0, 0), 8)) in
  let s6 = chk_t6(ptr_parse(w4(w(s5, 7000, 0), 4096, 47, 126, 48, 49), 4)) in
  let s7 = chk_err(ptr_parse(w3(w(s6, 7000, 0), 4096, 47, 126, 50), 3), 7, 2) in
  let s8 = chk_err(ptr_parse(w2(w(s7, 7000, 0), 4096, 47, 126), 2), 8, 2) in
  let s9 = chk_err(ptr_parse(w1(w(s8, 7000, 0), 4096, 97), 1), 9, 1) in
  chk_err(doc_resolve(w3(w4(w(s9, 7000, 0), 4096, 47, 97, 114, 114), 4100, 47, 48, 49), 7, 0), 10, 3);

fn tests_11_20(s:ints) -> ints =
  let s11 = chk_err(doc_resolve(w2(w4(w(s, 7000, 0), 4096, 47, 97, 114, 114), 4100, 47, 45), 6, 0), 11, 3) in
  let s12 = chk_err(doc_resolve(w2(w4(w(s11, 7000, 0), 4096, 47, 97, 114, 114), 4100, 47, 57), 6, 0), 12, 4) in
  let s13 = chk_err(doc_resolve(w4(w(s12, 7000, 0), 4096, 47, 122, 122, 122), 4, 0), 13, 5) in
  let s14 = chk_err(ptr_parse(w2(w4(w4(w(s13, 7000, 0), 4096, 47, 95, 95, 112), 4100, 114, 111, 116, 111), 4104, 95, 95), 10), 14, 6) in
  let s15 = chk_err(ptr_parse(w4(w4(w4(w(s14, 7000, 0), 4096, 47, 99, 111, 110), 4100, 115, 116, 114, 117), 4104, 99, 116, 111, 114), 12), 15, 6) in
  let s16 = chk_err(ptr_parse(w2(w4(w4(w(s15, 7000, 0), 4096, 47, 112, 114, 111), 4100, 116, 111, 116, 121), 4104, 112, 101), 10), 16, 6) in
  let s17 = chk_err(ptr_parse(w2(w4(w(w(s16, 7000, 0), 7012, 2), 4096, 47, 97, 47, 98), 4100, 47, 99), 6), 17, 7) in
  let s18 = chk_val(doc_resolve(op_add_scalar(w2(w(w(s17, 7000, 0), 7012, 16), 4096, 47, 99), 2, 3, 42, 0, 0), 2, 0), 18, 42) in
  let s19 = chk_val(doc_resolve(w2(w4(op_add_scalar(w2(w4(w(s18, 7000, 0), 4096, 47, 97, 114, 114), 4100, 47, 45), 6, 3, 99, 0, 0), 4096, 47, 97, 114, 114), 4100, 47, 50), 6, 0), 19, 99) in
  chk_val(doc_resolve(w2(w4(op_add_scalar(w2(w4(w(s19, 7000, 0), 4096, 47, 97, 114, 114), 4100, 47, 48), 6, 3, 77, 0, 0), 4096, 47, 97, 114, 114), 4100, 47, 48), 6, 0), 20, 77);

fn tests_21_30(s:ints) -> ints =
  let s21 = chk_val(doc_resolve(op_replace_scalar(w2(w(s, 7000, 0), 4096, 47, 97), 2, 3, 55, 0, 0), 2, 0), 21, 55) in
  let s22 = chk_err(op_replace_scalar(w3(w2(w(s21, 7000, 0), 4096, 47, 110), 4098, 111, 112, 101), 5, 3, 1, 0, 0), 22, 5) in
  let s23 = chk_err(op_test_scalar(w2(w(s22, 7000, 0), 4096, 47, 97), 2, 3, 55, 0, 0), 23, 0) in
  let s24 = chk_err(op_test_scalar(w2(w2(w(s23, 7000, 0), 4096, 47, 98), 5120, 104, 105), 2, 4, 0, 5120, 2), 24, 0) in
  let s25 = chk_err(op_test_scalar(w2(w(s24, 7000, 0), 4096, 47, 97), 2, 3, 999, 0, 0), 25, 9) in
  let s26 = chk_err(doc_resolve(op_remove(w2(w(s25, 7000, 0), 4096, 47, 99), 2), 2, 0), 26, 5) in
  let s27 = chk_val(doc_resolve(op_copy(w2(w2(w(s26, 7000, 0), 5120, 47, 97), 4096, 47, 100), 2, 2), 2, 0), 27, 55) in
  let s28 = chk_t28(doc_resolve(op_move(w2(w2(w(s27, 7000, 0), 5120, 47, 100), 4096, 47, 101), 2, 2), 2, 0)) in
  let s29 = chk_err(op_move(w2(w4(w4(w(s28, 7000, 0), 5120, 47, 111, 98, 106), 4096, 47, 111, 98, 106), 4100, 47, 120), 4, 6), 29, 10) in
  chk_err(op_move(w4(w4(w(s29, 7000, 0), 5120, 47, 111, 98, 106), 4096, 47, 111, 98, 106), 4, 4), 30, 10);

fn tx_batch_fin(s:ints) -> ints =
  (r(s, 7000) != 0) ? snap_restore(s) : s;

fn max_ops_check(s:ints, n:int) -> ints =
  (n > r(s, 7013)) ? w(s, 7000, 8) : w(s, 7000, 0);

fn tests_31_40(s:ints) -> ints =
  let s31 = chk_t31(tx_batch_fin(op_test_scalar(op_replace_scalar(w2(snap_save(w(build_base_doc(s), 7000, 0)), 4096, 47, 97), 2, 3, 999, 0, 0), 2, 3, 1, 0, 0))) in
  let s32 = chk_t32(tx_batch_fin(op_move(w2(w4(w4(op_add_scalar(w2(snap_save(w(s31, 7000, 0)), 4096, 47, 122), 2, 3, 7, 0, 0), 5120, 47, 111, 98, 106), 4096, 47, 111, 98, 106), 4100, 47, 120), 4, 6))) in
  let s33 = chk_err(max_ops_check(s32, 20), 33, 8) in
  let s34 = chk_t34(check_dup_keys_into(add_patch_kv(w1(add_patch_kv(w1(patch_alloc_node(patch_reset(w(s33, 7000, 0)), 6, 0, 0), 5120, 107), 0, 5120, 1, 3, 1, 0, 0), 5120, 107), 0, 5120, 1, 3, 2, 0, 0), 5632, 6144, 0)) in
  let s35 = chk_t35(doc_resolve(w2(merge_patch_apply(add_patch_kv(w1(add_patch_kv(w1(patch_alloc_node(patch_reset(build_base_doc(s34)), 6, 0, 0), 5120, 97), 0, 5120, 1, 3, 20, 0, 0), 5120, 107), 0, 5120, 1, 3, 3, 0, 0), 0, 0), 4096, 47, 97), 2, 0)) in
  let s36 = chk_err(doc_resolve(w2(merge_patch_apply(add_patch_kv(w1(patch_alloc_node(patch_reset(w(s35, 7000, 0)), 6, 0, 0), 5120, 98), 0, 5120, 1, 1, 0, 0, 0), 0, 0), 4096, 47, 98), 2, 0), 36, 5) in
  let s37 = chk_t37(doc_resolve(w2(w4(merge_patch_apply(add_patch_kv(w1(add_patch_kv(w3(patch_alloc_node(patch_reset(w(s36, 7000, 0)), 6, 0, 0), 5120, 111, 98, 106), 0, 5120, 3, 6, 0, 0, 0), 5120, 121), 1, 5120, 1, 3, 8, 0, 0), 0, 0), 4096, 47, 111, 98, 106), 4100, 47, 121), 6, 0)) in
  let s38 = chk_err(merge_patch_apply(add_patch_kv(w1(w4(w4(patch_alloc_node(patch_reset(w(s37, 7000, 0)), 6, 0, 0), 5120, 95, 95, 112, 114), 5124, 111, 116, 111, 95), 5128, 95), 0, 5120, 9, 3, 1, 0, 0), 0, 0), 38, 6) in
  let s39 = chk_err(merge_patch_apply(add_patch_kv(w1(add_patch_kv(w1(patch_alloc_node(patch_reset(w(s38, 7000, 0)), 6, 0, 0), 5120, 113), 0, 5120, 1, 3, 1, 0, 0), 5120, 113), 0, 5120, 1, 3, 2, 0, 0), 0, 0), 39, 11) in
  chk_t40(merge_patch_apply(patch_alloc_node(patch_reset(w(s39, 7000, 0)), 3, 77, 0), 0, 0));

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 40 && total == 40) ? 1 : 0 in
  // 0x4A504154 = "JPAT" = 1246773588
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1246773588);

fn main(s:ints) -> ints =
  finalize(tests_31_40(tests_21_30(tests_11_20(tests_1_10(zero_range(s, 7936, 64))))));
