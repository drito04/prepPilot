import { motionAllowed, useMediaQuery } from '../../hooks/useMediaQuery';

const desktopMotion = `(width > 58rem) and ${motionAllowed}`;

export const heroMotion = `${desktopMotion} and (min-height: 41rem)`;

export function useLandingMedia(query = desktopMotion) {
  return useMediaQuery(query);
}
