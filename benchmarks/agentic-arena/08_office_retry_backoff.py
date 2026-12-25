import sys
def clamp(x, lo, hi): return lo if x < lo else (hi if x > hi else x)
a, b = int(sys.argv[1]), int(sys.argv[2])
print(clamp(b * (1 << clamp(a, 0, 6)), 50, 30000))
