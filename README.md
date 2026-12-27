# react-native-observable-list

[English](./README.md) | [한국어](./README.ko.md)

This library was developed as a replacement for the browser's IntersectionObserver API.

It provides item tracking functionality for lists that offer an `onViewableItemsChanged` callback with the type `({viewableItems: ViewToken[]}) => void` and a `renderItem` property with the type `({item: ItemT, index: number}) => React.ReactElement`.

- Nesting ([Example1](#example1-nesting))

- FlashList ([Example3](#example3-flashlist))

- Other Containers ([Example2](#example2-react-native-reanimated-carousel))

- Detect First Item ([Example4](#example4-detect-first-item))

## demo1 (`useInViewPort`, Example 1-3)

![demo1](./demo-useInViewPort.gif)

## demo2 (`useIsFirst`, Example 4)

![demo2](./demo-useIsFirst.gif)

## Installation

```sh
npm install react-native-observable-list
```

## Usage

You can use the `useInViewPort` hook anywhere within the item to register an event handler that will trigger when the item enters or leaves the viewport.

The optional `deps` array of `useInViewPort` and `useIsFirst` does not work like `useEffect` dependencies. When `deps` change, the callback is not executed but re-registered: the registered callback is simply replaced with a new one that captures the latest values, and execution is still driven by viewport enter/leave events. If you omit `deps`, the callback of the first render stays registered, as if you had passed `[]`, so pass every value that the callback uses.

The newly created component with `observe` will have an `observeEnabled` (optional, default is true) property. Its other props are those of the original list, and TypeScript still infers the item type from `data`.

> `$$enabled` is deprecated. It still works as a fallback when `observeEnabled` is not set, but it will be removed in a future major release.

```js
import { FlatList, View } from 'react-native';
import { observe, useInViewPort } from 'react-native-observable-list';
import { useIsFocused } from '@react-navigation/native';

const ObservableFlatList = observe(FlatList);

const data = Array.from({ length: 100 }, (_, i) => i);

const Item = ({ id }) => {
  // The callback is re-registered whenever deps change.
  // clean is executed when an item leaves the viewport. (not unmount)
  useInViewPort(() => {
    console.log(`id: ${id} is visible.`);

    return () => {
      console.log(`id: ${id} has been hidden.`);
    };
  }, [id]);
  return <View style={{ height: 100 }} />;
};

const App = () => {
  const isFocused = useIsFocused();
  return (
    <ObservableFlatList
      observeEnabled={isFocused} // if you need
      data={data}
      renderItem={({ item }) => <Item id={item} />}
    />
  );
};
```

## useIsInViewPort

`useIsInViewPort` returns a boolean state: `true` while the item is in the viewport, otherwise `false`. The component renders again whenever it changes.

```js
import { FlatList, View } from 'react-native';
import { observe, useIsInViewPort } from 'react-native-observable-list';

const ObservableFlatList = observe(FlatList);

const data = Array.from({ length: 100 }, (_, i) => i);

const Item = () => {
  const isInViewPort = useIsInViewPort();
  return <View style={{ height: 100, opacity: isInViewPort ? 1 : 0.5 }} />;
};

const App = () => {
  return <ObservableFlatList data={data} renderItem={() => <Item />} />;
};
```

It is always `false` on the first render, because the list reports its visible items later. The next item in a recycled `FlashList` cell starts with `false` as well. If you only want to run something when an item enters or leaves, use `useInViewPort`, which does not render the component again.

## Observer

`Observer` is a component wrapper around `useInViewPort` for places where you cannot call the hook directly. It renders its single child as-is (enforced with `React.Children.only`) and takes two callbacks.

- `onInViewPort: () => T` (required): runs when the item enters the viewport.
- `onOutOfViewPort?: (value: T) => void` (optional): runs when the item leaves the viewport, receiving the value returned by `onInViewPort` in the same enter/leave cycle. The generic `T` links the two signatures — e.g. with `onInViewPort={() => Date.now()}`, the argument of `onOutOfViewPort` is inferred as `number`.

```js
import { FlatList, View } from 'react-native';
import { observe, Observer } from 'react-native-observable-list';

const ObservableFlatList = observe(FlatList);

const data = Array.from({ length: 100 }, (_, i) => i);

const App = () => {
  return (
    <ObservableFlatList
      data={data}
      renderItem={({ item }) => (
        <Observer
          onInViewPort={() => Date.now()} // runs on enter
          onOutOfViewPort={(enteredAt) => {
            // runs on leave with the value returned on enter
            console.log(`${item} was visible for ${Date.now() - enteredAt}ms`);
          }}
        >
          <View style={{ height: 100 }} />
        </Observer>
      )}
    />
  );
};
```

Internally, `Observer` keeps both callbacks in refs and registers a single stable wrapper with `useInViewPort(wrapper, [])`. Because `deps` is fixed to `[]`, changing the callback prop identities on re-render never re-registers (replaces) the callback — execution timing is decided by viewport enter/leave events only, and the latest callbacks are always the ones executed. The value returned on enter is captured per cycle and handed to the latest `onOutOfViewPort` on leave. In a recycled `FlashList` cell, this is the callback of the item that left, not of the item that took its place.

So while the `deps` of `useInViewPort` [work differently from `useEffect`](#usage) (replace on change, never execute), `Observer` goes one step further: there are no `deps` to manage at all.

## IsFirst

`IsFirst` is a component wrapper around `useIsFirst` for places where you cannot call the hook directly. It renders its single child as-is (enforced with `React.Children.only`) and takes one callback.

- `onFirst: () => void` (required): runs when the item becomes the first visible item.

```js
import { FlatList, View } from 'react-native';
import { observe, IsFirst } from 'react-native-observable-list';

const ObservableFlatList = observe(FlatList);

const data = ['blue', 'yellow', 'green', 'orange'];

const App = () => {
  return (
    <ObservableFlatList
      data={data}
      renderItem={({ item: color }) => (
        <IsFirst
          onFirst={() => {
            console.log(`${color} is now the first visible item.`);
          }}
        >
          <View style={{ backgroundColor: color, height: 500 }} />
        </IsFirst>
      )}
    />
  );
};
```

Internally, `IsFirst` keeps the callback in a ref and registers a single stable wrapper with `useIsFirst(wrapper, [])`, the same structure as [`Observer`](#observer): changing the callback prop identity on re-render never re-registers anything, and the latest callback is always the one executed on first-item transitions.

## Examples

install dependencies

```
yarn install
```

run on expo android

```
yarn example android
```

run on expo ios

```
yarn example ios
```

## [Example1](./example/src/Example1.tsx) (Nesting)

It supports both reverse and forward nesting.

## [Example2](./example/src/Example2.tsx) ([react-native-reanimated-carousel](https://github.com/dohooo/react-native-reanimated-carousel))

It can also be used with containers that do not have the `onViewableItemsChanged` and renderItem props.

```js
import type { ViewToken } from 'react-native';
import { observe } from 'react-native-observable-list';
import Carousel, {
  type TCarouselProps,
} from 'react-native-reanimated-carousel';

function ViewableCarousel<T>(
  props: TCarouselProps<T> & {
    onViewableItemsChanged?: ({
      changed,
      viewableItems,
    }: {
      changed: ViewToken[];
      viewableItems: ViewToken[];
    }) => void;
  }
) {
  return (
    <Carousel
      {...props}
      onProgressChange={(offsetProgress: number, absoluteProgress: number) => {
        const index = Math.floor(absoluteProgress);
        const item = props.data[index];
        props.onViewableItemsChanged?.({
          changed: [],
          viewableItems: [
            { item, index, isViewable: true, key: String(index) },
          ],
        });
        props.onProgressChange?.(offsetProgress, absoluteProgress);
      }}
    />
  );
}

const ObservableCarousel = observe(ViewableCarousel);
```

## [Example3](./example/src/Example3.tsx) (FlashList)

It can also be used with `FlashList`, which offers a similar interface to `FlatList`.

`FlashList` can recycle the cells of both lists. You do not need a `key` to prevent that. As in every `FlashList`, pass `extraData` if the inner `renderItem` uses something that is not in the inner `data`, such as the index of the row. Otherwise the inner list may not render its cells again.

```js
import { observe } from 'react-native-observable-list';
import { FlashList } from '@shopify/flash-list';

const ObservableFlatList = observe(FlashList);

const Example3 = () => {
  return (
    <ObservableFlatList
      // ...
      renderItem={({ index: outerIndex }) => {
        return (
          <ObservableFlatList
            extraData={outerIndex} // if `renderItem` uses it
            // ...
          />
        );
      }}
    />
  );
};
```

## [Example4](./example/src/Example4.tsx) (Detect First Item)

The callback function registered with the useIsFirst hook is triggered when the first item changes. The example app uses the [`IsFirst`](#isfirst) component, which wraps this hook.

```js
import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { observe, useIsFirst } from 'react-native-observable-list';

const ObservableFlatList = observe(FlatList);

const Item = ({
  color,
  onFirst,
  height = 500,
}: {
  color: string;
  onFirst: () => void;
  height?: number;
}) => {
  useIsFirst(() => {
    onFirst();
  }, [color]);

  return <View style={{ backgroundColor: color, height }} />;
};

const data = ['blue', 'yellow', 'green', 'orange'];

const Example4 = () => {
  const [first, setFirst] = useState<string | undefined>(undefined);
  return (
    <ObservableFlatList
      data={data}
      renderItem={({ item: color }) => {
        return (
          <Item
            color={color}
            onFirst={() => {
              setFirst(color);
            }}
          />
        );
      }}
    />
  );
};
```

## [key](./src/utils.ts)

This `key` identifies an item of the list. It is not the `key` prop of React, which this library does not need.

If a `keyExtractor` is provided, its return value is used as the `key` to store visibility status. It is called with `(item, index)`, the same contract as `FlatList`.

Without a `keyExtractor`, keys are extracted with the same rules as FlatList's default key extractor: `item.key` if present, then `item.id`, then `String(index)`. An item that is identified by its index is the same item for `observe` as any other one that takes its place later. If your `data` can change, give the items an `id` or use a `keyExtractor`.

Keys must be unique within the whole list, because items with the same key are tracked as one item. In a `SectionList`, this includes items of different sections.

## Known Issue

### Visibility Judgment

`FlatList` considers an item component as non-existent if it doesn't occupy space (e.g., `<View />`), even if the component is within the viewport.

On the other hand, `FlashList` considers an item as existent as long as it is within the viewport, even if it doesn't occupy space.

```js
const Item = ({ id }: any) => {
  useInViewPort(() => {
    console.log(`${id} mount !!`);
    return () => {
      console.log(`${id} unmount !!`); // executed on FlatList
    };
  }, [id]);

  const [hide, setHide] = useState(false);

  useEffect(() => {
    setTimeout(() => {
      setHide(true);
    }, 1000);
  }, []);

  if (hide) return <View />;
  return <View style={{ width: 10, height: 10 }} />;
};
```

The cleanup function of `useInViewPort` is for items that leave the viewport, not for unmounting. If a component unmounts while its item is visible, for example because you removed the item from `data`, the cleanup function usually does not run. It only runs if the list reports the change before React has finished unmounting, and it never runs later. To clean something up on unmount, use `useEffect`.

### Recycled Cells

`FlashList` gives the cell of an item that scrolled away to another item, sometimes before it reports that the first item left. The first item then leaves right before its cell changes, so you do not need a `key` to prevent recycling. When the cleanup function runs, the refs and effects of the component still belong to the first item. If it throws an error at this moment, the error is logged with `console.error`, because React would unmount the list otherwise.

The cleanup function cannot use an object that the component has already released while rendering the next item. This happens with `expo-video` up to Expo SDK 54: `useVideoPlayer` releases the previous player as soon as its source changes, so `player.pause()` in the cleanup function throws an error. Keep one player per cell instead, and give it the source of the current item.

```js
const Player = ({ url }) => {
  const player = useVideoPlayer(null);

  // Before `useInViewPort`, because effects run in this order.
  useEffect(() => {
    player.replace(url);
  }, [player, url]);

  useInViewPort(() => {
    player.play();
    return () => {
      player.pause();
    };
  }, [player]);

  return <VideoView player={player} style={{ height: 300 }} />;
};
```

### Observable Lists Must Connect to the Root

I will define the component wrapped with `observe` as `Observable List`.

All lists up to the root of the item where the `useInViewPort` hook is used must be Observable Lists.

If the nested list is not an Observable List, its items will not be properly tracked.

In the example below, when the inner FlatList becomes visible on the screen, it is considered that all of its items are being in the viewport.

```js
const Example1 = () => {
  return (
    <ObservableFlatList
      style={styles.container}
      data={outerData}
      ListHeaderComponent={<View style={styles.header} />}
      renderItem={({ index: outerIndex }) => {
        if (outerIndex % 10) return <TrackableItem label={`${outerIndex}`} />;
        return (
          <FlatList // not allowed
            data={innerData}
            horizontal
            renderItem={({ index: innerIndex }) => {
              return (
                <TrackableItem
                  width={100}
                  label={`${outerIndex}-${innerIndex}`}
                />
              );
            }}
          />
        );
      }}
    />
  );
};
```

A list inside `ListHeaderComponent`, `ListFooterComponent` or `ListEmptyComponent` is not in an item of the outer list, so it is tracked like a list next to the outer one. Its items enter even if the outer list has not scrolled to it yet, and they do not leave when the outer list scrolls it off the screen. `observeEnabled` of the outer list still applies to it.

### Changing `data`

`observe` only knows what the list reports through `onViewableItemsChanged`, and lists do not always report a change of `data` the way you might expect.

- `FlashList` reports nothing while the visible indexes stay the same, for example when you replace the visible items with others. `FlatList` reports nothing when you empty it and fill it with the same items again. With `getItemLayout`, it reports nothing either when the visible items only change their order. If the list stays silent, `observe` looks up in the cells which items the list shows now. This also works if your component filters or sorts the `data` before it passes the items to the list. Your own `onViewableItemsChanged` is not called for this.
- The list gets the time to report by itself first, so new items enter a moment after such a change: usually after twice the `minimumViewTime` in the `viewabilityConfig` prop, or after 500 ms if you do not set it. If the `minimumViewTime` is shorter than 200 ms, they enter after 200 ms plus that time. `observe` does not know a `viewabilityConfig` that your own component sets for its list. Pass the same one to the observed component as a prop, or items may enter too early.
- `observe` finds the cells by the `index` that `renderItem` receives. If your own component passes another `index` than the one in its reports, `observe` waits for the next report instead. If your component reports which page it shows, like the carousel in Example2, use the index as the `key` in its reports. `observe` then looks up which item is on that page now.
- `FlashList` 2 does not call `renderItem` again for an item that only moves to another index. `observe` makes it do so when the `data` prop changes. For a component that filters or sorts, this happens with every new `data` array, so pass the same array while its items stay the same. If the component also filters or sorts by something else, such as a `sortBy` prop or its own state, pass that value to `FlashList` as `extraData`. Otherwise `observe` notices items that only moved with the next report.
- `FlatList` and `SectionList` measure an item again when it moves, for example because you add items above it or change the order, and leave it out of their reports until then. Visible items can therefore leave and enter again. This does not happen with `getItemLayout`.
- A `SectionList` with `getItemLayout` reports nothing when the visible items only change their order. `useIsFirst` then does not notice the new first item until the next report, usually when the user scrolls.
- `FlashList` without a `keyExtractor` moves the visible items to other cells when you add items above them. The visible items leave and enter again. This does not happen with a `keyExtractor`.

### `viewabilityConfigCallbackPairs`

`FlatList` throws an error if it receives both `onViewableItemsChanged` and `viewabilityConfigCallbackPairs`. `observe` always passes `onViewableItemsChanged`, so you cannot use `viewabilityConfigCallbackPairs` with an observed `FlatList`. Use `viewabilityConfig` and `onViewableItemsChanged` instead.

### Sticky

`FlatList` excludes items that start being managed as Sticky Headers from `viewableItems`.

Because of this, even if an item with the sticky property is visible on the screen, it may be perceived as gone.

`FlashList` duplicates sticky items and overlaps them.

Because of this, items may appear twice and be perceived as disappearing.

### useIsFirst in FlashList

In FlashList, sticky items are duplicated and overlaid with an absolute position.

This may cause state changes to not function properly. As a result, [`Example 4`](./example/src/Example4.tsx) will not work when using `FlashList`.

Additionally, since sticky headers in `FlashList` are treated as items outside of the list, any item being tracked as the first header will be considered "first" once it scrolls up by the height of the sticky header.

## License

MIT

---

Made with [create-react-native-library](https://github.com/callstack/react-native-builder-bob)
