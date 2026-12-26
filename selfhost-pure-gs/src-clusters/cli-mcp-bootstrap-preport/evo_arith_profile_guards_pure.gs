fn max2(a: int, b: int) -> int = a > b ? a : b;
fn min2(a: int, b: int) -> int = a < b ? a : b;

fn cap_width(w: int, max_bits: int) -> int =
  max_bits > 0 ? min2(w, max_bits) : w;

fn out_bits(op: int, a_bits: int, b_bits: int, default_bits: int, max_bits: int) -> int =
  op == 0 ? (a_bits > 0 ? a_bits : default_bits)
  : op == 1 ? cap_width(a_bits, max_bits)
  : op == 2 ? a_bits
  : (op == 3 || op == 4) ? cap_width(max2(a_bits, b_bits) + 1, max_bits)
  : op == 5 ? cap_width(a_bits + b_bits, max_bits)
  : 0;

fn payload_bytes(bits: int, limb_bits: int) -> int =
  limb_bits > 0 && bits > 0 ? (((bits + limb_bits - 1) / limb_bits) * (limb_bits / 8)) : 0;

fn is_valid_op(op: int) -> int = op >= 0 && op <= 5 ? 1 : 0;

fn is_valid_limb(limb_bits: int) -> int =
  limb_bits == 8 || limb_bits == 16 || limb_bits == 32 || limb_bits == 64 ? 1 : 0;

fn peak_ok(peak: int, budget: int) -> int =
  budget == 0 || peak <= budget ? 1 : 0;

fn main(mode: int, op: int, a_bits: int, b_bits: int, default_bits: int, max_bits: int, limb_bits: int, aux: int) -> int =
  mode == 1 ? is_valid_op(op)
  : mode == 2 ? is_valid_limb(limb_bits)
  : mode == 3 ? (is_valid_op(op) == 1 ? out_bits(op, a_bits, b_bits, default_bits, max_bits) : 999999)
  : mode == 4 ? (is_valid_op(op) == 1 && is_valid_limb(limb_bits) == 1 ? payload_bytes(out_bits(op, a_bits, b_bits, default_bits, max_bits), limb_bits) : 999999)
  : mode == 5 ? (op == 5 && a_bits == b_bits && aux == 1 ? 1 : 0)
  : mode == 6 ? (peak_ok(payload_bytes(out_bits(op, a_bits, b_bits, default_bits, max_bits), limb_bits), aux))
  : mode == 7 ? (
      is_valid_op(op) == 0 ? 101
      : is_valid_limb(limb_bits) == 0 ? 102
      : op == 5 && aux > 0 && (a_bits + b_bits) > aux ? 103
      : 0
    )
  : mode == 8 ? (
      is_valid_op(op) == 1 && is_valid_limb(limb_bits) == 1 && peak_ok(payload_bytes(out_bits(op, a_bits, b_bits, default_bits, max_bits), limb_bits), aux) == 1 ? 1 : 0
    )
  : 999999;
