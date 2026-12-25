// Pure-GS physical SSA codegen cost, overlap, target admission & candidate ranking core
// Extracted from gs-code/src/native-physical-codegen.mjs (15,020 B, 209 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: pc_thumb_cost(instructions, stack_reads, stack_writes, physical_loads, physical_stores)
//   1: pc_target_cost(target_id, frame_cost, physical_loads, physical_stores)
//   2: pc_overlap(a, n, b, m)
//   3: pc_bytes_valid(byte_len)
//   4: pc_target_admissible(mem_addr_bits, abi_addr_width, param_count, abi_arg_count)
//   5: pc_commutative_reverse(is_comm, inputs_len, dies_a, dies_b, reg_b, result_reg)
//   6: pc_dst_select(is_result, avail_r0, dies_a, has_b, dies_b)
//   7: pc_thumb_page_base_needed(addr_page_base, prev_base)
//   8: pc_thumb_const_instrs(halfwords)
//   9: pc_candidate_compare(cost_a, len_a, stk_a, cost_b, len_b, stk_b)
//  10: pc_variant_count(optimize)
//  11: pc_placement_ok(code_ok, stack_align_ok, ret_ram_ok, ret_disjoint, stk_ram_ok, stk_disjoint)

fn pc_thumb_cost(instrs: int, sreads: int, swrites: int, ploads: int, pstores: int) -> int =
  instrs + sreads + swrites + ploads + pstores;

fn pc_target_cost(target_id: int, frame_cost: int, ploads: int, pstores: int) -> int =
  (target_id == 0) ? (frame_cost + ploads + pstores) :
  ((target_id == 1 || target_id == 2) ? frame_cost : -1);

fn pc_overlap(a: int, n: int, b: int, m: int) -> int =
  (a < b + m && b < a + n) ? 1 : 0;

fn pc_bytes_valid(byte_len: int) -> int =
  (byte_len > 0 && byte_len <= 65536) ? 1 : 0;

fn pc_target_admissible(mem_bits: int, abi_width: int, param_len: int, abi_args: int) -> int =
  (mem_bits <= abi_width && param_len <= abi_args) ? 1 : 0;

fn pc_commutative_reverse(is_comm: int, in_len: int, dies_a: int, dies_b: int, reg_b: int, res_reg: int) -> int =
  (is_comm == 1 && in_len == 2 && dies_b == 1 && (dies_a == 0 || reg_b == res_reg)) ? 1 : 0;

fn pc_dst_select(is_result: int, avail_r0: int, dies_a: int, has_b: int, dies_b: int) -> int =
  (is_result == 1 && avail_r0 == 1) ? 0 :
  ((dies_a == 1) ? 1 :
  ((has_b == 1 && dies_b == 1) ? 2 : 3));

fn pc_thumb_page_base_needed(addr_page_base: int, prev_base: int) -> int =
  (addr_page_base != prev_base) ? 1 : 0;

fn pc_thumb_const_instrs(halfwords: int) -> int =
  (halfwords == 1) ? 1 :
  ((halfwords == 2) ? 1 :
  ((halfwords == 4) ? 2 : 0));

fn pc_candidate_compare(cost_a: int, len_a: int, stk_a: int, cost_b: int, len_b: int, stk_b: int) -> int =
  (cost_a < cost_b) ? -1 :
  ((cost_a > cost_b) ? 1 :
  ((len_a < len_b) ? -1 :
  ((len_a > len_b) ? 1 :
  ((stk_a < stk_b) ? -1 :
  ((stk_a > stk_b) ? 1 : 0)))));

fn pc_variant_count(optimize: int) -> int =
  (optimize == 1) ? 8 : 2;

fn pc_placement_ok(code_ok: int, stack_align_ok: int, ret_ram_ok: int, ret_disjoint: int, stk_ram_ok: int, stk_disjoint: int) -> int =
  (code_ok == 1 && stack_align_ok == 1 && ret_ram_ok == 1 && ret_disjoint == 1 && stk_ram_ok == 1 && stk_disjoint == 1) ? 1 : 0;

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? pc_thumb_cost(s1, s2, s3, s4, s5) :
  ((op == 1) ? pc_target_cost(s1, s2, s3, s4) :
  ((op == 2) ? pc_overlap(s1, s2, s3, s4) :
  ((op == 3) ? pc_bytes_valid(s1) :
  ((op == 4) ? pc_target_admissible(s1, s2, s3, s4) :
  ((op == 5) ? pc_commutative_reverse(s1, s2, s3, s4, s5, s6) :
  ((op == 6) ? pc_dst_select(s1, s2, s3, s4, s5) :
  ((op == 7) ? pc_thumb_page_base_needed(s1, s2) :
  ((op == 8) ? pc_thumb_const_instrs(s1) :
  ((op == 9) ? pc_candidate_compare(s1, s2, s3, s4, s5, s6) :
  ((op == 10) ? pc_variant_count(s1) :
  ((op == 11) ? pc_placement_ok(s1, s2, s3, s4, s5, s6) : -1)))))))))));
