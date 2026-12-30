// std/ir_core.gs — Phase 1 unified AST/SSA/Region IR contract (pure-GS, zero-libc).
// Zero duplicate functions across std/*.gs, <= 6 parameters per function.
// Compiled & tested in <tmp>/ only (Phase 0 moratorium: 0 .elf in Git).

// ---- Unified IR node kind codes ----
/// [ir core] ir err unknown kind. Params: (none). Returns: int (negative/non-zero signals contract error).
fn ir_err_unknown_kind() -> int = 101;
/// [ir core] ir err bad node id. Params: (none). Returns: int (negative/non-zero signals contract error).
fn ir_err_bad_node_id() -> int = 102;
/// [ir core] ir err bad arity. Params: (none). Returns: int (negative/non-zero signals contract error).
fn ir_err_bad_arity() -> int = 103;
/// [ir core] ir err ssa use before def. Params: (none). Returns: int (negative/non-zero signals contract error).
fn ir_err_ssa_use_before_def() -> int = 105;
/// [ir core] ir err ssa bad phi. Params: (none). Returns: int (negative/non-zero signals contract error).
fn ir_err_ssa_bad_phi() -> int = 106;
/// [ir core] ir err region escape. Params: (none). Returns: int (negative/non-zero signals contract error).
fn ir_err_region_escape() -> int = 108;
/// [ir core] ir err region overlap. Params: (none). Returns: int (negative/non-zero signals contract error).
fn ir_err_region_overlap() -> int = 109;
/// [ir core] ir err seccomp widen. Params: (none). Returns: int (negative/non-zero signals contract error).
fn ir_err_seccomp_widen() -> int = 111;
/// [ir core] ir err law unwitnessed. Params: (none). Returns: int (negative/non-zero signals contract error).
fn ir_err_law_unwitnessed() -> int = 112;

// ---- Architectural limits ----
/// [ir core] ir valid kind. Params: (k). Returns: int (negative/non-zero signals contract error).
fn ir_valid_kind(k:int) -> int =
  (k >= 1 && k <= 10) ? 1 : 0;

/// [ir core] ir is data kind. Params: (k). Returns: int (negative/non-zero signals contract error).
fn ir_is_data_kind(k:int) -> int =
  (k >= 1 && k <= 4) ? 1 : 0;

/// [ir core] ir is semantic kind. Params: (k). Returns: int (negative/non-zero signals contract error).
fn ir_is_semantic_kind(k:int) -> int =
  (k >= 5 && k <= 10) ? 1 : 0;

/// [ir core] ir valid node. Params: (kind, node_id, arity). Returns: int (negative/non-zero signals contract error).
fn ir_valid_node(kind:int, node_id:int, arity:int) -> int =
  ir_valid_kind(kind) == 0 ? ir_err_unknown_kind() :
  (node_id < 0 || node_id >= 65536) ? ir_err_bad_node_id() :
  (arity < 0 || arity > 6) ? ir_err_bad_arity() :
  0;

// ---- SSA invariant validators ----
/// [ir core] ir ssa check def. Params: (reg_id, already_def, block_id, max_block). Returns: int (negative/non-zero signals contract error).
fn ir_ssa_check_def(reg_id:int, already_def:int, block_id:int, max_block:int) -> int =
  (reg_id <= 0 || reg_id >= 16384) ? ir_err_bad_node_id() :
  already_def != 0 ? 104 :
  (block_id < 0 || max_block < 0 || block_id > max_block) ? ir_err_ssa_use_before_def() :
  0;

/// [ir core] ir ssa check use. Params: (def_reg, use_reg, def_block, use_block). Returns: int (negative/non-zero signals contract error).
fn ir_ssa_check_use(def_reg:int, use_reg:int, def_block:int, use_block:int) -> int =
  (def_reg <= 0 || use_reg <= 0 || def_reg >= 16384 || use_reg >= 16384) ? ir_err_bad_node_id() :
  (def_reg > use_reg || def_block < 0 || use_block < 0 || def_block > use_block) ? ir_err_ssa_use_before_def() :
  0;

/// [ir core] ir ssa check phi. Params: (phi_reg, n_inputs, n_preds). Returns: int (negative/non-zero signals contract error).
fn ir_ssa_check_phi(phi_reg:int, n_inputs:int, n_preds:int) -> int =
  (phi_reg <= 0 || phi_reg >= 16384) ? ir_err_bad_node_id() :
  (n_inputs <= 0 || n_preds <= 0 || n_inputs != n_preds || n_inputs > 64) ? ir_err_ssa_bad_phi() :
  0;

// ---- Region limit & lifetime validators ----
/// [ir core] ir is pow2. Params: (x). Returns: int (negative/non-zero signals contract error).
fn ir_is_pow2(x:int) -> int =
  (x > 0 && ((x & (x - 1)) == 0)) ? 1 : 0;

/// [ir core] ir region check. Params: (region_id, size_bytes, align_bytes, parent_id). Returns: int (negative/non-zero signals contract error).
fn ir_region_check(region_id:int, size_bytes:int, align_bytes:int, parent_id:int) -> int =
  (region_id < 0 || region_id >= 256) ? 107 :
  (size_bytes < 0 || size_bytes > 67108864) ? 107 :
  (ir_is_pow2(align_bytes) == 0 || align_bytes > 4096) ? 107 :
  (parent_id < (0 - 1) || parent_id >= region_id) ? ir_err_region_escape() :
  0;

/// [ir core] ir region check lifetime. Params: (def_region, use_region). Returns: int (negative/non-zero signals contract error).
fn ir_region_check_lifetime(def_region:int, use_region:int) -> int =
  (def_region < 0 || use_region < 0 || def_region >= 256 || use_region >= 256) ? 107 :
  (def_region > 0 && use_region < def_region) ? ir_err_region_escape() :
  0;

/// [ir core] ir region check disjoint. Params: (start_a, len_a, start_b, len_b). Returns: int (negative/non-zero signals contract error).
fn ir_region_check_disjoint(start_a:int, len_a:int, start_b:int, len_b:int) -> int =
  (start_a < 0 || len_a < 0 || start_b < 0 || len_b < 0) ? 107 :
  (len_a == 0 || len_b == 0) ? 0 :
  ((start_a + len_a) <= start_b || (start_b + len_b) <= start_a) ? 0 :
  ir_err_region_overlap();

// ---- Effect & seccomp compatibility validators ----
/// [ir core] ir effect valid mask. Params: (mask). Returns: int (negative/non-zero signals contract error).
fn ir_effect_valid_mask(mask:int) -> int =
  (mask >= 0 && (mask & 127) == mask) ? 1 : 0;

/// [ir core] ir effect compatible. Params: (caller_mask, callee_mask). Returns: int (negative/non-zero signals contract error).
fn ir_effect_compatible(caller_mask:int, callee_mask:int) -> int =
  (ir_effect_valid_mask(caller_mask) == 0 || ir_effect_valid_mask(callee_mask) == 0) ? 110 :
  (callee_mask & caller_mask) == callee_mask ? 0 :
  110;

/// [ir core] ir seccomp check narrow. Params: (parent_mask, child_mask). Returns: int (negative/non-zero signals contract error).
fn ir_seccomp_check_narrow(parent_mask:int, child_mask:int) -> int =
  (ir_effect_valid_mask(parent_mask) == 0 || ir_effect_valid_mask(child_mask) == 0) ? ir_err_seccomp_widen() :
  (child_mask & parent_mask) == child_mask ? 0 :
  ir_err_seccomp_widen();

// ---- Law / witness completeness validator ----
/// [ir core] ir law check witness. Params: (law_id, witness_count, verified_count). Returns: int (negative/non-zero signals contract error).
fn ir_law_check_witness(law_id:int, witness_count:int, verified_count:int) -> int =
  (law_id < 0 || law_id >= 65536) ? ir_err_bad_node_id() :
  (witness_count <= 0 || verified_count != witness_count) ? ir_err_law_unwitnessed() :
  0;

// ---- Combined module header check (6 args max) ----
/// [ir core] ir check module header. Params: (node_count, ssa_count, region_count, eff_mask, law_count, witness_count). Returns: int (negative/non-zero signals contract error).
fn ir_check_module_header(node_count:int, ssa_count:int, region_count:int, eff_mask:int, law_count:int, witness_count:int) -> int =
  (node_count < 0 || node_count > 65536) ? ir_err_bad_node_id() :
  (ssa_count < 0 || ssa_count > 16384) ? ir_err_bad_node_id() :
  (region_count < 0 || region_count > 256) ? 107 :
  ir_effect_valid_mask(eff_mask) == 0 ? 110 :
  (law_count > 0 && witness_count < law_count) ? ir_err_law_unwitnessed() :
  0;

// ---- Pure contract self-test (returns 0 on full PASS, non-zero bitmask on failure) ----
/// [ir core] ir core selftest. Params: (seed). Returns: int (negative/non-zero signals contract error).
fn ir_core_selftest(seed:int) -> int =
  let z = seed & 0 in
  let k1 = (ir_valid_kind(1 + z) == 1 && ir_valid_kind(2) == 1 && ir_valid_kind(3) == 1 && ir_valid_kind(4) == 1) ? 0 : 1 in
  let k2 = (ir_valid_kind(5) == 1 && ir_valid_kind(6) == 1 && ir_valid_kind(7) == 1 && ir_valid_kind(8) == 1 && ir_valid_kind(9) == 1 && ir_valid_kind(10) == 1) ? 0 : 2 in
  let k3 = (ir_valid_kind(0) == 0 && ir_valid_kind(11) == 0 && ir_valid_node(99, 1, 2) == ir_err_unknown_kind()) ? 0 : 4 in
  let k4 = (ir_valid_node(1, 0 - 1, 2) == ir_err_bad_node_id() && ir_valid_node(1, 1, 7) == ir_err_bad_arity() && ir_valid_node(10, 42, 6) == 0) ? 0 : 8 in
  let k5 = (ir_is_data_kind(4) == 1 && ir_is_data_kind(5) == 0 && ir_is_semantic_kind(6) == 1 && ir_is_semantic_kind(3) == 0) ? 0 : 16 in
  let s1 = (ir_ssa_check_def(1, 0, 0, 4) == 0 && ir_ssa_check_def(1, 1, 0, 4) == 104 && ir_ssa_check_def(0, 0, 0, 4) == ir_err_bad_node_id()) ? 0 : 32 in
  let s2 = (ir_ssa_check_use(2, 5, 1, 3) == 0 && ir_ssa_check_use(5, 2, 1, 3) == ir_err_ssa_use_before_def() && ir_ssa_check_use(2, 5, 4, 3) == ir_err_ssa_use_before_def()) ? 0 : 64 in
  let s3 = (ir_ssa_check_phi(3, 2, 2) == 0 && ir_ssa_check_phi(3, 2, 3) == ir_err_ssa_bad_phi()) ? 0 : 128 in
  let r1 = (ir_region_check(0, 1024, 16, 0 - 1) == 0 && ir_region_check(2, 4096, 64, 0) == 0 && ir_region_check(256, 1024, 16, 0) == 107) ? 0 : 256 in
  let r2 = (ir_region_check(1, 1024, 3, 0) == 107 && ir_region_check(1, 1024, 16, 2) == ir_err_region_escape()) ? 0 : 512 in
  let r3 = (ir_region_check_lifetime(2, 3) == 0 && ir_region_check_lifetime(2, 1) == ir_err_region_escape()) ? 0 : 1024 in
  let r4 = (ir_region_check_disjoint(0, 16, 16, 16) == 0 && ir_region_check_disjoint(0, 16, 12, 16) == ir_err_region_overlap()) ? 0 : 2048 in
  let e1 = (ir_effect_compatible(1 | 2, 1) == 0 && ir_effect_compatible(1, 4) == 110 && ir_effect_compatible(256, 0) == 110) ? 0 : 4096 in
  let e2 = (ir_seccomp_check_narrow(1 | 8, 1) == 0 && ir_seccomp_check_narrow(1, 1 | 16) == ir_err_seccomp_widen()) ? 0 : 8192 in
  let l1 = (ir_law_check_witness(1, 3, 3) == 0 && ir_law_check_witness(1, 0, 0) == ir_err_law_unwitnessed() && ir_law_check_witness(1, 3, 2) == ir_err_law_unwitnessed()) ? 0 : 16384 in
  let h1 = (ir_check_module_header(128, 64, 4, 1 | 2, 5, 5) == 0 && ir_check_module_header(128, 64, 4, 1, 5, 4) == ir_err_law_unwitnessed() && ir_check_module_header(128, 64, 300, 0, 0, 0) == 107) ? 0 : 32768 in
  k1 | k2 | k3 | k4 | k5 | s1 | s2 | s3 | r1 | r2 | r3 | r4 | e1 | e2 | l1 | h1;

/// [ir core] main. Params: (x). Returns: int (negative/non-zero signals contract error).
effect(pure) fn main(x:int) -> int = ir_core_selftest(x);
