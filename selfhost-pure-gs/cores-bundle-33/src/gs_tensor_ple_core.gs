// Pure-GS hashed per-layer embeddings (PLE) geometry, validation & state math core
// Extracted from gs-code/src/native-tensor-ple.mjs (13,273 B, 173 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar
//
// Ops:
//   0: ple_dims_valid(hidden_size, streams, ngram_size, heads_per_ngram, head_width, conv_kernel)
//   1: ple_vocab_valid(vocab_size, table_rows, eos_token)
//   2: ple_heads(ngram_size, heads_per_ngram)
//   3: ple_embedding_width(ngram_size, heads_per_ngram, head_width)
//   4: ple_width(hidden_size, streams)
//   5: ple_history_rows(conv_kernel, ngram_size)
//   6: ple_state_bytes(history_rows, width, ngram_size)
//   7: ple_head_geom_valid(offset, head_vocab_size, table_rows)
//   8: ple_token_valid(token, vocab_size)
//   9: ple_prior_len_valid(prior_len, ngram_size)
//  10: ple_revision_ok(has_expected, expected_rev, current_rev)
//  11: ple_checkpoint_compat(model_eq, cur_has_id, saved_has_id, id_eq)
//  12: ple_embedding_out_bytes(tokens, heads, head_width)
//  13: ple_shared_savings(sessions, model_state_bytes, conv_state_bytes, token_hist_bytes)

fn ple_dims_valid(hs: int, st: int, ng: int, hpn: int, hw: int, ck: int) -> int =
  (hs > 0) ? ((st > 0) ? ((ng >= 2) ? ((hpn > 0) ? ((hw > 0) ? ((ck > 0) ? 1 : 0) : 0) : 0) : 0) : 0) : 0;

fn ple_vocab_valid(vs: int, tr: int, eos: int) -> int =
  (vs > 0) ? ((vs <= 4294967296) ? ((tr > 0) ? ((tr <= 4294967296) ? ((eos < vs) ? 1 : 0) : 0) : 0) : 0) : 0;

fn ple_heads(ng: int, hpn: int) -> int =
  (ng - 1) * hpn;

fn ple_embedding_width(ng: int, hpn: int, hw: int) -> int =
  ple_heads(ng, hpn) * hw;

fn ple_width(hs: int, st: int) -> int =
  hs * st;

fn ple_history_rows(ck: int, ng: int) -> int =
  (ck - 1) * ng;

fn ple_state_bytes(hr: int, w: int, ng: int) -> int =
  hr * w * 4 + (ng - 1) * 4;

fn ple_head_geom_valid(off: int, hvs: int, tr: int) -> int =
  (hvs > 0) ? ((tr >= hvs) ? ((off <= tr - hvs) ? 1 : 0) : 0) : 0;

fn ple_token_valid(tok: int, vs: int) -> int =
  (tok < vs) ? 1 : 0;

fn ple_prior_len_valid(plen: int, ng: int) -> int =
  (plen < ng) ? 1 : 0;

fn ple_revision_ok(has_exp: int, exp_rev: int, cur_rev: int) -> int =
  (has_exp == 0) ? 1 : ((exp_rev == cur_rev) ? 1 : 0);

fn ple_checkpoint_compat(model_eq: int, cur_has: int, saved_has: int, id_eq: int) -> int =
  (model_eq == 0) ? 0 :
  ((cur_has == 0) ? 1 : ((saved_has == 0) ? 1 : ((id_eq != 0) ? 1 : 0)));

fn ple_embedding_out_bytes(toks: int, heads: int, hw: int) -> int =
  toks * heads * hw * 4;

fn ple_shared_savings(sess: int, m_bytes: int, c_bytes: int, t_bytes: int) -> int =
  sess * m_bytes - (c_bytes + t_bytes);

fn ple_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  (op == 0) ? ple_dims_valid(a, b, c, d, e, f) :
  ((op == 1) ? ple_vocab_valid(a, b, c) :
   ((op == 2) ? ple_heads(a, b) :
    ((op == 3) ? ple_embedding_width(a, b, c) :
     ((op == 4) ? ple_width(a, b) :
      ((op == 5) ? ple_history_rows(a, b) :
       ple_state_bytes(a, b, c))))));

fn ple_dispatch_hi(op: int, a: int, b: int, c: int, d: int) -> int =
  (op == 7) ? ple_head_geom_valid(a, b, c) :
  ((op == 8) ? ple_token_valid(a, b) :
   ((op == 9) ? ple_prior_len_valid(a, b) :
    ((op == 10) ? ple_revision_ok(a, b, c) :
     ((op == 11) ? ple_checkpoint_compat(a, b, c, d) :
      ((op == 12) ? ple_embedding_out_bytes(a, b, c) :
       ((op == 13) ? ple_shared_savings(a, b, c, d) : 0))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 6) ? ple_dispatch_lo(op, a, b, c, d, e, f) : ple_dispatch_hi(op, a, b, c, d);
