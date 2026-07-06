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

`useInViewPort`와 `useIsFirst`의 선택적 `deps` 배열은 `useEffect`의 의존성 배열과 다르게 동작합니다. `deps`가 변경되면 콜백이 실행되는 것이 아니라 재등록됩니다. 등록된 콜백이 최신 값을 캡처한 새 콜백으로 교체될 뿐이고, 실행 시점은 여전히 뷰포트 진입/이탈 이벤트가 결정합니다.

`observe`로 새로 만들어진 컴포넌트에는 `observeEnabled`(선택, 기본값 true) 속성이 추가됩니다.

> `$$enabled`는 deprecated 되었습니다. `observeEnabled`가 설정되지 않은 경우 fallback으로 여전히 동작하지만, 향후 메이저 릴리스에서 제거될 예정입니다.

```js
import { FlatList } from 'react-native';
import { observe, useInViewPort } from 'react-native-observable-list';
import { useIsFocused } from '@react-navigation/native';

const ObservableFlatList = observe(FlatList);

const data = Array.from({ length: 100 });

const Item = ({ id }) => {
  // deps가 변경될 때마다 콜백이 다시 등록됩니다.
  // clean은 아이템이 뷰포트를 벗어날 때 실행됩니다. (unmount 시점이 아님)
  useInViewPort(() => {
    console.log(`id: ${id} is visible.`);

    return () => {
      console.log(`id: ${id} has been hidden.`);
    };
  }, []);
  return <View style={{ height: 100 }} />;
};

const App = () => {
  const isFocused = useIsFocused();
  return (
    <ObservableFlatList
      observeEnabled={isFocused} // 필요한 경우
      data={data}
      renderItem={() => <Item />}
    />
  );
};
```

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

내부적으로 `Observer`는 두 콜백을 ref에 보관하고 `useInViewPort(wrapper, [])`로 안정된 래퍼 하나만 등록합니다. `deps`가 `[]`로 고정되어 있으므로 리렌더로 콜백 prop identity가 바뀌어도 재등록(교체)이 일어나지 않습니다. 실행 시점은 오직 뷰포트 진입/이탈 이벤트가 결정하고, 실행 시점에는 항상 최신 콜백이 사용됩니다. 진입 시 반환된 값은 사이클 단위로 캡처되어 이탈 시 최신 `onOutOfViewPort`에 전달됩니다.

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
          viewableItems: [{ item, index, isViewable: true, key: undefined }],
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

이 경우 재활용(recycling)을 방지하기 위해 내부 리스트에 `key`를 사용해야 합니다.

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
            key={`inner-list-${outerIndex}`} // 재활용 금지 !!
            // ...
          />
        );
      }}
    />
  );
};
```

## [Example4](./example/src/Example4.tsx) (첫 번째 아이템 감지)

`useIsFirst` 훅으로 등록한 콜백 함수는 첫 번째 아이템이 변경될 때 실행됩니다.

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

## [key](./src/observe.tsx#310-L312)

`keyExtractor`가 제공되면 그 반환값이 가시성 상태를 저장하는 `key`로 사용됩니다. `FlatList`와 동일하게 `(item, index)` 형태로 호출됩니다.

`keyExtractor`가 없으면 FlatList의 기본 key 추출과 동일한 규칙으로 key를 추출합니다. `item.key`가 있으면 그 값, 없으면 `item.id`, 둘 다 없으면 `String(index)`가 사용됩니다.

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
  });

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

따라서 useInViewPort의 cleanup 함수는 unmount 시 실행되도록 설계되지 않았지만, 상황에 따라 unmount 중에 실행될 수도 있습니다.

### 타입 캐스팅

`observeEnabled` 속성을 추가하기 위해 입력 타입을 직접 캐스팅할 수 없었습니다.

다양한 캐스팅 방법을 시도했지만 `FlatList`와 `FlashList` 모두 아이템 타입을 추론하지 못했습니다.

결국 [props에서 아이템 타입을 사용하는 속성을 오버라이드](./src/observe.tsx#L352-L392)해야 했습니다.

따라서 `FlatList`를 감쌀 때는 문제가 없지만, 커스텀 컴포넌트(예: [`Example2`](#example2-react-native-reanimated-carousel))를 감싸면 `getItemLayout`, `CellRendererComponent`, `getItemType` 같은 새로 추가된 속성이 새로 만들어진 컴포넌트에서 인식될 수 있습니다.

`Example2`처럼 원본 컴포넌트에 동일한 속성이 있는지 확인하고 필요에 따라 오버라이드해야 할 수 있습니다.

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
