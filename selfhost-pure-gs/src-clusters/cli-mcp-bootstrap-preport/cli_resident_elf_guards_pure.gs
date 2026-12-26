// Pure-GS extraction: src/cli.mjs:15526-15625 (canUseResidentElf, walkSourceFiles, resolveRelative, normalizeReason)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn can_resident(has_text: int, has_ints: int, res_type: int) -> int =
  (has_text <= 1 && has_ints <= 1 && has_text != has_ints && res_type <= 2) ? 1 : 0;

fn skip_dir(code: int) -> int =
  (code >= 1 && code <= 11) ? 1 : 0;

fn walk_allow(cnt: int, max_f: int, is_dir: int, is_skip: int, is_mig: int) -> int =
  cnt >= max_f ? 0 :
  (is_dir == 1 ? (is_skip == 1 ? 2 : 3) : (is_mig == 1 ? 1 : 2));

fn resolve_ext(starts_dot: int, ext_k: int) -> int =
  starts_dot == 0 ? 0 :
  (ext_k == 0 ? 3 : (ext_k == 1 ? 1 : (ext_k == 2 ? 6 : 0)));

fn supported_type(tc: int) -> int =
  tc <= 3 ? 1 : 0;

fn norm_reason_len(is_empty: int, raw_len: int) -> int =
  is_empty == 1 ? 7 : (raw_len > 120 ? 120 : raw_len);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? can_resident(a, b, c) :
  op == 1 ? skip_dir(a) :
  op == 2 ? walk_allow(a, b, c, d, e) :
  op == 3 ? resolve_ext(a, b) :
  op == 4 ? supported_type(a) :
  op == 5 ? norm_reason_len(a, b) :
  99;
