// std/siphash24.gs — SipHash-2-4 pseudorandom function contract (S1-native pure GS)
// Zero heap, fixed key=16 bytes, output=8 bytes (64-bit LE), c=2, d=4.
// Official 15-byte test vector (key 00..0f, msg 00..0e): 0xa129ca6149be45e5.

fn siphash_key_bytes() -> int = 16;
fn siphash_out_bytes() -> int = 8;


fn siphash_key_ok(key_len: int) -> int =
  (key_len == siphash_key_bytes()) ? 1 : 0;

fn siphash_msg_len_ok(msg_len: int) -> int =
  (msg_len >= 0 && msg_len <= 65536) ? 1 : 0;

fn siphash_contract_ok(key_len: int, msg_len: int) -> int =
  (siphash_key_ok(key_len) == 0) ? (-1) :
  ((siphash_msg_len_ok(msg_len) == 0) ? (-2) : 0);
