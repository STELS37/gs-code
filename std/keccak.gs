// Canonical GS Standard Library: std/keccak (ABI v1)
// Scalar contract facade matching src/selfhost/keccak.gs (no duplicated engine).
import std/sha256

fn std_keccak_state_words() -> int = 50;
fn std_keccak_lanes() -> int = 25;
fn std_keccak_rounds() -> int = 24;

fn std_keccak_row_start(i:int) -> int =
  i < 5 ? 0 : (i < 10 ? 5 : (i < 15 ? 10 : (i < 20 ? 15 : 20)));
