// Pure-GS Zero-Libc ABI Scalar Detector & Router (Wave 2, 16-scalar)
// Replaces detect_scalars() + ABI routing logic from scripts/verify-pure-gs-revolution.sh.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns detected/routed scalar count (0..16) on PASS, or fail-closed code 701..709:
//   701: src_size <= 0
//   702: max_scalars_cap out of 1..16
//   703: strict_mode == 1 and missing fn signature or '->'
//   704: empty_params == 1 with non-zero comma_count
//   705: comma_count < 0
//   706: derived scalar count exceeds max_scalars_cap
//   707: cached_scalars out of 0..max_scalars_cap
//   708: selfhost stage missing region ABI flag
//   709: bool_mask < 0

fn gs_abi_detect_w2_eval(
  has_fn_sig:int,
  empty_params:int,
  comma_count:int,
  param_bytes:int,
  has_colon_type:int,
  has_ret_arrow:int,
  has_region_flag:int,
  is_selfhost_stage:int,
  cache_hit:int,
  cached_scalars:int,
  max_scalars_cap:int,
  bool_mask:int,
  src_size:int,
  src_empty_ok:int,
  force_refresh:int,
  strict_mode:int
) -> int
  ensures (result >= 0 && result <= 16) || (result >= 701 && result <= 709)
  = src_size <= 0 && src_empty_ok == 0 ? 701 :
    (max_scalars_cap <= 0 || max_scalars_cap > 16 ? 702 :
    (bool_mask < 0 ? 709 :
    (is_selfhost_stage == 1 && has_region_flag != 1 ? 708 :
    (cache_hit == 1 && force_refresh == 0 ?
      (cached_scalars < 0 || cached_scalars > max_scalars_cap ? 707 : cached_scalars) :
      (strict_mode == 1 && (has_fn_sig != 1 || has_ret_arrow != 1) ? 703 :
      (comma_count < 0 ? 705 :
      (empty_params == 1 ?
        (comma_count != 0 ? 704 : 0) :
        (comma_count + 1 > max_scalars_cap ? 706 :
          (param_bytes >= 0 && has_colon_type >= 0 ? comma_count + 1 : comma_count + 1)))))))));
