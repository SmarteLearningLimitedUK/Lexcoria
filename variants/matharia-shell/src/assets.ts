// Only the copied iOS shell artwork is registered here. English scenery and
// game assets stay owned by Lexcoria's existing game-content modules.
const png = import.meta.glob('../assets/png/{frames,buttons,icons,props}/*.{webp,png}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const asset = (group: string, name: string) => png[`../assets/png/${group}/${name}@2x.webp`] ?? png[`../assets/png/${group}/${name}@2x.png`];
