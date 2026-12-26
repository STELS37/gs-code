fn drain_skip(closed: int, running: int, queue_len: int) -> int =
  (closed != 0 || running != 0 || queue_len == 0) ? 1 : 0;

fn drain_job_valid_route(aborted: int, rev_eq: int, cur_len: int, tok_len: int, max_seq_len: int) -> int =
  aborted != 0 ? 1 : (rev_eq == 0 ? 2 : ((cur_len + tok_len > max_seq_len) ? 3 : 0));

fn drain_wave_oversized(rows: int, max_batch_tokens: int, bytes: int, max_out_bytes: int) -> int =
  (rows > max_batch_tokens || bytes > max_out_bytes) ? 1 : 0;

fn drain_prefix_shared(elim_rows: int, reused_tokens: int) -> int =
  elim_rows > reused_tokens ? 1 : 0;

fn drain_transition_only(trans_hits: int, physical_rows: int) -> int =
  (trans_hits > 0 && physical_rows == 0) ? 1 : 0;

fn step_precheck_ok(has_pending: int, aborted: int, sig_ok: int, toks_ok: int, rev_ok: int, len_ok: int, opts_ok: int) -> int =
  (has_pending == 0 && aborted == 0 && sig_ok != 0 && toks_ok != 0 && rev_ok != 0 && len_ok != 0 && opts_ok != 0) ? 1 : 0;

fn step_output_bytes(logits_last: int, tok_len: int, vocab_size: int) -> int =
  (logits_last != 0 ? 1 : tok_len) * vocab_size * 4;

fn step_queue_cap_ok(bytes: int, q_len: int, max_q_req: int, q_toks: int, tok_len: int, max_q_toks: int) -> int =
  (bytes > 0 && q_len < max_q_req && q_toks + tok_len <= max_q_toks) ? 1 : 0;

fn mcp_lang_drain_step(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? drain_skip(a, b, c) :
  (op == 1 ? drain_job_valid_route(a, b, c, d, e) :
  (op == 2 ? drain_wave_oversized(a, b, c, d) :
  (op == 3 ? drain_prefix_shared(a, b) :
  (op == 4 ? drain_transition_only(a, b) :
  (op == 5 ? step_precheck_ok(a, b, c, d, e, f, g) :
  (op == 6 ? step_output_bytes(a, b, c) :
  step_queue_cap_ok(a, b, c, d, e, f))))))));
