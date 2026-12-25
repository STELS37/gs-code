// std/blake2b.gs — RFC 7693 BLAKE2b-512 cryptographic hash contract (S1-native pure GS)
// block=128 bytes, digest=64 bytes, key_max=64 bytes, 12 rounds, msg_max=1048576 bytes.

fn blake2b_block_bytes() -> int = 128;
fn blake2b_digest_bytes() -> int = 64;
fn blake2b_key_max() -> int = 64;
fn blake2b_rounds() -> int = 12;
fn blake2b_max_msg() -> int = 1048576;

fn blake2b_out_len_ok(out_len: int) -> int =
  (out_len >= 1 && out_len <= blake2b_digest_bytes()) ? 1 : 0;

fn blake2b_key_len_ok(key_len: int) -> int =
  (key_len >= 0 && key_len <= blake2b_key_max()) ? 1 : 0;

fn blake2b_contract_ok(out_len: int, key_len: int, msg_len: int) -> int =
  blake2b_out_len_ok(out_len) == 0 ? -3 :
  (blake2b_key_len_ok(key_len) == 0 ? -2 :
  ((msg_len < 0 || msg_len > blake2b_max_msg()) ? -1 : 0));
