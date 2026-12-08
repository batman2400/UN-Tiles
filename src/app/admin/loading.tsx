export default function AdminLoading() {
  return (
    <div className="max-w-[1360px] mx-auto space-y-6 animate-pulse">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="h-7 w-40 bg-[#e7e2da]/70 rounded-lg mb-2" />
          <div className="h-4 w-72 bg-[#efe9e2] rounded" />
        </div>
        <div className="flex gap-2.5">
          <div className="h-9 w-28 bg-[#efe9e2] rounded-lg" />
          <div className="h-9 w-24 bg-[#e7e2da]/70 rounded-lg" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="bg-white rounded-xl border border-[#e7e2da] p-5 space-y-4"
          >
            <div className="flex justify-between items-center">
              <div className="h-3.5 w-24 bg-[#efe9e2] rounded" />
              <div className="w-8 h-8 bg-[#faf8f5] rounded-lg border border-[#efe9e2]" />
            </div>
            <div className="h-8 w-16 bg-[#e7e2da]/70 rounded" />
            <div className="h-3.5 w-28 bg-[#efe9e2] rounded" />
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-[#e7e2da] p-6 space-y-6">
        <div className="flex justify-between items-center">
          <div className="space-y-1.5">
            <div className="h-4 w-28 bg-[#e7e2da]/70 rounded" />
            <div className="h-3 w-48 bg-[#efe9e2] rounded" />
          </div>
          <div className="h-7 w-32 bg-[#efe9e2] rounded" />
        </div>
        <div className="h-44 bg-[#faf8f5] rounded-lg border border-[#efe9e2]" />
      </div>
    </div>
  );
}
