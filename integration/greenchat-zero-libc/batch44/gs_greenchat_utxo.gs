// Pure-GS zero-libc replacement of gs_greenchat_utxo.c (batch44)
fn utxo_tx_fee(inputs: int, outputs: int, fee_rate: int, input_vb: int, output_vb: int, overhead_vb: int) -> int =
  (inputs >= 1 && inputs <= 100000 && outputs >= 1 && outputs <= 100000 &&
   fee_rate >= 1 && fee_rate <= 100000000 &&
   input_vb >= 1 && input_vb <= 10000 &&
   output_vb >= 1 && output_vb <= 10000 &&
   overhead_vb >= 1 && overhead_vb <= 10000) ?
    (fee_rate * (overhead_vb + inputs * input_vb + outputs * output_vb)) : (0 - 1);

fn utxo_step(acc: int, v: int, cnt: int, amount: int, fee_rate: int, dust: int, input_vb: int, output_vb: int, overhead_vb: int) -> int =
  (acc < 0) ? acc :
  let ntot = (acc <= 4503599627370495 && v <= 4503599627370495) ? (acc + v) : 9007199254740991 in
  let fwc = utxo_tx_fee(cnt, 2, fee_rate, input_vb, output_vb, overhead_vb) in
  let chg = (fwc >= 0 && fwc <= 9007199254740991) ? (ntot - amount - fwc) : (0 - 1) in
  let fnc = utxo_tx_fee(cnt, 1, fee_rate, input_vb, output_vb, overhead_vb) in
  let rem = (fnc >= 0 && fnc <= 9007199254740991) ? (ntot - amount - fnc) : (0 - 1) in
  (fwc >= 0 && fwc <= 9007199254740991 && chg >= dust) ? (0 - (cnt * 4 + 1)) :
  ((fnc >= 0 && fnc <= 9007199254740991 && rem >= 0 && rem < dust) ? (0 - (cnt * 4 + 2)) : ntot);

fn utxo_finish(acc: int) -> int =
  (acc < 0 && acc >= (0 - 1000000)) ? (0 - acc) : 0;

fn gs_greenchat_utxo_main() -> int =
  let a1 = utxo_step(0, 50000, 1, 10000, 10, 546, 68, 31, 11) in
  let a2 = utxo_step(a1, 30000, 2, 10000, 10, 546, 68, 31, 11) in
  let b1 = utxo_step(0, 11200, 1, 10000, 10, 546, 68, 31, 11) in
  let ok =
    ((utxo_tx_fee(1, 2, 10, 68, 31, 11) == 1410) ? 1 : 0) +
    ((utxo_tx_fee(0, 2, 10, 68, 31, 11) == (0 - 1)) ? 1 : 0) +
    ((utxo_finish(a2) == 5) ? 1 : 0) +
    ((utxo_finish(b1) == 6) ? 1 : 0)
  in
  (ok == 4) ? 0 : 1;
