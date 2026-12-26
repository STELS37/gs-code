// Pure-GS extraction: src/cli.mjs:18726-18825 (application host recovery & upgrade guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn host_assert_open(closed: int, has_fault: int) -> int =
  closed != 0 ? 2 :
  (has_fault != 0 ? 3 : 1);

fn unpublished_rm_ok(regex_match: int, known_gen: int) -> int =
  (regex_match != 0 && known_gen == 0) ? 1 : 0;

fn published_identity_ok(model_eq: int, contract_eq: int, genesis_eq: int, state_id_eq: int, rev_cmp: int, state_hash_eq: int) -> int =
  (model_eq != 0 && contract_eq != 0 && genesis_eq != 0 && state_id_eq != 0 &&
   (rev_cmp == 2 || (rev_cmp == 1 && state_hash_eq != 0))) ? 1 : 0;

fn adopted_init_ok(adopted: int, has_initial_state: int) -> int =
  (adopted != 0 && has_initial_state != 0) ? 0 : 1;

fn upgrade_gate_status(is_mapping_obj: int, upgrading: int, same_source_hash: int, mapping_len: int) -> int =
  is_mapping_obj == 0 ? 1 :
  (upgrading != 0 ? 2 :
  ((same_source_hash != 0 && mapping_len == 0) ? 3 : 4));

fn upgrade_changed_flag(model_hash_ne: int, mapping_len: int) -> int =
  (model_hash_ne != 0 || mapping_len > 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? host_assert_open(a, b) :
  op == 1 ? unpublished_rm_ok(a, b) :
  op == 2 ? published_identity_ok(a, b, c, d, e, f) :
  op == 3 ? adopted_init_ok(a, b) :
  op == 4 ? upgrade_gate_status(a, b, c, d) :
  op == 5 ? upgrade_changed_flag(a, b) : 0;
