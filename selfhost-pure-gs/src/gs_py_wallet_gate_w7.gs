// Pure-GS Zero-Libc Python Wallet Contract Gate (Wave 7, 16-scalar)
// Replaces ledger/transfer/view/observe_contract invariants of
// examples/python-wallet/{ledger,transfer,view,observe_contract}.py.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1121..1128:
//   1121: invalid request schema (must be gs-code/contract-request-v1)
//   1122: unknown operation (1=wallet.debit, 2=wallet.preview)
//   1123: negative balance
//   1124: invalid debit (amount < 0 or amount > balance)
//   1125: debit arithmetic mismatch
//   1126: preview arithmetic mismatch
//   1127: outcome kind mismatch or NaN forbidden
//   1128: cases/observations counter or strict mode violation

fn gs_py_wallet_gate_w7_eval(
  schema_ok:int,
  op_id:int,
  balance:int,
  amount:int,
  new_balance:int,
  preview_val:int,
  outcome_kind:int,
  has_nan:int,
  cases_cnt:int,
  obs_cnt:int,
  strict_err:int,
  throw_flag:int,
  invalid_debit_name_ok:int,
  transfer_chain_ok:int,
  view_str_ok:int,
  non_neg_enforce:int
) -> int
  ensures result == 0 || (result >= 1121 && result <= 1128)
  = schema_ok != 1 ? 1121 :
    (op_id != 1 && op_id != 2 ? 1122 :
    (balance < 0 ? 1123 :
    (amount < 0 || amount > balance || (non_neg_enforce == 1 && balance - amount < 0) ? 1124 :
    (new_balance != balance - amount || transfer_chain_ok != 1 ? 1125 :
    (preview_val != balance - amount || view_str_ok != 1 ? 1126 :
    ((outcome_kind != 1 && throw_flag != 1) || (throw_flag == 1 && invalid_debit_name_ok != 1) || has_nan != 0 ? 1127 :
    (cases_cnt < 1 || obs_cnt != cases_cnt || strict_err != 0 ? 1128 : 0)))))));
