// Pillar 5 Zero-Libc Pure-GS Semantic Monotonicity Diff Gate (8-scalar).
// Prevents silent architectural or contract regressions between base and head .gs versions:
//   601: new_laws < old_laws                             (executable law removed)
//   602: new_wit < old_wit                               (executable witness removed)
//   603: new_cov_pct < old_cov_pct                       (auto-coverage percentage regressed)
//   604: new_fns > old_fns && new_wit <= old_wit         (new functions added without new witness)
//   605: old_fns <= 0 || new_fns <= 0                    (invalid function count)
//     0: PASS (semantic guarantees preserved or strengthened)

enum DiffVerdict {
  Ok = 0,
  ErrLawDropped = 601,
  ErrWitnessDropped = 602,
  ErrCoverageRegressed = 603,
  ErrUnwitnessedGrowth = 604,
  ErrInvalidFnCount = 605
};

topology SemanticDiffGate {
  node DiffGate [effect(pure)];
};

node(DiffGate)
fn gs_semantic_diff_verify(
  old_laws: int,
  new_laws: int,
  old_wit: int,
  new_wit: int,
  old_cov_pct: int,
  new_cov_pct: int,
  old_fns: int,
  new_fns: int
) -> int
  ensures result == 0 || (result >= 601 && result <= 605)
  = (old_fns <= 0 || new_fns <= 0) ? 605 :
    (new_laws < old_laws ? 601 :
    (new_wit < old_wit ? 602 :
    (new_cov_pct < old_cov_pct ? 603 :
    ((new_fns > old_fns && new_wit <= old_wit) ? 604 : 0))));

law diff_accepts_monotonic_growth {
  binds: gs_semantic_diff_verify;
  when: old_fns > 0 && new_fns >= old_fns && new_laws >= old_laws && new_wit > old_wit && new_cov_pct >= old_cov_pct;
  must: result == DiffVerdict::Ok;
  witness: (2, 3, 4, 6, 100, 100, 15, 18) => DiffVerdict::Ok;
};

law diff_blocks_law_drop {
  binds: gs_semantic_diff_verify;
  when: old_fns > 0 && new_fns > 0 && new_laws < old_laws;
  must: result == DiffVerdict::ErrLawDropped;
  witness: (5, 4, 11, 11, 100, 100, 15, 15) => DiffVerdict::ErrLawDropped;
};

law diff_blocks_unwitnessed_growth {
  binds: gs_semantic_diff_verify;
  when: old_fns > 0 && new_fns > old_fns && new_laws >= old_laws && new_wit <= old_wit && new_cov_pct >= old_cov_pct;
  must: result == DiffVerdict::ErrUnwitnessedGrowth;
  witness: (2, 2, 4, 4, 100, 100, 10, 12) => DiffVerdict::ErrUnwitnessedGrowth;
};
