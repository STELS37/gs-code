// Describe business relationships; the compiler selects indexes and delta
// propagation. Money is represented by exact integer minor units.
relation orders(id:int, customer:text, revenue:int, completed:bool) key(id);
relation expenses(id:int, order_id:int, amount:int) key(id);

group expense_total from expenses by order_id:int = row.order_id
  aggregate cost = sum(row.amount);

join completed_costs from orders, expense_total on (left.id, right.order_id)
  where left.completed
  select customer:text = left.customer, revenue:int = left.revenue,
    cost:int = right.cost, profit:int = left.revenue - right.cost;

group customer_profit from completed_costs by customer:text = row.customer
  aggregate revenue = sum(row.revenue), cost = sum(row.cost),
    profit = sum(row.profit), orders = count();

group pending_orders from orders where !row.completed
  aggregate orders = count(), revenue = sum(row.revenue);
