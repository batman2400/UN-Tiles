import Image from "next/image";

export default function PlannerLoading() {
  return (
    <div className="flex flex-col min-h-screen">
      <section className="relative min-h-[220px] sm:min-h-[300px] flex items-end bg-zinc-900 overflow-hidden pt-24 sm:pt-28">
        <Image
          src="/images/contact_hero_v6.jpg"
          alt="Smart tile planner loading"
          fill
          sizes="100vw"
          className="object-cover opacity-40"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/40 to-black/80" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pb-6 sm:pb-10 w-full">
          <p className="text-xs uppercase tracking-[0.2em] text-amber-300 font-semibold mb-2">
            Smart Tile Planner
          </p>
          <h1 className="text-2xl sm:text-4xl md:text-5xl font-display font-bold tracking-tight text-white mb-2 sm:mb-3">
            Plan the room. Cut the waste.
          </h1>
          <p className="text-white/70 text-xs sm:text-sm max-w-2xl">Loading catalog…</p>
        </div>
      </section>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 w-full py-6 sm:py-10">
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-10">
          <aside className="w-full lg:w-80 xl:w-96 h-[32rem] rounded-2xl bg-white border border-gray-100 animate-pulse" />
          <div className="flex-1 aspect-[4/3] rounded-2xl bg-surface-container animate-pulse" />
        </div>
      </div>
    </div>
  );
}
