// GreenChat Independent User Wallet Component (for 3-component native `compose;` stack)
state balance:int = 500000;
state withdrawn_total:int = 0;
invariant before.balance >= 0;
invariant before.withdrawn_total >= 0;
view wallet_liquid:int = state.balance;
view can_withdraw:bool = state.balance > 0;
op withdraw(amount:int)
  requires arg.amount >= 0 && before.balance >= arg.amount
  set balance = before.balance - arg.amount
  set withdrawn_total = before.withdrawn_total + arg.amount
  ensures after.balance + after.withdrawn_total == before.balance + before.withdrawn_total;
op top_up(amount:int)
  requires arg.amount >= 0
  set balance = before.balance + arg.amount
  ensures after.balance == before.balance + arg.amount;
