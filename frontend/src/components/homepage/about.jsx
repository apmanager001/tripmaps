import Link from "next/link";
import { Upload, MapPinned, Share2, ArrowRight } from "lucide-react";
import SectionHeader from "./SectionHeader";

const steps = [
  {
    icon: Upload,
    title: "Upload your photos",
    body: "Drop in photos from your phone or camera. We read the GPS and date from each one automatically.",
  },
  {
    icon: MapPinned,
    title: "Shape your story",
    body: "Group photos into places, add names, notes and tags, and arrange them into a trip map.",
  },
  {
    icon: Share2,
    title: "Share or keep it private",
    body: "Send one link to family, post to social, or keep it as your own private travel journal.",
  },
];

export default function About() {
  return (
    <section className="py-16 md:py-24 px-6">
      <div className="max-w-7xl mx-auto">
        <SectionHeader
          align="center"
          eyebrow="How it works"
          title="From camera roll to travel map"
          description="No manual pin-dropping. Your photos already know where you've been."
        />

        <ol className="grid md:grid-cols-3 gap-6">
          {steps.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className="surface p-6 relative">
              <span className="absolute top-5 right-6 text-5xl font-bold text-base-content/5 select-none">
                {i + 1}
              </span>
              <div className="w-12 h-12 mb-5 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Icon size={22} />
              </div>
              <h3 className="font-semibold text-lg mb-2">{title}</h3>
              <p className="text-sm text-base-content/70 leading-relaxed">{body}</p>
            </li>
          ))}
        </ol>

        <div className="text-center mt-10">
          <Link href="/guide/gettingStarted" className="btn btn-ghost text-primary group">
            Read the getting started guide
            <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
