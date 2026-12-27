// 리스트마다 보이는 항목과 등록된 콜백을 기록하고, 둘이 맞도록 진입과 이탈 콜백을 실행하는 저장소
import type { Callback, Clean } from './types';
import { isFunction } from './utils';

interface Visit {
  clean: Clean | undefined | void;
}

/** One mounted hook. It stays the same object while the hook's deps change. */
export interface Registration {
  /** The item that the hook is in. */
  item: MountedItem;
  callback: Callback;
  /** Whether it waits until its item is the first one, as `useIsFirst` does. */
  isForFirst: boolean;
  /** Set until React removes the registration, which can happen later. */
  isUnmounted?: boolean;
  /** Exists from enter to leave. */
  visit?: Visit;
}

/** One mounted observable list. */
export interface MountedList {
  enabled: boolean;
  /** In the order of the list. */
  viewableKeys: any[];
  /** The first item for `useIsFirst`. It stays the same while disabled. */
  firstKey: any;
  /** The hooks and nested lists in the items, by the key of the item. */
  contents: Map<any, Set<Registration | MountedList>>;
}

/**
 * One item in a mounted cell. Lists such as FlashList recycle a cell: they give
 * it to another item. That is a new `MountedItem` then, and so is every item of
 * the lists in the cell.
 */
export interface MountedItem {
  key: any;
  list: MountedList;
  /** The item that the list itself is in. */
  parent: MountedItem | undefined;
  isRecycled: boolean;
}

export const createList = (): MountedList => ({
  enabled: true,
  viewableKeys: [],
  firstKey: undefined,
  contents: new Map(),
});

const isInViewPort = (item: MountedItem): boolean =>
  !item.isRecycled &&
  item.list.enabled &&
  item.list.viewableKeys.includes(item.key) &&
  (item.parent === undefined || isInViewPort(item.parent));

const hasLostCell = (item: MountedItem): boolean =>
  item.isRecycled || (item.parent !== undefined && hasLostCell(item.parent));

const canEnter = ({ item, isForFirst, isUnmounted }: Registration) =>
  !isUnmounted &&
  isInViewPort(item) &&
  (!isForFirst || item.key === item.list.firstKey);

// An item is still the first one while its list is disabled or scrolled away.
const hasLeft = ({ item, isForFirst }: Registration) =>
  isForFirst
    ? hasLostCell(item) || item.key !== item.list.firstKey
    : !isInViewPort(item);

const endVisit = ({ clean }: Visit) => {
  if (isFunction(clean)) {
    clean();
  }
};

/**
 * Runs the callback unless it already ran since the last leave. The visit
 * starts before the call, because the callback can render synchronously and
 * end up here again.
 */
export const enter = (registration: Registration) => {
  if (registration.visit) return;

  const visit: Visit = { clean: undefined };
  registration.visit = visit;
  visit.clean = registration.callback();

  // The item left while the callback was running.
  if (registration.visit !== visit) {
    endVisit(visit);
  }
};

export const leave = (registration: Registration) => {
  const { visit } = registration;
  if (!visit) return;

  registration.visit = undefined;
  endVisit(visit);
};

const isNestedList = (
  content: Registration | MountedList
): content is MountedList => 'contents' in content;

const forEachThatLeft = (
  contents: Set<Registration | MountedList> | undefined,
  run: (registration: Registration) => void
) => {
  contents?.forEach((content) => {
    if (isNestedList(content)) {
      content.contents.forEach((nested) => forEachThatLeft(nested, run));
    } else if (hasLeft(content)) {
      run(content);
    }
  });
};

const enterItems = (list: MountedList, isForFirst: boolean) => {
  list.viewableKeys.forEach((key) => {
    list.contents.get(key)?.forEach((content) => {
      if (isNestedList(content)) {
        enterItems(content, isForFirst);
      } else if (content.isForFirst === isForFirst && canEnter(content)) {
        enter(content);
      }
    });
  });
};

const leaveItems = (list: MountedList, isForFirst: boolean) => {
  list.contents.forEach((contents) =>
    forEachThatLeft(contents, (registration) => {
      if (registration.isForFirst === isForFirst) leave(registration);
    })
  );
};

/**
 * Runs the callbacks that the current state of the list asks for. Every
 * callback can change that state, so it is read again before each one.
 */
export const sync = (list: MountedList) => {
  if (list.enabled) {
    list.firstKey = list.viewableKeys[0];
  }
  // Apps may count the visible items, so new ones enter before others leave.
  enterItems(list, false);
  leaveItems(list, false);
  // Only one item is the first one, so it leaves before the next one enters.
  leaveItems(list, true);
  enterItems(list, true);
};

// For callbacks that run while React updates the components. If one of them
// threw an error, React would unmount everything around the list.
const leaveSafely = (registration: Registration) => {
  try {
    leave(registration);
  } catch (error) {
    console.error(error);
  }
};

/** Lets the item leave, because its cell is about to show another one. */
export const recycle = (item: MountedItem) => {
  item.isRecycled = true;
  forEachThatLeft(item.list.contents.get(item.key), leaveSafely);
};

/** Returns a function that removes the content again, without callbacks. */
export const addContent = (
  { key, list }: MountedItem,
  content: Registration | MountedList
) => {
  const contents = list.contents.get(key) ?? new Set();
  list.contents.set(key, contents.add(content));

  return () => {
    contents.delete(content);
    if (contents.size === 0) {
      list.contents.delete(key);
    }
  };
};

/** Returns a function that removes the registration again. */
export const register = (item: MountedItem, registration: Registration) => {
  // Effects are off in a hidden `Activity`. In the meantime the item may have
  // left, or its cell may have been recycled.
  if (registration.item !== item || hasLeft(registration)) {
    leaveSafely(registration);
  }
  registration.item = item;

  const remove = addContent(item, registration);
  if (canEnter(registration)) enter(registration);
  return remove;
};
