import sys
def clamp(x, lo, hi): return lo if x < lo else (hi if x > hi else x)
a, b = int(sys.argv[1]), int(sys.argv[2])
print(clamp((max(a, 0) * clamp(b, 0, 1000)) // 10000, 10, 5000))
