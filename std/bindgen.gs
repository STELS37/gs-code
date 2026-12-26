// Consolidated pure-GS domain module: std/bindgen.gs
// Members: std/bindgen_c_ffi.gs, std/bindgen_emit_http.gs, std/bindgen_emit_ipc.gs, std/bindgen_http_json.gs, std/bindgen_unix_sock.gs, std/bindgen_wasm.gs

// === begin std/bindgen_c_ffi.gs ===
import std/frame_envelope_schema
// std/bindgen_c_ffi.gs — Pure-GS zero-libc C/SysV64 FFI stub binding contract for GSE4 envelopes
// Maps the 4-region ABI (resp, hdr, req, auth) to (ptr, cap) pairs with fail-closed negative errno.

fn bcffi_arg_count() -> int = 8; // 4 regions x (i32 *ptr, usize cap)
// Map GSE4 status code (0..7) to fail-closed negative POSIX errno convention
fn bcffi_errno_map(env_status: int) -> int =
  env_status == 0 ? 0 :
  (env_status == 1 ? -22 :   // EINVAL (bad magic)
  (env_status == 2 ? -22 :   // EINVAL (bad version)
  (env_status == 3 ? -75 :   // EOVERFLOW (bounds)
  (env_status == 4 ? -38 :   // ENOSYS (bad opcode)
  (env_status == 5 ? -13 :   // EACCES (cap denied)
  (env_status == 6 ? -110 :  // ETIMEDOUT (expired)
  (env_status == 7 ? -1 : -5))))))); // EPERM (bad tag) / EIO (unknown)

// Verify pointer alignment to 4-byte i32 word boundary
fn bcffi_ptr_aligned(addr: int) -> int =
  addr != 0 && (addr & (4 - 1)) == 0 ? 1 : 0;

// Verify FFI region capacities satisfy GSE4 minimum geometry
fn bcffi_abi_ok(resp_cap: int, hdr_cap: int, req_cap: int, auth_cap: int) -> int =
  fschema_geo_ok(resp_cap, hdr_cap, req_cap, auth_cap);
// === end std/bindgen_c_ffi.gs ===

// === begin std/bindgen_emit_http.gs ===
import std/service_descriptor
import std/bindgen_http_json
// std/bindgen_emit_http.gs — Deterministic HTTP/JSON Client Stub Descriptor Emitter (Pure-GS)
// Emits canonical route/method/budget/status-map descriptor words for a GSE4 service op.

fn bemit_http_magic() -> int = 1213486160; // "HTTP"

// Emit 6-word HTTP binding descriptor for one operation into `out`:
// [0]=magic, [1]=service_id, [2]=op_id, [3]=method(1=POST,2=GET), [4]=body_budget, [5]=timeout_ms
fn bemit_http_op(out: ints, service_id: int, op_id: int, method_code: int,
                 op_req: int, auth_len: int, timeout_ms: int) -> ints =
  service_id <= 0 || op_id <= 0 ? ints_set(out, 0, -1) :
  (bhttp_method_ok(method_code) == 0 ? ints_set(out, 0, -2) :
  let budget = bhttp_json_budget_bytes(op_req, auth_len) in
  budget < 0 || budget > 65536 ? ints_set(out, 0, -3) :
  (timeout_ms < 1 || timeout_ms > sdesc_max_timeout_ms() ? ints_set(out, 0, -4) :
  let r0 = ints_set(out, 0, bemit_http_magic()) in
  let r1 = ints_set(r0, 1, service_id) in
  let r2 = ints_set(r1, 2, op_id) in
  let r3 = ints_set(r2, 3, method_code) in
  let r4 = ints_set(r3, 4, budget) in
  ints_set(r4, 5, timeout_ms)));

// Emit full 8-entry HTTP status mapping table for GSE4 codes 0..7
fn bemit_http_status_table(out: ints) -> ints =
  let r0 = ints_set(out, 0, bhttp_status_code(0)) in
  let r1 = ints_set(r0, 1, bhttp_status_code(1)) in
  let r2 = ints_set(r1, 2, bhttp_status_code(2)) in
  let r3 = ints_set(r2, 3, bhttp_status_code(3)) in
  let r4 = ints_set(r3, 4, bhttp_status_code(4)) in
  let r5 = ints_set(r4, 5, bhttp_status_code(5)) in
  let r6 = ints_set(r5, 6, bhttp_status_code(6)) in
  ints_set(r6, 7, bhttp_status_code(7));
// === end std/bindgen_emit_http.gs ===

// === begin std/bindgen_emit_ipc.gs ===
import std/service_descriptor
import std/bindgen_unix_sock
import std/bindgen_c_ffi
import std/bindgen_wasm
// std/bindgen_emit_ipc.gs — Deterministic AF_UNIX, C-FFI & Wasm Stub Descriptor Emitter (Pure-GS)
// Emits canonical IPC/ABI wire specs enforcing O_NOFOLLOW=0400000, SysV64 alignment & Wasm page bounds.

fn bemit_ipc_magic() -> int = 1229996849; // "IPC1"

// Emit 6-word AF_UNIX descriptor into `out`:
// [0]=magic, [1]=service_id, [2]=op_id, [3]=path_len, [4]=frame_bytes, [5]=o_nofollow
fn bemit_unix_op(out: ints, service_id: int, op_id: int, path_len: int,
                 op_req: int, auth_len: int, open_flags: int) -> ints =
  service_id <= 0 || op_id <= 0 ? ints_set(out, 0, -1) :
  (busock_path_len_ok(path_len) == 0 ? ints_set(out, 0, -2) :
  (busock_flags_safe(open_flags) == 0 ? ints_set(out, 0, -3) :
  let fb = busock_frame_bytes(op_req, auth_len) in
  fb < 0 ? ints_set(out, 0, -4) :
  let r0 = ints_set(out, 0, bemit_ipc_magic()) in
  let r1 = ints_set(r0, 1, service_id) in
  let r2 = ints_set(r1, 2, op_id) in
  let r3 = ints_set(r2, 3, path_len) in
  let r4 = ints_set(r3, 4, fb) in
  ints_set(r4, 5, busock_o_nofollow())));

// Emit full 8-entry POSIX negative errno table for C-FFI binding (GSE4 codes 0..7)
fn bemit_cffi_errno_table(out: ints) -> ints =
  let r0 = ints_set(out, 0, bcffi_errno_map(0)) in
  let r1 = ints_set(r0, 1, bcffi_errno_map(1)) in
  let r2 = ints_set(r1, 2, bcffi_errno_map(2)) in
  let r3 = ints_set(r2, 3, bcffi_errno_map(3)) in
  let r4 = ints_set(r3, 4, bcffi_errno_map(4)) in
  let r5 = ints_set(r4, 5, bcffi_errno_map(5)) in
  let r6 = ints_set(r5, 6, bcffi_errno_map(6)) in
  ints_set(r6, 7, bcffi_errno_map(7));

// Emit 5-word Wasm linear-memory layout descriptor into `out`
fn bemit_wasm_layout(out: ints, mem_bytes: int) -> ints =
  bwasm_mem_ok(mem_bytes) == 0 ? ints_set(out, 0, -1) :
  let r0 = ints_set(out, 0, 0) in
  let r1 = ints_set(r0, 1, bwasm_hdr_offset()) in
  let r2 = ints_set(r1, 2, bwasm_req_offset()) in
  let r3 = ints_set(r2, 3, bwasm_auth_offset()) in
  ints_set(r3, 4, bwasm_total_bytes());
// === end std/bindgen_emit_ipc.gs ===

// === begin std/bindgen_http_json.gs ===
import std/frame_envelope_schema
// std/bindgen_http_json.gs — Pure-GS HTTP/JSON thin binding generator contract for GSE4 envelopes
// Deterministic status mapping, Content-Length bounds, and zero-heap request validation.

// Map GSE4 fail-closed status code (0..7) to canonical HTTP status code
fn bhttp_status_code(env_status: int) -> int =
  env_status == 0 ? 200 :
  (env_status == 1 ? 400 :
  (env_status == 2 ? 400 :
  (env_status == 3 ? 413 :
  (env_status == 4 ? 400 :
  (env_status == 5 ? 403 :
  (env_status == 6 ? 408 :
  (env_status == 7 ? 401 : 500)))))));

// Validate Content-Length header fits within bounded JSON envelope limit
fn bhttp_content_len_ok(content_len: int) -> int =
  content_len >= 0 && content_len <= 65536 ? 1 : 0;

// Validate HTTP method code (1=POST for RPC dispatch, 2=GET for schema introspection)
fn bhttp_method_ok(method_code: int) -> int =
  method_code == 1 || method_code == 2 ? 1 : 0;

// Compute conservative JSON envelope upper bound in bytes for a GSE4 frame
fn bhttp_json_budget_bytes(req_len: int, auth_len: int) -> int =
  let wb = fschema_wire_bytes(req_len, auth_len) in
  wb < 0 ? -1 : 128 + wb * 4;
// === end std/bindgen_http_json.gs ===

// === begin std/bindgen_unix_sock.gs ===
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
// === end std/bindgen_unix_sock.gs ===

// === begin std/bindgen_wasm.gs ===
import std/frame_envelope_schema
// std/bindgen_wasm.gs — Pure-GS WebAssembly linear-memory ABI binding contract for GSE4 envelopes
// Deterministic 64 KiB page-bounded layout for (resp, hdr, req, auth) in little-endian i32 words.

fn bwasm_hdr_offset() -> int = 256;      // 16 * 4 = 64 B
fn bwasm_req_offset() -> int = 320;      // 64 * 4 = 256 B
fn bwasm_auth_offset() -> int = 576;     // 16 * 4 = 64 B
fn bwasm_total_bytes() -> int = 640;

// Verify WASM linear memory size holds the full 4-region GSE4 layout without OOB trap
fn bwasm_mem_ok(mem_bytes: int) -> int =
  mem_bytes >= bwasm_total_bytes() && (mem_bytes % 65536) == 0 ? 1 : 0;

// Verify caller-supplied region byte offset is 4-byte aligned and inside linear memory
fn bwasm_offset_ok(off: int, region_words: int, mem_bytes: int) -> int =
  off >= 0 && (off & 3) == 0 && region_words >= 0 &&
  off + region_words * 4 <= mem_bytes ? 1 : 0;
// === end std/bindgen_wasm.gs ===
