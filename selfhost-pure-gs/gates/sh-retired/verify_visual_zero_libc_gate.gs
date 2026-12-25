// Pure-GS zero-libc policy gate absorbing scripts/verify-visual-zero-libc.sh (33 LOC).
// Verifies static zero-libc ELF property plus 16x16 (2198) and 320x240 (615766) RGBA parity.
// Scalar ABI (3 int64 inputs, 1 int64 result):
//   0  = PASS
//   10 = internal selftest invariant failure
//   11 = ELF is not static zero-libc (INTERP or DYNAMIC present)
//   12 = 16x16 RGBA parity mismatch (expected 2198)
//   13 = 320x240 RGBA parity mismatch (expected 615766)

fn vviz_eval(is_static_zero_libc:int, res_16:int, res_320:int) -> int
  = (is_static_zero_libc != 1) ? 11 :
    ((res_16 != 2198) ? 12 :
    ((res_320 != 615766) ? 13 : 0));

fn verify_visual_zero_libc_gate_eval(is_static_zero_libc:int, res_16:int, res_320:int) -> int
  ensures result == 0 || result == 10 || result == 11 || result == 12 || result == 13
  = (vviz_eval(1, 2198, 615766) != 0 ||
     vviz_eval(0, 2198, 615766) != 11 ||
     vviz_eval(1, 2197, 615766) != 12 ||
     vviz_eval(1, 2198, 615765) != 13) ? 10 :
    vviz_eval(is_static_zero_libc, res_16, res_320);
