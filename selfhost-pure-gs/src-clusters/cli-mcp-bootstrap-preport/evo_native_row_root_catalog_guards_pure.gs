fn evo_tag() -> int = 30601;

fn root_base(slot: int) -> int =
  4 + (4 * slot);

fn ensure_grow_pages(length: int, words_len: int) -> int =
  length <= words_len ? 0 : (((length - words_len) * 4 + 65535) / 65536);

fn register_ok(busy: int, rc: int, w1: int, w0: int, slot: int) -> int =
  (busy == 0 && rc == 1 && w1 == 1 && w0 == (slot + 1)) ? 1 : 0;

fn stamp_matches(a0: int, a1: int, a2: int, e0: int, e1: int, e2: int) -> int =
  (a0 == e0 && a1 == e1 && a2 == e2) ? 1 : 0;

fn prepare_patch_len(count: int) -> int =
  5 * count;

fn prepare_ready_ok(busy: int, ready_rc: int) -> int =
  (busy == 0 && ready_rc == 1) ? 1 : 0;

fn publish_ok(installed: int, pub_rc: int, w1: int) -> int =
  (installed == 0 && pub_rc == 1 && w1 == 1) ? 1 : 0;

fn batch_admit_ok(known_plan: int, is_dup: int, check_ok: int) -> int =
  (known_plan == 1 && is_dup == 0 && check_ok == 1) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? evo_tag() :
  op == 1 ? root_base(a) :
  op == 2 ? ensure_grow_pages(a, b) :
  op == 3 ? register_ok(a, b, c, d, e) :
  op == 4 ? stamp_matches(a, b, c, d, e, f) :
  op == 5 ? prepare_patch_len(a) :
  op == 6 ? prepare_ready_ok(a, b) :
  op == 7 ? publish_ok(a, b, c) :
  op == 8 ? batch_admit_ok(a, b, c) :
  0;
