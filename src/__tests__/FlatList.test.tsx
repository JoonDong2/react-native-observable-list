// 실제 FlatList가 보내는 이벤트로 항목이 추적되는지 검증하는 테스트
import { FlatList, View } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { observe } from '../index';
import { FirstItem, Item } from '../__fixtures__/FakeList';

const ObservableFlatList = observe(FlatList) as any;

const LENGTH = 100;
const toItems = (...ids: string[]) => ids.map((id) => ({ id }));

// Every item is 100 long, and the list shows 200 of its content.
const list = (testID: string, props: object) => (
  <ObservableFlatList
    testID={testID}
    getItemLayout={(_data: unknown, index: number) => ({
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
      renderItem: ({ item }: any) => (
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
  expect(log.sort()).toEqual(['enter c', 'first b', 'leave a', 'not first a']);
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
      renderItem: ({ item }: any) =>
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
