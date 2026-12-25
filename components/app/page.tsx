/** The part under the top bar: the same edges and widest size on every page. */
export function Page({ children, busy = false }: { children: React.ReactNode; busy?: boolean }) {
  return (
    <main aria-busy={busy || undefined} className="px-4 pb-12 pt-4 lg:px-8 lg:pt-6">
      <div className="mx-auto w-full max-w-[1480px]">{children}</div>
    </main>
  );
}
