/**
 * The team's rounded numbers, exported from the coordination database by
 * .agents/export-making-of.py. Typed here so the page fails to build if the
 * export's shape drifts.
 */
import data from './data.json';

export interface AgentRecord {
  name: string;
  /** Claude Code, Codex or Antigravity. */
  tool: string;
  /** One line per task the agent completed. */
  work: string[];
  /** Rounded and human-readable, e.g. "~9M tokens" or "~190 steps". */
  scale: string;
}

export interface Snapshot {
  agents: AgentRecord[];
  counts: Record<'tasks' | 'notes' | 'problems' | 'reviewFindings', string>;
  commits: string;
  merges: { date: string; subject: string }[];
}

export const snapshot: Snapshot = data;
