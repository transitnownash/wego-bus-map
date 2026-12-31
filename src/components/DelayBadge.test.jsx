import React from 'react';
import { render, screen } from '@testing-library/react';
import DelayBadge from './DelayBadge';

test.each([
  [0, 'On time', 'perf-on_time'],
  [-60, '−1 min', 'perf-on_time'],
  [-150, '−2 min', 'perf-early'],
  [300, '+5 min', 'perf-on_time'],
  [360, '+6 min', 'perf-late'],
])('renders %i seconds as %s', (seconds, text, className) => {
  render(<DelayBadge seconds={seconds} />);
  expect(screen.getByText(text)).toHaveClass(className);
});
