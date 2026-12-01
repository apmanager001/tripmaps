"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MapPin, Camera, Share2, Compass } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";

const pins = [
  { label: "Florence, Italy", photos: 24, className: "top-[18%] left-[30%]" },
  { label: "Lake Bled", photos: 11, className: "top-[52%] left-[62%]" },
  { label: "Phi Phi Islands", photos: 18, className: "top-[78%] left-[18%]" },
];

export default function HeroSection() {
  const { user } = useAuthStore();

  return (
    <section className="relative overflow-hidden bg-base-200 bg-topo border-b border-base-300">
      <div className="relative max-w-7xl mx-auto px-6 pt-14 pb-16 lg:pt-24 lg:pb-24 grid lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-16 items-center">
        {/* Copy */}
        <div className="text-center lg:text-left">
          <p className="eyebrow mb-4 justify-center lg:justify-start">
            <Compass size={14} /> Photo-powered travel maps
          </p>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05] mb-6">
            Your trip photos,
            <br className="hidden sm:block" />{" "}
            <span className="text-primary">mapped</span> in seconds.
          </h1>
          <p className="text-lg text-base-content/70 max-w-xl mx-auto lg:mx-0 mb-8">
            Upload your photos and My Trip Maps reads the location and date
            from each one, then pins every moment on a map you can relive,
            share with friends, and use to inspire someone else&apos;s next
            adventure.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start mb-10">
            <Link
              href={user ? "/dashboard?tab=Create%20Map" : "/register"}
              className="btn btn-primary btn-lg group"
            >
              {user ? "Create a map" : "Start mapping, it's free"}
              <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link href="/maps" className="btn btn-lg btn-ghost border border-base-300 bg-base-100">
              Explore maps
            </Link>
          </div>

          <ul className="flex flex-wrap justify-center lg:justify-start gap-x-6 gap-y-2 text-sm text-base-content/70">
            <li className="flex items-center gap-2">
              <Camera size={16} className="text-primary" /> Reads photo GPS automatically
            </li>
            <li className="flex items-center gap-2">
              <Share2 size={16} className="text-primary" /> Share with one link
            </li>
          </ul>
        </div>

        {/* Visual */}
        <div className="relative mx-auto w-full max-w-lg">
          <div className="relative aspect-[4/3] rounded-3xl overflow-hidden shadow-2xl ring-1 ring-base-300 rotate-1">
            <Image
              src="/hero.webp"
              alt="A collage of travel photos from around the world"
              fill
              priority
              sizes="(max-width: 1024px) 90vw, 512px"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
            {pins.map((pin) => (
              <div
                key={pin.label}
                className={`absolute ${pin.className} -translate-x-1/2 -translate-y-full flex flex-col items-center`}
              >
                <div className="bg-base-100 text-base-content rounded-xl shadow-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap">
                  {pin.label}
                  <span className="text-base-content/60"> · {pin.photos} photos</span>
                </div>
                <MapPin className="w-7 h-7 -mt-0.5 text-accent fill-accent/30 drop-shadow" />
              </div>
            ))}
          </div>

          <Image
            src="/penguin.webp"
            alt="The My Trip Maps penguin holding a map"
            width={180}
            height={180}
            className="absolute -bottom-10 -left-6 sm:-left-12 w-28 sm:w-36 h-auto drop-shadow-xl -rotate-6"
          />
        </div>
      </div>
    </section>
  );
}
