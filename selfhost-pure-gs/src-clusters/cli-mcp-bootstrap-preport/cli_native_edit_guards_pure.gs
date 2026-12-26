// Pure-GS extraction: src/cli.mjs:19126-19225 (rootOf, _r15_6_at, applyNativeEdits guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn root_of_ok(section: int, has_clause: int, clause_idx: int, section_len: int) -> int =
  section == 0 ? (has_clause == 1 ? 0 : 1) :
  (section == 1 || section == 2) ? (clause_idx < section_len ? 1 : 0) : 0;

fn edit_dispatch_ok(kind: int, hash_match: int, target_is_body: int, has_args: int, str_ok: int) -> int =
  kind == 0 ? 1 :
  kind == 1 ? ((hash_match == 1 && target_is_body == 1 && has_args == 1 && str_ok == 1) ? 1 : 0) :
  kind == 2 ? (hash_match == 1 ? 1 : 0) :
  kind == 3 ? ((hash_match == 1 && has_args == 1 && str_ok == 1) ? 1 : 0) : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? root_of_ok(a, b, c, d) :
  mode == 1 ? ((a == 1 && c == 1 && b < d) ? 1 : 0) :
  mode == 2 ? ((a == 1 && b == 1 && c == 0 && d == 1 && e == 0) ? 1 : 0) :
  mode == 3 ? edit_dispatch_ok(a, b, c, d, e) :
  mode == 4 ? ((a == 0 || b == 1) ? 1 : 0) : 9;
