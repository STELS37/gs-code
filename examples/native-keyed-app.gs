// A collection is durable data; the repeated visual subtree is compiled once.
state keys:ints;
state chosen:int;
state total:int;
state available:bool;
invariant before.total >= 0;
view count:int = ints_len(state.keys);
view entities:ints = state.keys;
op replace(next:ints,total:int)
  requires arg.total >= 0
  set keys = arg.next
  set total = arg.total;
op select(key:int,amount:int)
  requires before.available && arg.amount >= 0
  set chosen = arg.key
  set total = before.total + arg.amount;
op toggle(value:bool) set available = arg.value;

screen "Entity workspace";
description "Independent retained occurrences over exact integer identities.";
accent "#176f67";
value count "Sequence length" view.count;
value chosen "Selected entity" state.chosen;
action edit_keys "Change membership" replace;
action toggle_actions "Action visibility" toggle;
repeat entities "Entities" view.entities gap 12;
  compose card "Entity";
    value identity "Entity key" item.key tone hero;
    value total_copy "Shared total" state.total tone bare;
    scene marker "Key geometry" 120 24 tone bare;
      rect bar 0 0 item.key 24 gradient 0 0 120 24 "#176f67" "#ffd083";
    end;
    action choose "Select entity" select bind key item.key when state.available;
    arrange 480;
      identity.left == 0;
      2 * identity.right == frame.width - 12;
      total_copy.left == identity.right + 12;
      total_copy.top == identity.top;
      marker.top == identity.bottom + 12;
      marker.top >= total_copy.bottom + 12;
      choose.top == marker.bottom + 12;
    end;
    arrange 0;
    end;
  end;
end;
end;
