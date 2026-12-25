import sys
a, b = int(sys.argv[1]), int(sys.argv[2])
ok = (0 <= a <= 255) and (1 <= b <= 65535)
print(a * 65536 + b if ok else 0)
