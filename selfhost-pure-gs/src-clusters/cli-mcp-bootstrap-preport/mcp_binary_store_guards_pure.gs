// Pure-GS zero-libc port of src/mcp-stdio.mjs openNativeBinaryStore guards (W98).
// Mirrors lines 3663-3770. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (op, a0, a1, a2, a3, a4, a5, a6)

fn store_backend_guard(has_hash_b:int, has_cipher_b:int, digest_ok:int) -> int =
  has_hash_b == 0 ? 101 :
  (has_cipher_b == 0 ? 102 :
  (digest_ok == 0 ? 103 : 0));

fn store_acquire_guard(is_file:int, is_nat:int, has_exp_size:int, size_eq:int) -> int =
  (is_file == 0 || is_nat == 0) ? 201 :
  ((has_exp_size != 0 && size_eq == 0) ? 202 : 0);

fn store_audit_guard(digest_eq:int, phys_size_eq:int) -> int =
  (digest_eq == 0 || phys_size_eq == 0) ? 301 : 0;

fn store_put_chunk_guard(is_u8:int, chunk_len:int, max_bytes:int, curr_len:int) -> int =
  is_u8 == 0 ? 401 :
  ((curr_len > max_bytes || chunk_len > max_bytes - curr_len) ? 402 : 0);

fn store_put_commit_guard(has_exp_hash:int, hash_eq:int, has_exp_size:int, len_eq:int, has_keys:int, phys_eq:int) -> int =
  (has_exp_hash != 0 && hash_eq == 0) ? 501 :
  ((has_exp_size != 0 && len_eq == 0) ? 502 :
  ((has_keys != 0 && phys_eq == 0) ? 503 : 0));

fn store_range_guard(owned:int, start_nat:int, len_nat:int, start:int, length:int, actual:int) -> int =
  owned == 0 ? 601 :
  ((start_nat == 0 || len_nat == 0 || start > actual || length > actual - start) ? 602 : 0);

fn main(op:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int) -> int =
  op == 1 ? store_backend_guard(a0, a1, a2) :
  (op == 2 ? store_acquire_guard(a0, a1, a2, a3) :
  (op == 3 ? store_audit_guard(a0, a1) :
  (op == 4 ? store_put_chunk_guard(a0, a1, a2, a3) :
  (op == 5 ? store_put_commit_guard(a0, a1, a2, a3, a4, a5) :
  (op == 6 ? store_range_guard(a0, a1, a2, a3, a4, a5) : 999)))));
