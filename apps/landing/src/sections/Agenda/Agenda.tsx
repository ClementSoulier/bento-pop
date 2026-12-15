import { getAgenda } from '@/content/agenda';
import { SectionHead } from '@/components/SectionHead';
import { AgendaCard } from './AgendaCard';
import { AgendaSlider } from './AgendaSlider';

export async function Agenda() {
  const { eyebrow, title, description, events } = await getAgenda();
  const sorted = [...events].sort((a, b) => a.order - b.order);
  return (
    <section id="agenda" className="border-y-[5px] border-bento-ink bg-bento-cream py-[90px]">
      <div className="mx-auto max-w-[1320px] px-7">
        <SectionHead eyebrow={eyebrow} title={title} description={description} />
      </div>
      <AgendaSlider>
        {sorted.map((event) => (
          <AgendaCard key={event.id} event={event} />
        ))}
      </AgendaSlider>
    </section>
  );
}
