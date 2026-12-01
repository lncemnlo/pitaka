import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { getDb } from '@/db/client';
import { useDbQuery } from '@/db/use-db-query';
import {
  getBudget,
  removeBudget,
  setBudget,
  spentByCategory,
} from '@/features/budgets/budget-repo';
import { getCategory } from '@/features/categories/category-repo';
import { monthLabel, monthOf, monthRange } from '@/lib/dates';
import { ValidationError } from '@/lib/errors';
import { centavosToInput, formatPeso, parsePesoInput } from '@/lib/money';
import { goBackOr } from '@/lib/navigation';
import { spacing } from '@/theme/tokens';

export default function BudgetScreen() {
  const { categoryId } = useLocalSearchParams<{ categoryId: string }>();
  const category = useDbQuery((d) => getCategory(d, categoryId), ['categories'], categoryId);
  const [existing] = useState(() => getBudget(getDb(), categoryId));
  const [thisMonth] = useState(() => monthOf(Date.now()));
  const spent = useDbQuery(
    (d) => {
      const { from, to } = monthRange(thisMonth);
      return spentByCategory(d, from, to).get(categoryId) ?? 0;
    },
    ['transactions'],
    categoryId,
  );
  const [amount, setAmount] = useState(existing ? centavosToInput(existing.amountCentavos) : '');
  const [error, setError] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);

  if (!category || category.kind !== 'expense') {
    return (
      <Screen>
        <EmptyState
          icon="alert-circle-outline"
          title="Category not found"
          body="Budgets can be set for expense categories."
        />
      </Screen>
    );
  }

  function save() {
    setError('');
    const centavos = parsePesoInput(amount);
    if (centavos === null) {
      setError(amount.trim() ? 'Enter an amount like 5000 or 5,000.50' : 'Enter a budget amount');
      return;
    }
    try {
      setBudget(getDb(), { categoryId, amountCentavos: centavos });
      goBackOr('/budgets');
    } catch (e) {
      if (e instanceof ValidationError) {
        setError(e.message);
      } else {
        throw e;
      }
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: existing ? 'Edit budget' : 'New budget' }} />
      <AppText variant="title">{category.name}</AppText>
      <AppText tone="textSecondary" numeric>
        Spent in {monthLabel(thisMonth)}: {formatPeso(spent)}
      </AppText>
      <TextField
        label="Monthly budget"
        prefix="₱"
        value={amount}
        onChangeText={(text) => {
          setAmount(text);
          setError('');
        }}
        placeholder="5,000"
        keyboardType="decimal-pad"
        maxLength={16}
        error={error}
        hint="Applies to every month until you change it. You’ll be told at 80% and 100%."
      />
      <Button label={existing ? 'Save budget' : 'Set budget'} variant="primary" onPress={save} />
      {existing ? (
        <View style={styles.remove}>
          <Button
            label="Remove budget"
            variant="destructive"
            icon="trash-outline"
            onPress={() => setConfirmRemove(true)}
          />
        </View>
      ) : null}
      <ConfirmDialog
        visible={confirmRemove}
        title="Remove this budget?"
        body={`${category.name} will no longer have a monthly limit. Your transactions stay.`}
        confirmLabel="Remove"
        destructive
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          setConfirmRemove(false);
          removeBudget(getDb(), categoryId);
          goBackOr('/budgets');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  remove: { marginTop: spacing.lg },
});
