// GreenChat verified E2EE Chat + In-Chat P2P Escrow Deal Lifecycle application:
// Single semantic source proving anti-spam rate bounds, non-negative balances,
// dispute count bounds (disputed_deals <= active_deals), and exact total-value
// conservation across open, release, refund, and split-dispute resolution.

state buyer_available:int;
state seller_available:int;
state escrow_locked:int;
state platform_fees:int;
state active_deals:int;
state disputed_deals:int;
state rate_window_msgs:int;
state channel_muted:bool;

invariant before.buyer_available >= 0;
invariant before.seller_available >= 0;
invariant before.escrow_locked >= 0;
invariant before.platform_fees >= 0;
invariant before.active_deals >= 0;
invariant before.disputed_deals >= 0 && before.disputed_deals <= before.active_deals;
invariant before.rate_window_msgs >= 0 && before.rate_window_msgs <= 60;

view total_ecosystem_value:int = state.buyer_available + state.seller_available + state.escrow_locked + state.platform_fees;
view remaining_msg_quota:int = 60 - state.rate_window_msgs;
view can_post:bool = !state.channel_muted && state.rate_window_msgs < 60;

op send_message()
  requires !before.channel_muted && before.rate_window_msgs < 60
  set rate_window_msgs = before.rate_window_msgs + 1
  ensures after.rate_window_msgs == before.rate_window_msgs + 1;

op open_funded_deal(amount:int)
  requires arg.amount > 0 && before.buyer_available >= arg.amount
  set buyer_available = before.buyer_available - arg.amount
  set escrow_locked = before.escrow_locked + arg.amount
  set active_deals = before.active_deals + 1
  ensures after.buyer_available + after.seller_available + after.escrow_locked + after.platform_fees == before.buyer_available + before.seller_available + before.escrow_locked + before.platform_fees
  ensures after.active_deals == before.active_deals + 1;

op release_deal(amount:int, fee:int)
  requires arg.amount > 0 && arg.fee >= 0 && arg.fee <= arg.amount
  requires before.escrow_locked >= arg.amount && before.active_deals > before.disputed_deals
  set escrow_locked = before.escrow_locked - arg.amount
  set seller_available = before.seller_available + (arg.amount - arg.fee)
  set platform_fees = before.platform_fees + arg.fee
  set active_deals = before.active_deals - 1
  ensures after.buyer_available + after.seller_available + after.escrow_locked + after.platform_fees == before.buyer_available + before.seller_available + before.escrow_locked + before.platform_fees;

op refund_deal(amount:int)
  requires arg.amount > 0 && before.escrow_locked >= arg.amount && before.active_deals > before.disputed_deals
  set escrow_locked = before.escrow_locked - arg.amount
  set buyer_available = before.buyer_available + arg.amount
  set active_deals = before.active_deals - 1
  ensures after.buyer_available + after.seller_available + after.escrow_locked + after.platform_fees == before.buyer_available + before.seller_available + before.escrow_locked + before.platform_fees;

op raise_dispute()
  requires before.disputed_deals < before.active_deals
  set disputed_deals = before.disputed_deals + 1
  ensures after.disputed_deals == before.disputed_deals + 1;

op resolve_dispute_split(buyer_refund:int, seller_payout:int, fee:int)
  requires arg.buyer_refund >= 0 && arg.seller_payout >= 0 && arg.fee >= 0
  requires arg.buyer_refund + arg.seller_payout + arg.fee > 0
  requires before.escrow_locked >= arg.buyer_refund + arg.seller_payout + arg.fee
  requires before.disputed_deals > 0
  set escrow_locked = before.escrow_locked - (arg.buyer_refund + arg.seller_payout + arg.fee)
  set buyer_available = before.buyer_available + arg.buyer_refund
  set seller_available = before.seller_available + arg.seller_payout
  set platform_fees = before.platform_fees + arg.fee
  set active_deals = before.active_deals - 1
  set disputed_deals = before.disputed_deals - 1
  ensures after.buyer_available + after.seller_available + after.escrow_locked + after.platform_fees == before.buyer_available + before.seller_available + before.escrow_locked + before.platform_fees;

screen "GreenChat Escrow Room";
description "Mathematically verified E2EE chat room with in-chat P2P escrow, dispute arbitration, and value conservation.";
accent "#10b981";
grid balances "Escrow Balances" 4 min 180 gap 16;
  value total "Total ecosystem value" view.total_ecosystem_value span 2 tone hero;
  value buyer "Buyer available" state.buyer_available;
  value seller "Seller available" state.seller_available;
  value locked "Escrow locked" state.escrow_locked;
  value fees "Platform fees" state.platform_fees tone subtle;
end;
grid room "Chat & Deal Metrics" 3;
  value active "Active deals" state.active_deals;
  value disputed "Disputed deals" state.disputed_deals;
  value quota "Remaining message quota" view.remaining_msg_quota;
end;
grid actions "Escrow Lifecycle Actions" 3;
  action msg "Send E2EE message" send_message;
  action open "Open funded deal" open_funded_deal;
  action release "Release to seller" release_deal;
  action refund "Refund to buyer" refund_deal;
  action dispute "Raise dispute" raise_dispute;
  action resolve "Resolve split" resolve_dispute_split;
end;
end;
