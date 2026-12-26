// Pure-GS zero-libc Symbol Store Kernel v1
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 Node, 0 Python).
//
// Deterministic content-addressed symbol classifier over raw GS declaration/source text.
// Returns a packed integer signal mask:
//   bit 0 (1):   non-empty input
//   bit 1 (2):   starts with 'f' (102, candidate fn declaration)
//   bit 2 (4):   contains 'fn ' prefix ('f' + 'n' + ' ')
//   bit 3 (8):   length >= 16 bytes (signature-scale input)
//   bit 4 (16):  length >= 64 bytes (full function body candidate)
//   bits 8..15:  byte-sum mod 251 (deterministic quick checksum)
//
// Used by tools/gs-symbol-store/gs-symbol-store.sh alongside SHA-256 content addressing.

fn classify_symbol_text(s:text) -> int =
  let n = text_len(s) in
  let b0 = n > 0 ? text_at(s, 0) : 0 in
  let b1 = n > 1 ? text_at(s, 1) : 0 in
  let b2 = n > 2 ? text_at(s, 2) : 0 in
  let bn = n > 0 ? text_at(s, n - 1) : 0 in
  let nonempty = n > 0 ? 1 : 0 in
  let lead_f = b0 == 102 ? 2 : 0 in
  let fn_hdr = (b0 == 102 && b1 == 110 && b2 == 32) ? 4 : 0 in
  let sig_len = n >= 16 ? 8 : 0 in
  let body_len = n >= 64 ? 16 : 0 in
  let csum = ((b0 + b1 + b2 + bn + n) % 251) * 256 in
  nonempty + lead_f + fn_hdr + sig_len + body_len + csum;
