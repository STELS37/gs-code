// mcp_binary_read_frame_guards_pure.gs — pure-GS guards from src/mcp-stdio.mjs:3771-3880 (W100)
// Deterministic zero-libc ELF64, 8x uint32/int64 LE stdin -> 1x int64 LE stdout.

fn acquire_read_req_ok(has_expected_rev: int, has_metadata: int, valid_digest: int, mime_valid: int) -> int =
  (has_expected_rev == 0 && has_metadata == 1 && valid_digest == 1 && mime_valid == 1) ? 1 : 0;

fn acquire_read_rebase_action(is_conflict: int, rebases: int) -> int =
  (is_conflict == 1 && rebases < 16) ? 1 : 0;

fn serve_read_http_status(is_partial: int) -> int =
  is_partial == 1 ? 206 : 200;

fn hash_state_update_ok(finished: int, is_bytes: int, exceeds_max: int) -> int =
  (finished == 0 && is_bytes == 1 && exceeds_max == 0) ? 1 : 0;

fn hash_block_fill(used: int, data_len: int, block_bytes: int) -> int =
  (block_bytes > 0 && (used + data_len >= block_bytes)) ? 1 : 0;

fn hash_aligned_blocks(data_len: int, block_bytes: int) -> int =
  block_bytes == 0 ? 0 : (data_len / block_bytes);

fn has_object_status(is_file: int, is_enoent: int) -> int =
  is_file == 1 ? 1 : (is_enoent == 1 ? 0 : 2);

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? acquire_read_req_ok(a, b, c, d) :
  mode == 1 ? acquire_read_rebase_action(a, b) :
  mode == 2 ? serve_read_http_status(a) :
  mode == 3 ? hash_state_update_ok(a, b, c) :
  mode == 4 ? hash_block_fill(a, b, c) :
  mode == 5 ? hash_aligned_blocks(a, b) :
  mode == 6 ? has_object_status(a, b) :
  0;
