import { Platform } from 'react-native';

/**
 * Style for a diagonal two-stop gradient background using React Native's built-in support:
 * `experimental_backgroundImage` on Android/iOS (RN 0.88) and CSS `backgroundImage` on web.
 * Pair it with a solid `backgroundColor` as the fallback.
 */
export function linearGradientStyle(from: string, to: string): object {
  const image = `linear-gradient(135deg, ${from}, ${to})`;
  return Platform.OS === 'web'
    ? { backgroundImage: image }
    : { experimental_backgroundImage: image };
}
