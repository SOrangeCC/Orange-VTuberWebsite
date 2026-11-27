import { CharacterHero } from "@/components/CharacterHero";
import { BilibiliLinks } from "@/components/BilibiliLinks";
import { VStockWidget } from "@/components/VStockWidget";
import { WeeklyScheduleCard } from "@/components/WeeklyScheduleCard";
import { GalleryPreview } from "@/components/GalleryPreview";
import { StatsOverview } from "@/components/StatsOverview";
import { SITE_CONFIG } from "@/lib/constants";

export default function HomePage() {
  return (
    <div className="space-y-6">
      <CharacterHero />
      <BilibiliLinks />
      {SITE_CONFIG.features.vstock && <VStockWidget />}
      {SITE_CONFIG.features.weeklySchedule && <WeeklyScheduleCard />}
      {SITE_CONFIG.features.gallery && <GalleryPreview />}
      {SITE_CONFIG.features.stats && <StatsOverview />}
    </div>
  );
}
