# Principles

## speed-over-safety

Only the owner uses this. A change goes live after the checks that take minutes, and what breaks is rolled back or fixed next. Nothing is kept for compatibility.

- Boundary: A release replaces the running one only after it has passed `checks/`, and the owner flashes firmware themselves.
