import sys
dur, flags = int(sys.argv[1]), int(sys.argv[2])
cap = 300 if ((flags >> 0) & 1) == 1 else 60
clamped = 0 if dur < 0 else (cap if dur > cap else dur)
print(clamped if (flags & 5) == 5 else 0)
