// A canonical material palette with independently reactive geometry and paint.
state alpha:int;
state endpoint:int;
state reach:int;
invariant before.reach >= 0;
op fade(value:int) set alpha = arg.value;
op aim(value:int) set endpoint = arg.value;
op extend(value:int)
  requires arg.value >= 0
  set reach = arg.value;
screen "Material studio";
description "One scene, one compositing model, multiple display targets.";
accent "#176f67";
scene material "Material composition" 240 112;
  rect base 0 0 240 112 gradient 0 0 240 112 "#15354a" "#176f67";
  rect fill 16 16 state.reach 54 gradient 16 16 state.endpoint 54 "#ffd083" "#e97a56" opacity state.alpha animate 600 smooth;
  ellipse disc 176 22 216 62 "#ffffff" opacity 96;
  line accent 16 86 224 86 gradient 16 86 224 86 "#90d9d0" "#ffc48b" stroke 4;
end;
grid controls "Material controls" 3;
  action change_alpha "Opacity" fade;
  action change_axis "Gradient endpoint" aim;
  action change_reach "Extend" extend;
end;
end;
