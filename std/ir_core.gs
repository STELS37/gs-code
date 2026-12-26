// std/ir_core.gs — Phase 1 unified AST/SSA/Region IR contract (pure-GS, zero-libc).
// Zero duplicate functions across std/*.gs, <= 6 parameters per function.
// Compiled & tested in /tmp/ only (Phase 0 moratorium: 0 .elf in Git).

// ---- Unified IR node kind codes ----
fn ir_kind_record() -> int = 1;
fn ir_kind_view() -> int = 2;
fn ir_kind_enum() -> int = 3;
fn ir_kind_match() -> int = 4;
fn ir_kind_machine() -> int = 5;
fn ir_kind_topology() -> int = 6;
fn ir_kind_law() -> int = 7;
fn ir_kind_witness() -> int = 8;
fn ir_kind_effect() -> int = 9;
fn ir_kind_seccomp() -> int = 10;

// ---- Fail-closed error / status codes ----
fn ir_ok() -> int = 0;
fn ir_err_unknown_kind() -> int = 101;
fn ir_err_bad_node_id() -> int = 102;
fn ir_err_bad_arity() -> int = 103;
fn ir_err_ssa_dup_def() -> int = 104;
fn ir_err_ssa_use_before_def() -> int = 105;
fn ir_err_ssa_bad_phi() -> int = 106;
fn ir_err_region_limit() -> int = 107;
fn ir_err_region_escape() -> int = 108;
fn ir_err_region_overlap() -> int = 109;
fn ir_err_effect_conflict() -> int = 110;
fn ir_err_seccomp_widen() -> int = 111;
fn ir_err_law_unwitnessed() -> int = 112;

// ---- Architectural limits ----
fn ir_max_arity() -> int = 6;
fn ir_max_nodes() -> int = 65536;
fn ir_max_ssa_regs() -> int = 16384;
fn ir_max_regions() -> int = 256;
fn ir_max_region_bytes() -> int = 67108864;
fn ir_max_phi_inputs() -> int = 64;

// ---- Effect bitmask constants ----
fn ir_eff_pure() -> int = 0;
fn ir_eff_read() -> int = 1;
fn ir_eff_write() -> int = 2;
fn ir_eff_net() -> int = 4;
fn ir_eff_fs() -> int = 8;
fn ir_eff_exec() -> int = 16;
fn ir_eff_clock() -> int = 32;
fn ir_eff_rand() -> int = 64;
fn ir_eff_all_mask() -> int = 127;

// ---- Node kind classifiers ----
fn ir_valid_kind(k:int) -> int =
  (k >= ir_kind_record() && k <= ir_kind_seccomp()) ? 1 : 0;

fn ir_is_data_kind(k:int) -> int =
  (k >= ir_kind_record() && k <= ir_kind_match()) ? 1 : 0;

fn ir_is_semantic_kind(k:int) -> int =
  (k >= ir_kind_machine() && k <= ir_kind_seccomp()) ? 1 : 0;

fn ir_valid_node(kind:int, node_id:int, arity:int) -> int =
  ir_valid_kind(kind) == 0 ? ir_err_unknown_kind() :
  (node_id < 0 || node_id >= ir_max_nodes()) ? ir_err_bad_node_id() :
  (arity < 0 || arity > ir_max_arity()) ? ir_err_bad_arity() :
  ir_ok();

// ---- SSA invariant validators ----
fn ir_ssa_check_def(reg_id:int, already_def:int, block_id:int, max_block:int) -> int =
  (reg_id <= 0 || reg_id >= ir_max_ssa_regs()) ? ir_err_bad_node_id() :
  already_def != 0 ? ir_err_ssa_dup_def() :
  (block_id < 0 || max_block < 0 || block_id > max_block) ? ir_err_ssa_use_before_def() :
  ir_ok();

fn ir_ssa_check_use(def_reg:int, use_reg:int, def_block:int, use_block:int) -> int =
  (def_reg <= 0 || use_reg <= 0 || def_reg >= ir_max_ssa_regs() || use_reg >= ir_max_ssa_regs()) ? ir_err_bad_node_id() :
  (def_reg > use_reg || def_block < 0 || use_block < 0 || def_block > use_block) ? ir_err_ssa_use_before_def() :
  ir_ok();

fn ir_ssa_check_phi(phi_reg:int, n_inputs:int, n_preds:int) -> int =
  (phi_reg <= 0 || phi_reg >= ir_max_ssa_regs()) ? ir_err_bad_node_id() :
  (n_inputs <= 0 || n_preds <= 0 || n_inputs != n_preds || n_inputs > ir_max_phi_inputs()) ? ir_err_ssa_bad_phi() :
  ir_ok();

// ---- Region limit & lifetime validators ----
fn ir_is_pow2(x:int) -> int =
  (x > 0 && ((x & (x - 1)) == 0)) ? 1 : 0;

fn ir_region_check(region_id:int, size_bytes:int, align_bytes:int, parent_id:int) -> int =
  (region_id < 0 || region_id >= ir_max_regions()) ? ir_err_region_limit() :
  (size_bytes < 0 || size_bytes > ir_max_region_bytes()) ? ir_err_region_limit() :
  (ir_is_pow2(align_bytes) == 0 || align_bytes > 4096) ? ir_err_region_limit() :
  (parent_id < (0 - 1) || parent_id >= region_id) ? ir_err_region_escape() :
  ir_ok();

fn ir_region_check_lifetime(def_region:int, use_region:int) -> int =
  (def_region < 0 || use_region < 0 || def_region >= ir_max_regions() || use_region >= ir_max_regions()) ? ir_err_region_limit() :
  (def_region > 0 && use_region < def_region) ? ir_err_region_escape() :
  ir_ok();

fn ir_region_check_disjoint(start_a:int, len_a:int, start_b:int, len_b:int) -> int =
  (start_a < 0 || len_a < 0 || start_b < 0 || len_b < 0) ? ir_err_region_limit() :
  (len_a == 0 || len_b == 0) ? ir_ok() :
  ((start_a + len_a) <= start_b || (start_b + len_b) <= start_a) ? ir_ok() :
  ir_err_region_overlap();

// ---- Effect & seccomp compatibility validators ----
fn ir_effect_valid_mask(mask:int) -> int =
  (mask >= 0 && (mask & ir_eff_all_mask()) == mask) ? 1 : 0;

fn ir_effect_compatible(caller_mask:int, callee_mask:int) -> int =
  (ir_effect_valid_mask(caller_mask) == 0 || ir_effect_valid_mask(callee_mask) == 0) ? ir_err_effect_conflict() :
  (callee_mask & caller_mask) == callee_mask ? ir_ok() :
  ir_err_effect_conflict();

fn ir_seccomp_check_narrow(parent_mask:int, child_mask:int) -> int =
  (ir_effect_valid_mask(parent_mask) == 0 || ir_effect_valid_mask(child_mask) == 0) ? ir_err_seccomp_widen() :
  (child_mask & parent_mask) == child_mask ? ir_ok() :
  ir_err_seccomp_widen();

// ---- Law / witness completeness validator ----
fn ir_law_check_witness(law_id:int, witness_count:int, verified_count:int) -> int =
  (law_id < 0 || law_id >= ir_max_nodes()) ? ir_err_bad_node_id() :
  (witness_count <= 0 || verified_count != witness_count) ? ir_err_law_unwitnessed() :
  ir_ok();

// ---- Combined module header check (6 args max) ----
fn ir_check_module_header(
  node_count:int,
  ssa_count:int,
  region_count:int,
  eff_mask:int,
  law_count:int,
  witness_count:int
) -> int =
  (node_count < 0 || node_count > ir_max_nodes()) ? ir_err_bad_node_id() :
  (ssa_count < 0 || ssa_count > ir_max_ssa_regs()) ? ir_err_bad_node_id() :
  (region_count < 0 || region_count > ir_max_regions()) ? ir_err_region_limit() :
  ir_effect_valid_mask(eff_mask) == 0 ? ir_err_effect_conflict() :
  (law_count > 0 && witness_count < law_count) ? ir_err_law_unwitnessed() :
  ir_ok();

// ---- Pure contract self-test (returns 0 on full PASS, non-zero bitmask on failure) ----
fn ir_core_selftest(seed:int) -> int =
  let z = seed & 0 in
  let k1 = (ir_valid_kind(ir_kind_record() + z) == 1 && ir_valid_kind(ir_kind_view()) == 1 && ir_valid_kind(ir_kind_enum()) == 1 && ir_valid_kind(ir_kind_match()) == 1) ? 0 : 1 in
  let k2 = (ir_valid_kind(ir_kind_machine()) == 1 && ir_valid_kind(ir_kind_topology()) == 1 && ir_valid_kind(ir_kind_law()) == 1 && ir_valid_kind(ir_kind_witness()) == 1 && ir_valid_kind(ir_kind_effect()) == 1 && ir_valid_kind(ir_kind_seccomp()) == 1) ? 0 : 2 in
  let k3 = (ir_valid_kind(0) == 0 && ir_valid_kind(11) == 0 && ir_valid_node(99, 1, 2) == ir_err_unknown_kind()) ? 0 : 4 in
  let k4 = (ir_valid_node(ir_kind_record(), 0 - 1, 2) == ir_err_bad_node_id() && ir_valid_node(ir_kind_record(), 1, 7) == ir_err_bad_arity() && ir_valid_node(ir_kind_seccomp(), 42, 6) == ir_ok()) ? 0 : 8 in
  let k5 = (ir_is_data_kind(ir_kind_match()) == 1 && ir_is_data_kind(ir_kind_machine()) == 0 && ir_is_semantic_kind(ir_kind_topology()) == 1 && ir_is_semantic_kind(ir_kind_enum()) == 0) ? 0 : 16 in
  let s1 = (ir_ssa_check_def(1, 0, 0, 4) == ir_ok() && ir_ssa_check_def(1, 1, 0, 4) == ir_err_ssa_dup_def() && ir_ssa_check_def(0, 0, 0, 4) == ir_err_bad_node_id()) ? 0 : 32 in
  let s2 = (ir_ssa_check_use(2, 5, 1, 3) == ir_ok() && ir_ssa_check_use(5, 2, 1, 3) == ir_err_ssa_use_before_def() && ir_ssa_check_use(2, 5, 4, 3) == ir_err_ssa_use_before_def()) ? 0 : 64 in
  let s3 = (ir_ssa_check_phi(3, 2, 2) == ir_ok() && ir_ssa_check_phi(3, 2, 3) == ir_err_ssa_bad_phi()) ? 0 : 128 in
  let r1 = (ir_region_check(0, 1024, 16, 0 - 1) == ir_ok() && ir_region_check(2, 4096, 64, 0) == ir_ok() && ir_region_check(256, 1024, 16, 0) == ir_err_region_limit()) ? 0 : 256 in
  let r2 = (ir_region_check(1, 1024, 3, 0) == ir_err_region_limit() && ir_region_check(1, 1024, 16, 2) == ir_err_region_escape()) ? 0 : 512 in
  let r3 = (ir_region_check_lifetime(2, 3) == ir_ok() && ir_region_check_lifetime(2, 1) == ir_err_region_escape()) ? 0 : 1024 in
  let r4 = (ir_region_check_disjoint(0, 16, 16, 16) == ir_ok() && ir_region_check_disjoint(0, 16, 12, 16) == ir_err_region_overlap()) ? 0 : 2048 in
  let e1 = (ir_effect_compatible(ir_eff_read() | ir_eff_write(), ir_eff_read()) == ir_ok() && ir_effect_compatible(ir_eff_read(), ir_eff_net()) == ir_err_effect_conflict() && ir_effect_compatible(256, ir_eff_pure()) == ir_err_effect_conflict()) ? 0 : 4096 in
  let e2 = (ir_seccomp_check_narrow(ir_eff_read() | ir_eff_fs(), ir_eff_read()) == ir_ok() && ir_seccomp_check_narrow(ir_eff_read(), ir_eff_read() | ir_eff_exec()) == ir_err_seccomp_widen()) ? 0 : 8192 in
  let l1 = (ir_law_check_witness(1, 3, 3) == ir_ok() && ir_law_check_witness(1, 0, 0) == ir_err_law_unwitnessed() && ir_law_check_witness(1, 3, 2) == ir_err_law_unwitnessed()) ? 0 : 16384 in
  let h1 = (ir_check_module_header(128, 64, 4, ir_eff_read() | ir_eff_write(), 5, 5) == ir_ok() && ir_check_module_header(128, 64, 4, ir_eff_read(), 5, 4) == ir_err_law_unwitnessed() && ir_check_module_header(128, 64, 300, ir_eff_pure(), 0, 0) == ir_err_region_limit()) ? 0 : 32768 in
  k1 | k2 | k3 | k4 | k5 | s1 | s2 | s3 | r1 | r2 | r3 | r4 | e1 | e2 | l1 | h1;

fn main(x:int) -> int = ir_core_selftest(x);
