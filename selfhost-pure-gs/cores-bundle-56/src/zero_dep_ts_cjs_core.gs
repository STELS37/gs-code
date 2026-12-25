fn import_clause_kind(is_empty: int, is_star: int, is_def_named: int, is_def_star: int, is_named: int, has_non_type: int, is_def: int) -> int =
  is_empty != 0 ? 0 :
  is_star != 0 ? 1 :
  is_def_named != 0 ? 2 :
  is_def_star != 0 ? 3 :
  is_named != 0 ? (has_non_type != 0 ? 4 : 5) :
  is_def != 0 ? 6 : 7;

fn reexport_emit_kind(non_type_count: int, is_aliased: int) -> int =
  non_type_count == 0 ? 0 : (is_aliased != 0 ? 2 : 1);

fn export_decl_kind(is_default: int, is_fn: int, is_class: int, is_var: int, is_star_reexp: int, is_named_exp: int) -> int =
  is_default != 0 ? 1 :
  is_fn != 0 ? 2 :
  is_class != 0 ? 3 :
  is_var != 0 ? 4 :
  is_star_reexp != 0 ? 5 :
  is_named_exp != 0 ? 6 : 0;

fn should_push_exported_name(k: int) -> int =
  k >= 2 && k <= 4 ? 1 : 0;

fn needs_footer(exported_count: int) -> int =
  exported_count > 0 ? 1 : 0;

fn module_kind_value(code: int) -> int =
  code == 0 ? 1 : (code == 1 ? 7 : (code == 2 ? 99 : 0));

fn script_target_value(code: int) -> int =
  code == 0 ? 9 : (code == 1 ? 99 : 0);

fn diag_category_value(code: int) -> int =
  code >= 0 && code <= 3 ? code : 255;

fn filter_type_spec(is_empty: int, starts_type: int) -> int =
  is_empty == 0 && starts_type == 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? import_clause_kind(a, b, c, d, e, f, g) :
  mode == 1 ? reexport_emit_kind(a, b) :
  mode == 2 ? export_decl_kind(a, b, c, d, e, f) :
  mode == 3 ? should_push_exported_name(a) :
  mode == 4 ? needs_footer(a) :
  mode == 5 ? module_kind_value(a) :
  mode == 6 ? script_target_value(a) :
  mode == 7 ? diag_category_value(a) :
  mode == 8 ? filter_type_spec(a, b) :
  255;
