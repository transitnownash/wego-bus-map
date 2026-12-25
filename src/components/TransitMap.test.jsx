import React, { createRef } from 'react';
import { createRoot } from 'react-dom/client';
import { act } from '@testing-library/react';
import TransitMap from './TransitMap';

test('renders TransitMap', async () => {
  const div = document.createElement('div');
  const root = createRoot(div);
  const map = createRef(null);
  await act(async () => {
    root.render(<TransitMap map={map} />);
  });
  act(() => root.unmount());
});
