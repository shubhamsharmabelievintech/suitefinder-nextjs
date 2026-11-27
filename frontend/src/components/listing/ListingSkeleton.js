export default function ListingSkeleton({ name }) {
  return (
    <div className="min-h-screen bg-suitelightgray">
      <div className="h-20 bg-suitegreen" />
      <div className="sf-container py-5" role="status">
        <p className="mb-4 text-suitemedgrey">Loading salon suites in the {name} area…</p>
        <div className="flex flex-col gap-4 md:w-1/2">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-56 animate-pulse rounded-[10px] bg-white" />
          ))}
        </div>
      </div>
    </div>
  );
}
