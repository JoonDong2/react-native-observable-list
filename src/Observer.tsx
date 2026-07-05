// 진입/이탈 콜백을 ref로 보관해 useInViewPort에 안정된 래퍼 하나만 등록하는 Observer 컴포넌트
import { Children, useRef, type ReactElement } from 'react';
import { useInViewPort } from './observe';

export function Observer<T>({
  children,
  onInViewPort,
  onOutOfViewPort,
}: {
  children: ReactElement;
  onInViewPort: () => T;
  onOutOfViewPort?: (value: T) => void;
}) {
  // Render-phase assignment is safe: the callbacks only run from
  // viewability events, never during render.
  const onInRef = useRef(onInViewPort);
  onInRef.current = onInViewPort;

  const onOutRef = useRef(onOutOfViewPort);
  onOutRef.current = onOutOfViewPort;

  // A single stable registration (deps fixed to []): callback prop identity
  // changes never re-register, the latest callbacks are used at execution
  // time, and the enter value is passed to the leave callback per cycle.
  useInViewPort(() => {
    const value = onInRef.current();
    return () => {
      onOutRef.current?.(value);
    };
  }, []);

  return Children.only(children);
}
