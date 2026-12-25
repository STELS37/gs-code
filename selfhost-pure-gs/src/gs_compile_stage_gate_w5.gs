// Pure-GS Zero-Libc Selfhost Compile Stage Gate (Wave 5, 16-scalar)
// Replaces S1..S5 status/magic/bounds checks of scripts/gs-selfhost-compile.sh.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1021..1028:
//   1021: required files missing or src_len out of (0, 1048576]
//   1022: Stage 1 (builder) failed (s1_status != 1 or s1_len <= 0)
//   1023: Stage 2 (resolver) failed (s2_status != 1 or s2_len out of (0, 760000])
//   1024: Stage 3 (projector) failed (s3_magic != 91001 or s3_n <= 0)
//   1025: Stage 4 (emitter) failed (s4_status != 1 or s4_ok != 1 or s4_len <= 0)
//   1026: Stage 5 flags out of 0..7 (zero_owned*1 + result_scalar*2 + isolate*4)
//   1027: ABI scalars out of 0..16 or regions out of 0..8
//   1028: output ELF bytes <= 0

fn gs_compile_stage_gate_w5_eval(
  files_ok:int,
  src_len:int,
  s1_status:int,
  s1_len:int,
  s2_status:int,
  s2_len:int,
  s3_magic:int,
  s3_n:int,
  s4_status:int,
  s4_ok:int,
  s4_len:int,
  s5_flags:int,
  regions:int,
  scalars:int,
  out_elf_bytes:int,
  strict_mode:int
) -> int
  ensures result == 0 || (result >= 1021 && result <= 1028)
  = files_ok != 1 || src_len <= 0 || src_len > 1048576 ? 1021 :
    (s1_status != 1 || s1_len <= 0 ? 1022 :
    (s2_status != 1 || s2_len <= 0 || s2_len > 760000 ? 1023 :
    (s3_magic != 91001 || s3_n <= 0 ? 1024 :
    (s4_status != 1 || s4_ok != 1 || s4_len <= 0 ? 1025 :
    (s5_flags < 0 || s5_flags > 7 ? 1026 :
    (regions < 0 || regions > 8 || (strict_mode == 1 && (scalars < 0 || scalars > 16)) ? 1027 :
    (out_elf_bytes <= 0 ? 1028 : 0)))))));
