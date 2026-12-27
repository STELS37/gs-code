import "std/frame-envelope.gs"
// std/frame_envelope_schema.gs — Canonical Machine-Readable Schema for GS Frame Envelope v1 (GSE4)
// Extends (does NOT duplicate) `std/frame-envelope.gs` with field descriptors, capability bits,
// region offsets, and cross-binding conformance contracts for HTTP/JSON, Unix sock, C FFI, and WASM.

// Region geometry (i32 word counts) for --regions 4 --scalars 0 --geo 64,16,64,16,0,0,0,0

// Header field indices inside region r1 (hdr)
// Auth field indices inside region r3 (auth)

// Capability bitmask constants
/// [frame envelope schema] fschema cap all. Params: (none). Returns: int (negative/non-zero signals contract error).
fn fschema_cap_all() -> int = 31;

// Validate caller-supplied region capacities against canonical GSE4 geometry
/// [frame envelope schema] fschema geo ok. Params: (resp_cap, hdr_cap, req_cap, auth_cap). Returns: int (negative/non-zero signals contract error).
fn fschema_geo_ok(resp_cap: int, hdr_cap: int, req_cap: int, auth_cap: int) -> int =
  resp_cap >= 64 &&
  hdr_cap >= 16 &&
  req_cap >= 64 &&
  auth_cap >= 16 ? 1 : 0;

// Validate capability mask fits within declared canonical capability bits
/// [frame envelope schema] fschema cap mask ok. Params: (mask). Returns: int (negative/non-zero signals contract error).
fn fschema_cap_mask_ok(mask: int) -> int =
  mask >= 0 && (mask & fschema_cap_all()) == mask ? 1 : 0;

// Total wire bytes for a GSE4 frame with req_len payload words and auth_len auth words
/// [frame envelope schema] fschema wire bytes. Params: (req_len, auth_len). Returns: int (negative/non-zero signals contract error).
fn fschema_wire_bytes(req_len: int, auth_len: int) -> int =
  req_len < 0 || req_len > 64 ||
  auth_len < 5 || auth_len > 16
    ? -1
    : (8 + req_len + auth_len) * 4;

/// [frame envelope schema] Restored public zero-arg const getter (Wave 2, from 6b270d13).
fn fschema_region_count() -> int = 4;

/// [frame envelope schema] Restored public zero-arg const getter (Wave 3, from 6b270d13).
fn fschema_resp_cap() -> int = 64;
/// [frame envelope schema] Restored public zero-arg const getter (Wave 3, from 6b270d13).
fn fschema_auth_cap() -> int = 16;

/// [frame envelope schema] Restored public zero-arg const getter (Wave 5, from 6b270d13).
fn fschema_hdr_cap() -> int = 16;

/// Restored Wave 6 (6b270d137): frame schema request capacity.
fn fschema_req_cap() -> int = 64;
