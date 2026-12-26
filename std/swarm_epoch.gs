// std/swarm_epoch.gs — 256-shard lock-free OCC & deterministic group-commit epoch primitives
// Designed for 1,000+ concurrent agents operating canonically in one workspace via symbol commits.
// Pure-GS zero-libc: zero syscalls, zero division/modulo (bitmask sharding), max 6 args per fn.

/// [swarm epoch] swarm magic. Params: (none). Returns: int (negative/non-zero signals contract error).
fn swarm_magic() -> int = 1196644173;

/// [swarm epoch] swarm status committed. Params: (none). Returns: int (negative/non-zero signals contract error).
fn swarm_status_committed() -> int = 1;
/// [swarm epoch] swarm status idempotent. Params: (none). Returns: int (negative/non-zero signals contract error).
fn swarm_status_idempotent() -> int = 2;
/// [swarm epoch] swarm status conflict. Params: (none). Returns: int (negative/non-zero signals contract error).
fn swarm_status_conflict() -> int = 3;

/// [swarm epoch] swarm err bad magic. Params: (none). Returns: int (negative/non-zero signals contract error).
fn swarm_err_bad_magic() -> int = 601;
/// [swarm epoch] swarm err bad checksum. Params: (none). Returns: int (negative/non-zero signals contract error).
fn swarm_err_bad_checksum() -> int = 602;
/// [swarm epoch] swarm err zero new hash. Params: (none). Returns: int (negative/non-zero signals contract error).
fn swarm_err_zero_new_hash() -> int = 603;
/// [swarm epoch] swarm err no law proof. Params: (none). Returns: int (negative/non-zero signals contract error).
fn swarm_err_no_law_proof() -> int = 604;
/// [swarm epoch] swarm err effect violation. Params: (none). Returns: int (negative/non-zero signals contract error).
fn swarm_err_effect_violation() -> int = 605;

// O(1) power-of-two 256-shard routing by symbol ID (zero division/modulo).
/// [swarm epoch] swarm shard id. Params: (sym_id). Returns: int (negative/non-zero signals contract error).
fn swarm_shard_id(sym_id:int) -> int = sym_id & 255;

// 31-bit positive deterministic mixer for content-addressed intent & Merkle folding.
/// [swarm epoch] swarm norm31. Params: (x). Returns: int (negative/non-zero signals contract error).
fn swarm_norm31(x:int) -> int = x & 2147483647;

/// [swarm epoch] swarm mix. Params: (acc, v). Returns: int (negative/non-zero signals contract error).
fn swarm_mix(acc:int, v:int) -> int =
  let a = swarm_norm31(acc) in
  let b = swarm_norm31(v) in
  let m = swarm_norm31((a * 65599) + b + 17) in
  m == 0 ? 1 : m;

// Deterministic integrity checksum over a 64-byte agent intent frame.
/// [swarm epoch] swarm intent checksum. Params: (agent_id, sym_id, base_hash, new_hash, law_proof, eff_mask). Returns: int (negative/non-zero signals contract error).
fn swarm_intent_checksum(agent_id:int, sym_id:int, base_hash:int, new_hash:int, law_proof:int, eff_mask:int) -> int =
  let h1 = swarm_mix(216613626, agent_id) in
  let h2 = swarm_mix(h1, sym_id) in
  let h3 = swarm_mix(h2, base_hash) in
  let h4 = swarm_mix(h3, new_hash) in
  let h5 = swarm_mix(h4, law_proof) in
  swarm_mix(h5, eff_mask);

// Fail-closed pre-commit verification: magic, checksum, non-zero new_hash, law proof, effect policy.
/// [swarm epoch] swarm validate intent. Params: (magic, new_hash, law_proof, eff_mask, allowed_mask, csum_ok). Returns: int (negative/non-zero signals contract error).
fn swarm_validate_intent(magic:int, new_hash:int, law_proof:int, eff_mask:int, allowed_mask:int, csum_ok:int) -> int =
  magic != 1196644173 ? 601 :
  csum_ok == 0 ? 602 :
  new_hash <= 0 ? 603 :
  law_proof <= 0 ? 604 :
  (eff_mask < 0 || (eff_mask & allowed_mask) != eff_mask) ? 605 :
  0;

// Per-symbol Optimistic Concurrency Control (OCC) decision.
// Returns: 1=COMMITTED, 2=IDEMPOTENT (same target hash already live), 3=CONFLICT (stale base).
/// [swarm epoch] swarm occ decide. Params: (cur_hash, base_hash, new_hash). Returns: int (negative/non-zero signals contract error).
fn swarm_occ_decide(cur_hash:int, base_hash:int, new_hash:int) -> int =
  cur_hash == new_hash ? 2 :
  base_hash == cur_hash ? 1 :
  3;

// Deterministic per-shard Merkle fold on symbol commit.
/// [swarm epoch] swarm shard fold. Params: (prev_root, sym_id, new_hash, law_proof). Returns: int (negative/non-zero signals contract error).
fn swarm_shard_fold(prev_root:int, sym_id:int, new_hash:int, law_proof:int) -> int =
  let h1 = swarm_mix(prev_root == 0 ? 334214459 : prev_root, sym_id) in
  let h2 = swarm_mix(h1, new_hash) in
  swarm_mix(h2, law_proof);

// Deterministic epoch root chain across all 256 shards.
/// [swarm epoch] swarm epoch fold. Params: (prev_epoch_root, epoch_id, shard_id, shard_root). Returns: int (negative/non-zero signals contract error).
fn swarm_epoch_fold(prev_epoch_root:int, epoch_id:int, shard_id:int, shard_root:int) -> int =
  let h1 = swarm_mix(prev_epoch_root == 0 ? 911382323 : prev_epoch_root, epoch_id) in
  let h2 = swarm_mix(h1, shard_id) in
  swarm_mix(h2, shard_root);

// Canonical strict-weak-order comparator for OS-order-independent deterministic sorting.
// Orders by (sym_id, new_hash, agent_id).
/// [swarm epoch] swarm key lt. Params: (sym_a, new_a, agent_a, sym_b, new_b, agent_b). Returns: int (negative/non-zero signals contract error).
fn swarm_key_lt(sym_a:int, new_a:int, agent_a:int, sym_b:int, new_b:int, agent_b:int) -> int =
  sym_a != sym_b ? (sym_a < sym_b ? 1 : 0) :
  new_a != new_b ? (new_a < new_b ? 1 : 0) :
  (agent_a < agent_b ? 1 : 0);
