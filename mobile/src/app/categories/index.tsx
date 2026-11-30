import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
import type { CategoryKind } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { listCategories } from '@/features/categories/category-repo';
import { spacing } from '@/theme/tokens';

export default function CategoriesScreen() {
  const [kind, setKind] = useState<CategoryKind>('expense');
  const all = useDbQuery(
    (d) => listCategories(d, kind, { includeArchived: true }),
    ['categories'],
    kind,
  );
  const active = all.filter((c) => !c.archived);
  const hidden = all.filter((c) => c.archived);

  return (
    <Screen>
      <SegmentedControl
        accessibilityLabel="Category type"
        options={[
          { value: 'expense', label: 'Expenses' },
          { value: 'income', label: 'Income' },
        ]}
        value={kind}
        onChange={setKind}
      />
      <View style={styles.list}>
        {active.map((c) => (
          <ListRow
            key={c.id}
            title={c.name}
            icon={c.icon as never}
            onPress={() => router.push({ pathname: '/categories/[id]', params: { id: c.id } })}
          />
        ))}
      </View>
      <Button
        label={`Add ${kind} category`}
        icon="add"
        onPress={() => router.push({ pathname: '/categories/new', params: { kind } })}
      />
      {hidden.length > 0 ? (
        <View style={styles.list}>
          <AppText variant="caption" tone="textSecondary" style={styles.section}>
            Hidden · not offered when you log a transaction
          </AppText>
          {hidden.map((c) => (
            <ListRow
              key={c.id}
              title={c.name}
              icon={c.icon as never}
              muted
              onPress={() => router.push({ pathname: '/categories/[id]', params: { id: c.id } })}
            />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  section: { marginTop: spacing.md },
});
