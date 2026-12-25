// Pure-GS contract for p164_native_syntax (replaces gs_p164_native_syntax.c)
// op codes: 1=||, 2=&&, 3===, 4=!=, 5=<, 6=<=, 7=>, 8=>=, 9=+, 10=-, 11=*
fn p164_prec(op:int) -> int =
  op == 1 ? 1 : op == 2 ? 2 : (op == 3 || op == 4) ? 3 :
  (op >= 5 && op <= 8) ? 4 : (op == 9 || op == 10) ? 5 : op == 11 ? 6 : 0;

fn p164_is_chain(op:int) -> bool = op >= 5 && op <= 8;

fn p164_proof_status(s:int) -> int =
  s == 1 ? 1 : s == 2 ? 2 : s == 3 ? 3 : 0;

fn gs_p164_native_syntax() -> int =
  let c0 = p164_prec(1) == 1 && !p164_is_chain(1) ? 1 : 0 in
  let c1 = c0 + (p164_prec(2) == 2 && !p164_is_chain(2) ? 1 : 0) in
  let c2 = c1 + (p164_prec(3) == 3 && p164_prec(4) == 3 ? 1 : 0) in
  let c3 = c2 + (p164_prec(5) == 4 && p164_is_chain(5) && p164_is_chain(8) ? 1 : 0) in
  let c4 = c3 + (p164_prec(9) == 5 && p164_prec(10) == 5 && p164_prec(11) == 6 ? 1 : 0) in
  let c5 = c4 + (p164_prec(99) == 0 ? 1 : 0) in
  let c6 = c5 + (p164_proof_status(1) == 1 && p164_proof_status(2) == 2 && p164_proof_status(3) == 3 && p164_proof_status(0) == 0 ? 1 : 0) in
  c6 == 7 ? 0 : 3;
