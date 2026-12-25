// Pure-GS zero-libc port of src/cli.mjs unwrapArrow, isTopLevelArrowDecl & topLevelFunctions guards (W68).
// Mirrors lines 2919-2940.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: unwrap_arrow_step(present, is_paren, is_arrow) -> 0 fail, 1 continue, 2 found
//   mode=2: is_const_block_scoped(flags_masked) -> 1 if == 2 (Const), 0 else
//   mode=3: is_export_only_mod(mod_count, has_non_export) -> 1 if ok, 0 else
//   mode=4: is_top_level_arrow_decl(var_decl, ident, init, const_list, var_stmt, sf_parent, export_ok)
//   mode=5: top_level_fn_kind(is_fn_decl, is_var_stmt, is_const_list, export_ok) -> 0 skip, 1 fn, 2 const-stmt

fn unwrap_arrow_step(present:int, is_paren:int, is_arrow:int) -> int =
  present == 0 ? 0 :
  (is_paren != 0 ? 1 :
  (is_arrow != 0 ? 2 : 0));

fn is_const_block_scoped(flags_masked:int) -> int =
  flags_masked == 2 ? 1 : 0;

fn is_export_only_mod(mod_count:int, has_non_export:int) -> int =
  (mod_count == 0 || has_non_export == 0) ? 1 : 0;

fn is_top_level_arrow_decl(vd:int, id:int, init:int, cl:int, vs:int, sf:int, ex:int) -> int =
  (vd != 0 && id != 0 && init != 0 && cl != 0 && vs != 0 && sf != 0 && ex != 0) ? 1 : 0;

fn top_level_fn_kind(is_fn:int, is_vs:int, is_cl:int, ex_ok:int) -> int =
  is_fn != 0 ? 1 :
  ((is_vs != 0 && is_cl != 0 && ex_ok != 0) ? 2 : 0);

fn selftest() -> int =
  unwrap_arrow_step(0, 1, 1) != 0 ? 1 :
  (unwrap_arrow_step(1, 1, 0) != 1 ? 2 :
  (unwrap_arrow_step(1, 0, 1) != 2 ? 3 :
  (unwrap_arrow_step(1, 0, 0) != 0 ? 4 :
  (is_const_block_scoped(2) != 1 ? 5 :
  (is_const_block_scoped(1) != 0 ? 6 :
  (is_export_only_mod(0, 1) != 1 ? 7 :
  (is_export_only_mod(2, 1) != 0 ? 8 :
  (is_top_level_arrow_decl(1, 1, 1, 1, 1, 1, 1) != 1 ? 9 :
  (is_top_level_arrow_decl(1, 1, 0, 1, 1, 1, 1) != 0 ? 10 :
  (top_level_fn_kind(1, 0, 0, 0) != 1 ? 11 :
  (top_level_fn_kind(0, 1, 1, 1) != 2 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? unwrap_arrow_step(a, b, c) :
  (mode == 2 ? is_const_block_scoped(a) :
  (mode == 3 ? is_export_only_mod(a, b) :
  (mode == 4 ? is_top_level_arrow_decl(a, b, c, d, e, f, g) :
  (mode == 5 ? top_level_fn_kind(a, b, c, d) : -99)))));
