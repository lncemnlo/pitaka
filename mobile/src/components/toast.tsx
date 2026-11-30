import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, radius, spacing } from '@/theme/tokens';

type ToastOptions = { message: string; actionLabel?: string; onAction?: () => void };
type ToastState = ToastOptions & { id: number };

const ToastContext = createContext<((options: ToastOptions) => void) | null>(null);

/** How long a toast stays up, e.g. "Deleted · Undo" (DESIGN.md §6). */
const DURATION_MS = 5000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const [toast, setToast] = useState<ToastState | null>(null);

  const show = useCallback((options: ToastOptions) => {
    setToast({ ...options, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = setTimeout(() => setToast(null), DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <View pointerEvents="box-none" style={styles.layer}>
          <View
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
            style={[
              styles.toast,
              { backgroundColor: colors.surfaceRaised, borderColor: colors.border },
            ]}
          >
            <AppText style={styles.message}>{toast.message}</AppText>
            {toast.actionLabel && toast.onAction ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={toast.actionLabel}
                onPress={() => {
                  toast.onAction?.();
                  setToast(null);
                }}
                style={styles.action}
              >
                <AppText variant="bodyStrong" tone="accent">
                  {toast.actionLabel}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): (options: ToastOptions) => void {
  const show = useContext(ToastContext);
  if (!show) {
    throw new Error('useToast must be used inside <ToastProvider>');
  }
  return show;
}

const styles = StyleSheet.create({
  // Sits above the 68 dp tab bar.
  layer: { position: 'absolute', left: 0, right: 0, bottom: 84, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    minHeight: minTouchTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    maxWidth: 480,
    alignSelf: 'stretch',
  },
  message: { flex: 1 },
  action: { minHeight: minTouchTarget, paddingHorizontal: spacing.md, justifyContent: 'center' },
});
