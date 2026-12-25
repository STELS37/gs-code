// Pillar 5 Pure-GS Zero-Libc Semantic Policy Gate (10-scalar, zero-Python, zero-Node, zero-awk).
// Self-describing: declares its own error vocabulary (enum), topology boundary, and executable laws.
// Returns 0 on PASS, or fail-closed error code 201..209 on violation:
//   201: total_files <= 0 or semantic_files != total_files
//   202: topologies < total_files
//   203: machines < total_files
//   204: laws < total_files
//   205: witnesses < laws
//   206: transitive_forbid_violations != 0
//   207: law_verify_failed != 0
//   208: functions <= 0 or auto_covered > functions
//   209: auto_covered * 100 < functions * 98 (automatic call-graph coverage floor >= 98%)

enum SemanticGateCode {
  Ok = 0,
  ErrMissingSemantic = 201,
  ErrMissingTopology = 202,
  ErrMissingMachine = 203,
  ErrMissingLaw = 204,
  ErrMissingWitness = 205,
  ErrForbidViolation = 206,
  ErrLawVerifyFailed = 207,
  ErrBadCoverageArgs = 208,
  ErrLowAutoCoverage = 209
};

topology SemanticPolicyGate {
  node Gate [effect(pure)];
};

node(Gate)
fn gs_semantic_gate_eval(
  total_files:int,
  semantic_files:int,
  topologies:int,
  machines:int,
  laws:int,
  witnesses:int,
  functions:int,
  auto_covered:int,
  transitive_forbid_violations:int,
  law_verify_failed:int
) -> int
  ensures result == 0 || (result >= 201 && result <= 209)
  = total_files <= 0 || semantic_files != total_files ? 201 :
    (topologies < total_files ? 202 :
    (machines < total_files ? 203 :
    (laws < total_files ? 204 :
    (witnesses < laws ? 205 :
    (transitive_forbid_violations != 0 ? 206 :
    (law_verify_failed != 0 ? 207 :
    (functions <= 0 || auto_covered < 0 || auto_covered > functions ? 208 :
    (auto_covered * 100 < functions * 98 ? 209 : 0))))))));

law semantic_gate_accepts_clean_fleet {
  binds: gs_semantic_gate_eval;
  when: total_files == 6 && semantic_files == 6 && topologies == 6 && machines == 6 && laws >= 6 && witnesses >= laws && transitive_forbid_violations == 0 && law_verify_failed == 0 && functions > 0 && auto_covered * 100 >= functions * 98;
  must: result == SemanticGateCode::Ok;
  witness: (6, 6, 6, 6, 19, 36, 501, 500, 0, 0) => SemanticGateCode::Ok;
};

law semantic_gate_blocks_forbid_violation {
  binds: gs_semantic_gate_eval;
  when: total_files == 6 && semantic_files == 6 && topologies == 6 && machines == 6 && laws >= 6 && witnesses >= laws && transitive_forbid_violations != 0;
  must: result == SemanticGateCode::ErrForbidViolation;
  witness: (6, 6, 6, 6, 19, 36, 501, 500, 1, 0) => SemanticGateCode::ErrForbidViolation;
};

law semantic_gate_blocks_low_coverage {
  binds: gs_semantic_gate_eval;
  when: total_files == 6 && semantic_files == 6 && topologies == 6 && machines == 6 && laws >= 6 && witnesses >= laws && transitive_forbid_violations == 0 && law_verify_failed == 0 && functions == 100 && auto_covered == 90;
  must: result == SemanticGateCode::ErrLowAutoCoverage;
  witness: (6, 6, 6, 6, 19, 36, 100, 90, 0, 0) => SemanticGateCode::ErrLowAutoCoverage;
};
