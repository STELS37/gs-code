// Pure-GS extraction: src/cli.mjs:16926-17025 (collection draft, placement, focus & viewport guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn draft_save_eligible(is_virtual: int, is_retired: int) -> int =
  (is_virtual != 0 && is_retired == 0) ? 1 : 0;

fn draft_action_route(values_len: int) -> int =
  values_len > 0 ? 1 : 2;

fn placement_op_route(is_move: int, has_move_before: int, root_conn: int, mount_conn: int) -> int =
  (is_move != 0 && has_move_before != 0 && root_conn != 0 && mount_conn != 0) ? 1 : 2;

fn focus_restore_route(active_conn: int, in_mount: int, not_focused: int, evicted: int, content_conn: int) -> int =
  (active_conn != 0 && in_mount != 0 && not_focused != 0) ? 1 : ((evicted != 0 && content_conn != 0) ? 2 : 0);

fn button_disabled_state(busy: int, ready: int) -> int =
  (busy != 0 || ready == 0) ? 1 : 0;

fn should_reconcile_density(added_len: int, removed_len: int) -> int =
  (added_len > 0 || removed_len > 0) ? 1 : 0;

fn should_schedule_viewport(has_frame: int) -> int =
  has_frame == 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? draft_save_eligible(a, b) :
  op == 1 ? draft_action_route(a) :
  op == 2 ? placement_op_route(a, b, c, d) :
  op == 3 ? focus_restore_route(a, b, c, d, e) :
  op == 4 ? button_disabled_state(a, b) :
  op == 5 ? should_reconcile_density(a, b) :
  op == 6 ? should_schedule_viewport(a) :
  99;
