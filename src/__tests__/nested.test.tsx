// 리스트 안에 있는 리스트가 자신을 담은 행과 바깥 리스트를 따르는지 검증하는 테스트
import React from 'react';
import { render } from '@testing-library/react-native';
import { Item, ObservableList, showItems } from '../__fixtures__/FakeList';

// The outer list has two rows, and only `row1` contains something to track.
const withRow = (row1: React.ReactElement, outerProps?: object) => (
  <ObservableList
    name="outer"
    data={['row1', 'row2']}
    renderItem={({ item }: any) => (item === 'row1' ? row1 : null)}
    {...outerProps}
  />
);

const innerList = (log: string[], props?: object) => (
  <ObservableList
    name="inner"
    data={['x', 'y']}
    renderItem={({ item }: any) => <Item id={item} log={log} />}
    {...props}
  />
);

test('items of a nested list enter and leave together with their row', () => {
  const log: string[] = [];
  render(withRow(innerList(log)));

  showItems('inner', 'x', 'y');
  expect(log).toEqual([]);

  showItems('outer', 'row1');
  expect(log.splice(0)).toEqual(['enter x', 'enter y']);

  showItems('outer', 'row2');
  expect(log.splice(0)).toEqual(['leave x', 'leave y']);

  showItems('outer', 'row1');
  expect(log).toEqual(['enter x', 'enter y']);
});

test('a nested list follows its row after the outer list was disabled and enabled', () => {
  const log: string[] = [];
  const ui = (observeEnabled: boolean) =>
    withRow(innerList(log), { observeEnabled });
  const screen = render(ui(true));
  showItems('outer', 'row1');
  showItems('inner', 'x', 'y');
  expect(log.splice(0)).toEqual(['enter x', 'enter y']);

  screen.update(ui(false));
  expect(log.splice(0)).toEqual(['leave x', 'leave y']);
  screen.update(ui(true));
  expect(log.splice(0)).toEqual(['enter x', 'enter y']);

  showItems('outer', 'row2');
  expect(log.splice(0)).toEqual(['leave x', 'leave y']);
  showItems('outer', 'row1');
  expect(log).toEqual(['enter x', 'enter y']);
});

test('a nested list that was enabled while its row was visible leaves with the row', () => {
  const log: string[] = [];
  const ui = (observeEnabled: boolean) =>
    withRow(innerList(log, { observeEnabled }));
  const screen = render(ui(false));
  showItems('outer', 'row1');
  showItems('inner', 'x', 'y');
  expect(log).toEqual([]);

  screen.update(ui(true));
  expect(log.splice(0)).toEqual(['enter x', 'enter y']);

  showItems('outer', 'row2');
  expect(log).toEqual(['leave x', 'leave y']);
});

test('a nested list that scrolled while the outer list was disabled enters what it shows now', () => {
  const log: string[] = [];
  const ui = (observeEnabled: boolean) =>
    withRow(innerList(log), { observeEnabled });
  const screen = render(ui(true));
  showItems('outer', 'row1');
  showItems('inner', 'x');
  screen.update(ui(false));
  expect(log.splice(0)).toEqual(['enter x', 'leave x']);

  showItems('inner', 'y');
  expect(log).toEqual([]);

  screen.update(ui(true));
  expect(log).toEqual(['enter y']);
});

test('a list two levels deep follows every row above it', () => {
  const log: string[] = [];
  render(
    withRow(
      <ObservableList
        name="middle"
        data={['m1', 'm2']}
        renderItem={({ item }: any) => (item === 'm1' ? innerList(log) : null)}
      />
    )
  );
  showItems('inner', 'x');
  showItems('outer', 'row1');
  expect(log).toEqual([]);

  showItems('middle', 'm1');
  expect(log.splice(0)).toEqual(['enter x']);
  showItems('outer', 'row2');
  expect(log.splice(0)).toEqual(['leave x']);

  // The outer row is still away, so the middle row alone is not enough.
  showItems('middle', 'm2');
  showItems('middle', 'm1');
  expect(log).toEqual([]);

  showItems('outer', 'row1');
  expect(log).toEqual(['enter x']);
});

describe('a list outside the rows of another observable list', () => {
  const carousel = (log: string[]) => (
    <ObservableList
      name="carousel"
      data={['p', 'q']}
      renderItem={({ item }: any) => <Item id={item} log={log} />}
    />
  );

  test.each(['ListHeaderComponent', 'ListFooterComponent'])(
    'is tracked in %s',
    (slot) => {
      const log: string[] = [];
      render(
        <ObservableList
          name="outer"
          data={['row1']}
          renderItem={() => null}
          {...{ [slot]: carousel(log) }}
        />
      );

      showItems('carousel', 'p');
      expect(log.splice(0)).toEqual(['enter p']);
      showItems('carousel', 'q');
      expect(log).toEqual(['enter q', 'leave p']);
    }
  );

  test('is tracked in ListEmptyComponent', () => {
    const log: string[] = [];
    render(
      <ObservableList
        name="outer"
        data={[]}
        renderItem={() => null}
        ListEmptyComponent={carousel(log)}
      />
    );

    showItems('carousel', 'p');
    expect(log).toEqual(['enter p']);
  });

  test('stops when the list around it is disabled', () => {
    const log: string[] = [];
    const ui = (observeEnabled: boolean) => (
      <ObservableList
        name="outer"
        data={['row1']}
        observeEnabled={observeEnabled}
        renderItem={() => null}
        ListHeaderComponent={carousel(log)}
      />
    );
    const screen = render(ui(true));
    showItems('carousel', 'p');
    expect(log.splice(0)).toEqual(['enter p']);

    screen.update(ui(false));
    expect(log).toEqual(['leave p']);
  });

  test('follows the outer row when that list is nested itself', () => {
    const log: string[] = [];
    render(withRow(innerList([], { ListHeaderComponent: carousel(log) })));

    showItems('carousel', 'p');
    expect(log).toEqual([]);

    showItems('outer', 'row1');
    expect(log.splice(0)).toEqual(['enter p']);
    showItems('outer', 'row2');
    expect(log).toEqual(['leave p']);
  });
});

test('a hook in the header of a nested list follows the outer row', () => {
  const log: string[] = [];
  render(
    withRow(
      innerList([], { ListHeaderComponent: <Item id="title" log={log} /> })
    )
  );

  showItems('inner', 'x');
  expect(log).toEqual([]);

  showItems('outer', 'row1');
  expect(log.splice(0)).toEqual(['enter title']);
  showItems('outer', 'row2');
  expect(log).toEqual(['leave title']);
});

test('the hidden copy of an item that a list measures is not tracked', () => {
  const log: string[] = [];
  const row = (
    <ObservableList
      measured
      name="measured"
      data={['m']}
      renderItem={({ target }: any) => {
        const suffix = target === 'Measurement' ? ' (hidden)' : '';
        return (
          <>
            <Item id={`m${suffix}`} log={log} />
            <ObservableList
              name={`inner${suffix}`}
              data={['x']}
              renderItem={() => <Item id={`x${suffix}`} log={log} />}
            />
          </>
        );
      }}
    />
  );
  render(withRow(row));

  showItems('outer', 'row1');
  showItems('measured', 'm');
  showItems('inner', 'x');
  showItems('inner (hidden)', 'x');
  expect(log).toEqual(['enter m', 'enter x']);
});
