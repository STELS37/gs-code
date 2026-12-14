// One source: exact ledger transitions, reactive projections and presentation.
state balance:int;
state savings:int;
state frozen:bool;
invariant before.balance >= 0;
invariant before.savings >= 0;
view total:int = state.balance + state.savings;
view available:bool = !state.frozen;

op transfer(amount:int)
  requires !before.frozen
  requires arg.amount >= 0 && arg.amount <= before.balance
  set balance = before.balance - arg.amount
  set savings = before.savings + arg.amount
  ensures after.balance + after.savings == before.balance + before.savings;
op set_frozen(value:bool) set frozen = arg.value;

screen "Ledger";
description "Your balances, movements and account controls in one workspace.";
accent "#176f67";
grid summary "Portfolio" 4 min 180 gap 16;
  value total "Total funds" view.total span 2 tone hero;
  value cash "Available balance" state.balance;
  value savings "Savings" state.savings;
end;
grid activity "Manage account" 2;
  action move "Move funds" transfer when view.available;
  action freeze "Account controls" set_frozen;
end;
section account_status "Account status";
  value status "Account frozen" state.frozen tone subtle;
  text notice "Transfers are unavailable while your account is frozen." when state.frozen;
end;
end;
