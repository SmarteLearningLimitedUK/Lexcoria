import { IS_IOS_APP, isNativeAppBackgrounded, NATIVE_APP_STATE_EVENT } from './nativeApp';

type PendingTask = { callback: () => void; remaining: number; started: number; timer?: number };
const tasks = new Map<number, PendingTask>();
let nextTaskId = -1;
const pauseReasons = new Set<string>();
export const isGameplayPaused = () => isNativeAppBackgrounded() || pauseReasons.size > 0;

function start(taskId: number, task: PendingTask) {
  if (isGameplayPaused()) return;
  task.started = performance.now();
  task.timer = window.setTimeout(() => {
    tasks.delete(taskId);
    task.callback();
  }, task.remaining);
}

export function setGameplayTimeout(callback: () => void, delay: number): number {
  const taskId = nextTaskId--;
  const task: PendingTask = { callback, remaining: delay, started: 0 };
  tasks.set(taskId, task);
  start(taskId, task);
  return taskId;
}

export function clearGameplayTimeout(taskId?: number | null) {
  if (taskId == null) return;
  const task = tasks.get(taskId);
  if (task) { window.clearTimeout(task.timer); tasks.delete(taskId); }
  else window.clearTimeout(taskId);
}

export function clearGameplayTimeouts() {
  for (const taskId of tasks.keys()) clearGameplayTimeout(taskId);
}

function syncTasks() {
  for (const [taskId, task] of tasks) {
    if (isGameplayPaused()) {
      if (task.timer === undefined) continue;
      window.clearTimeout(task.timer);
      task.remaining = Math.max(0, task.remaining - (performance.now() - task.started));
      task.timer = undefined;
    } else if (task.timer === undefined) start(taskId, task);
  }
}

export function setGameplayPaused(reason: string, paused: boolean) {
  if (paused) pauseReasons.add(reason);
  else pauseReasons.delete(reason);
  syncTasks();
}

if (IS_IOS_APP) window.addEventListener(NATIVE_APP_STATE_EVENT, syncTasks);
