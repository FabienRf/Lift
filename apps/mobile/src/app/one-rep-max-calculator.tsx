import {
  ONE_REP_MAX_FORMULA_LABELS,
  estimateOneRepMax,
  formatWeight,
  fromDisplayWeight,
} from '@lift/shared';
import { Stack } from 'expo-router';
import { Fragment, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Card, Divider, Screen, Text, TextField, useScrollEdge } from '@/components/ui';
import { useSettings } from '@/store/settings';
import { fontSize, lineHeight, spacing } from '@/theme';

/**
 * Rep-max percentages from Strength Level's one-rep max calculator.
 * Only the requested rep targets (1, 2, 4, 6, 8, 10, 12) are listed.
 */
const RM_TABLE = [
  { reps: 1, pct: 100 },
  { reps: 2, pct: 97 },
  { reps: 4, pct: 92 },
  { reps: 6, pct: 86 },
  { reps: 8, pct: 81 },
  { reps: 10, pct: 75 },
  { reps: 12, pct: 71 },
] as const;

export default function OneRepMaxCalculatorScreen() {
  const scrollEdge = useScrollEdge();

  const weightUnit = useSettings((state) => state.weightUnit);
  const formula = useSettings((state) => state.oneRepMaxFormula);

  const [weightText, setWeightText] = useState('100');
  const [repsText, setRepsText] = useState('5');

  const oneRepMaxKg = useMemo(() => {
    const weight = Number(weightText.replace(',', '.'));
    const reps = Math.floor(Number(repsText));
    if (!Number.isFinite(weight) || weight <= 0) return null;
    if (!Number.isFinite(reps) || reps < 1) return null;
    return estimateOneRepMax(fromDisplayWeight(weight, weightUnit), reps, formula);
  }, [weightText, repsText, weightUnit, formula]);

  return (
    <Screen width="form" scrolled={scrollEdge.progress}>
      <Stack.Screen options={{ title: '1RM calculator' }} />

      <ScrollView
        {...scrollEdge.list}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.inputs}>
          <View style={styles.inputCol}>
            <TextField
              label={`Weight (${weightUnit})`}
              accessibilityLabel={`Weight in ${weightUnit}`}
              value={weightText}
              onChangeText={setWeightText}
              keyboardType="decimal-pad"
              selectTextOnFocus
              autoFocus
            />
          </View>
          <View style={styles.inputCol}>
            <TextField
              label="Repetitions"
              accessibilityLabel="Repetitions"
              value={repsText}
              onChangeText={setRepsText}
              keyboardType="number-pad"
              selectTextOnFocus
            />
          </View>
        </View>

        {oneRepMaxKg !== null && (
          <>
            <Card style={styles.summaryCard}>
              <Text variant="overline" color="textSecondary">
                Estimated 1RM
              </Text>
              <Text variant="numericLarge" style={styles.oneRmFigure}>
                {formatWeight(oneRepMaxKg, weightUnit, { decimals: 1 })}
              </Text>
              <Text variant="caption" color="textTertiary">
                {ONE_REP_MAX_FORMULA_LABELS[formula]} formula
              </Text>
            </Card>

            <View style={styles.tableSection}>
              <View style={styles.tableHeader}>
                <Text variant="overline" color="textSecondary" style={styles.colLeft}>
                  % 1RM
                </Text>
                <Text variant="overline" color="textSecondary" style={styles.colCenter}>
                  Weight
                </Text>
                <Text variant="overline" color="textSecondary" style={styles.colRight}>
                  Reps
                </Text>
              </View>
              <Divider />
              {RM_TABLE.map((row, index) => (
                <Fragment key={row.reps}>
                  {index > 0 && <Divider />}
                  <View style={styles.tableRow}>
                    <Text variant="numeric" color="textSecondary" style={styles.colLeft}>
                      {`${row.pct}%`}
                    </Text>
                    <Text variant="numeric" style={styles.colCenter}>
                      {formatWeight(oneRepMaxKg * (row.pct / 100), weightUnit, { decimals: 1 })}
                    </Text>
                    <Text variant="numeric" color="textSecondary" style={styles.colRight}>
                      {`${row.reps} RM`}
                    </Text>
                  </View>
                </Fragment>
              ))}
              <Divider />
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: spacing.huge, gap: spacing.xl },
  inputs: { flexDirection: 'row', gap: spacing.md },
  inputCol: { flex: 1 },
  summaryCard: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.lg },
  oneRmFigure: { fontSize: fontSize.xxxl, lineHeight: lineHeight.xxxl },
  tableSection: { gap: spacing.xs },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  colLeft: { flex: 1 },
  colCenter: { flex: 1, textAlign: 'center' },
  colRight: { flex: 1, textAlign: 'right' },
});
