// Self-hosted GS Code Authoring Kernel Primitives (100% pure GS, 0 external dependencies).
// Uses exact integer arithmetic (zero rounding loss) so every function is 100% mathematically
// proven by the native GS prover without z3-solver and compiles directly to native code.

// Exact saved bytes for outlining or slicing (clamped at 0).
fn saved_bytes(source_bytes:int, compact_bytes:int)->int
  requires source_bytes >= 0 && compact_bytes >= 0
  ensures result >= 0 && result <= source_bytes
  = compact_bytes >= source_bytes ? 0 : source_bytes - compact_bytes;

// Exact integer check: did compression meet or exceed 50% (source - compact >= compact)?
fn meets_half_compression(source_bytes:int, compact_bytes:int)->bool
  requires source_bytes > 0 && compact_bytes >= 0
  ensures result == (source_bytes >= compact_bytes * 2)
  = source_bytes >= compact_bytes * 2;

// Exact count of redundant WP guards pruned during minimal guard pruning.
fn pruned_guard_count(candidate_guards:int, kept_guards:int)->int
  requires candidate_guards >= 0 && kept_guards >= 0 && kept_guards <= candidate_guards
  ensures result >= 0 && result + kept_guards == candidate_guards
  = candidate_guards - kept_guards;

// Decide whether a semantic-hash proof cache entry is eligible for immediate reuse (1 = hit, 0 = miss).
fn cache_reuse_decision(hash_match:int, solver_match:int, schema_match:int)->int
  requires hash_match >= 0 && hash_match <= 1
  requires solver_match >= 0 && solver_match <= 1
  requires schema_match >= 0 && schema_match <= 1
  ensures result >= 0 && result <= 1
  = (hash_match == 1 && solver_match == 1 && schema_match == 1) ? 1 : 0;

// Classify sublanguage verification eligibility (1 = verifiable: pure/state/presentation/compose, 0 = structural).
// Codes: 0=pure, 1=state, 2=presentation, 3=compose, 4=tensor, 5=relations, 6=physical.
fn is_verifiable_sublanguage(code:int)->int
  requires code >= 0 && code <= 6
  ensures result >= 0 && result <= 1
  = code <= 3 ? 1 : 0;
