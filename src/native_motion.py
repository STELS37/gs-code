"""Exact motion projection and sparse timeline index for native targets."""
from generated.native_motion import native_functions as k, semantic_hash

UNIT = 1024
DEN = UNIT**3


class Motion:
    def __init__(self, spec, initial, enabled=True):
        self.kind = spec["kind"]
        policy = spec["motion"]
        self.duration = policy["duration"]
        self.easing = policy["easing"]
        if type(self.duration) is not int or self.duration <= 0 or self.easing not in ("linear", "smooth"):
            raise ValueError("Invalid motion policy")
        self.weight = k["motion_linear" if self.easing == "linear" else "motion_smooth"]
        self.end = self.current = self.origin = self.fixed(initial)
        self.start = self.last_time = 0
        self.running = False
        self.phase = -1
        self.enabled = enabled
        self.last = initial

    @staticmethod
    def fixed(command):
        return tuple(x*UNIT for x in command["coords"])

    def advance(self, now, reduced):
        if type(now) is not int or now < 0:
            raise ValueError("Invalid motion time")
        now = max(self.last_time, now)
        self.last_time = now
        if self.running:
            elapsed = now-self.start
            if reduced or elapsed >= self.duration:
                self.current = self.end
                self.running = False
            else:
                phase = elapsed*UNIT//self.duration
                if phase == self.phase:
                    return now
                self.phase = phase
                weight = self.weight(phase)
                self.current = tuple(a if a == b else (k["motion_mix"](a,b,weight)+DEN//2)//DEN for a,b in zip(self.origin,self.end))
        return now

    def publish(self):
        coords = [float(x)/UNIT for x in self.current]
        a,b,c,d = coords
        visible = self.enabled and ((a != c or b != d) if self.kind == "line" else (a != c and b != d))
        command = dict(coords=coords,visible=visible)
        if self.last == command:
            return None
        self.last = command
        return command

    def sample(self, now, reduced=False):
        was_running = self.running
        self.advance(now,reduced)
        return self.publish() if was_running else None

    def retarget(self, command, enabled, now, reduced=False):
        now = self.advance(now,reduced)
        target = self.fixed(command)
        if reduced or not self.enabled or not enabled:
            self.current = self.end = self.origin = target
            self.running = False
        elif target != self.end:
            self.origin,self.end,self.start = self.current,target,now
            self.phase = -1
            self.running = self.origin != self.end
        self.enabled = enabled
        return self.publish()


class MotionIndex:
    def __init__(self):
        self.active = {}

    def track(self, ident, motion):
        if motion.running:
            self.active[ident] = motion
        else:
            self.active.pop(ident,None)

    def tick(self, now, reduced=False):
        changed = []
        for ident, motion in list(self.active.items()):
            command = motion.sample(now,reduced)
            if command is not None:
                changed.append(dict(id=ident,command=command))
            if not motion.running:
                del self.active[ident]
        return changed
