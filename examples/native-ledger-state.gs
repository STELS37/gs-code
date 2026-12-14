// All assignments read the same previous state and publish atomically.
state balance:int;
state savings:int;
state frozen:bool;
invariant before.balance >= 0;
invariant before.savings >= 0;

op transfer(amount:int)
  requires !before.frozen
  requires arg.amount >= 0
  requires arg.amount <= before.balance
  set balance = before.balance - arg.amount
  set savings = before.savings + arg.amount
  ensures after.balance + after.savings == before.balance + before.savings
  ensures after.balance == before.balance - arg.amount
  ensures after.savings == before.savings + arg.amount;

op swap()
  requires !before.frozen
  set balance = before.savings
  set savings = before.balance
  ensures after.balance == before.savings
  ensures after.savings == before.balance;

op set_frozen(value:bool)
  set frozen = arg.value
  ensures after.frozen == arg.value;
