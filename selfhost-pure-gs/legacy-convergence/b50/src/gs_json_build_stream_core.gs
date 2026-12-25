// Pure-GS deterministic core for integration/native-json/build-stream.mjs
// Batch 50 (legacy-convergence/b50)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn is_valid_depth(depth:int) -> int =
  (depth >= 0 && depth <= 1000000) ? 1 : 0;

fn state_words(depth:int) -> int =
  (depth >= 0 && depth <= 1000000) ? (16 + 10 * (depth + 1)) : (0 - 1);

fn is_valid_input_bytes(input_bytes:int, maximum_bytes:int) -> int =
  (input_bytes >= 0 && maximum_bytes > 0 && input_bytes <= maximum_bytes) ? 1 : 0;

fn output_words() -> int = 16;

fn default_depth() -> int = 64;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5001 :
  s0 == 1 ? is_valid_depth(s1) :
  s0 == 2 ? state_words(s1) :
  s0 == 3 ? is_valid_input_bytes(s1, s2) :
  s0 == 4 ? output_words() :
  s0 == 5 ? default_depth() :
  0 - 1;
