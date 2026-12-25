import sys
def clamp(x, lo, hi): return lo if x < lo else (hi if x > hi else x)
a, b = int(sys.argv[1]), int(sys.argv[2])
print(clamp((clamp(a, 0, 100) * 2) - clamp(b, 0, 100) + 18, 0, 200))
