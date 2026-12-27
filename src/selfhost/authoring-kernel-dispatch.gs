// Self-hosted Unified Authoring Kernel Dispatch (100% pure GS, 0 dependencies).
// Compiles via `gs-native-linux.elf` (zero-libc, zero-Node.js, zero-Z3) into a single
// standalone static x86-64 ELF64 executable serving all 5 authoring-kernel primitives.

/// Return byte savings between source and compacted representations.
fn saved_bytes_int(source_bytes:int, compact_bytes:int)->int
  requires source_bytes >= 0 && compact_bytes >= 0
  ensures result >= 0 && result <= source_bytes
  = compact_bytes >= source_bytes ? 0 : source_bytes - compact_bytes;

/// Return 1 if compact_bytes is at most half of source_bytes.
fn meets_half_compression_int(source_bytes:int, compact_bytes:int)->int
  requires source_bytes > 0 && compact_bytes >= 0
  ensures result == 0 || result == 1
  = source_bytes >= compact_bytes * 2 ? 1 : 0;

/// Return count of synthesized guards removed during pruning.
fn pruned_guard_count_int(synthesized:int, kept:int)->int
  requires synthesized >= 0 && kept >= 0 && kept <= synthesized
  ensures result >= 0 && result <= synthesized
  = synthesized - kept;

/// Return 1 if hash and solver match for a proven cache entry.
fn cache_reuse_int(hash_match:int, solver_match:int, is_proven:int)->int
  requires (hash_match == 0 || hash_match == 1) && (solver_match == 0 || solver_match == 1) && (is_proven == 0 || is_proven == 1)
  ensures result == 0 || result == 1
  = hash_match == 1 && solver_match == 1 && is_proven == 1 ? 1 : 0;

/// Return 1 if sublanguage code is in the verifiable subset.
fn is_verifiable_sublanguage_int(code:int)->int
  requires code >= 0 && code <= 6
  ensures result == 0 || result == 1
  = code <= 3 ? 1 : 0;

/// Unified opcode dispatcher for single-binary zero-libc x86-64 ELF execution:
///   op == 0: saved_bytes_int(a, b)
///   op == 1: meets_half_compression_int(a, b)
///   op == 2: pruned_guard_count_int(a, b)
///   op == 3: cache_reuse_int(a, b, c)
///   op == 4: is_verifiable_sublanguage_int(a)
fn dispatch(op:int, a:int, b:int, c:int)->int
  requires op >= 0 && op <= 4 && a >= 0 && b >= 0 && c >= 0
  requires (op != 1 || a > 0)
  requires (op != 2 || b <= a)
  requires (op != 3 || ((a == 0 || a == 1) && (b == 0 || b == 1) && (c == 0 || c == 1)))
  requires (op != 4 || a <= 6)
  ensures result >= 0
  = op == 0 ? saved_bytes_int(a, b)
  : op == 1 ? meets_half_compression_int(a, b)
  : op == 2 ? pruned_guard_count_int(a, b)
  : op == 3 ? cache_reuse_int(a, b, c)
  : is_verifiable_sublanguage_int(a);
