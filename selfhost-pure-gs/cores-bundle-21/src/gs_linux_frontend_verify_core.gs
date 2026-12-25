// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-machine-linux-frontend-verify.mjs (19,950 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: classify_mode_flags(mode_id) -> bitmask (1=module, 2=compiler, 4=region, 8=observe, 16=unified, 32=command)
//   mode 1: header_read_bytes(mode_id) -> 32(unified/command), 24(observe), 16(compiler/region), 8(expr/module)
//   mode 2: check_rel_target(target, entry, img_len) -> 1 if entry <= target < img_len else 0
//   mode 3: check_command_isolation(command_mode, isolation) -> 0 if both nonzero else 1
//   mode 4: check_body_window(start, end_idx, token_count) -> 1=valid, 0=invalid
//   mode 5: check_node_limit(count) -> 1 if 1 <= count <= 65536 else 0
//   mode 6: check_compaction_header(code_bytes, status, start_word, len_word) -> 1=valid, 0=invalid
//   mode 7: check_byte_word(w) -> 1 if w <= 255 else 0
//   mode 8: check_encoding_limit(enc) -> 1 if enc <= 7 else 0
//   mode 9: affine_offset(n, a, c) -> n * a + c

fn classify_mode_flags(mode_id: int) -> int =
  (mode_id == 0) ? 0 :
  (mode_id == 1) ? 1 :
  (mode_id == 2) ? 3 :
  (mode_id == 3) ? 7 :
  (mode_id == 4) ? 11 :
  (mode_id == 5) ? 27 :
  (mode_id == 6) ? 59 : 0;

fn header_read_bytes(mode_id: int) -> int =
  (mode_id >= 5) ? 32 :
  (mode_id == 4) ? 24 :
  (mode_id >= 2) ? 16 : 8;

fn check_rel_target(target: int, entry: int, img_len: int) -> int =
  (target >= entry) ? ((target < img_len) ? 1 : 0) : 0;

fn check_command_isolation(command_mode: int, isolation: int) -> int =
  (command_mode != 0) ? ((isolation != 0) ? 0 : 1) : 1;

fn check_body_window(start_idx: int, end_idx: int, token_count: int) -> int =
  (start_idx > token_count) ? 0 :
  (end_idx > token_count) ? 0 :
  (end_idx > start_idx) ? 1 : 0;

fn check_node_limit(count: int) -> int =
  (count >= 1) ? ((count <= 65536) ? 1 : 0) : 0;

fn check_compaction_header(code_bytes: int, status: int, start_word: int, len_word: int) -> int =
  (code_bytes < 40) ? 0 :
  (status != 1) ? 0 :
  ((4 * (start_word + len_word)) <= code_bytes) ? 1 : 0;

fn check_byte_word(w: int) -> int =
  (w <= 255) ? 1 : 0;

fn check_encoding_limit(enc: int) -> int =
  (enc <= 7) ? 1 : 0;

fn affine_offset(n: int, a: int, c: int) -> int =
  (n * a) + c;

fn main(mode: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (mode == 0) ? classify_mode_flags(s1) :
  (mode == 1) ? header_read_bytes(s1) :
  (mode == 2) ? check_rel_target(s1, s2, s3) :
  (mode == 3) ? check_command_isolation(s1, s2) :
  (mode == 4) ? check_body_window(s1, s2, s3) :
  (mode == 5) ? check_node_limit(s1) :
  (mode == 6) ? check_compaction_header(s1, s2, s3, s4) :
  (mode == 7) ? check_byte_word(s1) :
  (mode == 8) ? check_encoding_limit(s1) :
  (mode == 9) ? affine_offset(s1, s2, s3) : (0 - 1);
