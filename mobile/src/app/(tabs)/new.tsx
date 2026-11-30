import { Redirect } from 'expo-router';

/**
 * The centre tab is a button that opens the Quick add modal (see (tabs)/_layout.tsx).
 * This route exists only so the tab bar has a slot for it; if reached directly, go to Add.
 */
export default function NewTab() {
  return <Redirect href="/add" />;
}
