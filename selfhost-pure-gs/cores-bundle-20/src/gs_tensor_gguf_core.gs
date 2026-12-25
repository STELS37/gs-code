// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-tensor-gguf.mjs (21,125 B)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: scalar_type_bytes(t) -> byte width (1/2/4/8) or 0 if unsupported
//   mode 1: check_gguf_version(v) -> 1 if v == 2 or v == 3 else 0
//   mode 2: check_metadata_retain(count, include_tok, is_tok_key) -> 1=retain, 0=skip
//   mode 3: check_alignment(align) -> 1 if 1 <= align <= 2^31 and power-of-2 else 0
//   mode 4: check_tensor_rank(rank) -> 1 if 1 <= rank <= 4 else 0
//   mode 5: check_column_range(n, start, count) -> 1 if count > 0 and start + count <= n else 0
//   mode 6: check_cache_config(policy_id, meta_cap, hist_cap) -> 1=valid, 0=invalid
//   mode 7: cache_effective_limit(cap_bytes, has_pool, pool_budget) -> effective byte limit
//   mode 8: check_bool_byte(b) -> 1 if b <= 1 else 0
//   mode 9: check_seek_pos(pos, size) -> 1 if pos <= size else 0

fn scalar_type_bytes(t: int) -> int =
  (t == 0) ? 1 :
  (t == 1) ? 1 :
  (t == 2) ? 2 :
  (t == 3) ? 2 :
  (t == 4) ? 4 :
  (t == 5) ? 4 :
  (t == 6) ? 4 :
  (t == 7) ? 1 :
  (t == 10) ? 8 :
  (t == 11) ? 8 :
  (t == 12) ? 8 : 0;

fn check_gguf_version(v: int) -> int =
  (v == 2) ? 1 :
  (v == 3) ? 1 : 0;

fn check_metadata_retain(count: int, include_tok: int, is_tok_key: int) -> int =
  (count <= 256) ? 1 :
  (include_tok != 0) ? ((is_tok_key != 0) ? 1 : 0) : 0;

fn check_alignment(a: int) -> int =
  (a == 1) ? 1 : (a == 2) ? 1 : (a == 4) ? 1 : (a == 8) ? 1 :
  (a == 16) ? 1 : (a == 32) ? 1 : (a == 64) ? 1 : (a == 128) ? 1 :
  (a == 256) ? 1 : (a == 512) ? 1 : (a == 1024) ? 1 : (a == 2048) ? 1 :
  (a == 4096) ? 1 : (a == 8192) ? 1 : (a == 16384) ? 1 : (a == 32768) ? 1 :
  (a == 65536) ? 1 : (a == 131072) ? 1 : (a == 262144) ? 1 : (a == 524288) ? 1 :
  (a == 1048576) ? 1 : (a == 2097152) ? 1 : (a == 4194304) ? 1 : (a == 8388608) ? 1 :
  (a == 16777216) ? 1 : (a == 33554432) ? 1 : (a == 67108864) ? 1 : (a == 134217728) ? 1 :
  (a == 268435456) ? 1 : (a == 536870912) ? 1 : (a == 1073741824) ? 1 : (a == 2147483648) ? 1 : 0;

fn check_tensor_rank(rank: int) -> int =
  (rank >= 1) ? ((rank <= 4) ? 1 : 0) : 0;

fn check_column_range(n: int, start: int, count: int) -> int =
  (count == 0) ? 0 :
  (count > n) ? 0 :
  (start <= (n - count)) ? 1 : 0;

fn check_cache_config(policy_id: int, meta_cap: int, hist_cap: int) -> int =
  (policy_id > 1) ? 0 :
  (meta_cap == 0) ? 0 :
  (hist_cap == 0) ? 0 : 1;

fn cache_effective_limit(cap_bytes: int, has_pool: int, pool_budget: int) -> int =
  (has_pool == 0) ? cap_bytes :
  (pool_budget < cap_bytes) ? pool_budget : cap_bytes;

fn check_bool_byte(b: int) -> int =
  (b <= 1) ? 1 : 0;

fn check_seek_pos(pos: int, size: int) -> int =
  (pos <= size) ? 1 : 0;

fn main(mode: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (mode == 0) ? scalar_type_bytes(s1) :
  (mode == 1) ? check_gguf_version(s1) :
  (mode == 2) ? check_metadata_retain(s1, s2, s3) :
  (mode == 3) ? check_alignment(s1) :
  (mode == 4) ? check_tensor_rank(s1) :
  (mode == 5) ? check_column_range(s1, s2, s3) :
  (mode == 6) ? check_cache_config(s1, s2, s3) :
  (mode == 7) ? cache_effective_limit(s1, s2, s3) :
  (mode == 8) ? check_bool_byte(s1) :
  (mode == 9) ? check_seek_pos(s1, s2) : (0 - 1);
