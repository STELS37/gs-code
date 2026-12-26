// Pure-GS extraction: src/cli.mjs:15926-16025 (zero-rewrite scan summary + host bridge type/default guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn elf_cov_tenths(verified: int, total: int) -> int =
  total == 0 ? 0 : ((verified * 1000) / total);

fn ir_cov_tenths(verified: int, cand: int, total: int) -> int =
  total == 0 ? 0 : (((verified + cand) * 1000) / total);

fn is_region_type(type_id: int) -> int =
  (type_id == 2 || type_id == 3) ? 1 : 0;

fn ts_type_code(type_id: int, js_num: int) -> int =
  type_id == 1 ? 1 :
  (type_id == 2 ? 2 :
  (type_id == 3 ? 3 :
  (type_id == 4 ? 4 :
  (js_num == 1 ? 5 : 6))));

fn py_type_code(type_id: int) -> int =
  type_id == 1 ? 1 :
  (type_id == 2 ? 2 :
  (type_id == 3 ? 3 :
  (type_id == 4 ? 4 : 5)));

fn default_expr_kind(is_undef: int, is_bigint_obj: int, is_bool: int) -> int =
  is_undef == 1 ? 0 : (is_bigint_obj == 1 ? 1 : (is_bool == 1 ? 2 : 3));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? elf_cov_tenths(a, b) :
  op == 1 ? ir_cov_tenths(a, b, c) :
  op == 2 ? is_region_type(a) :
  op == 3 ? ts_type_code(a, b) :
  op == 4 ? py_type_code(a) :
  op == 5 ? default_expr_kind(a, b, c) :
  99;
