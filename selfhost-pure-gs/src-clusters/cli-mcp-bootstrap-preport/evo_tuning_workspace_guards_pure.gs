fn max2(a: int, b: int) -> int = a > b ? a : b;
fn ceil_div8(bits: int) -> int = bits > 0 ? (bits + 7) / 8 : 0;

fn arg_bytes(bits: int) -> int = 24 + ceil_div8(bits);
fn sample_bytes(samples: int, bits: int) -> int = samples * (32 + arg_bytes(bits));
fn peak_bytes(peak: int, result_bits: int) -> int = peak + ceil_div8(result_bits);
fn meta_bytes(src_len: int) -> int = src_len * 2 + 1024;

fn workspace_bytes(status: int, samples: int, bits: int, peak: int, result_bits: int, src_len: int) -> int =
  status == 1 ? (sample_bytes(samples, bits) + peak_bytes(peak, result_bits) + meta_bytes(src_len) + 4096) : 0;

fn trial_row_ps(work: int, samples: int, repeats: int) -> int =
  (work * samples) * 8 + max2(work * samples, 1000000) * repeats;

fn main(mode: int, status: int, samples: int, bits: int, peak: int, result_bits: int, src_len: int, aux: int) -> int =
  mode == 1 ? arg_bytes(bits)
  : mode == 2 ? sample_bytes(samples, bits)
  : mode == 3 ? peak_bytes(peak, result_bits)
  : mode == 4 ? meta_bytes(src_len)
  : mode == 5 ? workspace_bytes(status, samples, bits, peak, result_bits, src_len)
  : mode == 6 ? trial_row_ps(bits, samples, aux)
  : mode == 7 ? (status == 1 && samples > 0 && aux <= 1000000000 ? 1 : 0)
  : mode == 8 ? (
      status != 1 ? 101
      : samples == 0 ? 102
      : workspace_bytes(status, samples, bits, peak, result_bits, src_len) > aux && aux > 0 ? 103
      : 0
    )
  : 999999;
