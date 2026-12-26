// mcp_crypto_frame_size_guards_pure.gs — pure-GS framing guards from src/mcp-stdio.mjs:3881-3985 (W102)
// Deterministic zero-libc ELF64, 8x uint32/int64 LE stdin -> 1x int64 LE stdout.

fn hash_tail_bytes(used: int) -> int =
  used < 56 ? 64 : 128;

fn hmac_key_needs_norm(key_len: int) -> int =
  key_len > 64 ? 1 : 0;

fn hkdf_length_ok(is_safe_int: int, length: int) -> int =
  (is_safe_int == 1 && length <= 8160) ? 1 : 0;

fn gcm_arena_grow_pages(count: int, buf_bytes: int) -> int =
  (count * 4 <= buf_bytes) ? 0 : (((count * 4 - buf_bytes) + 65535) / 65536);

fn pack_words_full_bytes(length: int) -> int =
  length - (length % 4);

fn pack_words_rem_bytes(length: int) -> int =
  length % 4;

fn hkdf_chunk_bytes(remaining: int) -> int =
  remaining >= 32 ? 32 : remaining;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? hash_tail_bytes(a) :
  mode == 1 ? hmac_key_needs_norm(a) :
  mode == 2 ? hkdf_length_ok(a, b) :
  mode == 3 ? gcm_arena_grow_pages(a, b) :
  mode == 4 ? pack_words_full_bytes(a) :
  mode == 5 ? pack_words_rem_bytes(a) :
  mode == 6 ? hkdf_chunk_bytes(a) :
  0;
