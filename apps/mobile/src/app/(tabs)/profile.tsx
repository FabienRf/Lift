import { formatVolume } from '@lift/shared';
import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import {
  Button,
  EmptyState,
  Screen,
  StatBand,
  splitMeasure,
  useScrollEdge,
} from '@/components/ui';
import { getDashboardStats, type DashboardStats } from '@/features/analytics/repository';
import { haptics } from '@/features/feedback/haptics';
import {
  deleteWorkout,
  listWorkoutFeed,
  type WorkoutFeedItem,
} from '@/features/workouts/repository';
import { WorkoutFeedCard } from '@/features/workouts/workout-feed-card';
import { useDeferredFocusEffect } from '@/hooks/use-deferred-focus-effect';
import { showConfirm } from '@/store/dialog';
import { useSettings } from '@/store/settings';
import { spacing, useColors } from '@/theme';

const PAGE_SIZE = 20;
const UNKNOWN = '—';

export default function ProfileScreen() {
  const scrollEdge = useScrollEdge();
  const colors = useColors();
  const weightUnit = useSettings((state) => state.weightUnit);

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [items, setItems] = useState<WorkoutFeedItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const loadingMoreRef = useRef(false);

  const loadInitial = useCallback(async (isCancelled: () => boolean) => {
    const [nextStats, firstPage] = await Promise.all([
      getDashboardStats().catch(() => null),
      listWorkoutFeed(PAGE_SIZE, 0).catch(() => []),
    ]);
    if (isCancelled()) return;
    setStats(nextStats);
    setItems(firstPage);
    setHasMore(firstPage.length === PAGE_SIZE);
    setLoaded(true);
  }, []);

  useDeferredFocusEffect(
    useCallback(() => {
      let cancelled = false;
      void loadInitial(() => cancelled);
      return () => {
        cancelled = true;
      };
    }, [loadInitial]),
  );

  const loadMore = useCallback(() => {
    if (!hasMore || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);

    void (async () => {
      try {
        const nextPage = await listWorkoutFeed(PAGE_SIZE, items.length);
        setItems((current) => {
          const seen = new Set(current.map((item) => item.id));
          return [...current, ...nextPage.filter((item) => !seen.has(item.id))];
        });
        setHasMore(nextPage.length === PAGE_SIZE);
      } finally {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    })();
  }, [hasMore, items.length]);

  const handleDelete = useCallback((workout: WorkoutFeedItem) => {
    void (async () => {
      const confirmed = await showConfirm({
        title: 'Delete workout',
        message: 'This session, its sets and any records it set will be removed.',
        confirmLabel: 'Delete',
      });
      if (!confirmed) return;

      await deleteWorkout(workout.id);
      haptics.destructive();
      setItems((current) => current.filter((item) => item.id !== workout.id));
      const nextStats = await getDashboardStats().catch(() => null);
      if (nextStats) setStats(nextStats);
    })();
  }, []);

  const [volume, volumeUnit] = stats
    ? splitMeasure(formatVolume(stats.lifetimeVolumeKg, weightUnit))
    : ([UNKNOWN, undefined] as [string, string | undefined]);

  return (
    <Screen scrolled={scrollEdge.progress}>
      <FlatList
        {...scrollEdge.list}
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.content,
          loaded && items.length === 0 && styles.emptyContent,
        ]}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={
          <View style={styles.header}>
            <StatBand
              items={[
                { label: 'Workouts', value: stats ? String(stats.totalWorkouts) : UNKNOWN },
                { label: 'Volume', value: volume, unit: volumeUnit },
                { label: 'Streak', value: stats ? String(stats.weekStreak) : UNKNOWN },
              ]}
            />
          </View>
        }
        ListEmptyComponent={
          loaded ? (
            <EmptyState
              icon="time-outline"
              title="No workouts yet"
              description="Finished sessions will appear here in your feed."
              action={
                <Button title="Start a workout" onPress={() => router.push('/(tabs)/workout')} />
              }
            />
          ) : null
        }
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator color={colors.accent} style={styles.footerSpinner} />
          ) : null
        }
        renderItem={({ item }) => (
          <WorkoutFeedCard
            workout={item}
            weightUnit={weightUnit}
            onDelete={handleDelete}
          />
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.huge + 80,
  },
  emptyContent: {
    flexGrow: 1,
  },
  header: {
    marginBottom: spacing.lg,
  },
  separator: {
    height: spacing.md,
  },
  footerSpinner: {
    marginTop: spacing.lg,
  },
});
