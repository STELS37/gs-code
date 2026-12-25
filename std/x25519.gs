// Canonical GS Standard Library: std/x25519 (ABI v1)
// Scalar contract facade matching selfhost-pure-gs/subsystems/x25519/x25519_protocol.gs (RFC 7748).
import std/sha256

fn std_x25519_key_bytes() -> int = 32;
fn std_x25519_region_words() -> int = 2048;
fn std_x25519_mode_scalarmult() -> int = 0;
fn std_x25519_mode_base() -> int = 1;

fn std_x25519_valid_mode(mode:int) -> int =
  (mode == 0 || mode == 1) ? 1 : 0;
