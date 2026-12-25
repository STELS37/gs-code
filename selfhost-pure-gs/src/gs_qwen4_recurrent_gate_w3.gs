// Pure-GS Zero-Libc Qwen4 Recurrent Gate (Wave 3, 16-scalar)
// Replaces matrix/shape/tolerance/exit-code gate of scripts/verify-qwen4-recurrent.py.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 901..908:
//   901: split GGUF file count mismatch
//   902: variant != gdn-contiguous-v1
//   903: invalid dimensions (h, G, H, d, K, M)
//   904: invalid layer_idx < 0 or epsilon <= 0
//   905: out tensor value count mismatch (M * h)
//   906: state matrix value count mismatch (H * d * d)
//   907: history value count mismatch ((K - 1) * (2*G*d + H*d))
//   908: non-zero bitMismatches (out / matrix / history)

fn gs_qwen4_recurrent_gate_w3_eval(
  split_count_ok:int,
  variant_ok:int,
  hidden_h:int,
  key_heads_G:int,
  val_heads_H:int,
  head_width_d:int,
  conv_kernel_K:int,
  rows_M:int,
  out_vals:int,
  out_mismatches:int,
  mat_vals:int,
  mat_mismatches:int,
  hist_vals:int,
  hist_mismatches:int,
  layer_idx:int,
  eps_pos:int
) -> int
  ensures result == 0 || (result >= 901 && result <= 908)
  = split_count_ok != 1 ? 901 :
    (variant_ok != 1 ? 902 :
    (hidden_h <= 0 || key_heads_G <= 0 || val_heads_H <= 0 || head_width_d <= 0 || conv_kernel_K < 1 || rows_M < 1 ? 903 :
    (layer_idx < 0 || eps_pos != 1 ? 904 :
    (out_vals != rows_M * hidden_h ? 905 :
    (mat_vals != val_heads_H * head_width_d * head_width_d ? 906 :
    (hist_vals != (conv_kernel_K - 1) * (2 * key_heads_G * head_width_d + val_heads_H * head_width_d) ? 907 :
    (out_mismatches != 0 || mat_mismatches != 0 || hist_mismatches != 0 ? 908 : 0)))))));
