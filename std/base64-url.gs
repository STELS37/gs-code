// Canonical GS Standard Library: std/base64-url (ABI v1)
// Scalar contract facade matching selfhost-pure-gs/subsystems/base64-url/base64_url.gs (RFC 4648).
import std/hdr_status
import std/binary

fn std_b64_max_in_bytes() -> int = 1024;
fn std_b64_encoded_len(in_bytes:int, unpadded:int) -> int =
  let safe = std_max(0, in_bytes) in
  unpadded != 0 ? ((safe * 4 + 2) / 3) : (((safe + 2) / 3) * 4);
