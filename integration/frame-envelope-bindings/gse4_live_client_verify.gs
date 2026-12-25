import std/frame-envelope
import std/frame_envelope_schema
import std/bindgen_http_json
import std/bindgen_unix_sock
import std/bindgen_c_ffi
import std/bindgen_wasm

fn glv_parity(st: int, expect_http: int, expect_errno: int) -> int =
  bhttp_status_code(st) == expect_http && bcffi_errno_map(st) == expect_errno ? 1 : 0;

fn glv_test_http() -> int =
  bhttp_max_body_bytes() == 65536 &&
  bhttp_content_len_ok(0) == 1 &&
  bhttp_content_len_ok(65536) == 1 &&
  bhttp_content_len_ok(-1) == 0 &&
  bhttp_content_len_ok(65537) == 0 &&
  bhttp_method_ok(1) == 1 &&
  bhttp_method_ok(2) == 1 &&
  bhttp_method_ok(0) == 0 &&
  bhttp_json_budget_bytes(4, 5) == 400 &&
  bhttp_json_budget_bytes(65, 5) == -1 &&
  bhttp_status_code(8) == 500
    ? 1 : 0;

fn glv_test_unix() -> int =
  busock_max_path_len() == 107 &&
  busock_o_nofollow() == 131072 &&
  busock_frame_prefix_bytes() == 4 &&
  busock_max_frame_bytes() == 4096 &&
  busock_path_len_ok(1) == 1 &&
  busock_path_len_ok(107) == 1 &&
  busock_path_len_ok(0) == 0 &&
  busock_path_len_ok(108) == 0 &&
  busock_flags_safe(131072) == 1 &&
  busock_flags_safe(0) == 0 &&
  busock_frame_bytes(4, 5) == 72 &&
  busock_frame_bytes(65, 5) == -1 &&
  busock_frame_bytes(4, 4) == -1
    ? 1 : 0;

fn glv_test_cffi() -> int =
  bcffi_arg_count() == 8 &&
  bcffi_word_align() == 4 &&
  bcffi_ptr_aligned(4096) == 1 &&
  bcffi_ptr_aligned(0) == 0 &&
  bcffi_ptr_aligned(3) == 0 &&
  bcffi_abi_ok(64, 16, 64, 16) == 1 &&
  bcffi_abi_ok(63, 16, 64, 16) == 0 &&
  bcffi_errno_map(99) == -5
    ? 1 : 0;

fn glv_test_wasm() -> int =
  bwasm_page_bytes() == 65536 &&
  bwasm_resp_offset() == 0 &&
  bwasm_hdr_offset() == 256 &&
  bwasm_req_offset() == 320 &&
  bwasm_auth_offset() == 576 &&
  bwasm_total_bytes() == 640 &&
  bwasm_mem_ok(65536) == 1 &&
  bwasm_mem_ok(65535) == 0 &&
  bwasm_mem_ok(640) == 0 &&
  bwasm_offset_ok(576, 16, 65536) == 1 &&
  bwasm_offset_ok(2, 16, 65536) == 0
    ? 1 : 0;

fn glv_test_schema() -> int =
  fschema_region_count() == 4 &&
  fschema_resp_cap() == 64 &&
  fschema_hdr_cap() == 16 &&
  fschema_req_cap() == 64 &&
  fschema_auth_cap() == 16 &&
  fschema_word_bytes() == 4 &&
  fschema_hdr_min_words() == 8 &&
  fschema_auth_min_words() == 5 &&
  fschema_cap_all() == 31 &&
  fschema_cap_mask_ok(31) == 1 &&
  fschema_cap_mask_ok(32) == 0 &&
  fschema_cap_mask_ok(-1) == 0 &&
  fschema_wire_bytes(4, 5) == 68 &&
  fschema_wire_bytes(65, 5) == -1
    ? 1 : 0;

fn glv_test_status_map() -> int =
  glv_parity(0, 200, 0) +
  glv_parity(1, 400, -22) +
  glv_parity(2, 400, -22) +
  glv_parity(3, 413, -75) +
  glv_parity(4, 400, -38) +
  glv_parity(5, 403, -13) +
  glv_parity(6, 408, -110) +
  glv_parity(7, 401, -1);

fn glv_run_frame(hdr: ints, req: ints, auth: ints) -> int =
  let c_empty = fabi_slice_checksum(req, 0, 0) in
  let c_in = fabi_slice_checksum(req, 0, ints_get(hdr, 3, 0)) in
  let st_in = fenv_validate(hdr, req, auth, 64, 1, 3) in
  let http_in = bhttp_status_code(st_in) in
  c_empty * 1000000 + st_in * 1000 + http_in + (c_in == 527 ? 10000000 : 0);

fn gse4_live_client_verify(resp: ints, hdr: ints, req: ints, auth: ints) -> ints =
  let c_empty = fabi_slice_checksum(req, 0, 0) in
  let c_in = fabi_slice_checksum(req, 0, ints_get(hdr, 3, 0)) in
  let tag_in = fenv_expected_tag(hdr, req, auth) in
  let st_in = fenv_validate(hdr, req, auth, 64, 1, 3) in
  let http_in = bhttp_status_code(st_in) in
  let errno_in = bcffi_errno_map(st_in) in
  let tr_sum = glv_test_http() + glv_test_unix() + glv_test_cffi() + glv_test_wasm() + glv_test_schema() + glv_test_status_map() in
  let ok_all = tr_sum == 13 && c_empty == 0 ? 1 : 0 in
  let o0 = ints_set(resp, 0, 1196639540) in
  let o1 = ints_set(o0, 1, ok_all) in
  let o2 = ints_set(o1, 2, tr_sum) in
  let o3 = ints_set(o2, 3, c_in) in
  let o4 = ints_set(o3, 4, tag_in) in
  let o5 = ints_set(o4, 5, st_in) in
  let o6 = ints_set(o5, 6, http_in) in
  ints_set(o6, 7, errno_in);
