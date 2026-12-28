import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NJBOARD · Business initiatives",
  description: "Initiative counts and total estimated value in euros by business area and business unit.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
