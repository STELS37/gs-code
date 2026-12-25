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
  let r0 = ints_set(out, 0, bwasm_resp_offset()) in
  let r1 = ints_set(r0, 1, bwasm_hdr_offset()) in
  let r2 = ints_set(r1, 2, bwasm_req_offset()) in
  let r3 = ints_set(r2, 3, bwasm_auth_offset()) in
  ints_set(r3, 4, bwasm_total_bytes());
