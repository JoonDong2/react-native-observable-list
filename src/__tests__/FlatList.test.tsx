// 실제 FlatList가 보내는 이벤트로 항목이 추적되는지, observe가 리스트의 타입을 유지하는지 검증하는 테스트
import type React from 'react';
import {
  Animated,
  FlatList,
  SectionList,
  Text,
  View,
  type FlatListProps,
} from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { observe } from '../index';
import { FirstItem, Item } from '../__fixtures__/FakeList';

const ObservableFlatList = observe(FlatList);

const LENGTH = 100;
const toItems = (...ids: string[]) => ids.map((id) => ({ id }));

// Every item is 100 long, and the list shows 200 of its content.
const list = (
  testID: string,
  props: FlatListProps<{ id: string }> & { observeEnabled?: boolean }
) => (
  <ObservableFlatList
    testID={testID}
    getItemLayout={(_data, index) => ({
      length: LENGTH,
      offset: LENGTH * index,
      index,
    })}
    {...props}
  />
);

const scrollTo = (testID: string, offset: number) => {
  const size = { width: 2 * LENGTH, height: 2 * LENGTH };
  fireEvent(screen.getByTestId(testID), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, ...size } },
  });
  fireEvent.scroll(screen.getByTestId(testID), {
    nativeEvent: {
      contentOffset: { x: offset, y: offset },
      contentSize: { width: 10 * LENGTH, height: 10 * LENGTH },
      layoutMeasurement: size,
    },
  });
};

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

test('items enter and leave while the list scrolls', () => {
  const log: string[] = [];
  render(
    list('list', {
      data: toItems('a', 'b', 'c', 'd'),
      renderItem: ({ item }) => (
        <View>
          <Item id={item.id} log={log} />
          <FirstItem id={item.id} log={log} />
        </View>
      ),
    })
  );

  scrollTo('list', 0);
  expect(log.splice(0)).toEqual(['enter a', 'enter b', 'first a']);

  scrollTo('list', 100);
  expect(log).toEqual(['enter c', 'leave a', 'not first a', 'first b']);
});

test('a list in a row and a list in the header follow the outer list', () => {
  const log: string[] = [];
  const inner = (testID: string, id: string) =>
    list(testID, {
      horizontal: true,
      data: toItems(id),
      renderItem: () => <Item id={id} log={log} />,
    });
  const ui = (observeEnabled: boolean) =>
    list('outer', {
      observeEnabled,
      data: toItems('row1', 'row2', 'row3', 'row4'),
      renderItem: ({ item }) =>
        item.id === 'row1' ? inner('inner', 'in the row') : null,
      ListHeaderComponent: inner('header', 'in the header'),
    });
  render(ui(true));

  scrollTo('header', 0);
  scrollTo('inner', 0);
  expect(log.splice(0)).toEqual(['enter in the header']);
  scrollTo('outer', 0);
  expect(log.splice(0)).toEqual(['enter in the row']);

  screen.update(ui(false));
  expect(log.splice(0).sort()).toEqual([
    'leave in the header',
    'leave in the row',
  ]);
  screen.update(ui(true));
  expect(log.splice(0).sort()).toEqual([
    'enter in the header',
    'enter in the row',
  ]);

  scrollTo('outer', 200);
  expect(log.splice(0)).toEqual(['leave in the row']);
  scrollTo('outer', 0);
  expect(log).toEqual(['enter in the row']);
});

// 타입 수준 검증: jest는 타입을 검사하지 않으므로 이 블록은 yarn typecheck(tsc)로 검증된다.
interface Row {
  id: string;
  title: string;
}

function Carousel<T>(_props: {
  data: T[];
  renderItem: (info: { item: T }) => React.ReactElement;
  onViewableItemsChanged?: () => void;
}) {
  return null;
}

export function typeChecks(rows: Row[], ref: React.RefObject<FlatList<Row>>) {
  const ObservableSectionList = observe(SectionList);
  const ObservableAnimatedList = observe(Animated.FlatList);
  const ObservableCarousel = observe(Carousel);

  // A list whose `item` turned into `any` would accept the missing field.
  const inferred = [
    <ObservableFlatList
      ref={ref}
      observeEnabled
      data={rows}
      // @ts-expect-error: `missing` is not a field of the inferred item type.
      renderItem={({ item }) => <Text key={item.title}>{item.missing}</Text>}
    />,
    <ObservableSectionList
      observeEnabled
      sections={[{ data: rows }]}
      // @ts-expect-error: `missing` is not a field of the inferred item type.
      renderItem={({ item }) => <Text key={item.title}>{item.missing}</Text>}
    />,
    <ObservableAnimatedList
      observeEnabled
      data={rows}
      // @ts-expect-error: `missing` is not a field of the inferred item type.
      renderItem={({ item }) => <Text key={item.title}>{item.missing}</Text>}
    />,
    <ObservableCarousel
      observeEnabled
      data={rows}
      // @ts-expect-error: `missing` is not a field of the inferred item type.
      renderItem={({ item }) => <Text key={item.title}>{item.missing}</Text>}
    />,
  ];

  const deprecatedName = (
    <ObservableFlatList $$enabled data={rows} renderItem={() => null} />
  );

  const rejected = [
    // @ts-expect-error: observeEnabled is a boolean.
    <ObservableFlatList observeEnabled="" data={rows} renderItem={null} />,
    // @ts-expect-error: a misspelled prop is still an error.
    <ObservableFlatList observeEnable data={rows} renderItem={null} />,
    // @ts-expect-error: View takes neither of the props that observe needs.
    observe(View),
    // @ts-expect-error: the component does not take onViewableItemsChanged.
    observe((_props: { renderItem: () => null }) => null),
  ];

  return { inferred, deprecatedName, rejected };
}
