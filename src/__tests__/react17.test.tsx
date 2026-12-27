// useInsertionEffect가 없는 React 17에서도 항목이 추적되는지 검증하는 테스트
import { useLayoutEffect } from 'react';
import { render, screen } from '@testing-library/react-native';
import { observe } from '../index';
import {
  FirstItem,
  Item,
  ObservableList,
  showItems,
} from '../__fixtures__/FakeList';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useInsertionEffect: undefined,
}));

test('items enter and leave, also when their cell is recycled', () => {
  const log: string[] = [];
  const ui = (...data: string[]) => (
    <ObservableList
      recycle
      name="list"
      data={data}
      renderItem={({ item }: any) => (
        <>
          <Item id={item} log={log} />
          <FirstItem id={item} log={log} />
        </>
      )}
    />
  );
  render(ui('a', 'b'));
  showItems('list', 'a');
  expect(log.splice(0)).toEqual(['enter a', 'first a']);

  screen.update(ui('c', 'b'));
  showItems('list', 'c');
  expect(log).toEqual(['leave a', 'not first a', 'enter c', 'first c']);
});

test('a list can report as soon as it is mounted', () => {
  const EagerList = observe(
    ({ data, renderItem, onViewableItemsChanged }: any) => {
      useLayoutEffect(() => {
        const viewableItems = [
          { item: data[0], index: 0, key: '0', isViewable: true },
        ];
        onViewableItemsChanged({ viewableItems, changed: [] });
      });
      return renderItem({ item: data[0], index: 0 });
    }
  ) as any;
  const log: string[] = [];
  render(
    <EagerList
      data={['a']}
      keyExtractor={String}
      renderItem={({ item }: any) => <Item id={item} log={log} />}
    />
  );
  expect(log).toEqual(['enter a']);
});
