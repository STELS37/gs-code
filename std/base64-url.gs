// Canonical GS Standard Library: std/base64-url (ABI v1)
// Scalar contract facade matching selfhost-pure-gs/subsystems/base64-url/base64_url.gs (RFC 4648).
import std/binary

fn std_b64_region_words() -> int = 2048;
fn std_b64_max_in_bytes() -> int = 1024;
fn std_b64_mode_std_enc() -> int = 0;
fn std_b64_mode_url_enc() -> int = 1;
fn std_b64_mode_std_dec() -> int = 2;
fn std_b64_mode_url_dec() -> int = 3;

fn std_b64_encoded_len(in_bytes:int, unpadded:int) -> int =
  let safe = std_max(0, in_bytes) in
  unpadded != 0 ? ((safe * 4 + 2) / 3) : (((safe + 2) / 3) * 4);
