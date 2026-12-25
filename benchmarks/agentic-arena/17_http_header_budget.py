import sys
a, b = int(sys.argv[1]), int(sys.argv[2])
cap = 0 if a < 32 else a - 32
lo = b + 32 if 65 <= b <= 90 else b
vc = 1 if (b == 9 or (32 <= b <= 255 and b != 127)) else 0
print(cap * 100 + lo if vc == 1 else 0)
