/** Skeleton cards while an occasion page renders (chip switch navigates to a new path). */
export default function Loading() {
  return (
    <div aria-busy="true" className="mx-auto max-w-shell px-4 py-10 sm:px-6 lg:px-12">
      <div className="h-14 w-72 animate-pulse rounded-md bg-divider motion-reduce:animate-none" />
      <div className="mt-6 flex gap-2.5 overflow-hidden">
        {Array.from({ length: 6 }, (_, i) => (
          <div
            key={i}
            className="h-11 w-28 shrink-0 animate-pulse rounded-full bg-divider motion-reduce:animate-none"
          />
        ))}
      </div>
      <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex flex-col gap-3">
            <div className="aspect-[4/5] animate-pulse rounded-md bg-divider motion-reduce:animate-none" />
            <div className="h-5 w-2/3 animate-pulse rounded bg-divider motion-reduce:animate-none" />
          </div>
        ))}
      </div>
    </div>
  );
}
