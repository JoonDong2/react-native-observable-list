// 첫 번째 아이템이 될 때의 콜백을 ref로 보관해 useIsFirst에 안정된 래퍼 하나만 등록하는 IsFirst 컴포넌트
import { Children, useRef, type ReactElement } from 'react';
import { useIsFirst } from './observe';

export function IsFirst({
  children,
  onFirst,
}: {
  children: ReactElement;
  onFirst: () => void;
}) {
  // Render-phase assignment is safe: the callback only runs from
  // viewability events, never during render.
  const onFirstRef = useRef(onFirst);
  onFirstRef.current = onFirst;

  // A single stable registration (deps fixed to []): callback prop identity
  // changes never re-register, and the latest callback is used at execution
  // time.
  useIsFirst(() => {
    onFirstRef.current();
  }, []);

  return Children.only(children);
}
