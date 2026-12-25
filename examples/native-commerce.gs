// Reuse the existing independently authored ledger and orders.
compose;
use ledger "native-ledger-synthesis.gs";
use orders "native-order-component.gs";
share balance = ledger.balance, orders.available;
view total_funds:int = view.ledger__total;
flow settle(amount:int)
  call ledger.transfer
  call orders.book
  ensures after.balance + after.ledger__savings == before.balance + before.ledger__savings
  ensures after.orders__booked == before.orders__booked + arg.amount;

screen "Orders and funds";
grid amounts "Settlement overview" 2 gap 12;
  value cash "Available balance" state.balance tone hero;
  value booked "Booked orders" view.orders__order_value;
  value total "Total funds" view.total_funds;
end;
action settlement "Settle order" settle when view.ledger__available;
end;
