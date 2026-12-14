// Affine paths share the same verified state and motion pipeline.
state shift:int;
state reach:int;
state reflected:bool;
invariant before.reach >= 20;
view direction:int = state.reflected ? -1024 : 1024;

op move(value:int) set shift = arg.value;
op resize(value:int)
  requires arg.value >= 20
  set reach = arg.value;
op reflect(value:bool) set reflected = arg.value;

screen "Affine geometry";
description "Exact transformed coordinates, clipped to the scene viewport.";
accent "#176f67";
scene drawing "Spatial composition" 200 140;
  rect fixed 5 5 15 15 "#53737c";
  rect arm 20 20 state.reach 40 "#176f67" transform 0 -1024 1024 0 state.shift 0 animate 600 smooth;
  ellipse hub 50 40 80 60 "#da823c" transform view.direction 256 0 1024 80 0;
  line beam 0 110 200 110 "#53737c" transform 1024 0 0 1024 state.shift 0 stroke 2;
end;
grid controls "Controls" 3;
  action move_arm "Translate" move;
  action resize_arm "Extend" resize;
  action reflect_hub "Reflect" reflect;
end;
end;
