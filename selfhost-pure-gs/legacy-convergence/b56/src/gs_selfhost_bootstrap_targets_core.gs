// Pure-GS deterministic core for src/selfhost/bootstrap-targets.mjs
// Batch 56 (legacy-convergence/b56)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn bootstrap_target_count() -> int = 119;

fn is_valid_bootstrap_index(idx:int) -> int =
  (idx >= 0 && idx < 119) ? 1 : 0;

fn is_valid_storage_width(width:int) -> int =
  (width == 32 || width == 64 || width == 128 || width == 256) ? 1 : 0;

fn target_isolation_flag(frontend_mode_is_command:int) -> int =
  frontend_mode_is_command != 0 ? 0 : 1;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5603 :
  s0 == 1 ? bootstrap_target_count() :
  s0 == 2 ? is_valid_bootstrap_index(s1) :
  s0 == 3 ? is_valid_storage_width(s1) :
  s0 == 4 ? target_isolation_flag(s1) :
  0 - 1;
