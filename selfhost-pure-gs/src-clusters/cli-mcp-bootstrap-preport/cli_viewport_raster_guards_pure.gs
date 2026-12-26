// Pure-GS extraction: src/cli.mjs:17126-17225 (viewport seek, HTTP status & raster resize guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn seek_action_route(has_seeking: int, has_target: int, in_range: int, loading: int) -> int =
  has_seeking == 0 ? 0 : ((has_target != 0 && in_range != 0) ? 1 : (loading == 0 ? 2 : 0));

fn jump_max_value(count: int) -> int =
  count > 1 ? count : 1;

fn seek_ordinal_valid(is_safe_int: int, idx: int, count: int) -> int =
  (is_safe_int != 0 && idx >= 0 && idx < count) ? 1 : 0;

fn http_status_ok(status: int) -> int =
  status == 200 ? 1 : 0;

fn raster_resize_eligible(w: int, h: int) -> int =
  (w >= 1 && h >= 1) ? 1 : 0;

fn should_queue_raster_resize(fixed_raster: int) -> int =
  fixed_raster == 0 ? 1 : 0;

fn reconcile_route(is_virtual: int) -> int =
  is_virtual != 0 ? 2 : 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? seek_action_route(a, b, c, d) :
  op == 1 ? jump_max_value(a) :
  op == 2 ? seek_ordinal_valid(a, b, c) :
  op == 3 ? http_status_ok(a) :
  op == 4 ? raster_resize_eligible(a, b) :
  op == 5 ? should_queue_raster_resize(a) :
  op == 6 ? reconcile_route(a) :
  99;
