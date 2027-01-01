import busImage from '../resources/bus.svg';
import busOfflineImage from '../resources/bus-offline.svg';
import busShadowImage from '../resources/bus-shadow.svg';
import trainImage from '../resources/train.svg';
import trainOfflineImage from '../resources/train-offline.svg';
import trainShadowImage from '../resources/train-shadow.svg';
import stopImage from '../resources/stop.svg';
import stopTimepointImage from '../resources/stop-timepoint.svg';
import stationRailImage from '../resources/station-rail.svg';
import stationHubImage from '../resources/station-hub.svg';
import parkRideImage from '../resources/park-ride.svg';
import bCycleImage from '../resources/bcycle.svg';
import retailFullServiceImage from '../resources/retail-full-service.svg';
import retailReloadOnlyImage from '../resources/retail-reload-only.svg';
import userLocationImage from '../resources/user-location.svg';

const PIXEL_RATIO = 2;

// Sizes are the on-screen CSS pixel sizes at icon-size 1
const IMAGES = [
  { id: 'bus', url: busImage, width: 32, height: 32 },
  { id: 'bus-offline', url: busOfflineImage, width: 32, height: 32 },
  { id: 'train', url: trainImage, width: 32, height: 32 },
  { id: 'train-offline', url: trainOfflineImage, width: 32, height: 32 },
  // Shadows are letterboxed into 32x50 so they rotate around a point near the top
  { id: 'bus-shadow', url: busShadowImage, width: 32, height: 50, darkVariant: true },
  { id: 'train-shadow', url: trainShadowImage, width: 32, height: 50, darkVariant: true },
  { id: 'stop', url: stopImage, width: 18, height: 18, staleVariant: true },
  { id: 'stop-timepoint', url: stopTimepointImage, width: 18, height: 18, staleVariant: true },
  { id: 'station-rail', url: stationRailImage, width: 22, height: 22, staleVariant: true },
  { id: 'station-hub', url: stationHubImage, width: 22, height: 22, staleVariant: true },
  { id: 'park-ride', url: parkRideImage, width: 18, height: 18, staleVariant: true },
  { id: 'bcycle', url: bCycleImage, width: 24, height: 24 },
  { id: 'retail-full-service', url: retailFullServiceImage, width: 20, height: 20 },
  { id: 'retail-reload-only', url: retailReloadOnlyImage, width: 20, height: 20 },
  { id: 'user-location', url: userLocationImage, width: 32, height: 32, darkVariant: true },
];

async function rasterize({ url, width, height }) {
  const text = await (await fetch(url)).text();
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  doc.documentElement.setAttribute('width', width * PIXEL_RATIO);
  doc.documentElement.setAttribute('height', height * PIXEL_RATIO);
  const blob = new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' });
  const blobUrl = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = blobUrl;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width * PIXEL_RATIO;
    canvas.height = height * PIXEL_RATIO;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

function mapPixels(imageData, fn) {
  const data = new Uint8ClampedArray(imageData.data);
  for (let i = 0; i < data.length; i += 4) {
    fn(data, i);
  }
  return new ImageData(data, imageData.width, imageData.height);
}

const invert = (imageData) => mapPixels(imageData, (d, i) => {
  d[i] = 255 - d[i];
  d[i + 1] = 255 - d[i + 1];
  d[i + 2] = 255 - d[i + 2];
});

const desaturate = (imageData) => mapPixels(imageData, (d, i) => {
  const y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
  d[i] = y;
  d[i + 1] = y;
  d[i + 2] = y;
});

let cache = null;

export function loadMapImages() {
  if (!cache) {
    cache = Promise.all(IMAGES.map(async (image) => {
      const data = await rasterize(image);
      const entries = [[image.id, data]];
      if (image.darkVariant) {
        entries.push([`${image.id}-dark`, invert(data)]);
      }
      if (image.staleVariant) {
        entries.push([`${image.id}-stale`, desaturate(data)]);
      }
      return entries;
    })).then((entries) => new Map(entries.flat()));
  }
  return cache;
}

export function addMapImage(map, images, id) {
  if (images.has(id) && !map.hasImage(id)) {
    map.addImage(id, images.get(id), { pixelRatio: PIXEL_RATIO });
  }
}
