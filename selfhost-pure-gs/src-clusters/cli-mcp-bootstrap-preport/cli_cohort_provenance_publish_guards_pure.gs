// Pure-GS port of src/cli.mjs:21926-22025 (W249)
// Cohort provenance, helper ownership, import/prefix change, publish revision & graph comparison guards

fn dep_provenance_gate(in_trace: int, has_owner: int, is_generated: int) -> int =
  in_trace == 0 ? 2 :
  (has_owner == 0 && is_generated == 0) ? 9101 :
  1;

fn helper_owner_gate(owner_valid: int, has_path: int) -> int =
  (owner_valid == 0 || has_path == 0) ? 9201 : 1;

fn edge_import_gate(in_trace: int, has_owner: int, is_generated: int, same_module: int) -> int =
  in_trace != 0 ? 1 :
  (has_owner == 0 && is_generated != 0) ? 9301 :
  (has_owner != 0 && same_module == 0) ? 2 :
  0;

fn missing_import_gate(has_bad: int, bad_idx: int) -> int =
  has_bad == 0 ? 1 : (9400 + bad_idx);

fn prefix_change_gate(has_prior: int, has_changed: int) -> int =
  (has_prior != 0 && has_changed != 0) ? 9501 : 1;

fn publish_revision_gate(has_current: int, rev_match: int, has_exp_root: int, root_match: int) -> int =
  (has_current == 0 || rev_match == 0) ? 9601 :
  (has_exp_root != 0 && root_match == 0) ? 9602 :
  1;

fn compare_graph_relation(same_schema: int, same_hash: int, diff_count: int) -> int =
  (same_schema != 0 && same_hash != 0) ? 1 :
  (same_schema != 0 && diff_count == 0) ? 2 :
  3;

fn reconstruct_hash_gate(hash_match: int) -> int =
  hash_match != 0 ? 1 : 9801;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? dep_provenance_gate(a1, a2, a3) :
  op == 2 ? helper_owner_gate(a1, a2) :
  op == 3 ? edge_import_gate(a1, a2, a3, a4) :
  op == 4 ? missing_import_gate(a1, a2) :
  op == 5 ? prefix_change_gate(a1, a2) :
  op == 6 ? publish_revision_gate(a1, a2, a3, a4) :
  op == 7 ? compare_graph_relation(a1, a2, a3) :
  op == 8 ? reconstruct_hash_gate(a1) :
  9999;
