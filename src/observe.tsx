import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import {
  addRegistration,
  createRegistration,
  enter,
  enterItem,
  leave,
  leaveItem,
  removeRegistration,
  type Registration,
  type Store,
} from './store';
import type { Callback, KeyExtractor, OnViewableItemsChanged } from './types';
import { defaultKeyExtractor, isFunction } from './utils';

// Stable fallback so that omitting deps does not allocate per render.
const EMPTY_DEPS: any[] = [];

const ConfigurationContext = createContext<{ enabled?: boolean }>({
  enabled: true,
});

type Register = (itemKey: any, registration: Registration) => () => void;

// The list that the surrounding item belongs to. It is provided per item, not
// around the whole list: a header, a footer and an empty slot are not items,
// so a list or a hook in there belongs to whatever surrounds the list.
const ListContext = createContext<
  | {
      registerInViewPort: Register;
      registerIsFirst: Register;
      isInViewPort: (itemKey: any) => boolean;
    }
  | undefined
>(undefined);

// Holds the item key itself (compared by value), so that cell re-renders
// do not push a fresh context value into memoized subtrees.
const ItemKeyContext = createContext<any>(undefined);

/**
 * A mounted cell. Lists such as FlashList recycle it: they give it another item
 * instead of unmounting it.
 */
interface Cell {
  parent: Cell | undefined;
  recycleListeners: Set<() => void>;
}

const CellContext = createContext<Cell | undefined>(undefined);

class CellProvider extends React.Component<{
  itemKey: any;
  children: React.ReactNode;
}> {
  static contextType = CellContext;

  cell: Cell = {
    parent: this.context as Cell | undefined,
    recycleListeners: new Set(),
  };

  // The last moment at which refs and effects still belong to the previous
  // item. Hooks have no equivalent.
  getSnapshotBeforeUpdate(previousProps: { itemKey: any }) {
    if (previousProps.itemKey !== this.props.itemKey) {
      this.cell.recycleListeners.forEach((listener) => listener());
    }
    return null;
  }

  // React expects it next to getSnapshotBeforeUpdate.
  componentDidUpdate() {}

  render() {
    return (
      <CellContext.Provider value={this.cell}>
        <ItemKeyContext.Provider value={this.props.itemKey}>
          {this.props.children}
        </ItemKeyContext.Provider>
      </CellContext.Provider>
    );
  }
}

/** Calls the listener right before the cell, or one around it, is recycled. */
const watchRecycling = (
  cell: Cell | undefined,
  listener: () => void
): (() => void) => {
  if (!cell) return () => {};
  cell.recycleListeners.add(listener);
  const unwatchParent = watchRecycling(cell.parent, listener);
  return () => {
    cell.recycleListeners.delete(listener);
    unwatchParent();
  };
};

const useRegistration = (
  register: Register | undefined,
  callback: Callback,
  deps: any[] | undefined
) => {
  const itemKey = useContext(ItemKeyContext);
  const cell = useContext(CellContext);
  const finalDeps = Array.isArray(deps) ? deps : EMPTY_DEPS;
  const registration = useRef(createRegistration(callback)).current;

  useEffect(() => {
    if (!register) return; // If it is not in an item of an observable list.
    // Swapped in place, so that deps changes never affect when callbacks run.
    registration.callback = callback;
    const unregister = register(itemKey, registration);

    let isRecycled = false;
    const unwatch = watchRecycling(cell, () => {
      isRecycled = true;
      leave(registration);
    });

    return () => {
      unwatch();
      unregister();
      // An event may have made the previous item enter again in the meantime.
      if (isRecycled) leave(registration);
    };
    // The callback depends on deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemKey, register, ...finalDeps]);
};

export const useInViewPort = (callback: Callback, deps?: any[]) => {
  useRegistration(useContext(ListContext)?.registerInViewPort, callback, deps);
};

export const useIsFirst = (callback: Callback, deps?: any[]) => {
  useRegistration(useContext(ListContext)?.registerIsFirst, callback, deps);
};

/**
 * A ref to the latest value rendered for the current item. A recycled cell
 * gets a new ref, so callbacks of the previous item keep the item's own value.
 */
export const useItemRef = <T,>(value: T) => {
  const itemKey = useContext(ItemKeyContext);
  // The ref belongs to the item, and the value is assigned right below.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ref = useMemo(() => ({ current: value }), [itemKey]);
  ref.current = value;
  return ref;
};

// Not exported, so that TypeScript writes it out in the declarations of an app
// that exports an observed list. Those cannot refer to a module of this package.
type ObserveProps = {
  /** While `false`, no item of the list counts as being in the viewport. */
  observeEnabled?: boolean;
  /** @deprecated Use `observeEnabled` instead. */
  $$enabled?: boolean;
};

// `undefined` never matches a component's props, so `observe` rejects components
// that lack one of these props.
type RequiresListProps<P> =
  | 'onViewableItemsChanged'
  | 'renderItem' extends keyof P
  ? unknown
  : undefined;

// Each overload keeps the type parameters of the list, so that the item type is
// still inferred from `data`: classes such as FlatList, function components, and
// a `React.ComponentType` that can be either.
export function observe<L extends React.ComponentClass<any>>(
  List: L & RequiresListProps<React.ComponentProps<L>>
): L & (new (...args: any[]) => { props: Readonly<ObserveProps> });
export function observe<P extends RequiresListProps<P>, R>(
  List: (props: P) => R
): (props: P & ObserveProps) => R;
export function observe<P extends RequiresListProps<P>>(
  List: React.ComponentType<P>
): React.ComponentType<P & ObserveProps>;
export function observe(List: React.ComponentType<any>): any {
  return React.forwardRef<any, any>(function (
    {
      onViewableItemsChanged,
      keyExtractor,
      renderItem,
      observeEnabled,
      $$enabled,
      ...props
    }: {
      keyExtractor?: KeyExtractor;
      [prop: string]: any;
    },
    ref
  ) {
    const parentList = useContext(ListContext);
    const parentKey = useContext(ItemKeyContext);

    const warnedUndefinedKey = useRef(false);
    // Falls back to the default key extraction when the user keyExtractor
    // returns null or undefined (the same fallback React applies to missing
    // keys), so that such items stay tracked under distinct keys.
    const finalKeyExtractor = useMemo<KeyExtractor>(() => {
      if (!isFunction(keyExtractor)) return defaultKeyExtractor;
      return (item, index) => {
        const extractedKey: string | null | undefined = keyExtractor(
          item,
          index
        );
        if (extractedKey === undefined || extractedKey === null) {
          if (__DEV__ && !warnedUndefinedKey.current) {
            warnedUndefinedKey.current = true;
            console.warn(
              'react-native-observable-list: keyExtractor returned ' +
                'null or undefined. Falling back to the default key ' +
                'extraction for such items.'
            );
          }
          return defaultKeyExtractor(item, index);
        }
        return extractedKey;
      };
    }, [keyExtractor]);

    // Key of the first item in the last event.
    const reportedFirstKey = useRef<any>();
    // Key of the item that the `useIsFirst` callbacks treat as the first one.
    // It falls behind the reported one while the list is disabled.
    const firstKey = useRef<any>();
    const viewableKeys = useRef<Set<any>>(new Set()).current;

    const inViewPortStore = useRef<Store>(new Map()).current;
    const isFirstStore = useRef<Store>(new Map()).current;

    // traverse to root recursively.
    const isInViewPort = useCallback(
      (itemKey: any): boolean =>
        viewableKeys.has(itemKey) &&
        (parentList === undefined || parentList.isInViewPort(parentKey)),
      [parentKey, parentList, viewableKeys]
    );

    const { enabled: parentEnabled } = useContext(ConfigurationContext);
    // `$$enabled` is deprecated. Use `observeEnabled` instead.
    const selfEnabled = observeEnabled ?? $$enabled;
    const enabled = parentEnabled && selfEnabled !== false ? true : false;
    // Assigned during render, because effects of the items run before those of
    // the list and need the new value already.
    const enabledRef = useRef(enabled);
    enabledRef.current = enabled;

    const canEnter = useCallback(
      (itemKey: any) => enabledRef.current && isInViewPort(itemKey),
      [isInViewPort]
    );

    const canBeFirst = useCallback(
      (itemKey: any) => itemKey === firstKey.current && canEnter(itemKey),
      [canEnter]
    );

    const syncFirstItem = useCallback(() => {
      if (!enabledRef.current) return;

      const previousKey = firstKey.current;
      firstKey.current = reportedFirstKey.current;
      if (firstKey.current !== previousKey) {
        leaveItem(isFirstStore, previousKey);
      }
      enterItem(isFirstStore, firstKey.current, canBeFirst);
    }, [canBeFirst, isFirstStore]);

    const enterViewableItems = useCallback(() => {
      viewableKeys.forEach((itemKey) => {
        enterItem(inViewPortStore, itemKey, canEnter);
      });
      syncFirstItem();
    }, [canEnter, inViewPortStore, syncFirstItem, viewableKeys]);

    const leaveViewableItems = useCallback(() => {
      viewableKeys.forEach((itemKey) => {
        leaveItem(inViewPortStore, itemKey);
      });
    }, [inViewPortStore, viewableKeys]);

    // When self is in an item of an observable list.
    useInViewPort(() => {
      enterViewableItems();
      return leaveViewableItems;
    }, [enterViewableItems, leaveViewableItems]);

    // No cleanup on purpose: unmounting the list must not run any callback.
    useEffect(() => {
      if (enabled) {
        enterViewableItems();
      } else {
        leaveViewableItems();
      }
    }, [enabled, enterViewableItems, leaveViewableItems]);

    const handleViewableKeys: OnViewableItemsChanged = useCallback(
      ({ viewableItems }) => {
        const willHideKeys = new Set(viewableKeys);

        for (let i = 0; i < viewableItems.length; i++) {
          const viewableItem = viewableItems[i];
          if (!viewableItem) {
            continue;
          }

          const { item, isViewable } = viewableItem;

          if (isViewable) {
            // ViewToken.index is set for viewable items.
            const itemKey = finalKeyExtractor(
              item,
              viewableItem.index as number
            );

            viewableKeys.add(itemKey);
            enterItem(inViewPortStore, itemKey, canEnter);

            willHideKeys.delete(itemKey);
          }
        }

        willHideKeys.forEach((itemKey) => {
          viewableKeys.delete(itemKey);
          leaveItem(inViewPortStore, itemKey);
        });
      },
      [canEnter, finalKeyExtractor, inViewPortStore, viewableKeys]
    );

    const handleFirstKey: OnViewableItemsChanged = useCallback(
      ({ viewableItems }) => {
        const first = viewableItems[0];
        reportedFirstKey.current =
          first === undefined
            ? undefined
            : finalKeyExtractor(first.item, first.index as number);
        syncFirstItem();
      },
      [finalKeyExtractor, syncFirstItem]
    );

    // FlashList captures `onViewableItemsChanged` once at mount and never
    // observes later identities, so the composite handler must stay
    // permanently stable and read the latest handlers from a ref at call
    // time. Render-phase assignment is safe: the handlers only run from
    // viewability events, never during render.
    const viewabilityHandlersRef = useRef<
      (OnViewableItemsChanged | undefined)[]
    >([]);
    viewabilityHandlersRef.current = [
      handleViewableKeys,
      handleFirstKey,
      onViewableItemsChanged as OnViewableItemsChanged | undefined,
    ];

    const handleViewableItemsChanged = useCallback<OnViewableItemsChanged>(
      (info) => {
        const handlers = viewabilityHandlersRef.current;
        for (let i = 0; i < handlers.length; i++) {
          const handler = handlers[i];
          if (typeof handler === 'function') {
            handler(info);
          }
        }
      },
      []
    );

    // Context values are memoized so that a re-render of this wrapper does
    // not re-render every consumer (items, nested lists) through context.
    const configurationValue = useMemo(() => ({ enabled }), [enabled]);

    const listValue = useMemo(() => {
      const createRegister =
        (store: Store, isOpen: (itemKey: any) => boolean): Register =>
        (itemKey, registration) => {
          addRegistration(store, itemKey, registration);
          if (isOpen(itemKey)) {
            enter(registration);
          }
          return () => removeRegistration(store, itemKey, registration);
        };

      return {
        registerInViewPort: createRegister(inViewPortStore, canEnter),
        registerIsFirst: createRegister(isFirstStore, canBeFirst),
        isInViewPort,
      };
    }, [canBeFirst, canEnter, inViewPortStore, isFirstStore, isInViewPort]);

    const ListComponent = List as any;

    return (
      <ConfigurationContext.Provider value={configurationValue}>
        <ListComponent
          {...props}
          ref={ref}
          keyExtractor={keyExtractor}
          onViewableItemsChanged={handleViewableItemsChanged}
          renderItem={useCallback(
            (itemProps: any) => {
              const itemKey = finalKeyExtractor(
                itemProps.item,
                itemProps.index
              );

              return (
                <ListContext.Provider value={listValue}>
                  <CellProvider itemKey={itemKey}>
                    {renderItem(itemProps)}
                  </CellProvider>
                </ListContext.Provider>
              );
            },
            [finalKeyExtractor, listValue, renderItem]
          )}
        />
      </ConfigurationContext.Provider>
    );
  });
}
