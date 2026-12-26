// std/symbol_store.gs — Phase 3 symbol-native Merkle-DAG store contract (pure-GS, zero-libc).
// Defines deterministic symbol hashing/canonicalization, Merkle node & edge validation,
// CAS transaction validation, conflict detection, and gs query/patch CLI dispatch.
// Zero duplicate functions across std/*.gs, <= 6 parameters per function.
// Compiled & tested in /tmp/ only (Phase 0 moratorium: 0 .elf in Git).

// ---- Status & fail-closed error codes ----
fn symstore_ok() -> int = 0;
fn symstore_err_bad_kind() -> int = 301;
fn symstore_err_bad_hash() -> int = 302;
fn symstore_err_bad_arity() -> int = 303;
fn symstore_err_stale_cas() -> int = 304;
fn symstore_err_conflict_divergent() -> int = 305;
fn symstore_err_dangling_edge() -> int = 306;
fn symstore_err_cycle() -> int = 307;
fn symstore_err_effect_widen() -> int = 308;
fn symstore_err_bad_tx() -> int = 309;
fn symstore_err_bad_cli() -> int = 310;

// ---- Symbol node kinds (1..8) ----
fn symstore_kind_fn() -> int = 1;
fn symstore_kind_record() -> int = 2;
fn symstore_kind_enum() -> int = 3;
fn symstore_kind_view() -> int = 4;
fn symstore_kind_law() -> int = 5;
fn symstore_kind_witness() -> int = 6;
fn symstore_kind_effect() -> int = 7;
fn symstore_kind_module() -> int = 8;

// ---- Typed dependency edge kinds (1..6) ----
fn symstore_edge_call() -> int = 1;
fn symstore_edge_type() -> int = 2;
fn symstore_edge_region() -> int = 3;
fn symstore_edge_law() -> int = 4;
fn symstore_edge_witness() -> int = 5;
fn symstore_edge_effect() -> int = 6;

// ---- Limits & masks ----
fn symstore_hash_mod() -> int = 2147483647;
fn symstore_hash_mul() -> int = 65599;
fn symstore_max_arity() -> int = 6;
fn symstore_max_edges() -> int = 4096;
fn symstore_eff_all_mask() -> int = 127;

// ---- CLI op codes ----
fn symstore_op_query() -> int = 1;
fn symstore_op_patch() -> int = 2;
fn symstore_op_merge() -> int = 3;
fn symstore_op_root() -> int = 4;

// ---- Deterministic canonical mixing & hashing (overflow-safe mod M31) ----
fn symstore_norm_hash(x:int) -> int =
  let m = symstore_hash_mod() in
  let r = x % m in
  (r < 0) ? (r + m) : r;

fn symstore_mix_step(acc:int, val:int) -> int =
  let a = symstore_norm_hash(acc) in
  let v = symstore_norm_hash(val) in
  symstore_norm_hash((a * symstore_hash_mul()) + v + 17);

fn symstore_hash_symbol(kind:int, name_hash:int, arity:int, eff_mask:int, body_hash:int) -> int =
  let h0 = symstore_mix_step(216613626, kind) in
  let h1 = symstore_mix_step(h0, name_hash) in
  let h2 = symstore_mix_step(h1, arity) in
  let h3 = symstore_mix_step(h2, eff_mask) in
  let h4 = symstore_mix_step(h3, body_hash) in
  (h4 == 0) ? 1 : h4;

fn symstore_hash_edge(src_hash:int, dst_hash:int, edge_kind:int) -> int =
  let h0 = symstore_mix_step(131542391, edge_kind) in
  let h1 = symstore_mix_step(h0, src_hash) in
  let h2 = symstore_mix_step(h1, dst_hash) in
  (h2 == 0) ? 1 : h2;

// Order-independent Merkle pair fold: sorts (lo, hi) so commuting updates yield identical roots.
fn symstore_combine_pair(left_h:int, right_h:int) -> int =
  let a = symstore_norm_hash(left_h) in
  let b = symstore_norm_hash(right_h) in
  let lo = (a <= b) ? a : b in
  let hi = (a <= b) ? b : a in
  let h0 = symstore_mix_step(911382323, lo) in
  let h1 = symstore_mix_step(h0, hi) in
  (h1 == 0) ? 1 : h1;

// ---- Kind, hash, node & edge validators ----
fn symstore_valid_node_kind(k:int) -> int =
  (k >= symstore_kind_fn() && k <= symstore_kind_module()) ? 1 : 0;

fn symstore_valid_edge_kind(k:int) -> int =
  (k >= symstore_edge_call() && k <= symstore_edge_effect()) ? 1 : 0;

fn symstore_valid_hash(h:int) -> int =
  (h > 0 && h < symstore_hash_mod()) ? 1 : 0;

fn symstore_encode_node_header(kind:int, arity:int, eff_mask:int, edge_count:int) -> int =
  (symstore_valid_node_kind(kind) == 0) ? symstore_err_bad_kind() :
  (arity < 0 || arity > symstore_max_arity() || edge_count < 0 || edge_count > symstore_max_edges()) ? symstore_err_bad_arity() :
  (eff_mask < 0 || (eff_mask & symstore_eff_all_mask()) != eff_mask) ? symstore_err_effect_widen() :
  (kind * 16777216) + (arity * 1048576) + (eff_mask * 4096) + edge_count;

fn symstore_validate_node(kind:int, sym_hash:int, arity:int, eff_mask:int, edge_count:int) -> int =
  (symstore_valid_node_kind(kind) == 0) ? symstore_err_bad_kind() :
  (symstore_valid_hash(sym_hash) == 0) ? symstore_err_bad_hash() :
  (arity < 0 || arity > symstore_max_arity() || edge_count < 0 || edge_count > symstore_max_edges()) ? symstore_err_bad_arity() :
  (eff_mask < 0 || (eff_mask & symstore_eff_all_mask()) != eff_mask) ? symstore_err_effect_widen() :
  symstore_ok();

fn symstore_validate_edge(src_hash:int, dst_hash:int, edge_kind:int) -> int =
  (symstore_valid_edge_kind(edge_kind) == 0) ? symstore_err_bad_kind() :
  (symstore_valid_hash(src_hash) == 0 || symstore_valid_hash(dst_hash) == 0) ? symstore_err_dangling_edge() :
  (src_hash == dst_hash) ? symstore_err_cycle() :
  symstore_ok();

// ---- CAS, effect narrowing & transaction validation ----
fn symstore_check_cas(cur_hash:int, expect_hash:int, new_hash:int) -> int =
  (symstore_valid_hash(cur_hash) == 0 || symstore_valid_hash(expect_hash) == 0 || symstore_valid_hash(new_hash) == 0) ? symstore_err_bad_hash() :
  (cur_hash != expect_hash) ? symstore_err_stale_cas() :
  symstore_ok();

fn symstore_check_effect_narrow(old_mask:int, new_mask:int) -> int =
  (old_mask < 0 || new_mask < 0) ? symstore_err_effect_widen() :
  ((old_mask & symstore_eff_all_mask()) != old_mask || (new_mask & symstore_eff_all_mask()) != new_mask) ? symstore_err_effect_widen() :
  ((new_mask & old_mask) == new_mask) ? symstore_ok() :
  symstore_err_effect_widen();

fn symstore_validate_tx(base_root:int, cur_root:int, target_sym:int, expect_hash:int, new_hash:int, flags:int) -> int =
  (flags != 0) ? symstore_err_bad_tx() :
  (symstore_valid_hash(target_sym) == 0) ? symstore_err_bad_hash() :
  symstore_check_cas(cur_root, base_root, new_hash) != symstore_ok() ? symstore_err_stale_cas() :
  (symstore_valid_hash(expect_hash) == 0) ? symstore_err_bad_hash() :
  symstore_ok();

// ---- Conflict detection & deterministic merge ----
fn symstore_detect_conflict(sym_a:int, old_a:int, new_a:int, sym_b:int, old_b:int, new_b:int) -> int =
  (symstore_valid_hash(sym_a) == 0 || symstore_valid_hash(sym_b) == 0) ? symstore_err_bad_hash() :
  (sym_a != sym_b) ? symstore_ok() :
  (new_a == new_b) ? symstore_ok() :
  (old_a == old_b) ? symstore_err_conflict_divergent() :
  symstore_err_stale_cas();

fn symstore_merge_pair_root(base_root:int, h_a:int, h_b:int) -> int =
  let delta = symstore_combine_pair(h_a, h_b) in
  symstore_combine_pair(base_root, delta);

fn symstore_can_commit(tx_err:int, conflict_err:int, cycle_flag:int, eff_err:int) -> int =
  (tx_err != symstore_ok()) ? tx_err :
  (conflict_err != symstore_ok()) ? conflict_err :
  (cycle_flag != 0) ? symstore_err_cycle() :
  (eff_err != symstore_ok()) ? eff_err :
  symstore_ok();

// ---- CLI dispatch validation for gs query / gs patch ----
fn symstore_cli_check(op:int, arg_count:int, flags:int, store_ready:int) -> int =
  (store_ready == 0) ? symstore_err_bad_cli() :
  (flags != 0) ? symstore_err_bad_tx() :
  (op == symstore_op_query()) ? ((arg_count >= 1) ? symstore_ok() : symstore_err_bad_cli()) :
  (op == symstore_op_patch()) ? ((arg_count >= 3) ? symstore_ok() : symstore_err_bad_cli()) :
  (op == symstore_op_merge()) ? ((arg_count >= 2) ? symstore_ok() : symstore_err_bad_cli()) :
  (op == symstore_op_root()) ? ((arg_count == 0) ? symstore_ok() : symstore_err_bad_cli()) :
  symstore_err_bad_cli();

// ---- Pure contract self-test (returns 0 on PASS, non-zero bitmask on failure) ----
fn symstore_selftest(seed:int) -> int =
  let z = seed & 0 in
  let h1 = symstore_hash_symbol(symstore_kind_fn() + z, 1001, 2, 1, 5005) in
  let h2 = symstore_hash_symbol(symstore_kind_fn(), 1001, 2, 1, 5005) in
  let h3 = symstore_hash_symbol(symstore_kind_fn(), 1002, 2, 1, 5006) in
  let e1 = symstore_hash_edge(h1, h3, symstore_edge_call()) in
  let t1 = (symstore_valid_hash(h1) == 1 && h1 == h2 && h1 != h3 && symstore_valid_hash(e1) == 1) ? 0 : 1 in
  let t2 = (symstore_combine_pair(h1, h3) == symstore_combine_pair(h3, h1)) ? 0 : 2 in
  let t3 = (symstore_merge_pair_root(777, h1, h3) == symstore_merge_pair_root(777, h3, h1)) ? 0 : 4 in
  let t4 = (symstore_validate_node(symstore_kind_fn(), h1, 2, 3, 4) == 0 && symstore_validate_node(99, h1, 2, 0, 0) == 301 && symstore_validate_node(1, 0, 2, 0, 0) == 302 && symstore_validate_node(1, h1, 7, 0, 0) == 303) ? 0 : 8 in
  let t5 = (symstore_validate_edge(h1, h3, symstore_edge_call()) == 0 && symstore_validate_edge(h1, h1, symstore_edge_call()) == 307 && symstore_validate_edge(h1, 0, symstore_edge_call()) == 306) ? 0 : 16 in
  let t6 = (symstore_check_cas(h1, h1, h3) == 0 && symstore_check_cas(h1, h3, h2) == 304) ? 0 : 32 in
  let t7 = (symstore_check_effect_narrow(3, 1) == 0 && symstore_check_effect_narrow(1, 17) == 308) ? 0 : 64 in
  let t8 = (symstore_validate_tx(10, 10, h1, h1, h3, 0) == 0 && symstore_validate_tx(10, 11, h1, h1, h3, 0) == 304 && symstore_validate_tx(10, 10, h1, h1, h3, 1) == 309) ? 0 : 128 in
  let t9 = (symstore_detect_conflict(h1, 10, 20, h3, 10, 30) == 0 && symstore_detect_conflict(h1, 10, 20, h1, 10, 20) == 0 && symstore_detect_conflict(h1, 10, 20, h1, 10, 30) == 305 && symstore_detect_conflict(h1, 10, 20, h1, 11, 30) == 304) ? 0 : 256 in
  let t10 = (symstore_can_commit(0, 0, 0, 0) == 0 && symstore_can_commit(0, 305, 0, 0) == 305 && symstore_can_commit(0, 0, 1, 0) == 307 && symstore_can_commit(0, 0, 0, 308) == 308) ? 0 : 512 in
  let t11 = (symstore_cli_check(symstore_op_query(), 1, 0, 1) == 0 && symstore_cli_check(symstore_op_patch(), 3, 0, 1) == 0 && symstore_cli_check(symstore_op_patch(), 2, 0, 1) == 310 && symstore_cli_check(99, 1, 0, 1) == 310) ? 0 : 1024 in
  t1 | t2 | t3 | t4 | t5 | t6 | t7 | t8 | t9 | t10 | t11;

fn main(x:int) -> int = symstore_selftest(x);
