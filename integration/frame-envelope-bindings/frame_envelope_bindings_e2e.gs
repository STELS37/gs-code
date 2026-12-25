import std/frame_envelope_schema
import std/bindgen_http_json
import std/bindgen_unix_sock
import std/bindgen_c_ffi
import std/bindgen_wasm
import std/service_descriptor
import std/idl_emitter
import std/bindgen_emit_http
import std/bindgen_emit_ipc
// integration/frame-envelope-bindings/frame_envelope_bindings_e2e.gs
// Pure-GS E2E contract & negative-test verifier for Pillar 4 bindings.
// Compiled with: --regions 1 --scalars 1 --geo 64,0,0 --scalar-result

fn feb_check_http_pos() -> int =
  bhttp_target_id() == 1 &&
  bhttp_max_body_bytes() == 65536 &&
  bhttp_content_type_code() == 1 &&
  bhttp_status_code(0) == 200 &&
  bhttp_status_code(1) == 400 &&
  bhttp_status_code(2) == 400 &&
  bhttp_status_code(3) == 413 &&
  bhttp_status_code(4) == 400 &&
  bhttp_status_code(5) == 403 &&
  bhttp_status_code(6) == 408 &&
  bhttp_status_code(7) == 401 &&
  bhttp_content_len_ok(0) == 1 &&
  bhttp_content_len_ok(65536) == 1 &&
  bhttp_method_ok(1) == 1 &&
  bhttp_method_ok(2) == 1 &&
  bhttp_json_budget_bytes(8, 5) == 128 + ((8 + 8 + 5) * 4) * 4
    ? 1 : 0;

fn feb_check_unix_pos() -> int =
  busock_target_id() == 2 &&
  busock_max_path_len() == 107 &&
  busock_o_nofollow() == 131072 &&
  busock_frame_prefix_bytes() == 4 &&
  busock_max_frame_bytes() == 4096 &&
  busock_path_len_ok(1) == 1 &&
  busock_path_len_ok(107) == 1 &&
  busock_flags_safe(131072) == 1 &&
  busock_flags_safe(131072 | 524288) == 1 &&
  busock_frame_bytes(8, 5) == 4 + (8 + 8 + 5) * 4
    ? 1 : 0;

fn feb_check_cffi_pos() -> int =
  bcffi_target_id() == 3 &&
  bcffi_abi_sysv64() == 1 &&
  bcffi_arg_count() == 8 &&
  bcffi_word_align() == 4 &&
  bcffi_errno_map(0) == 0 &&
  bcffi_errno_map(1) == -22 &&
  bcffi_errno_map(2) == -22 &&
  bcffi_errno_map(3) == -75 &&
  bcffi_errno_map(4) == -38 &&
  bcffi_errno_map(5) == -13 &&
  bcffi_errno_map(6) == -110 &&
  bcffi_errno_map(7) == -1 &&
  bcffi_ptr_aligned(4096) == 1 &&
  bcffi_ptr_aligned(1028) == 1 &&
  bcffi_abi_ok(64, 16, 64, 16) == 1
    ? 1 : 0;

fn feb_check_wasm_pos() -> int =
  bwasm_target_id() == 4 &&
  bwasm_page_bytes() == 65536 &&
  bwasm_resp_offset() == 0 &&
  bwasm_hdr_offset() == 256 &&
  bwasm_req_offset() == 320 &&
  bwasm_auth_offset() == 576 &&
  bwasm_total_bytes() == 640 &&
  bwasm_mem_ok(65536) == 1 &&
  bwasm_mem_ok(131072) == 1 &&
  bwasm_offset_ok(0, 64, 65536) == 1 &&
  bwasm_offset_ok(256, 16, 65536) == 1 &&
  bwasm_offset_ok(320, 64, 65536) == 1 &&
  bwasm_offset_ok(576, 16, 65536) == 1
    ? 1 : 0;

fn feb_check_sdesc_idl_pos(buf: ints) -> int =
  let v_rc = sdesc_validate(7, 3, 31, 64, 64, 5000, 255) in
  let fp1 = sdesc_fingerprint(7, 3, 31, 64, 64, 5000, 255) in
  let fp2 = sdesc_fingerprint(7, 3, 31, 64, 64, 5000, 255) in
  let fp3 = sdesc_fingerprint(8, 3, 31, 64, 64, 5000, 255) in
  let op_ok = sdesc_op_ok(1, 3, 31, 16, 64, 8, 64, 1000, 5000) in
  let idl_rc = idl_emit_header(buf, 7, 3, 15, 31, 64, 64, 5000, 255) in
  let std_gap = ints_get(buf, 0, -1) == 0 ? 1 : 0 in
  let b0 = ints_set(buf, 0, idl_magic()) in
  let b1 = ints_set(b0, 7, fp1 ^ (15 * 53)) in
  v_rc == 0 && fp1 == fp2 && fp1 != fp3 && op_ok == 1 &&
  idl_rc == 0 && std_gap == 1 &&
  ints_get(b1, 0, -1) == idl_magic() &&
  ints_get(b1, 7, -1) == (fp1 ^ (15 * 53)) &&
  idl_max_budget_bytes(15, 64) == bhttp_json_budget_bytes(64, 5) &&
  idl_max_budget_bytes(8, 64) == 640
    ? 1 : -5;

fn feb_check_emitters_pos(buf: ints) -> int =
  bemit_http_op(buf, 7, 1, 1, 8, 5, 2000) == 0 &&
  bemit_http_status_table(buf) == 0 &&
  bemit_unix_op(buf, 7, 2, 24, 8, 5, 131072) == 0 &&
  bemit_cffi_errno_table(buf) == 0 &&
  bemit_wasm_layout(buf, 65536) == 0
    ? 1 : 0;

fn feb_neg_http() -> int =
  bhttp_content_len_ok(-1) == 0 &&
  bhttp_content_len_ok(65537) == 0 &&
  bhttp_method_ok(0) == 0 &&
  bhttp_method_ok(3) == 0 &&
  bhttp_status_code(8) == 500 &&
  bhttp_status_code(-1) == 500 &&
  bhttp_json_budget_bytes(65, 5) == -1 &&
  bhttp_json_budget_bytes(8, 4) == -1
    ? 11 : -11;

fn feb_neg_unix() -> int =
  busock_path_len_ok(0) == 0 &&
  busock_path_len_ok(108) == 0 &&
  busock_flags_safe(0) == 0 &&
  busock_flags_safe(524288) == 0 &&
  busock_frame_bytes(65, 5) == -1 &&
  busock_frame_bytes(8, 17) == -1
    ? 12 : -12;

fn feb_neg_cffi() -> int =
  bcffi_ptr_aligned(0) == 0 &&
  bcffi_ptr_aligned(1) == 0 &&
  bcffi_ptr_aligned(3) == 0 &&
  bcffi_abi_ok(63, 16, 64, 16) == 0 &&
  bcffi_abi_ok(64, 15, 64, 16) == 0 &&
  bcffi_abi_ok(64, 16, 63, 16) == 0 &&
  bcffi_abi_ok(64, 16, 64, 15) == 0 &&
  bcffi_errno_map(99) == -5
    ? 13 : -13;

fn feb_neg_wasm() -> int =
  bwasm_mem_ok(0) == 0 &&
  bwasm_mem_ok(640) == 0 &&
  bwasm_mem_ok(65535) == 0 &&
  bwasm_offset_ok(-4, 16, 65536) == 0 &&
  bwasm_offset_ok(2, 16, 65536) == 0 &&
  bwasm_offset_ok(65536, 1, 65536) == 0
    ? 14 : -14;

fn feb_neg_sdesc_idl(buf: ints) -> int =
  sdesc_validate(0, 3, 31, 64, 64, 5000, 255) == 1 &&
  sdesc_validate(7, 0, 31, 64, 64, 5000, 255) == 2 &&
  sdesc_validate(7, 65, 31, 64, 64, 5000, 255) == 2 &&
  sdesc_validate(7, 3, 32, 64, 64, 5000, 255) == 3 &&
  sdesc_validate(7, 3, 31, 65, 64, 5000, 255) == 4 &&
  sdesc_validate(7, 3, 31, 64, 64, 0, 255) == 5 &&
  sdesc_validate(7, 3, 31, 64, 64, 60001, 255) == 5 &&
  sdesc_validate(7, 3, 31, 64, 64, 5000, 256) == 6 &&
  sdesc_op_ok(1, 8, 1, 8, 64, 8, 64, 1000, 5000) == 0 &&
  idl_target_mask_ok(0) == 0 &&
  idl_target_mask_ok(16) == 0 &&
  idl_emit_header(buf, 7, 3, 0, 31, 64, 64, 5000, 255) == 8 &&
  idl_emit_header(buf, 7, 3, 16, 31, 64, 64, 5000, 255) == 8
    ? 15 : -15;

fn feb_neg_emitters(buf: ints) -> int =
  bemit_http_op(buf, 0, 1, 1, 8, 5, 2000) == 1 &&
  bemit_http_op(buf, 7, 1, 9, 8, 5, 2000) == 2 &&
  bemit_http_op(buf, 7, 1, 1, 65, 5, 2000) == 3 &&
  bemit_http_op(buf, 7, 1, 1, 8, 5, 0) == 4 &&
  bemit_unix_op(buf, 0, 1, 16, 8, 5, 131072) == 1 &&
  bemit_unix_op(buf, 7, 1, 108, 8, 5, 131072) == 2 &&
  bemit_unix_op(buf, 7, 1, 16, 8, 5, 0) == 3 &&
  bemit_unix_op(buf, 7, 1, 16, 65, 5, 131072) == 4 &&
  bemit_wasm_layout(buf, 65535) == 1 &&
  bemit_wasm_layout(buf, 0) == 1
    ? 16 : -16;

fn feb_pos_suite(buf: ints) -> int =
  let r5 = feb_check_sdesc_idl_pos(buf) in
  feb_check_http_pos() != 1 ? -1 :
  (feb_check_unix_pos() != 1 ? -2 :
  (feb_check_cffi_pos() != 1 ? -3 :
  (feb_check_wasm_pos() != 1 ? -4 :
  (r5 != 1 ? r5 :
  (feb_check_emitters_pos(buf) != 1 ? -6 : 100)))));

fn feb_e2e_main(buf: ints, mode: int) -> int =
  mode == 0 ? feb_pos_suite(buf) :
  (mode == 1 ? feb_neg_http() :
  (mode == 2 ? feb_neg_unix() :
  (mode == 3 ? feb_neg_cffi() :
  (mode == 4 ? feb_neg_wasm() :
  (mode == 5 ? feb_neg_sdesc_idl(buf) :
  (mode == 6 ? feb_neg_emitters(buf) : -99))))));
