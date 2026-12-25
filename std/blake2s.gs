// std/blake2s.gs — RFC 7693 BLAKE2s-256 cryptographic hash contract (S1-native pure GS)
// block=64 bytes, digest=32 bytes, key_max=32 bytes, 10 rounds, msg_max=1048576 bytes.

fn blake2s_block_bytes() -> int = 64;
fn blake2s_digest_bytes() -> int = 32;
fn blake2s_key_max() -> int = 32;
fn blake2s_rounds() -> int = 10;
fn blake2s_max_msg() -> int = 1048576;

fn blake2s_out_len_ok(out_len: int) -> int =
  (out_len >= 1 && out_len <= blake2s_digest_bytes()) ? 1 : 0;

fn blake2s_key_len_ok(key_len: int) -> int =
  (key_len >= 0 && key_len <= blake2s_key_max()) ? 1 : 0;

fn blake2s_contract_ok(out_len: int, key_len: int, msg_len: int) -> int =
  blake2s_out_len_ok(out_len) == 0 ? -3 :
  (blake2s_key_len_ok(key_len) == 0 ? -2 :
  ((msg_len < 0 || msg_len > blake2s_max_msg()) ? -1 : 0));
