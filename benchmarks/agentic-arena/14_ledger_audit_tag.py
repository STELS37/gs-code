import sys
def mix(h, v): return (h * 131 + abs(v) + 17) % 2147483647
a, b = int(sys.argv[1]), int(sys.argv[2])
ck = mix(mix(7, a), b)
print(ck & 65535)
