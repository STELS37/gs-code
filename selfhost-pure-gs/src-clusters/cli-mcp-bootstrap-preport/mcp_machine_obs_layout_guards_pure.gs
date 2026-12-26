// Pure-GS extraction: src/mcp-stdio.mjs:8486-8585 (observation layout, choice, branch & refine guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn leaf_obs_eligible(in_groups: int, uses: int) -> int =
  (in_groups == 0 && uses >= 2) ? 1 : 0;

fn offer_choice_ok(choice_len: int, capacity: int, seen: int) -> int =
  (choice_len <= capacity && seen == 0) ? 1 : 0;

fn candidate_layout_emit(has_leaf_only: int, leaf_bodies_size: int, has_sel: int, sel_def: int) -> int =
  (has_leaf_only == 1 && leaf_bodies_size == 0) ? 0 :
  has_sel == 0 ? 3 :
  sel_def == 1 ? 2 : 1;

fn interval_refine_step(pred_op: int, truth: int) -> int =
  pred_op == 0 ? 1 :
  ((pred_op == 1 && truth == 1) || (pred_op == 2 && truth == 0)) ? 2 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? leaf_obs_eligible(a, b) :
  op == 1 ? offer_choice_ok(a, b, c) :
  op == 2 ? (a == 1 ? 1 : 0) :
  op == 3 ? candidate_layout_emit(a, b, c, d) :
  op == 4 ? interval_refine_step(a, b) : 9;
