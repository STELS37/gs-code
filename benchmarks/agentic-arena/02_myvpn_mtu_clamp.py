import sys
def clamp(x, lo, hi): return lo if x < lo else (hi if x > hi else x)
a, b = int(sys.argv[1]), int(sys.argv[2])
print(clamp(a - clamp(b, 0, 256), 576, 1500))
