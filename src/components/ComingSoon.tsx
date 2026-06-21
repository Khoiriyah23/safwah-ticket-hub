export function ComingSoon({ title }: { title: string }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-6 text-center">
      <p className="font-mono text-xs uppercase tracking-widest text-muted-ink">
        Safwah Ticketing
      </p>
      <h1 className="mt-4 font-display text-4xl text-ink sm:text-5xl">
        {title}
      </h1>
      <p className="mt-4 text-base text-muted-ink">
        Coming soon. This page is part of the foundation scaffold — content will
        arrive in the next steps.
      </p>
    </div>
  );
}
