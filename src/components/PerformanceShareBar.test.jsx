import React from 'react';
import { render, screen } from '@testing-library/react';
import PerformanceShareBar from './PerformanceShareBar';

test('renders a segment per non-zero status, weighted by value', () => {
  render(<PerformanceShareBar values={{ early: 0, on_time: 3, late: 1 }} label="0 early · 3 on time · 1 late" />);
  const bar = screen.getByRole('img', { name: '0 early · 3 on time · 1 late' });
  const segments = bar.querySelectorAll('span');
  expect(segments).toHaveLength(2);
  expect(segments[0]).toHaveClass('perf-on_time');
  expect(segments[0]).toHaveStyle({ flexGrow: '3' });
  expect(segments[1]).toHaveClass('perf-late');
});
