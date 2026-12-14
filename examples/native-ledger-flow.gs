// Same ledger semantics as native-ledger-app.gs, with an independently
// authored, asymmetric visual composition instead of grids.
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

screen "Ledger · Flow";
description "Two stores of value joined by a live transfer route.";
accent "#176f67";
compose flow "Balance of motion" gap 12;
  value total "Total funds" view.total tone hero;
  value cash "Available balance" state.balance tone bare layer 1;
  value savings "Savings" state.savings tone bare layer 1;
  scene route "Transfer route" 400 220 tone bare layer 0;
    ellipse cash_outer 22 104 134 216 "#176f67";
    ellipse cash_inner 38 120 118 200 "#90d9d0";
    ellipse saved_outer 266 104 378 216 "#e97a56";
    ellipse saved_inner 282 120 362 200 "#ffd083";
    path transfer_curve gradient 118 0 282 220 "#176f67" "#e97a56" when view.available;
      move 118 151;
      cubic 176 151 224 72 282 151;
      line 282 169;
      cubic 224 90 176 169 118 169;
      close;
    end;
    line paused 134 160 266 160 "#53737c" when state.frozen stroke 4;
    rect barrier 194 143 206 177 "#da823c" when state.frozen;
  end;
  action move "Move funds" transfer when view.available;
  action freeze "Account controls" set_frozen;
  value status "Account frozen" state.frozen tone subtle;
  text notice "Transfers are unavailable while your account is frozen." when state.frozen tone bare;
  arrange 650;
    route.left == 0;
    5 * route.width == 3 * frame.width - 64;
    route.top == total.bottom + 12;
    cash.left == route.left + 12;
    cash.right == route.center - 8;
    cash.top == route.top + 28;
    savings.left == route.center + 8;
    savings.right == route.right - 12;
    savings.top == cash.top;
    move.left == route.right + 16;
    move.top == route.top;
    freeze.left == move.left;
    freeze.top == move.bottom + 12;
    status.left == move.left;
    status.top == freeze.bottom + 12;
    notice.left == move.left;
    notice.top == status.bottom + 8;
  end;
  arrange 0;
  end;
end;
end;
