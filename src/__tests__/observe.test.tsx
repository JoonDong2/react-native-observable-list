// deps 변경이 콜백 실행 시점에 영향을 주지 않는지 검증하는 통합 테스트
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { observe, useInViewPort, useIsFirst } from '../index';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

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

const InViewPortItem = ({ id, dep, log }: any) => {
  useInViewPort(() => {
    log.push(`run:${id}:${dep}`);
    return () => {
      log.push(`clean:${id}:${dep}`);
    };
  }, [dep]);
  return null;
};

describe('useInViewPort deps behavior', () => {
  const ui = (log: string[], dep: number, data: string[] = ['a']) => (
    <ObservableList
      data={data}
      renderItem={({ item }: any) => (
        <InViewPortItem id={item} dep={dep} log={log} />
      )}
    />
  );

  test('deps change while visible does not re-execute the callback', () => {
    const log: string[] = [];
    let renderer!: ReactTestRenderer;

    act(() => {
      renderer = create(ui(log, 0));
    });
    expect(log).toEqual([]);

    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['run:a:0']);

    act(() => renderer.update(ui(log, 1)));
    expect(log).toEqual(['run:a:0']);

    // The registration must survive viewability ticks after the swap.
    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['run:a:0']);

    // The clean pairs with the callback that actually executed.
    act(() => listProps.onViewableItemsChanged(viewable()));
    expect(log).toEqual(['run:a:0', 'clean:a:0']);

    // The swapped-in callback is used from the next enter.
    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['run:a:0', 'clean:a:0', 'run:a:1']);
  });

  test('deps change while hidden only swaps the pending callback', () => {
    const log: string[] = [];
    let renderer!: ReactTestRenderer;

    act(() => {
      renderer = create(ui(log, 0));
    });
    act(() => renderer.update(ui(log, 1)));
    expect(log).toEqual([]);

    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['run:a:1']);
  });

  test('repeated deps changes between events keep a single registration', () => {
    const log: string[] = [];
    let renderer!: ReactTestRenderer;

    act(() => {
      renderer = create(ui(log, 0));
    });
    act(() => listProps.onViewableItemsChanged(viewable('a')));
    act(() => renderer.update(ui(log, 1)));
    act(() => renderer.update(ui(log, 2)));
    expect(log).toEqual(['run:a:0']);

    act(() => listProps.onViewableItemsChanged(viewable('a')));
    act(() => listProps.onViewableItemsChanged(viewable()));
    expect(log).toEqual(['run:a:0', 'clean:a:0']);

    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['run:a:0', 'clean:a:0', 'run:a:2']);
  });

  test('clean still does not run on unmount', () => {
    const log: string[] = [];
    let renderer!: ReactTestRenderer;

    act(() => {
      renderer = create(ui(log, 0));
    });
    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['run:a:0']);

    act(() => renderer.update(ui(log, 0, [])));
    act(() => listProps.onViewableItemsChanged(viewable()));
    expect(log).toEqual(['run:a:0']);
  });
});

describe('observeEnabled', () => {
  const ui = (log: string[], data: string[], enabled: boolean, dep = 0) => (
    <ObservableList
      data={data}
      observeEnabled={enabled}
      renderItem={({ item }: any) => (
        <InViewPortItem id={item} dep={dep} log={log} />
      )}
    />
  );

  test('registration and deps change never execute while disabled', () => {
    const log: string[] = [];
    let renderer!: ReactTestRenderer;

    act(() => {
      renderer = create(ui(log, ['a'], false));
    });
    act(() => listProps.onViewableItemsChanged(viewable('a', 'b')));
    expect(log).toEqual([]);

    // 'b' mounts while its key is already viewable: must not run.
    act(() => renderer.update(ui(log, ['a', 'b'], false)));
    expect(log).toEqual([]);

    // deps change while visible and disabled: must not run.
    act(() => renderer.update(ui(log, ['a', 'b'], false, 1)));
    expect(log).toEqual([]);

    // Enabling consumes the pending callbacks of visible items.
    act(() => renderer.update(ui(log, ['a', 'b'], true, 1)));
    expect(log).toEqual(['run:a:1', 'run:b:1']);
  });
});

const IsFirstItem = ({ id, dep, log }: any) => {
  useIsFirst(() => {
    log.push(`first:${id}:${dep}`);
    return () => {
      log.push(`unfirst:${id}:${dep}`);
    };
  }, [dep]);
  return null;
};

describe('useIsFirst deps behavior', () => {
  test('fires on first-item transitions, not on deps changes', () => {
    const log: string[] = [];
    let renderer!: ReactTestRenderer;
    const ui = (dep: number) => (
      <ObservableList
        data={['a', 'b']}
        renderItem={({ item }: any) => (
          <IsFirstItem id={item} dep={dep} log={log} />
        )}
      />
    );

    act(() => {
      renderer = create(ui(0));
    });
    act(() => listProps.onViewableItemsChanged(viewable('a', 'b')));
    expect(log).toEqual(['first:a:0']);

    // deps change while 'a' is the first item: must not fire again.
    act(() => renderer.update(ui(1)));
    expect(log).toEqual(['first:a:0']);

    act(() => listProps.onViewableItemsChanged(viewable('b')));
    expect(log).toEqual(['first:a:0', 'unfirst:a:0', 'first:b:1']);
  });
});
