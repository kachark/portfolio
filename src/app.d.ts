// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
  namespace App {
    interface PageState {
      /** Set by shallow routing when an entry panel is open over the ship. */
      entry?: string;
    }
  }
}

export {};
