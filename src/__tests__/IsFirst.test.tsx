// IsFirst 컴포넌트의 child 패스스루와 latest ref 동작을 검증하는 테스트
import React from 'react';
import { Text } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { observe, IsFirst } from '../index';

let listProps: any;

function FakeList(props: any) {
  listProps = props;
  return (
    <>
      {props.data.map((item: any, index: number) => (
        <React.Fragment key={String(item)}>
          {props.renderItem({ item, index })}
        </React.Fragment>
      ))}
    </>
  );
}

const ObservableList = observe(FakeList as any) as any;

// Each entry is an item, or an [item, index] tuple when the data index
// differs from the position in the event.
const viewable = (...entries: any[]) => ({
  viewableItems: entries.map((entry, position) => {
    const [item, index] = Array.isArray(entry) ? entry : [entry, position];
    return {
      item,
      index,
      key: String(item),
      isViewable: true,
    };
  }),
  changed: [],
});

describe('IsFirst', () => {
  test('renders the single child as-is', () => {
    const screen = render(
      <ObservableList
        data={['a']}
        renderItem={({ item }: any) => (
          <IsFirst onFirst={() => {}}>
            <Text>{`item-${item}`}</Text>
          </IsFirst>
        )}
      />
    );

    expect(screen.getByText('item-a')).toBeTruthy();
  });

  test('runs the latest onFirst on each first-item transition', () => {
    const log: string[] = [];
    const ui = (gen: number) => (
      <ObservableList
        data={['a', 'b']}
        renderItem={({ item }: any) => (
          <IsFirst
            onFirst={() => {
              log.push(`first:${item}:${gen}`);
            }}
          >
            <Text>{item}</Text>
          </IsFirst>
        )}
      />
    );

    const screen = render(ui(0));
    act(() => listProps.onViewableItemsChanged(viewable('a', 'b')));
    expect(log).toEqual(['first:a:0']);

    // New callback identities while 'a' is first: nothing runs.
    screen.update(ui(1));
    expect(log).toEqual(['first:a:0']);

    // The single registration survives viewability ticks after the re-render.
    act(() => listProps.onViewableItemsChanged(viewable('a', 'b')));
    expect(log).toEqual(['first:a:0']);

    // Each first transition runs the latest onFirst.
    act(() => listProps.onViewableItemsChanged(viewable(['b', 1])));
    expect(log).toEqual(['first:a:0', 'first:b:1']);

    act(() => listProps.onViewableItemsChanged(viewable('a', 'b')));
    expect(log).toEqual(['first:a:0', 'first:b:1', 'first:a:1']);
  });

  test('outside an observable list it only renders the child', () => {
    const onFirst = jest.fn();
    const screen = render(
      <IsFirst onFirst={onFirst}>
        <Text>standalone</Text>
      </IsFirst>
    );

    expect(screen.getByText('standalone')).toBeTruthy();
    expect(onFirst).not.toHaveBeenCalled();
  });

  test('throws when multiple children are passed', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      render(
        // @ts-expect-error: IsFirst accepts exactly one child element.
        <IsFirst onFirst={() => {}}>
          <Text>one</Text>
          <Text>two</Text>
        </IsFirst>
      )
    ).toThrow();
    error.mockRestore();
  });
});
