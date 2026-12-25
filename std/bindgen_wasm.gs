import std/frame_envelope_schema
// std/bindgen_wasm.gs — Pure-GS WebAssembly linear-memory ABI binding contract for GSE4 envelopes
// Deterministic 64 KiB page-bounded layout for (resp, hdr, req, auth) in little-endian i32 words.

fn bwasm_target_id() -> int = 4;
fn bwasm_page_bytes() -> int = 65536;
fn bwasm_resp_offset() -> int = 0;       // 64 * 4 = 256 B
fn bwasm_hdr_offset() -> int = 256;      // 16 * 4 = 64 B
fn bwasm_req_offset() -> int = 320;      // 64 * 4 = 256 B
fn bwasm_auth_offset() -> int = 576;     // 16 * 4 = 64 B
fn bwasm_total_bytes() -> int = 640;

// Verify WASM linear memory size holds the full 4-region GSE4 layout without OOB trap
fn bwasm_mem_ok(mem_bytes: int) -> int =
  mem_bytes >= bwasm_total_bytes() && (mem_bytes % bwasm_page_bytes()) == 0 ? 1 : 0;

// Verify caller-supplied region byte offset is 4-byte aligned and inside linear memory
fn bwasm_offset_ok(off: int, region_words: int, mem_bytes: int) -> int =
  off >= 0 && (off & 3) == 0 && region_words >= 0 &&
  off + region_words * 4 <= mem_bytes ? 1 : 0;
