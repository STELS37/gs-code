// Pure-GS W109: src/evolution.mjs:5371-5465
// Restoration miss-cache lookup/retain guards, request-cache hit/recognize
// classification, and ancestor-cone traversal gate.
// ABI: 8 unsigned uint32 scalars (a0..a7) -> 1 int64 scalar result.
//
// a0: mode
//   0 = negative-hit cache lookup:
//       a1=has_catalog, a2=recipes_has_miss, a3=rev_match
//       returns: 1 if (has_catalog==1 && recipes_has_miss==1 && rev_match==1), else 0
//   1 = retain-miss guard:
//       a1=found, a2=truncated, a3=has_catalog, a4=rev_match
//       returns: 1 if (found==0 && truncated==0 && has_catalog==1 && rev_match==1), else 0
//   2 = restoration-target cache action:
//       a1=has_key, a2=recipes_has_key
//       returns: 0=no_key, 1=request_hit, 2=recognized
//   3 = ancestor-cone visit guard:
//       a1=in_ancestors
//       returns: 1 if should visit (in_ancestors==0), else 0
//   else returns 0

fn miss_cache_hit(has_cat: int, has_miss: int, rev_match: int) -> int =
  (has_cat == 1) && (has_miss == 1) && (rev_match == 1) ? 1 : 0;

fn retain_miss_ok(found: int, truncated: int, has_cat: int, rev_match: int) -> int =
  (found == 0) && (truncated == 0) && (has_cat == 1) && (rev_match == 1) ? 1 : 0;

fn request_cache_action(has_key: int, has_entry: int) -> int =
  (has_key == 0) ? 0 : ((has_entry == 1) ? 1 : 2);

fn ancestor_visit_ok(in_ancestors: int) -> int =
  (in_ancestors == 0) ? 1 : 0;

fn main(a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (a0 == 0)
    ? miss_cache_hit(a1, a2, a3)
    : ((a0 == 1)
        ? retain_miss_ok(a1, a2, a3, a4)
        : ((a0 == 2)
            ? request_cache_action(a1, a2)
            : ((a0 == 3)
                ? ancestor_visit_ok(a1)
                : 0)));
