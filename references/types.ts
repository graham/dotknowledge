/**
 * knowledge-keeper: Type Definitions
 *
 * TypeScript interfaces and ArkType schemas for all knowledge base entity types.
 * These serve as the canonical reference for what each entity's frontmatter looks like.
 *
 * Not meant to be executed directly — this is a reference file for the skill.
 */

import { type } from "arktype";

// ── Shared fields ────────────────────────────────────────────────────────────

/** Fields present on every entity type */
interface BaseFrontmatter {
  type: string;
  name: string;
  tags: string[];
  related: string[];
  "last-updated": string; // YYYY-MM-DD
}

const baseFrontmatter = {
  type: "string",
  name: "string",
  tags: "string[]",
  related: "string[]",
  "last-updated": "string",
} as const;

// ── Person ───────────────────────────────────────────────────────────────────

interface PersonFrontmatter extends BaseFrontmatter {
  type: "person";
  aliases: string[];
}

const personFrontmatter = type({
  ...baseFrontmatter,
  type: "'person'",
  aliases: "string[]",
});

// ── Event ────────────────────────────────────────────────────────────────────

interface EventFrontmatter extends BaseFrontmatter {
  type: "event";
  date: string; // YYYY-MM-DD
  participants: string[];
}

const eventFrontmatter = type({
  ...baseFrontmatter,
  type: "'event'",
  date: "string",
  participants: "string[]",
});

// ── Topic ────────────────────────────────────────────────────────────────────

interface TopicFrontmatter extends BaseFrontmatter {
  type: "topic";
  experts: string[];
}

const topicFrontmatter = type({
  ...baseFrontmatter,
  type: "'topic'",
  experts: "string[]",
});

// ── Responsibility ───────────────────────────────────────────────────────────

interface ResponsibilityFrontmatter extends BaseFrontmatter {
  type: "responsibility";
}

const responsibilityFrontmatter = type({
  ...baseFrontmatter,
  type: "'responsibility'",
});

// ── Fact ─────────────────────────────────────────────────────────────────────

interface FactFrontmatter extends BaseFrontmatter {
  type: "fact";
  source: string;
  "verified-on": string; // YYYY-MM-DD
}

const factFrontmatter = type({
  ...baseFrontmatter,
  type: "'fact'",
  source: "string",
  "verified-on": "string",
});

// ── Decision ─────────────────────────────────────────────────────────────────

type DecisionStatus = "accepted" | "superseded" | "revisiting" | "proposed";

interface DecisionFrontmatter extends BaseFrontmatter {
  type: "decision";
  date: string; // YYYY-MM-DD
  status: DecisionStatus;
  "decided-by": string[];
  alternatives: string[];
  "superseded-by": string;
}

const decisionFrontmatter = type({
  ...baseFrontmatter,
  type: "'decision'",
  date: "string",
  status: "'accepted' | 'superseded' | 'revisiting' | 'proposed'",
  "decided-by": "string[]",
  alternatives: "string[]",
  "superseded-by": "string",
});

// ── Project ──────────────────────────────────────────────────────────────────

type ProjectStatus = "active" | "paused" | "completed" | "cancelled" | "proposed";

interface ProjectFrontmatter extends BaseFrontmatter {
  type: "project";
  status: ProjectStatus;
  team: string[];
  started: string; // YYYY-MM-DD
  target: string; // YYYY-MM-DD
}

const projectFrontmatter = type({
  ...baseFrontmatter,
  type: "'project'",
  status: "'active' | 'paused' | 'completed' | 'cancelled' | 'proposed'",
  team: "string[]",
  started: "string",
  target: "string",
});

// ── System ───────────────────────────────────────────────────────────────────

interface SystemFrontmatter extends BaseFrontmatter {
  type: "system";
  owner: string;
  repo: string;
  url: string;
  environment: string;
  dependencies: string[];
}

const systemFrontmatter = type({
  ...baseFrontmatter,
  type: "'system'",
  owner: "string",
  repo: "string",
  url: "string",
  environment: "string",
  dependencies: "string[]",
});

// ── Meeting Series ───────────────────────────────────────────────────────────

type MeetingCadence = "weekly" | "biweekly" | "monthly" | "quarterly";

interface MeetingSeriesFrontmatter extends BaseFrontmatter {
  type: "meeting-series";
  cadence: MeetingCadence;
  participants: string[];
  next: string; // YYYY-MM-DD
}

const meetingSeriesFrontmatter = type({
  ...baseFrontmatter,
  type: "'meeting-series'",
  cadence: "'weekly' | 'biweekly' | 'monthly' | 'quarterly'",
  participants: "string[]",
  next: "string",
});

// ── Link ─────────────────────────────────────────────────────────────────────

type LinkStatus = "active" | "dead" | "moved" | "deprecated";

interface LinkFrontmatter extends BaseFrontmatter {
  type: "link";
  url: string;
  status: LinkStatus;
  category: string;
  "last-verified": string; // YYYY-MM-DD
}

const linkFrontmatter = type({
  ...baseFrontmatter,
  type: "'link'",
  url: "string",
  status: "'active' | 'dead' | 'moved' | 'deprecated'",
  category: "string",
  "last-verified": "string",
});

// ── Plan ────────────────────────────────────────────────────────────────────

type PlanStatus = "pending" | "in-progress" | "completed" | "abandoned";
type PlanPriority = "low" | "medium" | "high" | "critical";

interface PlanFrontmatter extends BaseFrontmatter {
  type: "plan";
  status: PlanStatus;
  priority: PlanPriority;
  "discovered-in": string;
  "affected-files": string[];
}

const planFrontmatter = type({
  ...baseFrontmatter,
  type: "'plan'",
  status: "'pending' | 'in-progress' | 'completed' | 'abandoned'",
  priority: "'low' | 'medium' | 'high' | 'critical'",
  "discovered-in": "string",
  "affected-files": "string[]",
});

// ── Module ──────────────────────────────────────────────────────────────────

type ModuleScope = "internal" | "external";

interface ModuleFrontmatter extends BaseFrontmatter {
  type: "module";
  package: string;
  version: string;
  language: string;
  scope: ModuleScope;
  repo: string;
}

const moduleFrontmatter = type({
  ...baseFrontmatter,
  type: "'module'",
  package: "string",
  version: "string",
  language: "string",
  scope: "'internal' | 'external'",
  repo: "string",
});

// ── Snippet ─────────────────────────────────────────────────────────────────

interface SnippetFrontmatter extends BaseFrontmatter {
  type: "snippet";
  language: string;
  scope: string;
}

const snippetFrontmatter = type({
  ...baseFrontmatter,
  type: "'snippet'",
  language: "string",
  scope: "string",
});

// ── Index ────────────────────────────────────────────────────────────────────

interface IndexFrontmatter {
  type: "index";
  "last-updated": string;
}

const indexFrontmatter = type({
  type: "'index'",
  "last-updated": "string",
});

// ── Union type ───────────────────────────────────────────────────────────────

type KnowledgeEntityType =
  | "person"
  | "event"
  | "topic"
  | "responsibility"
  | "fact"
  | "decision"
  | "project"
  | "system"
  | "meeting-series"
  | "link"
  | "plan"
  | "module"
  | "snippet"
  | "index";

type KnowledgeFrontmatter =
  | PersonFrontmatter
  | EventFrontmatter
  | TopicFrontmatter
  | ResponsibilityFrontmatter
  | FactFrontmatter
  | DecisionFrontmatter
  | ProjectFrontmatter
  | SystemFrontmatter
  | MeetingSeriesFrontmatter
  | LinkFrontmatter
  | PlanFrontmatter
  | ModuleFrontmatter
  | SnippetFrontmatter
  | IndexFrontmatter;

// ── Exports ──────────────────────────────────────────────────────────────────

export type {
  BaseFrontmatter,
  PersonFrontmatter,
  EventFrontmatter,
  TopicFrontmatter,
  ResponsibilityFrontmatter,
  FactFrontmatter,
  DecisionFrontmatter,
  ProjectFrontmatter,
  SystemFrontmatter,
  MeetingSeriesFrontmatter,
  LinkFrontmatter,
  PlanFrontmatter,
  ModuleFrontmatter,
  SnippetFrontmatter,
  IndexFrontmatter,
  KnowledgeEntityType,
  KnowledgeFrontmatter,
  DecisionStatus,
  ProjectStatus,
  MeetingCadence,
  LinkStatus,
  PlanStatus,
  PlanPriority,
  ModuleScope,
};

export {
  personFrontmatter,
  eventFrontmatter,
  topicFrontmatter,
  responsibilityFrontmatter,
  factFrontmatter,
  decisionFrontmatter,
  projectFrontmatter,
  systemFrontmatter,
  meetingSeriesFrontmatter,
  linkFrontmatter,
  planFrontmatter,
  moduleFrontmatter,
  snippetFrontmatter,
  indexFrontmatter,
};
