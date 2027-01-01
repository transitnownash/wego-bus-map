import { useEffect, useState } from 'react';

const QUERY = '(prefers-color-scheme: dark)';

function getScheme() {
  return window.matchMedia?.(QUERY).matches ? 'dark' : 'light';
}

export default function useColorScheme() {
  const [scheme, setScheme] = useState(getScheme);
  useEffect(() => {
    if (!window.matchMedia) {
      return undefined;
    }
    const media = window.matchMedia(QUERY);
    const onChange = () => setScheme(getScheme());
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return scheme;
}
