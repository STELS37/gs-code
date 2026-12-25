// Pure-GS Zero-Libc Unified Runtime for adapters-ts-unified cluster
// Full deterministic C-parity core matching gs_adapters_ts_unified.c:
//   op 0 : uniq_table_8 (8 distinct canonical TS adapter path IDs)
//   op 1 : check_fragment_invariants (producer_id, has_flow, identity, unique_sources, all_local_evidence, has_file_node)
//   op 2 : diag_reuse_decision (complete, eligible, dirty_all_empty) -> decision*1000000 + reused*100 + fallback*10 + keep_zero_set
//   op 3 : is_canonical_py_path_flags (starts_slash, ends_py, len_ge4, has_backslash, has_empty_seg, has_dot_seg, has_dotdot_seg)
//   op 4 : is_http_method_allowed (method_code 1..7: GET/POST/PUT/PATCH/DELETE/HEAD/OPTIONS)
//   op 5 : fnv1a_step (h, byte_val) -> deterministic FNV-1a 64-bit mix with 1099511628211
//   op 6 : fnv1a_pack4 (h, b0, b1, b2, b3, n) -> multi-byte FNV-1a 64-bit update (n=0..4; else -1)
//   op 7 : fnv1a_pack8 (h, b0..b7, n) -> multi-byte FNV-1a 64-bit update (n=0..8; else -1)
//   op 8 : is_http_method_bytes (len, b0..b6) -> exact ASCII match of GET/POST/PUT/PATCH/DELETE/HEAD/OPTIONS
//   op 9 : is_producer_typescript_bytes (len, b0..b9) -> exact ASCII match of "typescript"
//   op 10: is_identity_merkle_bytes (len, b0..b5) -> exact ASCII match of "merkle"
//   op 11: is_canonical_py_path_bytes (len, b0..b13) -> exact segment-level .py relative path guard
//   op 12: join_path_ok (root_len, rel_len, cap, rel_first_byte, rel_has_nul) -> join_path bounds guard
//   op 13: diag_reuse_field (complete, eligible, dirty_all_empty, field_idx) -> 0=decision,1=reused,2=fallback,3=keep_zero_set
//   op 14: fnv1a_offset() -> exact signed 64-bit FNV-1a offset basis (0xcbf29ce484222325)
//   op 15: fnv1a_prime() -> exact 64-bit FNV-1a prime (1099511628211)
//   op 99: selftest() -> returns 60 iff all 60/60 parity checks pass
// Compiler: gs_driver_p3.elf --det-compile <in.gs> <out.elf> --regions 0 --scalars 16 --scalar-result
// ABI: 16 i64 LE scalars on stdin (s0=op, s1..s15=args) -> 1 i64 LE scalar on stdout.

fn atu_b(v:int) -> int = (v != 0) ? 1 : 0;

// --- Constants matching gs_adapters_ts_unified.c ---
fn atu_fnv1a_prime() -> int = (1099511 * 1000000) + 628211;
// 0xcbf29ce484222325 as signed i64 = -3750763034362895579
fn atu_fnv1a_offset() -> int = 0 - (((3750763 * 1000000) + 34362) * 1000000 + 895579);

// --- Domain 1: self-hash table uniqueness (8 distinct IDs) ---
fn atu_neq7(x:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> int =
  (x == a1) ? 0 : (x == a2) ? 0 : (x == a3) ? 0 : (x == a4) ? 0 :
  (x == a5) ? 0 : (x == a6) ? 0 : (x == a7) ? 0 : 1;

fn atu_uniq8(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> int =
  (atu_neq7(a0, a1, a2, a3, a4, a5, a6, a7) == 0) ? 0 :
  (atu_neq7(a1, a2, a3, a4, a5, a6, a7, a0) == 0) ? 0 :
  (atu_neq7(a2, a3, a4, a5, a6, a7, a0, a1) == 0) ? 0 :
  (atu_neq7(a3, a4, a5, a6, a7, a0, a1, a2) == 0) ? 0 :
  (atu_neq7(a4, a5, a6, a7, a0, a1, a2, a3) == 0) ? 0 :
  (atu_neq7(a5, a6, a7, a0, a1, a2, a3, a4) == 0) ? 0 :
  (a6 == a7) ? 0 : 1;

// --- Domain 2: fragment projection invariants ---
fn atu_frag_ok(producer_id:int, has_flow:int, identity:int, unique_sources:int, all_local_evidence:int, has_file_node:int) -> int =
  (producer_id != 1) ? 0 :
  (has_flow == 0) ? 0 :
  (identity != 1) ? 0 :
  (unique_sources == 0) ? 0 :
  (all_local_evidence == 0) ? 0 :
  (has_file_node == 0) ? 0 : 1;

// --- Domain 3: diagnostic empty-result reuse state machine ---
fn atu_diag_reuse(complete:int, eligible:int, dirty_all_empty:int) -> int =
  (complete == 0) ? 3000000 :
  (eligible == 0) ? 3000001 :
  (dirty_all_empty != 0) ? (1000001 + (eligible * 100)) : 2000011;

fn atu_diag_reuse_field(complete:int, eligible:int, dirty_all_empty:int, field:int) -> int =
  (field == 0) ? ((complete == 0) ? 3 : (eligible == 0) ? 3 : (dirty_all_empty != 0) ? 1 : 2) :
  (field == 1) ? ((complete == 0) ? 0 : (eligible == 0) ? 0 : (dirty_all_empty != 0) ? eligible : 0) :
  (field == 2) ? ((complete == 0) ? 0 : (eligible == 0) ? 0 : (dirty_all_empty != 0) ? 0 : 1) :
  (field == 3) ? ((complete == 0) ? 0 : 1) : (0 - 1);

// --- Domain 4: canonical relative .py path flags ---
fn atu_py_path_ok(starts_slash:int, ends_py:int, len_ge4:int, has_backslash:int, has_empty_seg:int, has_dot_seg:int, has_dotdot_seg:int) -> int =
  (starts_slash != 0) ? 0 :
  (ends_py == 0) ? 0 :
  (len_ge4 == 0) ? 0 :
  (has_backslash != 0) ? 0 :
  (has_empty_seg != 0) ? 0 :
  (has_dot_seg != 0) ? 0 :
  (has_dotdot_seg != 0) ? 0 : 1;

// --- Domain 4b: byte-level canonical relative .py path guard (packed 14 bytes -> 2 i64 words) ---
fn atu_pack7(b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int) -> int =
  (b0 & 255) |
  ((b1 & 255) << 8) |
  ((b2 & 255) << 16) |
  ((b3 & 255) << 24) |
  ((b4 & 255) << 32) |
  ((b5 & 255) << 40) |
  ((b6 & 255) << 48);

fn atu_byte2(idx:int, w0:int, w1:int) -> int =
  (idx < 7) ? ((w0 >> (idx * 8)) & 255) :
  (idx < 14) ? ((w1 >> ((idx - 7) * 8)) & 255) : 0;

fn atu_py_seg_ok(seg_start:int, seg_len:int, w0:int, w1:int) -> int =
  (seg_len == 0) ? 0 :
  ((seg_len == 1) && (atu_byte2(seg_start, w0, w1) == 46)) ? 0 :
  ((seg_len == 2) && (atu_byte2(seg_start, w0, w1) == 46) && (atu_byte2(seg_start + 1, w0, w1) == 46)) ? 0 : 1;

fn atu_py_step(st:int, i:int, n:int, w0:int, w1:int) -> int =
  (st < 0) ? (0 - 1) :
  (i > n) ? st :
  let c = (i == n) ? 0 : atu_byte2(i, w0, w1) in
  (c == 92) ? (0 - 1) :
  ((i < n) && (c == 0)) ? (0 - 1) :
  ((c == 47) || (c == 0)) ?
    ((atu_py_seg_ok(st, i - st, w0, w1) == 0) ? (0 - 1) : (i + 1)) :
    st;

fn atu_py_scan(n:int, w0:int, w1:int) -> int =
  let s0 = atu_py_step(0, 0, n, w0, w1) in
  let s1 = atu_py_step(s0, 1, n, w0, w1) in
  let s2 = atu_py_step(s1, 2, n, w0, w1) in
  let s3 = atu_py_step(s2, 3, n, w0, w1) in
  let s4 = atu_py_step(s3, 4, n, w0, w1) in
  let s5 = atu_py_step(s4, 5, n, w0, w1) in
  let s6 = atu_py_step(s5, 6, n, w0, w1) in
  let s7 = atu_py_step(s6, 7, n, w0, w1) in
  let s8 = atu_py_step(s7, 8, n, w0, w1) in
  let s9 = atu_py_step(s8, 9, n, w0, w1) in
  let s10 = atu_py_step(s9, 10, n, w0, w1) in
  let s11 = atu_py_step(s10, 11, n, w0, w1) in
  let s12 = atu_py_step(s11, 12, n, w0, w1) in
  let s13 = atu_py_step(s12, 13, n, w0, w1) in
  let s14 = atu_py_step(s13, 14, n, w0, w1) in
  (s14 >= 0) ? 1 : 0;

fn atu_py_check_packed(n:int, w0:int, w1:int) -> int =
  ((n < 4) || (n > 14)) ? 0 :
  (atu_byte2(0, w0, w1) == 47) ? 0 :
  (atu_byte2(n - 3, w0, w1) != 46) ? 0 :
  (atu_byte2(n - 2, w0, w1) != 112) ? 0 :
  (atu_byte2(n - 1, w0, w1) != 121) ? 0 :
  atu_py_scan(n, w0, w1);

fn atu_py_path_bytes(n:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int, b8:int, b9:int, b10:int, b11:int, b12:int, b13:int) -> int =
  atu_py_check_packed(n, atu_pack7(b0, b1, b2, b3, b4, b5, b6), atu_pack7(b7, b8, b9, b10, b11, b12, b13));

// --- Domain 5: canonical HTTP method allowlist (1..7 + byte-level ASCII) ---
fn atu_http_ok(code:int) -> int =
  (code < 1) ? 0 : (code > 7) ? 0 : 1;

fn atu_http_method_bytes(n:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int) -> int =
  ((n == 3) && (b0 == 71) && (b1 == 69) && (b2 == 84)) ? 1 :
  ((n == 3) && (b0 == 80) && (b1 == 85) && (b2 == 84)) ? 1 :
  ((n == 4) && (b0 == 80) && (b1 == 79) && (b2 == 83) && (b3 == 84)) ? 1 :
  ((n == 4) && (b0 == 72) && (b1 == 69) && (b2 == 65) && (b3 == 68)) ? 1 :
  ((n == 5) && (b0 == 80) && (b1 == 65) && (b2 == 84) && (b3 == 67) && (b4 == 72)) ? 1 :
  ((n == 6) && (b0 == 68) && (b1 == 69) && (b2 == 76) && (b3 == 69) && (b4 == 84) && (b5 == 69)) ? 1 :
  ((n == 7) && (b0 == 79) && (b1 == 80) && (b2 == 84) && (b3 == 73) && (b4 == 79) && (b5 == 78) && (b6 == 83)) ? 1 : 0;

// --- Domain 6: exact ASCII checks for producer_id="typescript", identity="merkle" ---
fn atu_producer_ts_bytes(n:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int, b8:int, b9:int) -> int =
  ((n == 10) &&
   (b0 == 116) && (b1 == 121) && (b2 == 112) && (b3 == 101) && (b4 == 115) &&
   (b5 == 99)  && (b6 == 114) && (b7 == 105) && (b8 == 112) && (b9 == 116)) ? 1 : 0;

fn atu_identity_merkle_bytes(n:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int) -> int =
  ((n == 6) &&
   (b0 == 109) && (b1 == 101) && (b2 == 114) && (b3 == 107) && (b4 == 108) && (b5 == 101)) ? 1 : 0;

// --- Domain 7: join_path bounds & safety guard matching join_path() in C ---
fn atu_join_path_ok(root_len:int, rel_len:int, cap:int, rel_first_byte:int, rel_has_nul:int) -> int =
  ((root_len <= 0) || (rel_len <= 0) || (cap <= 0)) ? 0 :
  ((rel_first_byte & 255) == 47) ? 0 :
  (rel_has_nul != 0) ? 0 :
  ((root_len + 1 + rel_len) >= cap) ? 0 : 1;

// --- Domain 8: FNV-1a 64-bit step & multi-byte pack updates (bit-exact XOR via ^) ---
fn atu_fnv1a_step(h:int, byte_val:int) -> int =
  (h ^ (byte_val & 255)) * atu_fnv1a_prime();

fn atu_fnv1a_pack4(h:int, b0:int, b1:int, b2:int, b3:int, n:int) -> int =
  ((n < 0) || (n > 4)) ? (0 - 1) :
  let h0 = (n >= 1) ? atu_fnv1a_step(h, b0) : h in
  let h1 = (n >= 2) ? atu_fnv1a_step(h0, b1) : h0 in
  let h2 = (n >= 3) ? atu_fnv1a_step(h1, b2) : h1 in
  (n >= 4) ? atu_fnv1a_step(h2, b3) : h2;

fn atu_fnv1a_pack8(h:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int, n:int) -> int =
  ((n < 0) || (n > 8)) ? (0 - 1) :
  let h4 = (n >= 4) ? atu_fnv1a_pack4(h, b0, b1, b2, b3, 4) : atu_fnv1a_pack4(h, b0, b1, b2, b3, n) in
  (n <= 4) ? h4 : atu_fnv1a_pack4(h4, b4, b5, b6, b7, n - 4);

// --- Selftest: 60/60 checks (28 original + 32 new byte-level/FNV-1a/join_path/field checks) ---
fn atu_selftest_a() -> int =
  ((((atu_uniq8(1, 2, 3, 4, 5, 6, 7, 8) == 1) ? 1 : 0) + ((atu_frag_ok(1, 1, 1, 1, 1, 1) == 1) ? 1 : 0)) +
   (((atu_frag_ok(2, 1, 1, 1, 1, 1) == 0) ? 1 : 0) + ((atu_frag_ok(1, 0, 1, 1, 1, 1) == 0) ? 1 : 0))) +
  ((((atu_frag_ok(1, 1, 2, 1, 1, 1) == 0) ? 1 : 0) + ((atu_frag_ok(1, 1, 1, 0, 1, 1) == 0) ? 1 : 0)) +
   (((atu_frag_ok(1, 1, 1, 1, 0, 1) == 0) ? 1 : 0) + ((atu_frag_ok(1, 1, 1, 1, 1, 0) == 0) ? 1 : 0)));

fn atu_selftest_b1() -> int =
  (((atu_diag_reuse(1, 5, 1) == 1000501) ? 1 : 0) + ((atu_diag_reuse(1, 5, 0) == 2000011) ? 1 : 0)) +
  (((atu_diag_reuse(0, 5, 1) == 3000000) ? 1 : 0) + ((atu_diag_reuse(1, 0, 1) == 3000001) ? 1 : 0));

fn atu_selftest_b2() -> int =
  ((((atu_py_path_ok(0, 1, 1, 0, 0, 0, 0) == 1) ? 1 : 0) + ((atu_py_path_ok(0, 1, 1, 0, 0, 0, 0) == 1) ? 1 : 0)) +
   (((atu_py_path_ok(1, 1, 1, 0, 0, 0, 0) == 0) ? 1 : 0) + ((atu_py_path_ok(0, 1, 1, 0, 0, 0, 1) == 0) ? 1 : 0))) +
  ((((atu_py_path_ok(0, 1, 1, 0, 0, 0, 1) == 0) ? 1 : 0) + ((atu_py_path_ok(0, 1, 1, 0, 0, 1, 0) == 0) ? 1 : 0)) +
   (((atu_py_path_ok(0, 1, 1, 0, 1, 0, 0) == 0) ? 1 : 0) + ((atu_py_path_ok(0, 1, 1, 1, 0, 0, 0) == 0) ? 1 : 0))) +
  (((atu_py_path_ok(0, 0, 1, 0, 0, 0, 0) == 0) ? 1 : 0) + ((atu_py_path_ok(0, 0, 0, 0, 0, 0, 0) == 0) ? 1 : 0));

fn atu_selftest_c() -> int =
  (((atu_http_ok(1) == 1) ? 1 : 0) + ((atu_http_ok(2) == 1) ? 1 : 0) + ((atu_http_ok(5) == 1) ? 1 : 0)) +
  (((atu_http_ok(0) == 0) ? 1 : 0) + ((atu_http_ok(8) == 0) ? 1 : 0) + ((atu_http_ok(99) == 0) ? 1 : 0));

fn atu_selftest_http_bytes() -> int =
  (((atu_http_method_bytes(3, 71, 69, 84, 0, 0, 0, 0) == 1) ? 1 : 0) +
   ((atu_http_method_bytes(3, 80, 85, 84, 0, 0, 0, 0) == 1) ? 1 : 0) +
   ((atu_http_method_bytes(4, 80, 79, 83, 84, 0, 0, 0) == 1) ? 1 : 0) +
   ((atu_http_method_bytes(4, 72, 69, 65, 68, 0, 0, 0) == 1) ? 1 : 0) +
   ((atu_http_method_bytes(5, 80, 65, 84, 67, 72, 0, 0) == 1) ? 1 : 0)) +
  (((atu_http_method_bytes(6, 68, 69, 76, 69, 84, 69, 0) == 1) ? 1 : 0) +
   ((atu_http_method_bytes(7, 79, 80, 84, 73, 79, 78, 83) == 1) ? 1 : 0) +
   ((atu_http_method_bytes(3, 103, 101, 116, 0, 0, 0, 0) == 0) ? 1 : 0) +
   ((atu_http_method_bytes(5, 84, 82, 65, 67, 69, 0, 0) == 0) ? 1 : 0) +
   ((atu_http_method_bytes(0, 0, 0, 0, 0, 0, 0, 0) == 0) ? 1 : 0));

fn atu_selftest_py_bytes() -> int =
  (((atu_py_path_bytes(6, 97, 112, 112, 46, 112, 121, 0, 0, 0, 0, 0, 0, 0, 0) == 1) ? 1 : 0) +
   ((atu_py_path_bytes(14, 112, 107, 103, 47, 115, 117, 98, 47, 109, 111, 100, 46, 112, 121) == 1) ? 1 : 0) +
   ((atu_py_path_bytes(11, 47, 97, 98, 115, 47, 97, 112, 112, 46, 112, 121, 0, 0, 0) == 0) ? 1 : 0) +
   ((atu_py_path_bytes(12, 46, 46, 47, 101, 115, 99, 97, 112, 101, 46, 112, 121, 0, 0) == 0) ? 1 : 0) +
   ((atu_py_path_bytes(13, 112, 107, 103, 47, 46, 46, 47, 97, 112, 112, 46, 112, 121, 0) == 0) ? 1 : 0)) +
  (((atu_py_path_bytes(8, 46, 47, 97, 112, 112, 46, 112, 121, 0, 0, 0, 0, 0, 0) == 0) ? 1 : 0) +
   ((atu_py_path_bytes(11, 112, 107, 103, 47, 47, 97, 112, 112, 46, 112, 121, 0, 0, 0) == 0) ? 1 : 0) +
   ((atu_py_path_bytes(10, 112, 107, 103, 92, 97, 112, 112, 46, 112, 121, 0, 0, 0, 0) == 0) ? 1 : 0) +
   ((atu_py_path_bytes(6, 97, 112, 112, 46, 106, 115, 0, 0, 0, 0, 0, 0, 0, 0) == 0) ? 1 : 0) +
   ((atu_py_path_bytes(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) == 0) ? 1 : 0));

fn atu_selftest_extra() -> int =
  (((atu_producer_ts_bytes(10, 116, 121, 112, 101, 115, 99, 114, 105, 112, 116) == 1) ? 1 : 0) +
   ((atu_producer_ts_bytes(6, 112, 121, 116, 104, 111, 110, 0, 0, 0, 0) == 0) ? 1 : 0) +
   ((atu_identity_merkle_bytes(6, 109, 101, 114, 107, 108, 101) == 1) ? 1 : 0) +
   ((atu_identity_merkle_bytes(6, 115, 104, 97, 50, 53, 54) == 0) ? 1 : 0) +
   ((atu_join_path_ok(10, 20, 1024, 115, 0) == 1) ? 1 : 0) +
   ((atu_join_path_ok(10, 20, 31, 115, 0) == 0) ? 1 : 0)) +
  (((atu_join_path_ok(10, 20, 1024, 47, 0) == 0) ? 1 : 0) +
   ((atu_diag_reuse_field(1, 5, 1, 0) == 1) ? 1 : 0) +
   ((atu_diag_reuse_field(1, 5, 1, 1) == 5) ? 1 : 0) +
   ((atu_diag_reuse_field(1, 5, 0, 2) == 1) ? 1 : 0) +
   ((atu_fnv1a_pack4(atu_fnv1a_offset(), 97, 0, 0, 0, 1) == atu_fnv1a_step(atu_fnv1a_offset(), 97)) ? 1 : 0) +
   ((atu_fnv1a_pack8(atu_fnv1a_offset(), 0, 0, 0, 0, 0, 0, 0, 0, 9) == (0 - 1)) ? 1 : 0));

fn atu_selftest() -> int =
  ((atu_selftest_a() + atu_selftest_b1()) + (atu_selftest_b2() + atu_selftest_c())) +
  ((atu_selftest_http_bytes() + atu_selftest_py_bytes()) + atu_selftest_extra());

fn atu_dispatch_ext(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 6)  ? atu_fnv1a_pack4(s1, s2, s3, s4, s5, s6) :
  (s0 == 7)  ? atu_fnv1a_pack8(s1, s2, s3, s4, s5, s6, s7, s8, s9, s10) :
  (s0 == 8)  ? atu_http_method_bytes(s1, s2, s3, s4, s5, s6, s7, s8) :
  (s0 == 9)  ? atu_producer_ts_bytes(s1, s2, s3, s4, s5, s6, s7, s8, s9, s10, s11) :
  (s0 == 10) ? atu_identity_merkle_bytes(s1, s2, s3, s4, s5, s6, s7) :
  (s0 == 11) ? atu_py_path_bytes(s1, s2, s3, s4, s5, s6, s7, s8, s9, s10, s11, s12, s13, s14, s15) :
  (s0 == 12) ? atu_join_path_ok(s1, s2, s3, s4, s5) :
  (s0 == 13) ? atu_diag_reuse_field(s1, s2, s3, s4) :
  (s0 == 14) ? atu_fnv1a_offset() :
  (s0 == 15) ? atu_fnv1a_prime() :
  (s0 == 99) ? atu_selftest() : (0 - 1);

fn atu_dispatch(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 1) ? atu_frag_ok(s1, s2, s3, s4, s5, s6) :
  (s0 == 2) ? atu_diag_reuse(s1, s2, s3) :
  (s0 == 3) ? atu_py_path_ok(s1, s2, s3, s4, s5, s6, s7) :
  (s0 == 4) ? atu_http_ok(s1) :
  (s0 == 5) ? atu_fnv1a_step(s1, s2) :
  atu_dispatch_ext(s0, s1, s2, s3, s4, s5, s6, s7, s8, s9, s10, s11, s12, s13, s14, s15);

fn main(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 0) ? atu_uniq8(s1, s2, s3, s4, s5, s6, s7, s8) :
  atu_dispatch(s0, s1, s2, s3, s4, s5, s6, s7, s8, s9, s10, s11, s12, s13, s14, s15);
