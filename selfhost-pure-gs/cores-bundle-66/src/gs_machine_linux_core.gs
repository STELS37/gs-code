fn validate_selfhost_flag(is_bool:int) -> int =
  (is_bool == 1) ? 1 : 0;

fn validate_observation(has_obs:int, is_safe:int, non_neg:int, has_reg_opts:int, uses_reg:int) -> int =
  (has_obs == 1 && (is_safe == 0 || non_neg == 0 || has_reg_opts == 1 || uses_reg == 1)) ? 0 : 1;

fn select_observation_route(has_obs:int, obs_valid:int) -> int =
  (has_obs == 0) ? 0 :
  (obs_valid == 1) ? 1 : (0 - 1);

fn is_region_path(uses_reg:int, selfhost:int, backend_src:int, has_src_res:int) -> int =
  (uses_reg == 1 || ((selfhost == 1 || backend_src == 1) && has_src_res == 1)) ? 1 : 0;

fn validate_region_backend(has_backend:int, backend_src:int) -> int =
  (has_backend == 1 && backend_src == 0) ? 0 : 1;

fn validate_source_region_physical(selfhost:int, backend_src:int, has_phys:int) -> int =
  ((selfhost == 1 || backend_src == 1) && has_phys == 1) ? 0 : 1;

fn select_region_backend_route(selfhost:int, backend_src:int, has_phys:int, threw:int, is_unsup:int) -> int =
  ((selfhost == 0 && backend_src == 0)) ? 4 :
  (has_phys == 1) ? 0 :
  (threw == 0) ? 1 :
  (selfhost == 1 && backend_src == 0 && is_unsup == 1) ? 2 : 3;

fn validate_stray_region_opts(is_reg:int, has_reg_opts:int) -> int =
  (is_reg == 0 && has_reg_opts == 1) ? 0 : 1;

fn use_safe64_divrem(selfhost:int, uses_divrem:int) -> int =
  (selfhost == 0 && uses_divrem == 1) ? 1 : 0;

fn can_try_selfhost_source_scalar(selfhost:int, is_linux:int, is_x64:int) -> int =
  (selfhost == 1 && is_linux == 1 && is_x64 == 1) ? 1 : 0;

fn source_scalar_fallback_decision(tried:int, threw:int, is_unsup:int) -> int =
  (tried == 0) ? 0 :
  (threw == 0) ? 1 :
  (is_unsup == 1) ? 2 : (0 - 1);

fn select_scalar_link_mode(selfhost:int) -> int =
  (selfhost == 1) ? 1 : 0;

fn compute_prefix_len(full_len:int) -> int =
  (full_len >= 1) ? (full_len - 1) : (0 - 1);

fn select_admission_guard_flag(has_guard:int) -> int =
  (has_guard == 1) ? 1 : 0;

fn route_compile_executable(sh_bool:int, has_obs:int, obs_valid:int, is_reg:int, backend_ok:int, has_reg_opts:int, uses_divrem:int, is_linux:int, is_x64:int) -> int =
  (sh_bool == 0) ? (0 - 1) :
  (has_obs == 1 && obs_valid == 0) ? (0 - 2) :
  (has_obs == 1) ? 1 :
  (is_reg == 1 && backend_ok == 0) ? (0 - 3) :
  (is_reg == 1) ? 2 :
  (has_reg_opts == 1) ? (0 - 4) :
  (sh_bool == 2 && uses_divrem == 1) ? 3 :
  (sh_bool == 1 && is_linux == 1 && is_x64 == 1) ? 4 :
  (sh_bool == 1) ? 5 : 6;

fn need_post_link_verify(route_code:int) -> int =
  (route_code == 5 || route_code == 6) ? 1 : 0;

fn dispatch(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 0) ? validate_selfhost_flag(s1) :
  (s0 == 1) ? validate_observation(s1, s2, s3, s4, s5) :
  (s0 == 2) ? select_observation_route(s1, s2) :
  (s0 == 3) ? is_region_path(s1, s2, s3, s4) :
  (s0 == 4) ? validate_region_backend(s1, s2) :
  (s0 == 5) ? validate_source_region_physical(s1, s2, s3) :
  (s0 == 6) ? select_region_backend_route(s1, s2, s3, s4, s5) :
  (s0 == 7) ? validate_stray_region_opts(s1, s2) :
  (s0 == 8) ? use_safe64_divrem(s1, s2) :
  (s0 == 9) ? can_try_selfhost_source_scalar(s1, s2, s3) :
  (s0 == 10) ? source_scalar_fallback_decision(s1, s2, s3) :
  (s0 == 11) ? select_scalar_link_mode(s1) :
  (s0 == 12) ? compute_prefix_len(s1) :
  (s0 == 13) ? select_admission_guard_flag(s1) :
  (s0 == 14) ? route_compile_executable(s1, s2, s3, s4, s5, s6, s7, s8, s9) :
  (s0 == 15) ? need_post_link_verify(s1) : (0 - 1);
