import std/math
// std/blake2s.gs — RFC 7693 BLAKE2s-256 cryptographic hash contract
// Pure GS module contract: zero heap, block=64 bytes, digest=32 bytes, 10 rounds.
// Constants: BLAKE2S_BLOCK_BYTES=64, BLAKE2S_DIGEST_BYTES=32, BLAKE2S_KEY_MAX=32, BLAKE2S_ROUNDS=10, BLAKE2S_MAX_MSG=1048576
// RFC 7693 IV: 0x6A09E667 0xBB67AE85 0x3C6EF372 0xA54FF53A 0x510E527F 0x9B05688C 0x1F83D9AB 0x5BE0CD19
// Parameter block word 0 for unkeyed BLAKE2s-256: 0x01010000 ^ 32 = 0x01010020
// RFC 7693 Appendix A BLAKE2s-256("abc") = 508c5e8c327c14e2e1a72ba34eeb452f37458b209ed63a294d999b4c86675982
// Status: BLAKE2S_OK=0, BLAKE2S_ERR_LEN=-1, BLAKE2S_ERR_KEY=-2, BLAKE2S_ERR_OUT=-3

fn blake2s_out_len_ok(out_len:int) -> int =
  (out_len >= 1 && out_len <= 32) ? 1 : 0;

fn blake2s_key_len_ok(key_len:int) -> int =
  (key_len >= 0 && key_len <= 32) ? 1 : 0;

fn blake2s_contract_ok(out_len:int, key_len:int, msg_len:int) -> int =
  blake2s_out_len_ok(out_len) == 0 ? -3 :
  (blake2s_key_len_ok(key_len) == 0 ? -2 :
  ((msg_len < 0 || msg_len > 1048576) ? -1 : 0));
