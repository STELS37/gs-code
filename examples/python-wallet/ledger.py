def debit(balance, amount):
    if amount < 0 or amount > balance:
        raise ValueError("invalid debit")
    return balance - amount
