// Canonical GS Standard Library: std/sha512 (ABI v1)
// FIPS 180-4 SHA-512 64-bit hash contracts (block=128, digest=64, rounds=80).
import std/bits

fn std_sha512_block_len() -> int = 128;
fn std_sha512_digest_len() -> int = 64;
fn std_sha512_rounds() -> int = 80;
fn std_sha512_blocks_for_len(msg_len:int) -> int =
  msg_len >= 0 ? ((msg_len + 17 + 127) / 128) : -1;
