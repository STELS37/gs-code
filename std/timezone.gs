// Canonical GS Standard Library: std/timezone (ABI v1)
// Scalar contract facade matching src/stdlib/timezone.gs (no duplicated engine).
import std/datetime

fn std_tz_meta_words() -> int = 64;
fn std_tz_status_ok() -> int = 1;
fn std_tz_status_err() -> int = 4;

fn std_tz_width_bytes(tag:int) -> int =
  tag == 4 ? 4 : 8;
