// deps 변경이 콜백 실행 시점에 영향을 주지 않는지 검증하는 통합 테스트
import React from 'react';
import { act, render } from '@testing-library/react-native';
import { observe, useInViewPort, useIsFirst } from '../index';

let listProps: any;

function FakeList(props: any) {
  listProps = props;
  return (
    <>
      {props.probe}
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
    const screen = render(ui(log, 0));
    expect(log).toEqual([]);

    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['run:a:0']);

    screen.update(ui(log, 1));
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
    const screen = render(ui(log, 0));
    screen.update(ui(log, 1));
    expect(log).toEqual([]);

    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['run:a:1']);
  });

  test('repeated deps changes between events keep a single registration', () => {
    const log: string[] = [];
    const screen = render(ui(log, 0));
    act(() => listProps.onViewableItemsChanged(viewable('a')));
    screen.update(ui(log, 1));
    screen.update(ui(log, 2));
    expect(log).toEqual(['run:a:0']);

    act(() => listProps.onViewableItemsChanged(viewable('a')));
    act(() => listProps.onViewableItemsChanged(viewable()));
    expect(log).toEqual(['run:a:0', 'clean:a:0']);

    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['run:a:0', 'clean:a:0', 'run:a:2']);
  });

  test('clean still does not run on unmount', () => {
    const log: string[] = [];
    const screen = render(ui(log, 0));
    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['run:a:0']);

    screen.update(ui(log, 0, []));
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
    const screen = render(ui(log, ['a'], false));
    act(() => listProps.onViewableItemsChanged(viewable('a', 'b')));
    expect(log).toEqual([]);

    // 'b' mounts while its key is already viewable: must not run.
    screen.update(ui(log, ['a', 'b'], false));
    expect(log).toEqual([]);

    // deps change while visible and disabled: must not run.
    screen.update(ui(log, ['a', 'b'], false, 1));
    expect(log).toEqual([]);

    // Enabling consumes the pending callbacks of visible items.
    screen.update(ui(log, ['a', 'b'], true, 1));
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

describe('keyExtractor', () => {
  test('index-based keyExtractor tracks items independently', () => {
    const log: string[] = [];
    render(
      <ObservableList
        data={['a', 'b']}
        keyExtractor={(_item: any, index: number) => `k${index}`}
        renderItem={({ item }: any) => (
          <InViewPortItem id={item} dep={0} log={log} />
        )}
      />
    );

    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['run:a:0']);

    act(() => listProps.onViewableItemsChanged(viewable()));
    expect(log).toEqual(['run:a:0', 'clean:a:0']);
  });

  test('index-based keyExtractor detects first-item transitions', () => {
    const log: string[] = [];
    render(
      <ObservableList
        data={['a', 'b']}
        keyExtractor={(_item: any, index: number) => `k${index}`}
        renderItem={({ item }: any) => (
          <IsFirstItem id={item} dep={0} log={log} />
        )}
      />
    );

    act(() => listProps.onViewableItemsChanged(viewable('a', 'b')));
    expect(log).toEqual(['first:a:0']);

    act(() => listProps.onViewableItemsChanged(viewable(['b', 1])));
    expect(log).toEqual(['first:a:0', 'unfirst:a:0', 'first:b:0']);
  });

  test('keyExtractor returning undefined falls back to default extraction', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const log: string[] = [];
    render(
      <ObservableList
        data={['a', 'b']}
        keyExtractor={(item: any) => (item === 'a' ? undefined : `k${item}`)}
        renderItem={({ item }: any) => (
          <InViewPortItem id={item} dep={0} log={log} />
        )}
      />
    );

    // 'a' must still be tracked, keyed by the default rule (String(index)).
    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['run:a:0']);

    act(() => listProps.onViewableItemsChanged(viewable()));
    expect(log).toEqual(['run:a:0', 'clean:a:0']);

    // Warned once per list even though undefined was returned repeatedly.
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  test('keyExtractor returning null falls back to default extraction', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const log: string[] = [];
    render(
      <ObservableList
        data={['a', 'b']}
        keyExtractor={() => null}
        renderItem={({ item }: any) => (
          <InViewPortItem id={item} dep={0} log={log} />
        )}
      />
    );

    // Each item is keyed by the default rule, not lumped under one null key.
    act(() => listProps.onViewableItemsChanged(viewable('a')));
    expect(log).toEqual(['run:a:0']);

    act(() => listProps.onViewableItemsChanged(viewable()));
    expect(log).toEqual(['run:a:0', 'clean:a:0']);

    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  test('without keyExtractor, items with the same key are one tracked item', () => {
    const log: string[] = [];
    render(
      <ObservableList
        data={[{ key: 'a' }]}
        renderItem={({ item }: any) => (
          <InViewPortItem id={item.key} dep={0} log={log} />
        )}
      />
    );

    // A fresh object with the same `key` must hit the same tracking bucket.
    act(() => listProps.onViewableItemsChanged(viewable([{ key: 'a' }, 0])));
    expect(log).toEqual(['run:a:0']);

    act(() => listProps.onViewableItemsChanged(viewable()));
    expect(log).toEqual(['run:a:0', 'clean:a:0']);
  });
});

describe('falsy item keys', () => {
  test('useInViewPort tracks an item whose key is 0', () => {
    const log: string[] = [];
    render(
      <ObservableList
        data={[0]}
        renderItem={({ item }: any) => (
          <InViewPortItem id={item} dep={0} log={log} />
        )}
      />
    );

    act(() => listProps.onViewableItemsChanged(viewable(0)));
    expect(log).toEqual(['run:0:0']);

    act(() => listProps.onViewableItemsChanged(viewable()));
    expect(log).toEqual(['run:0:0', 'clean:0:0']);
  });

  test('useIsFirst tracks a first item whose key is 0', () => {
    const log: string[] = [];
    render(
      <ObservableList
        data={[0, 1]}
        renderItem={({ item }: any) => (
          <IsFirstItem id={item} dep={0} log={log} />
        )}
      />
    );

    act(() => listProps.onViewableItemsChanged(viewable(0, 1)));
    expect(log).toEqual(['first:0:0']);

    act(() => listProps.onViewableItemsChanged(viewable([1, 1])));
    expect(log).toEqual(['first:0:0', 'unfirst:0:0', 'first:1:0']);
  });
});

describe('callbacks context value stability', () => {
  // Rendered by FakeList outside any item: it subscribes to the callbacks
  // context (via useInViewPort) and to the item context default value,
  // which is a module constant. So a re-render of this memoized probe can
  // only come from a callbacks context value identity change.
  const Probe = React.memo(function Probe({ log }: { log: string[] }) {
    log.push('render');
    useInViewPort(() => {});
    return null;
  });

  test('wrapper re-render does not re-render a memoized consumer', () => {
    const probeLog: string[] = [];
    const itemLog: string[] = [];
    const ui = (extra: number) => (
      <ObservableList
        data={['a']}
        extra={extra}
        probe={<Probe log={probeLog} />}
        renderItem={({ item }: any) => (
          <InViewPortItem id={item} dep={0} log={itemLog} />
        )}
      />
    );

    const screen = render(ui(0));
    expect(probeLog).toEqual(['render']);

    screen.update(ui(1));
    expect(probeLog).toEqual(['render']);
  });
});

describe('onViewableItemsChanged stability', () => {
  // Real lists (FlatList/FlashList) capture the handler once at mount, so
  // the composite handler must keep its identity and still run the latest
  // user handler and key extraction at call time.
  test('identity survives re-renders and the latest user handler runs', () => {
    const log: string[] = [];
    const ui = (handler: (info: any) => void, dep: number) => (
      <ObservableList
        data={['a']}
        onViewableItemsChanged={handler}
        renderItem={({ item }: any) => (
          <InViewPortItem id={item} dep={dep} log={log} />
        )}
      />
    );

    const screen = render(
      ui((info: any) => log.push(`user:first:${info.viewableItems.length}`), 0)
    );
    const captured = listProps.onViewableItemsChanged;

    // Inline handlers change identity every render; the composite must not.
    screen.update(
      ui((info: any) => log.push(`user:second:${info.viewableItems.length}`), 1)
    );
    expect(listProps.onViewableItemsChanged).toBe(captured);

    // Calling the reference captured at mount runs the swapped-in item
    // callback and the latest user handler, in that order.
    act(() => captured(viewable('a')));
    expect(log).toEqual(['run:a:1', 'user:second:1']);
  });
});

describe('useIsFirst deps behavior', () => {
  test('fires on first-item transitions, not on deps changes', () => {
    const log: string[] = [];
    const ui = (dep: number) => (
      <ObservableList
        data={['a', 'b']}
        renderItem={({ item }: any) => (
          <IsFirstItem id={item} dep={dep} log={log} />
        )}
      />
    );

    const screen = render(ui(0));
    act(() => listProps.onViewableItemsChanged(viewable('a', 'b')));
    expect(log).toEqual(['first:a:0']);

    // deps change while 'a' is the first item: must not fire again.
    screen.update(ui(1));
    expect(log).toEqual(['first:a:0']);

    act(() => listProps.onViewableItemsChanged(viewable(['b', 1])));
    expect(log).toEqual(['first:a:0', 'unfirst:a:0', 'first:b:1']);
  });
});
