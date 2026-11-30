export function Skeleton({ className = 'h-5 w-full' }: { className?: string }) {
  return (
    <div
      className={`rounded-sm bg-surface-alt/80 transition-opacity duration-200 ${className}`}
      aria-hidden="true"
    />
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6 py-2">
      <div className="space-y-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 border-y border-border py-5">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
      <Skeleton className="h-72 w-full" />
    </div>
  );
}
