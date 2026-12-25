// Counted transfer: the constructive ledger remains the only source
// of transfer semantics. The linked transition retains every admission.
compose;
use ledger "native-ledger-synthesis.gs";
initial ledger__balance = 1000000000000000000000000000000;
initial ledger__savings = 0;

flow transfer_many(amount:int,times:int)
  call ledger.transfer repeat arg.times
  ensures after.ledger__balance + after.ledger__savings ==
    before.ledger__balance + before.ledger__savings;

flow transfer_trillion(amount:int)
  call ledger.transfer repeat 1000000000000
  ensures after.ledger__balance + after.ledger__savings ==
    before.ledger__balance + before.ledger__savings;

screen "Counted settlement";
grid amounts "Funds" 2 gap 12;
  value cash "Available balance" state.ledger__balance tone hero;
  value savings "Savings" state.ledger__savings;
  value total "Total funds" view.ledger__total;
end;
action transfer "Repeated transfer" transfer_many;
end;
