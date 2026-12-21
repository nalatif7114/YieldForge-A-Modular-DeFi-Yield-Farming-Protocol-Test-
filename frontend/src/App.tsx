import { Navigate, Route, Routes } from "react-router-dom";
import { LenisMasterTimeline } from "@/components/landing/LenisMasterTimeline";
import { InstitutionalNavbar } from "@/components/landing/InstitutionalNavbar";
import { InstitutionalHero } from "@/components/landing/InstitutionalHero";
import { SectionContinuousYield } from "@/components/landing/SectionContinuousYield";
import { SectionHowItWorks } from "@/components/landing/SectionHowItWorks";
import { SectionInteractiveArchitecture } from "@/components/landing/SectionInteractiveArchitecture";
import { SectionInstitutionalMetrics } from "@/components/landing/SectionInstitutionalMetrics";
import { SectionSecurity } from "@/components/landing/SectionSecurity";
import { SectionFinalCTA } from "@/components/landing/SectionFinalCTA";
import { InstitutionalFooter } from "@/components/landing/InstitutionalFooter";
import { BehavioralDashboard } from "@/components/telemetry/BehavioralDashboard";

function InstitutionalLandingPage() {
  return (
    <div className="flex flex-col min-h-screen bg-[#080808] text-[#F4F4F4] overflow-x-hidden selection:bg-[#D4AF37]/30 selection:text-[#F5E6B8]">
      <LenisMasterTimeline />

      <InstitutionalNavbar />
      <main className="flex-1">
        <InstitutionalHero />
        <SectionContinuousYield />
        <SectionHowItWorks />
        <SectionInteractiveArchitecture />
        <SectionInstitutionalMetrics />
        <SectionSecurity />
        <SectionFinalCTA />
      </main>
      <InstitutionalFooter />
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<InstitutionalLandingPage />} />
      <Route path="/dashboard" element={<BehavioralDashboard />} />
      <Route path="/app" element={<BehavioralDashboard />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
