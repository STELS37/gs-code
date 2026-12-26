// Canonical GS Standard Library: std/timezone (ABI v1)
// Scalar contract facade matching src/stdlib/timezone.gs (no duplicated engine).
import std/datetime

fn std_tz_width_bytes(tag:int) -> int =
  tag == 4 ? 4 : 8;
