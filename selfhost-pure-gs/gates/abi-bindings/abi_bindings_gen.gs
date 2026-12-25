// Pure-GS Pillar 4 Universal ABI Binding Generator & Contract Verifier (C-FREEZE: zero C).
// Targets canonical `std/frame-envelope` (GSE4 v1, 4 regions: r0=resp[64], r1=hdr[16], r2=req[64], r3=auth[16]).
//
// Input scalars (6):
//   target_enum : 1=HTTP/JSON, 2=UNIX_SOCKET, 3=C_FFI_HEADER, 4=WASM_EXPORT
//   magic       : must equal 1196639540 ("GSE4")
//   version     : must equal 1
//   req_len     : 0..64 (in 8-byte words)
//   auth_len    : 5..16 (in 8-byte words; minimum 5 words required by fenv_validate)
//   flags       : 0..15 (bit0=STREAM, bit1=READONLY, bit2=ZERO_COPY, bit3=AUTH_REQUIRED)
//
// Return value:
//   > 0 : target_enum * 100000 + version * 10000 + header_bytes * 10 + region_count
//   < 0 or 1..3 : fail-closed status code matching std/frame-envelope:
//     -201 = BIND_ERR_TARGET
//        1 = ENV_ERR_BAD_MAGIC
//        2 = ENV_ERR_BAD_VERSION
//        3 = ENV_ERR_BOUNDS (truncated auth_len < 5 or oversized req_len > 64)
//     -202 = BIND_ERR_BAD_FLAGS

fn abi_magic() -> int = 1196639540;
fn abi_version() -> int = 1;
fn abi_header_bytes() -> int = 64;
fn abi_regions() -> int = 4;

fn abi_target_descriptor(target: int, ver: int) -> int =
  (target * 100000) + (ver * 10000) + (abi_header_bytes() * 10) + abi_regions();

fn abi_bind_verify(target: int, magic: int, ver: int, req_len: int, auth_len: int, flags: int) -> int =
  (target < 1 || target > 4) ? -201 :
  (magic != abi_magic() ? 1 :
  (ver != abi_version() ? 2 :
  ((req_len < 0 || req_len > 64 || auth_len < 5 || auth_len > 16) ? 3 :
  ((flags < 0 || flags > 15) ? -202 :
  abi_target_descriptor(target, ver)))));
