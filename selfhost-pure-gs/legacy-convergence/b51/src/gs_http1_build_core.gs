// Pure-GS deterministic core for integration/native-http1/build.mjs
// Batch 51 (legacy-convergence/b51)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn is_valid_status(status:int) -> int =
  (status >= 100 && status <= 599) ? 1 : 0;

fn is_valid_u32(v:int) -> int =
  (v >= 0 && v <= 4294967295) ? 1 : 0;

fn target_count() -> int = 9;

fn source_file_count() -> int = 5;

fn is_zero_libc_runtime(interp:int, dyn_linker:int, libc:int) -> int =
  (interp == 0 && dyn_linker == 0 && libc == 0) ? 1 : 0;

fn output_span_ok(status_word:int, success_value:int, start_word:int, length_word:int) -> int =
  (status_word == success_value && start_word >= 0 && length_word >= 0) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5101 :
  s0 == 1 ? is_valid_status(s1) :
  s0 == 2 ? is_valid_u32(s1) :
  s0 == 3 ? target_count() :
  s0 == 4 ? source_file_count() :
  s0 == 5 ? is_zero_libc_runtime(s1, s2, s3) :
  s0 == 6 ? output_span_ok(s1, s2, s3, s4) :
  0 - 1;
