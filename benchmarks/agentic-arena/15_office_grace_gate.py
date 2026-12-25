import sys
payload, elapsed = int(sys.argv[1]), int(sys.argv[2])
st = 413 if payload > 4096 else 200
print(st if elapsed <= 15 else 504)
