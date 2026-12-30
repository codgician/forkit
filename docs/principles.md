# Principles

## purpose-not-process

This repository is there to make an agent understand what the owner maintains and why, not to lay down how it works. Whatever fixes the agent's steps keeps a better model from doing better.

- Boundary: What goes live has to pass `checks/`, and the agent does not get the credentials to publish it.

## speed-over-safety

Only the owner uses this. A change goes live after the checks that take minutes, and what breaks is rolled back or fixed next. Nothing is kept for compatibility.

- Boundary: A release replaces the running one only after it has passed `checks/`, and the owner flashes firmware themselves.
