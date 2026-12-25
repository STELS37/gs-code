// Canonical GS Standard Library: std/json-query (ABI v1)
// Scalar contract facade matching src/selfhost/json-query.gs (no duplicated engine).
import std/json

fn std_jquery_max_depth() -> int = 32;
fn std_jquery_status_found() -> int = 1;
fn std_jquery_status_missing() -> int = 0;

fn std_jquery_valid_depth(depth:int) -> int =
  (depth >= 0 && depth <= std_jquery_max_depth()) ? 1 : 0;
