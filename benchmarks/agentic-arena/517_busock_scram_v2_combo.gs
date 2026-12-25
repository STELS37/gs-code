import std/bindgen_unix_sock
import std/scram

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + SCRAM phase FSM.
fn solve(path_len:int, proof_ph:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && std_scram_phase_proof() == proof_ph && std_scram_scratch_words() > 0 in
  let neg = busock_flags_safe(0) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len() + proof_ph) : -1;
