// mcp_gcm_keccak_frame_guards_pure.gs — pure-GS framing guards from src/mcp-stdio.mjs:3986-4090 (W104)
// Deterministic zero-libc ELF64, 8x uint32/int64 LE stdin -> 1x int64 LE stdout.

fn gcm_shape_extents_ok(key_len: int, nonce_len: int, decrypt: int, tag_len: int) -> int =
  (key_len == 32 && nonce_len == 12 && (decrypt == 0 || tag_len == 16)) ? 1 : 0;

fn gcm_record_bounds_ok(aad_len: int, data_len: int, record_bytes: int) -> int =
  (aad_len <= record_bytes && data_len <= record_bytes) ? 1 : 0;

fn gcm_record_word_count(header: int, aad_len: int, data_len: int) -> int =
  header + 4 * ((aad_len + 15) / 16) + 4 * ((data_len + 15) / 16);

fn gcm_read_admitted(admitted: int, status_word: int) -> int =
  (admitted == 1 && status_word == 1) ? 1 : 0;

fn gcm_transport_bind_ok(is_fn: int, header_safe: int, header: int, rec_safe: int) -> int =
  (is_fn == 1 && header_safe == 1 && header >= 104 && rec_safe == 1) ? 1 : 0;

fn gcm_resident_stdout_ok(status_zero: int, is_bytes: int, stdout_len: int, word_count: int) -> int =
  (status_zero == 1 && is_bytes == 1 && stdout_len == word_count * 4) ? 1 : 0;

fn keccak_profile_rate(profile_id: int) -> int =
  profile_id == 0 ? 144 :
  profile_id == 1 ? 136 :
  profile_id == 2 ? 104 :
  profile_id == 3 ? 72 :
  profile_id == 4 ? 168 :
  profile_id == 5 ? 136 :
  0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? gcm_shape_extents_ok(a, b, c, d) :
  mode == 1 ? gcm_record_bounds_ok(a, b, c) :
  mode == 2 ? gcm_record_word_count(a, b, c) :
  mode == 3 ? gcm_read_admitted(a, b) :
  mode == 4 ? gcm_transport_bind_ok(a, b, c, d) :
  mode == 5 ? gcm_resident_stdout_ok(a, b, c, d) :
  mode == 6 ? keccak_profile_rate(a) :
  0;
