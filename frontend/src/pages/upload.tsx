import type { GetServerSideProps } from "next";

// Adding a product is now a dialog on the Catalog page. Old /upload links land there.
export const getServerSideProps: GetServerSideProps = async () => ({
  redirect: { destination: "/dashboard?add=1", permanent: false },
});

export default function UploadRedirect() {
  return null;
}
