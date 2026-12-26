// Pure-GS extraction: src/cli.mjs:17426-17525 (operationForm & buildPresentation guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn param_input_mode(type_code: int) -> int =
  type_code == 1 ? 1 :
  type_code == 2 ? 2 :
  type_code == 3 ? 3 : 4;

fn kernel_compat_ok(layout_eq: int, vec_ok: int, mot_ok: int, aff_ok: int, mat_ok: int, cur_ok: int, path_ok: int) -> int =
  (layout_eq != 0 && vec_ok != 0 && mot_ok != 0 && aff_ok != 0 && mat_ok != 0 && cur_ok != 0 && path_ok != 0) ? 1 : 0;

fn heading_level_clamp(level: int) -> int =
  level > 6 ? 6 : (level < 1 ? 1 : level);

fn repeat_init_route(is_remote: int, is_virtual: int) -> int =
  is_remote != 0 ? 1 : (is_virtual != 0 ? 2 : 3);

fn render_kind_route(kind_code: int) -> int =
  kind_code == 1 ? 1 :
  kind_code == 2 ? 2 :
  kind_code == 3 ? 3 :
  kind_code == 4 ? 4 :
  kind_code == 5 ? 5 :
  kind_code == 6 ? 6 : 0;

fn value_dataset_scope(scope_is_state: int) -> int =
  scope_is_state != 0 ? 1 : 2;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? param_input_mode(a) :
  op == 1 ? kernel_compat_ok(a, b, c, d, e, f, g) :
  op == 2 ? heading_level_clamp(a) :
  op == 3 ? repeat_init_route(a, b) :
  op == 4 ? render_kind_route(a) :
  op == 5 ? value_dataset_scope(a) : 0;
