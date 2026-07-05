// Observer 컴포넌트의 child 패스스루, 값 전달, latest ref 동작을 검증하는 테스트
import React from 'react';
import { Text } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { observe, Observer } from '../index';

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

const viewable = (...items: any[]) => ({
  viewableItems: items.map((item, index) => ({
    item,
    index,
    key: String(item),
    isViewable: true,
  })),
  changed: [],
});

describe('Observer', () => {
  test('renders the single child as-is', () => {
    const screen = render(
      <ObservableList
        data={['a']}
        renderItem={({ item }: any) => (
          <Observer onInViewPort={() => undefined}>
            <Text>{`item-${item}`}</Text>
          </Observer>
        )}
      />
    );

    expect(screen.getByText('item-a')).toBeTruthy();
  });

  test('passes the enter return value to the same-cycle leave callback', () => {
    const log: string[] = [];
    let counter = 0;
    render(
      <ObservableList
        data={['a']}
        renderItem={() => (
          <Observer
            onInViewPort={() => {
              const value = `v${counter++}`;
              log.push(`in:${value}`);
              return value;
            }}
            onOutOfViewPort={(value) => {
              log.push(`out:${value}`);
            }}
          >
            <Text>item</Text>
          </Observer>
        )}
      />
    );

    act(() => listProps.onViewableItemsChanged(viewable('a')));
    act(() => listProps.onViewableItemsChanged(viewable()));
    expect(log).toEqual(['in:v0', 'out:v0']);

    act(() => listProps.onViewableItemsChanged(viewable('a')));
    act(() => listProps.onViewableItemsChanged(viewable()));
    expect(log).toEqual(['in:v0', 'out:v0', 'in:v1', 'out:v1']);
  });

  test('prop identity changes never execute or re-register callbacks', () => {
    const log: string[] = [];
    const ui = (gen: number) => (
      <ObservableList
        data={['a']}
        renderItem={() => (
          <Observer
            onInViewPort={() => {
              log.push(`in:${gen}`);
              return `v${gen}`;
            }}
            onOutOfViewPort={(value) => {
              log.push(`out:${gen}:received=${value}`);
            }}
          >
            <Text>item</Text>
          </Observer>
        )}
      />
    );

    const screen = render(ui(0));
    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['in:0']);

    // New callback identities while visible: nothing runs.
    screen.update(ui(1));
    expect(log).toEqual(['in:0']);

    // The single registration survives viewability ticks after the re-render.
    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['in:0']);

    // Leave uses the latest leave callback with the value of the cycle
    // captured on enter.
    act(() => listProps.onViewableItemsChanged(viewable()));
    expect(log).toEqual(['in:0', 'out:1:received=v0']);

    // The next enter uses the latest enter callback.
    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['in:0', 'out:1:received=v0', 'in:1']);
  });

  test('enter/leave cycles work without onOutOfViewPort', () => {
    const log: string[] = [];
    render(
      <ObservableList
        data={['a']}
        renderItem={() => (
          <Observer
            onInViewPort={() => {
              log.push('in');
            }}
          >
            <Text>item</Text>
          </Observer>
        )}
      />
    );

    act(() => listProps.onViewableItemsChanged(viewable('a')));
    act(() => listProps.onViewableItemsChanged(viewable()));
    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['in', 'in']);
  });

  test('outside an observable list it only renders the child', () => {
    const onInViewPort = jest.fn(() => 'value');
    const onOutOfViewPort = jest.fn();
    const screen = render(
      <Observer onInViewPort={onInViewPort} onOutOfViewPort={onOutOfViewPort}>
        <Text>standalone</Text>
      </Observer>
    );

    expect(screen.getByText('standalone')).toBeTruthy();
    expect(onInViewPort).not.toHaveBeenCalled();
    expect(onOutOfViewPort).not.toHaveBeenCalled();
  });

  test('throws when multiple children are passed', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      render(
        // @ts-expect-error: Observer accepts exactly one child element.
        <Observer onInViewPort={() => undefined}>
          <Text>one</Text>
          <Text>two</Text>
        </Observer>
      )
    ).toThrow();
    error.mockRestore();
  });
});

// 타입 수준 검증: jest는 babel 변환이라 타입을 검사하지 않으므로 이 블록은
// yarn typecheck(tsc)로 검증된다.
export function typeInferenceChecks() {
  const positive = (
    <Observer
      onInViewPort={() => Date.now()}
      onOutOfViewPort={(value) => {
        // T is inferred as number from the return type of onInViewPort.
        const enteredAt: number = value;
        return enteredAt;
      }}
    >
      <Text>positive</Text>
    </Observer>
  );

  const negative = (
    <Observer
      onInViewPort={() => Date.now()}
      onOutOfViewPort={(value) => {
        // @ts-expect-error: value is the number returned by onInViewPort,
        // not a string. Fails typecheck if the generic link ever breaks.
        const wrong: string = value;
        return wrong;
      }}
    >
      <Text>negative</Text>
    </Observer>
  );

  return [positive, negative];
}
