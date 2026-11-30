import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { IconPicker } from '@/components/choice-grid';
import { TextField } from '@/components/text-field';
import { RuleError, ValidationError } from '@/lib/errors';
import { spacing } from '@/theme/tokens';

import { CATEGORY_ICONS, type CategoryIcon } from './category-options';

type Props = {
  initialName?: string;
  initialIcon?: CategoryIcon;
  submitLabel: string;
  onSubmit: (input: { name: string; icon: CategoryIcon }) => void;
};

export function CategoryForm({
  initialName = '',
  initialIcon = 'ellipsis-horizontal-circle-outline',
  submitLabel,
  onSubmit,
}: Props) {
  const [name, setName] = useState(initialName);
  const [icon, setIcon] = useState<CategoryIcon>(initialIcon);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  function submit() {
    setErrors({});
    setFormError('');
    try {
      onSubmit({ name, icon });
    } catch (e) {
      if (e instanceof ValidationError) {
        setErrors(e.fieldErrors);
      } else if (e instanceof RuleError) {
        setFormError(e.message);
      } else {
        throw e;
      }
    }
  }

  return (
    <View style={styles.form}>
      <TextField
        label="Name"
        value={name}
        onChangeText={(text) => {
          setName(text);
          setErrors({});
        }}
        placeholder="Pets"
        maxLength={30}
        error={errors.name}
      />
      <IconPicker
        label="Icon"
        choices={CATEGORY_ICONS.map((i) => ({
          value: i,
          icon: i,
          label: i.replace(/-outline$/, '').replace(/-/g, ' '),
        }))}
        value={icon}
        onChange={setIcon}
      />
      {formError ? <AppText tone="danger">{formError}</AppText> : null}
      <Button label={submitLabel} variant="primary" onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
});
