// Standalone selftest entry for std/gcra_admission.gs (avoids main() collision on import).
import "std/gcra_admission.gs"

/// Entry point invoking gcra_selftest(). Returns: 0 on pass.
effect(pure)
fn main() -> int = gcra_selftest();
