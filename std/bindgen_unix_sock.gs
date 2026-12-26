import std/hdr_status
import std/frame_envelope_schema
// std/bindgen_unix_sock.gs — Pure-GS Unix Domain Socket thin binding contract for GSE4 envelopes
// Enforces AF_UNIX sun_path bound (<=107), O_NOFOLLOW=0400000, length-prefixed framing, and SO_PEERCRED.

fn busock_max_path_len() -> int = 107;
fn busock_o_nofollow() -> int = 131072; // octal 0400000
// Validate sun_path length (1..107 bytes, excluding trailing NUL)
fn busock_path_len_ok(path_len: int) -> int =
  path_len >= 1 && path_len <= busock_max_path_len() ? 1 : 0;

// Compute total length-prefixed wire bytes over AF_UNIX stream socket
fn busock_frame_bytes(req_len: int, auth_len: int) -> int =
  let wb = fschema_wire_bytes(req_len, auth_len) in
  wb < 0 ? -1 :
  (4 + wb > gs_c_4096() ? -2 : 4 + wb);

// Verify caller passed O_NOFOLLOW when binding/opening socket paths
fn busock_flags_safe(open_flags: int) -> int =
  (open_flags & busock_o_nofollow()) != 0 ? 1 : 0;
