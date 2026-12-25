// Pure-GS deterministic core for test/helpers/raster-png-decode-elf.mjs
// Batch 55 (legacy-convergence/b55)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn min_memory_bytes() -> int = 65536;
fn max_memory_bytes() -> int = 4294967296;

fn is_valid_output_depth(depth:int) -> int =
  (depth == 8 || depth == 16) ? 1 : 0;

fn is_valid_max_mem(max_mem:int) -> int =
  (max_mem >= 65536 && max_mem <= 4294967296) ? 1 : 0;

fn est_rgba_bytes(width:int, height:int, depth:int) -> int =
  (width < 0 || height < 0 || (depth != 8 && depth != 16)) ? (0 - 1) :
  (width * height * 4 * (depth == 16 ? 2 : 1));

fn fits_memory_budget(width:int, height:int, depth:int, max_mem:int) -> int =
  let est = est_rgba_bytes(width, height, depth) in
  (est < 0 || max_mem < 65536 || max_mem > 4294967296) ? 0 :
  (est <= max_mem ? 1 : 0);

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5503 :
  s0 == 1 ? min_memory_bytes() :
  s0 == 2 ? max_memory_bytes() :
  s0 == 3 ? is_valid_output_depth(s1) :
  s0 == 4 ? is_valid_max_mem(s1) :
  s0 == 5 ? est_rgba_bytes(s1, s2, s3) :
  s0 == 6 ? fits_memory_budget(s1, s2, s3, s4) :
  0 - 1;
