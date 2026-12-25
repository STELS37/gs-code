// Canonical GS Standard Library: std/sha256 (ABI v1)
// Scalar contract facade matching src/selfhost/sha256.gs (no duplicated engine).
import std/binary

fn std_sha256_workspace_words() -> int = 96;
fn std_sha256_block_bytes() -> int = 64;
fn std_sha256_digest_bytes() -> int = 32;
fn std_sha256_rounds() -> int = 64;

fn std_sha256_padded_bytes(msg_bytes:int) -> int =
  let safe = std_max(0, msg_bytes) in
  ((safe + 72) / 64) * 64;
