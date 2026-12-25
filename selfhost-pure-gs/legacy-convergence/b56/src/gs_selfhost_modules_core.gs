// Pure-GS deterministic core for src/selfhost/modules.mjs
// Batch 56 (legacy-convergence/b56)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn selfhost_module_count() -> int = 29;
fn selfhost_project_target_count() -> int = 37;
fn wire_source_module_count() -> int = 2;
fn compression_source_module_count() -> int = 2;

fn is_valid_module_index(idx:int) -> int =
  (idx >= 0 && idx < 29) ? 1 : 0;

fn is_valid_project_target_index(idx:int) -> int =
  (idx >= 0 && idx < 37) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5601 :
  s0 == 1 ? selfhost_module_count() :
  s0 == 2 ? selfhost_project_target_count() :
  s0 == 3 ? wire_source_module_count() :
  s0 == 4 ? compression_source_module_count() :
  s0 == 5 ? is_valid_module_index(s1) :
  s0 == 6 ? is_valid_project_target_index(s1) :
  0 - 1;
