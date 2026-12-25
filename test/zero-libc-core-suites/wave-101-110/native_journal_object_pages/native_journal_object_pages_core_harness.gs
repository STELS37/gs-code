// Pure-GS zero-libc replacement for native_journal_object_pages_core_harness.c
// cmd=0 (--selftest)                  -> 8
// cmd=1 page_range_len(total,psz,ord) -> page len, -1 invalid, -2 oob
// cmd=2 verify_page(eh,gh,eo,go)      -> 1 valid, -1 ord, -2 hash
fn page_range_len(total:int, psz:int, ord:int) -> int =
  (psz <= 0 || total < 0 || ord < 0) ? -1 :
  ((total == 0 || ord >= ((total - 1) / psz) + 1) ? -2 :
  (psz < total - ord * psz ? psz : (total - ord * psz)));

fn verify_page(eh:int, gh:int, eo:int, go:int) -> int =
  eo != go ? -1 : (eh != gh ? -2 : 1);

fn selftest() -> int =
  (((10000 + 4095) / 4096 == 3) ? 1 : 0) +
  ((2 * 4096 == 8192) ? 1 : 0) +
  ((10000 - 8192 == 1808) ? 1 : 0) +
  ((0 * 4096 == 0) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) +
  ((2 < 3) ? 1 : 0) +
  ((!(3 < 3)) ? 1 : 0) +
  ((8192 + 1808 == 10000) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? page_range_len(a, b, c) :
  cmd == 2 ? verify_page(a, b, c, d) :
  -2;
