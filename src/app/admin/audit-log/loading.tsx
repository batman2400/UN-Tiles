export default function AuditLogLoading() {
  return (
    <div className="max-w-[1360px] mx-auto space-y-6 animate-pulse">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="h-7 w-32 bg-[#e7e2da]/70 rounded-lg mb-2" />
          <div className="h-4 w-72 bg-[#efe9e2] rounded" />
        </div>
        <div className="h-9 w-28 bg-[#efe9e2] rounded-lg" />
      </div>

      <div className="bg-white rounded-xl border border-[#e7e2da] overflow-hidden">
        <div className="p-4 border-b border-[#e7e2da] flex flex-wrap justify-between gap-3">
          <div className="h-9 w-72 bg-[#faf8f5] rounded-lg border border-[#efe9e2]" />
          <div className="flex gap-2.5">
            <div className="h-9 w-32 bg-[#faf8f5] rounded-lg border border-[#efe9e2]" />
            <div className="h-9 w-32 bg-[#faf8f5] rounded-lg border border-[#efe9e2]" />
          </div>
        </div>
        {[1, 2, 3, 4, 5].map((n) => (
          <div key={n} className="px-5 py-4 border-b border-[#efe9e2] flex items-center justify-between gap-4">
            <div className="h-4 w-28 bg-[#efe9e2] rounded" />
            <div className="h-4 w-40 bg-[#e7e2da]/70 rounded" />
            <div className="h-5 w-32 bg-[#f5f2ed] rounded-full" />
            <div className="h-4 w-44 bg-[#efe9e2] rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}
