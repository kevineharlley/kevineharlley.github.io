import { About } from "@/components/sections/About";
import { BrainDiveStage } from "@/components/sections/BrainDiveStage";
import { Contact } from "@/components/sections/Contact";
import { Education } from "@/components/sections/Education";
import { Hero } from "@/components/sections/Hero";
import { Portfolio } from "@/components/sections/Portfolio";
import { Skills } from "@/components/sections/SkillSection";
import { WorkExperience } from "@/components/sections/WorkExperience";
import { HardwareCalloutOverlay } from "@/components/ui/HardwareCalloutOverlay";
import { NavigationWrapper } from "@/components/ui/NavigationWrapper";
import { SynapticTransit } from "@/components/ui/SynapticTransit";
import { SECTIONS_META } from "@/data";

export default function Home() {
  return (
    <>
      <BrainDiveStage />
      <NavigationWrapper sections={SECTIONS_META} />
      <HardwareCalloutOverlay />
      <main id="main-content" className="relative z-10 pointer-events-none">
        <Hero />
        <SynapticTransit regionId="thalamus" />
        <About />
        <SynapticTransit regionId="occipital" />
        <Portfolio />
        <SynapticTransit regionId="frontal" />
        <WorkExperience />
        <SynapticTransit regionId="temporal" />
        <Skills />
        <SynapticTransit regionId="hippocampus" />
        <Education />
        <SynapticTransit regionId="brainstem" />
        <Contact />
      </main>
    </>
  );
}
