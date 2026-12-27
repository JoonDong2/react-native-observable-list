# react-native-observable-list

[English](./README.md) | [한국어](./README.ko.md)

이 라이브러리는 브라우저의 IntersectionObserver API를 대체하기 위해 개발되었습니다.

`({viewableItems: ViewToken[]}) => void` 타입의 `onViewableItemsChanged` 콜백과 `({item: ItemT, index: number}) => React.ReactElement` 타입의 `renderItem` 속성을 제공하는 리스트에 아이템 추적 기능을 제공합니다.

- 중첩 ([Example1](#example1-중첩))

- FlashList ([Example3](#example3-flashlist))

- 기타 컨테이너 ([Example2](#example2-react-native-reanimated-carousel))

- 첫 번째 아이템 감지 ([Example4](#example4-첫-번째-아이템-감지))

## demo1 (`useInViewPort`, Example 1-3)

![demo1](./demo-useInViewPort.gif)

## demo2 (`useIsFirst`, Example 4)

![demo2](./demo-useIsFirst.gif)

## 설치

```sh
npm install react-native-observable-list
```

## 사용법

아이템 내부 어디에서든 `useInViewPort` 훅을 사용해 아이템이 뷰포트에 들어오거나 나갈 때 실행될 이벤트 핸들러를 등록할 수 있습니다.

`useInViewPort`와 `useIsFirst`의 선택적 `deps` 배열은 `useEffect`의 의존성 배열과 다르게 동작합니다. `deps`가 변경되면 콜백이 실행되는 것이 아니라 재등록됩니다. 등록된 콜백이 최신 값을 캡처한 새 콜백으로 교체될 뿐이고, 실행 시점은 여전히 뷰포트 진입/이탈 이벤트가 결정합니다. `deps`를 생략하면 `[]`를 넘긴 것과 같아서 첫 렌더링의 콜백이 계속 사용됩니다. 따라서 콜백이 사용하는 값은 모두 `deps`에 넣어야 합니다.

`observe`로 새로 만들어진 컴포넌트에는 `observeEnabled`(선택, 기본값 true) 속성이 추가됩니다. 나머지 속성은 원래 리스트와 같고, TypeScript가 `data`에서 아이템 타입을 추론하는 것도 그대로입니다.

> `$$enabled`는 deprecated 되었습니다. `observeEnabled`가 설정되지 않은 경우 fallback으로 여전히 동작하지만, 향후 메이저 릴리스에서 제거될 예정입니다.

```js
import { FlatList, View } from 'react-native';
import { observe, useInViewPort } from 'react-native-observable-list';
import { useIsFocused } from '@react-navigation/native';

const ObservableFlatList = observe(FlatList);

const data = Array.from({ length: 100 }, (_, i) => i);

const Item = ({ id }) => {
  // deps가 변경될 때마다 콜백이 다시 등록됩니다.
  // clean은 아이템이 뷰포트를 벗어날 때 실행됩니다. (unmount 시점이 아님)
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
      observeEnabled={isFocused} // 필요한 경우
      data={data}
      renderItem={({ item }) => <Item id={item} />}
    />
  );
};
```

## useIsInViewPort

`useIsInViewPort`는 아이템이 뷰포트 안에 있는 동안 `true`, 그 외에는 `false`인 boolean 상태를 반환합니다. 값이 바뀔 때마다 컴포넌트가 다시 렌더링됩니다.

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

리스트는 보이는 아이템을 렌더링 이후에 알려 주므로 첫 렌더링에서는 항상 `false`입니다. 재활용된 `FlashList` 셀에 들어온 다음 아이템도 `false`로 시작합니다. 아이템이 들어오거나 나갈 때 무언가를 실행하기만 하면 된다면, 컴포넌트를 다시 렌더링하지 않는 `useInViewPort`를 사용하세요.

## Observer

`Observer`는 훅을 직접 호출할 수 없는 위치에서 컴포넌트로 감싸 사용하는 `useInViewPort` 래퍼입니다. 단일 child를 그대로 반환하며(`React.Children.only`로 강제), 두 개의 콜백을 받습니다.

- `onInViewPort: () => T` (필수): 아이템이 뷰포트에 들어올 때 실행됩니다.
- `onOutOfViewPort?: (value: T) => void` (선택): 아이템이 뷰포트를 벗어날 때 실행되며, 같은 진입/이탈 사이클에서 `onInViewPort`가 반환한 값을 인자로 받습니다. 제네릭 `T`로 두 시그니처가 연결됩니다. 예를 들어 `onInViewPort={() => Date.now()}`이면 `onOutOfViewPort`의 인자는 `number`로 추론됩니다.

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
          onInViewPort={() => Date.now()} // 진입 시 실행
          onOutOfViewPort={(enteredAt) => {
            // 이탈 시 진입 때 반환한 값과 함께 실행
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

내부적으로 `Observer`는 두 콜백을 ref에 보관하고 `useInViewPort(wrapper, [])`로 안정된 래퍼 하나만 등록합니다. `deps`가 `[]`로 고정되어 있으므로 리렌더로 콜백 prop identity가 바뀌어도 재등록(교체)이 일어나지 않습니다. 실행 시점은 오직 뷰포트 진입/이탈 이벤트가 결정하고, 실행 시점에는 항상 최신 콜백이 사용됩니다. 진입 시 반환된 값은 사이클 단위로 캡처되어 이탈 시 최신 `onOutOfViewPort`에 전달됩니다. 재활용된 `FlashList` 셀에서는 새로 들어온 아이템이 아니라 나간 아이템의 콜백이 실행됩니다.

즉 `useInViewPort`의 `deps`가 [`useEffect`와 다르게 동작](#사용법)하는 것(변경 시 실행이 아니라 교체)에서 한 걸음 더 나아가, `Observer`는 관리할 `deps` 자체가 없는 형태입니다.

## IsFirst

`IsFirst`는 훅을 직접 호출할 수 없는 위치에서 컴포넌트로 감싸 사용하는 `useIsFirst` 래퍼입니다. 단일 child를 그대로 반환하며(`React.Children.only`로 강제), 콜백 하나를 받습니다.

- `onFirst: () => void` (필수): 아이템이 첫 번째로 보이는 아이템이 될 때 실행됩니다.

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
            console.log(`${color}가 첫 번째로 보이는 아이템이 되었습니다.`);
          }}
        >
          <View style={{ backgroundColor: color, height: 500 }} />
        </IsFirst>
      )}
    />
  );
};
```

내부적으로 `IsFirst`는 콜백을 ref에 보관하고 `useIsFirst(wrapper, [])`로 안정된 래퍼 하나만 등록합니다. [`Observer`](#observer)와 동일한 구조로, 리렌더로 콜백 prop identity가 바뀌어도 재등록이 일어나지 않고, 첫 번째 아이템 전환 시점에는 항상 최신 콜백이 실행됩니다.

## 예제

의존성 설치

```
yarn install
```

expo android에서 실행

```
yarn example android
```

expo ios에서 실행

```
yarn example ios
```

## [Example1](./example/src/Example1.tsx) (중첩)

역방향과 정방향 중첩을 모두 지원합니다.

## [Example2](./example/src/Example2.tsx) ([react-native-reanimated-carousel](https://github.com/dohooo/react-native-reanimated-carousel))

`onViewableItemsChanged`와 `renderItem` props가 없는 컨테이너에도 사용할 수 있습니다.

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

`FlatList`와 유사한 인터페이스를 제공하는 `FlashList`에도 사용할 수 있습니다.

`FlashList`가 두 리스트의 셀을 재활용해도 됩니다. 재활용을 막으려고 `key`를 줄 필요가 없습니다. 다만 내부 리스트의 `renderItem`이 행의 index처럼 내부 리스트의 `data`에 없는 값을 사용하면, 모든 `FlashList`에서 그렇듯 그 값을 `extraData`로 전달하세요. 그러지 않으면 내부 리스트가 셀을 다시 렌더링하지 않을 수 있습니다.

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
            extraData={outerIndex} // `renderItem`이 사용하는 경우
            // ...
          />
        );
      }}
    />
  );
};
```

## [Example4](./example/src/Example4.tsx) (첫 번째 아이템 감지)

`useIsFirst` 훅으로 등록한 콜백 함수는 첫 번째 아이템이 변경될 때 실행됩니다. 예제 앱은 이 훅을 감싼 [`IsFirst`](#isfirst) 컴포넌트를 사용합니다.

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

여기서 말하는 `key`는 리스트의 아이템을 구분하는 값입니다. React의 `key` prop이 아니며, 이 라이브러리를 사용하는 데 React의 `key` prop은 필요하지 않습니다.

`keyExtractor`가 제공되면 그 반환값이 가시성 상태를 저장하는 `key`로 사용됩니다. `FlatList`와 동일하게 `(item, index)` 형태로 호출됩니다.

`keyExtractor`가 없으면 FlatList의 기본 key 추출과 동일한 규칙으로 key를 추출합니다. `item.key`가 있으면 그 값, 없으면 `item.id`, 둘 다 없으면 `String(index)`가 사용됩니다. index로 구분되는 아이템의 자리에 나중에 다른 아이템이 들어오면, `observe`는 두 아이템을 같은 아이템으로 봅니다. `data`가 바뀔 수 있는 리스트라면 아이템에 `id`를 넣거나 `keyExtractor`를 사용하세요.

key가 같은 아이템은 하나의 아이템으로 추적되므로, key는 리스트 전체에서 겹치지 않아야 합니다. `SectionList`에서는 서로 다른 섹션의 아이템끼리도 key가 겹치면 안 됩니다.

## 알려진 이슈

### 가시성 판정

`FlatList`는 아이템 컴포넌트가 공간을 차지하지 않으면(예: `<View />`) 뷰포트 안에 있어도 존재하지 않는 것으로 간주합니다.

반면 `FlashList`는 아이템이 공간을 차지하지 않아도 뷰포트 안에 있으면 존재하는 것으로 간주합니다.

```js
const Item = ({ id }: any) => {
  useInViewPort(() => {
    console.log(`${id} mount !!`);
    return () => {
      console.log(`${id} unmount !!`); // FlatList에서는 실행됩니다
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

`useInViewPort`의 cleanup 함수는 아이템이 뷰포트를 벗어날 때를 위한 것이며, unmount를 위한 것이 아닙니다. 아이템이 보이는 동안 컴포넌트가 unmount되면(예: `data`에서 그 아이템을 지웠을 때) cleanup 함수는 보통 실행되지 않습니다. React가 unmount를 끝내기 전에 리스트가 변화를 알린 경우에만 실행되며, 그 뒤에는 실행되지 않습니다. unmount될 때 정리할 것이 있으면 `useEffect`를 사용하세요.

### 재활용되는 셀

`FlashList`는 스크롤되어 사라진 아이템의 셀을 다른 아이템에 넘겨주는데, 이전 아이템이 나갔다고 알리기 전에 넘겨주기도 합니다. 이때 이전 아이템은 셀이 바뀌기 직전에 이탈하므로, 재활용을 막으려고 `key`를 줄 필요가 없습니다. cleanup 함수가 실행되는 시점에는 컴포넌트의 ref와 effect가 아직 이전 아이템의 것입니다. 이 시점에 cleanup 함수가 에러를 던지면 그 에러는 `console.error`로 기록됩니다. 그대로 두면 React가 리스트를 unmount하기 때문입니다.

컴포넌트가 다음 아이템을 렌더링하면서 이미 해제한 객체는 cleanup 함수에서 사용할 수 없습니다. Expo SDK 54까지의 `expo-video`가 이런 경우입니다. `useVideoPlayer`가 source가 바뀌는 즉시 이전 player를 해제하므로, cleanup 함수에서 `player.pause()`를 호출하면 에러가 발생합니다. 대신 셀마다 player를 하나만 두고, 현재 아이템의 source를 그 player에 넣으세요.

```js
const Player = ({ url }) => {
  const player = useVideoPlayer(null);

  // effect는 선언한 순서대로 실행되므로 `useInViewPort`보다 먼저 선언합니다.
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

### Observable List는 루트까지 연결되어야 합니다

`observe`로 감싼 컴포넌트를 `Observable List`라고 정의하겠습니다.

`useInViewPort` 훅이 사용된 아이템에서 루트에 이르는 모든 리스트는 Observable List여야 합니다.

중첩된 리스트가 Observable List가 아니면 그 아이템들은 제대로 추적되지 않습니다.

아래 예제에서 내부 FlatList가 화면에 보이게 되면 그 안의 모든 아이템이 뷰포트 안에 있는 것으로 간주됩니다.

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
          <FlatList // 허용되지 않음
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

`ListHeaderComponent`, `ListFooterComponent`, `ListEmptyComponent` 안의 리스트는 바깥 리스트의 아이템 안에 있지 않으므로, 바깥 리스트 옆에 따로 둔 리스트처럼 추적됩니다. 바깥 리스트가 아직 그 위치까지 스크롤되지 않았어도 그 리스트의 아이템은 진입하고, 바깥 리스트를 스크롤해서 화면 밖으로 밀려나도 이탈하지 않습니다. 바깥 리스트의 `observeEnabled`는 그 리스트에도 적용됩니다.

### `data` 변경

`observe`는 리스트가 `onViewableItemsChanged`로 알려 주는 내용만 알 수 있습니다. 그런데 리스트가 `data`의 변경을 항상 예상한 대로 알려 주지는 않습니다.

- `FlashList`는 보이는 아이템을 다른 아이템으로 교체했을 때처럼 보이는 인덱스가 그대로인 동안에는 아무것도 알리지 않습니다. `FlatList`는 비웠다가 같은 아이템으로 다시 채웠을 때 아무것도 알리지 않습니다. `getItemLayout`을 사용하는 `FlatList`는 보이는 아이템의 순서만 바뀌었을 때도 아무것도 알리지 않습니다. 리스트가 알리지 않으면 `observe`는 리스트의 셀에 지금 어떤 아이템이 있는지 확인합니다. 컴포넌트가 `data`를 거르거나 정렬해서 리스트에 전달해도 이 방법이 동작합니다. 이때 사용자가 전달한 `onViewableItemsChanged`는 호출되지 않습니다.
- `observe`는 리스트가 스스로 알릴 시간을 먼저 줍니다. 그래서 새 아이템은 변경 직후가 아니라 조금 뒤에 진입합니다. 보통은 `viewabilityConfig` prop에 지정한 `minimumViewTime`의 두 배가 지나면 진입하며, `minimumViewTime`을 지정하지 않았으면 500ms가 걸립니다. `minimumViewTime`이 200ms보다 짧으면 200ms에 그 시간을 더한 만큼 걸립니다. 직접 만든 컴포넌트가 리스트의 `viewabilityConfig`를 스스로 정하면 `observe`는 그 값을 알 수 없습니다. 이때는 `observe`로 감싼 컴포넌트에도 같은 `viewabilityConfig`를 prop으로 전달하세요. 전달하지 않으면 아이템이 너무 일찍 진입할 수 있습니다.
- `observe`는 `renderItem`이 받는 `index`로 셀을 찾습니다. 직접 만든 컴포넌트가 `onViewableItemsChanged`로 알리는 `index`와 다른 `index`를 `renderItem`에 전달하면, `observe`는 셀을 찾지 않고 다음 알림을 기다립니다. 컴포넌트가 Example2의 캐러셀처럼 지금 보여 주는 페이지를 알린다면, 알림의 `key`에 인덱스를 넣으세요. 그러면 `observe`는 그 페이지에 지금 어떤 아이템이 있는지 확인합니다.
- `FlashList` 2는 다른 인덱스로 옮겨지기만 한 아이템에 대해서는 `renderItem`을 다시 호출하지 않습니다. `observe`는 `data` prop이 바뀌면 `FlashList` 2가 `renderItem`을 다시 호출하게 합니다. 아이템을 거르거나 정렬하는 컴포넌트에서는 새 `data` 배열을 받을 때마다 이 호출이 일어나므로, 아이템이 그대로인 동안에는 같은 배열을 전달하세요. 컴포넌트가 `sortBy` prop이나 자신의 state 같은 다른 값에 따라서도 아이템을 거르거나 정렬하면, 그 값을 `FlashList`에 `extraData`로 전달하세요. 전달하지 않으면 `observe`는 옮겨지기만 한 아이템을 다음 알림이 올 때 알아차립니다.
- `FlatList`와 `SectionList`는 보이는 아이템 위에 아이템을 추가하거나 보이는 아이템의 순서를 바꾸면 자리가 바뀐 아이템을 다시 측정하고, 측정이 끝날 때까지 그 아이템을 알림에서 뺍니다. 그래서 보이는 아이템이 이탈했다가 다시 진입할 수 있습니다. `getItemLayout`을 사용하면 이런 일이 생기지 않습니다.
- `getItemLayout`을 사용하는 `SectionList`는 보이는 아이템의 순서만 바뀌면 아무것도 알리지 않습니다. 이때 `useIsFirst`는 다음 알림이 올 때까지(보통 사용자가 스크롤할 때까지) 첫 번째 아이템이 바뀐 것을 알지 못합니다.
- `keyExtractor`가 없는 `FlashList`는 보이는 아이템 위에 아이템을 추가하면 보이는 아이템을 다른 셀로 옮깁니다. 그래서 보이는 아이템이 이탈했다가 다시 진입합니다. `keyExtractor`를 사용하면 이런 일이 생기지 않습니다.

### `viewabilityConfigCallbackPairs`

`FlatList`는 `onViewableItemsChanged`와 `viewabilityConfigCallbackPairs`를 함께 받으면 오류를 던집니다. `observe`는 항상 `onViewableItemsChanged`를 전달하므로, `observe`로 감싼 `FlatList`에는 `viewabilityConfigCallbackPairs`를 사용할 수 없습니다. 대신 `viewabilityConfig`와 `onViewableItemsChanged`를 사용하세요.

### Sticky

`FlatList`는 Sticky Header로 관리되기 시작한 아이템을 `viewableItems`에서 제외합니다.

이 때문에 sticky 속성을 가진 아이템이 화면에 보이는데도 사라진 것으로 인식될 수 있습니다.

`FlashList`는 sticky 아이템을 복제해서 겹쳐 놓습니다.

이 때문에 아이템이 두 번 나타나고 사라진 것으로 인식될 수 있습니다.

### FlashList에서의 useIsFirst

FlashList에서 sticky 아이템은 복제되어 absolute 포지션으로 겹쳐집니다.

이로 인해 상태 변경이 제대로 동작하지 않을 수 있습니다. 그 결과 `FlashList`를 사용하면 [`Example 4`](./example/src/Example4.tsx)가 동작하지 않습니다.

또한 `FlashList`의 sticky header는 리스트 밖의 아이템으로 취급되므로, 첫 번째 header로 추적되는 아이템은 sticky header 높이만큼 위로 스크롤되면 "첫 번째"로 간주됩니다.

## 라이선스

MIT

---

Made with [create-react-native-library](https://github.com/callstack/react-native-builder-bob)
