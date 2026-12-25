import std/bindgen_c_ffi
import std/bindgen_http_json

// Pillar 5 ABI v2: C FFI pointer alignment + HTTP/JSON binding contract.
fn solve(addr:int, req_len:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && bhttp_method_ok(1) == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && bhttp_method_ok(9) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (addr + 16 + wb) : -1;
