// Pure-GS extraction: src/cli.mjs:19226-19325 (nativeEditDelta, _r15_6_page, briefEvidence, session supply guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn delta_fn_check(before_len: int, after_len: int, sig_same: int, hash_same: int) -> int =
  before_len > after_len ? 8 :
  hash_same == 1 ? 0 :
  sig_same == 0 ? 9 : 1;

fn page_remaining(total: int, offset: int, limit: int) -> int =
  total <= offset ? 0 :
  (total - offset) <= limit ? 0 : (total - offset - limit);

fn brief_evidence_ok(st_p: int, g_p: int, has_c: int, unexp: int, unres: int, added: int) -> int =
  (st_p == 1 && g_p == 1 && has_c == 0 && unexp == 0 && unres == 0 && added == 0) ? 1 : 0;

fn session_supply_ok(has_store: int, has_src: int, has_prog: int) -> int =
  has_store == 1 ? ((has_src + has_prog) == 0 ? 1 : 0) : ((has_src + has_prog) == 1 ? 1 : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? delta_fn_check(a, b, c, d) :
  op == 1 ? page_remaining(a, b, c) :
  op == 2 ? brief_evidence_ok(a, b, c, d, e, f) :
  op == 3 ? session_supply_ok(a, b, c) : 9;
