// Live vector geometry and normal controls share one application contract.
state level:int;
state live:bool;
invariant before.level >= 0;
view fill_end:int = state.level * 3;
view marker_left:int = view.fill_end - 6;
view marker_right:int = view.fill_end + 6;

op set_level(value:int)
  requires arg.value >= 0
  set level = arg.value;
op set_live(value:bool) set live = arg.value;

screen "Signal monitor";
description "A reactive vector display driven by exact application state.";
accent "#176f67";
grid readings "Signal" 2 min 180 gap 16;
  value reading "Signal level" state.level tone hero;
  value streaming "Live marker" state.live;
end;
scene signal "Signal activity" 320 112;
  rect track 0 24 320 52 "#c5dadd";
  rect fill 0 24 view.fill_end 52 "#176f67" animate 900 smooth;
  line axis 0 86 320 86 "#53737c" stroke 2;
  ellipse marker view.marker_left 78 view.marker_right 94 "#da823c" when state.live animate 900 smooth;
end;
grid controls "Controls" 2;
  action change "Set signal level" set_level;
  action toggle "Live marker" set_live;
end;
end;
