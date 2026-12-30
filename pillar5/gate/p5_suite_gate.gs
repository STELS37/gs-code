// Pillar 5 Unified Master Suite Gate Kernel (Pure-GS Zero-Libc)
// Aggregates verification state across all 4 Pillar 5 deliverables:
//   1. tools/gs-law-witness/law_witness_kernel.elf
//   2. pillar5/machine-fsm/machine_protocol_fsm_verifier.elf
//   3. pillar5/deterministic-replay/p5_deterministic_replay.elf
//   4. pillar5/enum-match/enum_match_verifier.elf
// Scalar ABI (6 uint32/int64): (mode, law_ok, fsm_ok, replay_ok, enum_ok, meta)
//   meta = sha_entries_ok | (zero_libc_ok << 16) | (tamper_detected << 17)
// Exact return codes:
//   0  = P5_MASTER_GATE_PASS
//   10 = ERR_SELFTEST_FAIL
//   30 = ERR_INVALID_MODE
//   31 = ERR_LAW_WITNESS_FAIL
//   32 = ERR_MACHINE_FSM_FAIL
//   33 = ERR_REPLAY_FAIL
//   34 = ERR_ENUM_MATCH_FAIL
//   35 = ERR_SHA_MANIFEST_FAIL
//   36 = ERR_ZERO_LIBC_VIOLATION
//   37 = ERR_TAMPER_DETECTED

/// Return 1 iff all pillar-5 law, FSM, replay, enum, SHA, zero-libc, and tamper checks pass (flags: bit0=zero_libc_ok, bit1=tamper_detected).
fn check_gate(law_ok:int, fsm_ok:int, replay_ok:int, enum_ok:int, sha_entries_ok:int, flags:int) -> int =
  let zero_libc_ok = flags & 1,
      tamper_detected = (flags >> 1) & 1 in
  tamper_detected != 0 ? 37 :
  (zero_libc_ok != 1 ? 36 :
  (sha_entries_ok < 17 ? 35 :
  (law_ok != 1 ? 31 :
  (fsm_ok != 1 ? 32 :
  (replay_ok != 1 ? 33 :
  (enum_ok != 1 ? 34 : 0))))));

/// Pack pillar-5 verification check booleans into a single bitmask (flags: bit0=zero_libc_ok, bit1=tamper_detected).
fn gate_mask(law_ok:int, fsm_ok:int, replay_ok:int, enum_ok:int, sha_entries_ok:int, flags:int) -> int =
  let zero_libc_ok = flags & 1,
      tamper_detected = (flags >> 1) & 1 in
  (law_ok == 1 ? 1 : 0)
  | (fsm_ok == 1 ? 2 : 0)
  | (replay_ok == 1 ? 4 : 0)
  | (enum_ok == 1 ? 8 : 0)
  | (sha_entries_ok >= 17 ? 16 : 0)
  | (zero_libc_ok == 1 ? 32 : 0)
  | (tamper_detected == 0 ? 64 : 0);

/// Count how many of the four core pillar-5 suites passed.
fn passed_suites(law_ok:int, fsm_ok:int, replay_ok:int, enum_ok:int) -> int =
  (law_ok == 1 ? 1 : 0)
  + (fsm_ok == 1 ? 1 : 0)
  + (replay_ok == 1 ? 1 : 0)
  + (enum_ok == 1 ? 1 : 0);

/// Run the built-in self-test for the pillar-5 suite gate.
fn w23_p5_suite_gate_cfbe17_selftest() -> int =
  (check_gate(1, 1, 1, 1, 17, 1) != 0 ? 10 :
  (check_gate(1, 1, 1, 1, 20, 1) != 0 ? 10 :
  (check_gate(0, 1, 1, 1, 17, 1) != 31 ? 10 :
  (check_gate(1, 0, 1, 1, 17, 1) != 32 ? 10 :
  (check_gate(1, 1, 0, 1, 17, 1) != 33 ? 10 :
  (check_gate(1, 1, 1, 0, 17, 1) != 34 ? 10 :
  (check_gate(1, 1, 1, 1, 16, 1) != 35 ? 10 :
  (check_gate(1, 1, 1, 1, 17, 0) != 36 ? 10 :
  (check_gate(1, 1, 1, 1, 17, 3) != 37 ? 10 :
  (gate_mask(1, 1, 1, 1, 17, 1) != 127 ? 10 :
  (gate_mask(1, 0, 1, 1, 17, 1) != 125 ? 10 :
  (passed_suites(1, 1, 1, 1) != 4 ? 10 :
  (passed_suites(1, 0, 1, 0) != 2 ? 10 : 0)))))))))))));

/// Entry point evaluating the pillar-5 suite gate in the requested mode (meta: low16=sha_entries_ok, bit16=zero_libc_ok, bit17=tamper_detected).
effect(pure) fn main(mode:int, law_ok:int, fsm_ok:int, replay_ok:int, enum_ok:int, meta:int) -> int =
  let sha_entries_ok = meta & 65535,
      flags = (meta >> 16) in
  mode == 0 ? w23_p5_suite_gate_cfbe17_selftest() :
  (mode == 1 ? check_gate(law_ok, fsm_ok, replay_ok, enum_ok, sha_entries_ok, flags) :
  (mode == 2 ? gate_mask(law_ok, fsm_ok, replay_ok, enum_ok, sha_entries_ok, flags) :
  (mode == 3 ? passed_suites(law_ok, fsm_ok, replay_ok, enum_ok) : 30)));
