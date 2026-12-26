// Pure-GS equivalent of http-wallet frontend view (replaces legacy view.ts)
fn load_balance(status: int, is_json: int, balance: int, max_bal: int) -> int =
  (status < 200 || status >= 300) ? -301 :
  (is_json != 1 ? -302 :
  (max_bal <= 0 ? -303 :
  ((balance < 0 || balance > max_bal) ? -304 : balance)));

fn render_balance(status: int, is_json: int, balance: int, max_bal: int) -> int =
  load_balance(status, is_json, balance, max_bal);
