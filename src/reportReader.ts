// 리스트의 보고를 저장소에 반영하고, 항목이 바뀌어도 보고가 없으면 마지막 보고를 다시 해석하는 모듈
import { sync, type MountedList } from './store';
import type { KeyExtractor, OnViewableItemsChanged } from './types';
import { isFunction } from './utils';

// How long a list may take to lay out new items, to correct its scroll position
// and to look again at what is visible. FlatList takes about 110 ms after it was
// empty, because it renders two batches of cells before it looks.
const LAYOUT_TIME = 200;
// The default of FlashList. FlatList reports at once by default, but waiting
// longer does no harm there.
const MINIMUM_VIEW_TIME = 250;

interface ListProps {
  data?: any;
  sections?: any;
  viewabilityConfig?: { minimumViewTime?: number } | null;
  keyExtractor: KeyExtractor;
  onViewableItemsChanged: unknown;
}

const isSameOrder = (a: any[], b: any[]) =>
  a.length === b.length && a.every((value, index) => value === b[index]);

const isSameSet = (a: any[], b: any[]) =>
  a.length === b.length && a.every((value) => b.includes(value));

/**
 * Lists do not report every change of their items:
 * - FlashList only compares the visible indexes. It says nothing when other
 *   items take these places.
 * - FlatList only compares which items are visible. It says nothing when they
 *   change their order, when it becomes empty, nor when the same items return
 *   afterwards.
 *
 * So the last report is read again when the items change. The list gets the
 * time to report by itself first, because it may keep other items in view, for
 * example those that were visible before some were added above them.
 */
export const createReportReader = (list: MountedList, props: ListProps) => {
  let report = {
    keys: [] as any[],
    indexes: [] as number[],
    isFromFlashList: false,
    /** Not the case for a list that shows other items than its `data`. */
    isAboutData: false,
  };
  let timer: ReturnType<typeof setTimeout> | undefined;

  const stopWaiting = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };

  const show = (keys: any[]) => {
    stopWaiting();
    list.viewableKeys = keys;
    sync(list);
  };

  const readAgain = () => {
    const { data, sections, keyExtractor } = props;
    if (!report.isAboutData) return report.keys;
    if (!(sections ?? data)?.length) return [];
    if (sections) return report.keys;

    const keys = report.indexes
      .filter((index) => index < data.length)
      .map((index) => keyExtractor(data[index], index));
    // FlatList reports other items by itself.
    return report.isFromFlashList || isSameSet(keys, report.keys)
      ? keys
      : report.keys;
  };

  /** Has to be called after every render. */
  const followItems = () => {
    const keys = readAgain();
    if (isSameOrder(keys, list.viewableKeys)) return;
    if (keys.length === 0) {
      show(keys);
      return;
    }
    if (timer !== undefined) return;

    // The list reports that an item has left only after its `minimumViewTime`.
    // If it is silent for twice that time, new items were visible for at least
    // that time.
    const minimumViewTime =
      props.viewabilityConfig?.minimumViewTime ?? MINIMUM_VIEW_TIME;
    // Two steps, so that events that arrived while JavaScript was busy are
    // handled before the second one starts.
    timer = setTimeout(() => {
      timer = setTimeout(() => {
        // Items that came in the meantime have to wait as well.
        const known = [...keys, ...list.viewableKeys];
        show(readAgain().filter((key) => known.includes(key)));
        followItems();
      }, minimumViewTime);
    }, Math.max(LAYOUT_TIME, minimumViewTime));
  };

  const handleViewableItemsChanged: OnViewableItemsChanged = (info) => {
    const { data, sections, keyExtractor, onViewableItemsChanged } = props;
    const viewableItems = info.viewableItems.filter(
      ({ isViewable }) => isViewable
    );
    report = {
      // ViewToken.index is set for viewable items.
      keys: viewableItems.map(({ item, index }) =>
        keyExtractor(item, index as number)
      ),
      indexes: viewableItems.map(({ index }) => index as number),
      isFromFlashList: viewableItems.some((token) => 'timestamp' in token),
      isAboutData: viewableItems.every(({ item, index, section }: any) =>
        section ? sections?.includes(section) : data?.[index] === item
      ),
    };
    show(report.keys);

    if (isFunction(onViewableItemsChanged)) {
      onViewableItemsChanged(info);
    }
  };

  return {
    setProps: (nextProps: ListProps) => {
      props = nextProps;
    },
    followItems,
    stopWaiting,
    handleViewableItemsChanged,
  };
};
