import { Ionicons } from '@expo/vector-icons';
import {
  calculatePlates,
  ENABLED_PLATE_COUNT,
  formatWeight,
  fromDisplayWeight,
  removeBarOption,
  removePlate,
  resolveBarOptions,
  resolvePlateInventory,
  togglePlate,
  upsertBarOption,
  upsertPlate,
  type BarOption,
  type PlateSpec,
  type WeightUnit,
} from '@lift/shared';
import { Fragment, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button, Divider, PressableScale, Text, TextField } from '@/components/ui';
import { haptics } from '@/features/feedback/haptics';
import { useSettings } from '@/store/settings';
import { fontSize, HIT_SLOP, PRESS_SCALE_SMALL, radius, spacing, useColors } from '@/theme';

const MATCH_EPSILON = 0.01;

type ViewMode = 'calc' | 'manage' | 'edit-bar' | 'edit-plate';

export interface PlateCalculatorViewProps {
  /**
   * Initial target weight in kg.
   * - `undefined`: defaults the input to `100`
   * - positive number: pre-fills the input with that weight
   * - `null` or `<= 0`: starts with an empty input
   */
  initialTargetKg?: number | null;
  /** Display/calculation unit. Defaults to the app-wide weight unit setting. */
  unit?: WeightUnit;
  /** Autofocus the target weight input when mounted. */
  autoFocusTarget?: boolean;
}

function formatInitialTarget(initialTargetKg: number | null | undefined, unit: WeightUnit): string {
  if (initialTargetKg === undefined) return '100';
  if (initialTargetKg !== null && Number.isFinite(initialTargetKg) && initialTargetKg > 0) {
    return formatWeight(initialTargetKg, unit, { withUnit: false });
  }
  return '';
}

function formatCompactWeight(weightKg: number, unit: WeightUnit): string {
  return `${formatWeight(weightKg, unit, { withUnit: false })}${unit}`;
}

export function PlateCalculatorView({
  initialTargetKg,
  unit,
  autoFocusTarget = false,
}: PlateCalculatorViewProps) {
  const colors = useColors();
  const appWeightUnit = useSettings((state) => state.weightUnit);
  const barKg = useSettings((state) => state.barWeightKg);
  const selectedBarId = useSettings((state) => state.selectedBarId);
  const customPlates = useSettings((state) => state.customPlates);
  const customBarOptions = useSettings((state) => state.customBarOptions);
  const updateSetting = useSettings((state) => state.update);

  const activeUnit = unit ?? appWeightUnit;

  const [seed, setSeed] = useState({ initialTargetKg, activeUnit });
  const [targetText, setTargetText] = useState(() =>
    formatInitialTarget(initialTargetKg, activeUnit),
  );
  if (seed.initialTargetKg !== initialTargetKg || seed.activeUnit !== activeUnit) {
    setSeed({ initialTargetKg, activeUnit });
    setTargetText(formatInitialTarget(initialTargetKg, activeUnit));
  }

  const [mode, setMode] = useState<ViewMode>('calc');
  const [editingBar, setEditingBar] = useState<BarOption | null>(null);
  const [editingPlate, setEditingPlate] = useState<PlateSpec | null>(null);
  const [barNameDraft, setBarNameDraft] = useState('');
  const [weightDraft, setWeightDraft] = useState('');

  const inventory = useMemo(
    () => resolvePlateInventory(activeUnit, customPlates),
    [activeUnit, customPlates],
  );
  const barOptions = useMemo(
    () => resolveBarOptions(activeUnit, customBarOptions),
    [activeUnit, customBarOptions],
  );

  const activeBar = useMemo(() => {
    if (selectedBarId) {
      const byId = barOptions.find((bar) => bar.id === selectedBarId);
      if (byId) return byId;
    }
    return barOptions.find((bar) => Math.abs(bar.weightKg - barKg) < MATCH_EPSILON) ?? null;
  }, [barOptions, selectedBarId, barKg]);

  const effectiveBarKg = activeBar ? activeBar.weightKg : barKg;

  const result = useMemo(() => {
    const entered = Number(targetText.replace(',', '.'));
    if (!Number.isFinite(entered) || entered <= 0) return null;
    const solverInventory = inventory.map((plate) =>
      plate.count >= 2 ? { ...plate, count: Math.max(plate.count, ENABLED_PLATE_COUNT) } : plate,
    );
    return calculatePlates(fromDisplayWeight(entered, activeUnit), effectiveBarKg, solverInventory);
  }, [targetText, effectiveBarKg, activeUnit, inventory]);

  const savePlates = (next: PlateSpec[]) => {
    updateSetting('customPlates', { ...customPlates, [activeUnit]: next });
  };

  const saveBars = (next: BarOption[]) => {
    updateSetting('customBarOptions', { ...customBarOptions, [activeUnit]: next });
  };

  const selectBar = (bar: BarOption) => {
    updateSetting('barWeightKg', bar.weightKg);
    updateSetting('selectedBarId', bar.id);
  };

  const openAddBar = () => {
    haptics.selection();
    setEditingBar(null);
    setBarNameDraft('');
    setWeightDraft('');
    setMode('edit-bar');
  };

  const openEditBar = (bar: BarOption) => {
    haptics.selection();
    setEditingBar(bar);
    setBarNameDraft(bar.name);
    setWeightDraft(formatWeight(bar.weightKg, activeUnit, { withUnit: false }));
    setMode('edit-bar');
  };

  const openAddPlate = () => {
    haptics.selection();
    setEditingPlate(null);
    setWeightDraft('');
    setMode('edit-plate');
  };

  const openEditPlate = (plate: PlateSpec) => {
    haptics.selection();
    setEditingPlate(plate);
    setWeightDraft(formatWeight(plate.weightKg, activeUnit, { withUnit: false }));
    setMode('edit-plate');
  };

  const handleSaveBar = () => {
    const trimmedName = barNameDraft.trim();
    const parsed = Number(weightDraft.replace(',', '.'));
    if (!trimmedName || !Number.isFinite(parsed) || parsed < 0) return;

    const weightKg = fromDisplayWeight(parsed, activeUnit);
    const nextBars = upsertBarOption(barOptions, {
      id: editingBar?.id,
      name: trimmedName,
      weightKg,
    });
    saveBars(nextBars);

    if (!editingBar) {
      const created = nextBars[nextBars.length - 1];
      if (created) selectBar(created);
    } else if (activeBar?.id === editingBar.id) {
      updateSetting('barWeightKg', weightKg);
    }

    haptics.selection();
    setMode('manage');
  };

  const handleDeleteBar = (bar: BarOption) => {
    if (!bar.isCustom) return;
    haptics.selection();
    const nextBars = removeBarOption(barOptions, bar.id);
    saveBars(nextBars);
    if (activeBar?.id === bar.id && nextBars[0]) {
      selectBar(nextBars[0]);
    }
  };

  const handleSavePlate = () => {
    const parsed = Number(weightDraft.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) return;

    const weightKg = fromDisplayWeight(parsed, activeUnit);
    const nextPlates = editingPlate
      ? upsertPlate(inventory, weightKg, editingPlate.count, editingPlate.weightKg, editingPlate.isCustom)
      : upsertPlate(inventory, weightKg, ENABLED_PLATE_COUNT, undefined, true);
    savePlates(nextPlates);

    haptics.selection();
    setMode('manage');
  };

  const handleDeletePlate = (plate: PlateSpec) => {
    if (!plate.isCustom) return;
    haptics.selection();
    savePlates(removePlate(inventory, plate.weightKg));
  };

  if (mode === 'manage') {
    return (
      <View style={styles.root}>
        <SubHeader title="Manage equipment" onBack={() => setMode('calc')} />

        <View style={styles.manageSection}>
          <View style={styles.manageHeader}>
            <Text variant="label" color="textTertiary">
              Bars
            </Text>
            <Pressable
              hitSlop={HIT_SLOP}
              onPress={openAddBar}
              style={styles.addLink}
              accessibilityRole="button"
              accessibilityLabel="Add custom bar"
            >
              <Ionicons name="add" size={16} color={colors.accent} />
              <Text variant="label" color="accent">
                Custom bar
              </Text>
            </Pressable>
          </View>

          <View>
            {barOptions.map((bar) => (
              <View key={bar.id} style={styles.manageRow}>
                <Pressable
                  onPress={() => openEditBar(bar)}
                  style={styles.manageRowLabel}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${bar.name} (${formatCompactWeight(bar.weightKg, activeUnit)})`}
                >
                  <Text variant="bodyMedium">
                    {`${bar.name} (${formatCompactWeight(bar.weightKg, activeUnit)})`}
                  </Text>
                </Pressable>
                {bar.isCustom && (
                  <PressableScale
                    scaleTo={PRESS_SCALE_SMALL}
                    hitSlop={HIT_SLOP}
                    onPress={() => handleDeleteBar(bar)}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${bar.name}`}
                    style={styles.deleteIcon}
                  >
                    <Ionicons name="close" size={20} color={colors.textTertiary} />
                  </PressableScale>
                )}
              </View>
            ))}
          </View>
        </View>

        <Divider />

        <View style={styles.manageSection}>
          <View style={styles.manageHeader}>
            <Text variant="label" color="textTertiary">
              Plates
            </Text>
            <Pressable
              hitSlop={HIT_SLOP}
              onPress={openAddPlate}
              style={styles.addLink}
              accessibilityRole="button"
              accessibilityLabel="Add custom plate"
            >
              <Ionicons name="add" size={16} color={colors.accent} />
              <Text variant="label" color="accent">
                Custom plate
              </Text>
            </Pressable>
          </View>

          <View>
            {inventory.map((plate) => (
              <View key={plate.weightKg} style={styles.manageRow}>
                <Pressable
                  onPress={() => openEditPlate(plate)}
                  style={styles.manageRowLabel}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${formatCompactWeight(plate.weightKg, activeUnit)} plate`}
                >
                  <Text variant="bodyMedium">
                    {formatCompactWeight(plate.weightKg, activeUnit)}
                  </Text>
                </Pressable>
                {plate.isCustom && (
                  <PressableScale
                    scaleTo={PRESS_SCALE_SMALL}
                    hitSlop={HIT_SLOP}
                    onPress={() => handleDeletePlate(plate)}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${formatCompactWeight(plate.weightKg, activeUnit)} plate`}
                    style={styles.deleteIcon}
                  >
                    <Ionicons name="close" size={20} color={colors.textTertiary} />
                  </PressableScale>
                )}
              </View>
            ))}
          </View>
        </View>
      </View>
    );
  }

  if (mode === 'edit-bar') {
    const parsed = Number(weightDraft.replace(',', '.'));
    const valid = barNameDraft.trim().length > 0 && Number.isFinite(parsed) && parsed >= 0;

    return (
      <View style={styles.root}>
        <SubHeader
          title={editingBar ? 'Edit bar' : 'Custom bar'}
          onBack={() => setMode('manage')}
        />
        <TextField
          label="Name"
          value={barNameDraft}
          onChangeText={setBarNameDraft}
          placeholder="e.g. Leg press"
          autoFocus
          maxLength={40}
        />
        <TextField
          label={`Weight (${activeUnit})`}
          value={weightDraft}
          onChangeText={setWeightDraft}
          placeholder="0"
          keyboardType="decimal-pad"
          selectTextOnFocus
        />
        <View style={styles.formActions}>
          <Button
            title="Cancel"
            variant="ghost"
            onPress={() => setMode('manage')}
            style={styles.flex}
          />
          <Button
            title="Save"
            disabled={!valid}
            onPress={handleSaveBar}
            style={styles.flex}
          />
        </View>
      </View>
    );
  }

  if (mode === 'edit-plate') {
    const parsed = Number(weightDraft.replace(',', '.'));
    const valid = Number.isFinite(parsed) && parsed > 0;

    return (
      <View style={styles.root}>
        <SubHeader
          title={editingPlate ? 'Edit plate' : 'Custom plate'}
          onBack={() => setMode('manage')}
        />
        <TextField
          label={`Weight (${activeUnit})`}
          value={weightDraft}
          onChangeText={setWeightDraft}
          placeholder="0"
          keyboardType="decimal-pad"
          selectTextOnFocus
          autoFocus
        />
        <View style={styles.formActions}>
          <Button
            title="Cancel"
            variant="ghost"
            onPress={() => setMode('manage')}
            style={styles.flex}
          />
          <Button
            title="Save"
            disabled={!valid}
            onPress={handleSavePlate}
            style={styles.flex}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <TextField
        label={`Target weight (${activeUnit})`}
        accessibilityLabel={`Target weight in ${activeUnit}`}
        value={targetText}
        onChangeText={setTargetText}
        keyboardType="decimal-pad"
        selectTextOnFocus
        autoFocus={autoFocusTarget}
      />

      <View style={styles.equipmentSection}>
        <View style={styles.equipmentHeader}>
          <Text variant="subheading" style={styles.flex}>
            Available equipment
          </Text>
          <Pressable
            hitSlop={HIT_SLOP}
            onPress={() => {
              haptics.selection();
              setMode('manage');
            }}
            accessibilityRole="button"
            accessibilityLabel="Manage equipment"
          >
            <Text variant="bodyMedium" color="accent">
              Manage
            </Text>
          </Pressable>
        </View>

        <View style={styles.equipmentRow}>
          <Text variant="label" color="textSecondary" style={styles.rowLabel}>
            {`Plates (${activeUnit})`}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalScroll}
            style={styles.flex}
          >
            {inventory.map((plate) => {
              const enabled = plate.count >= 2;
              const label = formatWeight(plate.weightKg, activeUnit, { withUnit: false });
              return (
                <PressableScale
                  key={plate.weightKg}
                  scaleTo={PRESS_SCALE_SMALL}
                  onPress={() => {
                    haptics.selection();
                    savePlates(togglePlate(inventory, plate.weightKg));
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: enabled }}
                  accessibilityLabel={`${label} ${activeUnit} plate, ${enabled ? 'enabled' : 'disabled'}`}
                  style={[
                    styles.plateCircle,
                    { backgroundColor: enabled ? colors.accent : colors.surfaceMuted },
                  ]}
                >
                  <Text
                    variant="label"
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                    style={[
                      styles.plateCircleText,
                      { color: enabled ? colors.textOnAccent : colors.textSecondary },
                    ]}
                  >
                    {label}
                  </Text>
                </PressableScale>
              );
            })}
          </ScrollView>
        </View>

        <Divider />

        <View style={styles.equipmentRow}>
          <Text variant="label" color="textSecondary" style={styles.rowLabel}>
            {`Bar (${activeUnit})`}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalScroll}
            style={styles.flex}
          >
            {barOptions.map((bar) => {
              const selected = activeBar?.id === bar.id;
              const label = `${bar.name} (${formatCompactWeight(bar.weightKg, activeUnit)})`;
              return (
                <PressableScale
                  key={bar.id}
                  scaleTo={PRESS_SCALE_SMALL}
                  onPress={() => {
                    haptics.selection();
                    selectBar(bar);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={label}
                  style={[
                    styles.barPill,
                    { backgroundColor: selected ? colors.accent : colors.surfaceMuted },
                  ]}
                >
                  <Text
                    variant="label"
                    numberOfLines={1}
                    style={{ color: selected ? colors.textOnAccent : colors.text }}
                  >
                    {label}
                  </Text>
                </PressableScale>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {result && (
        <View style={styles.result}>
          <Text variant="overline" color="textSecondary">
            {`Per side · ${activeUnit}`}
          </Text>

          {result.belowBar ? (
            <Text variant="body" color="danger">
              Target is lighter than the bar itself.
            </Text>
          ) : result.plates.length === 0 ? (
            <Text variant="body" color="textSecondary">
              Empty bar: no plates needed.
            </Text>
          ) : (
            <View>
              <Divider />
              {result.plates.map((plate, index) => (
                <Fragment key={plate.weightKg}>
                  {index > 0 && <Divider />}
                  <View
                    style={styles.plateRow}
                    accessible
                    accessibilityLabel={`${plate.perSide} × ${formatWeight(
                      plate.weightKg,
                      activeUnit,
                    )} per side`}
                  >
                    <Text variant="numericLarge" style={styles.plateFigure}>
                      {formatWeight(plate.weightKg, activeUnit, { withUnit: false })}
                    </Text>
                    <Text variant="numeric" color="textSecondary">
                      {`× ${plate.perSide}`}
                    </Text>
                  </View>
                </Fragment>
              ))}
              <Divider />
            </View>
          )}
        </View>
      )}

      {result && (
        <View style={styles.summary}>
          <SummaryRow label="Loaded" value={formatWeight(result.achievedKg, activeUnit)} />
          <SummaryRow label="Bar" value={formatWeight(effectiveBarKg, activeUnit)} />
          {!result.exact && !result.belowBar && (
            <SummaryRow
              label="Short by"
              value={formatWeight(Math.abs(result.remainderKg), activeUnit)}
              danger
            />
          )}
        </View>
      )}
    </View>
  );
}

function SubHeader({ title, onBack }: { title: string; onBack: () => void }) {
  const colors = useColors();

  return (
    <View style={styles.subHeader}>
      <PressableScale
        scaleTo={PRESS_SCALE_SMALL}
        hitSlop={HIT_SLOP}
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={styles.backButton}
      >
        <Ionicons name="arrow-back" size={22} color={colors.text} />
      </PressableScale>
      <Text variant="subheading" align="center" style={styles.flex}>
        {title}
      </Text>
      <View style={styles.backSpacer} />
    </View>
  );
}

function SummaryRow({
  label,
  value,
  danger = false,
}: {
  label: string;
  value: string;
  danger?: boolean;
}) {
  return (
    <View style={styles.summaryRow}>
      <Text variant="label" color="textSecondary">
        {label}
      </Text>
      <Text variant="numeric" color={danger ? 'danger' : 'text'}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xl },
  flex: { flex: 1 },
  equipmentSection: { gap: spacing.md },
  equipmentHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  equipmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowLabel: { width: 88 },
  horizontalScroll: { gap: spacing.sm, paddingRight: spacing.xs, alignItems: 'center' },
  plateCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  plateCircleText: { textAlign: 'center' },
  barPill: {
    height: 40,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  backButton: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backSpacer: { width: 32 },
  manageSection: { gap: spacing.sm },
  manageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  addLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  manageRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  manageRowLabel: {
    flex: 1,
    paddingVertical: spacing.sm,
  },
  deleteIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  result: { gap: spacing.sm },
  plateRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  plateFigure: { fontSize: fontSize.xxxl },
  summary: { gap: spacing.sm },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
