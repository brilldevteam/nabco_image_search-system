import Head from "next/head";
import Link from "next/link";
import styles from "@/styles/NotFound.module.css";

export default function NotFoundPage() {
  return (
    <>
      <Head>
        <title>Page not found | NABCO</title>
      </Head>
      <main className={styles.wrap}>
        <div className={styles.card}>
          <p className={styles.code}>404</p>
          <h1 className={styles.title}>We couldn&apos;t find that page</h1>
          <p className={styles.text}>
            The link may be out of date or the address may have a typo. Go back to the catalog or the
            home page to keep working.
          </p>
          <div className="ui-actions">
            <Link href="/dashboard" className="ui-btn ui-btn-primary">
              <span className="material-symbols-outlined" aria-hidden="true">grid_view</span>
              Open the catalog
            </Link>
            <Link href="/" className="ui-btn">
              <span className="material-symbols-outlined" aria-hidden="true">home</span>
              Go to home
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
