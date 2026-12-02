import Image from "next/image";
import Link from "next/link";

import styles from "@/styles/Home.module.css";

const capabilities = [
  {
    icon: "image_search",
    title: "Search from any image",
    description:
      "Upload a photo, crop or screenshot and get the closest matches from the catalog, ranked by similarity.",
  },
  {
    icon: "compare",
    title: "Compare every detail",
    description:
      "Review similarity scores, brands, pricing and product attributes side by side in one view.",
  },
  {
    icon: "inventory_2",
    title: "Know what is in stock",
    description:
      "Connect each match to warehouse stock, movements, suppliers, purchase orders and low-stock alerts.",
  },
  {
    icon: "monitoring",
    title: "See the whole operation",
    description:
      "Track catalog growth, inventory health and stock value from a single dashboard.",
  },
];

const steps = [
  {
    icon: "add_photo_alternate",
    title: "Upload a reference",
    description: "Use any furniture photo, from a customer message or a supplier brochure.",
  },
  {
    icon: "neurology",
    title: "Match visually",
    description: "CLIP turns the image into a visual signature and compares it with every product.",
  },
  {
    icon: "fact_check",
    title: "Check stock",
    description: "Open a match to see price, attributes and the units available now.",
  },
];

const matches = [
  { name: "Lounge chair, fabric", sku: "NAB-LC-204", score: "94%" },
  { name: "Accent chair, boucle", sku: "NAB-AC-118", score: "89%" },
  { name: "Club chair, leather", sku: "NAB-CC-071", score: "84%" },
];

const links = [
  { href: "/search", label: "Search" },
  { href: "/dashboard", label: "Products" },
  { href: "/inventory", label: "Inventory" },
  { href: "/upload", label: "Upload" },
];

export default function Home() {
  return (
    <main className={styles.page}>
      <section className={styles.hero} aria-labelledby="home-title">
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>
            <span className={styles.kickerDot} aria-hidden="true" />
            Visual catalog and inventory
          </p>
          <h1 id="home-title" className={styles.title}>
            Find the right furniture from a single image
          </h1>
          <p className={styles.lead}>
            Search the NABCO catalog with a photo, then go straight from the
            closest match to live stock, without switching tools.
          </p>
          <div className={styles.actions}>
            <Link href="/search" className="ui-btn ui-btn-primary">
              Search with an image
              <span className="material-symbols-outlined" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
            <Link href="/dashboard" className="ui-btn">
              Browse products
            </Link>
          </div>
          <ul className={styles.facts}>
            <li>
              <span className="material-symbols-outlined" aria-hidden="true">
                check_circle
              </span>
              CLIP-based matching
            </li>
            <li>
              <span className="material-symbols-outlined" aria-hidden="true">
                check_circle
              </span>
              Live catalog data
            </li>
            <li>
              <span className="material-symbols-outlined" aria-hidden="true">
                check_circle
              </span>
              Internal use only
            </li>
          </ul>
        </div>

        <div className={styles.preview} role="img" aria-label="Illustration of a visual search with ranked product matches">
          <div className={styles.previewBar}>
            <span className={styles.previewTitle}>Visual search</span>
            <span className="ui-badge ui-badge-brand">24 matches</span>
          </div>
          <div className={styles.previewBody}>
            <div className={styles.query}>
              <span className={styles.queryLabel}>Query image</span>
              <div className={styles.queryFrame}>
                <span className="material-symbols-outlined" aria-hidden="true">
                  chair
                </span>
                <span className={styles.corner} data-pos="tl" />
                <span className={styles.corner} data-pos="tr" />
                <span className={styles.corner} data-pos="bl" />
                <span className={styles.corner} data-pos="br" />
              </div>
            </div>
            <ol className={styles.results}>
              {matches.map((m, i) => (
                <li key={m.sku} className={i === 0 ? styles.resultTop : styles.result}>
                  <span className={styles.thumb}>
                    <span className="material-symbols-outlined" aria-hidden="true">
                      chair
                    </span>
                  </span>
                  <span className={styles.resultText}>
                    <strong>{m.name}</strong>
                    <small className="ui-mono">{m.sku}</small>
                  </span>
                  <span className={styles.score}>{m.score}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className={styles.previewFoot}>
            <span className="material-symbols-outlined" aria-hidden="true">
              inventory
            </span>
            18 units in stock for the top match
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="capabilities-title">
        <div className={styles.sectionHead}>
          <p className="ui-eyebrow">What it does</p>
          <h2 id="capabilities-title" className={styles.h2}>
            From inspiration to inventory in one workspace
          </h2>
          <p className={styles.sectionLead}>
            Search visually, understand each match and act on current catalog
            and stock information.
          </p>
        </div>
        <ul className={styles.capGrid}>
          {capabilities.map((c) => (
            <li key={c.title} className={`ui-card ${styles.cap}`}>
              <span className={styles.capIcon}>
                <span className="material-symbols-outlined" aria-hidden="true">
                  {c.icon}
                </span>
              </span>
              <h3>{c.title}</h3>
              <p>{c.description}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="steps-title">
        <div className={styles.sectionHead}>
          <p className="ui-eyebrow">How it works</p>
          <h2 id="steps-title" className={styles.h2}>
            Three steps from photo to decision
          </h2>
        </div>
        <ol className={styles.steps}>
          {steps.map((s, i) => (
            <li key={s.title} className={styles.step}>
              <span className={styles.stepNum}>{i + 1}</span>
              <div>
                <h3>
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {s.icon}
                  </span>
                  {s.title}
                </h3>
                <p>{s.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.cta} aria-labelledby="cta-title">
        <Image src="/nabco.png" alt="NABCO Furniture Centre" width={150} height={48} />
        <h2 id="cta-title">See the match, then check the stock</h2>
        <p>Start with an image, or add new products to the catalog first.</p>
        <div className={styles.actions}>
          <Link href="/search" className={`ui-btn ${styles.ctaPrimary}`}>
            Start a visual search
            <span className="material-symbols-outlined" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
          <Link href="/upload" className={`ui-btn ${styles.ctaSecondary}`}>
            Add products
          </Link>
        </div>
      </section>

      <footer className={styles.footer}>
        <p>NABCO Furniture Centre, Qatar. Internal catalog and inventory system.</p>
        <nav aria-label="Footer">
          {links.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>
      </footer>
    </main>
  );
}
