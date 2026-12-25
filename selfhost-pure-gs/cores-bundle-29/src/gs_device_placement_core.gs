// Pure-GS device memory placement capacity, transfer cost, beam pruning & replay invariant core
// Extracted from gs-code/src/native-device-placement.mjs (14,158 B, 245 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: dp_domain_valid(cap, pinned)
//   1: dp_link_valid(from_id, to_id)
//   2: dp_transfer_cost(latency_ns, ns_per_byte, bytes)
//   3: dp_cost_model_ready(extents_size, all_positive)
//   4: dp_reserve_ok(current_mem, bytes, capacity)
//   5: dp_peak_update(old_peak, new_mem)
//   6: dp_engine_usable(available, policy_match)
//   7: dp_release_replica_ok(replica_count)
//   8: dp_max_states_valid(max_states)
//   9: dp_state_compare(ns_a, copy_a, ns_b, copy_b)
//  10: dp_beam_pruned(states_len, max_states)
//  11: dp_prune_dead_eligible(last_use, step_idx)

fn dp_domain_valid(cap: int, pinned: int) -> int =
  (pinned <= cap) ? 1 : 0;

fn dp_link_valid(from_id: int, to_id: int) -> int =
  (from_id != to_id) ? 1 : 0;

fn dp_transfer_cost(latency_ns: int, ns_per_byte: int, bytes: int) -> int =
  latency_ns + ns_per_byte * bytes;

fn dp_cost_model_ready(extents_size: int, all_positive: int) -> int =
  (extents_size >= 6 && all_positive == 1) ? 1 : 0;

fn dp_reserve_ok(current_mem: int, bytes: int, capacity: int) -> int =
  (current_mem + bytes <= capacity) ? 1 : 0;

fn dp_peak_update(old_peak: int, new_mem: int) -> int =
  (new_mem > old_peak) ? new_mem : old_peak;

fn dp_engine_usable(available: int, policy_match: int) -> int =
  (available == 1 && policy_match == 1) ? 1 : 0;

fn dp_release_replica_ok(replica_count: int) -> int =
  (replica_count >= 2) ? 1 : 0;

fn dp_max_states_valid(max_states: int) -> int =
  (max_states >= 1 && max_states <= 4096) ? 1 : 0;

fn dp_state_compare(ns_a: int, copy_a: int, ns_b: int, copy_b: int) -> int =
  (ns_a < ns_b) ? -1 :
  ((ns_a > ns_b) ? 1 :
  ((copy_a < copy_b) ? -1 :
  ((copy_a > copy_b) ? 1 : 0)));

fn dp_beam_pruned(states_len: int, max_states: int) -> int =
  (states_len > max_states) ? (states_len - max_states) : 0;

fn dp_prune_dead_eligible(last_use: int, step_idx: int) -> int =
  (last_use <= step_idx) ? 1 : 0;

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? dp_domain_valid(s1, s2) :
  ((op == 1) ? dp_link_valid(s1, s2) :
  ((op == 2) ? dp_transfer_cost(s1, s2, s3) :
  ((op == 3) ? dp_cost_model_ready(s1, s2) :
  ((op == 4) ? dp_reserve_ok(s1, s2, s3) :
  ((op == 5) ? dp_peak_update(s1, s2) :
  ((op == 6) ? dp_engine_usable(s1, s2) :
  ((op == 7) ? dp_release_replica_ok(s1) :
  ((op == 8) ? dp_max_states_valid(s1) :
  ((op == 9) ? dp_state_compare(s1, s2, s3, s4) :
  ((op == 10) ? dp_beam_pruned(s1, s2) :
  ((op == 11) ? dp_prune_dead_eligible(s1, s2) : -1)))))))))));
