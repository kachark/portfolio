/**
 * Linear assignment (Hungarian algorithm, shortest augmenting path form).
 * For an n×m cost matrix with n ≤ m, returns for each row the column it is
 * assigned to, minimising the total cost. O(n²m).
 *
 * The discrete optimal transport problem between two equal-size uniform
 * point sets reduces to exactly this problem.
 */
export function assign(cost: number[][]): number[] {
  const n = cost.length;
  if (n === 0) return [];
  const m = cost[0].length;
  if (n > m) throw new Error('assign: more rows than columns');

  // 1-indexed potentials; column 0 is a virtual start column.
  const u = new Float64Array(n + 1);
  const v = new Float64Array(m + 1);
  const rowOf = new Int32Array(m + 1); // rowOf[j]: row matched to column j (1-indexed), 0 = free
  const way = new Int32Array(m + 1);

  for (let i = 1; i <= n; i++) {
    rowOf[0] = i;
    let j0 = 0;
    const minv = new Float64Array(m + 1).fill(Infinity);
    const used = new Uint8Array(m + 1);
    do {
      used[j0] = 1;
      const i0 = rowOf[j0];
      let delta = Infinity;
      let j1 = 0;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) {
          minv[j] = cur;
          way[j] = j0;
        }
        if (minv[j] < delta) {
          delta = minv[j];
          j1 = j;
        }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          u[rowOf[j]] += delta;
          v[j] -= delta;
        } else {
          minv[j] -= delta;
        }
      }
      j0 = j1;
    } while (rowOf[j0] !== 0);
    do {
      const j1 = way[j0];
      rowOf[j0] = rowOf[j1];
      j0 = j1;
    } while (j0);
  }

  const result = new Array<number>(n).fill(-1);
  for (let j = 1; j <= m; j++) if (rowOf[j]) result[rowOf[j] - 1] = j - 1;
  return result;
}

export function totalCost(cost: number[][], assignment: number[]): number {
  return assignment.reduce((sum, j, i) => sum + cost[i][j], 0);
}
