// Pure-GS Zero-Libc std Manifest + SHA256SUMS + Duplicate-ID Integrity Gate
// Compiled with gs_driver_p3.elf --det-compile --ordinal -1 --regions 0 --scalars 10 --bool-mask 0 --scalar-result
// Input:  10 x i64 LE on stdin
// Output: 1 x i64 LE on stdout
//   0   : PASS (100% std/manifest.tsv + std/SHA256SUMS integrity)
//   901 : gs_files < 1
//   902 : manifest_rows < 1
//   903 : missing_in_manifest != 0
//   904 : dup_ids != 0
//   905 : dup_paths != 0
//   906 : char_class_present != 1
//   907 : sha_bad_fmt != 0
//   908 : sha_missing != 0
//   909 : sha_mismatch != 0
//   910 : sha_extra != 0

fn gs_std_manifest_gate_eval(
  gs_files:int,
  manifest_rows:int,
  missing_in_manifest:int,
  dup_ids:int,
  dup_paths:int,
  char_class_present:int,
  sha_bad_fmt:int,
  sha_missing:int,
  sha_mismatch:int,
  sha_extra:int
) -> int
  ensures result == 0 || (result >= 901 && result <= 910)
  = gs_files < 1 ? 901 :
    (manifest_rows < 1 ? 902 :
    (missing_in_manifest != 0 ? 903 :
    (dup_ids != 0 ? 904 :
    (dup_paths != 0 ? 905 :
    (char_class_present != 1 ? 906 :
    (sha_bad_fmt != 0 ? 907 :
    (sha_missing != 0 ? 908 :
    (sha_mismatch != 0 ? 909 :
    (sha_extra != 0 ? 910 : 0)))))))));
