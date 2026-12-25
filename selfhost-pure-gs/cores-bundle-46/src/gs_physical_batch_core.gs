// Pure-GS native physical batch validation, authority & state-domain core
// Extracted from gs-code/src/native-physical-batch.mjs (8,570 B, 125 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) inside 16-scalar frame -> 1 signed i64 scalar
//
// Ops:
//   0: pb_effect_kind(is_let, is_load, is_obs)         // 0=skip,1=r,2=w,3=r+obs,4=w+obs
//   1: pb_obs_inc(is_obs, count)
//   2: pb_calls_ok(is_arr, len)
//   3: pb_hex_ok(is_str, len, even, all_hex)
//   4: pb_universal_auth(no_auth, src_ok, mach_ok)
//   5: pb_admit_action(universal, admitted, covers)    // 0=skip,1=admit,2=err
//   6: pb_access_perm(is_load)                         // 0=read,1=write
//   7: pb_invocation_ok(not_null, is_obj, is_arr, has_args, has_extra)
//   8: pb_reads_ok(is_undef, is_arr)
//   9: pb_schedule_mode(waves_undef)                   // 0=verify,1=plan
//  10: pb_authority_mode(universal)                    // 0=concrete,1=symbolic-range
//  11: pb_initial_ok(not_null, is_obj, is_arr)
//  12: pb_init_word_ok(is_safe_int, str_eq, is_exclusive)
//  13: pb_check_access_action(is_obs, is_load, is_scratch, init)
//      // 0=noop,1=obs_read,2=err_scratch,3=err_missing,4=store_init
//  14: pb_obs_counts_match(src_reads, mach_reads, supplied_reads)
//  15: pb_final_domain_ok(final_size, mach_size, has_missing)

fn pb_effect_kind(is_let: int, is_load: int, is_obs: int) -> int =
  (is_let == 1) ? 0 :
  ((is_load == 1) ? ((is_obs == 1) ? 3 : 1) : ((is_obs == 1) ? 4 : 2));

fn pb_obs_inc(is_obs: int, count: int) -> int =
  (is_obs == 1) ? (count + 1) : count;

fn pb_calls_ok(is_arr: int, len: int) -> int =
  (is_arr == 1 && len > 0) ? 1 : 0;

fn pb_hex_ok(is_str: int, len: int, even: int, all_hex: int) -> int =
  (is_str == 1 && len > 0 && len <= 131072 && even == 1 && all_hex == 1) ? 1 : 0;

fn pb_universal_auth(no_auth: int, src_ok: int, mach_ok: int) -> int =
  (no_auth == 1 || (src_ok == 1 && mach_ok == 1)) ? 1 : 0;

fn pb_admit_action(universal: int, admitted: int, covers: int) -> int =
  (universal == 1 || admitted == 1) ? 0 : ((covers == 1) ? 1 : 2);

fn pb_access_perm(is_load: int) -> int =
  (is_load == 1) ? 0 : 1;

fn pb_invocation_ok(not_null: int, is_obj: int, is_arr: int, has_args: int, has_extra: int) -> int =
  (not_null == 1 && is_obj == 1 && is_arr == 0 && has_args == 1 && has_extra == 0) ? 1 : 0;

fn pb_reads_ok(is_undef: int, is_arr: int) -> int =
  (is_undef == 1 || is_arr == 1) ? 1 : 0;

fn pb_schedule_mode(waves_undef: int) -> int =
  (waves_undef == 1) ? 1 : 0;

fn pb_authority_mode(universal: int) -> int =
  (universal == 1) ? 1 : 0;

fn pb_initial_ok(not_null: int, is_obj: int, is_arr: int) -> int =
  (not_null == 1 && is_obj == 1 && is_arr == 0) ? 1 : 0;

fn pb_init_word_ok(is_safe_int: int, str_eq: int, is_exclusive: int) -> int =
  (is_safe_int == 1 && str_eq == 1 && is_exclusive == 1) ? 1 : 0;

fn pb_check_access_action(is_obs: int, is_load: int, is_scratch: int, init: int) -> int =
  (is_obs == 1) ? ((is_load == 1) ? 1 : 0) :
  ((is_load == 1 && init == 0) ? ((is_scratch == 1) ? 2 : 3) :
  ((is_load == 0) ? 4 : 0));

fn pb_obs_counts_match(src_reads: int, mach_reads: int, supplied_reads: int) -> int =
  (src_reads == supplied_reads && mach_reads == supplied_reads) ? 1 : 0;

fn pb_final_domain_ok(final_size: int, mach_size: int, has_missing: int) -> int =
  (final_size == mach_size && has_missing == 0) ? 1 : 0;

fn pb_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int) -> int =
  (op == 0) ? pb_effect_kind(s1, s2, s3) :
  ((op == 1) ? pb_obs_inc(s1, s2) :
  ((op == 2) ? pb_calls_ok(s1, s2) :
  ((op == 3) ? pb_hex_ok(s1, s2, s3, s4) :
  ((op == 4) ? pb_universal_auth(s1, s2, s3) :
  ((op == 5) ? pb_admit_action(s1, s2, s3) :
  ((op == 6) ? pb_access_perm(s1) :
  pb_invocation_ok(s1, s2, s3, s4, s5)))))));

fn pb_hi(op: int, s1: int, s2: int, s3: int, s4: int) -> int =
  (op == 8) ? pb_reads_ok(s1, s2) :
  ((op == 9) ? pb_schedule_mode(s1) :
  ((op == 10) ? pb_authority_mode(s1) :
  ((op == 11) ? pb_initial_ok(s1, s2, s3) :
  ((op == 12) ? pb_init_word_ok(s1, s2, s3) :
  ((op == 13) ? pb_check_access_action(s1, s2, s3, s4) :
  ((op == 14) ? pb_obs_counts_match(s1, s2, s3) :
  ((op == 15) ? pb_final_domain_ok(s1, s2, s3) : (0 - 99))))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op >= 0 && op <= 7) ? pb_lo(op, s1, s2, s3, s4, s5) :
  pb_hi(op, s1, s2, s3, s4);
