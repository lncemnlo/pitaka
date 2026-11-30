import { router, type Href } from 'expo-router';

/**
 * Go back, or to `fallback` when there is nothing to go back to
 * (e.g. the screen was opened directly from a link or a page reload).
 */
export function goBackOr(fallback: Href): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}
