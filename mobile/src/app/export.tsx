import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipRow } from '@/components/choice-grid';
import { MonthSwitcher } from '@/components/month-switcher';
import { Screen } from '@/components/screen';
import { useToast } from '@/components/toast';
import { getDb } from '@/db/client';
import { useDbQuery } from '@/db/use-db-query';
import { describeRange, exportFileName } from '@/features/export/export-name';
import { EXPORT_PRESETS, exportRange, type ExportPreset } from '@/features/export/export-range';
import { shareCsv } from '@/features/export/share-csv';
import { exportCsv, exportRows } from '@/features/transactions/export-rows';
import { monthOf, startOfDay, type MonthRef } from '@/lib/dates';
import { spacing } from '@/theme/tokens';

export default function ExportScreen() {
  const toast = useToast();
  const [now] = useState(() => Date.now());
  const [preset, setPreset] = useState<ExportPreset>('this-month');
  const [month, setMonth] = useState<MonthRef>(() => monthOf(now));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { from, to } = exportRange(preset, now, month);
  const rows = useDbQuery(
    (db) => {
      try {
        return exportRows(db, from, to);
      } catch {
        return [];
      }
    },
    ['transactions'],
    `${from}-${to}`,
  );
  const count = rows.length;

  // "All time" starts at 0 (1970); show and name it from the first transaction instead.
  const allTime = preset === 'all-time';
  const shownFrom = allTime && count > 0 ? startOfDay(rows[0].date) : from;
  const words = allTime && count === 0 ? 'All time' : describeRange(shownFrom, to, allTime);

  const onExport = async () => {
    if (count === 0 || busy) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const csv = exportCsv(getDb(), from, to);
      await shareCsv(exportFileName(shownFrom, to), csv);
      toast({ message: `Exported ${count} ${count === 1 ? 'transaction' : 'transactions'}` });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong while exporting');
    } finally {
      setBusy(false);
    }
  };

  const disabled = count === 0 || busy;

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Export' }} />
      <ChipRow
        label="Date range"
        choices={EXPORT_PRESETS}
        value={preset}
        onChange={(value) => {
          setPreset(value);
          setError(null);
        }}
      />
      {preset === 'pick-month' ? (
        <MonthSwitcher month={month} onChange={setMonth} latest={monthOf(now)} />
      ) : null}

      <View style={styles.summary} accessibilityLiveRegion="polite">
        <AppText variant="bodyStrong">{words}</AppText>
        <AppText tone="textSecondary">
          {count === 0
            ? 'No transactions in this range'
            : `${count} ${count === 1 ? 'transaction' : 'transactions'}`}
        </AppText>
      </View>

      {error ? (
        <AppText tone="danger" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}

      {/* Button has no disabled state, so dim it and block touches here. */}
      <View
        pointerEvents={disabled ? 'none' : 'auto'}
        accessibilityState={{ disabled }}
        style={disabled ? styles.disabled : null}
      >
        <Button label="Export CSV" icon="share-outline" variant="primary" onPress={onExport} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { gap: spacing.xs },
  disabled: { opacity: 0.4 },
});
