// std/symbol_store.gs — Phase 3 symbol-native 64-shard Merkle-DAG store contract (pure-GS, zero-libc).
// Defines deterministic symbol hashing/canonicalization, 64-shard routing, canonical shard lock ordering,
// txlog record validation & replay monotonicity, Merkle node & edge validation, CAS transaction checks,
// conflict detection, and gs query/patch CLI dispatch.
// Zero duplicate functions across std/*.gs, <= 6 parameters per function.
// Compiled & tested in <tmp>/ only (Phase 0 moratorium: 0 .elf in Git).

// ---- Status & fail-closed error codes ----
/// CAS symbol store: symstore err bad kind. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_err_bad_kind() -> int = 301;
/// CAS symbol store: symstore err bad hash. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_err_bad_hash() -> int = 302;
/// CAS symbol store: symstore err bad arity. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_err_bad_arity() -> int = 303;
/// CAS symbol store: symstore err stale cas. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_err_stale_cas() -> int = 304;
/// CAS symbol store: symstore err conflict divergent. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_err_conflict_divergent() -> int = 305;
/// CAS symbol store: symstore err dangling edge. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_err_dangling_edge() -> int = 306;
/// CAS symbol store: symstore err cycle. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_err_cycle() -> int = 307;
/// CAS symbol store: symstore err effect widen. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_err_effect_widen() -> int = 308;
/// CAS symbol store: symstore err bad tx. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_err_bad_tx() -> int = 309;
/// CAS symbol store: symstore err bad cli. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_err_bad_cli() -> int = 310;
/// CAS symbol store: symstore err bad shard. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_err_bad_shard() -> int = 311;
/// CAS symbol store: symstore err bad lock order. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_err_bad_lock_order() -> int = 312;
/// CAS symbol store: symstore err txlog replay. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_err_txlog_replay() -> int = 313;

// ---- Symbol node kinds (1..8) ----
/// CAS symbol store: symstore hash mul. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_hash_mul() -> int = 65599;
/// CAS symbol store: symstore norm hash. params: (x:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_norm_hash(x:int) -> int =
  let m = 2147483647 in
  let r = x % m in
  (r < 0) ? (r + m) : r;

/// CAS symbol store: symstore mix step. params: (acc:int, val:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_mix_step(acc:int, val:int) -> int =
  let a = symstore_norm_hash(acc) in
  let v = symstore_norm_hash(val) in
  symstore_norm_hash((a * symstore_hash_mul()) + v + 17);

/// CAS symbol store: symstore hash symbol. params: (kind:int, name_hash:int, arity:int, eff_mask:int, body_hash:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_hash_symbol(kind:int, name_hash:int, arity:int, eff_mask:int, body_hash:int) -> int =
  let h0 = symstore_mix_step(216613626, kind) in
  let h1 = symstore_mix_step(h0, name_hash) in
  let h2 = symstore_mix_step(h1, arity) in
  let h3 = symstore_mix_step(h2, eff_mask) in
  let h4 = symstore_mix_step(h3, body_hash) in
  (h4 == 0) ? 1 : h4;

/// CAS symbol store: symstore hash edge. params: (src_hash:int, dst_hash:int, edge_kind:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_hash_edge(src_hash:int, dst_hash:int, edge_kind:int) -> int =
  let h0 = symstore_mix_step(131542391, edge_kind) in
  let h1 = symstore_mix_step(h0, src_hash) in
  let h2 = symstore_mix_step(h1, dst_hash) in
  (h2 == 0) ? 1 : h2;

// Order-independent Merkle pair fold: sorts (lo, hi) so commuting updates yield identical roots.
/// CAS symbol store: symstore combine pair. params: (left_h:int, right_h:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_combine_pair(left_h:int, right_h:int) -> int =
  let a = symstore_norm_hash(left_h) in
  let b = symstore_norm_hash(right_h) in
  let lo = (a <= b) ? a : b in
  let hi = (a <= b) ? b : a in
  let h0 = symstore_mix_step(911382323, lo) in
  let h1 = symstore_mix_step(h0, hi) in
  (h1 == 0) ? 1 : h1;

// ---- 64-shard routing, lock ordering & deterministic txlog validation ----
/// CAS symbol store: sym shard id. params: (sym_id:int); returns `int` (pure/deterministic contract; check caller bounds).
fn sym_shard_id(sym_id:int) -> int =
  let sc = 64 in
  let r = sym_id % sc in
  (r < 0) ? (r + sc) : r;

/// CAS symbol store: symstore valid shard id. params: (shard_id:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_valid_shard_id(shard_id:int) -> int =
  (shard_id >= 0 && shard_id < 64) ? 1 : 0;

/// CAS symbol store: symstore shard lock first. params: (shard_a:int, shard_b:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_shard_lock_first(shard_a:int, shard_b:int) -> int =
  (symstore_valid_shard_id(shard_a) == 0 || symstore_valid_shard_id(shard_b) == 0) ? symstore_err_bad_shard() :
  (shard_a <= shard_b) ? shard_a : shard_b;

/// CAS symbol store: symstore shard lock second. params: (shard_a:int, shard_b:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_shard_lock_second(shard_a:int, shard_b:int) -> int =
  (symstore_valid_shard_id(shard_a) == 0 || symstore_valid_shard_id(shard_b) == 0) ? symstore_err_bad_shard() :
  (shard_a <= shard_b) ? shard_b : shard_a;

/// CAS symbol store: symstore check lock order. params: (held_shard:int, next_shard:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_check_lock_order(held_shard:int, next_shard:int) -> int =
  (symstore_valid_shard_id(held_shard) == 0 || symstore_valid_shard_id(next_shard) == 0) ? symstore_err_bad_shard() :
  (held_shard < next_shard) ? 0 :
  symstore_err_bad_lock_order();

/// CAS symbol store: symstore txlog hash. params: (shard_id:int, seq:int, tx_hash:int, new_root:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_txlog_hash(shard_id:int, seq:int, tx_hash:int, new_root:int) -> int =
  let h0 = symstore_mix_step(334214459, shard_id) in
  let h1 = symstore_mix_step(h0, seq) in
  let h2 = symstore_mix_step(h1, tx_hash) in
  let h3 = symstore_mix_step(h2, new_root) in
  (h3 == 0) ? 1 : h3;

/// CAS symbol store: symstore validate txlog record. params: (shard_id:int, seq:int, prev_seq:int, tx_hash:int, base_root:int, new_root:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_validate_txlog_record(shard_id:int, seq:int, prev_seq:int, tx_hash:int, base_root:int, new_root:int) -> int =
  (symstore_valid_shard_id(shard_id) == 0) ? symstore_err_bad_shard() :
  (symstore_valid_hash(tx_hash) == 0 || symstore_valid_hash(base_root) == 0 || symstore_valid_hash(new_root) == 0) ? symstore_err_bad_hash() :
  (prev_seq < 0 || seq != prev_seq + 1) ? symstore_err_txlog_replay() :
  0;

/// CAS symbol store: symstore replay step ok. params: (prev_seq:int, next_seq:int, prev_root:int, rec_base_root:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_replay_step_ok(prev_seq:int, next_seq:int, prev_root:int, rec_base_root:int) -> int =
  (prev_seq < 0 || next_seq != prev_seq + 1) ? symstore_err_txlog_replay() :
  (prev_root != rec_base_root) ? symstore_err_stale_cas() :
  0;

// ---- Kind, hash, node & edge validators ----
/// CAS symbol store: symstore valid node kind. params: (k:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_valid_node_kind(k:int) -> int =
  (k >= 1 && k <= 8) ? 1 : 0;

/// CAS symbol store: symstore valid edge kind. params: (k:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_valid_edge_kind(k:int) -> int =
  (k >= 1 && k <= 6) ? 1 : 0;

/// CAS symbol store: symstore valid hash. params: (h:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_valid_hash(h:int) -> int =
  (h > 0 && h < 2147483647) ? 1 : 0;

/// CAS symbol store: symstore encode node header. params: (kind:int, arity:int, eff_mask:int, edge_count:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_encode_node_header(kind:int, arity:int, eff_mask:int, edge_count:int) -> int =
  (symstore_valid_node_kind(kind) == 0) ? symstore_err_bad_kind() :
  (arity < 0 || arity > 6 || edge_count < 0 || edge_count > 4096) ? symstore_err_bad_arity() :
  (eff_mask < 0 || (eff_mask & 127) != eff_mask) ? symstore_err_effect_widen() :
  (kind * 16777216) + (arity * 1048576) + (eff_mask * 4096) + edge_count;

/// CAS symbol store: symstore validate node. params: (kind:int, sym_hash:int, arity:int, eff_mask:int, edge_count:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_validate_node(kind:int, sym_hash:int, arity:int, eff_mask:int, edge_count:int) -> int =
  (symstore_valid_node_kind(kind) == 0) ? symstore_err_bad_kind() :
  (symstore_valid_hash(sym_hash) == 0) ? symstore_err_bad_hash() :
  (arity < 0 || arity > 6 || edge_count < 0 || edge_count > 4096) ? symstore_err_bad_arity() :
  (eff_mask < 0 || (eff_mask & 127) != eff_mask) ? symstore_err_effect_widen() :
  0;

/// CAS symbol store: symstore validate edge. params: (src_hash:int, dst_hash:int, edge_kind:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_validate_edge(src_hash:int, dst_hash:int, edge_kind:int) -> int =
  (symstore_valid_edge_kind(edge_kind) == 0) ? symstore_err_bad_kind() :
  (symstore_valid_hash(src_hash) == 0 || symstore_valid_hash(dst_hash) == 0) ? symstore_err_dangling_edge() :
  (src_hash == dst_hash) ? symstore_err_cycle() :
  0;

// ---- CAS, effect narrowing & transaction validation ----
/// CAS symbol store: symstore check cas. params: (cur_hash:int, expect_hash:int, new_hash:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_check_cas(cur_hash:int, expect_hash:int, new_hash:int) -> int =
  (symstore_valid_hash(cur_hash) == 0 || symstore_valid_hash(expect_hash) == 0 || symstore_valid_hash(new_hash) == 0) ? symstore_err_bad_hash() :
  (cur_hash != expect_hash) ? symstore_err_stale_cas() :
  0;

/// CAS symbol store: symstore check effect narrow. params: (old_mask:int, new_mask:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_check_effect_narrow(old_mask:int, new_mask:int) -> int =
  (old_mask < 0 || new_mask < 0) ? symstore_err_effect_widen() :
  ((old_mask & 127) != old_mask || (new_mask & 127) != new_mask) ? symstore_err_effect_widen() :
  ((new_mask & old_mask) == new_mask) ? 0 :
  symstore_err_effect_widen();

/// CAS symbol store: symstore validate tx. params: (base_root:int, cur_root:int, target_sym:int, expect_hash:int, new_hash:int, flags:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_validate_tx(base_root:int, cur_root:int, target_sym:int, expect_hash:int, new_hash:int, flags:int) -> int =
  (flags != 0) ? symstore_err_bad_tx() :
  (symstore_valid_hash(target_sym) == 0) ? symstore_err_bad_hash() :
  symstore_check_cas(cur_root, base_root, new_hash) != 0 ? symstore_err_stale_cas() :
  (symstore_valid_hash(expect_hash) == 0) ? symstore_err_bad_hash() :
  0;

// ---- Conflict detection & deterministic merge ----
/// CAS symbol store: symstore detect conflict. params: (sym_a:int, old_a:int, new_a:int, sym_b:int, old_b:int, new_b:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_detect_conflict(sym_a:int, old_a:int, new_a:int, sym_b:int, old_b:int, new_b:int) -> int =
  (symstore_valid_hash(sym_a) == 0 || symstore_valid_hash(sym_b) == 0) ? symstore_err_bad_hash() :
  (sym_a != sym_b) ? 0 :
  (new_a == new_b) ? 0 :
  (old_a == old_b) ? symstore_err_conflict_divergent() :
  symstore_err_stale_cas();

/// CAS symbol store: symstore merge pair root. params: (base_root:int, h_a:int, h_b:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_merge_pair_root(base_root:int, h_a:int, h_b:int) -> int =
  let delta = symstore_combine_pair(h_a, h_b) in
  symstore_combine_pair(base_root, delta);

/// CAS symbol store: symstore can commit. params: (tx_err:int, conflict_err:int, cycle_flag:int, eff_err:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_can_commit(tx_err:int, conflict_err:int, cycle_flag:int, eff_err:int) -> int =
  (tx_err != 0) ? tx_err :
  (conflict_err != 0) ? conflict_err :
  (cycle_flag != 0) ? symstore_err_cycle() :
  (eff_err != 0) ? eff_err :
  0;

// ---- CLI dispatch validation for gs query / gs patch ----
/// CAS symbol store: symstore cli check. params: (op:int, arg_count:int, flags:int, store_ready:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_cli_check(op:int, arg_count:int, flags:int, store_ready:int) -> int =
  (store_ready == 0) ? symstore_err_bad_cli() :
  (flags != 0) ? symstore_err_bad_tx() :
  (op == 1) ? ((arg_count >= 1) ? 0 : symstore_err_bad_cli()) :
  (op == 2) ? ((arg_count >= 3) ? 0 : symstore_err_bad_cli()) :
  (op == 3) ? ((arg_count >= 2) ? 0 : symstore_err_bad_cli()) :
  (op == 4) ? ((arg_count == 0) ? 0 : symstore_err_bad_cli()) :
  symstore_err_bad_cli();

// ---- Pure contract self-test (returns 0 on PASS, non-zero bitmask on failure) ----
/// CAS symbol store: symstore selftest. params: (seed:int); returns `int` (pure/deterministic contract; check caller bounds).
fn symstore_selftest(seed:int) -> int =
  let z = seed & 0 in
  let h1 = symstore_hash_symbol(1 + z, 1001, 2, 1, 5005) in
  let h2 = symstore_hash_symbol(1, 1001, 2, 1, 5005) in
  let h3 = symstore_hash_symbol(1, 1002, 2, 1, 5006) in
  let e1 = symstore_hash_edge(h1, h3, 1) in
  let t1 = (symstore_valid_hash(h1) == 1 && h1 == h2 && h1 != h3 && symstore_valid_hash(e1) == 1) ? 0 : 1 in
  let t2 = (symstore_combine_pair(h1, h3) == symstore_combine_pair(h3, h1)) ? 0 : 2 in
  let t3 = (symstore_merge_pair_root(777, h1, h3) == symstore_merge_pair_root(777, h3, h1)) ? 0 : 4 in
  let t4 = (symstore_validate_node(1, h1, 2, 3, 4) == 0 && symstore_validate_node(99, h1, 2, 0, 0) == 301 && symstore_validate_node(1, 0, 2, 0, 0) == 302 && symstore_validate_node(1, h1, 7, 0, 0) == 303) ? 0 : 8 in
  let t5 = (symstore_validate_edge(h1, h3, 1) == 0 && symstore_validate_edge(h1, h1, 1) == 307 && symstore_validate_edge(h1, 0, 1) == 306) ? 0 : 16 in
  let t6 = (symstore_check_cas(h1, h1, h3) == 0 && symstore_check_cas(h1, h3, h2) == 304) ? 0 : 32 in
  let t7 = (symstore_check_effect_narrow(3, 1) == 0 && symstore_check_effect_narrow(1, 17) == 308) ? 0 : 64 in
  let t8 = (symstore_validate_tx(10, 10, h1, h1, h3, 0) == 0 && symstore_validate_tx(10, 11, h1, h1, h3, 0) == 304 && symstore_validate_tx(10, 10, h1, h1, h3, 1) == 309) ? 0 : 128 in
  let t9 = (symstore_detect_conflict(h1, 10, 20, h3, 10, 30) == 0 && symstore_detect_conflict(h1, 10, 20, h1, 10, 20) == 0 && symstore_detect_conflict(h1, 10, 20, h1, 10, 30) == 305 && symstore_detect_conflict(h1, 10, 20, h1, 11, 30) == 304) ? 0 : 256 in
  let t10 = (symstore_can_commit(0, 0, 0, 0) == 0 && symstore_can_commit(0, 305, 0, 0) == 305 && symstore_can_commit(0, 0, 1, 0) == 307 && symstore_can_commit(0, 0, 0, 308) == 308) ? 0 : 512 in
  let t11 = (symstore_cli_check(1, 1, 0, 1) == 0 && symstore_cli_check(2, 3, 0, 1) == 0 && symstore_cli_check(2, 2, 0, 1) == 310 && symstore_cli_check(99, 1, 0, 1) == 310) ? 0 : 1024 in
  let t12 = (sym_shard_id(0) == 0 && sym_shard_id(64) == 0 && sym_shard_id(65) == 1 && sym_shard_id(127) == 63 && sym_shard_id(0 - 1) == 63 && symstore_valid_shard_id(63) == 1 && symstore_valid_shard_id(64) == 0) ? 0 : 2048 in
  let t13 = (symstore_shard_lock_first(12, 3) == 3 && symstore_shard_lock_second(12, 3) == 12 && symstore_check_lock_order(3, 12) == 0 && symstore_check_lock_order(12, 3) == 312 && symstore_check_lock_order(5, 5) == 312 && symstore_check_lock_order(64, 1) == 311) ? 0 : 4096 in
  let t14 = (symstore_validate_txlog_record(7, 2, 1, h1, h2, h3) == 0 && symstore_validate_txlog_record(64, 2, 1, h1, h2, h3) == 311 && symstore_validate_txlog_record(7, 2, 2, h1, h2, h3) == 313 && symstore_replay_step_ok(1, 2, h1, h1) == 0 && symstore_replay_step_ok(2, 2, h1, h1) == 313 && symstore_replay_step_ok(1, 2, h1, h3) == 304 && symstore_valid_hash(symstore_txlog_hash(7, 2, h1, h3)) == 1) ? 0 : 8192 in
  t1 | t2 | t3 | t4 | t5 | t6 | t7 | t8 | t9 | t10 | t11 | t12 | t13 | t14;

/// CAS symbol store: main. params: (x:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(pure) fn main(x:int) -> int = symstore_selftest(x);
