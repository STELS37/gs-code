// GreenChat verified P2P Exchange Orderbook & Liquidity Pool application:
// Single semantic source proving non-negative liquidity, order escrow conservation,
// fee accumulation, and circuit-breaker safety, with Aurora-style trading presentation.

state quote_available:int;
state quote_escrow:int;
state base_inventory:int;
state exchange_fees:int;
state breaker_tripped:bool;

invariant before.quote_available >= 0;
invariant before.quote_escrow >= 0;
invariant before.base_inventory >= 0;
invariant before.exchange_fees >= 0;

view total_quote_liquidity:int = state.quote_available + state.quote_escrow + state.exchange_fees;
view trading_enabled:bool = !state.breaker_tripped;

op place_buy_order(quote_amount:int)
  requires !before.breaker_tripped
  requires arg.quote_amount > 0 && arg.quote_amount <= before.quote_available
  set quote_available = before.quote_available - arg.quote_amount
  set quote_escrow = before.quote_escrow + arg.quote_amount
  ensures after.quote_available + after.quote_escrow + after.exchange_fees == before.quote_available + before.quote_escrow + before.exchange_fees;

op fill_order(quote_spent:int, fee:int, base_received:int)
  requires !before.breaker_tripped
  requires arg.quote_spent > 0 && arg.fee >= 0 && arg.fee <= arg.quote_spent && arg.quote_spent <= before.quote_escrow
  requires arg.base_received > 0
  set quote_escrow = before.quote_escrow - arg.quote_spent
  set quote_available = before.quote_available + (arg.quote_spent - arg.fee)
  set exchange_fees = before.exchange_fees + arg.fee
  set base_inventory = before.base_inventory + arg.base_received
  ensures after.quote_available + after.quote_escrow + after.exchange_fees == before.quote_available + before.quote_escrow + before.exchange_fees
  ensures after.base_inventory == before.base_inventory + arg.base_received;

op cancel_order(quote_amount:int)
  requires arg.quote_amount > 0 && arg.quote_amount <= before.quote_escrow
  set quote_escrow = before.quote_escrow - arg.quote_amount
  set quote_available = before.quote_available + arg.quote_amount
  ensures after.quote_available + after.quote_escrow + after.exchange_fees == before.quote_available + before.quote_escrow + before.exchange_fees;

op trip_breaker(tripped:bool)
  set breaker_tripped = arg.tripped;

screen "GreenChat P2P Exchange";
description "Mathematically verified order escrow, liquidity conservation and circuit breaker.";
accent "#0ea5e9";
grid liquidity "Liquidity & Inventory" 4 min 180 gap 16;
  value total "Total quote liquidity" view.total_quote_liquidity span 2 tone hero;
  value avail "Available quote" state.quote_available;
  value locked "Order escrow" state.quote_escrow;
  value base "Base inventory" state.base_inventory;
  value fees "Exchange fees" state.exchange_fees tone subtle;
end;
grid trading "Orderbook Actions" 3;
  action buy "Place buy order" place_buy_order when view.trading_enabled;
  action fill "Fill matched order" fill_order when view.trading_enabled;
  action cancel "Cancel open order" cancel_order;
end;
section risk "Circuit Breaker";
  value halted "Trading halted" state.breaker_tripped tone subtle;
  action toggle "Toggle circuit breaker" trip_breaker;
  text notice "New orders and fills are paused while the circuit breaker is tripped; cancellations remain active." when state.breaker_tripped;
end;
end;
