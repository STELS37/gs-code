// Pure-GS Zero-Libc Qwen4 Wide Residual & PLE Gate (Wave 3, 16-scalar)
// Replaces matrix/hash-row/bitMismatch/exit-code gate of scripts/verify-qwen4-wide.py.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 921..928:
//   921: split GGUF file count mismatch
//   922: invalid dimensions (tokens_m, hidden_h, streams_S, rank_R)
//   923: invalid PLE parameters (ngram_size < 2 or heads_per_ngram < 1)
//   924: hash rows mismatch vs got["rows"]
//   925: hash row count mismatch (m * (ngram_size - 1) * heads_per_ngram)
//   926: non-zero bitMismatches in x / mixer / inject / combined
//   927: non-zero bitMismatches in head / gates / ple
//   928: non-zero bitMismatches in history

fn gs_qwen4_wide_gate_w3_eval(
  split_count_ok:int,
  tokens_m:int,
  hidden_h:int,
  streams_S:int,
  rank_R:int,
  ngram_size:int,
  heads_per_ngram:int,
  hash_rows_match:int,
  hash_rows_count:int,
  mm_x:int,
  mm_mixer:int,
  mm_inject:int,
  mm_combined:int,
  mm_head:int,
  mm_gates_ple:int,
  mm_history:int
) -> int
  ensures result == 0 || (result >= 921 && result <= 928)
  = split_count_ok != 1 ? 921 :
    (tokens_m < 1 || hidden_h <= 0 || streams_S < 1 || rank_R < 1 ? 922 :
    (ngram_size < 2 || heads_per_ngram < 1 ? 923 :
    (hash_rows_match != 1 ? 924 :
    (hash_rows_count != tokens_m * (ngram_size - 1) * heads_per_ngram ? 925 :
    (mm_x != 0 || mm_mixer != 0 || mm_inject != 0 || mm_combined != 0 ? 926 :
    (mm_head != 0 || mm_gates_ple != 0 ? 927 :
    (mm_history != 0 ? 928 : 0)))))));
