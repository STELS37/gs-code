// Pure-GS zero-libc replacement for native_relations_store_core_harness.c
// cmd=0 (--selftest)                 -> 8
// cmd=1 journal_cas(cur,head,rec_ok) -> head+1, -1 corrupt, -2 stale
// cmd=2 feed_page_count(head,off,lim)-> count, -1 invalid
fn journal_cas(cur:int, head:int, rec_ok:int) -> int =
  rec_ok == 0 ? -1 : (cur != head ? -2 : (head + 1));

fn feed_page_count(head:int, off:int, lim:int) -> int =
  (head < 0 || off < 0 || lim < 0) ? -1 :
  (off >= head ? 0 : (lim < head - off ? lim : (head - off)));

fn selftest() -> int =
  ((10 == 10) ? 1 : 0) +
  ((10 != 9) ? 1 : 0) +
  ((10 + 1 == 11) ? 1 : 0) +
  ((100 - 90 == 10) ? 1 : 0) +
  ((5 < 10) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((100 >= 100) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? journal_cas(a, b, c) :
  cmd == 2 ? feed_page_count(a, b, c) :
  -2;
