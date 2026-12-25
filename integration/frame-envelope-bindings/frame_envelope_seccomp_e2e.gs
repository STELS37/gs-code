import std/frame_envelope_schema
import std/bindgen_http_json
import std/bindgen_unix_sock
import std/bindgen_c_ffi
import std/bindgen_wasm
import std/service_descriptor
import std/idl_emitter
// integration/frame-envelope-bindings/frame_envelope_seccomp_e2e.gs
// Pure-GS Pillar 1 <-> Pillar 4 Integration Gate (C-FREEZE: zero C).
// Connects frame-envelope binding targets (http_json, unix_sock, c_ffi, wasm)
// with least-privilege seccomp-BPF policy enforcement:
//   0 = http_json : mask=195, insns=16, bytes=128, denied=60,  idl_bit=1
//   1 = unix_sock : mask=67,  insns=15, bytes=120, denied=188, idl_bit=2
//   2 = c_ffi     : mask=32,  insns=11, bytes=88,  denied=223, idl_bit=4
//   3 = wasm      : mask=0,   insns=8,  bytes=64,  denied=255, idl_bit=8
// Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 16,0,0,0,0,0,0,0 --region-result):
//   Input:
//     buf[0] = target_id (0..3)
//     buf[1] = requested_mask (0..255, must be subset of target mask)
//     buf[2] = openat_flags (O_NOFOLLOW=131072 mandatory if fs bits 12 requested)
//     buf[3] = default_ret (must equal SECCOMP_RET_KILL_PROCESS = 0x80000000)
//   Output:
//     buf[0] = status (0=OK, -102=no O_NOFOLLOW, -103=unknown effect bit,
//                      -501=unknown target, -502=privilege escalation,
//                      -503=non-KILL default return, -504=binding invariant fail)
//     buf[1] = target_effect_mask
//     buf[2] = expected_bpf_insns
//     buf[3] = expected_bpf_bytes
//     buf[4] = denied_mask
//     buf[5] = binding_ok (0/1)
//     buf[6] = idl_bit (1/2/4/8)
//     buf[7] = sdesc_ok (0/1)

fn fes_pack(buf: ints, st: int, mask: int, insns: int, denied: int, bok: int, bit: int, sok: int) -> ints =
  let b0 = ints_set(buf, 0, st) in
  let b1 = ints_set(b0, 1, mask) in
  let b2 = ints_set(b1, 2, insns) in
  let b3 = ints_set(b2, 3, insns * 8) in
  let b4 = ints_set(b3, 4, denied) in
  let b5 = ints_set(b4, 5, bok) in
  let b6 = ints_set(b5, 6, bit) in
  ints_set(b6, 7, sok);

fn fes_binding_ok(tid: int) -> int =
  tid == 0 ?
    ((bhttp_status_code(0) == 200 && bhttp_status_code(5) == 403 && bhttp_content_len_ok(65536) == 1 && bhttp_method_ok(1) == 1 && bhttp_json_budget_bytes(8, 5) == 464) ? 1 : 0) :
  (tid == 1 ?
    ((busock_path_len_ok(1) == 1 && busock_path_len_ok(107) == 1 && busock_flags_safe(131072) == 1 && busock_flags_safe(0) == 0 && busock_frame_bytes(8, 5) == 88) ? 1 : 0) :
  (tid == 2 ?
    ((bcffi_errno_map(0) == 0 && bcffi_errno_map(5) == -13 && bcffi_ptr_aligned(4096) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1) ? 1 : 0) :
  (tid == 3 ?
    ((bwasm_total_bytes() == 640 && bwasm_mem_ok(65536) == 1 && bwasm_offset_ok(0, 64, 65536) == 1 && bwasm_offset_ok(576, 16, 65536) == 1) ? 1 : 0) : 0)));

fn fes_sdesc_ok(bit: int) -> int =
  (idl_target_mask_ok(bit) == 1 && sdesc_validate(7, 3, 31, 64, 64, 5000, 255) == 0) ? 1 : 0;

fn fes_check_target(buf: ints, tid: int, req: int, oflags: int, def_ret: int, allow_mask: int, insns: int, bit: int) -> ints =
  let denied = 255 - allow_mask in
  let bok = fes_binding_ok(tid) in
  let sok = fes_sdesc_ok(bit) in
  let kill_ok = ((def_ret == -2147483648) || (def_ret == 2147483648)) ? 1 : 0 in
  (kill_ok == 0) ? fes_pack(buf, -503, allow_mask, insns, denied, bok, bit, sok) :
  (((req < 0) || (req > 255)) ? fes_pack(buf, -103, allow_mask, insns, denied, bok, bit, sok) :
  ((((req & 12) != 0) && ((oflags & 131072) == 0)) ? fes_pack(buf, -102, allow_mask, insns, denied, bok, bit, sok) :
  (((req & denied) != 0) ? fes_pack(buf, -502, allow_mask, insns, denied, bok, bit, sok) :
  (((bok != 1) || (sok != 1)) ? fes_pack(buf, -504, allow_mask, insns, denied, bok, bit, sok) :
  fes_pack(buf, 0, allow_mask, insns, denied, bok, bit, sok)))));

fn frame_envelope_seccomp_e2e(buf: ints) -> ints =
  let tid = ints_get(buf, 0, -1) in
  let req = ints_get(buf, 1, 0) in
  let oflags = ints_get(buf, 2, 0) in
  let def_ret = ints_get(buf, 3, 0) in
  tid == 0 ? fes_check_target(buf, 0, req, oflags, def_ret, 195, 16, 1) :
  (tid == 1 ? fes_check_target(buf, 1, req, oflags, def_ret, 67, 15, 2) :
  (tid == 2 ? fes_check_target(buf, 2, req, oflags, def_ret, 32, 11, 4) :
  (tid == 3 ? fes_check_target(buf, 3, req, oflags, def_ret, 0, 8, 8) :
  fes_pack(buf, -501, 0, 0, 0, 0, 0, 0))));
