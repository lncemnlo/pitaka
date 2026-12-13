import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { getDb } from '@/db/client';
import { useDbQuery } from '@/db/use-db-query';
import { CategoryForm } from '@/features/categories/category-form';
import type { CategoryIcon } from '@/features/categories/category-options';
import {
  getCategory,
  setCategoryArchived,
  updateCategory,
} from '@/features/categories/category-repo';
import { RuleError } from '@/lib/errors';
import { spacing } from '@/theme/tokens';
import { goBackOr } from '@/lib/navigation';

export default function EditCategoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const category = useDbQuery((d) => getCategory(d, id), ['categories'], id);
  const [actionError, setActionError] = useState('');

  if (!category) {
    return (
      <Screen>
        <EmptyState
          icon="alert-circle-outline"
          title="Category not found"
          body="It may have been removed."
        />
      </Screen>
    );
  }

  function toggleHidden() {
    setActionError('');
    try {
      setCategoryArchived(getDb(), category!.id, !category!.archived);
    } catch (e) {
      if (e instanceof RuleError) {
        setActionError(e.message);
      } else {
        throw e;
      }
    }
  }

  return (
    <Screen>
      <AppText tone="textSecondary">
        {category.kind === 'expense' ? 'Expense category' : 'Income category'}
        {category.isDefault ? ' · built in' : ''}
      </AppText>
      <CategoryForm
        key={category.id}
        initialName={category.name}
        initialIcon={category.icon as CategoryIcon}
        submitLabel="Save changes"
        onSubmit={(input) => {
          updateCategory(getDb(), category.id, input);
          goBackOr('/categories');
        }}
      />
      <View style={styles.actions}>
        {actionError ? <AppText tone="danger">{actionError}</AppText> : null}
        <Button
          label={category.archived ? 'Show category' : 'Hide category'}
          icon={category.archived ? 'eye-outline' : 'eye-off-outline'}
          onPress={toggleHidden}
        />
        <AppText variant="caption" tone="textSecondary">
          Hidden categories keep their history but aren’t offered when you log something new.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm, marginTop: spacing.lg },
});
