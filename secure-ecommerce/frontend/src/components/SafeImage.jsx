import { FALLBACK_IMAGE } from '../utils/format.js';

// <img> that swaps to a placeholder if the URL is broken.
export default function SafeImage({ src, alt, ...rest }) {
  return <img src={src} alt={alt} loading="lazy" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = FALLBACK_IMAGE; }} {...rest} />;
}
