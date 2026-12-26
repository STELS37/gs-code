fn single_receipt_hdr_ok(has_rcpt: int, schema_undef: int, prog_ok: int, beh_ok: int, handoff_ok: int) -> int =
  (has_rcpt != 0 && schema_undef != 0 && prog_ok != 0 && beh_ok != 0 && handoff_ok != 0) ? 1 : 0;

fn single_handoff_ok(is_forgotten: int, is_forgetting: int, is_retiring: int, is_retired: int, is_restoring: int) -> int =
  (is_forgotten == 0 && is_forgetting == 0 && is_retiring == 0 && (is_retired == 0 || is_restoring != 0)) ? 1 : 0;

fn single_task_ok(has_task: int, handoff_hash_ok: int, no_task_keys: int, task_fields_ok: int) -> int =
  has_task == 0 ? ((handoff_hash_ok != 0 && no_task_keys != 0) ? 1 : 0) : (task_fields_ok != 0 ? 1 : 0);

fn comp_item_ok(in_members: int, strictly_asc: int, prog_proven: int, task_undef_or_proven: int, replaced_ok: int) -> int =
  (in_members != 0 && strictly_asc != 0 && prog_proven != 0 && task_undef_or_proven != 0 && replaced_ok != 0) ? 1 : 0;

fn lifecycle_v4_forget_ok(is_v4: int, ordered_ok: int, len: int, is_undef: int) -> int =
  is_v4 != 0 ? ((ordered_ok != 0 && len > 0) ? 1 : 0) : (is_undef != 0 ? 1 : 0);

fn lifecycle_handoff_retire_ok(restoring: int, forgetting: int, retired: int, forgotten: int, has_rcpt: int) -> int =
  (restoring == 0 && forgetting == 0 && retired == 0 && forgotten == 0 && has_rcpt == 0) ? 1 : 0;

fn lifecycle_header_ok(parent_rev: int, rev: int, cand_eq: int, act_ord: int, ret_ord: int, rech_ord: int) -> int =
  (rev >= 1 && parent_rev == rev - 1 && cand_eq != 0 && act_ord != 0 && ret_ord != 0 && rech_ord != 0) ? 1 : 0;

fn lifecycle_recheck_ok(in_active: int, is_retired: int, fp_hash_ok: int) -> int =
  (in_active != 0 && is_retired == 0 && fp_hash_ok != 0) ? 1 : 0;

fn cli_prog_receipt(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? single_receipt_hdr_ok(a, b, c, d, e) :
  (op == 1 ? single_handoff_ok(a, b, c, d, e) :
  (op == 2 ? single_task_ok(a, b, c, d) :
  (op == 3 ? comp_item_ok(a, b, c, d, e) :
  (op == 4 ? lifecycle_v4_forget_ok(a, b, c, d) :
  (op == 5 ? lifecycle_handoff_retire_ok(a, b, c, d, e) :
  (op == 6 ? lifecycle_header_ok(a, b, c, d, e, f) :
  lifecycle_recheck_ok(a, b, c))))))));
