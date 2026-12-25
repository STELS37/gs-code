// Pure-GS language dispatcher batching, admission, shared-prefix & wave accounting core
// Extracted from gs-code/src/native-language-dispatch.mjs (13,428 B, 209 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: ld_eliminated_rows(logical_rows, evaluated_rows)
//   1: ld_oversized(rows, max_batch_tokens, bytes, max_output_bytes)
//   2: ld_can_merge(same_key, group_len, max_batch_req, next_rows, max_batch_tok, next_bytes, max_out_bytes)
//   3: ld_flush_immediate(group_len, max_batch_req, rows, max_batch_tok, bytes, max_out_bytes, delay_zero)
//   4: ld_context_fits(state_len, tok_len, max_seq_len)
//   5: ld_is_shared_wave(valid_len)
//   6: ld_prefix_shared_wave(prefix_elim, transition_reused)
//   7: ld_transition_only_wave(transition_hits, physical_rows)
//   8: ld_token_valid(token_id, vocab_size)
//   9: ld_output_bytes(logits_all, tok_len, vocab_size)
//  10: ld_queue_admit(queue_len, max_q_req, queued_tok, tok_len, max_q_tok)
//  11: ld_queue_delay(queued_at, max_wait_ms, now_ms)

fn ld_eliminated_rows(logical_rows: int, evaluated_rows: int) -> int =
  logical_rows - evaluated_rows;

fn ld_oversized(rows: int, max_bt: int, bytes: int, max_ob: int) -> int =
  (rows > max_bt || bytes > max_ob) ? 1 : 0;

fn ld_can_merge(same_key: int, glen: int, max_br: int, next_rows: int, max_bt: int, next_bytes: int, max_ob: int) -> int =
  (same_key == 1 && glen < max_br && next_rows <= max_bt && next_bytes <= max_ob) ? 1 : 0;

fn ld_flush_immediate(glen: int, max_br: int, rows: int, max_bt: int, bytes: int, max_ob: int, delay_zero: int) -> int =
  (glen >= max_br || rows >= max_bt || bytes >= max_ob || delay_zero == 1) ? 1 : 0;

fn ld_context_fits(state_len: int, tok_len: int, max_seq: int) -> int =
  (state_len + tok_len <= max_seq) ? 1 : 0;

fn ld_is_shared_wave(valid_len: int) -> int =
  (valid_len > 1) ? 1 : 0;

fn ld_prefix_shared_wave(prefix_elim: int, trans_reused: int) -> int =
  (prefix_elim > trans_reused) ? 1 : 0;

fn ld_transition_only_wave(trans_hits: int, phys_rows: int) -> int =
  (trans_hits > 0 && phys_rows == 0) ? 1 : 0;

fn ld_token_valid(token_id: int, vocab_size: int) -> int =
  (token_id < vocab_size) ? 1 : 0;

fn ld_output_bytes(logits_all: int, tok_len: int, vocab_size: int) -> int =
  (logits_all == 1) ? (tok_len * vocab_size * 4) : (vocab_size * 4);

fn ld_queue_admit(qlen: int, max_qr: int, qtok: int, tok_len: int, max_qt: int) -> int =
  (qlen < max_qr && qtok + tok_len <= max_qt) ? 1 : 0;

fn ld_queue_delay(queued_at: int, max_wait_ms: int, now_ms: int) -> int =
  (queued_at + max_wait_ms > now_ms) ? (queued_at + max_wait_ms - now_ms) : 0;

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? ld_eliminated_rows(s1, s2) :
  ((op == 1) ? ld_oversized(s1, s2, s3, s4) :
  ((op == 2) ? ld_can_merge(s1, s2, s3, s4, s5, s6, s7) :
  ((op == 3) ? ld_flush_immediate(s1, s2, s3, s4, s5, s6, s7) :
  ((op == 4) ? ld_context_fits(s1, s2, s3) :
  ((op == 5) ? ld_is_shared_wave(s1) :
  ((op == 6) ? ld_prefix_shared_wave(s1, s2) :
  ((op == 7) ? ld_transition_only_wave(s1, s2) :
  ((op == 8) ? ld_token_valid(s1, s2) :
  ((op == 9) ? ld_output_bytes(s1, s2, s3) :
  ((op == 10) ? ld_queue_admit(s1, s2, s3, s4, s5) :
  ((op == 11) ? ld_queue_delay(s1, s2, s3) : -1)))))))))));
