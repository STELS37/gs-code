fn is_u32(x:int) -> int =
  (x >= 0 && x <= 4294967295) ? 1 : 0;

fn compute_depth(count:int) -> int =
  (count < 1 || count > 4294967295) ? (0 - 1) :
  (count <= 32) ? 0 :
  (count <= 1024) ? 1 :
  (count <= 32768) ? 2 :
  (count <= 1048576) ? 3 :
  (count <= 33554432) ? 4 :
  (count <= 1073741824) ? 5 : 6;

fn compute_capacity(depth:int) -> int =
  (depth == 0) ? 32 :
  (depth == 1) ? 1024 :
  (depth == 2) ? 32768 :
  (depth == 3) ? 1048576 :
  (depth == 4) ? 33554432 :
  (depth == 5) ? 1073741824 :
  (depth == 6) ? 34359738368 : 0;

fn compute_stride(level:int) -> int =
  (level == 0) ? 1 :
  (level == 1) ? 32 :
  (level == 2) ? 1024 :
  (level == 3) ? 32768 :
  (level == 4) ? 1048576 :
  (level == 5) ? 33554432 :
  (level == 6) ? 1073741824 : 0;

fn compute_path_length(count:int) -> int =
  let d = compute_depth(count) in
  (d < 0) ? 0 : (d + 1);

fn validate_program_witness(count:int, ord:int, canon_len:int, schema_ok:int, prog_ok:int, fn_found:int, index_ok:int) -> int =
  (is_u32(count) == 1 && count >= 1 && is_u32(ord) == 1 && ord < count &&
   is_u32(canon_len) == 1 && canon_len > 0 &&
   schema_ok == 1 && prog_ok == 1 && fn_found == 1 && index_ok == 1) ? 1 : 0;

fn validate_index_node(kind_ok:int, level:int, children_len:int, hashes_ok:int, idx:int) -> int =
  (kind_ok == 1 && is_u32(level) == 1 &&
   children_len >= 1 && children_len <= 32 &&
   hashes_ok == 1 && idx >= 0 && idx < children_len) ? 1 : 0;

fn compute_start_word(path_len:int) -> int =
  (path_len >= 0 && path_len <= 7) ? (832 + 258 * path_len) : (0 - 1);

fn compute_node_child_word(i:int, j:int) -> int =
  (i >= 0 && i < 7 && j >= 0 && j < 32) ? (832 + 258 * i + 2 + 8 * j) : (0 - 1);

fn compute_total_bytes(path_len:int, canon_words:int) -> int =
  (path_len >= 0 && path_len <= 7 && canon_words >= 1 && is_u32(canon_words) == 1) ?
  (4 * (832 + 258 * path_len + canon_words)) : (0 - 1);

fn compute_framed_bytes(total_words:int) -> int =
  (total_words >= 832 && is_u32(total_words) == 1) ? (8 + 4 * total_words) : (0 - 1);

fn verify_floor_index_step(ord:int, base:int, level:int, idx_cand:int, children_len:int) -> int =
  let stride = compute_stride(level) in
  let rel = ord - base in
  (stride > 0 && ord >= base && idx_cand >= 0 && idx_cand < children_len &&
   children_len >= 1 && children_len <= 32 &&
   (idx_cand * stride) <= rel && rel < ((idx_cand + 1) * stride)) ? 1 : 0;

fn compute_next_base(base:int, idx:int, level:int) -> int =
  let stride = compute_stride(level) in
  (stride > 0 && base >= 0 && idx >= 0 && idx < 32) ? (base + idx * stride) : (0 - 1);

fn validate_runner_input(byte_len:int, mod4_zero:int, cm_ret:int, status_val:int) -> int =
  (mod4_zero == 1 && byte_len >= 3328 && cm_ret == 1 && status_val == 1) ? 1 : 0;

fn validate_wasm_imports(import_count:int, mod_env:int, name_mem:int, kind_mem:int, export_fn:int, export_arity:int) -> int =
  (import_count == 1 && mod_env == 1 && name_mem == 1 && kind_mem == 1 &&
   export_fn == 1 && export_arity == 1) ? 1 : 0;

fn abi_const(sel:int) -> int =
  (sel == 0) ? 192 :
  (sel == 1) ? 200 :
  (sel == 2) ? 224 :
  (sel == 3) ? 225 :
  (sel == 4) ? 226 :
  (sel == 5) ? 227 :
  (sel == 6) ? 832 :
  (sel == 7) ? 258 :
  (sel == 8) ? 7 :
  (sel == 9) ? 4294967295 : (0 - 1);

fn dispatch(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 0) ? is_u32(s1) :
  (s0 == 1) ? compute_depth(s1) :
  (s0 == 2) ? compute_capacity(s1) :
  (s0 == 3) ? compute_stride(s1) :
  (s0 == 4) ? compute_path_length(s1) :
  (s0 == 5) ? validate_program_witness(s1, s2, s3, s4, s5, s6, s7) :
  (s0 == 6) ? validate_index_node(s1, s2, s3, s4, s5) :
  (s0 == 7) ? compute_start_word(s1) :
  (s0 == 8) ? compute_node_child_word(s1, s2) :
  (s0 == 9) ? compute_total_bytes(s1, s2) :
  (s0 == 10) ? compute_framed_bytes(s1) :
  (s0 == 11) ? verify_floor_index_step(s1, s2, s3, s4, s5) :
  (s0 == 12) ? compute_next_base(s1, s2, s3) :
  (s0 == 13) ? validate_runner_input(s1, s2, s3, s4) :
  (s0 == 14) ? validate_wasm_imports(s1, s2, s3, s4, s5, s6) :
  (s0 == 15) ? abi_const(s1) : (0 - 1);
