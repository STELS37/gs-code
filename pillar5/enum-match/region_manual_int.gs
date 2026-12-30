// Manual integer code baseline for +0 B ELF64 parity check
/// Select routing policy from manual region integer r, DPI flag, and loss rate.
fn decide(r:int, dpi:int, loss:int) -> int =
  r == 0 ? ((dpi != 0 && loss >= 15) ? 3 : 0) :
  (r == 1 ? 2 :
  (r == 2 ? 1 : 23));

/// Entry point returning the manual integer region policy decision.
effect(pure) fn main(r:int, dpi:int, loss:int) -> int =
  decide(r, dpi, loss);
