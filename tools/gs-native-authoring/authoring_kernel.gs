// Pure-GS zero-libc Authoring Kernel v2
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 Node, 0 Python).
//
// Region ABI: --regions 1 --scalars 0 --geo 32,0,0 --scalar-result
//   k.in  = u64le(len) + i32le[len] code units (from selfhost-pure-gs/bin/gs_u8_to_i32le.elf)
//   k.out = i64le bitmask (read via selfhost-pure-gs/bin/gs_od_read.elf i64)
//
// Bitmask layout:
//   bit 0 (1):  non-empty input (n > 0)
//   bit 1 (2):  first byte is declaration/fence lead ('f','d','e','p','`','<','l','c')
//   bit 2 (4):  length >= 16 code units (multi-token candidate)
//   bit 3 (8):  length >= 64 code units (multi-statement module candidate)
//   bit 4 (16): last byte is newline (10) or semicolon (59)
//   bit 5 (32): second byte is ASCII letter ('A'..'Z' or 'a'..'z')

/// Classify native authoring input vector xs into its handling category.
fn classify_authoring_input(xs:ints) -> int =
  let n = ints_len(xs) in
  let b0 = n == 0 ? 0 : ints_get(xs, 0, 0) in
  let b1 = n < 2 ? 0 : ints_get(xs, 1, 0) in
  let last = n == 0 ? 0 : ints_get(xs, n - 1, 0) in
  let nonempty = n > 0 ? 1 : 0 in
  let decl_lead = (b0 == 102 || b0 == 100 || b0 == 101 || b0 == 112 || b0 == 96 || b0 == 60 || b0 == 108 || b0 == 99) ? 2 : 0 in
  let multi_tok = n >= 16 ? 4 : 0 in
  let multi_stmt = n >= 64 ? 8 : 0 in
  let clean_term = (last == 10 || last == 59) ? 16 : 0 in
  let b1_alpha = ((b1 >= 65 && b1 <= 90) || (b1 >= 97 && b1 <= 122)) ? 32 : 0 in
  nonempty + decl_lead + multi_tok + multi_stmt + clean_term + b1_alpha;
