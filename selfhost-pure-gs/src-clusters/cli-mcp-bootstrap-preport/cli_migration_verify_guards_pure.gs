fn verify_class(has_err: int, gap_kind: int) -> int =
  has_err == 0 ? 0
  : (gap_kind == 1 || gap_kind == 2 || gap_kind == 3) ? 1
  : 2;

fn select_ok(match_count: int) -> int = match_count == 1 ? 1 : 0;

fn preview_status(unsupported: int, other_err: int) -> int =
  other_err == 1 ? 2
  : unsupported == 1 ? 1
  : 0;

fn workspace_admit(hash_match: int, src_kind: int) -> int =
  hash_match == 1 && (src_kind == 1 || src_kind == 2) ? src_kind : 0;

fn edge_admit(is_imports: int, is_static: int, has_from: int, has_to: int) -> int =
  is_imports == 1 && is_static == 1 && has_from == 1 && has_to == 1 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? verify_class(a, b)
  : mode == 2 ? (a == 1 && b > 0 && verify_class(c, d) == 0 ? 1 : 0)
  : mode == 3 ? select_ok(a)
  : mode == 4 ? preview_status(a, b)
  : mode == 5 ? workspace_admit(a, b)
  : mode == 6 ? edge_admit(a, b, c, d)
  : mode == 7 ? (
      a == 0 ? 201
      : b == 0 ? 202
      : select_ok(c) == 0 ? 203
      : verify_class(d, e) == 2 ? 204
      : preview_status(f, g) == 2 ? 205
      : 0
    )
  : mode == 8 ? (
      a == 1 && b > 0 && select_ok(c) == 1 && verify_class(d, e) <= 1 && workspace_admit(f, g) > 0 ? 1 : 0
    )
  : 999999;
