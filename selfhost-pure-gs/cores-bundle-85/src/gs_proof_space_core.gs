fn ps_is_disabled(space_type:int) -> int = space_type == 0 ? 1 : 0;

fn ps_is_string_space(space_type:int) -> int = space_type == 2 ? 1 : 0;

fn ps_is_true_space(space_type:int) -> int = space_type == 1 ? 1 : 0;

fn ps_is_invalid_type(space_type:int) -> int =
  space_type == 0 ? 0 : (space_type == 1 ? 0 : (space_type == 2 ? 0 : 1));

fn ps_string_action(space_is_abs:int) -> int =
  space_is_abs != 0 ? 1 : 2;

fn ps_env_action(env_set:int, env_is_abs:int) -> int =
  env_set != 0 ? (env_is_abs != 0 ? 4 : 5) : 0;

fn ps_select_base_source(is_win32:int, la_abs:int, xdg_abs:int) -> int =
  is_win32 != 0 ? (la_abs != 0 ? 6 : 8) : (xdg_abs != 0 ? 7 : 8);

fn ps_uses_fallback_homedir(is_win32:int, la_abs:int, xdg_abs:int) -> int =
  ps_select_base_source(is_win32, la_abs, xdg_abs) == 8 ? 1 : 0;

fn ps_select_env_var_id(is_win32:int) -> int =
  is_win32 != 0 ? 1 : 2;

fn ps_is_base_usable(base_present:int, base_is_abs:int) -> int =
  base_present != 0 ? (base_is_abs != 0 ? 1 : 0) : 0;

fn ps_effective_base_kind(is_win32:int, la_set:int, la_abs:int, xdg_set:int, xdg_abs:int) -> int =
  is_win32 != 0 ? (ps_is_base_usable(la_set, la_abs) == 1 ? 6 : 8) :
  (ps_is_base_usable(xdg_set, xdg_abs) == 1 ? 7 : 8);

fn ps_requires_normalize(action:int) -> int =
  action == 1 ? 1 : (action == 4 ? 1 : 0);

fn ps_requires_join_suffix(action:int) -> int =
  action == 6 ? 1 : (action == 7 ? 1 : (action == 8 ? 1 : 0));

fn ps_is_error_action(action:int) -> int =
  action == 2 ? 1 : (action == 3 ? 1 : (action == 5 ? 1 : 0));

fn ps_error_code(action:int) -> int =
  action == 2 ? 1 : (action == 3 ? 2 : (action == 5 ? 3 : 0));

fn ps_resolve_action(space_type:int, space_is_abs:int, env_set:int, env_is_abs:int, is_win32:int, la_set:int, la_abs:int, xdg_set:int, xdg_abs:int) -> int =
  space_type == 0 ? 0 :
  space_type == 2 ? ps_string_action(space_is_abs) :
  space_type != 1 ? 3 :
  env_set != 0 ? (env_is_abs != 0 ? 4 : 5) :
  ps_effective_base_kind(is_win32, la_set, la_abs, xdg_set, xdg_abs);

fn dispatch(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  s0 == 0 ? ps_is_disabled(s1) :
  s0 == 1 ? ps_is_string_space(s1) :
  s0 == 2 ? ps_is_true_space(s1) :
  s0 == 3 ? ps_is_invalid_type(s1) :
  s0 == 4 ? ps_string_action(s1) :
  s0 == 5 ? ps_env_action(s1, s2) :
  s0 == 6 ? ps_select_base_source(s1, s2, s3) :
  s0 == 7 ? ps_uses_fallback_homedir(s1, s2, s3) :
  s0 == 8 ? ps_select_env_var_id(s1) :
  s0 == 9 ? ps_is_base_usable(s1, s2) :
  s0 == 10 ? ps_effective_base_kind(s1, s2, s3, s4, s5) :
  s0 == 11 ? ps_requires_normalize(s1) :
  s0 == 12 ? ps_requires_join_suffix(s1) :
  s0 == 13 ? ps_is_error_action(s1) :
  s0 == 14 ? ps_error_code(s1) :
  s0 == 15 ? ps_resolve_action(s1, s2, s3, s4, s5, s6, s7, s8, s9) :
  -1;
