/** Minimal typing for the pqina Flip plugin (ships no .d.ts). */
declare module "@pqina/flip" {
  const Tick: {
    DOM: {
      create: (element: HTMLElement, options?: { value?: unknown; credits?: false }) => { value: unknown };
      destroy: (element: HTMLElement) => void;
    };
  };
  export default Tick;
}
