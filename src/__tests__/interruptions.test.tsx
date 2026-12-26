// 콜백이 실행되는 도중에 렌더링, 다음 이벤트, 예외가 끼어들어도 진입과 이탈의 짝이 맞는지 검증하는 테스트
import { StrictMode, useState, type ReactElement } from 'react';
import { act } from '@testing-library/react-native';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { useInViewPort } from '../index';
import {
  emitViewable,
  Item,
  ObservableList,
  showItems,
} from '../__fixtures__/FakeList';

const mount = (ui: ReactElement, options?: any) => {
  let renderer: ReactTestRenderer | undefined;
  act(() => {
    renderer = create(ui, options);
  });
  return renderer as ReactTestRenderer;
};

// Without `act` a legacy root renders every state update on the spot, as it
// does for updates that come from timers. Effects run later, or right before
// the next render.
const withoutAct = async (run: () => void) => {
  const environment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const previous = environment.IS_REACT_ACT_ENVIRONMENT;
  environment.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    run();
    await new Promise<void>((resolve) => setTimeout(resolve, 10));
  } finally {
    environment.IS_REACT_ACT_ENVIRONMENT = previous;
  }
};

test('a callback that changes its own deps runs once per enter', async () => {
  const log: string[] = [];
  const Counter = () => {
    const [count, setCount] = useState(0);
    const [, setPlaying] = useState(0);
    useInViewPort(() => {
      log.push(`enter ${count}`);
      // Stops the endless repetition that this test guards against.
      if (log.length < 10) {
        setCount((value) => value + 1);
        setPlaying((value) => value + 1);
      }
      return () => {
        log.push(`leave ${count}`);
      };
    }, [count]);
    return null;
  };
  mount(
    <ObservableList name="list" data={['a']} renderItem={() => <Counter />} />
  );

  await withoutAct(() => emitViewable('list', 'a'));
  expect(log.splice(0)).toEqual(['enter 0']);

  await withoutAct(() => emitViewable('list'));
  await withoutAct(() => emitViewable('list', 'a'));
  expect(log).toEqual(['leave 0', 'enter 1']);
});

test('an item that leaves while its enter callback is running leaves right after it', () => {
  const log: string[] = [];
  let scrollAway = true;
  const Impatient = () => {
    useInViewPort(() => {
      log.push('enter');
      if (scrollAway) emitViewable('list');
      return () => {
        log.push('leave');
      };
    }, []);
    return null;
  };
  mount(
    <ObservableList name="list" data={['a']} renderItem={() => <Impatient />} />
  );

  showItems('list', 'a');
  expect(log.splice(0)).toEqual(['enter', 'leave']);

  scrollAway = false;
  showItems('list', 'a');
  expect(log).toEqual(['enter']);
});

test('an item that leaves between the disabling render and its effects still leaves', async () => {
  const log: string[] = [];
  const ui = (enabled: boolean) => (
    <ObservableList
      name="list"
      data={['a']}
      observeEnabled={enabled}
      renderItem={({ item }: any) => <Item id={item} log={log} />}
    />
  );
  const renderer = mount(ui(true));
  showItems('list', 'a');
  expect(log.splice(0)).toEqual(['enter a']);

  await withoutAct(() => {
    renderer.update(ui(false));
    emitViewable('list');
  });
  expect(log).toEqual(['leave a']);
});

test('an item that enters again while its cell is being recycled leaves again', async () => {
  const log: string[] = [];
  const ui = (visibleItem: string) => (
    <ObservableList
      recycle
      name="list"
      data={[visibleItem]}
      renderItem={({ item }: any) => <Item id={item} log={log} />}
    />
  );
  const renderer = mount(ui('a'));
  showItems('list', 'a');
  expect(log.splice(0)).toEqual(['enter a']);

  await withoutAct(() => {
    renderer.update(ui('b'));
    emitViewable('list', 'a');
  });
  expect(log).toEqual(['leave a', 'enter a', 'leave a']);
});

test('items after a callback that threw enter on the next event', () => {
  const log: string[] = [];
  const Broken = () => {
    useInViewPort(() => {
      throw new Error('broken callback');
    }, []);
    return null;
  };
  mount(
    <ObservableList
      name="list"
      data={['broken', 'a', 'b']}
      renderItem={({ item }: any) =>
        item === 'broken' ? <Broken /> : <Item id={item} log={log} />
      }
    />
  );

  expect(() => showItems('list', 'broken', 'a')).toThrow('broken callback');
  showItems('list', 'broken', 'a', 'b');
  expect(log).toEqual(['enter a', 'enter b']);
});

test('effects that StrictMode runs twice enter once', () => {
  const log: string[] = [];
  const ui = (loaded: boolean) => (
    <StrictMode>
      <ObservableList
        name="list"
        data={['a']}
        renderItem={({ item }: any) =>
          loaded ? <Item id={item} log={log} /> : null
        }
      />
    </StrictMode>
  );
  const renderer = mount(ui(false), { unstable_isConcurrent: true });
  showItems('list', 'a');
  act(() => renderer.update(ui(true)));
  expect(log.splice(0)).toEqual(['enter a']);

  showItems('list');
  expect(log).toEqual(['leave a']);
});
