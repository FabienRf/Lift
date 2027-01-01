import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { Screen, useScrollEdge } from '@/components/ui';
import { PlateCalculatorView } from '@/features/plates/plate-calculator-view';
import { spacing } from '@/theme';

export default function PlateCalculatorScreen() {
  const scrollEdge = useScrollEdge();

  // Seeds the field, rather than controlling it: callers that already know the
  // weight pass it through so the number does not have to be retyped.
  const { targetKg } = useLocalSearchParams<{ targetKg?: string }>();
  const seeded = Number(targetKg);
  const hasSeed = Number.isFinite(seeded) && seeded > 0;

  return (
    <Screen width="form" scrolled={scrollEdge.progress}>
      <Stack.Screen options={{ title: 'Plate calculator' }} />

      <ScrollView
        {...scrollEdge.list}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <PlateCalculatorView
          initialTargetKg={hasSeed ? seeded : undefined}
          autoFocusTarget={!hasSeed}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: spacing.huge },
});
