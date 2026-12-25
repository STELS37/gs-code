import sys
a, b = int(sys.argv[1]), int(sys.argv[2])
free = max(0, 128 - max(0, a))
admit = min(free, max(0, b))
print(admit * 12 + (1536 - free * 12))
