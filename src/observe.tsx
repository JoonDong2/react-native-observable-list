import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { createReportReader, type ReportReader } from './reportReader';
import {
  addContent,
  createList,
  recycle,
  register,
  sync,
  type MountedItem,
  type MountedList,
  type Registration,
} from './store';
import type { Callback, KeyExtractor } from './types';
import { defaultKeyExtractor, isFunction } from './utils';

// Stable fallback so that omitting deps does not allocate per render.
const EMPTY_DEPS: any[] = [];

const ConfigurationContext = createContext<{ enabled?: boolean }>({
  enabled: true,
});
const DISABLED = { enabled: false };

// The item around a component. It is provided per item, not around the whole
// list: a header, a footer and an empty slot are not items, so a list or a hook
// in there belongs to whatever surrounds the list.
const ItemContext = createContext<MountedItem | undefined>(undefined);

// Runs before the effects of all children. Whatever events read is stored here
// and not during render, because React may throw a render away.
// React 17 does not have `useInsertionEffect`.
const useCommitEffect = React.useInsertionEffect ?? useLayoutEffect;

class RecyclingObserver extends React.Component<{
  item: MountedItem;
  children: React.ReactNode;
}> {
  // The last moment at which refs and effects still belong to the previous
  // item. Hooks have no equivalent.
  getSnapshotBeforeUpdate({ item }: { item: MountedItem }) {
    if (item !== this.props.item) {
      recycle(item);
    }
    return null;
  }

  // React expects it next to getSnapshotBeforeUpdate.
  componentDidUpdate() {}

  render() {
    return this.props.children;
  }
}

const ItemProvider = ({
  itemKey,
  dataItem,
  index,
  list,
  reportReader,
  children,
}: {
  itemKey: any;
  dataItem: unknown;
  index: number;
  list: MountedList;
  reportReader: ReportReader;
  children: React.ReactNode;
}) => {
  const parent = useContext(ItemContext);
  const item = useMemo<MountedItem>(
    () => ({ key: itemKey, list, parent, isRecycled: false }),
    [itemKey, list, parent]
  );
  useCommitEffect(
    () => reportReader.addCell({ key: itemKey, item: dataItem, index }),
    [dataItem, index, itemKey, reportReader]
  );
  // The list can render its cells without a render of the component around it.
  useEffect(
    () => reportReader.followCells(),
    [dataItem, index, itemKey, reportReader]
  );
  return (
    <RecyclingObserver item={item}>
      <ItemContext.Provider value={item}>{children}</ItemContext.Provider>
    </RecyclingObserver>
  );
};

const useRegistration = (
  isForFirst: boolean,
  callback: Callback,
  deps: any[] | undefined
) => {
  const item = useContext(ItemContext);
  const finalDeps = Array.isArray(deps) ? deps : EMPTY_DEPS;
  const registrationRef = useRef<Registration>();

  useCommitEffect(
    () => () => {
      if (registrationRef.current) registrationRef.current.isUnmounted = true;
    },
    []
  );

  useEffect(() => {
    if (!item) return; // If it is not in an item of an observable list.
    const registration = (registrationRef.current ??= {
      item,
      callback,
      isForFirst,
    });
    // Swapped in place, so that deps changes never affect when callbacks run.
    registration.callback = callback;
    registration.isUnmounted = false; // Fast Refresh runs all effects again.
    return register(item, registration);
    // The callback depends on deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item, ...finalDeps]);
};

export const useInViewPort = (callback: Callback, deps?: any[]) => {
  useRegistration(false, callback, deps);
};

export const useIsFirst = (callback: Callback, deps?: any[]) => {
  useRegistration(true, callback, deps);
};

export const useIsInViewPort = (): boolean => {
  const item = useContext(ItemContext);
  // Not a boolean: the `true` of the previous item would still be there when a
  // recycled cell renders the next one.
  const [visibleItem, setVisibleItem] = useState<MountedItem>();
  useInViewPort(() => {
    setVisibleItem(item);
    return () => setVisibleItem(undefined);
  }, [item]);
  return item !== undefined && item === visibleItem;
};

/**
 * A ref to the latest value for the current item. A recycled cell gets a new
 * one: in a hidden `Activity` the previous item leaves after the next one has
 * rendered, and must not call the callback of that item.
 */
export const useItemRef = <T,>(value: T) => {
  const item = useContext(ItemContext);
  // The ref belongs to the item, and the value is assigned right below.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ref = useMemo(() => ({ current: value }), [item]);
  useCommitEffect(() => {
    ref.current = value;
  });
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

type ObservedList<L> =
  L extends React.ComponentClass<any>
    ? L & (new (...args: any[]) => { props: Readonly<ObserveProps> })
    : L extends (props: infer P, ...rest: any[]) => infer R
      ? L & ((props: P & ObserveProps) => R)
      : never;

// The result is the list with two more props, and the item type is still
// inferred from `data`. For a function component with type parameters that only
// works with an overload that returns nothing but a function. Components that
// have more than that, such as a `displayName`, must not end up there.
export function observe<L extends React.ComponentType<any>>(
  List: L &
    RequiresListProps<React.ComponentProps<L>> &
    ('displayName' extends keyof L ? unknown : undefined)
): ObservedList<L>;
export function observe<P extends RequiresListProps<P>, R>(
  List: (props: P) => R
): (props: P & ObserveProps) => R;
export function observe<L extends React.ComponentType<any>>(
  List: L & RequiresListProps<React.ComponentProps<L>>
): ObservedList<L>;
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
    const [list] = useState(createList);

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

    const { enabled: parentEnabled } = useContext(ConfigurationContext);
    // `$$enabled` is deprecated. Use `observeEnabled` instead.
    const selfEnabled = observeEnabled ?? $$enabled;
    const enabled = parentEnabled && selfEnabled !== false ? true : false;

    const listProps = {
      ...props,
      keyExtractor: finalKeyExtractor,
      onViewableItemsChanged,
    };
    // A new `renderItem` makes FlashList 2 render the items that only moved.
    const [renderId, renderCellsAgain] = useReducer((id: number) => id + 1, 0);
    const [reportReader] = useState(() =>
      createReportReader(list, listProps, renderCellsAgain)
    );

    useCommitEffect(() => {
      list.enabled = enabled;
      reportReader.setProps(listProps);
    });

    // No cleanup on purpose: unmounting the list must not run any callback.
    useEffect(() => sync(list), [enabled, list]);

    useEffect(() => reportReader.followCells());
    useEffect(() => reportReader.followData(), [props.data, reportReader]);
    useEffect(() => reportReader.stopWaiting, [reportReader]);

    // The items of a nested list enter and leave with the item around it.
    const parentItem = useContext(ItemContext);
    useEffect(
      () => (parentItem ? addContent(parentItem, list) : undefined),
      [list, parentItem]
    );
    useCommitEffect(() => reportReader.startOver(), [parentItem, reportReader]);

    // Context values are memoized so that a re-render of this wrapper does
    // not re-render every consumer (items, nested lists) through context.
    const configurationValue = useMemo(() => ({ enabled }), [enabled]);

    const ListComponent = List as any;

    return (
      <ConfigurationContext.Provider value={configurationValue}>
        <ListComponent
          {...props}
          ref={ref}
          keyExtractor={keyExtractor}
          // FlashList captures this handler once at mount and never observes
          // later identities, so it always has to be the same function.
          onViewableItemsChanged={reportReader.handleViewableItemsChanged}
          renderItem={useCallback(
            (itemProps: any) => {
              // A horizontal FlashList measures a hidden copy of an item.
              if (itemProps.target === 'Measurement') {
                return (
                  <ConfigurationContext.Provider value={DISABLED}>
                    <ItemContext.Provider value={undefined}>
                      {renderItem(itemProps)}
                    </ItemContext.Provider>
                  </ConfigurationContext.Provider>
                );
              }

              return (
                <ItemProvider
                  list={list}
                  reportReader={reportReader}
                  itemKey={finalKeyExtractor(itemProps.item, itemProps.index)}
                  dataItem={itemProps.item}
                  index={itemProps.index}
                >
                  {renderItem(itemProps)}
                </ItemProvider>
              );
            },
            // eslint-disable-next-line react-hooks/exhaustive-deps
            [finalKeyExtractor, list, renderItem, renderId, reportReader]
          )}
        />
      </ConfigurationContext.Provider>
    );
  });
}
