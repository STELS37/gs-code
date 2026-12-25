import std/math
// std/blake2b.gs — RFC 7693 BLAKE2b-512 cryptographic hash contract
// Pure GS module contract: zero heap, block=128 bytes, digest=64 bytes, 12 rounds.
// Constants: BLAKE2B_BLOCK_BYTES=128, BLAKE2B_DIGEST_BYTES=64, BLAKE2B_KEY_MAX=64, BLAKE2B_ROUNDS=12, BLAKE2B_MAX_MSG=1048576
// RFC 7693 IV: 0x6a09e667f3bcc908 0xbb67ae8584caa73b 0x3c6ef372fe94f82b 0xa54ff53a5f1d36f1
//              0x510e527fade682d1 0x9b05688c2b3e6c1f 0x1f83d9abfb41bd6b 0x5be0cd19137e2179
// Parameter block word 0 for unkeyed BLAKE2b-512: 0x01010000 ^ 64 = 0x01010040
// RFC 7693 Appendix A BLAKE2b-512("abc") = ba80a53f981c4d0d6a2797b69f12f6e94c212f14685ac4b74b12bb6fdbffa2d17d87c5392aab792dc252d5de4533cc9518d38aa8dbf1925ab92386edd4009923
// Status: BLAKE2B_OK=0, BLAKE2B_ERR_LEN=-1, BLAKE2B_ERR_KEY=-2, BLAKE2B_ERR_OUT=-3

fn blake2b_out_len_ok(out_len:int) -> int =
  (out_len >= 1 && out_len <= 64) ? 1 : 0;

fn blake2b_key_len_ok(key_len:int) -> int =
  (key_len >= 0 && key_len <= 64) ? 1 : 0;

fn blake2b_contract_ok(out_len:int, key_len:int, msg_len:int) -> int =
  blake2b_out_len_ok(out_len) == 0 ? -3 :
  (blake2b_key_len_ok(key_len) == 0 ? -2 :
  ((msg_len < 0 || msg_len > 1048576) ? -1 : 0));
