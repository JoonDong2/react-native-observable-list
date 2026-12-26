// 항목 key별로 등록된 콜백과, 각 콜백의 진입 상태를 보관하는 저장소
import type { Callback, Clean } from './types';
import { isFunction } from './utils';

interface Visit {
  clean: Clean | undefined | void;
}

/** One mounted hook. It stays the same object while the hook's deps change. */
export interface Registration {
  callback: Callback;
  /** Exists from enter to leave. */
  visit?: Visit;
}

export type Store = Map<any, Set<Registration>>;

export const createRegistration = (callback: Callback): Registration => ({
  callback,
});

export const addRegistration = (
  store: Store,
  itemKey: any,
  registration: Registration
) => {
  const registrations = store.get(itemKey);
  if (registrations) {
    registrations.add(registration);
  } else {
    store.set(itemKey, new Set([registration]));
  }
};

export const removeRegistration = (
  store: Store,
  itemKey: any,
  registration: Registration
) => {
  const registrations = store.get(itemKey);
  registrations?.delete(registration);
  if (registrations?.size === 0) {
    store.delete(itemKey);
  }
};

const endVisit = ({ clean }: Visit) => {
  if (isFunction(clean)) {
    clean();
  }
};

/**
 * Runs the callback unless it already ran since the last leave. The visit
 * starts before the call, because the callback can render synchronously and
 * end up here again.
 */
export const enter = (registration: Registration) => {
  if (registration.visit) return;

  const visit: Visit = { clean: undefined };
  registration.visit = visit;
  visit.clean = registration.callback();

  // The item left while the callback was running.
  if (registration.visit !== visit) {
    endVisit(visit);
  }
};

export const leave = (registration: Registration) => {
  const { visit } = registration;
  if (!visit) return;

  registration.visit = undefined;
  endVisit(visit);
};

/** Asks `canEnter` before every callback, since each one can close the gate. */
export const enterItem = (
  store: Store,
  itemKey: any,
  canEnter: (itemKey: any) => boolean
) => {
  store.get(itemKey)?.forEach((registration) => {
    if (canEnter(itemKey)) {
      enter(registration);
    }
  });
};

export const leaveItem = (store: Store, itemKey: any) => {
  store.get(itemKey)?.forEach(leave);
};
