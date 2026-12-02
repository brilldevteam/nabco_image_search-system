import Image from "next/image";
import Link from "next/link";

import styles from "@/styles/Home.module.css";

const capabilities = [
  {
    icon: "image_search",
    eyebrow: "Visual intelligence",
    title: "Search from any image",
    description:
      "Upload a photo, crop, screenshot, or catalog image and surface the closest furniture matches in seconds.",
    visual: "search",
  },
  {
    icon: "view_in_ar",
    eyebrow: "Catalog clarity",
    title: "Compare every detail",
    description:
      "Review similarity scores, product metadata, brands, pricing, and design attributes in one focused view.",
    visual: "compare",
  },
  {
    icon: "inventory_2",
    eyebrow: "Inventory control",
    title: "Know what is available",
    description:
      "Connect visual discovery to warehouse stock, movements, suppliers, purchase orders, and low-stock alerts.",
    visual: "inventory",
  },
  {
    icon: "monitoring",
    eyebrow: "Live operations",
    title: "See the complete picture",
    description:
      "Track catalog growth, inventory health, stock valuation, and activity from a single operational dashboard.",
    visual: "analytics",
  },
];

const steps = [
  {
    number: "01",
    icon: "add_photo_alternate",
    title: "Upload",
    description: "Drop in any furniture reference image.",
  },
  {
    number: "02",
    icon: "neurology",
    title: "Analyze",
    description: "CLIP converts visual details into a searchable signature.",
  },
  {
    number: "03",
    icon: "travel_explore",
    title: "Discover",
    description: "Review ranked products and continue into live inventory.",
  },
];

const metrics = [
  { value: "512", label: "visual dimensions analyzed" },
  { value: "< 1 min", label: "from image to ranked matches" },
  { value: "1 view", label: "for catalog and inventory" },
];

export default function Home() {
  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.ambientGlow} aria-hidden="true" />
        <div className={styles.gridGlow} aria-hidden="true" />

        <div className={styles.heroCopy}>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowDot} />
            NABCO visual catalog intelligence
          </div>

          <h1 className={styles.heroTitle}>
            Find the right furniture.
            <span>From a single image.</span>
          </h1>

          <p className={styles.heroDescription}>
            Turn any furniture photo into a fast, accurate catalog search—then
            move from visual match to live stock without breaking your flow.
          </p>

          <div className={styles.heroActions}>
            <Link href="/search" className={styles.primaryButton}>
              Search with an image
              <span className="material-symbols-outlined">arrow_outward</span>
            </Link>
            <Link href="/dashboard" className={styles.secondaryButton}>
              Explore the catalog
              <span className="material-symbols-outlined">east</span>
            </Link>
          </div>

          <div className={styles.heroMeta}>
            <span>
              <span className="material-symbols-outlined">verified</span>
              CLIP-powered matching
            </span>
            <span>
              <span className="material-symbols-outlined">database</span>
              Live PostgreSQL catalog
            </span>
            <span>
              <span className="material-symbols-outlined">lock</span>
              Private local workflow
            </span>
          </div>
        </div>

        <div className={styles.productStage}>
          <div className={styles.stageChrome}>
            <div className={styles.windowDots}>
              <span />
              <span />
              <span />
            </div>
            <div className={styles.stageLabel}>
              <span className={styles.liveDot} />
              Visual search
            </div>
            <span className="material-symbols-outlined">more_horiz</span>
          </div>

          <div className={styles.stageBody}>
            <div className={styles.queryPanel}>
              <div className={styles.queryHeader}>
                <div>
                  <span className={styles.panelKicker}>Query image</span>
                  <strong>Reference lounge chair</strong>
                </div>
                <span className="material-symbols-outlined">tune</span>
              </div>
              <div className={styles.chairScene}>
                <span className={styles.scanLine} />
                <span className={styles.scanCornerOne} />
                <span className={styles.scanCornerTwo} />
                <span className={styles.chairBack} />
                <span className={styles.chairSeat} />
                <span className={styles.chairLegOne} />
                <span className={styles.chairLegTwo} />
                <div className={styles.scanBadge}>
                  <span className="material-symbols-outlined">center_focus_strong</span>
                  Visual signature ready
                </div>
              </div>
            </div>

            <div className={styles.resultsPanel}>
              <div className={styles.resultsHeader}>
                <div>
                  <span className={styles.panelKicker}>Closest matches</span>
                  <strong>24 products found</strong>
                </div>
                <span className={styles.processingBadge}>0.82 sec</span>
              </div>

              <div className={styles.resultList}>
                {[
                  ["01", "Arden Lounge Chair", "94%", "NAB-LC-204"],
                  ["02", "Milo Accent Chair", "89%", "NAB-AC-118"],
                  ["03", "Noor Club Chair", "84%", "NAB-CC-071"],
                ].map(([rank, name, score, sku], index) => (
                  <div
                    className={`${styles.resultRow} ${
                      index === 0 ? styles.resultRowActive : ""
                    }`}
                    key={sku}
                  >
                    <span className={styles.resultRank}>{rank}</span>
                    <span className={styles.resultThumb}>
                      <span className="material-symbols-outlined">chair</span>
                    </span>
                    <span className={styles.resultDetails}>
                      <strong>{name}</strong>
                      <small>{sku}</small>
                    </span>
                    <span className={styles.resultScore}>{score}</span>
                  </div>
                ))}
              </div>

              <div className={styles.resultsFooter}>
                <span>
                  <span className="material-symbols-outlined">inventory</span>
                  18 units in stock
                </span>
                <Link href="/search">View all matches</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.trustStrip} aria-label="Platform highlights">
        <p>One connected workspace for the NABCO team</p>
        <div className={styles.trustItems}>
          <span><span className="material-symbols-outlined">image_search</span> Visual Search</span>
          <span><span className="material-symbols-outlined">category</span> Product Catalog</span>
          <span><span className="material-symbols-outlined">warehouse</span> Warehouses</span>
          <span><span className="material-symbols-outlined">local_shipping</span> Suppliers</span>
          <span><span className="material-symbols-outlined">analytics</span> Reports</span>
        </div>
      </section>

      <section className={styles.section}>
        <div className={`${styles.sectionHeading} ${styles.capabilityHeading}`}>
          <span className={styles.sectionEyebrow}>Platform capabilities</span>
          <h2>
            Everything you need to move from
            <em> inspiration to inventory.</em>
          </h2>
          <p>
            Search visually, understand every match, and act on live catalog
            and stock information from one purpose-built system.
          </p>
        </div>

        <div className={styles.capabilityGrid}>
          {capabilities.map((capability) => (
            <article className={styles.capabilityCard} key={capability.title}>
              <div className={styles.cardTopline}>
                <span className={styles.cardIcon}>
                  <span className="material-symbols-outlined">{capability.icon}</span>
                </span>
                <span>{capability.eyebrow}</span>
              </div>

              <div className={`${styles.cardVisual} ${styles[capability.visual]}`}>
                {capability.visual === "search" && (
                  <>
                    <span className={styles.visualTarget}>
                      <span className="material-symbols-outlined">chair</span>
                    </span>
                    <span className={styles.visualSearchLine} />
                    <span className={styles.visualMatchOne}>96%</span>
                    <span className={styles.visualMatchTwo}>88%</span>
                    <span className={styles.visualMatchThree}>81%</span>
                  </>
                )}
                {capability.visual === "compare" && (
                  <>
                    <div className={styles.compareBefore}>
                      <span>Reference</span>
                      <span className="material-symbols-outlined">weekend</span>
                    </div>
                    <div className={styles.compareAfter}>
                      <span>Catalog match</span>
                      <span className="material-symbols-outlined">chair</span>
                    </div>
                    <span className={styles.compareScore}>92% similar</span>
                  </>
                )}
                {capability.visual === "inventory" && (
                  <div className={styles.stockBars}>
                    {[72, 42, 88, 58, 94, 68].map((height, index) => (
                      <span key={height} style={{ height: `${height}%` }}>
                        {index === 4 && <small>94</small>}
                      </span>
                    ))}
                  </div>
                )}
                {capability.visual === "analytics" && (
                  <>
                    <div className={styles.metricOrb}>
                      <strong>92%</strong>
                      <span>healthy stock</span>
                    </div>
                    <div className={styles.metricList}>
                      <span><i /> Available</span>
                      <span><i /> Low stock</span>
                      <span><i /> Reserved</span>
                    </div>
                  </>
                )}
              </div>

              <h3>{capability.title}</h3>
              <p>{capability.description}</p>
              <span className={styles.cardLink}>
                Explore capability
                <span className="material-symbols-outlined">arrow_forward</span>
              </span>
            </article>
          ))}
        </div>
      </section>

      <section className={`${styles.section} ${styles.workflowSection}`}>
        <div className={styles.sectionHeading}>
          <span className={styles.sectionEyebrow}>How it works</span>
          <h2>
            From visual reference to
            <em> confident decision.</em>
          </h2>
          <p>Three clear steps. No manual catalog hunting.</p>
        </div>

        <div className={styles.stepsGrid}>
          {steps.map((step, index) => (
            <article
              className={`${styles.stepCard} ${
                index === 2 ? styles.stepCardActive : ""
              }`}
              key={step.number}
            >
              <div className={styles.stepHeader}>
                <span className="material-symbols-outlined">{step.icon}</span>
                <strong>{step.number}</strong>
              </div>
              <div>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </div>
              {index < steps.length - 1 && (
                <span className={styles.stepConnector} aria-hidden="true" />
              )}
            </article>
          ))}
        </div>
      </section>

      <section className={styles.metricsSection}>
        <div className={styles.metricsCopy}>
          <span className={styles.sectionEyebrow}>Built for daily operations</span>
          <h2>More signal. Less searching.</h2>
          <p>
            A focused internal platform that gives catalog, sales, and inventory
            teams the same source of visual truth.
          </p>
          <Link href="/inventory" className={styles.textLink}>
            Open inventory intelligence
            <span className="material-symbols-outlined">arrow_outward</span>
          </Link>
        </div>
        <div className={styles.metricsGrid}>
          {metrics.map((metric) => (
            <div className={styles.metricCard} key={metric.label}>
              <strong>{metric.value}</strong>
              <span>{metric.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.finalCta}>
        <div className={styles.ctaGlow} aria-hidden="true" />
        <div className={styles.finalCtaLogo}>
          <Image
            src="/nabco.png"
            alt="NABCO Furniture Centre"
            width={170}
            height={54}
          />
        </div>
        <h2>
          See the match.
          <em> Know the stock.</em>
        </h2>
        <p>
          Start with an image and move directly into the information your team
          needs to act.
        </p>
        <div className={styles.heroActions}>
          <Link href="/search" className={styles.primaryButton}>
            Start visual search
            <span className="material-symbols-outlined">arrow_outward</span>
          </Link>
          <Link href="/upload" className={styles.secondaryButton}>
            Add catalog products
          </Link>
        </div>
      </section>

      <footer className={styles.footer}>
        <div>
          <Image
            src="/nabco.png"
            alt="NABCO Furniture Centre"
            width={130}
            height={42}
          />
          <p>Visual catalog and inventory intelligence for NABCO Furniture.</p>
        </div>
        <div className={styles.footerLinks}>
          <Link href="/search">Search</Link>
          <Link href="/dashboard">Products</Link>
          <Link href="/inventory">Inventory</Link>
          <Link href="/upload">Upload</Link>
        </div>
        <span className={styles.footerNote}>NABCO internal system</span>
      </footer>
    </main>
  );
}
