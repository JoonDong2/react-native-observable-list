// 리스트의 보고를 저장소에 반영하고, 항목이 바뀌어도 보고가 없으면 보고된 자리의 셀을 다시 읽는 모듈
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
  viewabilityConfig?: { minimumViewTime?: number } | null;
  keyExtractor: KeyExtractor;
  onViewableItemsChanged: unknown;
}

/** An item as the list gave it to `renderItem`. */
interface Cell {
  key: any;
  item: unknown;
  index: number;
}

const isSameOrder = (a: any[], b: any[]) =>
  a.length === b.length && a.every((value, index) => value === b[index]);

/**
 * Lists do not report every change of their items:
 * - FlashList only compares the visible indexes. It says nothing when other
 *   items take these places.
 * - FlatList only compares which items are visible. It says nothing when it
 *   becomes empty, nor when the same items return afterwards. If it has a
 *   `getItemLayout`, it says nothing either when they change their order.
 *
 * So this looks up the visible items in the cells. The list gets the time to
 * report by itself first, because it may keep other items in view, for example
 * those that were visible before some were added above them.
 */
export const createReportReader = (
  list: MountedList,
  props: ListProps,
  renderCellsAgain: () => void
) => {
  /** The cell that was rendered last comes last. */
  const cells = new Set<Cell>();
  /** Whether the cells have been read since they changed. */
  let isUpToDate = true;
  let report = {
    keys: [] as any[],
    indexes: [] as number[],
    /** Whether the list is silent as long as the same places are visible. */
    isAboutPlaces: false,
    hasSections: false,
    /** Whether the `data` had its items at the same places. */
    isAboutData: true,
    /** Whether the cells at its places have shown its items. */
    isReadable: false,
  };
  /** Whether the cells were rendered again and did not match the report yet. */
  let isRefreshed = false;
  /** When the `data` changed the last time. */
  let dataTime = 0;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const wait = (time: number, then: () => void) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      then();
    }, time);
    timers.add(timer);
  };

  const clearTimers = () => {
    timers.forEach(clearTimeout);
    timers.clear();
  };

  const show = (keys: any[]) => {
    clearTimers();
    list.viewableKeys = keys;
    sync(list);
  };

  const getCellAt = (index: number) =>
    [...cells].filter((cell) => cell.index === index).pop();

  const showsData = (index: number) =>
    getCellAt(index)?.item === props.data?.[index];

  const readCells = () => {
    if (cells.size === 0) return [];

    const keys = report.keys
      .map((reportedKey, place) => {
        // FlatList is silent as long as the same items are visible, wherever
        // they are. Only an item without a cell is gone.
        const cell = report.isAboutPlaces
          ? undefined
          : [...cells].find(({ key }) => key === reportedKey);
        return cell ?? getCellAt(report.indexes[place]!);
      })
      .filter((cell): cell is Cell => cell !== undefined)
      .sort((a, b) => a.index - b.index)
      .map(({ key }) => key);

    // This fails if a component gives `renderItem` another index than its list
    // has. In a SectionList the index starts again in every section.
    if (
      !report.hasSections &&
      (isSameOrder(keys, report.keys) ||
        // The `data` changed before the reported items were rendered.
        (report.isAboutData && report.indexes.every(showsData)))
    ) {
      report.isReadable = true;
      isRefreshed = false;
    }
    return report.isReadable ? keys : report.keys;
  };

  /**
   * The list reports that an item has left only after its `minimumViewTime`. If
   * it is silent for twice that time, new items were visible for at least that
   * time.
   */
  const showLater = (keys: any[]) => {
    const minimumViewTime =
      props.viewabilityConfig?.minimumViewTime ?? MINIMUM_VIEW_TIME;
    // Two steps, so that events that arrived while JavaScript was busy are
    // handled before the second one starts.
    wait(Math.max(LAYOUT_TIME, minimumViewTime), () => {
      // A list that has scrolled on reports in time. Otherwise the items at the
      // places without a cell have only moved there.
      if (!report.indexes.every(getCellAt)) refreshCells();
      wait(minimumViewTime, () => {
        // Items that came in the meantime have to wait as well.
        list.viewableKeys = readCells().filter(
          (key) => keys.includes(key) || list.viewableKeys.includes(key)
        );
        sync(list);
      });
    });
  };

  /**
   * FlashList 2 does not call `renderItem` for an item that only moves. The cell
   * of that item then has an old index until it is rendered again.
   */
  const refreshCells = () => {
    // Once is enough. A component can give `renderItem` other indexes.
    if (!report.isAboutPlaces || isRefreshed) return;
    isRefreshed = true;
    renderCellsAgain();
  };

  const handleViewableItemsChanged: OnViewableItemsChanged = (info) => {
    const { data, keyExtractor, onViewableItemsChanged, viewabilityConfig } =
      props;
    const viewableItems = info.viewableItems.filter(
      ({ isViewable }) => isViewable
    );
    // ViewToken.index is set for viewable items.
    let keys = viewableItems.map(({ item, index }) =>
      keyExtractor(item, index as number)
    );
    const isAboutPlaces = viewableItems.some(
      (token, place) =>
        // Only FlashList adds it.
        'timestamp' in token ||
        // As in the carousel of the README. The key is not that of the item.
        (token.key === String(token.index) && token.key !== keys[place])
    );
    // FlatList looks up the items before it waits for its `minimumViewTime`. If
    // the `data` has changed since then, they may have another order now.
    if (
      !isAboutPlaces &&
      Date.now() - dataTime < (viewabilityConfig?.minimumViewTime ?? 0)
    ) {
      const orderedKeys = [...cells]
        .filter(({ index, item }) => item === data?.[index])
        .sort((a, b) => a.index - b.index)
        .map(({ key }) => key)
        .filter((key) => keys.includes(key));
      if (orderedKeys.length === keys.length) keys = orderedKeys;
    }
    report = {
      keys,
      indexes: viewableItems.map(({ index }) => index as number),
      isAboutPlaces,
      hasSections: viewableItems.some(({ section }) => section),
      isAboutData: viewableItems.every(
        ({ item, index }) => item === data?.[index as number]
      ),
      isReadable: false,
    };
    readCells(); // Finds out whether the report is readable.
    if (
      !report.isReadable &&
      viewableItems.some(({ item, index }) =>
        [...cells].some((cell) => cell.item === item && cell.index !== index)
      )
    ) {
      refreshCells();
    }
    show(report.keys);

    if (isFunction(onViewableItemsChanged)) {
      onViewableItemsChanged(info);
    }
  };

  return {
    setProps: (nextProps: ListProps) => {
      if (nextProps.data !== props.data) dataTime = Date.now();
      props = nextProps;
    },
    /** Returns a function that removes the cell again. */
    addCell: (cell: Cell) => {
      cells.add(cell);
      isUpToDate = false;
      return () => {
        cells.delete(cell);
        isUpToDate = false;
      };
    },
    /** Has to be called after every render of the list or of a cell. */
    followCells: () => {
      if (isUpToDate) return;
      isUpToDate = true;

      const keys = readCells();
      if (cells.size === 0) {
        show(keys);
      } else if (!isSameOrder(keys, list.viewableKeys)) {
        showLater(keys);
      }
    },
    /** Has to be called when the `data` changes. */
    followData: () => {
      isRefreshed = false;
      const hasMovedItems = report.indexes.some((index) => {
        if (getCellAt(index)) return !showsData(index);
        // The list has scrolled on, unless the item has the cell of another place.
        return [...cells].some(({ item }) => item === props.data?.[index]);
      });
      // Nobody knows which items moved in a component that shows other items
      // than its `data`.
      if (!report.isAboutData || hasMovedItems) refreshCells();
    },
    /**
     * Has to be called when the list gets into another item. The last report was
     * about the items in the previous one, so only those stay visible that are
     * at the visible places again.
     */
    startOver: () => {
      show(
        report.indexes
          // Other cells may still have an old index, or the one in a section.
          .filter(showsData)
          .map((index) => getCellAt(index)?.key)
          .filter((key) => list.viewableKeys.includes(key))
      );
      isUpToDate = false;
    },
    /** Has to be called when the list is unmounted or hidden. */
    stopWaiting: () => {
      clearTimers();
      isUpToDate = false;
    },
    handleViewableItemsChanged,
  };
};

export type ReportReader = ReturnType<typeof createReportReader>;
