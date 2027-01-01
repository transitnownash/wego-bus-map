import { vi } from 'vitest';
import '@testing-library/jest-dom';

Object.defineProperty(window, 'scrollTo', {
	value: () => {},
	writable: true,
});

// WebGL isn't available in jsdom, so stand in for the map with plain elements
vi.mock('react-map-gl/maplibre', async () => {
  const { createElement, forwardRef, useEffect, useImperativeHandle } = await import('react');
  const fakeMap = { on: () => {}, once: () => {}, setMissingStyleImageResolver: () => {}, touchZoomRotate: { disableRotation: () => {} } };
  const MapGL = forwardRef(function MockMap({ children, onLoad }, ref) {
    useImperativeHandle(ref, () => ({ flyTo: () => {}, getMap: () => fakeMap }));
    useEffect(() => {
      onLoad?.({ target: fakeMap });
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return createElement('div', { 'data-testid': 'map' }, children);
  });
  const Source = ({ id, data, children }) => createElement('div', { 'data-testid': `source-${id}`, 'data-count': data?.features?.length }, children);
  const Layer = ({ id }) => createElement('div', { 'data-testid': `layer-${id}` });
  const Popup = ({ children, className }) => createElement('div', { className }, children);
  return {
    default: MapGL, Map: MapGL, Source, Layer, Popup,
  };
});

vi.mock('./lib/mapImages', () => ({
  loadMapImages: () => Promise.resolve(new Map()),
  addMapImage: () => {},
}));
