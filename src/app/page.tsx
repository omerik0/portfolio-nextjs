import { Chat } from "@/components/Chat";

const links = [
  { label: "GitHub", href: "https://github.com/omerik0" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/omer-maimon-dev" },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-10 px-6 py-16">
      <header className="flex flex-col gap-3">
        <h1 className="text-4xl font-semibold tracking-tight">Omer Maimon</h1>
        <p className="text-lg text-zinc-600">Software Developer</p>
        <p className="leading-7">
          Third-year Computer Science student at HIT, building secure, AI-driven
          systems with Next.js, Supabase and PostgreSQL.
        </p>
        <nav className="flex gap-4">
          {links.map((link) => (
            <a key={link.label} href={link.href} className="underline underline-offset-4">
              {link.label}
            </a>
          ))}
        </nav>
      </header>

      <section aria-labelledby="chat-title" className="rounded-lg border border-zinc-200 p-6">
        <h2 id="chat-title" className="text-xl font-semibold">
          Ask me about Omer
        </h2>
        <div className="mt-4">
          <Chat />
        </div>
      </section>
    </main>
  );
}
