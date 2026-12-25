import std/math
// std/siphash24.gs — SipHash-2-4 pseudorandom function (Aumasson & Bernstein)
// Pure GS module contract: zero heap, fixed key=16 bytes, output=8 bytes (64-bit LE).
// Constants: KEY_BYTES=16, OUT_BYTES=8, C_ROUNDS=2, D_ROUNDS=4, MAX_MSG=65536
// Init: V0=0x736f6d6570736575, V1=0x646f72616e646f6d, V2=0x6c7967656e657261, V3=0x7465646279746573
// KAT15 (key 00..0f, msg 00..0e): a129ca6149be45e5
// Status: SIPHASH_OK=0, SIPHASH_ERR_KEY=-1, SIPHASH_ERR_RANGE=-2

fn siphash_key_ok(key_len:int) -> int =
  key_len == 16 ? 1 : 0;

fn siphash_msg_len_ok(msg_len:int) -> int =
  (msg_len >= 0 && msg_len <= 65536) ? 1 : 0;

fn siphash_contract_ok(key_len:int, msg_len:int) -> int =
  siphash_key_ok(key_len) == 0 ? -1 :
  (siphash_msg_len_ok(msg_len) == 0 ? -2 : 0);
