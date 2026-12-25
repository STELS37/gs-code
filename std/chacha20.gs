// Canonical GS Standard Library: std/chacha20 (ABI v1)
// RFC 8439 ChaCha20 block + stream cipher contract helpers (20 rounds, 256-bit key, 96-bit nonce).
import std/bits

fn std_chacha20_key_len() -> int = 32;
fn std_chacha20_nonce_len() -> int = 12;
fn std_chacha20_block_len() -> int = 64;
fn std_chacha20_rounds() -> int = 20;
fn std_chacha20_const0() -> int = 1634760805; // "expa" (0x61707865)
fn std_chacha20_const1() -> int = 857760878;  // "nd 3" (0x3320646e)
fn std_chacha20_const2() -> int = 2036477234; // "2-by" (0x79622d32)
fn std_chacha20_const3() -> int = 1797285236; // "te k" (0x6b206574)

fn std_chacha20_params_ok(key_len:int, nonce_len:int, counter:int) -> int =
  (key_len == 32 && nonce_len == 12 && counter >= 0) ? 1 : 0;

fn std_chacha20_blocks_needed(msg_len:int) -> int =
  msg_len > 0 ? ((msg_len + 63) / 64) : 0;
