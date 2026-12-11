export function TraceRule({ isHeroUplink = false }: { isHeroUplink?: boolean }) {
  return (
    <div className="relative flex items-center justify-center" aria-hidden="true">
      <div className="trace-line w-full" />
      {isHeroUplink && (
        <span className="pointer-events-none absolute -top-4 h-4 w-px bg-linear-to-b from-quaternary to-quinary" />
      )}
      <span
        className={
          isHeroUplink
            ? "absolute w-2.5 h-2.5 rotate-45 border border-quaternary bg-surface shadow-sm shadow-quaternary/60"
            : "absolute w-2 h-2 rotate-45 border border-quaternary/60 bg-surface shadow-xs shadow-quaternary/40"
        }
      />
    </div>
  );
}
