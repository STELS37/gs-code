import sys
def clamp(x, lo, hi): return lo if x < lo else (hi if x > hi else x)
a, b = int(sys.argv[1]), int(sys.argv[2])
net = max(a, 0)
print(net + (net * clamp(b, 0, 30)) // 100)
