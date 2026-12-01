from solver import *
# L1-ish: one red brick in line with a red door on the east side
p = Puzzle(3, 3, [('R', '1x1', 0, 1)], [('E', 1, 1, 'R')])
m = metrics(p); print(m['min_moves'], m['states'], m['dead_end_states'], m['solution'])
# blocker example
p = Puzzle(3, 3, [('R', '1x1', 0, 1), ('B', '1x1', 1, 1)], [('E', 1, 1, 'R'), ('N', 2, 1, 'B')])
m = metrics(p); print(m)
# wide brick out N needs a 2-wide door
p = Puzzle(3, 3, [('Y', '2x1', 0, 2)], [('N', 0, 2, 'Y')]); print(metrics(p)['min_moves'])
p = Puzzle(3, 3, [('Y', '2x1', 0, 2)], [('N', 0, 1, 'Y')]); print(metrics(p))
