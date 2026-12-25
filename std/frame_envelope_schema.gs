import std/frame-envelope
// std/frame_envelope_schema.gs — Canonical Machine-Readable Schema for GS Frame Envelope v1 (GSE4)
// Extends (does NOT duplicate) `std/frame-envelope.gs` with field descriptors, capability bits,
// region offsets, and cross-binding conformance contracts for HTTP/JSON, Unix sock, C FFI, and WASM.

// Region geometry (i32 word counts) for --regions 4 --scalars 0 --geo 64,16,64,16,0,0,0,0
fn fschema_region_count() -> int = 4;
fn fschema_resp_cap() -> int = 64;
fn fschema_hdr_cap() -> int = 16;
fn fschema_req_cap() -> int = 64;
fn fschema_auth_cap() -> int = 16;
fn fschema_word_bytes() -> int = 4;

// Header field indices inside region r1 (hdr)
fn fschema_hdr_magic_idx() -> int = 0;
fn fschema_hdr_version_idx() -> int = 1;
fn fschema_hdr_opcode_idx() -> int = 2;
fn fschema_hdr_req_len_idx() -> int = 3;
fn fschema_hdr_auth_len_idx() -> int = 4;
fn fschema_hdr_req_cap_idx() -> int = 5;
fn fschema_hdr_nonce_idx() -> int = 6;
fn fschema_hdr_deadline_idx() -> int = 7;
fn fschema_hdr_min_words() -> int = 8;

// Auth field indices inside region r3 (auth)
fn fschema_auth_principal_idx() -> int = 0;
fn fschema_auth_role_idx() -> int = 1;
fn fschema_auth_granted_cap_idx() -> int = 2;
fn fschema_auth_now_epoch_idx() -> int = 3;
fn fschema_auth_token_tag_idx() -> int = 4;
fn fschema_auth_min_words() -> int = 5;

// Capability bitmask constants
fn fschema_cap_read() -> int = 1;
fn fschema_cap_write() -> int = 2;
fn fschema_cap_exec() -> int = 4;
fn fschema_cap_admin() -> int = 8;
fn fschema_cap_net() -> int = 16;
fn fschema_cap_all() -> int = 31;

// Validate caller-supplied region capacities against canonical GSE4 geometry
fn fschema_geo_ok(resp_cap: int, hdr_cap: int, req_cap: int, auth_cap: int) -> int =
  resp_cap >= fschema_resp_cap() &&
  hdr_cap >= fschema_hdr_cap() &&
  req_cap >= fschema_req_cap() &&
  auth_cap >= fschema_auth_cap() ? 1 : 0;

// Validate capability mask fits within declared canonical capability bits
fn fschema_cap_mask_ok(mask: int) -> int =
  mask >= 0 && (mask & fschema_cap_all()) == mask ? 1 : 0;

// Total wire bytes for a GSE4 frame with req_len payload words and auth_len auth words
fn fschema_wire_bytes(req_len: int, auth_len: int) -> int =
  req_len < 0 || req_len > fschema_req_cap() ||
  auth_len < fschema_auth_min_words() || auth_len > fschema_auth_cap()
    ? -1
    : (fschema_hdr_min_words() + req_len + auth_len) * fschema_word_bytes();
