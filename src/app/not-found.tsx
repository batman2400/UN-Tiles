import { TopNavBar } from "@/components/TopNavBar";
import { Footer } from "@/components/Footer";
import { NotFoundContent } from "@/components/NotFoundContent";

export default function NotFound() {
  return (
    <>
      <TopNavBar />
      <main id="main-content" className="flex-1">
        <NotFoundContent />
      </main>
      <Footer />
    </>
  );
}
