// Pure-GS extraction: src/cli.mjs:17326-17425 (updateSlots, setBusy & invoke response guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn slot_update_route(slot_is_items: int, has_target: int, in_virtual: int, has_raster: int, has_vector: int, slot_is_visible: int, slot_is_value: int) -> int =
  slot_is_items != 0 ? 1 :
  has_target == 0 ? (in_virtual != 0 ? 2 : 9) :
  has_raster != 0 ? 3 :
  has_vector != 0 ? 4 :
  slot_is_visible != 0 ? 5 :
  slot_is_value != 0 ? 6 : 0;

fn cancel_motion_frame(has_motion_flag: int, has_frame: int) -> int =
  (has_motion_flag == 0 && has_frame != 0) ? 1 : 0;

fn button_disabled(busy: int, ready: int, is_refresh: int) -> int =
  (busy != 0 || (ready == 0 && is_refresh == 0)) ? 1 : 0;

fn invoke_precheck(busy: int, ready: int, same_root: int, is_connected: int, in_hidden: int) -> int =
  (busy == 0 && ready != 0 && same_root != 0 && is_connected != 0 && in_hidden == 0) ? 1 : 0;

fn demand_response_ok(base_rev_eq: int, base_hash_eq: int, rev_ok: int, snap_rev_eq: int, snap_hash_eq: int) -> int =
  (base_rev_eq != 0 && base_hash_eq != 0 && rev_ok != 0 && snap_rev_eq != 0 && snap_hash_eq != 0) ? 1 : 0;

fn invoke_status_code(http_status: int, mode_is_preview: int, is_applied: int, is_contract_changed: int) -> int =
  http_status == 409 ? (is_contract_changed != 0 ? 41 : 40) :
  http_status == 422 ? 30 :
  http_status == 200 ? (mode_is_preview != 0 ? 20 : (is_applied != 0 ? 21 : 22)) : 10;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? slot_update_route(a, b, c, d, e, f, g) :
  op == 1 ? cancel_motion_frame(a, b) :
  op == 2 ? button_disabled(a, b, c) :
  op == 3 ? invoke_precheck(a, b, c, d, e) :
  op == 4 ? demand_response_ok(a, b, c, d, e) :
  op == 5 ? invoke_status_code(a, b, c, d) : 0;
