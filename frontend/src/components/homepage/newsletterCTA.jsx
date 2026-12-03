"use client";
import { track } from "@/lib/analytics";
import { useState } from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import { Mail } from "lucide-react";

export default function NewsletterCTA() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const backendURL = process.env.NEXT_PUBLIC_BACKEND || "http://localhost:5000";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${backendURL}/newsletter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (res.ok) {
        track("newsletter_subscribe", { source: "homepage" });
        toast.success("Thanks for subscribing!");
        setEmail("");
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Subscription failed");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="px-6 pb-20">
      <div className="max-w-5xl mx-auto relative overflow-hidden rounded-3xl bg-neutral text-neutral-content px-8 py-12 md:px-14 md:py-14">
        <div className="absolute inset-0 bg-topo opacity-60 pointer-events-none" />
        <Image
          src="/penguin.webp"
          alt=""
          width={200}
          height={200}
          className="hidden md:block absolute -right-4 -bottom-6 w-44 h-auto rotate-6 opacity-95"
        />
        <div className="relative max-w-xl">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight mb-3">
            Travel inspiration, once a month
          </h2>
          <p className="text-neutral-content/75 mb-6">
            The best community maps, hidden gems, and new features, straight to your inbox.
            No spam.
          </p>
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
            <label className="input w-full bg-base-100 text-base-content">
              <Mail size={16} className="opacity-50" />
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
                aria-label="Email address"
              />
            </label>
            <button type="submit" className="btn btn-accent" disabled={loading}>
              {loading ? <span className="loading loading-spinner loading-sm" /> : "Subscribe"}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
