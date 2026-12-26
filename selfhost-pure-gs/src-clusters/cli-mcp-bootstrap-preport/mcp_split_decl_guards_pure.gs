// Pure-GS extraction: src/mcp-stdio.mjs:6086-6185 (len lowering, missing-semi & splitTopLevelDeclarations guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn len_prim_kind(arg_type: int) -> int =
  (arg_type >= 1 && arg_type <= 3) ? arg_type : 0;

fn missing_semi_needed(trimmed_len: int, ends_semi: int) -> int =
  (trimmed_len > 0 && ends_semi == 0) ? 1 : 0;

fn decl_depth_step(ch_kind: int, depth: int) -> int =
  ch_kind == 1 ? depth + 1 :
  ((ch_kind == 2 && depth > 0) ? depth - 1 : depth);

fn decl_split_hit(ch_kind: int, depth: int) -> int =
  (ch_kind == 3 && depth == 0) ? 1 : 0;

fn multi_decl_ok(decl_count: int) -> int =
  decl_count >= 2 ? 1 : 0;

fn diag_prefix_len(valid_len: int, has_valid: int) -> int =
  valid_len + (has_valid != 0 ? 1 : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? len_prim_kind(a) :
  op == 1 ? missing_semi_needed(a, b) :
  op == 2 ? decl_depth_step(a, b) :
  op == 3 ? decl_split_hit(a, b) :
  op == 4 ? multi_decl_ok(a) :
  op == 5 ? diag_prefix_len(a, b) :
  99;
