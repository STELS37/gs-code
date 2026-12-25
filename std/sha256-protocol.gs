// Canonical GS Standard Library: std/sha256-protocol (ABI v1)
// Scalar contract facade matching selfhost-pure-gs/subsystems/sha256-protocol/sha256_protocol_i32.gs.
import std/sha256

fn std_sha256p_region_words() -> int = 2048;
fn std_sha256p_output_offset() -> int = 768;
fn std_sha256p_status_word() -> int = 188;
fn std_sha256p_len_word() -> int = 190;

fn std_sha256p_key_start_word(length:int) -> int =
  192 + ((std_max(0, length) + 3) / 4);
