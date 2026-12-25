// Pillar 5 Zero-Libc Pure-GS Law & Witness Density Verifier (4-scalar).
// Enforces executable contract completeness directly in compiled zero-libc ELF64:
//   501: laws_count < 1               (module must declare at least 1 executable law)
//   502: witnesses_count < laws_count (every law must have at least 1 executable witness)
//   503: witnesses_count < 2          (module must provide at least 2 witnesses)
//   504: functions_count <= 0         (invalid module function count)
//     0: PASS

enum LawCovVerdict {
  Ok = 0,
  ErrNoLaws = 501,
  ErrMissingWitnessPerLaw = 502,
  ErrTooFewWitnesses = 503,
  ErrBadFunctionCount = 504
};

topology LawCoverageVerifier {
  node Gate [effect(pure)];
};

node(Gate)
fn gs_law_coverage_verify(
  laws_count: int,
  witnesses_count: int,
  functions_count: int,
  has_vocab: int
) -> int
  ensures result == 0 || (result >= 501 && result <= 504)
  = laws_count < 1 ? 501 :
    (witnesses_count < laws_count ? 502 :
    (witnesses_count < 2 ? 503 :
    (functions_count <= 0 ? 504 : 0)));

law law_cov_accepts_valid_module {
  binds: gs_law_coverage_verify;
  when: laws_count >= 1 && witnesses_count >= laws_count && witnesses_count >= 2 && functions_count > 0;
  must: result == LawCovVerdict::Ok;
  witness: (2, 4, 25, 1) => LawCovVerdict::Ok;
};

law law_cov_blocks_no_laws {
  binds: gs_law_coverage_verify;
  when: laws_count < 1;
  must: result == LawCovVerdict::ErrNoLaws;
  witness: (0, 0, 10, 1) => LawCovVerdict::ErrNoLaws;
};

law law_cov_blocks_missing_witness {
  binds: gs_law_coverage_verify;
  when: laws_count >= 1 && witnesses_count < laws_count;
  must: result == LawCovVerdict::ErrMissingWitnessPerLaw;
  witness: (5, 3, 20, 1) => LawCovVerdict::ErrMissingWitnessPerLaw;
};
