// Pure-GS zero-libc replacement for native_crypto_core_harness.c
// cmd=0 (--selftest)    -> 8
// cmd=1 rotl64(x,r)     -> 64-bit left rotate
// cmd=2 rotr64(x,r)     -> 64-bit right rotate
fn safe_comp(s:int) -> int = s == 0 ? 1 : (64 - s);

fn rotl64(x:int, r:int) -> int =
  (r & 63) == 0 ? x : ((x << (r & 63)) | ((x >> safe_comp(r & 63)) & ((1 << (r & 63)) - 1)));

fn rotr64(x:int, r:int) -> int =
  (r & 63) == 0 ? x : ((x << safe_comp(r & 63)) | ((x >> (r & 63)) & ((1 << safe_comp(r & 63)) - 1)));

fn selftest() -> int =
  ((rotl64(81985529216486895, 0) == 81985529216486895) ? 1 : 0) +
  ((rotl64(81985529216486895, 64) == 81985529216486895) ? 1 : 0) +
  ((rotr64(rotl64(81985529216486895, 17), 17) == 81985529216486895) ? 1 : 0) +
  ((rotl64(rotr64(81985529216486895, 29), 29) == 81985529216486895) ? 1 : 0) +
  ((rotl64(rotl64(81985529216486895, 13), 51) == 81985529216486895) ? 1 : 0) +
  ((rotl64(1, 63) == (1 << 63)) ? 1 : 0) +
  ((rotr64(1, 1) == (1 << 63)) ? 1 : 0) +
  ((rotl64(0, 37) == 0) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? rotl64(a, b) :
  cmd == 2 ? rotr64(a, b) :
  -2;
