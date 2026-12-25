import sys
a, b = int(sys.argv[1]), int(sys.argv[2])
if 48 <= b <= 57:
    hv = b - 48
elif 65 <= b <= 70:
    hv = b - 55
elif 97 <= b <= 102:
    hv = b - 87
else:
    hv = -1
w = 16 + max(0, a) * 10
print(w * 16 + hv if hv >= 0 else -1)
