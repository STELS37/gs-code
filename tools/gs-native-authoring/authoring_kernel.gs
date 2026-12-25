// Pure-GS zero-libc Authoring Kernel v1
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 Node, 0 Python).
//
// Deterministic diagnostic & structural signal classifier over raw GS source text.
// Returns a packed integer summary (bitmask + length signal) used by gs-autofix.sh
// alongside pure-POSIX deterministic idiom normalizers:
//   bit 0 (1):  non-empty input
//   bit 1 (2):  first non-empty byte is ASCII letter or delimiter ('f','d','e','p','`','<')
//   bit 2 (4):  length >= 16 bytes (candidate multi-token declaration)
//   bit 3 (8):  length >= 64 bytes (candidate multi-statement module)
//
// Future v2 expands this kernel with full pure-GS AST tokenization,
// type-alias rewriting, and weakest-precondition repair.

fn classify_authoring_input(s:text) -> int =
  let n = text_len(s) in
  let b0 = n == 0 ? 0 : text_at(s, 0) in
  let nonempty = n > 0 ? 1 : 0 in
  let decl_lead = (b0 == 102 || b0 == 100 || b0 == 101 || b0 == 112 || b0 == 96 || b0 == 60) ? 2 : 0 in
  let multi_tok = n >= 16 ? 4 : 0 in
  let multi_stmt = n >= 64 ? 8 : 0 in
  nonempty + decl_lead + multi_tok + multi_stmt;
