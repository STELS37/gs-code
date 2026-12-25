// Pure-GS Zero-Libc R17 Zero-Blocker Gate Runner (Wave 1, 16-scalar)
// Replaces decision/gate core of scripts/r17-zero-blocker-gate.py in pure GS ELF64.
// Compiled with stack101-s3-unblock/gen4 --scalars 16 under `env -i PATH=""`.
// Returns 0 (QUALIFIED_READY) or fail-closed error code 601..614 (GATE_FAIL):
//   601: git lineage check failed (HEAD not descendant of 6c9f5e12516405b7317d38d1f926f7e32a78f329)
//   602: src/native-proof.mjs missing constructFoldInductionProof
//   603: src/native-proof.mjs missing constructExtensionalEqualityProof
//   604: src/native-proof.mjs missing solveWithFreshBranchSplit
//   605: test/native-symbolic-collections-euf.test.mjs missing
//   606: EUF regression test exit code != 0
//   607: src/selfhost/unified-type-graph-6stage.gs missing or empty (size <= 0)
//   608: ownerLockPolicy != DISABLED_ANY_AGENT_ELIGIBLE
//   609: Pillar 2 coldA flag/G2/SHA invariant mismatch
//   610: Pillar 2 coldA request counts mismatch (42/14/9)
//   611: Pillar 2 coldA-business.mjs SHA256 mismatch
//   612: Pillar 2 coldB flag/G2/SHA invariant mismatch
//   613: Pillar 2 coldB request counts mismatch (42/14/9)
//   614: Pillar 2 coldB-business.mjs SHA256 mismatch

fn gs_r17_gate_w1_eval(
  ancestor_ok:int,
  sym1_ok:int,
  sym2_ok:int,
  sym3_ok:int,
  euf_test_exists:int,
  euf_test_rc:int,
  graph_exists:int,
  graph_size:int,
  p2_present:int,
  p2_coldA_flag_ok:int,
  p2_coldA_counts_ok:int,
  p2_coldA_sha_ok:int,
  p2_coldB_flag_ok:int,
  p2_coldB_counts_ok:int,
  p2_coldB_sha_ok:int,
  owner_lock_disabled:int
) -> int
  ensures result == 0 || (result >= 601 && result <= 614)
  = ancestor_ok != 1 ? 601 :
    (sym1_ok != 1 ? 602 :
    (sym2_ok != 1 ? 603 :
    (sym3_ok != 1 ? 604 :
    (euf_test_exists != 1 ? 605 :
    (euf_test_rc != 0 ? 606 :
    (graph_exists != 1 || graph_size <= 0 ? 607 :
    (owner_lock_disabled != 1 ? 608 :
    (p2_present == 1 && p2_coldA_flag_ok != 1 ? 609 :
    (p2_present == 1 && p2_coldA_counts_ok != 1 ? 610 :
    (p2_present == 1 && p2_coldA_sha_ok != 1 ? 611 :
    (p2_present == 1 && p2_coldB_flag_ok != 1 ? 612 :
    (p2_present == 1 && p2_coldB_counts_ok != 1 ? 613 :
    (p2_present == 1 && p2_coldB_sha_ok != 1 ? 614 : 0)))))))))))));
