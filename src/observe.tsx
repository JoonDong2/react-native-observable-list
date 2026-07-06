import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import {
  addCallback,
  addClean,
  consumeCallbacks,
  consumeCleans,
  removeCallback,
  removeClean,
  replaceCallback,
  useStore,
  type Store,
} from './store';
import type { Callback, KeyExtractor, OnViewableItemsChanged } from './types';
import { defaultKeyExtractor, isFunction } from './utils';

// Stable fallback so that omitting deps does not allocate per render.
const EMPTY_DEPS: any[] = [];

const ConfigurationContext = createContext<{ enabled?: boolean }>({
  enabled: true,
});

type CancelRemove = (() => void) | undefined;

const CallbacksContext = createContext<{
  addInViewPortCallback: (key: any, callback: Callback) => void;
  removeInViewPortCallback: (key: any, callback: Callback) => CancelRemove;
  replaceInViewPortCallback: (
    key: any,
    oldCallback: Callback,
    newCallback: Callback
  ) => void;
  addIsFirstCallback: (key: any, callback: Callback) => void;
  removeIsFirstCallback: (key: any, callback: Callback) => CancelRemove;
  replaceIsFirstCallback: (
    key: any,
    oldCallback: Callback,
    newCallback: Callback
  ) => void;
}>({
  addInViewPortCallback: () => {},
  removeInViewPortCallback: () => undefined,
  replaceInViewPortCallback: () => {},
  addIsFirstCallback: () => {},
  removeIsFirstCallback: () => undefined,
  replaceIsFirstCallback: () => {},
});

const IsInViewPortContext = createContext<{
  isInViewPort: (key: any) => boolean | undefined;
}>({
  isInViewPort: () => undefined,
});

// Holds the item key itself (compared by value), so that cell re-renders
// do not push a fresh context value into memoized subtrees. `undefined`
// means "not an item of an observable list".
const ItemContext = createContext<any>(undefined);

export const useInViewPort = (callback: Callback, deps?: any[]) => {
  const key = useContext(ItemContext);
  const {
    addInViewPortCallback,
    removeInViewPortCallback,
    replaceInViewPortCallback,
  } = useContext(CallbacksContext);

  const finalDeps = Array.isArray(deps) ? deps : EMPTY_DEPS;

  const registeredRef = useRef<{ key: any; callback: Callback }>();
  const cancelRemoveRef = useRef<CancelRemove>();

  useEffect(() => {
    if (key === undefined) return; // If it is not an item of observable list.
    const registered = registeredRef.current;
    if (registered && registered.key === key) {
      // deps changed: swap the registered callback in place so that
      // re-registration never affects when callbacks run.
      cancelRemoveRef.current?.();
      replaceInViewPortCallback(key, registered.callback, callback);
    } else {
      addInViewPortCallback(key, callback);
    }
    cancelRemoveRef.current = undefined;
    registeredRef.current = { key, callback };
    return () => {
      cancelRemoveRef.current = removeInViewPortCallback(key, callback);
    };
    // The callback depends on deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    key,
    addInViewPortCallback,
    removeInViewPortCallback,
    replaceInViewPortCallback,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    ...finalDeps,
  ]);
};

export const useIsFirst = (callback: Callback, deps?: any[]) => {
  const key = useContext(ItemContext);
  const { addIsFirstCallback, removeIsFirstCallback, replaceIsFirstCallback } =
    useContext(CallbacksContext);

  const finalDeps = Array.isArray(deps) ? deps : EMPTY_DEPS;

  const registeredRef = useRef<{ key: any; callback: Callback }>();
  const cancelRemoveRef = useRef<CancelRemove>();

  useEffect(() => {
    if (key === undefined) return; // If it is not an item of observable list.
    const registered = registeredRef.current;
    if (registered && registered.key === key) {
      // deps changed: swap the registered callback in place so that
      // re-registration never affects when callbacks run.
      cancelRemoveRef.current?.();
      replaceIsFirstCallback(key, registered.callback, callback);
    } else {
      addIsFirstCallback(key, callback);
    }
    cancelRemoveRef.current = undefined;
    registeredRef.current = { key, callback };
    return () => {
      cancelRemoveRef.current = removeIsFirstCallback(key, callback);
    };
    // The callback depends on deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    key,
    addIsFirstCallback,
    removeIsFirstCallback,
    replaceIsFirstCallback,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    ...finalDeps,
  ]);
};

export function observe<L extends React.ComponentType<any>>(
  List: L &
    (
      | 'onViewableItemsChanged'
      | 'renderItem' extends keyof React.ComponentProps<L>
      ? unknown
      : never)
): L {
  return React.forwardRef<L, any>(function (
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
    const key = useContext(ItemContext);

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

    const { isInViewPort } = useContext(IsInViewPortContext);

    const firstKey = useRef<any>();
    const viewableKeys = useRef<Set<any>>(new Set()).current;

    // traverse to root recursively.
    const isInViewPortRecursively = useCallback(
      (itemKey: any) => {
        const isInParentViewPort = isInViewPort(key);
        const inViewPort = viewableKeys.has(itemKey);
        if (isInParentViewPort === undefined) {
          return inViewPort;
        }
        return inViewPort && isInParentViewPort;
      },
      [isInViewPort, key, viewableKeys]
    );

    const inViewPortStore = useStore();
    const isFirstStore = useStore();

    const { enabled: parentEnabled } = useContext(ConfigurationContext);
    // `$$enabled` is deprecated. Use `observeEnabled` instead.
    const selfEnabled = observeEnabled ?? $$enabled;
    const enabled = parentEnabled && selfEnabled !== false ? true : false;
    const enabledRef = useRef(enabled); //  This is because `FlashList` does not detect changes in `onViewableItemsChanged`.
    enabledRef.current = enabled;

    const addCallbackOrClean = useCallback(
      (store: Store, itemKey: any, callback: Callback) => {
        if (enabledRef.current && isInViewPortRecursively(itemKey)) {
          const clean = callback();
          addClean(store, itemKey, callback, clean);
        } else {
          addCallback(store, itemKey, callback);
        }
      },
      [isInViewPortRecursively]
    );

    // Swaps the registered callback without executing it, so that deps
    // changes never affect when callbacks run. Falls back to a fresh
    // registration when the old callback is not registered anymore.
    const replaceCallbackOrAdd = useCallback(
      (
        store: Store,
        itemKey: any,
        oldCallback: Callback,
        newCallback: Callback
      ) => {
        if (!replaceCallback(store, itemKey, oldCallback, newCallback)) {
          addCallbackOrClean(store, itemKey, newCallback);
        }
      },
      [addCallbackOrClean]
    );

    const removeCallbackTasks = useRef<(() => void)[]>();

    const reserveRemoveCallbackAndClean = useCallback(
      (store: Store, itemKey: any, callback: Callback) => {
        const task = () => {
          removeCallback(store, itemKey, callback);
          removeClean(store, itemKey, callback);
        };
        if (!removeCallbackTasks.current) {
          removeCallbackTasks.current = [];
        }
        removeCallbackTasks.current.push(task);

        // Cancels the reserved removal. Used when the same hook re-registers
        // (deps change) before the task runs.
        return () => {
          if (!removeCallbackTasks.current) return;
          const index = removeCallbackTasks.current.indexOf(task);
          if (index >= 0) {
            removeCallbackTasks.current.splice(index, 1);
          }
        };
      },
      []
    );

    // When self is an item of an observable list.
    useInViewPort(() => {
      if (!enabled) return;

      viewableKeys.forEach((itemKey) => {
        if (isInViewPortRecursively(itemKey)) {
          consumeCallbacks(itemKey, inViewPortStore);
        }
      });

      return () => {
        viewableKeys.forEach((itemKey) => {
          consumeCleans(itemKey, inViewPortStore);
        });
      };
    }, [enabled]);

    useEffect(() => {
      // true -> false
      if (!enabled) {
        viewableKeys.forEach((itemKey) => {
          consumeCleans(itemKey, inViewPortStore);
        });
      }

      return () => {
        // false -> true
        if (!enabled) {
          // consume callback
          viewableKeys.forEach((itemKey) => {
            if (isInViewPortRecursively(itemKey)) {
              consumeCallbacks(itemKey, inViewPortStore);
            }
          });
        }
      };
      // This effect encodes enabled transitions; other referenced values are stable.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled]);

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

            const isNew = !viewableKeys.has(itemKey);
            if (isNew) {
              viewableKeys.add(itemKey);

              if (enabledRef.current) {
                if (isInViewPortRecursively(itemKey)) {
                  consumeCallbacks(itemKey, inViewPortStore);
                }
              }
            }

            willHideKeys.delete(itemKey);
          }
        }

        willHideKeys.forEach((itemKey) => {
          viewableKeys.delete(itemKey);

          if (enabledRef.current) {
            consumeCleans(itemKey, inViewPortStore);
          }
        });
      },
      [
        finalKeyExtractor,
        inViewPortStore,
        isInViewPortRecursively,
        viewableKeys,
      ]
    );

    const handleFirstKey: OnViewableItemsChanged = useCallback(
      ({ viewableItems }) => {
        const first = viewableItems[0];
        const firstItemKey =
          first === undefined
            ? undefined
            : finalKeyExtractor(first.item, first.index as number);

        if (enabledRef.current && firstItemKey !== firstKey.current) {
          const prevKey = firstKey.current;

          if (prevKey !== undefined) {
            consumeCleans(prevKey, isFirstStore);
          }

          firstKey.current = firstItemKey;

          if (isInViewPortRecursively(firstItemKey)) {
            consumeCallbacks(firstItemKey, isFirstStore);
          }
        }
      },
      [finalKeyExtractor, isFirstStore, isInViewPortRecursively]
    );

    const handleRemoveCallbackTasks: OnViewableItemsChanged =
      useCallback(() => {
        if (removeCallbackTasks.current) {
          for (let i = 0; i < removeCallbackTasks.current.length; i++) {
            removeCallbackTasks.current[i]?.();
          }
        }
        removeCallbackTasks.current = undefined;
      }, []);

    // FlatList/FlashList capture `onViewableItemsChanged` once at mount and
    // never observe later identities, so the composite handler must stay
    // permanently stable and read the latest handlers from a ref at call
    // time. Render-phase assignment is safe: the handlers only run from
    // viewability events, never during render.
    const viewabilityHandlersRef = useRef<
      (OnViewableItemsChanged | undefined)[]
    >([]);
    viewabilityHandlersRef.current = [
      handleRemoveCallbackTasks,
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

    const isInViewPortValue = useMemo(
      () => ({ isInViewPort: isInViewPortRecursively }),
      [isInViewPortRecursively]
    );

    const callbacksValue = useMemo(
      () => ({
        addInViewPortCallback: (itemKey: any, callback: Callback) =>
          addCallbackOrClean(inViewPortStore, itemKey, callback),
        removeInViewPortCallback: (itemKey: any, callback: Callback) =>
          reserveRemoveCallbackAndClean(inViewPortStore, itemKey, callback),
        replaceInViewPortCallback: (
          itemKey: any,
          oldCallback: Callback,
          newCallback: Callback
        ) =>
          replaceCallbackOrAdd(
            inViewPortStore,
            itemKey,
            oldCallback,
            newCallback
          ),
        addIsFirstCallback: (itemKey: any, callback: Callback) =>
          addCallbackOrClean(isFirstStore, itemKey, callback),
        removeIsFirstCallback: (itemKey: any, callback: Callback) =>
          reserveRemoveCallbackAndClean(isFirstStore, itemKey, callback),
        replaceIsFirstCallback: (
          itemKey: any,
          oldCallback: Callback,
          newCallback: Callback
        ) =>
          replaceCallbackOrAdd(isFirstStore, itemKey, oldCallback, newCallback),
      }),
      [
        addCallbackOrClean,
        replaceCallbackOrAdd,
        reserveRemoveCallbackAndClean,
        inViewPortStore,
        isFirstStore,
      ]
    );

    const ListComponent = List as any;

    return (
      <ConfigurationContext.Provider value={configurationValue}>
        <IsInViewPortContext.Provider value={isInViewPortValue}>
          <CallbacksContext.Provider value={callbacksValue}>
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
                    <ItemContext.Provider value={itemKey}>
                      {renderItem(itemProps)}
                    </ItemContext.Provider>
                  );
                },
                [finalKeyExtractor, renderItem]
              )}
            />
          </CallbacksContext.Provider>
        </IsInViewPortContext.Provider>
      </ConfigurationContext.Provider>
    );
  }) as unknown as L;
}
