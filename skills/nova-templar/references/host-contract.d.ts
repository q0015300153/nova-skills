/* Contract between a nova-templar site and a parent system that embeds it. Copy into the parent project as needed.
 * Messages are plain JSON (postMessage). Version 1. */

export type Unit = { id: string; kind: 'section' | 'lesson' | 'lab'; done: boolean };

export interface Progress {
  schema: 'nova-templar.progress'; v: 1;
  siteId: string; siteVersion: string; lang: string;
  updatedAt: string | null;      // ISO time of the last change made in this browser
  last: string | null;           // id of the section the learner was last on
  total: number; done: number; percent: number; complete: boolean;
  units: Unit[];                 // language-neutral ids; stable across rebuilds unless the author renames a section
  xp?: number; achievements?: { id: string; unlockedAt: string }[];   // only with the achievements module
}

export interface Manifest {
  schema: 'nova-templar.manifest'; v: 1;
  siteId: string; siteVersion: string; title: string;
  lang: string; langs: string[];
  chapters: { id: string; title: string; sections: { id: string; title: string; exercise: boolean; cues: string[]; route: string }[] }[];
  lessons: { id: string; module: string; lab: string | null; route: string }[];
  labs: { id: string; route: string }[];
  voice: { available: boolean; enabled: boolean };   // titles are in `lang`
}

export interface State {            // what a parent may store and hand back with setState
  schema: 'nova-templar.state'; v: 1; siteId: string;
  lang: string | null; theme: string | null;
  lessons: Record<string, boolean>; sim: Record<string, { done?: boolean }>;
  deck: { seen: Record<string, boolean>; last: string | null; widgets: Record<string, unknown> } | null;
  achievements?: Record<string, string>;   // id -> ISO unlock time; only with the achievements module; merged, earlier time wins
}

// parent -> site (post to the iframe's contentWindow)
export type Command =
  | { nova: 'nova-templar'; type: 'command'; id: string | number; cmd: 'ping' | 'getProgress' | 'getManifest' | 'getState' | 'reset' }
  | { nova: 'nova-templar'; type: 'command'; id: string | number; cmd: 'setState'; state: State }
  | { nova: 'nova-templar'; type: 'command'; id: string | number; cmd: 'goto'; route: string }   // e.g. '#/en/deck/s11'
  | { nova: 'nova-templar'; type: 'command'; id: string | number; cmd: 'setLang'; lang: string }
  | { nova: 'nova-templar'; type: 'command'; id: string | number; cmd: 'setVoice'; on: boolean }
  // achievements module only
  | { nova: 'nova-templar'; type: 'command'; id: string | number; cmd: 'getAchievements' }          // -> AchievementInfo[]
  | { nova: 'nova-templar'; type: 'command'; id: string | number; cmd: 'setAchievementStats'; percent: Record<string, number>; learners?: number; rareBelow?: number };   // share of learners (0..100) per achievement id

// site -> parent
export type Reply = { nova: 'nova-templar'; v: 1; type: 'reply'; id: string | number; ok: true; data: unknown } | { nova: 'nova-templar'; v: 1; type: 'reply'; id: string | number; ok: false; error: string };
export type HostEvent =
  | { nova: 'nova-templar'; v: 1; type: 'event'; name: 'ready'; data: { protocol: string; version: 1; siteId: string; siteVersion: string; progress: Progress } }
  | { nova: 'nova-templar'; v: 1; type: 'event'; name: 'progress' | 'complete'; data: Progress }
  | { nova: 'nova-templar'; v: 1; type: 'event'; name: 'route'; data: { hash: string; lang: string } }
  | { nova: 'nova-templar'; v: 1; type: 'event'; name: 'achievement.unlocked'; data: { id: string; unlockedAt: string; xp: number; total: number } };   // achievements module only

export interface AchievementInfo { id: string; kind: "chapter" | "module" | "general"; xp: number; hidden: boolean; title: string | null; unlockedAt: string | null; percentOfLearners: number | null }
