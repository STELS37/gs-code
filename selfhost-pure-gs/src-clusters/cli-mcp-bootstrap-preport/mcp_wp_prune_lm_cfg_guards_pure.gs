// Pure-GS extraction: src/mcp-stdio.mjs:6886-6985 (WP repair pruning, verification status, method dispatch, LM config validation)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn repair_can_verify(repaired_fn_len: int) -> int =
  repaired_fn_len != 0 ? 1 : 0;

fn program_status_safe(all_fns_safe: int, report_status_code: int) -> int =
  (all_fns_safe != 0 && (report_status_code == 1 || report_status_code == 2)) ? 1 : 0;

fn should_prune_guards(kept_len: int) -> int =
  kept_len > 1 ? 1 : 0;

fn wp_repair_method(mode_code: int) -> int =
  mode_code == 1 ? 1 :
  mode_code == 2 ? 2 : 3;

fn lm_vocab_ok(vocab_pos: int, vocab_size: int, max_seq_pos: int) -> int =
  (vocab_pos != 0 && vocab_size <= 16777216 && max_seq_pos != 0) ? 1 : 0;

fn lm_token_in_range(is_safe_int: int, tok_neg: int, tok: int, vocab_size: int) -> int =
  (is_safe_int != 0 && tok_neg == 0 && tok < vocab_size) ? 1 : 0;

fn lm_config_ok(vocab_ok: int, bos_ok: int, eos_ok: int, bytes_safe: int) -> int =
  (vocab_ok != 0 && bos_ok != 0 && eos_ok != 0 && bytes_safe != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? repair_can_verify(a) :
  op == 1 ? program_status_safe(a, b) :
  op == 2 ? should_prune_guards(a) :
  op == 3 ? wp_repair_method(a) :
  op == 4 ? lm_vocab_ok(a, b, c) :
  op == 5 ? lm_token_in_range(a, b, c, d) :
  op == 6 ? lm_config_ok(a, b, c, d) : 0;
