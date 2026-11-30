import { router, Stack, useLocalSearchParams } from 'expo-router';

import { Screen } from '@/components/screen';
import { getDb } from '@/db/client';
import type { CategoryKind } from '@/db/schema';
import { CategoryForm } from '@/features/categories/category-form';
import { createCategory } from '@/features/categories/category-repo';

export default function NewCategoryScreen() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind: CategoryKind = params.kind === 'income' ? 'income' : 'expense';

  return (
    <Screen>
      <Stack.Screen
        options={{ title: kind === 'income' ? 'New income category' : 'New expense category' }}
      />
      <CategoryForm
        submitLabel="Add category"
        onSubmit={({ name, icon }) => {
          createCategory(getDb(), { name, icon, kind });
          router.back();
        }}
      />
    </Screen>
  );
}
