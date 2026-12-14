// Exact integer arithmetic and independently stated requirements.
fn debit(balance:int, amount:int) -> int
  requires balance >= 0 && amount >= 0 && amount <= balance
  ensures result == balance - amount
  ensures result >= 0
  = balance - amount;

fn absolute(value:int) -> int
  ensures result >= 0
  ensures result == value || result == -value
  = value < 0 ? -value : value;


// Check the entire operation, including the preconditions of debit.
fn checkout(balance:int, amount:int) -> int
  requires balance >= 0 && amount >= 0
  ensures result >= 0
  ensures result == (amount <= balance ? balance - amount : balance)
  = amount <= balance ? debit(balance, amount) : balance;

fn checkout_display(balance:int, amount:int) -> int
  requires balance >= 0 && amount >= 0
  ensures result >= 0
  = checkout(balance, amount);
