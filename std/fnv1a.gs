import std/math
// std/fnv1a.gs — FNV-1a 32-bit & 64-bit non-cryptographic hash contracts (RFC 9923)
// Pure GS module contract: zero heap, XOR-then-multiply with official offset/prime.
// 32-bit: offset=0x811c9dc5, prime=0x01000193, empty=0x811c9dc5, a=0xe40c292c, foobar=0xbf9cf968
// 64-bit: offset=0xcbf29ce484222325, prime=0x00000100000001b3, empty=0xcbf29ce484222325, a=0xaf63dc4c8601ec8c, foobar=0x85944171f73967e8
// Constants: FNV1A_MAX_LEN=16777216, FNV1A_OK=0, FNV1A_ERR_LEN=-1

fn fnv1a_len_ok(n:int) -> int =
  (n >= 0 && n <= 16777216) ? 1 : 0;
