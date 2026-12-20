/**
 * Every sentence on /making-of, in one place so Koray can edit the page
 * without touching a component. Written in his voice from the lead's dossier
 * (.agents/briefs/making-of-dossier.md); numbers come rounded from data.json.
 * Search for TODO(koray) to find what still needs his check.
 */

export const meta = {
  title: 'How this was made — Koray Kachar',
  description:
    'Behind the porthole: the layers of the scene, its design language, and the team of AI agents I directed to build it.'
};

export const opening = {
  label: 'Making-of · behind the porthole',
  title: 'I directed a team of agents to build a window.',
  paragraphs: [
    'This site used to be a conventional portfolio. I wanted a scene instead: you sit in a spaceship, look out a porthole at a planet nobody has seen before, and the things from my career and life drift past. Click one and it opens.',
    'I did not build it alone, and I did not build it by typing prompts and hoping. A lead agent and a rotating crew of specialists, each in its own branch, built it while I set the direction, judged the results and changed my mind. This page takes the scene apart, then takes the process apart, including what went wrong.'
  ]
};

export type LayerId = 'all' | 'stars' | 'planet' | 'outside' | 'cabin' | 'holo';

export interface Layer {
  id: LayerId;
  /** Mono designation shown beside the step. */
  code: string;
  name: string;
  body: string[];
}

export const scene = {
  label: 'The scene · layer by layer',
  title: 'Five layers, one window',
  intro:
    'The view looks like one picture. It is five layers stacked in depth, each with its own job. Scroll to pull them apart.',
  stack:
    'SvelteKit 2 and Svelte 5, Threlte 8 over three.js, built as a static site for GitHub Pages. Entries are Markdown, opened with shallow routing so the scene never reloads.',
  layers: [
    {
      id: 'all',
      code: 'L0',
      name: 'The composite',
      body: [
        'Light decides everything. The sun sits behind the objects, so they read as dark silhouettes with a rim of light against the planet: cinematic, never cartoonish.',
        'Under the sun key there is planet-shine, light falling through the window into the cabin, a warm work lamp, and a procedural reflection environment, because metal needs something to reflect.'
      ]
    },
    {
      id: 'stars',
      code: 'L1',
      name: 'Stars',
      body: [
        'Stars sit on a sphere around the viewer, so the sky is full however wide the window is: an even field plus a faint band crossing the view diagonally.',
        'An early version did not fill the scene. "The stars are not filling the scene" was one of my notes; the sphere was the answer.'
      ]
    },
    {
      id: 'planet',
      code: 'L2',
      name: 'Planet',
      body: [
        'A single shader on a sphere, seeded per visit: terran, gas giant, volcanic or ice, sampled from a 3D noise texture with atmospheric scattering coloured by type. Each one gets a catalogue designation, like FN-821D.',
        'It is the brightest thing in the frame on purpose. The rest of the design is built around that.'
      ]
    },
    {
      id: 'outside',
      code: 'L3',
      name: 'Outside the glass',
      body: [
        'The objects stand for my work: a satellite for Apple, a humanoid for Boston Dynamics, a deliberately secret-looking vehicle for defence work, a swarm for my paper on multi-agent assignment via discrete optimal transport, and my dark-brown poodle, lost in a space suit.',
        'The defence craft flies purposeful paths, from behind you and past the limb, instead of tumbling. The swarm flies real two-impulse transfers from the Clohessy–Wiltshire relative-motion equations, assigned with the Hungarian algorithm, on a visible, randomised orbit around the planet.'
      ]
    },
    {
      id: 'cabin',
      code: 'L4',
      name: 'The cabin',
      body: [
        'A full-window porthole and a commander’s desk: polaroids taped to the glass (Switzerland, London, New York, Boston), a guitar figurine, a vinyl-toy poodle bobblehead on spring physics, and a coffee mug.',
        'The guitar is generic and only PRS-inspired: no trademarked inlays, no headstock copy.'
      ]
    },
    {
      id: 'holo',
      code: 'L5',
      name: 'Holograms',
      body: [
        'The manifest on the desk is real HTML placed in 3D. Click an object and a signal-orange lock box holds it; a robotic arm brings up a projector with a live hologram of the same object, and the text opens on a reading panel.',
        'For the swarm, drawing on the hologram commands the real swarm outside. The window shows what is. The hologram shows what you know.'
      ]
    }
  ] satisfies Layer[]
};

export const sandbox = {
  label: 'Try it · maneuver sandbox',
  title: 'Draw a formation',
  body: 'My insight for the swarm was that a viewer only needs to provide a target distribution. Draw one; the solver assigns each craft and flies it there in two burns. This is the same component that lives in the optimal transport entry.'
};

export const design = {
  label: 'Design language',
  title: 'A warm room in a cold void',
  intro: [
    'Four references set the rules: 2001 for order, the original Star Wars films for use, Prometheus for light as interface, Halo for hardware. Amber is a lamp; data is projected. Chamfer, don’t round. Hairlines and designations. Red is reserved for one light. Used, not dirty. Readability wins, so the three typefaces never changed.'
  ],
  rejected: {
    title: 'The palette I turned down',
    body: [
      'The lead proposed a light “dayside” theme: a porcelain cabin with cognac, pothos and a deep holographic teal, switching to night as the ship crossed the terminator. I liked it. It did not feel like space.',
      'So the lead went back to first principles, like a production designer: value structure before hue, because the planet must be the brightest thing on screen. Then it asked me four questions. My answers: lived-in warmth; warm materials against a cold void; accents taken from the planet; Alien and Andor as the anchor.'
    ]
  },
  /** From the lead's design board (DL-03); the porcelain itself had no fixed value. */
  rejectedSwatches: [
    { name: 'signal', hex: '#e2531b' },
    { name: 'deep holo', hex: '#0e7c93' }
  ], // TODO(koray): add the porcelain value if you want it shown
  chosen: {
    title: 'What we kept',
    body: 'Soot, umber, walnut, worn cognac leather, brass and sodium lamps for the room. The data colour is not fixed at all: it is computed for each planet as its complement in OKLCH, pushed out of the lamp hues so data never reads as light, and always readable.'
  },
  roll: {
    label: 'Re-roll the planet',
    hint: 'Each roll seeds a new planet; the page’s data colour follows it.'
  },
  /** Swatch notes, keyed by token name in src/lib/theme/tokens.ts. */
  swatchNotes: {
    soot: 'hull, ground',
    umber: 'panels',
    seam: 'hairlines',
    walnut: 'trim',
    cognac: 'leather',
    brass: 'fixtures',
    parchment: 'ink',
    ash: 'labels',
    sodium: 'lamps only',
    signal: 'lock box',
    alert: 'one light'
  } as Record<string, string>,
  dataNotes: {
    terran: 'phosphor green',
    'gas-giant': 'periwinkle',
    volcanic: 'cyan',
    ice: 'coral'
  }
};

export const team = {
  label: 'The team',
  title: 'Who built what',
  intro:
    'One lead and a crew of specialists from three tools: Claude Code, Codex and Antigravity. Each got a brief with a goal and a finish line, its own git worktree and branch, and a dev server port. Scale is rounded; Antigravity reports steps, not tokens.',
  leadWork:
    'Foundation, content, every brief, every merge and every review. Kept the dossier this page is written from.',
  observation:
    'The lead used more tokens than every specialist combined. Building the parts was the cheap bit; holding the whole in one head was not.' // TODO(koray): keep this reading of the numbers?
};

export const process = {
  label: 'How we worked',
  title: 'Goals, not step lists',
  intro:
    'I applied the ideas of an “unhobbling” agent harness I use at work. The point is to treat agents as capable partners: tell them what done looks like, give them a way to push back, and check the result once, properly.',
  principles: [
    {
      name: 'Goals and completion criteria',
      body: 'Every brief says what to build and how it will be judged, never a list of steps.'
    },
    {
      name: 'A shared database, not chat',
      body: 'Tasks, notes and status live in one SQLite file every agent can read and write.'
    },
    {
      name: 'A problems table',
      body: 'Any agent can report a blocker, or say the brief itself is wrong and propose better.'
    },
    {
      name: 'Real time budgets',
      body: 'Each agent knows how long it has, and commits what works when time runs out.'
    },
    {
      name: 'One check, at merge',
      body: 'No approval for every step. The lead checks the finished work once, before merging.'
    },
    {
      name: 'No mandatory delegation',
      body: 'Nobody has to split work up for its own sake. Agents decide how to do the job.'
    }
  ],
  rex: {
    title: 'Rex was my cockpit',
    body: 'Every agent ran in its own tab in Rex, a terminal app. I could watch any of them work, approve a command, or talk to one directly, including from my phone.'
  },
  loop: {
    title: 'The loop',
    caption:
      'I talk to the lead. The lead writes briefs. Agents build in their own worktrees and coordinate through the shared database. The lead reviews and merges, and I judge the result in the real scene.',
    steps: [
      { code: 'K', name: 'Me, in Rex', body: 'Direction, taste, approvals.' },
      { code: 'L', name: 'Lead', body: 'Writes briefs, owns the foundation.' },
      { code: 'B', name: 'Briefs', body: 'Goal, files, finish line, budget.' },
      { code: 'A', name: 'Agents', body: 'One worktree and branch each.' },
      { code: 'DB', name: 'coord.db', body: 'Tasks, notes, problems, usage.' },
      { code: 'R', name: 'Review', body: 'Read the diff, check, screenshot.' },
      { code: 'M', name: 'Merge', body: 'Into the redesign branch.' }
    ],
    back: 'Screenshots and the live scene go back to me; my next note starts the next round.'
  }
};

export interface Round {
  /** Koray's words. Only verbatim quotes go in `said`. */
  said: string;
  /** Whether `said` is a verbatim quote (rendered in quotation marks). */
  verbatim: boolean;
  changed: string;
}

export const rounds = {
  label: 'Round by round',
  title: 'What I asked for, and what changed',
  intro:
    'The scene is the sum of many small notes. These are mine, and what each one changed.',
  items: [
    {
      said: 'make it more space-like… fly a path rather than tumble',
      verbatim: true,
      changed: 'The defence craft flies purposeful routes from behind the viewer and past the limb.'
    },
    {
      said: 'the user simply needs to draw or provide a discrete distribution',
      verbatim: true,
      changed: 'The maneuver sandbox: draw a formation, the solver assigns and flies it.'
    },
    {
      said: 'The reading panel covered half the porthole, so I sketched a full-window cabin.',
      verbatim: false,
      changed: 'The porthole became the whole window, with the desk and arm around it.'
    },
    {
      said: 'Guitars should not float in space, and should be generic shapes, not exact copies.',
      verbatim: false,
      changed: 'A PRS-inspired figurine on the desk, with no trademarked details.'
    },
    {
      said: 'the stars are not filling the scene',
      verbatim: true,
      changed: 'Stars moved onto a sphere around the viewer.'
    },
    {
      said: 'the hologram is not positioned correctly',
      verbatim: true,
      changed: 'The hologram is anchored on its projector’s beam.' // TODO(koray): confirm wording
    },
    {
      said: 'keep the floating poodle, but in an astronaut suit… confused',
      verbatim: true,
      changed: 'A lost poodle in a space suit, tagged as lost cargo.'
    },
    {
      said: 'the bobble head is exactly like the floating poodle head… more cartoony',
      verbatim: true,
      changed: 'The bobblehead became a vinyl toy, distinct from the poodle outside.'
    },
    {
      said: 'make the swarm more visible… they look like tiny colored dots',
      verbatim: true,
      changed:
        'Fewer, larger craft (six to eight), visible burns and a “PERFORMING MANEUVER” comms tag.'
    },
    {
      said: 'more obvious that they are orbits about the planet',
      verbatim: true,
      changed: 'A visible orbit around the planet, then a different random orbit each pass.'
    },
    {
      said: 'the swarm objects seem too similar to the satellite… delve into sci-fi',
      verbatim: true,
      changed: 'The swarm craft became their own smallsat design, with impulse plumes.'
    }
  ] satisfies Round[],
  standing:
    'And one note that never changed: best practice and idiom in the code; personality, thoughtfulness and taste in the design.'
};

export interface Failure {
  what: string;
  then: string;
}

export const failures = {
  label: 'What went wrong',
  title: 'The candid list',
  intro:
    'Working with agents is not frictionless, and the friction is where I learned the most. Every item here changed how we worked.',
  items: [
    {
      what: 'A Claude agent sat idle for about forty minutes: its prompt had been swallowed as a command-line argument.',
      then: 'Every launch is now checked within a minute.'
    },
    {
      what: 'Antigravity’s free quota ran out mid-task.',
      then: 'The lead committed its work, reviewed and merged it; that tool paused until the quota reset.'
    },
    {
      what: 'Three agents rendering WebGL in headless Chrome, plus my own browser tab, froze my Mac. I had to restart it. Nothing was lost, thanks to work-in-progress commits.',
      then: 'A team-wide lock: only one agent renders at a time.'
    },
    {
      what: 'I asked the read-only review agent for a coffee mug. It correctly relayed the request as a note, but the lead’s watcher did not wake on notes.',
      then: 'It does now, and every agent is told to relay requests outside its brief.'
    },
    {
      what: 'The lead had been merging on screenshots and green checks. A review agent then found a real GPU leak (a geometry rebuilt every frame) and missing focus management.',
      then: 'The lead reads every diff before merging, and a polish pass fixes what review finds.'
    },
    {
      what: 'Agents reported every sandbox hiccup, which woke the lead constantly.',
      then: 'Known quirks are documented, and problem reports are batched.'
    },
    {
      what: 'Sandbox friction with Git LFS on images came back for every Codex agent.',
      then: 'Documented as a known quirk, with path-scoped git as the workaround.'
    }
  ] satisfies Failure[]
};

export const closing = {
  title: 'What I take from it',
  body: 'Agents are good partners when you treat them like a team: clear goals, a shared record, a way to say no, and a lead who reads the work. The taste is still mine to supply, and the judgement is still mine to make.', // TODO(koray): your words here
  links: {
    ship: 'Board the ship',
    manifest: 'Text version'
  }
};

export const noWebgl =
  'Your browser can’t show the live planet here, so this is a still. Everything else on this page is plain HTML.';
