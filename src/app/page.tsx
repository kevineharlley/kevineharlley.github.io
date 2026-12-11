import { About } from "@/components/sections/About";
import { BrainDiveStage } from "@/components/sections/BrainDiveStage";
import { Contact } from "@/components/sections/Contact";
import { CoreCompetencies } from "@/components/sections/CoreCompetencies";
import { Education } from "@/components/sections/Education";
import { Hero } from "@/components/sections/Hero";
import { Leadership } from "@/components/sections/Leadership";
import { Portfolio } from "@/components/sections/Portfolio";
import { Skills } from "@/components/sections/SkillSection";
import { WorkExperience } from "@/components/sections/WorkExperience";
import { NavigationWrapper } from "@/components/ui/NavigationWrapper";
import { NeuralLocatorHud } from "@/components/ui/NeuralLocatorHud";
import { Reveal } from "@/components/ui/Reveal";
import { SynapticTransit } from "@/components/ui/SynapticTransit";
import { SECTIONS_META } from "@/data";

export default function Home() {
  return (
    <>
      <BrainDiveStage />
      <NavigationWrapper sections={SECTIONS_META} />
      <NeuralLocatorHud />
      <main id="main-content" className="relative z-10 pointer-events-none">
        <Hero />
        <SynapticTransit regionId="thalamus" />
        <Reveal>
          <About />
        </Reveal>
        <SynapticTransit regionId="frontal" />
        <Reveal>
          <WorkExperience />
        </Reveal>
        <SynapticTransit regionId="parietal" />
        <Reveal>
          <CoreCompetencies />
        </Reveal>
        <SynapticTransit regionId="temporal" />
        <Reveal>
          <Skills />
        </Reveal>
        <SynapticTransit regionId="occipital" />
        <Reveal>
          <Portfolio />
        </Reveal>
        <SynapticTransit regionId="hippocampus" />
        <Reveal>
          <Education />
        </Reveal>
        <SynapticTransit regionId="cerebellum" />
        <Reveal>
          <Leadership />
        </Reveal>
        <SynapticTransit regionId="brainstem" />
        <Reveal>
          <Contact />
        </Reveal>
      </main>
    </>
  );
}
