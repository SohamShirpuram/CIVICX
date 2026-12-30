/**
 * Shared helpers for department hand-off history and loop detection.
 */

export function resolveTaskStates(tasks = []) {
  const byId = new Map(tasks.map((t) => [t.id, t]));

  return tasks.map((task) => {
    if (task.completed) {
      return { ...task, computedStatus: 'Completed', blockedByNames: [] };
    }
    const unfinishedDeps = (task.dependsOn || [])
      .map((depId) => byId.get(depId))
      .filter((dep) => dep && !dep.completed);

    if (task.blockedReason) {
      return {
        ...task,
        computedStatus: 'Blocked',
        blockedByNames: [
          ...unfinishedDeps.map((d) => `${d.department} (${d.title})`),
          task.blockedReason,
        ],
      };
    }
    if (unfinishedDeps.length > 0) {
      return {
        ...task,
        computedStatus: 'Waiting',
        blockedByNames: unfinishedDeps.map((d) => `${d.department}: ${d.title}`),
      };
    }
    return { ...task, computedStatus: 'Ready', blockedByNames: [] };
  });
}

export function getTaskProgress(tasks = []) {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed).length;
  const allCompleted = total === 0 || completed === total;
  const percentage = total === 0 ? 100 : Math.round((completed / total) * 100);
  return { completed, total, allCompleted, percentage };
}

/**
 * Detects a repeated department transfer loop (e.g. WATER_SUPPLY -> ROADS_WORKS -> WATER_SUPPLY).
 */
export function detectTransferLoop(transferHistory = []) {
  const seen = new Set();
  for (const dept of transferHistory) {
    if (!dept) continue;
    if (seen.has(dept)) {
      return {
        hasLoop: true,
        repeatedDepartment: dept,
        label: 'Loop Detected – Escalated for Supervisor Review',
      };
    }
    seen.add(dept);
  }
  return { hasLoop: false, repeatedDepartment: null, label: null };
}

/**
 * Extracts real department/status hand-off chain from persisted timeline remarks
 * without inventing synthetic tasks or transfers.
 */
export function extractDepartmentChain(complaint) {
  const explicit = Array.isArray(complaint?.transferHistory) ? complaint.transferHistory.filter(Boolean) : [];
  if (explicit.length > 0) return explicit;
  const current = complaint?.departmentCode || complaint?.department || '';
  return current && current !== '—' ? [current] : [];
}
