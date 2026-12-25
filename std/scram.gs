// Canonical GS Standard Library: std/scram (ABI v1)
// Scalar contract facade matching src/stdlib/scram.gs (RFC 5802/7677).
import std/sha256

fn std_scram_scratch_words() -> int = 288;
fn std_scram_phase_first() -> int = 1;
fn std_scram_phase_proof() -> int = 2;
fn std_scram_phase_authenticated() -> int = 3;
fn std_scram_phase_failed() -> int = 4;
fn std_scram_status_ok() -> int = 1;
fn std_scram_status_bad_sig() -> int = 8;

fn std_scram_valid_phase(p:int) -> int =
  (p >= 1 && p <= 4) ? 1 : 0;
