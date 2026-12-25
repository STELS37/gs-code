// Canonical GS Standard Library: std/poly1305 (ABI v1)
// RFC 8439 Poly1305 one-time authenticator contracts (key=32, tag=16, block=16).
import std/bits

fn std_poly1305_key_len() -> int = 32;
fn std_poly1305_tag_len() -> int = 16;
fn std_poly1305_block_len() -> int = 16;
fn std_poly1305_params_ok(key_len:int, tag_len:int) -> int =
  (key_len == 32 && tag_len == 16) ? 1 : 0;
fn std_poly1305_blocks_for_len(msg_len:int) -> int =
  msg_len > 0 ? ((msg_len + 15) / 16) : 0;
