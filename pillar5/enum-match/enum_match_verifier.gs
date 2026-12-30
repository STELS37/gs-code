// Pillar 5 Enum & Exhaustive Match Compile-Time Verifier (Pure-GS Zero-Libc)
// Supports enums with 1..30 variants (0..29) packed in a 30-bit sign-safe mask (< 2^30).
// Exact error codes (per docs/PILLAR5_ZERO_MD_SPEC.md):
//   0  = PASS / EXHAUSTIVE
//   10 = ERR_SELFTEST_FAIL
//   20 = ERR_INVALID_ENUM
//   21 = ERR_NON_EXHAUSTIVE_MATCH
//   22 = ERR_DUPLICATE_MATCH_ARM
//   23 = ERR_OUT_OF_RANGE_VARIANT
//   24 = ERR_UNREACHABLE_WILDCARD
// Scalar ABI (8 uint32/int64): (mode, n_variants, covered_mask, dup_mask, oob_mask, has_wildcard, tag, default_val)
//   mode=0: exhaustive embedded selftest (0 = PASS, 10 = FAIL)
//   mode=1: full compile-time exhaustiveness check (0, 20..24)
//   mode=2: missing variant bitmask (0 if covered or wildcard present)
//   mode=3: enum variant tag bounds check (0 or 23)
//   mode=4: +0 B lowered Region{RU=0,EU=1,US=2} -> int priority code
//   mode=5: +0 B lowered Transport{Direct=0,Relay=1,Quic=2,Bypass=3} -> int score
//   mode=6: +0 B lowered exhaustive match with wildcard default_val
//   mode=7: count of missing variants (0 if wildcard present)

/// Returns bitmask with the lowest n enum variant bits set.
fn w23_enum_match_verifier_da7922_full_mask(n:int) -> int = (1 << n) - 1;

/// Checks whether enum match parameters violate variant count, duplicate, or bounds rules.
fn invalid_enum(n:int, covered:int, dup:int, oob:int, wild:int) -> int =
  (n < 1 || n > 30 || covered < 0 || covered >= 1073741824
   || dup < 0 || dup >= 1073741824
   || oob < 0 || oob >= 1073741824
   || (wild != 0 && wild != 1)) ? 1 : 0;

/// Computes bitmask of uncovered enum variants when no wildcard arm is present.
fn missing_mask(n:int, covered:int, wild:int) -> int =
  wild != 0 ? 0 :
  let all = w23_enum_match_verifier_da7922_full_mask(n) in
  all & (all ^ (covered & all));

/// Counts set bits in the lower 15-bit half of a 30-bit integer.
fn popcount30_lo(x:int) -> int =
  ((x & 1) != 0 ? 1 : 0) + ((x & 2) != 0 ? 1 : 0) + ((x & 4) != 0 ? 1 : 0) +
  ((x & 8) != 0 ? 1 : 0) + ((x & 16) != 0 ? 1 : 0) + ((x & 32) != 0 ? 1 : 0) +
  ((x & 64) != 0 ? 1 : 0) + ((x & 128) != 0 ? 1 : 0) + ((x & 256) != 0 ? 1 : 0) +
  ((x & 512) != 0 ? 1 : 0) + ((x & 1024) != 0 ? 1 : 0) + ((x & 2048) != 0 ? 1 : 0) +
  ((x & 4096) != 0 ? 1 : 0) + ((x & 8192) != 0 ? 1 : 0) + ((x & 16384) != 0 ? 1 : 0);

/// Counts total set bits across a 30-bit variant bitmask.
fn popcount30(x:int) -> int =
  popcount30_lo(x & 32767) + popcount30_lo((x >> 15) & 32767);

/// Verifies enum match exhaustiveness, duplicate freedom, and bounds invariants.
fn check_match(n:int, covered:int, dup:int, oob:int, wild:int) -> int =
  invalid_enum(n, covered, dup, oob, wild) != 0 ? 20 :
  let all = w23_enum_match_verifier_da7922_full_mask(n),
      extra = covered & (1073741823 ^ all) in
  ((oob != 0 || extra != 0) ? 23 :
  (dup != 0 ? 22 :
  ((wild == 0 && (covered & all) != all) ? 21 :
  ((wild != 0 && (covered & all) == all) ? 24 : 0))));

/// Checks whether enum discriminant tag lies within valid range 0..n-1.
fn check_tag(n:int, tag:int) -> int =
  (n < 1 || n > 30) ? 20 :
  ((tag < 0 || tag >= n) ? 23 : 0);

// Lowered enum Region { RU = 0, EU = 1, US = 2 }
/// Maps region enum tag to its deterministic priority score.
fn match_region_priority(tag:int) -> int =
  tag == 0 ? 100 :
  (tag == 1 ? 200 :
  (tag == 2 ? 300 : 23));

// Lowered enum Transport { Direct = 0, Relay = 1, Quic = 2, Bypass = 3 }
/// Maps transport enum tag to its baseline routing score.
fn match_transport_score(tag:int) -> int =
  tag == 0 ? 10 :
  (tag == 1 ? 20 :
  (tag == 2 ? 30 :
  (tag == 3 ? 40 : 23)));

// Lowered exhaustive match with wildcard default
/// Maps transport enum tag to routing score with wildcard default fallback.
fn match_transport_wild(tag:int, default_val:int) -> int =
  tag == 0 ? 10 :
  (tag == 3 ? 40 : default_val);

/// Runs built-in self-tests for enum match exhaustiveness and tag dispatch.
fn w23_enum_match_verifier_da7922_selftest() -> int =
  // 1. Region (n=3: RU=0, EU=1, US=2) full match -> 0
  (check_match(3, 7, 0, 0, 0) != 0 ? 10 :
  // 2. Transport (n=4) full match -> 0
  (check_match(4, 15, 0, 0, 0) != 0 ? 10 :
  // 3. Transport missing Bypass (bit 3) -> ERR_NON_EXHAUSTIVE_MATCH (21)
  (check_match(4, 7, 0, 0, 0) != 21 ? 10 :
  // 4. Transport partial with wildcard -> 0
  (check_match(4, 9, 0, 0, 1) != 0 ? 10 :
  // 5. Duplicate arm on bit 1 -> ERR_DUPLICATE_MATCH_ARM (22)
  (check_match(4, 15, 2, 0, 0) != 22 ? 10 :
  // 6. Explicit OOB arm -> ERR_OUT_OF_RANGE_VARIANT (23)
  (check_match(3, 7, 0, 8, 0) != 23 ? 10 :
  // 7. Implicit OOB bit in covered_mask (bit 3 for n=3) -> 23
  (check_match(3, 15, 0, 0, 0) != 23 ? 10 :
  // 8. Unreachable wildcard when all variants covered -> 24
  (check_match(3, 7, 0, 0, 1) != 24 ? 10 :
  // 9. Invalid enum sizes (0, 31) and wild=2 -> 20
  (check_match(0, 0, 0, 0, 0) != 20 ? 10 :
  (check_match(31, 0, 0, 0, 0) != 20 ? 10 :
  (check_match(3, 7, 0, 0, 2) != 20 ? 10 :
  // 10. Max 30-variant enum full coverage -> 0, missing bit 29 -> 21
  (check_match(30, 1073741823, 0, 0, 0) != 0 ? 10 :
  (check_match(30, 536870911, 0, 0, 0) != 21 ? 10 :
  // 11. missing_mask & popcount
  (missing_mask(4, 5, 0) != 10 ? 10 :
  (popcount30(missing_mask(4, 5, 0)) != 2 ? 10 :
  (missing_mask(4, 5, 1) != 0 ? 10 :
  // 12. check_tag
  (check_tag(3, 2) != 0 ? 10 :
  (check_tag(3, 3) != 23 ? 10 :
  // 13. Lowered dispatch checks
  (match_region_priority(0) != 100 ? 10 :
  (match_region_priority(2) != 300 ? 10 :
  (match_transport_score(3) != 40 ? 10 :
  (match_transport_wild(2, 99) != 99 ? 10 : 0))))))))))))))))))))));

/// CLI entry point dispatching enum match self-test, check, or scoring modes (meta: bit0=wild, bits8..15=tag, bits16+=default_val).
effect(pure) fn main(mode:int, n_variants:int, covered:int, dup:int, oob:int, meta:int) -> int =
  let wild = meta & 1,
      tag = (meta >> 8) & 255,
      default_val = meta >> 16 in
  mode == 0 ? w23_enum_match_verifier_da7922_selftest() :
  (mode == 1 ? check_match(n_variants, covered, dup, oob, wild) :
  (mode == 2 ? (invalid_enum(n_variants, covered, dup, oob, wild) != 0 ? 20 : missing_mask(n_variants, covered, wild)) :
  (mode == 3 ? check_tag(n_variants, tag) :
  (mode == 4 ? match_region_priority(tag) :
  (mode == 5 ? match_transport_score(tag) :
  (mode == 6 ? match_transport_wild(tag, default_val) :
  (mode == 7 ? (invalid_enum(n_variants, covered, dup, oob, wild) != 0 ? 20 : popcount30(missing_mask(n_variants, covered, wild))) : 20)))))));
