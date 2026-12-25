import sys
def mix(h, v): return (h * 131 + abs(v) + 17) % 2147483647
def clamp(x, lo, hi): return lo if x < lo else (hi if x > hi else x)
a, b = int(sys.argv[1]), int(sys.argv[2])
print(clamp(mix(mix(7, a), b), 0, 2147483646))
