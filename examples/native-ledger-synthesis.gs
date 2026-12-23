// One semantic composition and freely combined visual preferences.
// Transitions are constructed from their guarantees; the compiler derives writes.
state balance:int = 120000;
state savings:int = 80000;
state frozen:bool = false;
invariant before.balance >= 0;
invariant before.savings >= 0;
view total:int = state.balance + state.savings;
view available:bool = !state.frozen;

op transfer(amount:int)
  requires !before.frozen
  requires arg.amount >= 0 && arg.amount <= before.balance
  set *
  ensures after.balance + arg.amount == before.balance
  ensures after.balance + after.savings == before.balance + before.savings;
op set_frozen(value:bool) set * ensures after.frozen == arg.value;

screen "Ledger · Synthesis";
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
  arrange 0;
    total.left == 0;
    total.right == frame.width;
    prefer panorama 12;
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
      route.width >= 320;
      move.width >= 230;
    end;
    prefer paired 6;
      cash.left == 0;
      2 * cash.right == frame.width - 12;
      savings.left == cash.right + 12;
      savings.right == frame.width;
      cash.width >= 140;
      savings.width >= 140;
      cash.top == total.bottom + 12;
      savings.top == cash.top;
      route.top == cash.bottom + 12;
      route.top >= savings.bottom + 12;
    end;
    prefer controls 4;
      move.left == 0;
      2 * move.right == frame.width - 12;
      freeze.left == move.right + 12;
      freeze.right == frame.width;
      move.width >= 210;
      freeze.width >= 210;
      move.top == route.bottom + 12;
      freeze.top == move.top;
      status.top == move.bottom + 12;
      status.top >= freeze.bottom + 12;
    end;
  end;
end;
end;
